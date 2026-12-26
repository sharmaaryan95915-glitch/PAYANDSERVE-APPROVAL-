<?php
/**
 * Header.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="<?php echo esc_attr( pst_mod( 'color_bg' ) ); ?>" />
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<a class="screen-reader-text skip-link" href="#content"><?php esc_html_e( 'Skip to content', 'payandserve' ); ?></a>
<div class="pst-site">
<?php if ( pst_is_welcome() && pst_mod( 'show_watermark' ) ) : ?>
	<img class="pst-watermark" src="<?php echo esc_url( pst_logo_url() ); ?>" alt="" aria-hidden="true" />
<?php endif; ?>
<header class="pst-header" role="banner">
	<div class="pst-container pst-header-inner">
		<?php pst_brand(); ?>
		<?php $pst_show_menu = pst_mod( 'show_menu' ) && ! pst_is_welcome(); ?>
		<?php if ( $pst_show_menu ) : ?>
			<button class="pst-menu-toggle" type="button" aria-expanded="false" aria-controls="pst-nav" data-pst-menu-toggle>
				<?php echo pst_icon( 'menu', 'pst-open' ) . pst_icon( 'x', 'pst-close' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				<span class="screen-reader-text"><?php esc_html_e( 'Menu', 'payandserve' ); ?></span>
			</button>
			<nav id="pst-nav" class="pst-nav" aria-label="<?php esc_attr_e( 'Main', 'payandserve' ); ?>">
				<?php
				wp_nav_menu(
					array(
						'theme_location' => 'primary',
						'container'      => false,
						'menu_class'     => 'pst-menu',
						'depth'          => 2,
						'fallback_cb'    => 'pst_menu_fallback',
					)
				);
				?>
				<?php if ( pst_mod( 'header_button' ) && pst_mod( 'header_button_url' ) ) : ?>
					<a class="pst-btn pst-btn-primary pst-btn-sm" href="<?php echo esc_url( pst_mod( 'header_button_url' ) ); ?>"><?php echo esc_html( pst_mod( 'header_button' ) ); ?></a>
				<?php endif; ?>
			</nav>
		<?php endif; ?>
		<?php
		if ( pst_mod( 'show_clock' ) ) {
			pst_clock();
		}
		?>
	</div>
</header>
<div id="content" class="pst-content">
