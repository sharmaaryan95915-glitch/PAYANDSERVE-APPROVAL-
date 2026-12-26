<?php
/**
 * Printable visitor pass (standalone page). Expects $v (visitor) and $s (settings).
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
$psv_photo = $v['photo_path'] ? PSV_Admin::file_url( $v['id'], 'photo' ) : '';
?><!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title><?php echo esc_html( $v['visitor_code'] . ' — ' . $v['full_name'] ); ?></title>
<style>
	:root { --p: <?php echo esc_html( $s['color_primary'] ); ?>; --ink: <?php echo esc_html( $s['color_dark'] ); ?>; }
	* { box-sizing: border-box; }
	body { margin: 0; font-family: Figtree, "Segoe UI", system-ui, Arial, sans-serif; color: var(--ink); background: #EEF3FB; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
	.bar { display: flex; justify-content: center; gap: 10px; padding: 16px; }
	.bar button { font: inherit; font-weight: 700; padding: 10px 20px; border-radius: 10px; border: 0; background: var(--p); color: #fff; cursor: pointer; }
	.bar button.ghost { background: #fff; color: var(--ink); }
	.pass { width: 360px; margin: 0 auto 32px; background: #fff; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 50px -25px rgba(10, 26, 63, .5); }
	.head { display: flex; align-items: center; gap: 12px; padding: 16px 20px; color: #fff; background: linear-gradient(120deg, var(--ink), var(--p)); }
	.head img { width: 40px; height: 40px; object-fit: contain; }
	.head strong { display: block; font-size: 18px; }
	.head span { font-size: 11px; letter-spacing: .14em; text-transform: uppercase; opacity: .8; }
	.photo { width: 150px; height: 150px; margin: 20px auto 10px; border-radius: 20px; overflow: hidden; background: #EEF3FB; display: grid; place-items: center; color: #6B7894; font-size: 13px; }
	.photo img { width: 100%; height: 100%; object-fit: cover; }
	.name { text-align: center; font-size: 22px; font-weight: 700; padding: 0 16px; }
	.code { text-align: center; color: var(--p); font-weight: 700; letter-spacing: .05em; margin: 4px 0 14px; }
	dl { margin: 0; padding: 0 22px; display: grid; gap: 8px; }
	dl div { display: grid; grid-template-columns: 96px 1fr; gap: 8px; font-size: 14px; }
	dt { color: #6B7894; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; padding-top: 1px; }
	dd { margin: 0; font-weight: 600; }
	.qr { display: flex; justify-content: center; padding: 16px; }
	.qr svg { width: 120px; height: 120px; }
	.foot { padding: 10px 20px; background: #EEF3FB; font-size: 12px; text-align: center; color: #3A4A6B; }
	@media print { body { background: #fff; } .bar { display: none; } .pass { box-shadow: none; border: 1px solid #ccd; margin-top: 0; } }
</style>
</head>
<body>
<div class="bar"><button onclick="window.print()"><?php esc_html_e( 'Print', 'payandserve-visitors' ); ?></button><button class="ghost" onclick="window.close()"><?php esc_html_e( 'Close', 'payandserve-visitors' ); ?></button></div>
<div class="pass">
	<div class="head"><img src="<?php echo esc_url( psv_logo_url() ); ?>" alt="" /><div><strong><?php echo esc_html( $s['company_name'] ); ?></strong><span><?php esc_html_e( 'Visitor pass', 'payandserve-visitors' ); ?></span></div></div>
	<div class="photo"><?php if ( $psv_photo ) : ?><img src="<?php echo esc_url( $psv_photo ); ?>" alt="" /><?php else : ?><?php esc_html_e( 'No photo', 'payandserve-visitors' ); ?><?php endif; ?></div>
	<div class="name"><?php echo esc_html( $v['full_name'] ); ?></div>
	<div class="code"><?php echo esc_html( $v['visitor_code'] ); ?></div>
	<dl>
		<div><dt><?php esc_html_e( 'Category', 'payandserve-visitors' ); ?></dt><dd><?php echo esc_html( PSV_Visitors::category_name( $v['category'] ) ); ?></dd></div>
		<div><dt><?php esc_html_e( 'Meeting', 'payandserve-visitors' ); ?></dt><dd><?php echo esc_html( $v['person_to_meet'] ); ?></dd></div>
		<div><dt><?php esc_html_e( 'Department', 'payandserve-visitors' ); ?></dt><dd><?php echo esc_html( PSV_Visitors::department_name( (int) $v['department_id'] ) ); ?></dd></div>
		<div><dt><?php esc_html_e( 'Arrived', 'payandserve-visitors' ); ?></dt><dd><?php echo esc_html( psv_format_dt( $v['created_at'], 'd M Y, h:i A T' ) ); ?></dd></div>
		<?php if ( $v['checked_out_at'] ) : ?>
		<div><dt><?php esc_html_e( 'Left', 'payandserve-visitors' ); ?></dt><dd><?php echo esc_html( psv_format_dt( $v['checked_out_at'], 'd M Y, h:i A' ) ); ?></dd></div>
		<?php endif; ?>
	</dl>
	<div class="qr" id="qr" data-text="<?php echo esc_attr( $v['visitor_code'] . ' | ' . $v['full_name'] ); ?>"></div>
	<div class="foot"><?php echo esc_html( $s['pass_footer'] ); ?></div>
</div>
<script src="<?php echo esc_url( PSV_URL . 'assets/vendor/qrcode.js?ver=1.4.4' ); ?>"></script><?php // phpcs:ignore WordPress.WP.EnqueuedResources.NonEnqueuedScript -- standalone print page. ?>
<script>
(function () {
	var el = document.getElementById('qr');
	if (typeof qrcode === 'function') {
		var q = qrcode(0, 'M'); q.addData(el.getAttribute('data-text')); q.make();
		el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
	}
	var imgs = document.images, left = imgs.length;
	function go() { setTimeout(function () { window.print(); }, 250); }
	if (!left) return go();
	Array.prototype.forEach.call(imgs, function (i) { if (i.complete) { if (--left === 0) go(); } else { i.onload = i.onerror = function () { if (--left === 0) go(); }; } });
})();
</script>
</body>
</html>
