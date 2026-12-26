<?php
/**
 * Nothing found.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<div class="pst-panel pst-empty">
	<?php echo pst_icon( 'search' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
	<p><?php esc_html_e( 'Nothing here yet.', 'payandserve' ); ?></p>
	<?php get_search_form(); ?>
</div>
