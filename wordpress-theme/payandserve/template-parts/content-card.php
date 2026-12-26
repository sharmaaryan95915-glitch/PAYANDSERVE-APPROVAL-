<?php
/**
 * Post card used in lists. The title link stretches over the whole card.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<article id="post-<?php the_ID(); ?>" <?php post_class( 'pst-card' ); ?>>
	<?php if ( has_post_thumbnail() ) : ?>
		<div class="pst-card-image"><?php the_post_thumbnail( 'pst-card' ); ?></div>
	<?php endif; ?>
	<div class="pst-card-body">
		<?php pst_post_meta(); ?>
		<h2 class="pst-card-title"><a class="pst-card-link" href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h2>
		<p class="pst-card-excerpt"><?php echo esc_html( wp_trim_words( get_the_excerpt(), 26 ) ); ?></p>
		<span class="pst-card-more" aria-hidden="true"><?php esc_html_e( 'Read more', 'payandserve' ); ?><?php echo pst_icon( 'arrow-right' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
	</div>
</article>
