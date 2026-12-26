<?php
/**
 * Small template helpers.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Inline SVG icon (Lucide, ISC licence).
 *
 * @param string $name  Icon.
 * @param string $class Extra class.
 */
function pst_icon( $name, $class = '' ) {
	static $icons = null;
	if ( null === $icons ) {
		$icons = require PST_DIR . '/inc/icons.php';
	}
	if ( ! isset( $icons[ $name ] ) ) {
		return '';
	}
	return '<svg class="pst-icon ' . esc_attr( $class ) . '" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' . $icons[ $name ] . '</svg>';
}

/**
 * Logo image URL (Customizer logo, else the plugin's logo, else the bundled Pay&Serve logo).
 */
function pst_logo_url() {
	$id = (int) get_theme_mod( 'custom_logo' );
	if ( $id ) {
		$src = wp_get_attachment_image_url( $id, 'full' );
		if ( $src ) {
			return $src;
		}
	}
	return PST_URL . '/assets/img/logo.png';
}

/**
 * Brand block: logo + name with the "&" in the accent colour + small line under it.
 */
function pst_brand() {
	$name = pst_mod( 'brand_name' );
	$name = '' !== trim( $name ) ? $name : get_bloginfo( 'name' );
	echo '<a class="pst-brand" href="' . esc_url( home_url( '/' ) ) . '" rel="home" aria-label="' . esc_attr( $name ) . '">';
	echo '<img src="' . esc_url( pst_logo_url() ) . '" alt="" width="40" height="40" />';
	if ( pst_mod( 'show_brand_name' ) ) {
		echo '<span class="pst-brand-text"><span class="pst-brand-name">' . str_replace( '&amp;', '<span class="pst-amp">&amp;</span>', esc_html( $name ) ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped above.
		if ( '' !== trim( pst_mod( 'brand_sub' ) ) ) {
			echo '<span class="pst-brand-sub">' . esc_html( pst_mod( 'brand_sub' ) ) . '</span>';
		}
		echo '</span>';
	}
	echo '</a>';
}

/**
 * Live clock (filled in by theme.js).
 */
function pst_clock() {
	echo '<div class="pst-clock" data-pst-clock aria-live="off"><div class="pst-clock-time"><span data-pst-hm>--:--</span><small data-pst-ampm></small></div><div class="pst-clock-date"><span data-pst-date></span> · <span data-pst-tz></span></div></div>';
}

/**
 * Post meta line.
 */
function pst_post_meta() {
	echo '<p class="pst-meta">' . pst_icon( 'calendar-days' ) . '<time datetime="' . esc_attr( get_the_date( DATE_W3C ) ) . '">' . esc_html( get_the_date() ) . '</time>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	$cats = get_the_category_list( ', ' );
	if ( $cats && 'post' === get_post_type() ) {
		echo '<span class="pst-dot">·</span>' . wp_kses_post( $cats );
	}
	echo '</p>';
}

/**
 * Pagination for archives.
 */
function pst_pagination() {
	the_posts_pagination(
		array(
			'mid_size'  => 1,
			'prev_text' => pst_icon( 'arrow-left' ) . '<span class="screen-reader-text">' . __( 'Previous', 'payandserve' ) . '</span>',
			'next_text' => '<span class="screen-reader-text">' . __( 'Next', 'payandserve' ) . '</span>' . pst_icon( 'arrow-right' ),
		)
	);
}

/**
 * Fallback for the header menu when none is assigned.
 */
function pst_menu_fallback() {
	if ( ! current_user_can( 'edit_theme_options' ) ) {
		return;
	}
	echo '<ul class="pst-menu"><li><a href="' . esc_url( admin_url( 'nav-menus.php' ) ) . '">' . esc_html__( 'Add a menu', 'payandserve' ) . '</a></li></ul>';
}
