<?php
/**
 * The kiosk: [payandserve_visitors] shortcode.
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Kiosk shortcode.
 */
class PSV_Shortcode {

	/**
	 * Hooks.
	 */
	public static function init() {
		add_shortcode( 'payandserve_visitors', array( __CLASS__, 'render' ) );
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'register_assets' ) );
		// Keep caching plugins from storing the kiosk page.
		add_action(
			'template_redirect',
			function () {
				if ( is_singular() && has_shortcode( (string) get_post_field( 'post_content', get_queried_object_id() ), 'payandserve_visitors' ) ) {
					if ( ! defined( 'DONOTCACHEPAGE' ) ) {
						define( 'DONOTCACHEPAGE', true );
					}
					nocache_headers();
				}
			}
		);
	}

	/**
	 * Registers (not enqueues) front-end assets.
	 */
	public static function register_assets() {
		wp_register_style( 'psv-fonts', 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Sora:wght@500;600;700&display=swap', array(), null ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion
		wp_register_style( 'psv-kiosk', PSV_URL . 'assets/css/kiosk.css', array(), PSV_VERSION );
		wp_register_script( 'psv-qrcode', PSV_URL . 'assets/vendor/qrcode.js', array(), '1.4.4', true );
		wp_register_script( 'psv-kiosk', PSV_URL . 'assets/js/kiosk.js', array( 'psv-qrcode' ), PSV_VERSION, true );
	}

	/**
	 * Inline CSS variables from the branding settings.
	 */
	public static function brand_css() {
		$s = PSV_Settings::all();
		return '.psv-kiosk{--psv-primary:' . esc_attr( $s['color_primary'] ) . ';--psv-accent:' . esc_attr( $s['color_accent'] ) . ';--psv-ink:' . esc_attr( $s['color_dark'] ) . ';--psv-bg:' . esc_attr( $s['color_background'] ) . ';}';
	}

	/**
	 * Category to open straight away: from the shortcode or ?category= (e.g. links from the theme's home page).
	 *
	 * @param string $att Shortcode attribute.
	 */
	private static function start_category( $att ) {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only choice of the first screen.
		$slug = $att ? sanitize_key( $att ) : ( isset( $_GET['category'] ) ? sanitize_key( wp_unslash( $_GET['category'] ) ) : '' );
		return $slug && PSV_Visitors::category_exists( $slug, true ) ? $slug : '';
	}

	/**
	 * Shortcode output.
	 *
	 * @param array $atts Attributes: fullscreen="yes|no".
	 */
	public static function render( $atts = array() ) {
		$atts = shortcode_atts(
			array(
				'fullscreen' => '',
				'category'   => '',
			),
			$atts,
			'payandserve_visitors'
		);
		$s    = PSV_Settings::all();
		if ( ! wp_style_is( 'psv-kiosk', 'registered' ) ) {
			self::register_assets();
		}
		if ( $s['use_google_fonts'] ) {
			wp_enqueue_style( 'psv-fonts' );
		}
		wp_enqueue_style( 'psv-kiosk' );
		wp_add_inline_style( 'psv-kiosk', self::brand_css() );
		wp_enqueue_script( 'psv-kiosk' );

		$cats = array();
		foreach ( PSV_Visitors::categories( true ) as $c ) {
			$col    = psv_category_colors( $c );
			$cats[] = array(
				'tint'        => $col[0],
				'accent'      => $col[1],
				'slug'        => $c['slug'],
				'name'        => $c['name'],
				'description' => $c['description'],
				'icon'        => psv_icon( psv_category_icon_name( $c['slug'] ) ),
				'resume'      => PSV_Validator::takes_resume( $c['slug'] ),
				'fields'      => PSV_Validator::category_fields( $c['slug'] ),
			);
		}
		$depts = array();
		foreach ( PSV_Visitors::departments( true ) as $d ) {
			$depts[] = array(
				'id'   => (int) $d['id'],
				'name' => $d['name'],
			);
		}
		$icons = array();
		foreach ( array( 'camera', 'refresh-cw', 'upload', 'check', 'printer', 'download', 'arrow-left', 'arrow-right', 'clock', 'file-text', 'image', 'circle-check', 'triangle-alert', 'pencil', 'sparkles', 'x', 'user-round', 'house' ) as $n ) {
			$icons[ $n ] = psv_icon( $n );
		}
		$config = array(
			'restUrl'     => esc_url_raw( rest_url( 'psv/v1/register' ) ),
			'startCategory' => self::start_category( $atts['category'] ),
			'categories'  => $cats,
			'departments' => $depts,
			'states'      => psv_states(),
			'icons'       => $icons,
			'settings'    => array(
				'companyName'     => $s['company_name'],
				'logoUrl'         => psv_logo_url(),
				'photoRequired'   => (bool) $s['photo_required'],
				'allowUpload'     => (bool) $s['allow_photo_upload'],
				'showEmail'       => (bool) $s['show_email'],
				'showGender'      => (bool) $s['show_gender'],
				'showAge'         => (bool) $s['show_age'],
				'resumeMaxMb'     => (int) $s['resume_max_mb'],
				'autoReset'       => (int) $s['auto_reset_seconds'],
				'requireConsent'  => (bool) $s['require_consent'],
				'consentText'     => $s['consent_text'],
				'thankYouTitle'   => $s['thank_you_title'],
				'thankYouMessage' => $s['thank_you_message'],
				'passFooter'      => $s['pass_footer'],
				'timezone'        => $s['timezone'],
				'showClock'       => (bool) $s['show_clock'],
				'colorPrimary'    => $s['color_primary'],
				'colorAccent'     => $s['color_accent'],
				'colorDark'       => $s['color_dark'],
			),
		);

		$fullscreen = '' === $atts['fullscreen'] ? (bool) $s['kiosk_fullscreen'] : 'yes' === strtolower( $atts['fullscreen'] );
		ob_start();
		?>
		<div class="psv-kiosk<?php echo $fullscreen ? ' psv-fullscreen' : ''; ?>" data-psv-kiosk>
			<?php if ( $s['show_watermark'] ) : ?>
				<img class="psv-watermark" src="<?php echo esc_url( psv_logo_url() ); ?>" alt="" aria-hidden="true" />
			<?php endif; ?>
			<header class="psv-top">
				<a class="psv-brand" href="<?php echo esc_url( home_url( '/' ) ); ?>" aria-label="<?php echo esc_attr( $s['company_name'] ); ?>">
					<img src="<?php echo esc_url( psv_logo_url() ); ?>" alt="" width="44" height="44" />
					<span>
						<span class="psv-brand-name"><?php echo psv_brand_name_html( $s['company_name'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in helper. ?></span>
						<span class="psv-brand-sub"><?php esc_html_e( 'Visitor check-in', 'payandserve-visitors' ); ?></span>
					</span>
				</a>
				<?php if ( $s['show_clock'] ) : ?>
					<div class="psv-clock" data-psv-clock aria-live="off">
						<div class="psv-clock-time"><span data-psv-hm>--:--</span><small data-psv-ampm></small></div>
						<div class="psv-clock-date"><span data-psv-date></span> · <span data-psv-tz></span></div>
					</div>
				<?php endif; ?>
			</header>
			<main class="psv-main" data-psv-main>
				<section class="psv-hero">
					<h1><?php echo esc_html( $s['kiosk_title'] ); ?><?php if ( '' !== trim( $s['kiosk_title_2'] ) ) : ?><span><?php echo esc_html( $s['kiosk_title_2'] ); ?></span><?php endif; ?></h1>
					<?php if ( '' !== trim( $s['kiosk_subtitle'] ) ) : ?><p><?php echo esc_html( $s['kiosk_subtitle'] ); ?></p><?php endif; ?>
				</section>
				<noscript><p class="psv-alert"><?php esc_html_e( 'Please turn on JavaScript to check in.', 'payandserve-visitors' ); ?></p></noscript>
			</main>
			<?php if ( $s['show_footer'] || $s['show_admin_link'] ) : ?>
				<footer class="psv-foot" data-psv-foot>
					<p><?php if ( $s['show_footer'] ) : ?><?php echo psv_icon( 'shield-check' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php echo esc_html( $s['footer_note'] ); ?><?php endif; ?></p>
					<?php if ( $s['show_admin_link'] ) : ?>
						<a href="<?php echo esc_url( wp_login_url( admin_url( 'admin.php?page=psv-dashboard' ) ) ); ?>"><?php esc_html_e( 'Staff sign-in', 'payandserve-visitors' ); ?></a>
					<?php endif; ?>
				</footer>
			<?php endif; ?>
			<script type="application/json" data-psv-config><?php echo wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ); ?></script>
		</div>
		<?php
		return ob_get_clean();
	}
}
