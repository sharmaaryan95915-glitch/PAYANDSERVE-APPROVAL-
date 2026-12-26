<?php
/**
 * Public registration endpoint used by the kiosk: POST /wp-json/psv/v1/register
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * REST routes.
 */
class PSV_REST {

	/**
	 * Registers routes.
	 */
	public static function register_routes() {
		register_rest_route(
			'psv/v1',
			'/register',
			array(
				'methods'             => 'POST',
				'callback'            => array( __CLASS__, 'register' ),
				// Anyone at the kiosk may register; every field is validated below and the endpoint is rate-limited.
				'permission_callback' => '__return_true',
			)
		);
	}

	/**
	 * Handles a kiosk submission.
	 *
	 * @param WP_REST_Request $req Request.
	 */
	public static function register( WP_REST_Request $req ) {
		$p = $req->get_body_params();
		$p = is_array( $p ) ? wp_unslash( $p ) : array();

		// Spam trap: a hidden field people never fill in.
		if ( ! empty( $p['website'] ) ) {
			return new WP_REST_Response( array( 'message' => __( 'Submission rejected.', 'payandserve-visitors' ) ), 400 );
		}

		// Rate limit per device.
		$key   = 'psv_rl_' . md5( psv_client_ip() );
		$count = (int) get_transient( $key );
		if ( $count >= (int) PSV_Settings::get( 'rate_limit' ) ) {
			return new WP_REST_Response( array( 'message' => __( 'Too many check-ins from this device. Please wait a few minutes or ask reception for help.', 'payandserve-visitors' ) ), 429 );
		}
		set_transient( $key, $count + 1, 10 * MINUTE_IN_SECONDS );

		// Duplicate protection: the same form submitted twice returns the first record.
		$submission_key = isset( $p['submission_key'] ) ? strtolower( (string) $p['submission_key'] ) : '';
		if ( ! preg_match( '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $submission_key ) ) {
			return new WP_REST_Response( array( 'message' => __( 'Please reload the page and try again.', 'payandserve-visitors' ) ), 400 );
		}
		$existing = PSV_Visitors::find_by_key( $submission_key );
		if ( $existing ) {
			return new WP_REST_Response( self::summary( $existing ), 200 );
		}

		list( $data, $errors ) = PSV_Validator::validate( $p, false );

		$consent = ! empty( $p['consent'] );
		if ( PSV_Settings::get( 'require_consent' ) && ! $consent ) {
			$errors['consent'] = __( 'Please accept to continue', 'payandserve-visitors' );
		}

		$files  = $req->get_file_params();
		$photo  = isset( $files['photo'] ) && ! empty( $files['photo']['tmp_name'] ) ? $files['photo'] : null;
		$resume = isset( $files['resume'] ) && ! empty( $files['resume']['tmp_name'] ) ? $files['resume'] : null;

		$photo_ok = null;
		if ( $photo ) {
			$photo_ok = PSV_Files::check_photo( $photo );
			if ( is_wp_error( $photo_ok ) ) {
				$errors['photo'] = $photo_ok->get_error_message();
			}
		} elseif ( PSV_Settings::get( 'photo_required' ) ) {
			$errors['photo'] = __( 'A photograph is required', 'payandserve-visitors' );
		}

		$resume_ok = null;
		if ( $resume && PSV_Validator::takes_resume( $data['category'] ) ) {
			$resume_ok = PSV_Files::check_resume( $resume );
			if ( is_wp_error( $resume_ok ) ) {
				$errors['resume'] = $resume_ok->get_error_message();
			}
		}

		if ( $errors ) {
			return new WP_REST_Response(
				array(
					'message' => __( 'Please check the highlighted fields.', 'payandserve-visitors' ),
					'errors'  => $errors,
				),
				422
			);
		}

		$stored = array();
		if ( $photo_ok ) {
			$path = PSV_Files::store( $photo_ok[0], $photo_ok[1], 'photo' );
			if ( is_wp_error( $path ) ) {
				return new WP_REST_Response( array( 'message' => $path->get_error_message() ), 500 );
			}
			$stored['photo_path'] = $path;
			$stored['photo_mime'] = $photo_ok[1];
		}
		if ( $resume_ok ) {
			$path = PSV_Files::store( $resume_ok[0], $resume_ok[1], 'resume' );
			if ( is_wp_error( $path ) ) {
				PSV_Files::delete( isset( $stored['photo_path'] ) ? $stored['photo_path'] : null );
				return new WP_REST_Response( array( 'message' => $path->get_error_message() ), 500 );
			}
			$stored['resume_path'] = $path;
			$stored['resume_mime'] = $resume_ok[1];
			$stored['resume_name'] = mb_substr( sanitize_file_name( isset( $resume['name'] ) ? $resume['name'] : 'resume' ), 0, 160 );
		}

		$visitor = PSV_Visitors::create( $data, $submission_key, $stored, $consent );
		if ( is_wp_error( $visitor ) ) {
			PSV_Files::delete( isset( $stored['photo_path'] ) ? $stored['photo_path'] : null );
			PSV_Files::delete( isset( $stored['resume_path'] ) ? $stored['resume_path'] : null );
			// A double tap that raced the first request: return the record that won.
			$existing = PSV_Visitors::find_by_key( $submission_key );
			if ( $existing ) {
				return new WP_REST_Response( self::summary( $existing ), 200 );
			}
			return new WP_REST_Response( array( 'message' => __( 'We could not save your check-in. Please ask reception for help.', 'payandserve-visitors' ) ), 500 );
		}
		return new WP_REST_Response( self::summary( $visitor ), 201 );
	}

	/**
	 * What the kiosk needs for the success screen and pass (nothing sensitive).
	 *
	 * @param array $v Visitor.
	 */
	private static function summary( array $v ) {
		return array(
			'visitor_code'   => $v['visitor_code'],
			'full_name'      => $v['full_name'],
			'category'       => PSV_Visitors::category_name( $v['category'] ),
			'person_to_meet' => $v['person_to_meet'],
			'department'     => PSV_Visitors::department_name( (int) $v['department_id'] ),
			'purpose'        => $v['purpose'],
			'date'           => psv_format_dt( $v['created_at'], 'D, d M Y' ),
			'time'           => psv_format_dt( $v['created_at'], 'h:i A' ),
			'timezone'       => psv_now()->format( 'T' ),
		);
	}
}
