<?php
/**
 * Plugin Name:       Pay&Serve Visitor Management
 * Plugin URI:        https://github.com/sharmaaryan95915-glitch/PAYANDSERVE-APPROVAL-
 * Description:       Smart visitor check-in kiosk with live photo capture, digital visitor passes, an admin dashboard, visitor history, CSV/Excel export, printing and analytics. Add the [payandserve_visitors] shortcode to any page.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Pay&Serve
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       payandserve-visitors
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'PSV_VERSION', '1.0.0' );
define( 'PSV_DB_VERSION', '1' );
define( 'PSV_FILE', __FILE__ );
define( 'PSV_DIR', plugin_dir_path( __FILE__ ) );
define( 'PSV_URL', plugin_dir_url( __FILE__ ) );
define( 'PSV_CAP', 'psv_manage_visitors' );

require_once PSV_DIR . 'includes/helpers.php';
require_once PSV_DIR . 'includes/class-psv-settings.php';
require_once PSV_DIR . 'includes/class-psv-install.php';
require_once PSV_DIR . 'includes/class-psv-validator.php';
require_once PSV_DIR . 'includes/class-psv-files.php';
require_once PSV_DIR . 'includes/class-psv-visitors.php';
require_once PSV_DIR . 'includes/class-psv-export.php';
require_once PSV_DIR . 'includes/class-psv-rest.php';
require_once PSV_DIR . 'includes/class-psv-shortcode.php';

if ( is_admin() ) {
	require_once PSV_DIR . 'includes/class-psv-admin.php';
}

register_activation_hook( __FILE__, array( 'PSV_Install', 'activate' ) );
register_deactivation_hook( __FILE__, array( 'PSV_Install', 'deactivate' ) );

add_action( 'plugins_loaded', array( 'PSV_Install', 'maybe_upgrade' ) );
add_action( 'rest_api_init', array( 'PSV_REST', 'register_routes' ) );
add_action( 'init', array( 'PSV_Shortcode', 'init' ) );
add_action( 'psv_daily_cleanup', array( 'PSV_Visitors', 'apply_retention' ) );

if ( is_admin() ) {
	add_action( 'init', array( 'PSV_Admin', 'init' ) );
}

/**
 * Settings link on the Plugins screen.
 */
add_filter(
	'plugin_action_links_' . plugin_basename( __FILE__ ),
	function ( $links ) {
		$links[] = '<a href="' . esc_url( admin_url( 'admin.php?page=psv-settings' ) ) . '">' . esc_html__( 'Settings', 'payandserve-visitors' ) . '</a>';
		$links[] = '<a href="' . esc_url( admin_url( 'admin.php?page=psv-dashboard' ) ) . '">' . esc_html__( 'Dashboard', 'payandserve-visitors' ) . '</a>';
		return $links;
	}
);
