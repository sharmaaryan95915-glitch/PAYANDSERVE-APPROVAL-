<?php
/**
 * Default values for every Customizer option, and helpers that read them.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Defaults (the website's design and wording).
 */
function pst_defaults() {
	return array(
		// Brand.
		'brand_name'      => 'Pay&Serve',
		'brand_sub'       => __( 'Visitor check-in', 'payandserve' ),
		'show_brand_name' => 1,
		'color_ink'       => '#0A1A3F',
		'color_soft'      => '#3A4A6B',
		'color_primary'   => '#2E6BF6',
		'color_accent'    => '#2CC7EE',
		'color_bg'        => '#EEF3FB',
		'color_success'   => '#12B886',
		'sync_kiosk'      => 1,
		// Typography & layout.
		'google_fonts'    => 1,
		'font_size'       => 16,
		'container_width' => 1280,
		'radius'          => 22,
		// Header.
		'show_clock'      => 1,
		'clock_timezone'  => '',
		'show_menu'       => 1,
		'sticky_header'   => 0,
		'header_button'   => '',
		'header_button_url' => '',
		// Home welcome screen.
		'home_layout'     => 'welcome',
		'hero_line1'      => __( 'Welcome to Pay&Serve.', 'payandserve' ),
		'hero_line2'      => __( 'Tell us why you’re here.', 'payandserve' ),
		'hero_text'       => __( 'Every visitor checks in at this screen before going inside. It takes about two minutes, and you’ll get a digital visitor pass when you’re done.', 'payandserve' ),
		'tiles_heading'   => '',
		'tile_columns'    => 4,
		'show_tile_text'  => 1,
		'show_watermark'  => 1,
		'kiosk_page'      => 0,
		'show_home_content' => 0,
		// Footer.
		'footer_note'     => __( 'Your details and photo are stored securely and used only for office security.', 'payandserve' ),
		'show_staff_link' => 1,
		'staff_label'     => __( 'Staff sign-in', 'payandserve' ),
		'copyright'       => '',
		'show_footer_menu' => 1,
	);
}

/**
 * One theme option.
 *
 * @param string $key Key.
 */
function pst_mod( $key ) {
	$d = pst_defaults();
	return get_theme_mod( $key, isset( $d[ $key ] ) ? $d[ $key ] : '' );
}

/**
 * Is the Pay&Serve Visitor Management plugin active?
 */
function pst_has_plugin() {
	return class_exists( 'PSV_Visitors' ) && function_exists( 'psv_kiosk_url' );
}

/**
 * Is this the welcome screen?
 */
function pst_is_welcome() {
	return is_front_page() && 'welcome' === pst_mod( 'home_layout' );
}

/**
 * Time zone for the header clock.
 */
function pst_timezone() {
	$tz = pst_mod( 'clock_timezone' );
	if ( ! $tz && pst_has_plugin() ) {
		$tz = PSV_Settings::get( 'timezone' );
	}
	if ( ! $tz ) {
		$tz = 'Asia/Kolkata';
	}
	return $tz;
}

/**
 * The eight visitor types. From the plugin (names, order, colours and visibility as set there) or the
 * website's built-in list when the plugin is not active.
 */
function pst_categories() {
	if ( pst_has_plugin() ) {
		$out = array();
		foreach ( PSV_Visitors::categories( true ) as $c ) {
			$col   = psv_category_colors( $c );
			$out[] = array(
				'slug'   => $c['slug'],
				'name'   => $c['name'],
				'blurb'  => $c['description'],
				'tint'   => $col[0],
				'accent' => $col[1],
				'icon'   => psv_category_icon_name( $c['slug'] ),
			);
		}
		return $out;
	}
	return array(
		array( 'slug' => 'interview', 'name' => __( 'Job Applicant / Interview Candidate', 'payandserve' ), 'blurb' => __( 'You have an interview scheduled with us today.', 'payandserve' ), 'tint' => '#E4F0FF', 'accent' => '#2E6BF6', 'icon' => 'briefcase' ),
		array( 'slug' => 'ldp-customer', 'name' => __( 'LDP Customer', 'payandserve' ), 'blurb' => __( 'Loans, credit lines and business support.', 'payandserve' ), 'tint' => '#DFF7F0', 'accent' => '#0E9F74', 'icon' => 'landmark' ),
		array( 'slug' => 'interviewer-hr', 'name' => __( 'Interviewer / HR Visitor', 'payandserve' ), 'blurb' => __( 'Panelists, recruiters and HR partners.', 'payandserve' ), 'tint' => '#EEE8FF', 'accent' => '#6C4BF0', 'icon' => 'user-check' ),
		array( 'slug' => 'business-partner', 'name' => __( 'Business Partner', 'payandserve' ), 'blurb' => __( 'Partners, merchants, vendors and distributors.', 'payandserve' ), 'tint' => '#FFF1D6', 'accent' => '#D98A00', 'icon' => 'handshake' ),
		array( 'slug' => 'general', 'name' => __( 'General Visitor', 'payandserve' ), 'blurb' => __( 'A planned visit or a meeting with our team.', 'payandserve' ), 'tint' => '#DDF5FC', 'accent' => '#0FA3C9', 'icon' => 'user-round' ),
		array( 'slug' => 'job-seeker', 'name' => __( 'Job Seeker', 'payandserve' ), 'blurb' => __( 'Walk in to explore openings and drop your résumé.', 'payandserve' ), 'tint' => '#FFE6EC', 'accent' => '#E0456B', 'icon' => 'graduation-cap' ),
		array( 'slug' => 'employee-guest', 'name' => __( 'Employee Guest', 'payandserve' ), 'blurb' => __( 'Family or friends visiting someone who works here.', 'payandserve' ), 'tint' => '#E7F6DF', 'accent' => '#4A9F2A', 'icon' => 'coffee' ),
		array( 'slug' => 'other', 'name' => __( 'Other', 'payandserve' ), 'blurb' => __( 'Not sure which one fits? Start here.', 'payandserve' ), 'tint' => '#ECEFF5', 'accent' => '#56627D', 'icon' => 'circle-help' ),
	);
}

/**
 * Where a visitor-type tile links to.
 *
 * @param string $slug Category.
 */
function pst_tile_url( $slug ) {
	$page = (int) pst_mod( 'kiosk_page' );
	if ( $page && 'publish' === get_post_status( $page ) ) {
		return add_query_arg( 'category', $slug, get_permalink( $page ) );
	}
	if ( pst_has_plugin() ) {
		$u = psv_kiosk_url( $slug );
		if ( $u ) {
			return $u;
		}
	}
	return '#';
}

/**
 * Staff sign-in URL.
 */
function pst_staff_url() {
	$target = pst_has_plugin() ? admin_url( 'admin.php?page=psv-dashboard' ) : admin_url();
	return is_user_logged_in() ? $target : wp_login_url( $target );
}
