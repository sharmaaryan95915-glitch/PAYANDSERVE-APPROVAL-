<?php
/**
 * Appearance → Customize → Pay&Serve theme.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Sanitise a 0/1 checkbox.
 *
 * @param mixed $v Value.
 */
function pst_sanitize_bool( $v ) {
	return empty( $v ) ? 0 : 1;
}

/**
 * Sanitise a choice against the control's choices.
 *
 * @param string               $v       Value.
 * @param WP_Customize_Setting $setting Setting.
 */
function pst_sanitize_choice( $v, $setting ) {
	$choices = $setting->manager->get_control( $setting->id )->choices;
	return array_key_exists( $v, $choices ) ? $v : $setting->default;
}

/**
 * Sanitise a time zone.
 *
 * @param string $v Value.
 */
function pst_sanitize_tz( $v ) {
	return '' === $v || in_array( $v, timezone_identifiers_list(), true ) ? $v : '';
}

/**
 * Registers the panel, sections, settings and controls.
 *
 * @param WP_Customize_Manager $wp WP_Customize_Manager.
 */
function pst_customize_register( $wp ) {
	$d = pst_defaults();

	$wp->add_panel(
		'pst',
		array(
			'title'       => __( 'Pay&Serve theme', 'payandserve' ),
			'description' => __( 'Logo, colours, wording and layout. Upload the logo in Site Identity.', 'payandserve' ),
			'priority'    => 25,
		)
	);
	$sections = array(
		'pst_brand'  => __( 'Brand & colours', 'payandserve' ),
		'pst_home'   => __( 'Home welcome screen', 'payandserve' ),
		'pst_header' => __( 'Header', 'payandserve' ),
		'pst_footer' => __( 'Footer', 'payandserve' ),
		'pst_layout' => __( 'Typography & layout', 'payandserve' ),
	);
	$p = 10;
	foreach ( $sections as $id => $title ) {
		$wp->add_section(
			$id,
			array(
				'title'    => $title,
				'panel'    => 'pst',
				'priority' => $p,
			)
		);
		$p += 10;
	}

	$add = function ( $key, $section, $label, $type = 'text', $args = array() ) use ( $wp, $d ) {
		$sanitize = array(
			'text'     => 'sanitize_text_field',
			'textarea' => 'sanitize_textarea_field',
			'checkbox' => 'pst_sanitize_bool',
			'color'    => 'sanitize_hex_color',
			'number'   => 'absint',
			'select'   => 'pst_sanitize_choice',
			'radio'    => 'pst_sanitize_choice',
			'url'      => 'esc_url_raw',
			'dropdown-pages' => 'absint',
		);
		$wp->add_setting(
			$key,
			array(
				'default'           => $d[ $key ],
				'sanitize_callback' => isset( $args['sanitize'] ) ? $args['sanitize'] : $sanitize[ $type ],
				'transport'         => isset( $args['live'] ) && $args['live'] ? 'postMessage' : 'refresh',
			)
		);
		$control = array(
			'label'       => $label,
			'section'     => $section,
			'type'        => $type,
			'description' => isset( $args['help'] ) ? $args['help'] : '',
		);
		if ( isset( $args['choices'] ) ) {
			$control['choices'] = $args['choices'];
		}
		if ( isset( $args['input_attrs'] ) ) {
			$control['input_attrs'] = $args['input_attrs'];
		}
		if ( 'color' === $type ) {
			$wp->add_control( new WP_Customize_Color_Control( $wp, $key, $control ) );
		} else {
			$wp->add_control( $key, $control );
		}
	};

	// Brand & colours.
	$add( 'brand_name', 'pst_brand', __( 'Name next to the logo', 'payandserve' ), 'text', array( 'live' => true, 'help' => __( 'An "&" is shown in the accent colour, like the website.', 'payandserve' ) ) );
	$add( 'brand_sub', 'pst_brand', __( 'Small line under the name', 'payandserve' ), 'text', array( 'live' => true ) );
	$add( 'show_brand_name', 'pst_brand', __( 'Show the name next to the logo', 'payandserve' ), 'checkbox' );
	$add( 'color_ink', 'pst_brand', __( 'Headings & dark text', 'payandserve' ), 'color', array( 'live' => true ) );
	$add( 'color_soft', 'pst_brand', __( 'Body text', 'payandserve' ), 'color', array( 'live' => true ) );
	$add( 'color_primary', 'pst_brand', __( 'Primary (buttons & links)', 'payandserve' ), 'color', array( 'live' => true ) );
	$add( 'color_accent', 'pst_brand', __( 'Accent (the "&", highlights)', 'payandserve' ), 'color', array( 'live' => true ) );
	$add( 'color_bg', 'pst_brand', __( 'Page background', 'payandserve' ), 'color', array( 'live' => true ) );
	$add( 'color_success', 'pst_brand', __( 'Success / secure icon', 'payandserve' ), 'color', array( 'live' => true ) );
	$add( 'sync_kiosk', 'pst_brand', __( 'Use these colours on the visitor kiosk too', 'payandserve' ), 'checkbox', array( 'help' => __( 'Needs the Pay&Serve Visitor Management plugin. Each visitor type keeps its own tile colour (Visitors → Settings → Categories).', 'payandserve' ) ) );

	// Home welcome screen.
	$add(
		'home_layout',
		'pst_home',
		__( 'Home page shows', 'payandserve' ),
		'radio',
		array(
			'choices' => array(
				'welcome' => __( 'The visitor welcome screen (like the website)', 'payandserve' ),
				'page'    => __( 'Normal content (Settings → Reading)', 'payandserve' ),
			),
		)
	);
	$add( 'hero_line1', 'pst_home', __( 'Heading, line 1', 'payandserve' ), 'text', array( 'live' => true ) );
	$add( 'hero_line2', 'pst_home', __( 'Heading, line 2 (lighter)', 'payandserve' ), 'text', array( 'live' => true ) );
	$add( 'hero_text', 'pst_home', __( 'Intro text', 'payandserve' ), 'textarea', array( 'live' => true ) );
	$add( 'tiles_heading', 'pst_home', __( 'Small heading above the tiles', 'payandserve' ), 'text', array( 'live' => true, 'help' => __( 'Optional, e.g. "Choose your visitor type".', 'payandserve' ) ) );
	$add(
		'tile_columns',
		'pst_home',
		__( 'Tiles per row on large screens', 'payandserve' ),
		'select',
		array(
			'choices'  => array(
				'2' => '2',
				'3' => '3',
				'4' => '4',
			),
			'sanitize' => 'absint',
		)
	);
	$add( 'show_tile_text', 'pst_home', __( 'Show the short description on each tile', 'payandserve' ), 'checkbox' );
	$add( 'show_watermark', 'pst_home', __( 'Show the large faded logo in the background', 'payandserve' ), 'checkbox' );
	$add( 'kiosk_page', 'pst_home', __( 'Tiles open this page', 'payandserve' ), 'dropdown-pages', array( 'help' => __( 'Leave empty to use the plugin\'s "Visitor Check-in" page. The chosen visitor type opens straight away.', 'payandserve' ) ) );
	$add( 'show_home_content', 'pst_home', __( 'Also show the front page\'s own content under the tiles', 'payandserve' ), 'checkbox', array( 'help' => __( 'Only when a static front page is set in Settings → Reading.', 'payandserve' ) ) );

	// Header.
	$add( 'show_clock', 'pst_header', __( 'Show the live clock', 'payandserve' ), 'checkbox' );
	$zones = array( '' => __( 'Same as the visitor plugin (or IST)', 'payandserve' ) );
	foreach ( timezone_identifiers_list() as $tz ) {
		$zones[ $tz ] = $tz;
	}
	$add( 'clock_timezone', 'pst_header', __( 'Clock time zone', 'payandserve' ), 'select', array( 'choices' => $zones, 'sanitize' => 'pst_sanitize_tz' ) );
	$add( 'show_menu', 'pst_header', __( 'Show the header menu', 'payandserve' ), 'checkbox', array( 'help' => __( 'Hidden on the welcome screen so it stays clean, like the website.', 'payandserve' ) ) );
	$add( 'sticky_header', 'pst_header', __( 'Keep the header at the top while scrolling', 'payandserve' ), 'checkbox' );
	$add( 'header_button', 'pst_header', __( 'Button text', 'payandserve' ), 'text', array( 'help' => __( 'Optional button at the end of the menu, e.g. "Check in".', 'payandserve' ) ) );
	$add( 'header_button_url', 'pst_header', __( 'Button link', 'payandserve' ), 'url' );

	// Footer.
	$add( 'footer_note', 'pst_footer', __( 'Privacy note', 'payandserve' ), 'textarea', array( 'live' => true ) );
	$add( 'show_staff_link', 'pst_footer', __( 'Show the staff sign-in link', 'payandserve' ), 'checkbox' );
	$add( 'staff_label', 'pst_footer', __( 'Staff link text', 'payandserve' ), 'text', array( 'live' => true ) );
	$add( 'show_footer_menu', 'pst_footer', __( 'Show the footer menu', 'payandserve' ), 'checkbox' );
	$add( 'copyright', 'pst_footer', __( 'Copyright line', 'payandserve' ), 'text', array( 'live' => true, 'help' => __( 'Leave empty for "© year Site name". {year} is replaced with the current year.', 'payandserve' ) ) );

	// Typography & layout.
	$add( 'google_fonts', 'pst_layout', __( 'Use the Sora & Figtree fonts (Google Fonts)', 'payandserve' ), 'checkbox' );
	$add( 'font_size', 'pst_layout', __( 'Base text size (px)', 'payandserve' ), 'number', array( 'live' => true, 'input_attrs' => array( 'min' => 14, 'max' => 20 ) ) );
	$add( 'container_width', 'pst_layout', __( 'Maximum page width (px)', 'payandserve' ), 'number', array( 'live' => true, 'input_attrs' => array( 'min' => 960, 'max' => 1600, 'step' => 20 ) ) );
	$add( 'radius', 'pst_layout', __( 'Corner roundness (px)', 'payandserve' ), 'number', array( 'live' => true, 'input_attrs' => array( 'min' => 0, 'max' => 32 ) ) );

	$wp->get_setting( 'blogname' )->transport = 'postMessage';
}
add_action( 'customize_register', 'pst_customize_register' );

/**
 * Live preview script.
 */
function pst_customize_preview() {
	wp_enqueue_script( 'pst-customize-preview', PST_URL . '/assets/js/customize-preview.js', array( 'customize-preview' ), PST_VERSION, true );
}
add_action( 'customize_preview_init', 'pst_customize_preview' );
