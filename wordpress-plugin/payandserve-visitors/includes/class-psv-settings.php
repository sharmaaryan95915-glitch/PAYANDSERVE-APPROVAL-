<?php
/**
 * Plugin settings (one option, with defaults and sanitising).
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Settings store.
 */
class PSV_Settings {

	const OPTION = 'psv_settings';

	/**
	 * Cached values.
	 *
	 * @var array|null
	 */
	private static $cache = null;

	/**
	 * Default values for every setting.
	 */
	public static function defaults() {
		return array(
			// Branding.
			'company_name'       => 'Pay&Serve',
			'logo_id'            => 0,
			'color_primary'      => '#2E6BF6',
			'color_accent'       => '#2CC7EE',
			'color_dark'         => '#0A1A3F',
			'color_background'   => '#EEF3FB',
			'use_google_fonts'   => 1,
			'kiosk_title'        => 'Welcome to Pay&Serve.',
			'kiosk_title_2'      => 'Tell us why you’re here.',
			'kiosk_subtitle'     => 'Every visitor checks in at this screen before going inside. It takes about two minutes, and you’ll get a digital visitor pass when you’re done.',
			'footer_note'        => 'Your details and photo are stored securely and used only for office security.',
			'show_footer'        => 1,
			'show_watermark'     => 1,
			'thank_you_title'    => 'Thank You for Visiting Pay&Serve!',
			'thank_you_message'  => 'Please show this pass at reception. Have a great visit.',
			'pass_footer'        => 'Pay&Serve · Visitor pass · Valid for today only',
			'kiosk_fullscreen'   => 1,
			'show_clock'         => 1,
			'show_admin_link'    => 1,
			// Form and photo.
			'photo_required'     => 1,
			'allow_photo_upload' => 1,
			'show_email'         => 1,
			'show_gender'        => 1,
			'show_age'           => 1,
			'resume_max_mb'      => 5,
			'auto_reset_seconds' => 90,
			'consent_text'       => 'I agree that Pay&Serve may record my details and photograph for office security.',
			'require_consent'    => 1,
			// System.
			'timezone'           => 'Asia/Kolkata',
			'id_prefix'          => 'PS',
			'stale_hours'        => 8,
			'rate_limit'         => 20,
			// Notifications.
			'notify_enabled'     => 0,
			'notify_emails'      => '',
			'notify_categories'  => array(),
			// Data and privacy.
			'retention_days'     => 0,
			'delete_on_uninstall' => 0,
			'kiosk_page_id'      => 0,
		);
	}

	/**
	 * All settings merged with defaults.
	 */
	public static function all() {
		if ( null === self::$cache ) {
			$saved       = get_option( self::OPTION, array() );
			self::$cache = wp_parse_args( is_array( $saved ) ? $saved : array(), self::defaults() );
		}
		return self::$cache;
	}

	/**
	 * One setting.
	 *
	 * @param string $key Key.
	 */
	public static function get( $key ) {
		$all = self::all();
		return isset( $all[ $key ] ) ? $all[ $key ] : null;
	}

	/**
	 * Saves a partial update.
	 *
	 * @param array $values Raw values.
	 */
	public static function update( array $values ) {
		$merged = array_merge( self::all(), self::sanitize( $values ) );
		update_option( self::OPTION, $merged, false );
		self::$cache = null;
	}

	/**
	 * Sanitises only the keys present in $in.
	 *
	 * @param array $in Raw values.
	 */
	public static function sanitize( array $in ) {
		$d   = self::defaults();
		$out = array();
		foreach ( $in as $key => $value ) {
			if ( ! array_key_exists( $key, $d ) ) {
				continue;
			}
			switch ( $key ) {
				case 'color_primary':
				case 'color_accent':
				case 'color_dark':
				case 'color_background':
					$c           = sanitize_hex_color( $value );
					$out[ $key ] = $c ? $c : $d[ $key ];
					break;
				case 'logo_id':
				case 'kiosk_page_id':
					$out[ $key ] = absint( $value );
					break;
				case 'resume_max_mb':
					$out[ $key ] = min( 20, max( 1, absint( $value ) ) );
					break;
				case 'auto_reset_seconds':
					$out[ $key ] = min( 600, max( 0, absint( $value ) ) );
					break;
				case 'stale_hours':
					$out[ $key ] = min( 72, max( 1, absint( $value ) ) );
					break;
				case 'rate_limit':
					$out[ $key ] = min( 500, max( 1, absint( $value ) ) );
					break;
				case 'retention_days':
					$out[ $key ] = min( 3650, absint( $value ) );
					break;
				case 'timezone':
					$out[ $key ] = in_array( $value, timezone_identifiers_list(), true ) ? $value : 'Asia/Kolkata';
					break;
				case 'id_prefix':
					$p           = strtoupper( preg_replace( '/[^A-Za-z0-9]/', '', (string) $value ) );
					$out[ $key ] = '' !== $p ? substr( $p, 0, 6 ) : 'PS';
					break;
				case 'notify_emails':
					$emails      = array_filter( array_map( 'sanitize_email', preg_split( '/[\s,;]+/', (string) $value ) ) );
					$out[ $key ] = implode( ', ', array_unique( $emails ) );
					break;
				case 'notify_categories':
					$out[ $key ] = array_values( array_map( 'sanitize_key', (array) $value ) );
					break;
				case 'kiosk_subtitle':
				case 'thank_you_message':
				case 'consent_text':
					$out[ $key ] = sanitize_textarea_field( $value );
					break;
				default:
					if ( is_int( $d[ $key ] ) && in_array( $d[ $key ], array( 0, 1 ), true ) ) {
						$out[ $key ] = empty( $value ) ? 0 : 1;
					} else {
						$out[ $key ] = sanitize_text_field( $value );
					}
			}
		}
		return $out;
	}
}
