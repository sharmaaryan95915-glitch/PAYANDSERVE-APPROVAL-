<?php
/**
 * Staff area: dashboard, visitors, analytics, settings.
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- psv_icon() returns fixed, trusted SVG markup.

/**
 * Admin UI.
 */
class PSV_Admin {

	/**
	 * Hooks.
	 */
	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_action( 'wp_dashboard_setup', array( __CLASS__, 'dashboard_widget' ) );
		add_filter( 'admin_body_class', array( __CLASS__, 'body_class' ) );
		$posts = array( 'status', 'delete', 'bulk', 'export', 'file', 'print', 'save_visitor', 'save_settings', 'save_categories', 'save_departments', 'add_department', 'delete_department', 'checkout_stale', 'create_page' );
		foreach ( $posts as $p ) {
			add_action( 'admin_post_psv_' . $p, array( __CLASS__, 'handle_' . $p ) );
		}
	}

	/* ================================================================ Menu & assets */

	/**
	 * Admin menu.
	 */
	public static function menu() {
		add_menu_page( __( 'Visitors', 'payandserve-visitors' ), __( 'Visitors', 'payandserve-visitors' ), PSV_CAP, 'psv-dashboard', array( __CLASS__, 'page_dashboard' ), 'dashicons-id-alt', 26 );
		add_submenu_page( 'psv-dashboard', __( 'Dashboard', 'payandserve-visitors' ), __( 'Dashboard', 'payandserve-visitors' ), PSV_CAP, 'psv-dashboard', array( __CLASS__, 'page_dashboard' ) );
		add_submenu_page( 'psv-dashboard', __( 'All visitors', 'payandserve-visitors' ), __( 'All visitors', 'payandserve-visitors' ), PSV_CAP, 'psv-visitors', array( __CLASS__, 'page_visitors' ) );
		add_submenu_page( 'psv-dashboard', __( 'Analytics', 'payandserve-visitors' ), __( 'Analytics', 'payandserve-visitors' ), PSV_CAP, 'psv-analytics', array( __CLASS__, 'page_analytics' ) );
		add_submenu_page( 'psv-dashboard', __( 'Settings', 'payandserve-visitors' ), __( 'Settings', 'payandserve-visitors' ), 'manage_options', 'psv-settings', array( __CLASS__, 'page_settings' ) );
	}

	/**
	 * Current plugin page slug or ''.
	 */
	private static function current_page() {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$p = isset( $_GET['page'] ) ? sanitize_key( $_GET['page'] ) : '';
		return 0 === strpos( $p, 'psv-' ) ? $p : '';
	}

	/**
	 * Body class for our screens.
	 *
	 * @param string $classes Classes.
	 */
	public static function body_class( $classes ) {
		return self::current_page() ? $classes . ' psv-admin-screen' : $classes;
	}

	/**
	 * Scripts and styles.
	 */
	public static function assets() {
		$page = self::current_page();
		if ( ! $page ) {
			return;
		}
		if ( PSV_Settings::get( 'use_google_fonts' ) ) {
			wp_enqueue_style( 'psv-fonts', 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Sora:wght@600;700&display=swap', array(), null ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion
		}
		wp_enqueue_style( 'psv-admin', PSV_URL . 'assets/css/admin.css', array(), PSV_VERSION );
		$s = PSV_Settings::all();
		wp_add_inline_style( 'psv-admin', '.psv-wrap{--psv-primary:' . esc_attr( $s['color_primary'] ) . ';--psv-accent:' . esc_attr( $s['color_accent'] ) . ';--psv-ink:' . esc_attr( $s['color_dark'] ) . ';}' );
		$deps = array( 'jquery' );
		if ( 'psv-settings' === $page ) {
			wp_enqueue_media();
			wp_enqueue_style( 'wp-color-picker' );
			$deps[] = 'wp-color-picker';
		}
		wp_enqueue_script( 'psv-admin', PSV_URL . 'assets/js/admin.js', $deps, PSV_VERSION, true );
		$cats = array();
		foreach ( PSV_Visitors::categories() as $c ) {
			$cats[ $c['slug'] ] = PSV_Validator::category_fields( $c['slug'] );
		}
		wp_localize_script(
			'psv-admin',
			'PSV_ADMIN',
			array(
				'categoryFields' => $cats,
				'confirmDelete'  => __( 'Delete this visitor permanently? Their photo and résumé will be deleted too. This cannot be undone.', 'payandserve-visitors' ),
				'confirmBulk'    => __( 'Delete the selected visitors permanently? This cannot be undone.', 'payandserve-visitors' ),
				'chooseLogo'     => __( 'Choose logo', 'payandserve-visitors' ),
				'useLogo'        => __( 'Use this logo', 'payandserve-visitors' ),
				'defaultLogo'    => PSV_URL . 'assets/img/logo.png',
			)
		);
		if ( 'psv-analytics' === $page ) {
			wp_enqueue_script( 'psv-chart', PSV_URL . 'assets/vendor/chart.umd.js', array(), '4.4.7', true );
			wp_enqueue_script( 'psv-analytics', PSV_URL . 'assets/js/analytics.js', array( 'psv-chart' ), PSV_VERSION, true );
		}
	}

	/* ================================================================ Shared bits */

	/**
	 * Admin URL of one of our pages.
	 *
	 * @param string $page Page slug.
	 * @param array  $args Extra args.
	 */
	public static function url( $page, array $args = array() ) {
		return add_query_arg( array_merge( array( 'page' => $page ), $args ), admin_url( 'admin.php' ) );
	}

	/**
	 * Signed admin-post URL.
	 *
	 * @param string $action Action suffix.
	 * @param array  $args   Args.
	 */
	public static function action_url( $action, array $args = array() ) {
		return wp_nonce_url( add_query_arg( array_merge( array( 'action' => 'psv_' . $action ), $args ), admin_url( 'admin-post.php' ) ), 'psv_' . $action );
	}

	/**
	 * URL of a private file (photo/résumé) for staff.
	 *
	 * @param int    $id   Visitor.
	 * @param string $kind photo|resume.
	 */
	public static function file_url( $id, $kind ) {
		return self::action_url(
			'file',
			array(
				'id'   => (int) $id,
				'kind' => $kind,
			)
		);
	}

	/**
	 * Stops the request unless the user may manage visitors and the nonce is right.
	 *
	 * @param string $action Nonce action.
	 * @param string $cap    Capability.
	 */
	private static function guard( $action, $cap = PSV_CAP ) {
		if ( ! current_user_can( $cap ) ) {
			wp_die( esc_html__( 'You are not allowed to do that.', 'payandserve-visitors' ), 403 );
		}
		check_admin_referer( $action );
	}

	/**
	 * Redirects back with a notice code.
	 *
	 * @param string $url  Target.
	 * @param string $code Notice code.
	 */
	private static function back( $url, $code ) {
		wp_safe_redirect( add_query_arg( 'psv_msg', $code, $url ) );
		exit;
	}

	/**
	 * Return URL from the form, limited to this site's admin.
	 *
	 * @param string $fallback Fallback.
	 */
	private static function return_url( $fallback ) {
		// phpcs:ignore WordPress.Security.NonceVerification
		$r = isset( $_REQUEST['_return'] ) ? esc_url_raw( wp_unslash( $_REQUEST['_return'] ) ) : '';
		return $r && 0 === strpos( $r, admin_url() ) ? $r : $fallback;
	}

	/**
	 * Notice for ?psv_msg=.
	 */
	private static function notice() {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$code = isset( $_GET['psv_msg'] ) ? sanitize_key( $_GET['psv_msg'] ) : '';
		$msgs = array(
			'checked_out'   => array( 'ok', __( 'Visitor checked out.', 'payandserve-visitors' ) ),
			'checked_in'    => array( 'ok', __( 'Visitor checked in again.', 'payandserve-visitors' ) ),
			'deleted'       => array( 'ok', __( 'Visitor deleted.', 'payandserve-visitors' ) ),
			'saved'         => array( 'ok', __( 'Changes saved.', 'payandserve-visitors' ) ),
			'bulk_done'     => array( 'ok', __( 'Done. The selected visitors were updated.', 'payandserve-visitors' ) ),
			'bulk_none'     => array( 'warn', __( 'Select at least one visitor and an action.', 'payandserve-visitors' ) ),
			'stale_done'    => array( 'ok', __( 'Everyone still marked inside past the limit has been checked out.', 'payandserve-visitors' ) ),
			'dept_added'    => array( 'ok', __( 'Department added.', 'payandserve-visitors' ) ),
			'dept_exists'   => array( 'warn', __( 'A department with that name already exists.', 'payandserve-visitors' ) ),
			'dept_deleted'  => array( 'ok', __( 'Department deleted.', 'payandserve-visitors' ) ),
			'dept_in_use'   => array( 'warn', __( 'That department has visitors, so it was turned off instead of deleted.', 'payandserve-visitors' ) ),
			'page_created'  => array( 'ok', __( 'Kiosk page created.', 'payandserve-visitors' ) ),
			'not_found'     => array( 'warn', __( 'That visitor no longer exists.', 'payandserve-visitors' ) ),
			'invalid'       => array( 'warn', __( 'Please fix the highlighted fields.', 'payandserve-visitors' ) ),
		);
		if ( isset( $msgs[ $code ] ) ) {
			printf( '<div class="psv-notice psv-notice-%1$s" role="status">%2$s<span>%3$s</span></div>', esc_attr( $msgs[ $code ][0] ), psv_icon( 'ok' === $msgs[ $code ][0] ? 'circle-check' : 'triangle-alert' ), esc_html( $msgs[ $code ][1] ) );
		}
	}

	/**
	 * Branded page header.
	 *
	 * @param string $title   Title.
	 * @param string $sub     Subtitle.
	 * @param string $actions HTML for the right-hand side (already escaped).
	 */
	private static function header( $title, $sub = '', $actions = '' ) {
		echo '<div class="psv-head"><div class="psv-head-brand"><img src="' . esc_url( psv_logo_url() ) . '" alt="" width="40" height="40" /><div><h1>' . esc_html( $title ) . '</h1>';
		if ( $sub ) {
			echo '<p>' . esc_html( $sub ) . '</p>';
		}
		echo '</div></div><div class="psv-head-actions">' . $actions . '</div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		self::notice();
	}

	/**
	 * Status badge.
	 *
	 * @param string $status Status.
	 */
	private static function badge( $status ) {
		$s = psv_statuses();
		return '<span class="psv-badge psv-badge-' . esc_attr( $status ) . '">' . esc_html( isset( $s[ $status ] ) ? $s[ $status ] : $status ) . '</span>';
	}

	/**
	 * Small round photo or initials.
	 *
	 * @param array $v    Visitor.
	 * @param int   $size Pixels.
	 */
	private static function avatar( array $v, $size = 40 ) {
		if ( $v['photo_path'] ) {
			return '<img class="psv-avatar" src="' . esc_url( self::file_url( $v['id'], 'photo' ) ) . '" alt="" width="' . (int) $size . '" height="' . (int) $size . '" loading="lazy" />';
		}
		$parts    = preg_split( '/\s+/', trim( $v['full_name'] ) );
		$initials = mb_strtoupper( mb_substr( $parts[0], 0, 1 ) . ( count( $parts ) > 1 ? mb_substr( end( $parts ), 0, 1 ) : '' ) );
		return '<span class="psv-avatar psv-avatar-initials" style="width:' . (int) $size . 'px;height:' . (int) $size . 'px">' . esc_html( $initials ) . '</span>';
	}

	/**
	 * Kiosk page URL (or '').
	 */
	private static function kiosk_url() {
		$id = (int) PSV_Settings::get( 'kiosk_page_id' );
		return $id && 'publish' === get_post_status( $id ) ? get_permalink( $id ) : '';
	}

	/* ================================================================ Dashboard */

	/**
	 * Dashboard page.
	 */
	public static function page_dashboard() {
		$st      = PSV_Visitors::stats();
		$today   = psv_now()->format( 'Y-m-d' );
		$kiosk   = self::kiosk_url();
		$actions = '';
		if ( $kiosk ) {
			$actions .= '<a class="psv-btn psv-btn-ghost" href="' . esc_url( $kiosk ) . '" target="_blank" rel="noopener">' . psv_icon( 'log-in' ) . esc_html__( 'Open kiosk', 'payandserve-visitors' ) . '</a>';
		}
		$actions .= '<a class="psv-btn psv-btn-primary" href="' . esc_url( self::url( 'psv-visitors' ) ) . '">' . psv_icon( 'users' ) . esc_html__( 'All visitors', 'payandserve-visitors' ) . '</a>';

		echo '<div class="wrap psv-wrap">';
		/* translators: %s: date */
		self::header( __( 'Visitor dashboard', 'payandserve-visitors' ), sprintf( __( 'Today is %s', 'payandserve-visitors' ), psv_now()->format( 'l, d F Y' ) ), $actions );

		$cards = array(
			array( 'users', __( 'Visitors today', 'payandserve-visitors' ), $st['today'], 'royal', self::url( 'psv-visitors', array( 'from' => $today, 'to' => $today ) ) ),
			array( 'log-in', __( 'Inside right now', 'payandserve-visitors' ), $st['inside'], 'mint', self::url( 'psv-visitors', array( 'status' => 'checked_in' ) ) ),
			array( 'log-out', __( 'Checked out today', 'payandserve-visitors' ), $st['out_today'], 'ink', self::url( 'psv-visitors', array( 'status' => 'checked_out', 'from' => $today, 'to' => $today ) ) ),
			array( 'calendar', __( 'This month', 'payandserve-visitors' ), $st['month'], 'cyan', self::url( 'psv-visitors', array( 'from' => psv_now()->format( 'Y-m-01' ), 'to' => $today ) ) ),
			array( 'briefcase', __( 'Interviews today', 'payandserve-visitors' ), $st['interviews_today'], 'marigold', self::url( 'psv-visitors', array( 'category' => 'interview', 'from' => $today, 'to' => $today ) ) ),
			array( 'landmark', __( 'LDP customers today', 'payandserve-visitors' ), $st['ldp_today'], 'coral', self::url( 'psv-visitors', array( 'category' => 'ldp-customer', 'from' => $today, 'to' => $today ) ) ),
		);
		echo '<div class="psv-stats">';
		foreach ( $cards as $c ) {
			printf( '<a class="psv-stat psv-tone-%1$s" href="%2$s"><span class="psv-stat-icon">%3$s</span><span class="psv-stat-num">%4$s</span><span class="psv-stat-label">%5$s</span></a>', esc_attr( $c[3] ), esc_url( $c[4] ), psv_icon( $c[0] ), esc_html( number_format_i18n( $c[2] ) ), esc_html( $c[1] ) );
		}
		echo '</div>';

		if ( $st['stale'] > 0 ) {
			echo '<div class="psv-callout psv-callout-warn">' . psv_icon( 'triangle-alert' ) . '<div><strong>';
			/* translators: 1: count, 2: hours */
			echo esc_html( sprintf( _n( '%1$d visitor has been checked in for more than %2$d hours.', '%1$d visitors have been checked in for more than %2$d hours.', $st['stale'], 'payandserve-visitors' ), $st['stale'], (int) PSV_Settings::get( 'stale_hours' ) ) );
			echo '</strong><p>' . esc_html__( 'They probably left without checking out.', 'payandserve-visitors' ) . '</p></div>';
			echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="psv_checkout_stale" />';
			wp_nonce_field( 'psv_checkout_stale' );
			echo '<button class="psv-btn psv-btn-ghost">' . psv_icon( 'log-out' ) . esc_html__( 'Check them all out', 'payandserve-visitors' ) . '</button></form></div>';
		}

		list( $rows ) = PSV_Visitors::search(
			array(
				'q'          => '',
				'category'   => '',
				'department' => 0,
				'status'     => '',
				'from'       => $today,
				'to'         => $today,
			),
			1,
			20
		);
		echo '<div class="psv-panel"><div class="psv-panel-head"><h2>' . esc_html__( "Today's visitors", 'payandserve-visitors' ) . '</h2><a class="psv-link" href="' . esc_url( self::url( 'psv-visitors', array( 'from' => $today, 'to' => $today ) ) ) . '">' . esc_html__( 'See all', 'payandserve-visitors' ) . psv_icon( 'arrow-right' ) . '</a></div>';
		if ( ! $rows ) {
			echo '<div class="psv-empty">' . psv_icon( 'sparkles' ) . '<p>' . esc_html__( 'No visitors yet today. New check-ins from the kiosk will appear here.', 'payandserve-visitors' ) . '</p>';
			if ( ! $kiosk ) {
				echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="psv_create_page" />';
				wp_nonce_field( 'psv_create_page' );
				echo '<button class="psv-btn psv-btn-primary">' . esc_html__( 'Create the kiosk page', 'payandserve-visitors' ) . '</button></form>';
			}
			echo '</div>';
		} else {
			self::table( $rows, false );
		}
		echo '</div></div>';
	}

	/**
	 * Visitors table.
	 *
	 * @param array $rows      Visitors.
	 * @param bool  $checkable Show checkboxes.
	 */
	private static function table( array $rows, $checkable ) {
		$return = isset( $_SERVER['REQUEST_URI'] ) ? esc_url_raw( wp_unslash( $_SERVER['REQUEST_URI'] ) ) : '';
		echo '<div class="psv-table-wrap"><table class="psv-table"><thead><tr>';
		if ( $checkable ) {
			echo '<th class="psv-col-check"><input type="checkbox" data-psv-check-all aria-label="' . esc_attr__( 'Select all', 'payandserve-visitors' ) . '" /></th>';
		}
		echo '<th>' . esc_html__( 'Visitor', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Category', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Meeting', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Arrived', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Status', 'payandserve-visitors' ) . '</th><th class="psv-col-actions"><span class="screen-reader-text">' . esc_html__( 'Actions', 'payandserve-visitors' ) . '</span></th></tr></thead><tbody>';
		foreach ( $rows as $v ) {
			$view = self::url( 'psv-visitors', array( 'view' => $v['id'] ) );
			echo '<tr>';
			if ( $checkable ) {
				echo '<td class="psv-col-check"><input type="checkbox" name="ids[]" value="' . (int) $v['id'] . '" form="psv-bulk" aria-label="' . esc_attr( $v['full_name'] ) . '" /></td>';
			}
			echo '<td><a class="psv-person" href="' . esc_url( $view ) . '">' . self::avatar( $v ) . '<span><strong>' . esc_html( $v['full_name'] ) . '</strong><small>' . esc_html( $v['visitor_code'] ) . ' · ' . esc_html( $v['mobile'] ) . '</small></span></a></td>';
			echo '<td><span class="psv-cat-tag">' . psv_icon( psv_category_icon_name( $v['category'] ) ) . esc_html( PSV_Visitors::category_name( $v['category'] ) ) . '</span></td>';
			echo '<td>' . esc_html( $v['person_to_meet'] ) . '<small class="psv-sub">' . esc_html( PSV_Visitors::department_name( (int) $v['department_id'] ) ) . '</small></td>';
			echo '<td>' . esc_html( psv_format_dt( $v['created_at'], 'h:i A' ) ) . '<small class="psv-sub">' . esc_html( psv_format_date( $v['visit_date'] ) ) . '</small></td>';
			echo '<td>' . self::badge( $v['status'] );
			if ( 'checked_out' === $v['status'] && $v['checked_out_at'] ) {
				echo '<small class="psv-sub">' . esc_html( psv_format_dt( $v['checked_out_at'], 'h:i A' ) ) . '</small>';
			}
			echo '</td><td class="psv-col-actions"><div class="psv-row-actions">';
			if ( 'checked_in' === $v['status'] ) {
				echo '<a class="psv-btn psv-btn-sm psv-btn-ghost" href="' . esc_url( self::action_url( 'status', array( 'id' => $v['id'], 'to' => 'checked_out', '_return' => rawurlencode( $return ) ) ) ) . '">' . psv_icon( 'log-out' ) . esc_html__( 'Check out', 'payandserve-visitors' ) . '</a>';
			}
			echo '<a class="psv-icon-btn" href="' . esc_url( $view ) . '" title="' . esc_attr__( 'View', 'payandserve-visitors' ) . '">' . psv_icon( 'eye' ) . '<span class="screen-reader-text">' . esc_html__( 'View', 'payandserve-visitors' ) . '</span></a>';
			echo '<a class="psv-icon-btn" href="' . esc_url( self::url( 'psv-visitors', array( 'edit' => $v['id'] ) ) ) . '" title="' . esc_attr__( 'Edit', 'payandserve-visitors' ) . '">' . psv_icon( 'pencil' ) . '<span class="screen-reader-text">' . esc_html__( 'Edit', 'payandserve-visitors' ) . '</span></a>';
			echo '<a class="psv-icon-btn" target="_blank" rel="noopener" href="' . esc_url( self::action_url( 'print', array( 'id' => $v['id'] ) ) ) . '" title="' . esc_attr__( 'Print pass', 'payandserve-visitors' ) . '">' . psv_icon( 'printer' ) . '<span class="screen-reader-text">' . esc_html__( 'Print pass', 'payandserve-visitors' ) . '</span></a>';
			echo '<a class="psv-icon-btn psv-danger" data-psv-confirm href="' . esc_url( self::action_url( 'delete', array( 'id' => $v['id'], '_return' => rawurlencode( $return ) ) ) ) . '" title="' . esc_attr__( 'Delete', 'payandserve-visitors' ) . '">' . psv_icon( 'trash-2' ) . '<span class="screen-reader-text">' . esc_html__( 'Delete', 'payandserve-visitors' ) . '</span></a>';
			echo '</div></td></tr>';
		}
		echo '</tbody></table></div>';
	}

	/* ================================================================ Visitors */

	/**
	 * Visitors page router.
	 */
	public static function page_visitors() {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		if ( isset( $_GET['view'] ) ) {
			return self::page_profile( absint( $_GET['view'] ) );
		}
		if ( isset( $_GET['edit'] ) ) {
			return self::page_edit( absint( $_GET['edit'] ) );
		}
		$f    = PSV_Visitors::read_filters( wp_unslash( $_GET ) );
		$page = isset( $_GET['paged'] ) ? max( 1, absint( $_GET['paged'] ) ) : 1;
		// phpcs:enable

		$per          = 25;
		list( $rows, $total ) = PSV_Visitors::search( $f, $page, $per );
		$pages        = max( 1, (int) ceil( $total / $per ) );
		$export_args  = array_filter( $f );

		$actions  = '<a class="psv-btn psv-btn-ghost" href="' . esc_url( self::action_url( 'export', array_merge( $export_args, array( 'format' => 'csv' ) ) ) ) . '">' . psv_icon( 'download' ) . 'CSV</a>';
		$actions .= '<a class="psv-btn psv-btn-ghost" href="' . esc_url( self::action_url( 'export', array_merge( $export_args, array( 'format' => 'xlsx' ) ) ) ) . '">' . psv_icon( 'download' ) . 'Excel</a>';
		$actions .= '<button type="button" class="psv-btn psv-btn-ghost" onclick="window.print()">' . psv_icon( 'printer' ) . esc_html__( 'Print list', 'payandserve-visitors' ) . '</button>';

		echo '<div class="wrap psv-wrap">';
		/* translators: %s: number of visitors */
		self::header( __( 'All visitors', 'payandserve-visitors' ), sprintf( _n( '%s visitor matches', '%s visitors match', $total, 'payandserve-visitors' ), number_format_i18n( $total ) ), $actions );

		// Filters.
		$today = psv_now()->format( 'Y-m-d' );
		echo '<form class="psv-filters" method="get"><input type="hidden" name="page" value="psv-visitors" />';
		echo '<label class="psv-search">' . psv_icon( 'search' ) . '<input type="search" name="q" value="' . esc_attr( $f['q'] ) . '" placeholder="' . esc_attr__( 'Search name, mobile or visitor ID', 'payandserve-visitors' ) . '" /></label>';
		echo '<select name="category"><option value="">' . esc_html__( 'All categories', 'payandserve-visitors' ) . '</option>';
		foreach ( PSV_Visitors::categories() as $c ) {
			echo '<option value="' . esc_attr( $c['slug'] ) . '"' . selected( $f['category'], $c['slug'], false ) . '>' . esc_html( $c['name'] ) . '</option>';
		}
		echo '</select><select name="department"><option value="">' . esc_html__( 'All departments', 'payandserve-visitors' ) . '</option>';
		foreach ( PSV_Visitors::departments() as $d ) {
			echo '<option value="' . (int) $d['id'] . '"' . selected( $f['department'], (int) $d['id'], false ) . '>' . esc_html( $d['name'] ) . '</option>';
		}
		echo '</select><select name="status"><option value="">' . esc_html__( 'Any status', 'payandserve-visitors' ) . '</option>';
		foreach ( psv_statuses() as $k => $label ) {
			echo '<option value="' . esc_attr( $k ) . '"' . selected( $f['status'], $k, false ) . '>' . esc_html( $label ) . '</option>';
		}
		echo '</select>';
		echo '<label class="psv-date"><span>' . esc_html__( 'From', 'payandserve-visitors' ) . '</span><input type="date" name="from" value="' . esc_attr( $f['from'] ) . '" max="' . esc_attr( $today ) . '" /></label>';
		echo '<label class="psv-date"><span>' . esc_html__( 'To', 'payandserve-visitors' ) . '</span><input type="date" name="to" value="' . esc_attr( $f['to'] ) . '" max="' . esc_attr( $today ) . '" /></label>';
		echo '<button class="psv-btn psv-btn-primary">' . esc_html__( 'Filter', 'payandserve-visitors' ) . '</button>';
		if ( array_filter( $f ) ) {
			echo '<a class="psv-link" href="' . esc_url( self::url( 'psv-visitors' ) ) . '">' . esc_html__( 'Clear', 'payandserve-visitors' ) . '</a>';
		}
		echo '<div class="psv-quick">';
		$yday  = psv_now()->modify( '-1 day' )->format( 'Y-m-d' );
		$quick = array(
			__( 'Today', 'payandserve-visitors' )       => array( $today, $today ),
			__( 'Yesterday', 'payandserve-visitors' )   => array( $yday, $yday ),
			__( 'Last 7 days', 'payandserve-visitors' ) => array( psv_now()->modify( '-6 days' )->format( 'Y-m-d' ), $today ),
			__( 'This month', 'payandserve-visitors' )  => array( psv_now()->format( 'Y-m-01' ), $today ),
		);
		foreach ( $quick as $label => $r ) {
			$on = $f['from'] === $r[0] && $f['to'] === $r[1];
			echo '<a class="psv-chip' . ( $on ? ' is-on' : '' ) . '" href="' . esc_url( self::url( 'psv-visitors', array_merge( array_filter( $f ), array( 'from' => $r[0], 'to' => $r[1] ) ) ) ) . '">' . esc_html( $label ) . '</a>';
		}
		echo '</div></form>';

		echo '<div class="psv-panel">';
		if ( ! $rows ) {
			echo '<div class="psv-empty">' . psv_icon( 'search' ) . '<p>' . esc_html__( 'No visitors match these filters.', 'payandserve-visitors' ) . '</p></div>';
		} else {
			$return = isset( $_SERVER['REQUEST_URI'] ) ? esc_url_raw( wp_unslash( $_SERVER['REQUEST_URI'] ) ) : '';
			echo '<form id="psv-bulk" class="psv-bulk" method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="psv_bulk" /><input type="hidden" name="_return" value="' . esc_attr( $return ) . '" />';
			wp_nonce_field( 'psv_bulk' );
			echo '<select name="bulk"><option value="">' . esc_html__( 'Bulk actions', 'payandserve-visitors' ) . '</option><option value="checked_out">' . esc_html__( 'Check out', 'payandserve-visitors' ) . '</option><option value="checked_in">' . esc_html__( 'Mark as checked in', 'payandserve-visitors' ) . '</option><option value="export_csv">' . esc_html__( 'Export selected (CSV)', 'payandserve-visitors' ) . '</option><option value="export_xlsx">' . esc_html__( 'Export selected (Excel)', 'payandserve-visitors' ) . '</option><option value="delete">' . esc_html__( 'Delete', 'payandserve-visitors' ) . '</option></select>';
			echo '<button class="psv-btn psv-btn-ghost psv-btn-sm">' . esc_html__( 'Apply', 'payandserve-visitors' ) . '</button></form>';
			self::table( $rows, true );
			if ( $pages > 1 ) {
				echo '<nav class="psv-pager" aria-label="' . esc_attr__( 'Pages', 'payandserve-visitors' ) . '">';
				echo paginate_links( // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
					array(
						'base'      => add_query_arg( 'paged', '%#%' ),
						'format'    => '',
						'current'   => $page,
						'total'     => $pages,
						'prev_text' => '‹',
						'next_text' => '›',
					)
				);
				echo '</nav>';
			}
		}
		echo '</div></div>';
	}

	/**
	 * One visitor's profile.
	 *
	 * @param int $id Visitor.
	 */
	private static function page_profile( $id ) {
		$v = PSV_Visitors::get( $id );
		echo '<div class="wrap psv-wrap">';
		if ( ! $v ) {
			self::header( __( 'Visitor not found', 'payandserve-visitors' ) );
			echo '<p><a class="psv-btn psv-btn-ghost" href="' . esc_url( self::url( 'psv-visitors' ) ) . '">' . psv_icon( 'arrow-left' ) . esc_html__( 'Back to visitors', 'payandserve-visitors' ) . '</a></p></div>';
			return;
		}
		$here    = self::url( 'psv-visitors', array( 'view' => $id ) );
		$actions = '<a class="psv-btn psv-btn-ghost" href="' . esc_url( self::url( 'psv-visitors' ) ) . '">' . psv_icon( 'arrow-left' ) . esc_html__( 'Back', 'payandserve-visitors' ) . '</a>';
		if ( 'checked_in' === $v['status'] ) {
			$actions .= '<a class="psv-btn psv-btn-primary" href="' . esc_url( self::action_url( 'status', array( 'id' => $id, 'to' => 'checked_out', '_return' => rawurlencode( $here ) ) ) ) . '">' . psv_icon( 'log-out' ) . esc_html__( 'Check out', 'payandserve-visitors' ) . '</a>';
		} else {
			$actions .= '<a class="psv-btn psv-btn-ghost" href="' . esc_url( self::action_url( 'status', array( 'id' => $id, 'to' => 'checked_in', '_return' => rawurlencode( $here ) ) ) ) . '">' . psv_icon( 'log-in' ) . esc_html__( 'Check in again', 'payandserve-visitors' ) . '</a>';
		}
		$actions .= '<a class="psv-btn psv-btn-ghost" href="' . esc_url( self::url( 'psv-visitors', array( 'edit' => $id ) ) ) . '">' . psv_icon( 'pencil' ) . esc_html__( 'Edit', 'payandserve-visitors' ) . '</a>';
		$actions .= '<a class="psv-btn psv-btn-ghost" target="_blank" rel="noopener" href="' . esc_url( self::action_url( 'print', array( 'id' => $id ) ) ) . '">' . psv_icon( 'printer' ) . esc_html__( 'Print pass', 'payandserve-visitors' ) . '</a>';
		$actions .= '<a class="psv-btn psv-btn-danger" data-psv-confirm href="' . esc_url( self::action_url( 'delete', array( 'id' => $id, '_return' => rawurlencode( self::url( 'psv-visitors' ) ) ) ) ) . '">' . psv_icon( 'trash-2' ) . esc_html__( 'Delete', 'payandserve-visitors' ) . '</a>';
		self::header( $v['full_name'], $v['visitor_code'] . ' · ' . PSV_Visitors::category_name( $v['category'] ), $actions );

		echo '<div class="psv-profile"><aside class="psv-panel psv-profile-side">';
		if ( $v['photo_path'] ) {
			echo '<a href="' . esc_url( self::file_url( $id, 'photo' ) ) . '" target="_blank" rel="noopener"><img class="psv-profile-photo" src="' . esc_url( self::file_url( $id, 'photo' ) ) . '" alt="' . esc_attr( $v['full_name'] ) . '" /></a>';
		} else {
			echo '<div class="psv-profile-photo psv-no-photo">' . psv_icon( 'user-round' ) . '<span>' . esc_html__( 'No photo', 'payandserve-visitors' ) . '</span></div>';
		}
		echo '<div class="psv-profile-status">' . self::badge( $v['status'] ) . '</div><dl class="psv-times">';
		echo '<div><dt>' . esc_html__( 'Arrived', 'payandserve-visitors' ) . '</dt><dd>' . esc_html( psv_format_dt( $v['created_at'] ) ) . '</dd></div>';
		if ( $v['checked_in_at'] !== $v['created_at'] ) {
			echo '<div><dt>' . esc_html__( 'Last checked in', 'payandserve-visitors' ) . '</dt><dd>' . esc_html( psv_format_dt( $v['checked_in_at'] ) ) . '</dd></div>';
		}
		if ( $v['checked_out_at'] ) {
			echo '<div><dt>' . esc_html__( 'Checked out', 'payandserve-visitors' ) . '</dt><dd>' . esc_html( psv_format_dt( $v['checked_out_at'] ) ) . '</dd></div>';
			$mins = max( 0, (int) round( ( strtotime( $v['checked_out_at'] . ' UTC' ) - strtotime( $v['checked_in_at'] . ' UTC' ) ) / 60 ) );
			/* translators: 1: hours, 2: minutes */
			echo '<div><dt>' . esc_html__( 'Time inside', 'payandserve-visitors' ) . '</dt><dd>' . esc_html( sprintf( __( '%1$dh %2$02dm', 'payandserve-visitors' ), floor( $mins / 60 ), $mins % 60 ) ) . '</dd></div>';
		}
		echo '<div><dt>' . esc_html__( 'Consent given', 'payandserve-visitors' ) . '</dt><dd>' . ( $v['consent'] ? esc_html__( 'Yes', 'payandserve-visitors' ) : esc_html__( 'No', 'payandserve-visitors' ) ) . '</dd></div></dl>';
		if ( $v['resume_path'] ) {
			echo '<a class="psv-btn psv-btn-ghost psv-block" href="' . esc_url( self::file_url( $id, 'resume' ) ) . '">' . psv_icon( 'file-text' ) . esc_html__( 'Download résumé', 'payandserve-visitors' ) . '</a>';
		}
		echo '</aside><div class="psv-profile-main">';

		$labels = psv_field_labels();
		$groups = array(
			__( 'Personal details', 'payandserve-visitors' ) => array( 'full_name', 'mobile', 'email', 'gender', 'age', 'address', 'city', 'state' ),
			__( 'Visit', 'payandserve-visitors' )            => array( 'category', 'purpose', 'person_to_meet', 'department_id', 'appointment_status', 'message' ),
			__( 'Category details', 'payandserve-visitors' ) => array( 'company_name', 'relationship', 'position_applied', 'experience_level', 'experience_years', 'qualification', 'interview_round', 'interviewer_name', 'business_name', 'business_type', 'loan_requirement', 'business_city', 'visit_reason' ),
		);
		foreach ( $groups as $title => $fields ) {
			$items = '';
			foreach ( $fields as $f ) {
				$val = psv_display_value( $f, $v[ $f ] );
				if ( '' === $val ) {
					continue;
				}
				if ( 'mobile' === $f ) {
					$val = '<a href="tel:+91' . esc_attr( $v['mobile'] ) . '">' . esc_html( $val ) . '</a>';
				} elseif ( 'email' === $f ) {
					$val = '<a href="mailto:' . esc_attr( $v['email'] ) . '">' . esc_html( $val ) . '</a>';
				} else {
					$val = nl2br( esc_html( $val ) );
				}
				$items .= '<div class="' . ( in_array( $f, array( 'address', 'message', 'visit_reason' ), true ) ? 'is-wide' : '' ) . '"><dt>' . esc_html( $labels[ $f ] ) . '</dt><dd>' . $val . '</dd></div>';
			}
			if ( $items ) {
				echo '<section class="psv-panel"><h2>' . esc_html( $title ) . '</h2><dl class="psv-details">' . $items . '</dl></section>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
		}

		$logs = PSV_Visitors::logs( $id );
		echo '<section class="psv-panel"><h2>' . esc_html__( 'History', 'payandserve-visitors' ) . '</h2><ol class="psv-timeline">';
		foreach ( $logs as $l ) {
			$who = $l['user_id'] ? get_userdata( (int) $l['user_id'] ) : null;
			echo '<li><span class="psv-dot psv-dot-' . esc_attr( $l['action'] ) . '"></span><div><strong>' . esc_html( $l['note'] ) . '</strong><small>' . esc_html( psv_format_dt( $l['created_at'] ) ) . ( $who ? ' · ' . esc_html( $who->display_name ) : '' ) . '</small></div></li>';
		}
		echo '</ol></section></div></div></div>';
	}

	/**
	 * Edit form.
	 *
	 * @param int $id Visitor.
	 */
	private static function page_edit( $id ) {
		$v = PSV_Visitors::get( $id );
		echo '<div class="wrap psv-wrap">';
		if ( ! $v ) {
			self::header( __( 'Visitor not found', 'payandserve-visitors' ) );
			echo '</div>';
			return;
		}
		$flash  = get_transient( 'psv_edit_' . get_current_user_id() );
		$errors = array();
		if ( $flash && (int) $flash['id'] === $id ) {
			$errors = $flash['errors'];
			$v      = array_merge( $v, $flash['input'] );
			delete_transient( 'psv_edit_' . get_current_user_id() );
		}
		self::header(
			/* translators: %s: visitor name */
			sprintf( __( 'Edit %s', 'payandserve-visitors' ), $v['full_name'] ),
			$v['visitor_code'] . ' · ' . __( 'Arrival time and status cannot be edited here.', 'payandserve-visitors' ),
			'<a class="psv-btn psv-btn-ghost" href="' . esc_url( self::url( 'psv-visitors', array( 'view' => $id ) ) ) . '">' . psv_icon( 'x' ) . esc_html__( 'Cancel', 'payandserve-visitors' ) . '</a>'
		);
		if ( $errors ) {
			echo '<div class="psv-notice psv-notice-warn">' . psv_icon( 'triangle-alert' ) . '<span>' . esc_html__( 'Please fix the highlighted fields.', 'payandserve-visitors' ) . '</span></div>';
		}
		$labels = psv_field_labels();
		$field  = function ( $name, $type = 'text', $opts = array() ) use ( $v, $errors, $labels ) {
			$val  = isset( $v[ $name ] ) ? (string) $v[ $name ] : '';
			$err  = isset( $errors[ $name ] ) ? $errors[ $name ] : '';
			$attr = 'id="psv-f-' . esc_attr( $name ) . '" name="' . esc_attr( $name ) . '"' . ( $err ? ' aria-invalid="true" class="has-error"' : '' );
			$out  = '<div class="psv-field' . ( ! empty( $opts['wide'] ) ? ' is-wide' : '' ) . '"' . ( ! empty( $opts['extra'] ) ? ' data-psv-extra="' . esc_attr( $name ) . '"' : '' ) . '><label for="psv-f-' . esc_attr( $name ) . '">' . esc_html( $labels[ $name ] ) . '</label>';
			if ( 'select' === $type ) {
				$out .= '<select ' . $attr . '><option value="">—</option>';
				foreach ( $opts['options'] as $k => $label ) {
					$out .= '<option value="' . esc_attr( $k ) . '"' . selected( $val, (string) $k, false ) . '>' . esc_html( $label ) . '</option>';
				}
				$out .= '</select>';
			} elseif ( 'textarea' === $type ) {
				$out .= '<textarea ' . $attr . ' rows="3">' . esc_textarea( $val ) . '</textarea>';
			} else {
				$out .= '<input type="' . esc_attr( $type ) . '" ' . $attr . ' value="' . esc_attr( $val ) . '"' . ( 'number' === $type ? ' step="any" min="0"' : '' ) . ' />';
			}
			if ( $err ) {
				$out .= '<p class="psv-field-error">' . esc_html( $err ) . '</p>';
			}
			return $out . '</div>';
		};
		$cats = array();
		foreach ( PSV_Visitors::categories() as $c ) {
			$cats[ $c['slug'] ] = $c['name'];
		}
		$depts = array();
		foreach ( PSV_Visitors::departments() as $d ) {
			$depts[ $d['id'] ] = $d['name'] . ( $d['active'] ? '' : ' (' . __( 'off', 'payandserve-visitors' ) . ')' );
		}
		$states = array_combine( psv_states(), psv_states() );
		$rounds = array( 'HR round', 'Technical round', 'Managerial round', 'Final round', 'Walk-in' );
		$types  = array( 'Retail / Kirana', 'Wholesale', 'Manufacturing', 'Services', 'Trading', 'Agriculture', 'Other' );
		if ( $v['interview_round'] && ! in_array( $v['interview_round'], $rounds, true ) ) {
			$rounds[] = $v['interview_round'];
		}
		if ( $v['business_type'] && ! in_array( $v['business_type'], $types, true ) ) {
			$types[] = $v['business_type'];
		}

		echo '<form class="psv-panel psv-form" method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="psv_save_visitor" /><input type="hidden" name="id" value="' . (int) $id . '" />';
		wp_nonce_field( 'psv_save_visitor' );
		echo '<h2>' . esc_html__( 'Personal details', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
		echo $field( 'full_name' ) . $field( 'mobile', 'tel' ) . $field( 'email', 'email' );
		echo $field( 'gender', 'select', array( 'options' => array( 'male' => __( 'Male', 'payandserve-visitors' ), 'female' => __( 'Female', 'payandserve-visitors' ), 'other' => __( 'Other', 'payandserve-visitors' ), 'prefer_not_to_say' => __( 'Prefer not to say', 'payandserve-visitors' ) ) ) );
		echo $field( 'age', 'number' ) . $field( 'address', 'textarea', array( 'wide' => true ) ) . $field( 'city' ) . $field( 'state', 'select', array( 'options' => $states ) );
		echo '</div><h2>' . esc_html__( 'Visit', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
		echo $field( 'category', 'select', array( 'options' => $cats ) ) . $field( 'purpose' ) . $field( 'person_to_meet' ) . $field( 'department_id', 'select', array( 'options' => $depts ) );
		echo $field( 'appointment_status', 'select', array( 'options' => array( 'with_appointment' => __( 'With appointment', 'payandserve-visitors' ), 'without_appointment' => __( 'Without appointment', 'payandserve-visitors' ) ) ) );
		echo $field( 'message', 'textarea', array( 'wide' => true ) );
		echo '</div><h2>' . esc_html__( 'Category details', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
		echo $field( 'company_name', 'text', array( 'extra' => 1 ) ) . $field( 'relationship', 'text', array( 'extra' => 1 ) ) . $field( 'position_applied', 'text', array( 'extra' => 1 ) );
		echo $field( 'experience_level', 'select', array( 'extra' => 1, 'options' => array( 'fresher' => __( 'Fresher', 'payandserve-visitors' ), 'experienced' => __( 'Experienced', 'payandserve-visitors' ) ) ) );
		echo $field( 'experience_years', 'number', array( 'extra' => 1 ) ) . $field( 'qualification', 'text', array( 'extra' => 1 ) );
		echo $field( 'interview_round', 'select', array( 'extra' => 1, 'options' => array_combine( $rounds, $rounds ) ) ) . $field( 'interviewer_name', 'text', array( 'extra' => 1 ) );
		echo $field( 'business_name', 'text', array( 'extra' => 1 ) ) . $field( 'business_type', 'select', array( 'extra' => 1, 'options' => array_combine( $types, $types ) ) );
		echo $field( 'loan_requirement', 'number', array( 'extra' => 1 ) ) . $field( 'business_city', 'text', array( 'extra' => 1 ) ) . $field( 'visit_reason', 'textarea', array( 'extra' => 1, 'wide' => true ) );
		echo '<p class="psv-muted is-wide" data-psv-no-extras hidden>' . esc_html__( 'This category has no extra details.', 'payandserve-visitors' ) . '</p>';
		echo '</div><div class="psv-form-actions"><a class="psv-btn psv-btn-ghost" href="' . esc_url( self::url( 'psv-visitors', array( 'view' => $id ) ) ) . '">' . esc_html__( 'Cancel', 'payandserve-visitors' ) . '</a><button class="psv-btn psv-btn-primary">' . psv_icon( 'check' ) . esc_html__( 'Save changes', 'payandserve-visitors' ) . '</button></div></form></div>';
	}

	/* ================================================================ Analytics */

	/**
	 * Analytics page.
	 */
	public static function page_analytics() {
		$today = psv_now()->format( 'Y-m-d' );
		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		$range = isset( $_GET['range'] ) ? sanitize_key( $_GET['range'] ) : '30';
		$from  = isset( $_GET['from'] ) && psv_valid_date( wp_unslash( $_GET['from'] ) ) ? sanitize_text_field( wp_unslash( $_GET['from'] ) ) : '';
		$to    = isset( $_GET['to'] ) && psv_valid_date( wp_unslash( $_GET['to'] ) ) ? sanitize_text_field( wp_unslash( $_GET['to'] ) ) : '';
		// phpcs:enable
		$presets = array(
			'7'     => __( 'Last 7 days', 'payandserve-visitors' ),
			'30'    => __( 'Last 30 days', 'payandserve-visitors' ),
			'90'    => __( 'Last 90 days', 'payandserve-visitors' ),
			'month' => __( 'This month', 'payandserve-visitors' ),
			'year'  => __( 'Last 12 months', 'payandserve-visitors' ),
		);
		if ( 'custom' === $range && $from && $to ) {
			if ( $from > $to ) {
				list( $from, $to ) = array( $to, $from );
			}
			if ( ( strtotime( $to ) - strtotime( $from ) ) / DAY_IN_SECONDS > 366 ) {
				$from = gmdate( 'Y-m-d', strtotime( $to . ' -366 days' ) );
			}
		} else {
			$range = isset( $presets[ $range ] ) ? $range : '30';
			$to    = $today;
			if ( 'month' === $range ) {
				$from = psv_now()->format( 'Y-m-01' );
			} elseif ( 'year' === $range ) {
				$from = psv_now()->modify( '-364 days' )->format( 'Y-m-d' );
			} else {
				$from = psv_now()->modify( '-' . ( (int) $range - 1 ) . ' days' )->format( 'Y-m-d' );
			}
		}
		$data = PSV_Visitors::analytics( $from, $to );

		echo '<div class="wrap psv-wrap">';
		/* translators: 1: from date, 2: to date */
		self::header( __( 'Analytics', 'payandserve-visitors' ), sprintf( __( '%1$s – %2$s', 'payandserve-visitors' ), psv_format_date( $from ), psv_format_date( $to ) ), '<a class="psv-btn psv-btn-ghost" href="' . esc_url( self::action_url( 'export', array( 'from' => $from, 'to' => $to, 'format' => 'xlsx' ) ) ) . '">' . psv_icon( 'download' ) . esc_html__( 'Export period (Excel)', 'payandserve-visitors' ) . '</a>' );

		echo '<form class="psv-filters" method="get"><input type="hidden" name="page" value="psv-analytics" /><div class="psv-quick">';
		foreach ( $presets as $k => $label ) {
			echo '<a class="psv-chip' . ( (string) $k === $range ? ' is-on' : '' ) . '" href="' . esc_url( self::url( 'psv-analytics', array( 'range' => $k ) ) ) . '">' . esc_html( $label ) . '</a>';
		}
		echo '</div><input type="hidden" name="range" value="custom" />';
		echo '<label class="psv-date"><span>' . esc_html__( 'From', 'payandserve-visitors' ) . '</span><input type="date" name="from" value="' . esc_attr( $from ) . '" max="' . esc_attr( $today ) . '" required /></label>';
		echo '<label class="psv-date"><span>' . esc_html__( 'To', 'payandserve-visitors' ) . '</span><input type="date" name="to" value="' . esc_attr( $to ) . '" max="' . esc_attr( $today ) . '" required /></label>';
		echo '<button class="psv-btn psv-btn-primary">' . esc_html__( 'Apply', 'payandserve-visitors' ) . '</button></form>';

		$t     = $data['totals'];
		$cards = array(
			array( 'users', __( 'Total visits', 'payandserve-visitors' ), number_format_i18n( $t['total'] ), 'royal' ),
			array( 'user-check', __( 'Unique visitors', 'payandserve-visitors' ), number_format_i18n( $t['unique_visitors'] ), 'cyan' ),
			array( 'chart-column', __( 'Average per day', 'payandserve-visitors' ), number_format_i18n( $t['days'] ? $t['total'] / $t['days'] : 0, 1 ), 'ink' ),
			array( 'briefcase', __( 'Interviews', 'payandserve-visitors' ), number_format_i18n( $t['interviews'] ), 'marigold' ),
			array( 'landmark', __( 'LDP customers', 'payandserve-visitors' ), number_format_i18n( $t['ldp'] ), 'coral' ),
			array( 'clock', __( 'Busiest hour', 'payandserve-visitors' ), $t['peak_hour'], 'mint' ),
		);
		echo '<div class="psv-stats">';
		foreach ( $cards as $c ) {
			printf( '<div class="psv-stat psv-tone-%1$s"><span class="psv-stat-icon">%2$s</span><span class="psv-stat-num">%3$s</span><span class="psv-stat-label">%4$s</span></div>', esc_attr( $c[3] ), psv_icon( $c[0] ), esc_html( $c[2] ), esc_html( $c[1] ) );
		}
		echo '</div>';

		if ( 0 === $t['total'] ) {
			echo '<div class="psv-panel"><div class="psv-empty">' . psv_icon( 'chart-column' ) . '<p>' . esc_html__( 'No visits in this period yet. Charts appear once visitors check in.', 'payandserve-visitors' ) . '</p></div></div></div>';
			return;
		}

		$charts = array(
			'daily'         => array( __( 'Daily visitors', 'payandserve-visitors' ), 'is-wide' ),
			'categories'    => array( __( 'By category', 'payandserve-visitors' ), '' ),
			'departments'   => array( __( 'By department', 'payandserve-visitors' ), '' ),
			'interview_ldp' => array( __( 'Interviews vs LDP customers', 'payandserve-visitors' ), 'is-wide' ),
			'monthly'       => array( __( 'Monthly visitors', 'payandserve-visitors' ), 'is-wide' ),
		);
		echo '<div class="psv-charts">';
		foreach ( $charts as $key => $c ) {
			echo '<section class="psv-panel psv-chart ' . esc_attr( $c[1] ) . '"><div class="psv-panel-head"><h2>' . esc_html( $c[0] ) . '</h2><button type="button" class="psv-link" data-psv-table-toggle="' . esc_attr( $key ) . '">' . esc_html__( 'Show as table', 'payandserve-visitors' ) . '</button></div>';
			echo '<div class="psv-chart-box"><canvas data-psv-chart="' . esc_attr( $key ) . '" role="img" aria-label="' . esc_attr( $c[0] ) . '"></canvas></div>';
			echo '<div class="psv-chart-table" data-psv-table="' . esc_attr( $key ) . '" hidden><table class="psv-table psv-table-compact"><thead><tr><th>' . esc_html__( 'Label', 'payandserve-visitors' ) . '</th>';
			if ( 'interview_ldp' === $key ) {
				echo '<th>' . esc_html__( 'Interviews', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'LDP customers', 'payandserve-visitors' ) . '</th>';
			} else {
				echo '<th>' . esc_html__( 'Visitors', 'payandserve-visitors' ) . '</th>';
			}
			echo '</tr></thead><tbody>';
			foreach ( $data[ $key ] as $row ) {
				if ( 'interview_ldp' === $key ) {
					echo '<tr><td>' . esc_html( $row['label'] ) . '</td><td>' . (int) $row['interview'] . '</td><td>' . (int) $row['ldp'] . '</td></tr>';
				} else {
					echo '<tr><td>' . esc_html( $row['label'] ) . '</td><td>' . (int) $row['value'] . '</td></tr>';
				}
			}
			echo '</tbody></table></div></section>';
		}
		echo '</div>';
		$s = PSV_Settings::all();
		echo '<script type="application/json" id="psv-analytics-data">' . wp_json_encode(
			array(
				'data'   => $data,
				'colors' => array(
					'primary' => $s['color_primary'],
					'accent'  => $s['color_accent'],
					'ink'     => $s['color_dark'],
				),
				'labels' => array(
					'visitors'   => __( 'Visitors', 'payandserve-visitors' ),
					'interviews' => __( 'Interviews', 'payandserve-visitors' ),
					'ldp'        => __( 'LDP customers', 'payandserve-visitors' ),
					'showTable'  => __( 'Show as table', 'payandserve-visitors' ),
					'showChart'  => __( 'Show as chart', 'payandserve-visitors' ),
				),
			),
			JSON_HEX_TAG | JSON_HEX_AMP
		) . '</script>';
		echo '</div>';
	}

	/* ================================================================ Settings */

	/**
	 * Settings page with tabs.
	 */
	public static function page_settings() {
		$tabs = array(
			'branding'      => __( 'Branding', 'payandserve-visitors' ),
			'kiosk'         => __( 'Kiosk & form', 'payandserve-visitors' ),
			'categories'    => __( 'Categories', 'payandserve-visitors' ),
			'departments'   => __( 'Departments', 'payandserve-visitors' ),
			'notifications' => __( 'Notifications', 'payandserve-visitors' ),
			'data'          => __( 'Data & privacy', 'payandserve-visitors' ),
			'help'          => __( 'Setup & help', 'payandserve-visitors' ),
		);
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$tab = isset( $_GET['tab'] ) && isset( $tabs[ sanitize_key( $_GET['tab'] ) ] ) ? sanitize_key( $_GET['tab'] ) : 'branding';
		$s   = PSV_Settings::all();

		echo '<div class="wrap psv-wrap">';
		self::header( __( 'Settings', 'payandserve-visitors' ), __( 'Make the visitor system your own.', 'payandserve-visitors' ) );
		echo '<nav class="psv-tabs">';
		foreach ( $tabs as $k => $label ) {
			echo '<a class="' . ( $k === $tab ? 'is-on' : '' ) . '" href="' . esc_url( self::url( 'psv-settings', array( 'tab' => $k ) ) ) . '">' . esc_html( $label ) . '</a>';
		}
		echo '</nav>';

		$open = function ( $action ) use ( $tab ) {
			echo '<form class="psv-panel psv-form" method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="psv_' . esc_attr( $action ) . '" /><input type="hidden" name="tab" value="' . esc_attr( $tab ) . '" />';
			wp_nonce_field( 'psv_' . $action );
		};
		$close = function () {
			echo '<div class="psv-form-actions"><button class="psv-btn psv-btn-primary">' . psv_icon( 'check' ) . esc_html__( 'Save settings', 'payandserve-visitors' ) . '</button></div></form>';
		};
		$text = function ( $key, $label, $help = '', $type = 'text', $extra = '' ) use ( $s ) {
			echo '<div class="psv-field"><label for="psv-s-' . esc_attr( $key ) . '">' . esc_html( $label ) . '</label><input id="psv-s-' . esc_attr( $key ) . '" type="' . esc_attr( $type ) . '" name="s[' . esc_attr( $key ) . ']" value="' . esc_attr( is_array( $s[ $key ] ) ? '' : $s[ $key ] ) . '" ' . $extra . ' />'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			if ( $help ) {
				echo '<p class="psv-help">' . esc_html( $help ) . '</p>';
			}
			echo '</div>';
		};
		$area = function ( $key, $label, $help = '' ) use ( $s ) {
			echo '<div class="psv-field is-wide"><label for="psv-s-' . esc_attr( $key ) . '">' . esc_html( $label ) . '</label><textarea id="psv-s-' . esc_attr( $key ) . '" name="s[' . esc_attr( $key ) . ']" rows="2">' . esc_textarea( $s[ $key ] ) . '</textarea>';
			if ( $help ) {
				echo '<p class="psv-help">' . esc_html( $help ) . '</p>';
			}
			echo '</div>';
		};
		$toggle = function ( $key, $label, $help = '' ) use ( $s ) {
			echo '<div class="psv-field is-wide"><label class="psv-toggle"><input type="hidden" name="s[' . esc_attr( $key ) . ']" value="0" /><input type="checkbox" name="s[' . esc_attr( $key ) . ']" value="1"' . checked( 1, (int) $s[ $key ], false ) . ' /><span class="psv-switch" aria-hidden="true"></span><span><strong>' . esc_html( $label ) . '</strong>' . ( $help ? '<small>' . esc_html( $help ) . '</small>' : '' ) . '</span></label></div>';
		};

		if ( 'branding' === $tab ) {
			$open( 'save_settings' );
			echo '<h2>' . esc_html__( 'Logo & name', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
			echo '<div class="psv-field is-wide"><span class="psv-label">' . esc_html__( 'Logo', 'payandserve-visitors' ) . '</span><div class="psv-logo-pick"><img data-psv-logo-preview src="' . esc_url( psv_logo_url() ) . '" alt="" /><input type="hidden" name="s[logo_id]" value="' . (int) $s['logo_id'] . '" data-psv-logo-id /><button type="button" class="psv-btn psv-btn-ghost" data-psv-logo-choose>' . psv_icon( 'image' ) . esc_html__( 'Choose logo', 'payandserve-visitors' ) . '</button><button type="button" class="psv-link" data-psv-logo-reset>' . esc_html__( 'Use the Pay&Serve logo', 'payandserve-visitors' ) . '</button></div><p class="psv-help">' . esc_html__( 'A square PNG with a transparent background looks best.', 'payandserve-visitors' ) . '</p></div>';
			$text( 'company_name', __( 'Company name', 'payandserve-visitors' ) );
			echo '</div><h2>' . esc_html__( 'Colours', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid psv-colors">';
			$text( 'color_primary', __( 'Primary (buttons, highlights)', 'payandserve-visitors' ), '', 'text', 'class="psv-color" data-default-color="#2E6BF6"' );
			$text( 'color_accent', __( 'Accent (gradients)', 'payandserve-visitors' ), '', 'text', 'class="psv-color" data-default-color="#2CC7EE"' );
			$text( 'color_dark', __( 'Dark text & headers', 'payandserve-visitors' ), '', 'text', 'class="psv-color" data-default-color="#0A1A3F"' );
			$text( 'color_background', __( 'Kiosk background', 'payandserve-visitors' ), '', 'text', 'class="psv-color" data-default-color="#EEF3FB"' );
			$toggle( 'use_google_fonts', __( 'Use the Sora & Figtree fonts', 'payandserve-visitors' ), __( 'Loaded from Google Fonts. Turn off to use the system font.', 'payandserve-visitors' ) );
			echo '</div><h2>' . esc_html__( 'Words on the kiosk', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
			$text( 'kiosk_title', __( 'Welcome heading (line 1)', 'payandserve-visitors' ) );
			$text( 'kiosk_title_2', __( 'Welcome heading (line 2, lighter)', 'payandserve-visitors' ) );
			$area( 'kiosk_subtitle', __( 'Welcome text', 'payandserve-visitors' ) );
			$area( 'footer_note', __( 'Footer privacy note', 'payandserve-visitors' ) );
			$text( 'thank_you_title', __( 'Thank-you heading', 'payandserve-visitors' ) );
			$area( 'thank_you_message', __( 'Thank-you message', 'payandserve-visitors' ) );
			$text( 'pass_footer', __( 'Visitor pass footer', 'payandserve-visitors' ) );
			echo '</div>';
			$close();
		}

		if ( 'kiosk' === $tab ) {
			$open( 'save_settings' );
			echo '<h2>' . esc_html__( 'Kiosk screen', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
			$toggle( 'kiosk_fullscreen', __( 'Full-screen kiosk', 'payandserve-visitors' ), __( 'Covers the theme header and footer so the page looks like an app. Override per page with [payandserve_visitors fullscreen="no"].', 'payandserve-visitors' ) );
			$toggle( 'show_clock', __( 'Show live clock', 'payandserve-visitors' ) );
			$toggle( 'show_footer', __( 'Show the footer (privacy note)', 'payandserve-visitors' ) );
			$toggle( 'show_admin_link', __( 'Show the "Staff sign-in" link', 'payandserve-visitors' ) );
			$toggle( 'show_watermark', __( 'Show the large faded logo in the background', 'payandserve-visitors' ) );
			$text( 'auto_reset_seconds', __( 'Return to the start after (seconds)', 'payandserve-visitors' ), __( 'After the thank-you screen. 0 = never.', 'payandserve-visitors' ), 'number', 'min="0" max="600"' );
			echo '</div><h2>' . esc_html__( 'Photo', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
			$toggle( 'photo_required', __( 'Photo is required', 'payandserve-visitors' ) );
			$toggle( 'allow_photo_upload', __( 'Allow uploading a photo instead of the camera', 'payandserve-visitors' ) );
			echo '</div><h2>' . esc_html__( 'Form fields', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
			$toggle( 'show_email', __( 'Ask for email', 'payandserve-visitors' ) );
			$toggle( 'show_gender', __( 'Ask for gender', 'payandserve-visitors' ) );
			$toggle( 'show_age', __( 'Ask for age', 'payandserve-visitors' ) );
			$text( 'resume_max_mb', __( 'Largest résumé (MB)', 'payandserve-visitors' ), __( 'Your hosting may set a lower upload limit.', 'payandserve-visitors' ) . ' ' . sprintf( /* translators: %s: size */ __( 'This server allows %s.', 'payandserve-visitors' ), size_format( wp_max_upload_size() ) ), 'number', 'min="1" max="20"' );
			$toggle( 'require_consent', __( 'Visitors must tick a consent box', 'payandserve-visitors' ) );
			$area( 'consent_text', __( 'Consent wording', 'payandserve-visitors' ) );
			echo '</div><h2>' . esc_html__( 'System', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
			echo '<div class="psv-field"><label for="psv-s-timezone">' . esc_html__( 'Time zone', 'payandserve-visitors' ) . '</label><select id="psv-s-timezone" name="s[timezone]">';
			foreach ( timezone_identifiers_list() as $tz ) {
				echo '<option value="' . esc_attr( $tz ) . '"' . selected( $s['timezone'], $tz, false ) . '>' . esc_html( $tz ) . '</option>';
			}
			echo '</select><p class="psv-help">' . esc_html__( 'Arrival times are always set by the server in this zone. Visitors cannot change them.', 'payandserve-visitors' ) . '</p></div>';
			$text( 'id_prefix', __( 'Visitor ID prefix', 'payandserve-visitors' ), __( 'IDs look like PS261226-01042.', 'payandserve-visitors' ), 'text', 'maxlength="6"' );
			$text( 'stale_hours', __( 'Warn if checked in for more than (hours)', 'payandserve-visitors' ), '', 'number', 'min="1" max="72"' );
			$text( 'rate_limit', __( 'Check-ins allowed per device every 10 minutes', 'payandserve-visitors' ), __( 'Stops spam. Raise it if many visitors share one kiosk.', 'payandserve-visitors' ), 'number', 'min="1" max="500"' );
			echo '</div>';
			$close();
		}

		if ( 'categories' === $tab ) {
			$open( 'save_categories' );
			echo '<h2>' . esc_html__( 'Visitor categories', 'payandserve-visitors' ) . '</h2><p class="psv-muted">' . esc_html__( 'Rename categories, change their order, or turn off the ones you don\'t use. The questions each category asks are built in.', 'payandserve-visitors' ) . '</p>';
			echo '<table class="psv-table psv-edit-table"><thead><tr><th></th><th>' . esc_html__( 'Name', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Short description', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Tile colour', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Icon colour', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Order', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Shown', 'payandserve-visitors' ) . '</th></tr></thead><tbody>';
			foreach ( PSV_Visitors::categories() as $c ) {
				$k   = esc_attr( $c['slug'] );
				$col = psv_category_colors( $c );
				$def = psv_default_category_colors( $c['slug'] );
				echo '<tr><td class="psv-cat-ico">' . psv_icon( psv_category_icon_name( $c['slug'] ) ) . '</td><td><input type="text" name="cat[' . $k . '][name]" value="' . esc_attr( $c['name'] ) . '" required maxlength="80" /></td><td><input type="text" name="cat[' . $k . '][description]" value="' . esc_attr( $c['description'] ) . '" maxlength="160" /></td><td><input type="text" class="psv-color" data-default-color="' . esc_attr( $def[0] ) . '" name="cat[' . $k . '][tint]" value="' . esc_attr( $col[0] ) . '" /></td><td><input type="text" class="psv-color" data-default-color="' . esc_attr( $def[1] ) . '" name="cat[' . $k . '][accent]" value="' . esc_attr( $col[1] ) . '" /></td><td><input type="number" class="small-text" name="cat[' . $k . '][sort_order]" value="' . (int) $c['sort_order'] . '" /></td><td><input type="hidden" name="cat[' . $k . '][active]" value="0" /><input type="checkbox" name="cat[' . $k . '][active]" value="1"' . checked( 1, (int) $c['active'], false ) . ' /></td></tr>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
			echo '</tbody></table>';
			$close();
		}

		if ( 'departments' === $tab ) {
			$open( 'save_departments' );
			echo '<h2>' . esc_html__( 'Departments', 'payandserve-visitors' ) . '</h2><table class="psv-table psv-edit-table"><thead><tr><th>' . esc_html__( 'Name', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Order', 'payandserve-visitors' ) . '</th><th>' . esc_html__( 'Shown', 'payandserve-visitors' ) . '</th><th></th></tr></thead><tbody>';
			foreach ( PSV_Visitors::departments() as $d ) {
				$id = (int) $d['id'];
				echo '<tr><td><input type="text" name="dept[' . $id . '][name]" value="' . esc_attr( $d['name'] ) . '" required maxlength="120" /></td><td><input type="number" class="small-text" name="dept[' . $id . '][sort_order]" value="' . (int) $d['sort_order'] . '" /></td><td><input type="hidden" name="dept[' . $id . '][active]" value="0" /><input type="checkbox" name="dept[' . $id . '][active]" value="1"' . checked( 1, (int) $d['active'], false ) . ' /></td><td><a class="psv-icon-btn psv-danger" data-psv-confirm href="' . esc_url( self::action_url( 'delete_department', array( 'id' => $id ) ) ) . '" title="' . esc_attr__( 'Delete', 'payandserve-visitors' ) . '">' . psv_icon( 'trash-2' ) . '</a></td></tr>';
			}
			echo '</tbody></table>';
			$close();
			echo '<form class="psv-panel psv-form psv-inline-form" method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="psv_add_department" />';
			wp_nonce_field( 'psv_add_department' );
			echo '<h2>' . esc_html__( 'Add a department', 'payandserve-visitors' ) . '</h2><div class="psv-inline"><input type="text" name="name" required maxlength="120" placeholder="' . esc_attr__( 'e.g. Collections', 'payandserve-visitors' ) . '" /><button class="psv-btn psv-btn-primary">' . esc_html__( 'Add', 'payandserve-visitors' ) . '</button></div></form>';
		}

		if ( 'notifications' === $tab ) {
			$open( 'save_settings' );
			echo '<h2>' . esc_html__( 'Email alerts', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
			$toggle( 'notify_enabled', __( 'Email staff when a visitor checks in', 'payandserve-visitors' ), __( 'Uses your site\'s email. On shared hosting, an SMTP plugin makes delivery more reliable.', 'payandserve-visitors' ) );
			$text( 'notify_emails', __( 'Send to', 'payandserve-visitors' ), __( 'One or more addresses, separated by commas.', 'payandserve-visitors' ) );
			echo '<div class="psv-field is-wide"><span class="psv-label">' . esc_html__( 'Only for these categories', 'payandserve-visitors' ) . '</span><input type="hidden" name="s[notify_categories]" value="" /><div class="psv-checks">';
			foreach ( PSV_Visitors::categories() as $c ) {
				echo '<label><input type="checkbox" name="s[notify_categories][]" value="' . esc_attr( $c['slug'] ) . '"' . checked( in_array( $c['slug'], (array) $s['notify_categories'], true ), true, false ) . ' /> ' . esc_html( $c['name'] ) . '</label>';
			}
			echo '</div><p class="psv-help">' . esc_html__( 'Leave all unticked to be told about every visitor.', 'payandserve-visitors' ) . '</p></div></div>';
			$close();
		}

		if ( 'data' === $tab ) {
			$open( 'save_settings' );
			echo '<h2>' . esc_html__( 'Keeping data', 'payandserve-visitors' ) . '</h2><div class="psv-form-grid">';
			$text( 'retention_days', __( 'Delete visitors older than (days)', 'payandserve-visitors' ), __( '0 keeps everything. Old records, photos and résumés are deleted once a day.', 'payandserve-visitors' ), 'number', 'min="0" max="3650"' );
			$toggle( 'delete_on_uninstall', __( 'Delete all visitor data when the plugin is deleted', 'payandserve-visitors' ), __( 'Leave off unless you are sure. Deactivating never deletes data.', 'payandserve-visitors' ) );
			echo '</div><h2>' . esc_html__( 'Where files are kept', 'payandserve-visitors' ) . '</h2><p class="psv-muted">';
			/* translators: %s: folder path */
			echo esc_html( sprintf( __( 'Photos and résumés are saved with random names in %s and blocked from direct web access. Only signed-in staff can open them.', 'payandserve-visitors' ), str_replace( ABSPATH, '/', PSV_Files::base_dir() ) ) );
			echo '</p>';
			$close();
		}

		if ( 'help' === $tab ) {
			$kiosk = self::kiosk_url();
			echo '<div class="psv-panel psv-help-panel"><h2>' . esc_html__( 'Your kiosk', 'payandserve-visitors' ) . '</h2>';
			if ( $kiosk ) {
				echo '<p>' . esc_html__( 'Open this page on the reception tablet or computer:', 'payandserve-visitors' ) . '</p><p class="psv-code-row"><code>' . esc_html( $kiosk ) . '</code> <a class="psv-btn psv-btn-ghost psv-btn-sm" href="' . esc_url( $kiosk ) . '" target="_blank" rel="noopener">' . esc_html__( 'Open', 'payandserve-visitors' ) . '</a></p>';
			} else {
				echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="psv_create_page" />';
				wp_nonce_field( 'psv_create_page' );
				echo '<button class="psv-btn psv-btn-primary">' . esc_html__( 'Create the kiosk page', 'payandserve-visitors' ) . '</button></form>';
			}
			echo '<p>' . esc_html__( 'Or put this shortcode on any page:', 'payandserve-visitors' ) . ' <code>[payandserve_visitors]</code></p>';
			echo '<h2>' . esc_html__( 'Checklist', 'payandserve-visitors' ) . '</h2><ol class="psv-checklist">';
			$checks = array(
				array( is_ssl(), __( 'Your site uses https:// — the camera only works on secure pages.', 'payandserve-visitors' ), __( 'Turn on the free SSL certificate in your hosting panel, then set the site address to https:// in Settings → General.', 'payandserve-visitors' ) ),
				array( class_exists( 'ZipArchive' ), __( 'Excel export is available.', 'payandserve-visitors' ), __( 'Your server lacks PHP ZipArchive, so exports fall back to CSV (which Excel also opens).', 'payandserve-visitors' ) ),
				array( wp_max_upload_size() >= (int) PSV_Settings::get( 'resume_max_mb' ) * MB_IN_BYTES, __( 'The server accepts uploads as large as your résumé limit.', 'payandserve-visitors' ), __( 'Lower the résumé limit on the Kiosk tab or ask your host to raise upload_max_filesize.', 'payandserve-visitors' ) ),
				array( wp_is_writable( PSV_Files::base_dir() ), __( 'The private upload folder is writable.', 'payandserve-visitors' ), __( 'Ask your host to make wp-content/uploads writable.', 'payandserve-visitors' ) ),
			);
			foreach ( $checks as $c ) {
				echo '<li class="' . ( $c[0] ? 'is-ok' : 'is-warn' ) . '">' . psv_icon( $c[0] ? 'circle-check' : 'triangle-alert' ) . '<span>' . esc_html( $c[0] ? $c[1] : $c[2] ) . '</span></li>';
			}
			echo '</ol><h2>' . esc_html__( 'Staff accounts', 'payandserve-visitors' ) . '</h2><p>' . esc_html__( 'Administrators can do everything. For front-desk staff, add a user in Users → Add New with the role "Visitor Reception": they can see and manage visitors but not change settings or the rest of the site.', 'payandserve-visitors' ) . '</p></div>';
		}
		echo '</div>';
	}

	/* ================================================================ Dashboard widget */

	/**
	 * WordPress dashboard widget.
	 */
	public static function dashboard_widget() {
		if ( current_user_can( PSV_CAP ) ) {
			wp_add_dashboard_widget( 'psv_today', __( 'Visitors today', 'payandserve-visitors' ), array( __CLASS__, 'render_widget' ) );
		}
	}

	/**
	 * Widget body.
	 */
	public static function render_widget() {
		$st = PSV_Visitors::stats();
		echo '<ul style="display:flex;gap:24px;margin:0 0 12px;padding:0;list-style:none">';
		foreach ( array( array( $st['today'], __( 'Today', 'payandserve-visitors' ) ), array( $st['inside'], __( 'Inside now', 'payandserve-visitors' ) ), array( $st['month'], __( 'This month', 'payandserve-visitors' ) ) ) as $i ) {
			echo '<li><strong style="display:block;font-size:24px;line-height:1.2">' . esc_html( number_format_i18n( $i[0] ) ) . '</strong>' . esc_html( $i[1] ) . '</li>';
		}
		echo '</ul><a class="button button-primary" href="' . esc_url( self::url( 'psv-dashboard' ) ) . '">' . esc_html__( 'Open visitor dashboard', 'payandserve-visitors' ) . '</a>';
	}

	/* ================================================================ Actions */

	/**
	 * Check in / out.
	 */
	public static function handle_status() {
		self::guard( 'psv_status' );
		$id = isset( $_GET['id'] ) ? absint( $_GET['id'] ) : 0;
		$to = isset( $_GET['to'] ) ? sanitize_key( $_GET['to'] ) : '';
		$r  = self::return_url( self::url( 'psv-visitors' ) );
		if ( ! PSV_Visitors::get( $id ) ) {
			self::back( $r, 'not_found' );
		}
		PSV_Visitors::set_status( $id, $to );
		self::back( $r, 'checked_out' === $to ? 'checked_out' : 'checked_in' );
	}

	/**
	 * Delete one visitor.
	 */
	public static function handle_delete() {
		self::guard( 'psv_delete' );
		$id = isset( $_GET['id'] ) ? absint( $_GET['id'] ) : 0;
		PSV_Visitors::delete( $id );
		$r = self::return_url( self::url( 'psv-visitors' ) );
		// Don't send them back to the profile of someone who no longer exists.
		if ( false !== strpos( $r, 'view=' . $id ) || false !== strpos( $r, 'edit=' . $id ) ) {
			$r = self::url( 'psv-visitors' );
		}
		self::back( $r, 'deleted' );
	}

	/**
	 * Bulk actions.
	 */
	public static function handle_bulk() {
		self::guard( 'psv_bulk' );
		$ids  = isset( $_POST['ids'] ) ? array_filter( array_map( 'absint', (array) $_POST['ids'] ) ) : array();
		$bulk = isset( $_POST['bulk'] ) ? sanitize_key( $_POST['bulk'] ) : '';
		$r    = self::return_url( self::url( 'psv-visitors' ) );
		if ( ! $ids || ! $bulk ) {
			self::back( $r, 'bulk_none' );
		}
		if ( 0 === strpos( $bulk, 'export_' ) ) {
			$rows = array();
			foreach ( $ids as $id ) {
				$v = PSV_Visitors::get( $id );
				if ( $v ) {
					$rows[] = $v;
				}
			}
			$name = 'visitors-selected-' . psv_now()->format( 'Y-m-d' );
			if ( 'export_xlsx' === $bulk ) {
				PSV_Export::xlsx( $rows, $name );
			}
			PSV_Export::csv( $rows, $name );
		}
		foreach ( $ids as $id ) {
			if ( 'delete' === $bulk ) {
				PSV_Visitors::delete( $id );
			} elseif ( isset( psv_statuses()[ $bulk ] ) ) {
				PSV_Visitors::set_status( $id, $bulk );
			}
		}
		self::back( $r, 'bulk_done' );
	}

	/**
	 * Export with the current filters.
	 */
	public static function handle_export() {
		self::guard( 'psv_export' );
		$f    = PSV_Visitors::read_filters( wp_unslash( $_GET ) );
		$rows = PSV_Visitors::export_rows( $f );
		$name = 'visitors-' . ( $f['from'] ? $f['from'] : 'all' ) . ( $f['to'] && $f['to'] !== $f['from'] ? '-to-' . $f['to'] : '' );
		if ( isset( $_GET['format'] ) && 'xlsx' === $_GET['format'] ) {
			PSV_Export::xlsx( $rows, $name );
		}
		PSV_Export::csv( $rows, $name );
	}

	/**
	 * Private photo / résumé.
	 */
	public static function handle_file() {
		self::guard( 'psv_file' );
		$v    = PSV_Visitors::get( isset( $_GET['id'] ) ? absint( $_GET['id'] ) : 0 );
		$kind = isset( $_GET['kind'] ) && 'resume' === $_GET['kind'] ? 'resume' : 'photo';
		if ( ! $v ) {
			status_header( 404 );
			exit;
		}
		PSV_Files::send( $v, $kind );
	}

	/**
	 * Printable pass.
	 */
	public static function handle_print() {
		self::guard( 'psv_print' );
		$v = PSV_Visitors::get( isset( $_GET['id'] ) ? absint( $_GET['id'] ) : 0 );
		if ( ! $v ) {
			wp_die( esc_html__( 'That visitor no longer exists.', 'payandserve-visitors' ), 404 );
		}
		$s = PSV_Settings::all();
		nocache_headers();
		include PSV_DIR . 'includes/views/print-pass.php';
		exit;
	}

	/**
	 * Save an edited visitor.
	 */
	public static function handle_save_visitor() {
		self::guard( 'psv_save_visitor' );
		$id = isset( $_POST['id'] ) ? absint( $_POST['id'] ) : 0;
		$v  = PSV_Visitors::get( $id );
		if ( ! $v ) {
			self::back( self::url( 'psv-visitors' ), 'not_found' );
		}
		$in                    = wp_unslash( $_POST );
		list( $clean, $errors ) = PSV_Validator::validate( $in, true );
		if ( $errors ) {
			$keep = array();
			foreach ( PSV_Visitors::EDITABLE as $k ) {
				if ( isset( $in[ $k ] ) && is_scalar( $in[ $k ] ) ) {
					$keep[ $k ] = sanitize_textarea_field( $in[ $k ] );
				}
			}
			set_transient(
				'psv_edit_' . get_current_user_id(),
				array(
					'id'     => $id,
					'errors' => $errors,
					'input'  => $keep,
				),
				5 * MINUTE_IN_SECONDS
			);
			wp_safe_redirect( self::url( 'psv-visitors', array( 'edit' => $id ) ) );
			exit;
		}
		PSV_Visitors::update( $id, $clean );
		self::back( self::url( 'psv-visitors', array( 'view' => $id ) ), 'saved' );
	}

	/**
	 * Save settings (any tab).
	 */
	public static function handle_save_settings() {
		self::guard( 'psv_save_settings', 'manage_options' );
		$in = isset( $_POST['s'] ) && is_array( $_POST['s'] ) ? wp_unslash( $_POST['s'] ) : array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- sanitised in PSV_Settings::sanitize().
		if ( isset( $in['notify_categories'] ) && '' === $in['notify_categories'] ) {
			$in['notify_categories'] = array();
		}
		PSV_Settings::update( $in );
		$tab = isset( $_POST['tab'] ) ? sanitize_key( $_POST['tab'] ) : 'branding';
		self::back( self::url( 'psv-settings', array( 'tab' => $tab ) ), 'saved' );
	}

	/**
	 * Save categories.
	 */
	public static function handle_save_categories() {
		global $wpdb;
		self::guard( 'psv_save_categories', 'manage_options' );
		$cats = isset( $_POST['cat'] ) && is_array( $_POST['cat'] ) ? wp_unslash( $_POST['cat'] ) : array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		foreach ( PSV_Visitors::categories() as $c ) {
			if ( ! isset( $cats[ $c['slug'] ] ) ) {
				continue;
			}
			$row  = $cats[ $c['slug'] ];
			$name = sanitize_text_field( isset( $row['name'] ) ? $row['name'] : '' );
			$wpdb->update( // phpcs:ignore WordPress.DB.DirectDatabaseQuery
				psv_table( 'categories' ),
				array(
					'name'        => '' !== $name ? mb_substr( $name, 0, 80 ) : $c['name'],
					'description' => mb_substr( sanitize_text_field( isset( $row['description'] ) ? $row['description'] : '' ), 0, 160 ),
					'sort_order'  => isset( $row['sort_order'] ) ? (int) $row['sort_order'] : 0,
					'active'      => empty( $row['active'] ) ? 0 : 1,
					'tint'        => isset( $row['tint'] ) && sanitize_hex_color( $row['tint'] ) ? sanitize_hex_color( $row['tint'] ) : '',
					'accent'      => isset( $row['accent'] ) && sanitize_hex_color( $row['accent'] ) ? sanitize_hex_color( $row['accent'] ) : '',
				),
				array( 'slug' => $c['slug'] )
			);
		}
		self::back( self::url( 'psv-settings', array( 'tab' => 'categories' ) ), 'saved' );
	}

	/**
	 * Save departments.
	 */
	public static function handle_save_departments() {
		global $wpdb;
		self::guard( 'psv_save_departments', 'manage_options' );
		$depts = isset( $_POST['dept'] ) && is_array( $_POST['dept'] ) ? wp_unslash( $_POST['dept'] ) : array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		foreach ( PSV_Visitors::departments() as $d ) {
			$id = (int) $d['id'];
			if ( ! isset( $depts[ $id ] ) ) {
				continue;
			}
			$row  = $depts[ $id ];
			$name = mb_substr( sanitize_text_field( isset( $row['name'] ) ? $row['name'] : '' ), 0, 120 );
			$data = array(
				'sort_order' => isset( $row['sort_order'] ) ? (int) $row['sort_order'] : 0,
				'active'     => empty( $row['active'] ) ? 0 : 1,
			);
			if ( '' !== $name ) {
				$data['name'] = $name;
			}
			$wpdb->update( psv_table( 'departments' ), $data, array( 'id' => $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		}
		self::back( self::url( 'psv-settings', array( 'tab' => 'departments' ) ), 'saved' );
	}

	/**
	 * Add a department.
	 */
	public static function handle_add_department() {
		global $wpdb;
		self::guard( 'psv_add_department', 'manage_options' );
		$name = isset( $_POST['name'] ) ? mb_substr( sanitize_text_field( wp_unslash( $_POST['name'] ) ), 0, 120 ) : '';
		$back = self::url( 'psv-settings', array( 'tab' => 'departments' ) );
		if ( '' === $name ) {
			self::back( $back, 'invalid' );
		}
		$t = psv_table( 'departments' );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		if ( $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$t} WHERE name = %s", $name ) ) ) {
			self::back( $back, 'dept_exists' );
		}
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$max = (int) $wpdb->get_var( "SELECT MAX(sort_order) FROM {$t}" );
		$wpdb->insert( // phpcs:ignore WordPress.DB.DirectDatabaseQuery
			$t,
			array(
				'name'       => $name,
				'active'     => 1,
				'sort_order' => $max + 1,
			)
		);
		self::back( $back, 'dept_added' );
	}

	/**
	 * Delete (or turn off, if used) a department.
	 */
	public static function handle_delete_department() {
		global $wpdb;
		self::guard( 'psv_delete_department', 'manage_options' );
		$id   = isset( $_GET['id'] ) ? absint( $_GET['id'] ) : 0;
		$back = self::url( 'psv-settings', array( 'tab' => 'departments' ) );
		$vt   = psv_table( 'visitors' );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		$used = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$vt} WHERE department_id = %d", $id ) );
		if ( $used ) {
			$wpdb->update( psv_table( 'departments' ), array( 'active' => 0 ), array( 'id' => $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
			self::back( $back, 'dept_in_use' );
		}
		$wpdb->delete( psv_table( 'departments' ), array( 'id' => $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		self::back( $back, 'dept_deleted' );
	}

	/**
	 * Check out everyone past the stale limit.
	 */
	public static function handle_checkout_stale() {
		self::guard( 'psv_checkout_stale' );
		foreach ( PSV_Visitors::stale_visitors() as $v ) {
			PSV_Visitors::set_status( (int) $v['id'], 'checked_out' );
		}
		self::back( self::url( 'psv-dashboard' ), 'stale_done' );
	}

	/**
	 * Create the kiosk page.
	 */
	public static function handle_create_page() {
		self::guard( 'psv_create_page', 'manage_options' );
		PSV_Settings::update( array( 'kiosk_page_id' => 0 ) );
		PSV_Install::ensure_kiosk_page();
		self::back( self::url( 'psv-settings', array( 'tab' => 'help' ) ), 'page_created' );
	}
}
