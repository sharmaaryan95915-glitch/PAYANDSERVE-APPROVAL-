<?php
/**
 * Visitor records: create, read, update, delete, search, statistics.
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// phpcs:disable WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQL.NotPrepared, WordPress.DB.DirectDatabaseQuery

/**
 * Visitor repository.
 */
class PSV_Visitors {

	/**
	 * Columns staff may edit (timestamps, IDs and status are never editable here).
	 */
	const EDITABLE = array( 'category', 'full_name', 'mobile', 'email', 'gender', 'age', 'address', 'city', 'state', 'purpose', 'person_to_meet', 'department_id', 'appointment_status', 'message', 'company_name', 'relationship', 'position_applied', 'experience_level', 'experience_years', 'qualification', 'interview_round', 'interviewer_name', 'business_name', 'business_type', 'loan_requirement', 'business_city', 'visit_reason' );

	/**
	 * Request cache.
	 *
	 * @var array
	 */
	private static $cache = array();

	/* ---------------------------------------------------------------- Categories & departments */

	/**
	 * Categories ordered for display.
	 *
	 * @param bool $active_only Only enabled ones.
	 */
	public static function categories( $active_only = false ) {
		global $wpdb;
		if ( ! isset( self::$cache['cats'] ) ) {
			self::$cache['cats'] = $wpdb->get_results( 'SELECT slug, name, description, sort_order, active, tint, accent FROM ' . psv_table( 'categories' ) . ' ORDER BY sort_order, name', ARRAY_A );
		}
		$rows = self::$cache['cats'] ? self::$cache['cats'] : array();
		return $active_only ? array_values( array_filter( $rows, function ( $r ) {
			return (int) $r['active'] === 1;
		} ) ) : $rows;
	}

	/**
	 * Category exists.
	 *
	 * @param string $slug        Slug.
	 * @param bool   $active_only Must be enabled.
	 */
	public static function category_exists( $slug, $active_only = true ) {
		foreach ( self::categories( $active_only ) as $c ) {
			if ( $c['slug'] === $slug ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Category display name.
	 *
	 * @param string $slug Slug.
	 */
	public static function category_name( $slug ) {
		foreach ( self::categories() as $c ) {
			if ( $c['slug'] === $slug ) {
				return $c['name'];
			}
		}
		return (string) $slug;
	}

	/**
	 * Departments.
	 *
	 * @param bool $active_only Only active.
	 */
	public static function departments( $active_only = false ) {
		global $wpdb;
		if ( ! isset( self::$cache['depts'] ) ) {
			self::$cache['depts'] = $wpdb->get_results( 'SELECT id, name, active, sort_order FROM ' . psv_table( 'departments' ) . ' ORDER BY sort_order, name', ARRAY_A );
		}
		$rows = self::$cache['depts'] ? self::$cache['depts'] : array();
		return $active_only ? array_values( array_filter( $rows, function ( $r ) {
			return (int) $r['active'] === 1;
		} ) ) : $rows;
	}

	/**
	 * Department exists.
	 *
	 * @param int  $id          ID.
	 * @param bool $active_only Must be active.
	 */
	public static function department_exists( $id, $active_only = true ) {
		foreach ( self::departments( $active_only ) as $d ) {
			if ( (int) $d['id'] === (int) $id ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Department name.
	 *
	 * @param int $id ID.
	 */
	public static function department_name( $id ) {
		foreach ( self::departments() as $d ) {
			if ( (int) $d['id'] === (int) $id ) {
				return $d['name'];
			}
		}
		return '';
	}

	/**
	 * Clears the request cache (after settings changes).
	 */
	public static function flush() {
		self::$cache = array();
	}

	/* ---------------------------------------------------------------- Records */

	/**
	 * Creates a visitor. Timestamps, visit date, status and the visitor ID are set here on the server.
	 *
	 * @param array       $data           Validated data.
	 * @param string|null $submission_key One-time key from the kiosk.
	 * @param array       $files          Stored files: photo_path, photo_mime, resume_path, resume_mime, resume_name.
	 * @param bool        $consent        Consent ticked.
	 * @return array|WP_Error Visitor row.
	 */
	public static function create( array $data, $submission_key, array $files, $consent ) {
		global $wpdb;
		$now = gmdate( 'Y-m-d H:i:s' );
		$row = array();
		foreach ( self::EDITABLE as $col ) {
			$row[ $col ] = isset( $data[ $col ] ) ? $data[ $col ] : null;
		}
		$row = array_merge(
			$row,
			array(
				'submission_key' => $submission_key ? $submission_key : null,
				'photo_path'     => isset( $files['photo_path'] ) ? $files['photo_path'] : null,
				'photo_mime'     => isset( $files['photo_mime'] ) ? $files['photo_mime'] : null,
				'resume_path'    => isset( $files['resume_path'] ) ? $files['resume_path'] : null,
				'resume_mime'    => isset( $files['resume_mime'] ) ? $files['resume_mime'] : null,
				'resume_name'    => isset( $files['resume_name'] ) ? $files['resume_name'] : null,
				'consent'        => $consent ? 1 : 0,
				'status'         => 'checked_in',
				'visit_date'     => psv_now()->format( 'Y-m-d' ),
				'created_at'     => $now,
				'checked_in_at'  => $now,
				'checked_out_at' => null,
				'updated_at'     => $now,
			)
		);
		$ok = $wpdb->insert( psv_table( 'visitors' ), $row );
		if ( ! $ok ) {
			return new WP_Error( 'db', $wpdb->last_error ? $wpdb->last_error : 'insert failed' );
		}
		$id   = (int) $wpdb->insert_id;
		$code = PSV_Settings::get( 'id_prefix' ) . psv_now()->format( 'ymd' ) . '-' . str_pad( (string) ( 1000 + $id ), 5, '0', STR_PAD_LEFT );
		$wpdb->update( psv_table( 'visitors' ), array( 'visitor_code' => $code ), array( 'id' => $id ) );
		self::log( $id, 'registered', null, __( 'Registered at the kiosk', 'payandserve-visitors' ) );
		$visitor = self::get( $id );
		do_action( 'psv_visitor_registered', $visitor );
		self::notify( $visitor );
		return $visitor;
	}

	/**
	 * One visitor.
	 *
	 * @param int $id ID.
	 */
	public static function get( $id ) {
		global $wpdb;
		return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . psv_table( 'visitors' ) . ' WHERE id = %d', $id ), ARRAY_A );
	}

	/**
	 * Visitor by kiosk submission key (duplicate-submission protection).
	 *
	 * @param string $key Key.
	 */
	public static function find_by_key( $key ) {
		global $wpdb;
		return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . psv_table( 'visitors' ) . ' WHERE submission_key = %s', $key ), ARRAY_A );
	}

	/**
	 * Updates editable fields.
	 *
	 * @param int   $id   ID.
	 * @param array $data Validated data.
	 */
	public static function update( $id, array $data ) {
		global $wpdb;
		$row = array();
		foreach ( self::EDITABLE as $col ) {
			if ( array_key_exists( $col, $data ) ) {
				$row[ $col ] = $data[ $col ];
			}
		}
		$row['updated_at'] = gmdate( 'Y-m-d H:i:s' );
		$ok                = false !== $wpdb->update( psv_table( 'visitors' ), $row, array( 'id' => $id ) );
		if ( $ok ) {
			self::log( $id, 'edited', get_current_user_id(), __( 'Details edited', 'payandserve-visitors' ) );
		}
		return $ok;
	}

	/**
	 * Checks a visitor in or out. Times are set on the server.
	 *
	 * @param int    $id     ID.
	 * @param string $status checked_in|checked_out.
	 */
	public static function set_status( $id, $status ) {
		global $wpdb;
		if ( ! isset( psv_statuses()[ $status ] ) ) {
			return false;
		}
		$now = gmdate( 'Y-m-d H:i:s' );
		$row = array(
			'status'     => $status,
			'updated_at' => $now,
		);
		if ( 'checked_out' === $status ) {
			$row['checked_out_at'] = $now;
		} else {
			$row['checked_in_at']  = $now;
			$row['checked_out_at'] = null;
		}
		$ok = false !== $wpdb->update( psv_table( 'visitors' ), $row, array( 'id' => $id ) );
		if ( $ok ) {
			self::log( $id, $status, get_current_user_id(), 'checked_out' === $status ? __( 'Checked out', 'payandserve-visitors' ) : __( 'Checked in again', 'payandserve-visitors' ) );
		}
		return $ok;
	}

	/**
	 * Deletes a visitor, their files and their history.
	 *
	 * @param int $id ID.
	 */
	public static function delete( $id ) {
		global $wpdb;
		$v = self::get( $id );
		if ( ! $v ) {
			return false;
		}
		PSV_Files::delete( $v['photo_path'] );
		PSV_Files::delete( $v['resume_path'] );
		$wpdb->delete( psv_table( 'logs' ), array( 'visitor_id' => $id ) );
		do_action( 'psv_visitor_deleted', $v );
		return (bool) $wpdb->delete( psv_table( 'visitors' ), array( 'id' => $id ) );
	}

	/**
	 * Adds a history entry.
	 *
	 * @param int      $visitor_id Visitor.
	 * @param string   $action     Action.
	 * @param int|null $user_id    Staff user.
	 * @param string   $note       Note.
	 */
	public static function log( $visitor_id, $action, $user_id, $note = '' ) {
		global $wpdb;
		$wpdb->insert(
			psv_table( 'logs' ),
			array(
				'visitor_id' => $visitor_id,
				'action'     => $action,
				'user_id'    => $user_id ? $user_id : null,
				'note'       => mb_substr( $note, 0, 255 ),
				'created_at' => gmdate( 'Y-m-d H:i:s' ),
			)
		);
	}

	/**
	 * History of a visitor, newest first.
	 *
	 * @param int $id Visitor.
	 */
	public static function logs( $id ) {
		global $wpdb;
		return $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . psv_table( 'logs' ) . ' WHERE visitor_id = %d ORDER BY id DESC', $id ), ARRAY_A );
	}

	/* ---------------------------------------------------------------- Search */

	/**
	 * Reads list filters from a request array.
	 *
	 * @param array $src Usually $_GET (unslashed).
	 */
	public static function read_filters( array $src ) {
		$f = array(
			'q'          => isset( $src['q'] ) ? mb_substr( sanitize_text_field( $src['q'] ), 0, 80 ) : '',
			'category'   => isset( $src['category'] ) ? sanitize_key( $src['category'] ) : '',
			'department' => isset( $src['department'] ) ? absint( $src['department'] ) : 0,
			'status'     => isset( $src['status'] ) ? sanitize_key( $src['status'] ) : '',
			'from'       => isset( $src['from'] ) && psv_valid_date( $src['from'] ) ? $src['from'] : '',
			'to'         => isset( $src['to'] ) && psv_valid_date( $src['to'] ) ? $src['to'] : '',
		);
		if ( ! isset( psv_statuses()[ $f['status'] ] ) ) {
			$f['status'] = '';
		}
		return $f;
	}

	/**
	 * SQL WHERE clause for filters (fully prepared).
	 *
	 * @param array $f Filters.
	 */
	public static function where( array $f ) {
		global $wpdb;
		$w = array( '1=1' );
		if ( '' !== $f['q'] ) {
			$like   = '%' . $wpdb->esc_like( $f['q'] ) . '%';
			$digits = preg_replace( '/\D/', '', $f['q'] );
			if ( strlen( $digits ) >= 3 ) {
				$w[] = $wpdb->prepare( '(full_name LIKE %s OR visitor_code LIKE %s OR mobile LIKE %s)', $like, $like, '%' . $wpdb->esc_like( $digits ) . '%' );
			} else {
				$w[] = $wpdb->prepare( '(full_name LIKE %s OR visitor_code LIKE %s)', $like, $like );
			}
		}
		if ( '' !== $f['category'] ) {
			$w[] = $wpdb->prepare( 'category = %s', $f['category'] );
		}
		if ( $f['department'] ) {
			$w[] = $wpdb->prepare( 'department_id = %d', $f['department'] );
		}
		if ( '' !== $f['status'] ) {
			$w[] = $wpdb->prepare( 'status = %s', $f['status'] );
		}
		if ( '' !== $f['from'] ) {
			$w[] = $wpdb->prepare( 'visit_date >= %s', $f['from'] );
		}
		if ( '' !== $f['to'] ) {
			$w[] = $wpdb->prepare( 'visit_date <= %s', $f['to'] );
		}
		return implode( ' AND ', $w );
	}

	/**
	 * A page of visitors plus the total.
	 *
	 * @param array $f        Filters.
	 * @param int   $page     Page (1-based).
	 * @param int   $per_page Rows per page.
	 */
	public static function search( array $f, $page = 1, $per_page = 25 ) {
		global $wpdb;
		$t     = psv_table( 'visitors' );
		$where = self::where( $f );
		$total = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$t} WHERE {$where}" );
		$rows  = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$t} WHERE {$where} ORDER BY created_at DESC, id DESC LIMIT %d OFFSET %d", $per_page, max( 0, ( $page - 1 ) * $per_page ) ), ARRAY_A );
		return array( $rows ? $rows : array(), $total );
	}

	/**
	 * All visitors for export (capped).
	 *
	 * @param array $f   Filters.
	 * @param int   $max Row cap.
	 */
	public static function export_rows( array $f, $max = 20000 ) {
		global $wpdb;
		$t     = psv_table( 'visitors' );
		$where = self::where( $f );
		return $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$t} WHERE {$where} ORDER BY created_at DESC, id DESC LIMIT %d", $max ), ARRAY_A );
	}

	/* ---------------------------------------------------------------- Dashboard & analytics */

	/**
	 * Dashboard figures.
	 */
	public static function stats() {
		global $wpdb;
		$t     = psv_table( 'visitors' );
		$today = psv_now()->format( 'Y-m-d' );
		$month = psv_now()->format( 'Y-m-01' );
		$stale = gmdate( 'Y-m-d H:i:s', time() - (int) PSV_Settings::get( 'stale_hours' ) * HOUR_IN_SECONDS );
		$r     = $wpdb->get_row(
			$wpdb->prepare(
				"SELECT
					SUM(visit_date = %s) AS today,
					SUM(status = 'checked_in') AS inside,
					SUM(visit_date = %s AND status = 'checked_out') AS out_today,
					SUM(visit_date >= %s) AS month,
					SUM(visit_date = %s AND category = 'interview') AS interviews_today,
					SUM(visit_date = %s AND category = 'ldp-customer') AS ldp_today,
					SUM(status = 'checked_in' AND checked_in_at < %s) AS stale,
					COUNT(*) AS total
				FROM {$t}",
				$today,
				$today,
				$month,
				$today,
				$today,
				$stale
			),
			ARRAY_A
		);
		return array_map( 'intval', $r ? $r : array() );
	}

	/**
	 * Visitors still checked in after the stale limit.
	 */
	public static function stale_visitors() {
		global $wpdb;
		$stale = gmdate( 'Y-m-d H:i:s', time() - (int) PSV_Settings::get( 'stale_hours' ) * HOUR_IN_SECONDS );
		return $wpdb->get_results( $wpdb->prepare( 'SELECT * FROM ' . psv_table( 'visitors' ) . " WHERE status = 'checked_in' AND checked_in_at < %s ORDER BY checked_in_at LIMIT 50", $stale ), ARRAY_A );
	}

	/**
	 * Data for the analytics page.
	 *
	 * @param string $from Local date.
	 * @param string $to   Local date.
	 */
	public static function analytics( $from, $to ) {
		global $wpdb;
		$t = psv_table( 'visitors' );
		$d = psv_table( 'departments' );

		$daily_rows = $wpdb->get_results( $wpdb->prepare( "SELECT visit_date AS d, COUNT(*) AS n FROM {$t} WHERE visit_date BETWEEN %s AND %s GROUP BY visit_date", $from, $to ), ARRAY_A );
		$daily_map  = array();
		foreach ( $daily_rows as $r ) {
			$daily_map[ $r['d'] ] = (int) $r['n'];
		}
		$daily = array();
		$cur   = new DateTimeImmutable( $from );
		$end   = new DateTimeImmutable( $to );
		while ( $cur <= $end ) {
			$k       = $cur->format( 'Y-m-d' );
			$daily[] = array(
				'label' => $cur->format( 'd M' ),
				'date'  => $k,
				'value' => isset( $daily_map[ $k ] ) ? $daily_map[ $k ] : 0,
			);
			$cur     = $cur->modify( '+1 day' );
		}

		$monthly = array();
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT DATE_FORMAT(visit_date, '%%Y-%%m') AS m, COUNT(*) AS n FROM {$t} WHERE visit_date BETWEEN %s AND %s GROUP BY m ORDER BY m", $from, $to ), ARRAY_A ) as $r ) {
			$dt        = DateTimeImmutable::createFromFormat( '!Y-m', $r['m'] );
			$monthly[] = array(
				'label' => $dt ? $dt->format( 'M Y' ) : $r['m'],
				'value' => (int) $r['n'],
			);
		}

		$categories = array();
		$cat_counts = array();
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT category, COUNT(*) AS n FROM {$t} WHERE visit_date BETWEEN %s AND %s GROUP BY category", $from, $to ), ARRAY_A ) as $r ) {
			$cat_counts[ $r['category'] ] = (int) $r['n'];
		}
		foreach ( self::categories() as $c ) {
			$categories[] = array(
				'label' => $c['name'],
				'slug'  => $c['slug'],
				'value' => isset( $cat_counts[ $c['slug'] ] ) ? $cat_counts[ $c['slug'] ] : 0,
			);
		}
		usort( $categories, function ( $a, $b ) {
			return $b['value'] - $a['value'];
		} );

		$departments = array();
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT COALESCE(d.name, %s) AS name, COUNT(*) AS n FROM {$t} v LEFT JOIN {$d} d ON d.id = v.department_id WHERE v.visit_date BETWEEN %s AND %s GROUP BY name ORDER BY n DESC", __( 'Not set', 'payandserve-visitors' ), $from, $to ), ARRAY_A ) as $r ) {
			$departments[] = array(
				'label' => $r['name'],
				'value' => (int) $r['n'],
			);
		}

		// Interviews vs LDP customers per day.
		$pair_rows = $wpdb->get_results( $wpdb->prepare( "SELECT visit_date AS d, SUM(category = 'interview') AS i, SUM(category = 'ldp-customer') AS l FROM {$t} WHERE visit_date BETWEEN %s AND %s GROUP BY visit_date", $from, $to ), ARRAY_A );
		$pair_map  = array();
		foreach ( $pair_rows as $r ) {
			$pair_map[ $r['d'] ] = array( (int) $r['i'], (int) $r['l'] );
		}
		$interview_ldp = array();
		foreach ( $daily as $day ) {
			$p               = isset( $pair_map[ $day['date'] ] ) ? $pair_map[ $day['date'] ] : array( 0, 0 );
			$interview_ldp[] = array(
				'label'     => $day['label'],
				'interview' => $p[0],
				'ldp'       => $p[1],
			);
		}

		$totals = $wpdb->get_row( $wpdb->prepare( "SELECT COUNT(*) AS total, SUM(category = 'interview') AS interviews, SUM(category = 'ldp-customer') AS ldp, COUNT(DISTINCT mobile) AS unique_visitors FROM {$t} WHERE visit_date BETWEEN %s AND %s", $from, $to ), ARRAY_A );
		$hours  = $wpdb->get_results( $wpdb->prepare( "SELECT created_at FROM {$t} WHERE visit_date BETWEEN %s AND %s", $from, $to ), ARRAY_A );
		$by_hour = array_fill( 0, 24, 0 );
		foreach ( $hours as $h ) {
			$by_hour[ (int) psv_format_dt( $h['created_at'], 'G' ) ]++;
		}
		$peak = array_search( max( $by_hour ), $by_hour, true );

		return array(
			'daily'         => $daily,
			'monthly'       => $monthly,
			'categories'    => $categories,
			'departments'   => $departments,
			'interview_ldp' => $interview_ldp,
			'totals'        => array(
				'total'           => (int) $totals['total'],
				'interviews'      => (int) $totals['interviews'],
				'ldp'             => (int) $totals['ldp'],
				'unique_visitors' => (int) $totals['unique_visitors'],
				'days'            => count( $daily ),
				'peak_hour'       => max( $by_hour ) > 0 ? gmdate( 'g A', $peak * 3600 ) : '—',
			),
		);
	}

	/* ---------------------------------------------------------------- Housekeeping */

	/**
	 * Deletes records older than the retention setting (daily cron).
	 */
	public static function apply_retention() {
		global $wpdb;
		$days = (int) PSV_Settings::get( 'retention_days' );
		if ( $days < 1 ) {
			return;
		}
		$cutoff = psv_now()->modify( '-' . $days . ' days' )->format( 'Y-m-d' );
		$ids    = $wpdb->get_col( $wpdb->prepare( 'SELECT id FROM ' . psv_table( 'visitors' ) . ' WHERE visit_date < %s LIMIT 2000', $cutoff ) );
		foreach ( $ids as $id ) {
			self::delete( (int) $id );
		}
	}

	/**
	 * Optional e-mail to staff when someone registers.
	 *
	 * @param array $v Visitor.
	 */
	private static function notify( $v ) {
		if ( ! PSV_Settings::get( 'notify_enabled' ) || ! $v ) {
			return;
		}
		$to = array_filter( array_map( 'trim', explode( ',', (string) PSV_Settings::get( 'notify_emails' ) ) ) );
		if ( ! $to ) {
			return;
		}
		$only = (array) PSV_Settings::get( 'notify_categories' );
		if ( $only && ! in_array( $v['category'], $only, true ) ) {
			return;
		}
		/* translators: 1: visitor name, 2: category */
		$subject = sprintf( __( 'New visitor: %1$s (%2$s)', 'payandserve-visitors' ), $v['full_name'], self::category_name( $v['category'] ) );
		$lines   = array(
			__( 'Visitor ID', 'payandserve-visitors' ) . ': ' . $v['visitor_code'],
			__( 'Name', 'payandserve-visitors' ) . ': ' . $v['full_name'],
			__( 'Mobile', 'payandserve-visitors' ) . ': ' . $v['mobile'],
			__( 'Category', 'payandserve-visitors' ) . ': ' . self::category_name( $v['category'] ),
			__( 'Person to meet', 'payandserve-visitors' ) . ': ' . $v['person_to_meet'],
			__( 'Department', 'payandserve-visitors' ) . ': ' . self::department_name( (int) $v['department_id'] ),
			__( 'Purpose', 'payandserve-visitors' ) . ': ' . $v['purpose'],
			__( 'Arrived', 'payandserve-visitors' ) . ': ' . psv_format_dt( $v['created_at'] ),
			'',
			admin_url( 'admin.php?page=psv-visitors&view=' . (int) $v['id'] ),
		);
		wp_mail( $to, $subject, implode( "\n", $lines ) );
	}
}
