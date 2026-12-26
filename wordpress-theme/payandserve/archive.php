<?php
/**
 * Archives (also used for search via search.php).
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
get_header();
?>
<main class="pst-container pst-main">
	<header class="pst-page-head pst-page-head-wide">
		<?php if ( is_home() && ! is_front_page() ) : ?>
			<h1><?php single_post_title(); ?></h1>
		<?php elseif ( is_archive() ) : ?>
			<?php the_archive_title( '<h1>', '</h1>' ); ?>
			<?php the_archive_description( '<div class="pst-lead">', '</div>' ); ?>
		<?php elseif ( is_search() ) : ?>
			<h1>
				<?php
				/* translators: %s: search term */
				printf( esc_html__( 'Results for “%s”', 'payandserve' ), esc_html( get_search_query() ) );
				?>
			</h1>
			<?php get_search_form(); ?>
		<?php else : ?>
			<h1><?php esc_html_e( 'Latest news', 'payandserve' ); ?></h1>
		<?php endif; ?>
	</header>
	<?php if ( have_posts() ) : ?>
		<div class="pst-cards">
			<?php
			while ( have_posts() ) :
				the_post();
				get_template_part( 'template-parts/content', 'card' );
			endwhile;
			?>
		</div>
		<?php pst_pagination(); ?>
	<?php else : ?>
		<?php get_template_part( 'template-parts/content', 'none' ); ?>
	<?php endif; ?>
</main>
<?php
get_footer();
