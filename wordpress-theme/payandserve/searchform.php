<?php
/**
 * Search form.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$pst_id = wp_unique_id( 'pst-search-' );
?>
<form role="search" method="get" class="pst-search" action="<?php echo esc_url( home_url( '/' ) ); ?>">
	<label class="screen-reader-text" for="<?php echo esc_attr( $pst_id ); ?>"><?php esc_html_e( 'Search for:', 'payandserve' ); ?></label>
	<?php echo pst_icon( 'search' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
	<input type="search" id="<?php echo esc_attr( $pst_id ); ?>" name="s" value="<?php echo esc_attr( get_search_query() ); ?>" placeholder="<?php esc_attr_e( 'Search…', 'payandserve' ); ?>" />
	<button type="submit" class="pst-btn pst-btn-primary pst-btn-sm"><?php esc_html_e( 'Search', 'payandserve' ); ?></button>
</form>
