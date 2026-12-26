<?php
/**
 * CSV and Excel (.xlsx) export.
 *
 * @package PayAndServeVisitors
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Exporter.
 */
class PSV_Export {

	/**
	 * Column headers.
	 */
	public static function headers() {
		return array(
			__( 'Visitor ID', 'payandserve-visitors' ),
			__( 'Full name', 'payandserve-visitors' ),
			__( 'Mobile', 'payandserve-visitors' ),
			__( 'Email', 'payandserve-visitors' ),
			__( 'Gender', 'payandserve-visitors' ),
			__( 'Age', 'payandserve-visitors' ),
			__( 'Address', 'payandserve-visitors' ),
			__( 'City', 'payandserve-visitors' ),
			__( 'State', 'payandserve-visitors' ),
			__( 'Category', 'payandserve-visitors' ),
			__( 'Purpose', 'payandserve-visitors' ),
			__( 'Person to meet', 'payandserve-visitors' ),
			__( 'Department', 'payandserve-visitors' ),
			__( 'Appointment', 'payandserve-visitors' ),
			__( 'Message', 'payandserve-visitors' ),
			__( 'Company / organisation', 'payandserve-visitors' ),
			__( 'Relationship', 'payandserve-visitors' ),
			__( 'Position applied', 'payandserve-visitors' ),
			__( 'Experience', 'payandserve-visitors' ),
			__( 'Qualification', 'payandserve-visitors' ),
			__( 'Interview round', 'payandserve-visitors' ),
			__( 'Interviewer', 'payandserve-visitors' ),
			__( 'Résumé on file', 'payandserve-visitors' ),
			__( 'Business name', 'payandserve-visitors' ),
			__( 'Business type', 'payandserve-visitors' ),
			__( 'Loan requirement (INR)', 'payandserve-visitors' ),
			__( 'Business city', 'payandserve-visitors' ),
			__( 'Reason for visit', 'payandserve-visitors' ),
			__( 'Photo on file', 'payandserve-visitors' ),
			__( 'Arrival date', 'payandserve-visitors' ),
			__( 'Arrival time', 'payandserve-visitors' ),
			__( 'Status', 'payandserve-visitors' ),
			__( 'Checked out at', 'payandserve-visitors' ),
		);
	}

	/**
	 * One visitor as an export row.
	 *
	 * @param array $v Visitor.
	 */
	public static function row( array $v ) {
		$yes = __( 'Yes', 'payandserve-visitors' );
		$no  = __( 'No', 'payandserve-visitors' );
		$exp = '';
		if ( $v['experience_level'] ) {
			$exp = psv_display_value( 'experience_level', $v['experience_level'] );
			if ( null !== $v['experience_years'] && '' !== $v['experience_years'] ) {
				/* translators: %s: years */
				$exp .= ' (' . sprintf( __( '%s yrs', 'payandserve-visitors' ), psv_display_value( 'experience_years', $v['experience_years'] ) ) . ')';
			}
		}
		$statuses = psv_statuses();
		return array(
			$v['visitor_code'],
			$v['full_name'],
			$v['mobile'],
			(string) $v['email'],
			psv_display_value( 'gender', $v['gender'] ),
			null === $v['age'] ? '' : (int) $v['age'],
			$v['address'],
			$v['city'],
			$v['state'],
			PSV_Visitors::category_name( $v['category'] ),
			$v['purpose'],
			$v['person_to_meet'],
			PSV_Visitors::department_name( (int) $v['department_id'] ),
			psv_display_value( 'appointment_status', $v['appointment_status'] ),
			(string) $v['message'],
			(string) $v['company_name'],
			(string) $v['relationship'],
			(string) $v['position_applied'],
			$exp,
			(string) $v['qualification'],
			(string) $v['interview_round'],
			(string) $v['interviewer_name'],
			$v['resume_path'] ? $yes : $no,
			(string) $v['business_name'],
			(string) $v['business_type'],
			null === $v['loan_requirement'] ? '' : (float) $v['loan_requirement'],
			(string) $v['business_city'],
			(string) $v['visit_reason'],
			$v['photo_path'] ? $yes : $no,
			psv_format_date( $v['visit_date'] ),
			psv_format_dt( $v['created_at'], 'h:i A' ),
			isset( $statuses[ $v['status'] ] ) ? $statuses[ $v['status'] ] : $v['status'],
			psv_format_dt( $v['checked_out_at'] ),
		);
	}

	/**
	 * Stops spreadsheet apps from running text as a formula.
	 *
	 * @param mixed $value Cell.
	 */
	public static function safe( $value ) {
		if ( is_string( $value ) && '' !== $value && in_array( $value[0], array( '=', '+', '-', '@', "\t", "\r" ), true ) ) {
			return "'" . $value;
		}
		return $value;
	}

	/**
	 * Streams a CSV file and exits.
	 *
	 * @param array  $rows     Visitors.
	 * @param string $filename Base filename.
	 */
	public static function csv( array $rows, $filename ) {
		nocache_headers();
		header( 'Content-Type: text/csv; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename="' . sanitize_file_name( $filename ) . '.csv"' );
		header( 'X-Content-Type-Options: nosniff' );
		$out = fopen( 'php://output', 'w' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fopen
		fwrite( $out, "\xEF\xBB\xBF" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fwrite -- BOM so Excel reads UTF-8.
		fputcsv( $out, self::headers() );
		foreach ( $rows as $v ) {
			fputcsv( $out, array_map( array( __CLASS__, 'safe' ), self::row( $v ) ) );
		}
		fclose( $out ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fclose
		exit;
	}

	/**
	 * Streams an Excel workbook and exits. Falls back to CSV if the server lacks ZipArchive.
	 *
	 * @param array  $rows     Visitors.
	 * @param string $filename Base filename.
	 */
	public static function xlsx( array $rows, $filename ) {
		if ( ! class_exists( 'ZipArchive' ) ) {
			self::csv( $rows, $filename );
		}
		$tmp = wp_tempnam( 'psv-export' );
		$zip = new ZipArchive();
		if ( true !== $zip->open( $tmp, ZipArchive::OVERWRITE ) ) {
			self::csv( $rows, $filename );
		}
		$headers = self::headers();
		$cols    = count( $headers );
		$sheet   = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
			. '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
			. '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
			. '<cols>';
		$widths  = array( 18, 24, 14, 26, 10, 6, 34, 14, 16, 26, 26, 20, 22, 20, 30, 24, 16, 22, 18, 18, 14, 18, 10, 22, 18, 16, 16, 30, 10, 13, 11, 12, 20 );
		for ( $i = 0; $i < $cols; $i++ ) {
			$sheet .= '<col min="' . ( $i + 1 ) . '" max="' . ( $i + 1 ) . '" width="' . ( isset( $widths[ $i ] ) ? $widths[ $i ] : 16 ) . '" customWidth="1"/>';
		}
		$sheet .= '</cols><sheetData>';
		$sheet .= self::xlsx_row( 1, $headers, 1 );
		$r      = 2;
		foreach ( $rows as $v ) {
			$sheet .= self::xlsx_row( $r++, self::row( $v ), 0 );
		}
		$last   = self::col_letter( $cols - 1 ) . max( 1, $r - 1 );
		$sheet .= '</sheetData><autoFilter ref="A1:' . $last . '"/></worksheet>';

		$zip->addFromString( '[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' );
		$zip->addFromString( '_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' );
		$zip->addFromString( 'xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Visitors" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Visitors!$A$1:$' . preg_replace( '/\d+$/', '', $last ) . '$' . max( 1, $r - 1 ) . '</definedName></definedNames></workbook>' );
		$zip->addFromString( 'xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' );
		$zip->addFromString( 'xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0A1A3F"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' );
		$zip->addFromString( 'xl/worksheets/sheet1.xml', $sheet );
		$zip->close();

		nocache_headers();
		header( 'Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' );
		header( 'Content-Disposition: attachment; filename="' . sanitize_file_name( $filename ) . '.xlsx"' );
		header( 'Content-Length: ' . filesize( $tmp ) );
		header( 'X-Content-Type-Options: nosniff' );
		readfile( $tmp ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_readfile
		wp_delete_file( $tmp );
		exit;
	}

	/**
	 * One sheet row.
	 *
	 * @param int   $r     Row number.
	 * @param array $cells Values.
	 * @param int   $style Style index.
	 */
	private static function xlsx_row( $r, array $cells, $style ) {
		$x = '<row r="' . $r . '">';
		foreach ( array_values( $cells ) as $i => $value ) {
			$ref = self::col_letter( $i ) . $r;
			if ( is_int( $value ) || is_float( $value ) ) {
				$x .= '<c r="' . $ref . '"' . ( $style ? ' s="' . $style . '"' : '' ) . '><v>' . $value . '</v></c>';
			} else {
				$value = (string) self::safe( (string) $value );
				// Drop characters XML 1.0 cannot carry.
				$value = preg_replace( '/[^\x{9}\x{A}\x{D}\x{20}-\x{D7FF}\x{E000}-\x{FFFD}]/u', '', $value );
				$x    .= '<c r="' . $ref . '" t="inlineStr"' . ( $style ? ' s="' . $style . '"' : '' ) . '><is><t xml:space="preserve">' . htmlspecialchars( $value, ENT_XML1 | ENT_QUOTES, 'UTF-8' ) . '</t></is></c>';
			}
		}
		return $x . '</row>';
	}

	/**
	 * 0 => A, 26 => AA.
	 *
	 * @param int $i Index.
	 */
	private static function col_letter( $i ) {
		$s = '';
		for ( $i++; $i > 0; $i = (int) ( ( $i - 1 ) / 26 ) ) {
			$s = chr( 65 + ( $i - 1 ) % 26 ) . $s;
		}
		return $s;
	}
}
