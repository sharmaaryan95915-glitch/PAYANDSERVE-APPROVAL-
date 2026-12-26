<?php
/**
 * Not found.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
get_header();
?>
<main class="pst-container pst-main pst-404">
	<p class="pst-404-code">404</p>
	<h1><?php esc_html_e( 'This page isn’t here.', 'payandserve' ); ?></h1>
	<p class="pst-lead"><?php esc_html_e( 'It may have moved. Try the home page or search below.', 'payandserve' ); ?></p>
	<?php get_search_form(); ?>
	<p><a class="pst-btn pst-btn-primary" href="<?php echo esc_url( home_url( '/' ) ); ?>"><?php echo pst_icon( 'house' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php esc_html_e( 'Back to home', 'payandserve' ); ?></a></p>
</main>
<?php
get_footer();
