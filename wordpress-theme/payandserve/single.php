<?php
/**
 * Single post.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
get_header();
?>
<main class="pst-container pst-main">
	<?php
	while ( have_posts() ) :
		the_post();
		?>
		<article id="post-<?php the_ID(); ?>" <?php post_class( 'pst-article' ); ?>>
			<header class="pst-page-head">
				<?php pst_post_meta(); ?>
				<?php the_title( '<h1>', '</h1>' ); ?>
			</header>
			<?php if ( has_post_thumbnail() ) : ?>
				<figure class="pst-hero-image"><?php the_post_thumbnail( 'large' ); ?></figure>
			<?php endif; ?>
			<div class="pst-panel entry-content">
				<?php
				the_content();
				wp_link_pages( array( 'before' => '<nav class="pst-page-links">', 'after' => '</nav>' ) );
				?>
				<?php if ( has_tag() ) : ?>
					<p class="pst-tags"><?php the_tags( '', ' ' ); ?></p>
				<?php endif; ?>
			</div>
			<nav class="pst-post-nav">
				<?php
				previous_post_link( '<div class="pst-prev">%link</div>', pst_icon( 'arrow-left' ) . '<span>%title</span>' );
				next_post_link( '<div class="pst-next">%link</div>', '<span>%title</span>' . pst_icon( 'arrow-right' ) );
				?>
			</nav>
		</article>
		<?php
		if ( comments_open() || get_comments_number() ) {
			comments_template();
		}
	endwhile;
	?>
</main>
<?php
get_footer();
