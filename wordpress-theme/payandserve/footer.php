<?php
/**
 * Footer.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$pst_has_widgets = is_active_sidebar( 'footer-1' ) || is_active_sidebar( 'footer-2' ) || is_active_sidebar( 'footer-3' );
$pst_copy        = pst_mod( 'copyright' );
$pst_copy        = '' !== trim( $pst_copy ) ? str_replace( '{year}', wp_date( 'Y' ), $pst_copy ) : '© ' . wp_date( 'Y' ) . ' ' . get_bloginfo( 'name' );
?>
</div><!-- #content -->
<footer class="pst-footer" role="contentinfo">
	<div class="pst-container">
		<?php if ( $pst_has_widgets && ! pst_is_welcome() ) : ?>
			<div class="pst-widgets">
				<?php for ( $pst_i = 1; $pst_i <= 3; $pst_i++ ) : ?>
					<div><?php dynamic_sidebar( 'footer-' . $pst_i ); ?></div>
				<?php endfor; ?>
			</div>
		<?php endif; ?>
		<div class="pst-footer-bar">
			<p class="pst-note"><?php echo pst_icon( 'shield-check' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><span data-pst-note><?php echo esc_html( pst_mod( 'footer_note' ) ); ?></span></p>
			<div class="pst-footer-links">
				<?php
				if ( pst_mod( 'show_footer_menu' ) && has_nav_menu( 'footer' ) ) {
					wp_nav_menu(
						array(
							'theme_location' => 'footer',
							'container'      => false,
							'menu_class'     => 'pst-footer-menu',
							'depth'          => 1,
						)
					);
				}
				?>
				<?php if ( pst_mod( 'show_staff_link' ) ) : ?>
					<a class="pst-staff" href="<?php echo esc_url( pst_staff_url() ); ?>" data-pst-staff><?php echo esc_html( pst_mod( 'staff_label' ) ); ?></a>
				<?php endif; ?>
			</div>
		</div>
		<?php if ( ! pst_is_welcome() ) : ?>
			<p class="pst-copy" data-pst-copy><?php echo esc_html( $pst_copy ); ?></p>
		<?php endif; ?>
	</div>
</footer>
</div><!-- .pst-site -->
<?php wp_footer(); ?>
</body>
</html>
