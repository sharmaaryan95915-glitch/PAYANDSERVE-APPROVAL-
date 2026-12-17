import { NextResponse, type NextRequest } from "next/server";
import { getAdmin } from "@/lib/auth";
import { buildWhere, DETAIL_SQL, readFilters } from "@/lib/visitor-query";
import { query } from "@/lib/db";
import { CATEGORY_MAP } from "@/lib/categories";
import { formatDateTime, formatPlainDate, formatTimeSeconds, todayIST } from "@/lib/time";
import type { Visitor } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ROWS = 10000;

type Col = [string, (v: Visitor) => string | number | null | undefined];

const COLUMNS: Col[] = [
  ["Visitor ID", (v) => v.visitor_code],
  ["Full name", (v) => v.full_name],
  ["Mobile", (v) => v.mobile],
  ["Email", (v) => v.email],
  ["Gender", (v) => v.gender?.replace(/_/g, " ")],
  ["Age", (v) => v.age],
  ["Address", (v) => v.address],
  ["City", (v) => v.city],
  ["State", (v) => v.state],
  ["Category", (v) => CATEGORY_MAP[v.category_slug]?.name ?? v.category_slug],
  ["Purpose", (v) => v.purpose],
  ["Person to meet", (v) => v.person_to_meet],
  ["Department", (v) => v.department_name],
  ["Appointment", (v) => (v.appointment_status === "with_appointment" ? "With appointment" : "Without appointment")],
  ["Message", (v) => v.message],
  ["Company / organisation", (v) => v.company_name],
  ["Relationship", (v) => v.relationship],
  ["Position applied", (v) => v.position_applied],
  ["Experience", (v) => (v.experience_level === "experienced" ? `Experienced (${v.experience_years != null ? Number(v.experience_years) : "?"} yrs)` : v.experience_level ? "Fresher" : null)],
  ["Qualification", (v) => v.qualification],
  ["Interview round", (v) => v.interview_round],
  ["Interviewer", (v) => v.interviewer_name],
  ["Résumé on file", (v) => (v.has_resume ? "Yes" : "No")],
  ["Business name", (v) => v.business_name],
  ["Business type", (v) => v.business_type],
  ["Loan requirement (INR)", (v) => (v.loan_requirement == null ? null : Number(v.loan_requirement))],
  ["Business city", (v) => v.business_city],
  ["Reason for visit", (v) => v.visit_reason],
  ["Photo on file", (v) => (v.has_photo ? "Yes" : "No")],
  ["Arrival date", (v) => formatPlainDate(v.visit_date)],
  ["Arrival time (IST)", (v) => formatTimeSeconds(v.registered_at)],
  ["Status", (v) => (v.status === "checked_in" ? "Inside" : "Checked out")],
  ["Checked out at (IST)", (v) => (v.checked_out_at ? `${formatDateTime(v.checked_out_at)}` : null)],
  ["Registered at (UTC ISO)", (v) => new Date(v.registered_at).toISOString()],
];

/** Neutralises spreadsheet formula injection and escapes CSV. */
function csvCell(value: unknown) {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function safeText(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return value;
  const s = String(value);
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}

export async function GET(req: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Not authorised" }, { status: 403 });

  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") === "xlsx" ? "xlsx" : "csv";
  const id = sp.get("id");

  let rows: Visitor[];
  try {
    if (id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
      rows = (await query<Visitor>(`${DETAIL_SQL} where v.id = $1`, [id])).rows;
    } else {
      const where = buildWhere(readFilters(Object.fromEntries(sp.entries())));
      rows = (await query<Visitor>(`${DETAIL_SQL} ${where.sql} order by v.registered_at desc limit ${MAX_ROWS}`, where.params)).rows;
    }
  } catch {
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }

  const name = id && rows[0] ? `visitor-${rows[0].visitor_code}` : `payandserve-visitors-${todayIST()}`;

  if (format === "csv") {
    const lines = [COLUMNS.map(([h]) => csvCell(h)).join(",")];
    for (const r of rows) lines.push(COLUMNS.map(([, get]) => csvCell(get(r))).join(","));
    // BOM so Excel opens UTF-8 (₹, names in Indian scripts) correctly.
    return new NextResponse(`﻿${lines.join("\r\n")}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Pay&Serve Visitor Management";
  wb.created = new Date();
  const ws = wb.addWorksheet("Visitors", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = COLUMNS.map(([header]) => ({ header, width: Math.min(40, Math.max(12, header.length + 4)) }));
  for (const r of rows) ws.addRow(COLUMNS.map(([, get]) => safeText(get(r))));
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2E6BF6" } };
  head.height = 22;
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNS.length } };
  const buffer = await wb.xlsx.writeBuffer();

  return new NextResponse(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
