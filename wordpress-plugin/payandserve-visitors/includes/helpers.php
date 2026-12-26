<?php
/**
 * Small shared helpers.
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Full table name.
 *
 * @param string $name Short name: visitors, files, logs, categories, departments.
 */
function psv_table( $name ) {
	global $wpdb;
	return $wpdb->prefix . 'psv_' . $name;
}

/**
 * Inline SVG icon (Lucide). Output is built from a fixed internal list, so it is safe to echo.
 *
 * @param string $name  Icon name.
 * @param string $class Extra CSS class.
 */
function psv_icon( $name, $class = '' ) {
	static $icons = null;
	if ( null === $icons ) {
		$icons = require PSV_DIR . 'includes/icons.php';
	}
	$inner = isset( $icons[ $name ] ) ? $icons[ $name ] : $icons['circle-help'];
	return '<svg class="psv-icon ' . esc_attr( $class ) . '" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' . $inner . '</svg>';
}

/**
 * Icon for a visitor category.
 *
 * @param string $slug Category slug.
 */
function psv_category_icon_name( $slug ) {
	$map = array(
		'interview'        => 'briefcase',
		'ldp-customer'     => 'landmark',
		'interviewer-hr'   => 'user-check',
		'business-partner' => 'handshake',
		'general'          => 'user-round',
		'job-seeker'       => 'graduation-cap',
		'employee-guest'   => 'coffee',
		'other'            => 'circle-help',
	);
	return isset( $map[ $slug ] ) ? $map[ $slug ] : 'circle-help';
}

/**
 * The office time zone (default Asia/Kolkata).
 */
function psv_tz() {
	$name = PSV_Settings::get( 'timezone' );
	try {
		return new DateTimeZone( $name ? $name : 'Asia/Kolkata' );
	} catch ( Exception $e ) {
		return new DateTimeZone( 'Asia/Kolkata' );
	}
}

/**
 * Current time in the office time zone.
 */
function psv_now() {
	return new DateTimeImmutable( 'now', psv_tz() );
}

/**
 * Formats a UTC MySQL datetime in the office time zone.
 *
 * @param string|null $utc    UTC datetime (Y-m-d H:i:s).
 * @param string      $format PHP date format.
 */
function psv_format_dt( $utc, $format = 'd M Y, h:i A' ) {
	if ( empty( $utc ) || '0000-00-00 00:00:00' === $utc ) {
		return '';
	}
	try {
		$d = new DateTimeImmutable( $utc, new DateTimeZone( 'UTC' ) );
		return $d->setTimezone( psv_tz() )->format( $format );
	} catch ( Exception $e ) {
		return '';
	}
}

/**
 * Formats a local Y-m-d date.
 *
 * @param string $ymd    Date.
 * @param string $format Format.
 */
function psv_format_date( $ymd, $format = 'd M Y' ) {
	$d = DateTimeImmutable::createFromFormat( '!Y-m-d', (string) $ymd, psv_tz() );
	return $d ? $d->format( $format ) : '';
}

/**
 * Converts a local date (Y-m-d) at a given time to a UTC MySQL datetime.
 *
 * @param string $ymd  Local date.
 * @param string $time Local time (H:i:s).
 */
function psv_local_to_utc( $ymd, $time = '00:00:00' ) {
	$d = DateTimeImmutable::createFromFormat( 'Y-m-d H:i:s', $ymd . ' ' . $time, psv_tz() );
	if ( ! $d ) {
		return null;
	}
	return $d->setTimezone( new DateTimeZone( 'UTC' ) )->format( 'Y-m-d H:i:s' );
}

/**
 * Validates a Y-m-d string.
 *
 * @param mixed $v Value.
 */
function psv_valid_date( $v ) {
	if ( ! is_string( $v ) || ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $v ) ) {
		return false;
	}
	$d = DateTimeImmutable::createFromFormat( '!Y-m-d', $v );
	return $d && $d->format( 'Y-m-d' ) === $v;
}

/**
 * Status labels.
 */
function psv_statuses() {
	return array(
		'checked_in'  => __( 'Checked in', 'payandserve-visitors' ),
		'checked_out' => __( 'Checked out', 'payandserve-visitors' ),
	);
}

/**
 * Human labels for every visitor field (used by the profile, edit form and exports).
 */
function psv_field_labels() {
	return array(
		'visitor_code'       => __( 'Visitor ID', 'payandserve-visitors' ),
		'full_name'          => __( 'Full name', 'payandserve-visitors' ),
		'mobile'             => __( 'Mobile', 'payandserve-visitors' ),
		'email'              => __( 'Email', 'payandserve-visitors' ),
		'gender'             => __( 'Gender', 'payandserve-visitors' ),
		'age'                => __( 'Age', 'payandserve-visitors' ),
		'address'            => __( 'Address', 'payandserve-visitors' ),
		'city'               => __( 'City', 'payandserve-visitors' ),
		'state'              => __( 'State', 'payandserve-visitors' ),
		'category'           => __( 'Category', 'payandserve-visitors' ),
		'purpose'            => __( 'Purpose of visit', 'payandserve-visitors' ),
		'person_to_meet'     => __( 'Person to meet', 'payandserve-visitors' ),
		'department_id'      => __( 'Department', 'payandserve-visitors' ),
		'appointment_status' => __( 'Appointment', 'payandserve-visitors' ),
		'message'            => __( 'Message', 'payandserve-visitors' ),
		'company_name'       => __( 'Company / organisation', 'payandserve-visitors' ),
		'relationship'       => __( 'Relationship to employee', 'payandserve-visitors' ),
		'position_applied'   => __( 'Position applied for', 'payandserve-visitors' ),
		'experience_level'   => __( 'Experience', 'payandserve-visitors' ),
		'experience_years'   => __( 'Years of experience', 'payandserve-visitors' ),
		'qualification'      => __( 'Qualification', 'payandserve-visitors' ),
		'interview_round'    => __( 'Interview round', 'payandserve-visitors' ),
		'interviewer_name'   => __( 'Interviewer', 'payandserve-visitors' ),
		'business_name'      => __( 'Business name', 'payandserve-visitors' ),
		'business_type'      => __( 'Business type', 'payandserve-visitors' ),
		'loan_requirement'   => __( 'Loan requirement (INR)', 'payandserve-visitors' ),
		'business_city'      => __( 'Business city', 'payandserve-visitors' ),
		'visit_reason'       => __( 'Reason for visit', 'payandserve-visitors' ),
	);
}

/**
 * Display value for coded fields.
 *
 * @param string $field Field.
 * @param mixed  $value Value.
 */
function psv_display_value( $field, $value ) {
	if ( null === $value || '' === $value ) {
		return '';
	}
	switch ( $field ) {
		case 'gender':
			$g = array(
				'male'              => __( 'Male', 'payandserve-visitors' ),
				'female'            => __( 'Female', 'payandserve-visitors' ),
				'other'             => __( 'Other', 'payandserve-visitors' ),
				'prefer_not_to_say' => __( 'Prefer not to say', 'payandserve-visitors' ),
			);
			return isset( $g[ $value ] ) ? $g[ $value ] : $value;
		case 'appointment_status':
			return 'with_appointment' === $value ? __( 'With appointment', 'payandserve-visitors' ) : __( 'Without appointment', 'payandserve-visitors' );
		case 'experience_level':
			return 'experienced' === $value ? __( 'Experienced', 'payandserve-visitors' ) : __( 'Fresher', 'payandserve-visitors' );
		case 'category':
			return PSV_Visitors::category_name( $value );
		case 'department_id':
			return PSV_Visitors::department_name( (int) $value );
		case 'loan_requirement':
			return '₹' . number_format_i18n( (float) $value );
		case 'experience_years':
			return rtrim( rtrim( number_format( (float) $value, 1, '.', '' ), '0' ), '.' );
	}
	return (string) $value;
}

/**
 * Best-effort client IP for rate limiting (not trusted for anything else).
 */
function psv_client_ip() {
	$ip = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
	return filter_var( $ip, FILTER_VALIDATE_IP ) ? $ip : '0.0.0.0';
}

/**
 * Logo URL from settings, falling back to the bundled Pay&Serve logo.
 */
function psv_logo_url() {
	$id = (int) PSV_Settings::get( 'logo_id' );
	if ( $id ) {
		$src = wp_get_attachment_image_url( $id, 'medium' );
		if ( $src ) {
			return $src;
		}
	}
	return PSV_URL . 'assets/img/logo.png';
}

/**
 * Indian states and union territories.
 */
function psv_states() {
	return array( 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry' );
}

/**
 * Website tile colours per category: [ background tint, accent ].
 *
 * @param string $slug Category.
 */
function psv_default_category_colors( $slug ) {
	$map = array(
		'interview'        => array( '#E4F0FF', '#2E6BF6' ),
		'ldp-customer'     => array( '#DFF7F0', '#0E9F74' ),
		'interviewer-hr'   => array( '#EEE8FF', '#6C4BF0' ),
		'business-partner' => array( '#FFF1D6', '#D98A00' ),
		'general'          => array( '#DDF5FC', '#0FA3C9' ),
		'job-seeker'       => array( '#FFE6EC', '#E0456B' ),
		'employee-guest'   => array( '#E7F6DF', '#4A9F2A' ),
		'other'            => array( '#ECEFF5', '#56627D' ),
	);
	return isset( $map[ $slug ] ) ? $map[ $slug ] : array( '#ECEFF5', '#56627D' );
}

/**
 * Colours of a category row, falling back to the defaults.
 *
 * @param array $c Category row.
 */
function psv_category_colors( array $c ) {
	$d = psv_default_category_colors( $c['slug'] );
	return array(
		! empty( $c['tint'] ) ? $c['tint'] : $d[0],
		! empty( $c['accent'] ) ? $c['accent'] : $d[1],
	);
}

/**
 * Company name as HTML with the "&" in the accent colour, like the website logo.
 *
 * @param string $name Name.
 */
function psv_brand_name_html( $name ) {
	return str_replace( '&amp;', '<span class="psv-amp">&amp;</span>', esc_html( $name ) );
}

/**
 * URL of the kiosk page, optionally opening a category straight away.
 *
 * @param string $category Category slug.
 */
function psv_kiosk_url( $category = '' ) {
	$id  = (int) PSV_Settings::get( 'kiosk_page_id' );
	$url = $id && 'publish' === get_post_status( $id ) ? get_permalink( $id ) : '';
	if ( $url && $category ) {
		$url = add_query_arg( 'category', $category, $url );
	}
	return $url;
}
