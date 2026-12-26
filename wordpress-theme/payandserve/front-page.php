<?php
/**
 * Home page: the visitor welcome screen, exactly like the website.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( 'welcome' !== pst_mod( 'home_layout' ) ) {
	// Normal behaviour: latest posts or the static front page.
	if ( 'page' === get_option( 'show_on_front' ) ) {
		require PST_DIR . '/page.php';
	} else {
		require PST_DIR . '/index.php';
	}
	return;
}

get_header();
$pst_cats = pst_categories();
$pst_cols = max( 2, min( 4, (int) pst_mod( 'tile_columns' ) ) );
?>
<main class="pst-container pst-welcome-main">
	<section class="pst-hero">
		<h1><span data-pst-line1><?php echo esc_html( pst_mod( 'hero_line1' ) ); ?></span><span class="pst-hero-soft" data-pst-line2<?php echo '' === trim( pst_mod( 'hero_line2' ) ) ? ' hidden' : ''; ?>><?php echo esc_html( pst_mod( 'hero_line2' ) ); ?></span></h1>
		<p data-pst-intro<?php echo '' === trim( pst_mod( 'hero_text' ) ) ? ' hidden' : ''; ?>><?php echo esc_html( pst_mod( 'hero_text' ) ); ?></p>
	</section>

	<p class="pst-tiles-heading" data-pst-tiles-heading<?php echo '' === trim( pst_mod( 'tiles_heading' ) ) ? ' hidden' : ''; ?>><?php echo esc_html( pst_mod( 'tiles_heading' ) ); ?></p>
	<section class="pst-tiles pst-cols-<?php echo (int) $pst_cols; ?>" aria-label="<?php esc_attr_e( 'Choose your visitor type', 'payandserve' ); ?>">
		<?php foreach ( $pst_cats as $pst_i => $pst_c ) : ?>
			<a class="pst-tile" href="<?php echo esc_url( pst_tile_url( $pst_c['slug'] ) ); ?>" style="<?php echo esc_attr( '--tint:' . $pst_c['tint'] . ';--accent:' . $pst_c['accent'] . ';--i:' . $pst_i ); ?>">
				<span class="pst-tile-icon"><?php echo pst_icon( $pst_c['icon'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
				<span class="pst-tile-name"><?php echo esc_html( $pst_c['name'] ); ?></span>
				<?php if ( pst_mod( 'show_tile_text' ) && $pst_c['blurb'] ) : ?>
					<span class="pst-tile-blurb"><?php echo esc_html( $pst_c['blurb'] ); ?></span>
				<?php endif; ?>
				<?php echo pst_icon( 'arrow-right', 'pst-tile-go' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
			</a>
		<?php endforeach; ?>
	</section>

	<?php if ( ! pst_has_plugin() && current_user_can( 'install_plugins' ) ) : ?>
		<p class="pst-admin-hint"><?php esc_html_e( 'Only you can see this: install and activate the Pay&Serve Visitor Management plugin so these tiles open the check-in kiosk.', 'payandserve' ); ?></p>
	<?php endif; ?>

	<?php
	if ( pst_mod( 'show_home_content' ) && 'page' === get_option( 'show_on_front' ) ) :
		while ( have_posts() ) :
			the_post();
			if ( '' !== trim( get_the_content() ) ) :
				?>
				<div class="pst-home-content entry-content"><?php the_content(); ?></div>
				<?php
			endif;
		endwhile;
	endif;
	?>
</main>
<?php
get_footer();
