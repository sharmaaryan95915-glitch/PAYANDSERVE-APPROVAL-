<?php
/**
 * Private storage for visitor photos and résumés.
 *
 * Files live in wp-content/uploads/psv-private/ under random names. The folder is blocked from direct
 * web access (.htaccess / web.config) and files are only served to signed-in staff through PHP.
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * File storage.
 */
class PSV_Files {

	const PHOTO_TYPES  = array( 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp' );
	const RESUME_TYPES = array(
		'application/pdf'    => 'pdf',
		'application/msword' => 'doc',
		'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
	);
	const MAX_PHOTO_BYTES = 8388608; // 8 MB before the kiosk shrinks it; real photos arrive at ~200 KB.

	/**
	 * Absolute path of the private folder.
	 */
	public static function base_dir() {
		$u = wp_upload_dir( null, false );
		return trailingslashit( $u['basedir'] ) . 'psv-private';
	}

	/**
	 * Creates the private folder and its access blockers.
	 */
	public static function ensure_private_dir() {
		$dir = self::base_dir();
		if ( ! is_dir( $dir ) ) {
			wp_mkdir_p( $dir );
		}
		$files = array(
			'.htaccess'  => "# Pay&Serve Visitors: private files, never served directly.\n<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order deny,allow\n  Deny from all\n</IfModule>\nOptions -Indexes\n",
			'index.php'  => "<?php\n// Silence is golden.\n",
			'web.config' => "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<configuration><system.webServer><authorization><deny users=\"*\" /></authorization></system.webServer></configuration>\n",
		);
		foreach ( $files as $name => $content ) {
			$path = $dir . '/' . $name;
			if ( ! file_exists( $path ) ) {
				// phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
				file_put_contents( $path, $content );
			}
		}
		return $dir;
	}

	/**
	 * Checks an uploaded photo.
	 *
	 * @param array $file Upload array (name, tmp_name, size, error).
	 * @return array|WP_Error [ tmp_path, mime ].
	 */
	public static function check_photo( $file ) {
		$base = self::check_upload( $file, self::MAX_PHOTO_BYTES, __( 'Photo must be under 8 MB', 'payandserve-visitors' ) );
		if ( is_wp_error( $base ) ) {
			return $base;
		}
		$mime = self::sniff( $file['tmp_name'] );
		$info = function_exists( 'getimagesize' ) ? @getimagesize( $file['tmp_name'] ) : false; // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		if ( ! isset( self::PHOTO_TYPES[ $mime ] ) || ! $info || $info[0] < 32 || $info[1] < 32 ) {
			return new WP_Error( 'photo', __( 'The photo must be a JPG, PNG or WebP image', 'payandserve-visitors' ) );
		}
		return array( $file['tmp_name'], $mime );
	}

	/**
	 * Checks an uploaded résumé.
	 *
	 * @param array $file Upload array.
	 * @return array|WP_Error [ tmp_path, mime ].
	 */
	public static function check_resume( $file ) {
		$max  = (int) PSV_Settings::get( 'resume_max_mb' ) * 1048576;
		/* translators: %d: size in MB */
		$base = self::check_upload( $file, $max, sprintf( __( 'Résumé must be under %d MB', 'payandserve-visitors' ), (int) PSV_Settings::get( 'resume_max_mb' ) ) );
		if ( is_wp_error( $base ) ) {
			return $base;
		}
		$mime = self::sniff( $file['tmp_name'] );
		if ( ! isset( self::RESUME_TYPES[ $mime ] ) ) {
			return new WP_Error( 'resume', __( 'Upload your résumé as a PDF or Word file', 'payandserve-visitors' ) );
		}
		return array( $file['tmp_name'], $mime );
	}

	/**
	 * Common upload checks.
	 *
	 * @param mixed  $file    Upload array.
	 * @param int    $max     Max bytes.
	 * @param string $too_big Message.
	 */
	private static function check_upload( $file, $max, $too_big ) {
		if ( ! is_array( $file ) || ! isset( $file['tmp_name'], $file['size'], $file['error'] ) ) {
			return new WP_Error( 'upload', __( 'The file could not be uploaded', 'payandserve-visitors' ) );
		}
		if ( UPLOAD_ERR_INI_SIZE === (int) $file['error'] || UPLOAD_ERR_FORM_SIZE === (int) $file['error'] || (int) $file['size'] > $max ) {
			return new WP_Error( 'upload', $too_big );
		}
		if ( UPLOAD_ERR_OK !== (int) $file['error'] || ! is_uploaded_file( $file['tmp_name'] ) || (int) $file['size'] < 1 ) {
			return new WP_Error( 'upload', __( 'The file could not be uploaded', 'payandserve-visitors' ) );
		}
		return true;
	}

	/**
	 * Detects the real file type from its bytes (never from the name).
	 *
	 * @param string $path File path.
	 */
	public static function sniff( $path ) {
		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fopen
		$fh = fopen( $path, 'rb' );
		if ( ! $fh ) {
			return '';
		}
		$head = fread( $fh, 16 ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fread
		fclose( $fh ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fclose
		if ( 0 === strncmp( $head, "\xFF\xD8\xFF", 3 ) ) {
			return 'image/jpeg';
		}
		if ( 0 === strncmp( $head, "\x89PNG\r\n\x1A\n", 8 ) ) {
			return 'image/png';
		}
		if ( 'RIFF' === substr( $head, 0, 4 ) && 'WEBP' === substr( $head, 8, 4 ) ) {
			return 'image/webp';
		}
		if ( '%PDF-' === substr( $head, 0, 5 ) ) {
			return 'application/pdf';
		}
		if ( 0 === strncmp( $head, "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1", 8 ) ) {
			return 'application/msword';
		}
		if ( "PK\x03\x04" === substr( $head, 0, 4 ) ) {
			if ( class_exists( 'ZipArchive' ) ) {
				$zip = new ZipArchive();
				if ( true === $zip->open( $path ) ) {
					$is_docx = false !== $zip->locateName( 'word/document.xml' );
					$zip->close();
					return $is_docx ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/zip';
				}
				return '';
			}
			return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
		}
		return '';
	}

	/**
	 * Moves a checked upload into private storage.
	 *
	 * @param string $tmp  Temp path.
	 * @param string $mime Detected type.
	 * @param string $kind photo|resume.
	 * @return string|WP_Error Relative path.
	 */
	public static function store( $tmp, $mime, $kind ) {
		$ext = isset( self::PHOTO_TYPES[ $mime ] ) ? self::PHOTO_TYPES[ $mime ] : ( isset( self::RESUME_TYPES[ $mime ] ) ? self::RESUME_TYPES[ $mime ] : 'bin' );
		$sub = gmdate( 'Y/m' );
		$dir = self::ensure_private_dir() . '/' . $sub;
		if ( ! is_dir( $dir ) && ! wp_mkdir_p( $dir ) ) {
			return new WP_Error( 'store', __( 'Could not save the file', 'payandserve-visitors' ) );
		}
		$name = $kind . '-' . bin2hex( random_bytes( 16 ) ) . '.' . $ext;
		// phpcs:ignore Generic.PHP.ForbiddenFunctions.Found
		if ( ! move_uploaded_file( $tmp, $dir . '/' . $name ) ) {
			return new WP_Error( 'store', __( 'Could not save the file', 'payandserve-visitors' ) );
		}
		chmod( $dir . '/' . $name, 0640 ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_chmod
		return $sub . '/' . $name;
	}

	/**
	 * Absolute path of a stored file, refusing anything outside the private folder.
	 *
	 * @param string $rel Relative path.
	 */
	public static function path( $rel ) {
		if ( ! is_string( $rel ) || ! preg_match( '#^\d{4}/\d{2}/(photo|resume)-[a-f0-9]{32}\.(jpg|png|webp|pdf|docx?)$#', $rel ) ) {
			return '';
		}
		$p = self::base_dir() . '/' . $rel;
		return is_file( $p ) ? $p : '';
	}

	/**
	 * Deletes a stored file.
	 *
	 * @param string|null $rel Relative path.
	 */
	public static function delete( $rel ) {
		$p = $rel ? self::path( $rel ) : '';
		if ( $p ) {
			wp_delete_file( $p );
		}
	}

	/**
	 * Sends a stored file to an authorised user and exits.
	 *
	 * @param array  $visitor Visitor row.
	 * @param string $kind    photo|resume.
	 */
	public static function send( array $visitor, $kind ) {
		$rel  = 'photo' === $kind ? $visitor['photo_path'] : $visitor['resume_path'];
		$mime = 'photo' === $kind ? $visitor['photo_mime'] : $visitor['resume_mime'];
		$path = self::path( $rel );
		if ( ! $path ) {
			status_header( 404 );
			exit;
		}
		if ( 'photo' === $kind ) {
			$filename = $visitor['visitor_code'] . '-photo.' . pathinfo( $path, PATHINFO_EXTENSION );
		} else {
			$filename = $visitor['visitor_code'] . '-resume.' . pathinfo( $path, PATHINFO_EXTENSION );
		}
		nocache_headers();
		header( 'Content-Type: ' . ( $mime ? $mime : 'application/octet-stream' ) );
		header( 'Content-Length: ' . filesize( $path ) );
		header( 'X-Content-Type-Options: nosniff' );
		header( "Content-Security-Policy: default-src 'none'; sandbox" );
		header( 'Content-Disposition: ' . ( 'photo' === $kind ? 'inline' : 'attachment' ) . '; filename="' . sanitize_file_name( $filename ) . '"' );
		readfile( $path ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_readfile
		exit;
	}
}
