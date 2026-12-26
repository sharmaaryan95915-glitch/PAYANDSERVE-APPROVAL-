<?php
/**
 * Template Name: Full width (no card)
 * Template Post Type: page, post
 *
 * Content spans the full page width — good for block layouts.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
get_header();
?>
<main class="pst-main pst-full">
	<?php
	while ( have_posts() ) :
		the_post();
		?>
		<div class="entry-content pst-full-content"><?php the_content(); ?></div>
		<?php
	endwhile;
	?>
</main>
<?php
get_footer();
