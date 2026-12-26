<?php
/**
 * Template Name: Visitor kiosk (no header or footer)
 *
 * A clean, full-screen page in the brand background — for the reception tablet.
 * Put [payandserve_visitors] in the page content.
 *
 * @package PayAndServeTheme
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<?php wp_head(); ?>
</head>
<body <?php body_class( 'pst-kiosk-template' ); ?>>
<?php wp_body_open(); ?>
<main class="pst-kiosk-canvas">
	<?php
	while ( have_posts() ) :
		the_post();
		the_content();
	endwhile;
	?>
</main>
<?php wp_footer(); ?>
</body>
</html>
