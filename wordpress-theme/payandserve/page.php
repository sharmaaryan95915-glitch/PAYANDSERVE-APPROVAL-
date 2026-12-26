<?php
/**
 * Pages.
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
				<?php the_title( '<h1>', '</h1>' ); ?>
				<?php if ( has_excerpt() ) : ?>
					<p class="pst-lead"><?php echo esc_html( get_the_excerpt() ); ?></p>
				<?php endif; ?>
			</header>
			<?php if ( has_post_thumbnail() ) : ?>
				<figure class="pst-hero-image"><?php the_post_thumbnail( 'large' ); ?></figure>
			<?php endif; ?>
			<div class="pst-panel entry-content">
				<?php
				the_content();
				wp_link_pages( array( 'before' => '<nav class="pst-page-links">', 'after' => '</nav>' ) );
				?>
			</div>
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
