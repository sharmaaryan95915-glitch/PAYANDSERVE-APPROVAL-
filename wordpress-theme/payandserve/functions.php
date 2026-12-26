<?php
/**
 * Pay&Serve theme setup.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'PST_VERSION', '1.0.0' );
define( 'PST_DIR', get_template_directory() );
define( 'PST_URL', get_template_directory_uri() );

require PST_DIR . '/inc/defaults.php';
require PST_DIR . '/inc/template-tags.php';
require PST_DIR . '/inc/customizer.php';

/**
 * Theme supports, menus and image sizes.
 */
function pst_setup() {
	load_theme_textdomain( 'payandserve', PST_DIR . '/languages' );
	add_theme_support( 'title-tag' );
	add_theme_support( 'automatic-feed-links' );
	add_theme_support( 'post-thumbnails' );
	add_theme_support( 'html5', array( 'search-form', 'comment-form', 'comment-list', 'gallery', 'caption', 'style', 'script', 'navigation-widgets' ) );
	add_theme_support(
		'custom-logo',
		array(
			'height'      => 160,
			'width'       => 160,
			'flex-height' => true,
			'flex-width'  => true,
		)
	);
	add_theme_support( 'align-wide' );
	add_theme_support( 'responsive-embeds' );
	add_theme_support( 'wp-block-styles' );
	add_theme_support( 'editor-styles' );
	add_editor_style( 'assets/css/editor.css' );
	add_theme_support( 'customize-selective-refresh-widgets' );
	add_theme_support(
		'editor-color-palette',
		array(
			array( 'name' => __( 'Ink', 'payandserve' ), 'slug' => 'ink', 'color' => '#0A1A3F' ),
			array( 'name' => __( 'Royal blue', 'payandserve' ), 'slug' => 'royal', 'color' => '#2E6BF6' ),
			array( 'name' => __( 'Cyan', 'payandserve' ), 'slug' => 'cyan', 'color' => '#2CC7EE' ),
			array( 'name' => __( 'Mist', 'payandserve' ), 'slug' => 'mist', 'color' => '#EEF3FB' ),
			array( 'name' => __( 'Marigold', 'payandserve' ), 'slug' => 'marigold', 'color' => '#FFB21E' ),
			array( 'name' => __( 'Mint', 'payandserve' ), 'slug' => 'mint', 'color' => '#12B886' ),
			array( 'name' => __( 'Coral', 'payandserve' ), 'slug' => 'coral', 'color' => '#F2545B' ),
			array( 'name' => __( 'White', 'payandserve' ), 'slug' => 'white', 'color' => '#FFFFFF' ),
		)
	);
	register_nav_menus(
		array(
			'primary' => __( 'Header menu', 'payandserve' ),
			'footer'  => __( 'Footer menu', 'payandserve' ),
		)
	);
	add_image_size( 'pst-card', 720, 450, true );
}
add_action( 'after_setup_theme', 'pst_setup' );

/**
 * Content width for embeds.
 */
function pst_content_width() {
	$GLOBALS['content_width'] = 760;
}
add_action( 'after_setup_theme', 'pst_content_width', 0 );

/**
 * Footer widget areas.
 */
function pst_widgets() {
	for ( $i = 1; $i <= 3; $i++ ) {
		register_sidebar(
			array(
				/* translators: %d: column number */
				'name'          => sprintf( __( 'Footer column %d', 'payandserve' ), $i ),
				'id'            => 'footer-' . $i,
				'description'   => __( 'Shown above the footer bar on every page except the home welcome screen.', 'payandserve' ),
				'before_widget' => '<section id="%1$s" class="widget %2$s">',
				'after_widget'  => '</section>',
				'before_title'  => '<h2 class="widget-title">',
				'after_title'   => '</h2>',
			)
		);
	}
}
add_action( 'widgets_init', 'pst_widgets' );

/**
 * Styles and scripts.
 */
function pst_assets() {
	if ( pst_mod( 'google_fonts' ) ) {
		wp_enqueue_style( 'pst-fonts', 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Sora:wght@500;600;700&display=swap', array(), null ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion
	}
	wp_enqueue_style( 'pst-theme', PST_URL . '/assets/css/theme.css', array(), PST_VERSION );
	wp_add_inline_style( 'pst-theme', pst_dynamic_css() );
	wp_enqueue_script( 'pst-theme', PST_URL . '/assets/js/theme.js', array(), PST_VERSION, true );
	wp_localize_script( 'pst-theme', 'PST', array( 'timezone' => pst_timezone() ) );
	if ( is_singular() && comments_open() && get_option( 'thread_comments' ) ) {
		wp_enqueue_script( 'comment-reply' );
	}
}
add_action( 'wp_enqueue_scripts', 'pst_assets' );

/**
 * CSS variables from the Customizer.
 */
function pst_dynamic_css() {
	$v = array(
		'--pst-ink'     => pst_mod( 'color_ink' ),
		'--pst-soft'    => pst_mod( 'color_soft' ),
		'--pst-primary' => pst_mod( 'color_primary' ),
		'--pst-accent'  => pst_mod( 'color_accent' ),
		'--pst-bg'      => pst_mod( 'color_bg' ),
		'--pst-mint'    => pst_mod( 'color_success' ),
		'--pst-max'     => absint( pst_mod( 'container_width' ) ) . 'px',
		'--pst-radius'  => absint( pst_mod( 'radius' ) ) . 'px',
		'--pst-base'    => absint( pst_mod( 'font_size' ) ) . 'px',
	);
	$css = ':root{';
	foreach ( $v as $k => $val ) {
		$css .= $k . ':' . esc_attr( $val ) . ';';
	}
	$css .= '}';
	if ( ! pst_mod( 'google_fonts' ) ) {
		$css .= ':root{--pst-font-display:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--pst-font-body:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;}';
	}
	// Keep the visitor kiosk (plugin) in the same colours as the theme.
	if ( pst_mod( 'sync_kiosk' ) ) {
		$css .= '.psv-kiosk.psv-kiosk{--psv-primary:' . esc_attr( pst_mod( 'color_primary' ) ) . ';--psv-accent:' . esc_attr( pst_mod( 'color_accent' ) ) . ';--psv-ink:' . esc_attr( pst_mod( 'color_ink' ) ) . ';--psv-soft:' . esc_attr( pst_mod( 'color_soft' ) ) . ';--psv-bg:' . esc_attr( pst_mod( 'color_bg' ) ) . ';}';
	}
	return $css;
}

/**
 * Body classes.
 *
 * @param array $classes Classes.
 */
function pst_body_class( $classes ) {
	if ( pst_mod( 'sticky_header' ) ) {
		$classes[] = 'pst-sticky';
	}
	if ( pst_is_welcome() ) {
		$classes[] = 'pst-welcome';
	}
	return $classes;
}
add_filter( 'body_class', 'pst_body_class' );

/**
 * Nicer excerpt ending.
 */
add_filter(
	'excerpt_more',
	function () {
		return '…';
	}
);

/**
 * Notice after activation if the visitor plugin is missing.
 */
function pst_plugin_notice() {
	if ( pst_has_plugin() || ! current_user_can( 'install_plugins' ) ) {
		return;
	}
	$screen = get_current_screen();
	if ( $screen && in_array( $screen->id, array( 'themes', 'dashboard' ), true ) ) {
		echo '<div class="notice notice-info"><p>' . esc_html__( 'The Pay&Serve theme works best with the Pay&Serve Visitor Management plugin: install and activate it so the home-page tiles open the visitor check-in kiosk.', 'payandserve' ) . '</p></div>';
	}
}
add_action( 'admin_notices', 'pst_plugin_notice' );
