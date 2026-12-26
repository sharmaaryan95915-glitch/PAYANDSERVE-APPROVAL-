<?php
/**
 * Runs when the plugin is deleted from the Plugins screen.
 * Visitor data is removed only if "Delete all visitor data when the plugin is deleted" was turned on.
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

$psv_settings = get_option( 'psv_settings', array() );
if ( empty( $psv_settings['delete_on_uninstall'] ) ) {
	return;
}

global $wpdb;
foreach ( array( 'psv_logs', 'psv_visitors', 'psv_departments', 'psv_categories' ) as $psv_t ) {
	$wpdb->query( 'DROP TABLE IF EXISTS ' . $wpdb->prefix . $psv_t ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.NotPrepared
}

// Private photos and résumés.
$psv_up  = wp_upload_dir( null, false );
$psv_dir = trailingslashit( $psv_up['basedir'] ) . 'psv-private';
if ( is_dir( $psv_dir ) ) {
	$psv_it = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $psv_dir, FilesystemIterator::SKIP_DOTS ), RecursiveIteratorIterator::CHILD_FIRST );
	foreach ( $psv_it as $psv_f ) {
		if ( $psv_f->isDir() ) {
			rmdir( $psv_f->getPathname() ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_rmdir
		} else {
			unlink( $psv_f->getPathname() ); // phpcs:ignore WordPress.WP.AlternativeFunctions.unlink_unlink
		}
	}
	rmdir( $psv_dir ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_rmdir
}

if ( ! empty( $psv_settings['kiosk_page_id'] ) ) {
	wp_delete_post( (int) $psv_settings['kiosk_page_id'], true );
}
delete_option( 'psv_settings' );
delete_option( 'psv_db_version' );
remove_role( 'psv_reception' );
$psv_admin = get_role( 'administrator' );
if ( $psv_admin ) {
	$psv_admin->remove_cap( 'psv_manage_visitors' );
}
wp_clear_scheduled_hook( 'psv_daily_cleanup' );
