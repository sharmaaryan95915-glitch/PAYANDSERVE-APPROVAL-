<?php
/**
 * Server-side validation of visitor details (the same rules as the kiosk).
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Validator.
 */
class PSV_Validator {

	/**
	 * Validates raw input.
	 *
	 * @param array $in    Raw input (unslashed).
	 * @param bool  $admin When true (admin edit), category-specific extras are optional.
	 * @return array{0: array, 1: array} [ clean data, errors keyed by field ].
	 */
	public static function validate( array $in, $admin = false ) {
		$e = array();
		$v = array();

		$str = function ( $key, $max ) use ( $in ) {
			$s = isset( $in[ $key ] ) && is_scalar( $in[ $key ] ) ? trim( preg_replace( '/\s+/u', ' ', wp_strip_all_tags( (string) $in[ $key ] ) ) ) : '';
			return mb_substr( $s, 0, $max );
		};
		$text = function ( $key, $max ) use ( $in ) {
			$s = isset( $in[ $key ] ) && is_scalar( $in[ $key ] ) ? trim( sanitize_textarea_field( (string) $in[ $key ] ) ) : '';
			return mb_substr( $s, 0, $max );
		};
		$opt = function ( $s ) {
			return '' === $s ? null : $s;
		};

		// Category.
		$category = $str( 'category', 40 );
		if ( ! PSV_Visitors::category_exists( $category, ! $admin ) ) {
			$e['category'] = __( 'Choose a visitor category', 'payandserve-visitors' );
		}
		$v['category'] = $category;

		// Name.
		$name = $str( 'full_name', 120 );
		if ( '' === $name ) {
			$e['full_name'] = __( 'Full name is required', 'payandserve-visitors' );
		} elseif ( mb_strlen( $name ) < 2 ) {
			$e['full_name'] = __( 'Enter your full name', 'payandserve-visitors' );
		} elseif ( ! preg_match( "/^[\p{L} .'-]+$/u", $name ) ) {
			$e['full_name'] = __( 'Use letters only', 'payandserve-visitors' );
		}
		$v['full_name'] = $name;

		// Mobile: 10-digit Indian number; +91 / 0 prefixes are removed.
		$mobile = preg_replace( '/\D/', '', $str( 'mobile', 20 ) );
		$mobile = preg_replace( '/^(91|0)(?=\d{10}$)/', '', $mobile );
		if ( ! preg_match( '/^[6-9]\d{9}$/', $mobile ) ) {
			$e['mobile'] = __( 'Enter a valid 10-digit Indian mobile number', 'payandserve-visitors' );
		}
		$v['mobile'] = $mobile;

		// Email (optional).
		$email = strtolower( $str( 'email', 160 ) );
		if ( '' !== $email && ! is_email( $email ) ) {
			$e['email'] = __( 'Enter a valid email address', 'payandserve-visitors' );
		}
		$v['email'] = $opt( $email );

		$gender = $str( 'gender', 20 );
		if ( '' !== $gender && ! in_array( $gender, array( 'male', 'female', 'other', 'prefer_not_to_say' ), true ) ) {
			$e['gender'] = __( 'Choose a valid option', 'payandserve-visitors' );
		}
		$v['gender'] = $opt( $gender );

		$v['age'] = self::number( $str( 'age', 10 ), 10, 120, __( 'Age', 'payandserve-visitors' ), 'age', $e, true );

		foreach ( array(
			'address' => array( 400, __( 'Address is required', 'payandserve-visitors' ) ),
			'city'    => array( 80, __( 'City is required', 'payandserve-visitors' ) ),
			'state'   => array( 80, __( 'State is required', 'payandserve-visitors' ) ),
			'purpose' => array( 160, __( 'Purpose of visit is required', 'payandserve-visitors' ) ),
			'person_to_meet' => array( 120, __( 'Person to meet is required', 'payandserve-visitors' ) ),
		) as $key => $rule ) {
			$s = 'address' === $key ? $text( $key, $rule[0] ) : $str( $key, $rule[0] );
			if ( '' === $s ) {
				$e[ $key ] = $rule[1];
			}
			$v[ $key ] = $s;
		}

		$dept = absint( isset( $in['department_id'] ) ? $in['department_id'] : 0 );
		if ( ! $dept || ! PSV_Visitors::department_exists( $dept, ! $admin ) ) {
			$e['department_id'] = __( 'Choose a department', 'payandserve-visitors' );
		}
		$v['department_id'] = $dept;

		$appt = $str( 'appointment_status', 30 );
		if ( ! in_array( $appt, array( 'with_appointment', 'without_appointment' ), true ) ) {
			$e['appointment_status'] = __( 'Tell us if you have an appointment', 'payandserve-visitors' );
		}
		$v['appointment_status'] = $appt;

		$v['message']          = $opt( $text( 'message', 1000 ) );
		$v['company_name']     = $opt( $str( 'company_name', 160 ) );
		$v['relationship']     = $opt( $str( 'relationship', 80 ) );
		$v['position_applied'] = $opt( $str( 'position_applied', 120 ) );

		$level = $str( 'experience_level', 20 );
		if ( '' !== $level && ! in_array( $level, array( 'fresher', 'experienced' ), true ) ) {
			$e['experience_level'] = __( 'Choose fresher or experienced', 'payandserve-visitors' );
		}
		$v['experience_level'] = $opt( $level );
		$v['experience_years'] = self::number( $str( 'experience_years', 10 ), 0, 50, __( 'Years of experience', 'payandserve-visitors' ), 'experience_years', $e, false );
		$v['qualification']    = $opt( $str( 'qualification', 120 ) );
		$v['interview_round']  = $opt( $str( 'interview_round', 60 ) );
		$v['interviewer_name'] = $opt( $str( 'interviewer_name', 120 ) );
		$v['business_name']    = $opt( $str( 'business_name', 160 ) );
		$v['business_type']    = $opt( $str( 'business_type', 80 ) );
		$v['loan_requirement'] = self::number( $str( 'loan_requirement', 20 ), 0, 100000000, __( 'Loan requirement', 'payandserve-visitors' ), 'loan_requirement', $e, false );
		$v['business_city']    = $opt( $str( 'business_city', 80 ) );
		$v['visit_reason']     = $opt( $text( 'visit_reason', 400 ) );

		if ( ! $admin ) {
			$need = function ( $field, $message ) use ( &$e, $v ) {
				if ( empty( $v[ $field ] ) && ! isset( $e[ $field ] ) ) {
					$e[ $field ] = $message;
				}
			};
			switch ( $category ) {
				case 'interview':
					$need( 'position_applied', __( 'Position applied for is required', 'payandserve-visitors' ) );
					$need( 'experience_level', __( 'Choose fresher or experienced', 'payandserve-visitors' ) );
					$need( 'qualification', __( 'Qualification is required', 'payandserve-visitors' ) );
					$need( 'interview_round', __( 'Interview round is required', 'payandserve-visitors' ) );
					break;
				case 'job-seeker':
					$need( 'position_applied', __( 'Tell us the role you are looking for', 'payandserve-visitors' ) );
					$need( 'experience_level', __( 'Choose fresher or experienced', 'payandserve-visitors' ) );
					$need( 'qualification', __( 'Qualification is required', 'payandserve-visitors' ) );
					break;
				case 'ldp-customer':
					$need( 'business_name', __( 'Business name is required', 'payandserve-visitors' ) );
					$need( 'business_type', __( 'Business type is required', 'payandserve-visitors' ) );
					$need( 'business_city', __( 'Business city is required', 'payandserve-visitors' ) );
					$need( 'visit_reason', __( 'Reason for visit is required', 'payandserve-visitors' ) );
					break;
				case 'interviewer-hr':
				case 'business-partner':
					$need( 'company_name', __( 'Company or organisation is required', 'payandserve-visitors' ) );
					break;
				case 'employee-guest':
					$need( 'relationship', __( 'Relationship is required', 'payandserve-visitors' ) );
					break;
			}
			if ( 'experienced' === $v['experience_level'] && null === $v['experience_years'] && in_array( $category, array( 'interview', 'job-seeker' ), true ) && ! isset( $e['experience_years'] ) ) {
				$e['experience_years'] = __( 'Years of experience is required', 'payandserve-visitors' );
			}
		}

		// Fields that don't belong to the chosen category are cleared, so stale values never get saved.
		$keep = self::category_fields( $category );
		foreach ( array( 'company_name', 'relationship', 'position_applied', 'experience_level', 'experience_years', 'qualification', 'interview_round', 'interviewer_name', 'business_name', 'business_type', 'loan_requirement', 'business_city', 'visit_reason' ) as $f ) {
			if ( ! in_array( $f, $keep, true ) ) {
				$v[ $f ] = null;
				unset( $e[ $f ] );
			}
		}
		if ( 'experienced' !== $v['experience_level'] ) {
			$v['experience_years'] = null;
			unset( $e['experience_years'] );
		}

		return array( $v, $e );
	}

	/**
	 * Extra fields shown for each category.
	 *
	 * @param string $category Slug.
	 */
	public static function category_fields( $category ) {
		switch ( $category ) {
			case 'interview':
				return array( 'position_applied', 'experience_level', 'experience_years', 'qualification', 'interview_round', 'interviewer_name' );
			case 'job-seeker':
				return array( 'position_applied', 'experience_level', 'experience_years', 'qualification' );
			case 'ldp-customer':
				return array( 'business_name', 'business_type', 'loan_requirement', 'business_city', 'visit_reason' );
			case 'interviewer-hr':
			case 'business-partner':
				return array( 'company_name' );
			case 'employee-guest':
				return array( 'relationship' );
		}
		return array();
	}

	/**
	 * Whether a category takes a résumé.
	 *
	 * @param string $category Slug.
	 */
	public static function takes_resume( $category ) {
		return in_array( $category, array( 'interview', 'job-seeker' ), true );
	}

	/**
	 * Optional number in a range.
	 *
	 * @param string $raw     Raw.
	 * @param float  $min     Min.
	 * @param float  $max     Max.
	 * @param string $label   Label.
	 * @param string $key     Field key.
	 * @param array  $e       Errors (by reference).
	 * @param bool   $integer Whole numbers only.
	 */
	private static function number( $raw, $min, $max, $label, $key, array &$e, $integer ) {
		$raw = str_replace( array( ',', ' ', '₹' ), '', (string) $raw );
		if ( '' === $raw ) {
			return null;
		}
		if ( ! is_numeric( $raw ) || (float) $raw < $min || (float) $raw > $max || ( $integer && (float) $raw !== floor( (float) $raw ) ) ) {
			/* translators: 1: field label, 2: minimum, 3: maximum */
			$e[ $key ] = sprintf( __( '%1$s must be between %2$s and %3$s', 'payandserve-visitors' ), $label, number_format_i18n( $min ), number_format_i18n( $max ) );
			return null;
		}
		return $integer ? (int) $raw : round( (float) $raw, 2 );
	}
}
