<?php
/**
 * Activation, database tables, seed data, roles.
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Installer.
 */
class PSV_Install {

	/**
	 * Runs on plugin activation.
	 */
	public static function activate() {
		self::create_tables();
		self::seed();
		self::add_roles();
		PSV_Files::ensure_private_dir();
		if ( false === get_option( PSV_Settings::OPTION ) ) {
			add_option( PSV_Settings::OPTION, PSV_Settings::defaults(), '', false );
		}
		self::ensure_kiosk_page();
		if ( ! wp_next_scheduled( 'psv_daily_cleanup' ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'psv_daily_cleanup' );
		}
		update_option( 'psv_db_version', PSV_DB_VERSION, false );
	}

	/**
	 * Runs on deactivation (data is kept).
	 */
	public static function deactivate() {
		wp_clear_scheduled_hook( 'psv_daily_cleanup' );
	}

	/**
	 * Re-runs table creation after an update.
	 */
	public static function maybe_upgrade() {
		if ( get_option( 'psv_db_version' ) !== PSV_DB_VERSION ) {
			self::activate();
		}
	}

	/**
	 * Creates or updates tables.
	 */
	public static function create_tables() {
		global $wpdb;
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$c = $wpdb->get_charset_collate();

		$visitors    = psv_table( 'visitors' );
		$categories  = psv_table( 'categories' );
		$departments = psv_table( 'departments' );
		$logs        = psv_table( 'logs' );

		dbDelta(
			"CREATE TABLE {$visitors} (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  visitor_code varchar(24) DEFAULT NULL,
  submission_key char(36) DEFAULT NULL,
  category varchar(40) NOT NULL,
  full_name varchar(120) NOT NULL,
  mobile varchar(15) NOT NULL,
  email varchar(160) DEFAULT NULL,
  gender varchar(20) DEFAULT NULL,
  age smallint(5) unsigned DEFAULT NULL,
  address varchar(400) NOT NULL DEFAULT '',
  city varchar(80) NOT NULL DEFAULT '',
  state varchar(80) NOT NULL DEFAULT '',
  purpose varchar(160) NOT NULL DEFAULT '',
  person_to_meet varchar(120) NOT NULL DEFAULT '',
  department_id bigint(20) unsigned DEFAULT NULL,
  appointment_status varchar(30) NOT NULL DEFAULT 'without_appointment',
  message text,
  company_name varchar(160) DEFAULT NULL,
  relationship varchar(80) DEFAULT NULL,
  position_applied varchar(120) DEFAULT NULL,
  experience_level varchar(20) DEFAULT NULL,
  experience_years decimal(4,1) DEFAULT NULL,
  qualification varchar(120) DEFAULT NULL,
  interview_round varchar(60) DEFAULT NULL,
  interviewer_name varchar(120) DEFAULT NULL,
  business_name varchar(160) DEFAULT NULL,
  business_type varchar(80) DEFAULT NULL,
  loan_requirement decimal(14,2) DEFAULT NULL,
  business_city varchar(80) DEFAULT NULL,
  visit_reason varchar(400) DEFAULT NULL,
  photo_path varchar(255) DEFAULT NULL,
  photo_mime varchar(60) DEFAULT NULL,
  resume_path varchar(255) DEFAULT NULL,
  resume_mime varchar(120) DEFAULT NULL,
  resume_name varchar(160) DEFAULT NULL,
  consent tinyint(1) NOT NULL DEFAULT 0,
  status varchar(20) NOT NULL DEFAULT 'checked_in',
  visit_date date NOT NULL,
  created_at datetime NOT NULL,
  checked_in_at datetime DEFAULT NULL,
  checked_out_at datetime DEFAULT NULL,
  updated_at datetime NOT NULL,
  PRIMARY KEY  (id),
  UNIQUE KEY visitor_code (visitor_code),
  UNIQUE KEY submission_key (submission_key),
  KEY visit_date (visit_date),
  KEY status (status),
  KEY category (category),
  KEY department_id (department_id),
  KEY mobile (mobile),
  KEY full_name (full_name(40))
) {$c};"
		);

		dbDelta(
			"CREATE TABLE {$categories} (
  slug varchar(40) NOT NULL,
  name varchar(120) NOT NULL,
  description varchar(200) NOT NULL DEFAULT '',
  sort_order int(11) NOT NULL DEFAULT 0,
  active tinyint(1) NOT NULL DEFAULT 1,
  tint varchar(7) NOT NULL DEFAULT '',
  accent varchar(7) NOT NULL DEFAULT '',
  PRIMARY KEY  (slug)
) {$c};"
		);

		dbDelta(
			"CREATE TABLE {$departments} (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  name varchar(120) NOT NULL,
  active tinyint(1) NOT NULL DEFAULT 1,
  sort_order int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY  (id),
  UNIQUE KEY name (name)
) {$c};"
		);

		dbDelta(
			"CREATE TABLE {$logs} (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  visitor_id bigint(20) unsigned NOT NULL,
  action varchar(30) NOT NULL,
  user_id bigint(20) unsigned DEFAULT NULL,
  note varchar(255) NOT NULL DEFAULT '',
  created_at datetime NOT NULL,
  PRIMARY KEY  (id),
  KEY visitor_id (visitor_id)
) {$c};"
		);
	}

	/**
	 * Default categories and departments (only inserted if missing).
	 */
	public static function seed() {
		global $wpdb;
		$cats = array(
			array( 'interview', 'Job Applicant / Interview Candidate', 'You have an interview scheduled with us today.' ),
			array( 'ldp-customer', 'LDP Customer', 'Loans, credit lines and business support.' ),
			array( 'interviewer-hr', 'Interviewer / HR Visitor', 'Panelists, recruiters and HR partners.' ),
			array( 'business-partner', 'Business Partner', 'Partners, merchants, vendors and distributors.' ),
			array( 'general', 'General Visitor', 'A planned visit or a meeting with our team.' ),
			array( 'job-seeker', 'Job Seeker', 'Walk in to explore openings and drop your résumé.' ),
			array( 'employee-guest', 'Employee Guest', 'Family or friends visiting someone who works here.' ),
			array( 'other', 'Other', 'Not sure which one fits? Start here.' ),
		);
		$old_desc = array(
			'interview'        => 'Here for a scheduled interview',
			'ldp-customer'     => 'Loan & business-development customers',
			'interviewer-hr'   => 'External panelists and HR partners',
			'business-partner' => 'Partners, vendors and merchants',
			'general'          => 'Any other planned visit',
			'job-seeker'       => 'Dropping in to explore openings',
			'employee-guest'   => 'Family or friends of an employee',
			'other'            => 'Something else',
		);
		$t        = psv_table( 'categories' );
		foreach ( $cats as $i => $c ) {
			// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
			$wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO {$t} (slug, name, description, sort_order, active) VALUES (%s, %s, %s, %d, 1)", $c[0], $c[1], $c[2], $i + 1 ) );
			// Website tile colours, only where none are set yet.
			$col = psv_default_category_colors( $c[0] );
			// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
			$wpdb->query( $wpdb->prepare( "UPDATE {$t} SET tint = %s, accent = %s WHERE slug = %s AND tint = ''", $col[0], $col[1], $c[0] ) );
			// Replace the 1.0 default wording with the website wording (custom wording is left alone).
			if ( isset( $old_desc[ $c[0] ] ) ) {
				// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
				$wpdb->query( $wpdb->prepare( "UPDATE {$t} SET description = %s WHERE slug = %s AND description = %s", $c[2], $c[0], $old_desc[ $c[0] ] ) );
			}
		}

		$d = psv_table( 'departments' );
		// phpcs:ignore WordPress.DB.PreparedSQL.InterpolatedNotPrepared
		if ( 0 === (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$d}" ) ) {
			$names = array( 'Human Resources', 'LDP / Lending', 'Sales & Partnerships', 'Operations', 'Finance & Accounts', 'Technology', 'Customer Support', 'Compliance & Legal', 'Marketing', 'Management' );
			foreach ( $names as $i => $n ) {
				$wpdb->insert(
					$d,
					array(
						'name'       => $n,
						'active'     => 1,
						'sort_order' => $i + 1,
					)
				);
			}
		}
	}

	/**
	 * Administrators get the capability; a "Visitor Reception" role is added for front-desk staff.
	 */
	public static function add_roles() {
		$admin = get_role( 'administrator' );
		if ( $admin && ! $admin->has_cap( PSV_CAP ) ) {
			$admin->add_cap( PSV_CAP );
		}
		if ( ! get_role( 'psv_reception' ) ) {
			add_role(
				'psv_reception',
				__( 'Visitor Reception', 'payandserve-visitors' ),
				array(
					'read'  => true,
					PSV_CAP => true,
				)
			);
		}
	}

	/**
	 * Creates a "Visitor Check-in" page with the kiosk shortcode, once.
	 */
	public static function ensure_kiosk_page() {
		$id = (int) PSV_Settings::get( 'kiosk_page_id' );
		if ( $id && get_post( $id ) && 'trash' !== get_post_status( $id ) ) {
			return $id;
		}
		$id = wp_insert_post(
			array(
				'post_title'     => __( 'Visitor Check-in', 'payandserve-visitors' ),
				'post_name'      => 'visitor-check-in',
				'post_content'   => '[payandserve_visitors]',
				'post_status'    => 'publish',
				'post_type'      => 'page',
				'comment_status' => 'closed',
			)
		);
		if ( $id && ! is_wp_error( $id ) ) {
			PSV_Settings::update( array( 'kiosk_page_id' => $id ) );
			return $id;
		}
		return 0;
	}
}
