import "server-only";
import { isCategorySlug } from "./categories";
import type { CategorySlug } from "./categories";

export const PAGE_SIZE = 25;

export interface VisitorFilters {
  q?: string;
  category?: string;
  department?: string;
  status?: string;
  from?: string;
  to?: string;
  page?: string;
}

const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function readFilters(sp: Record<string, string | string[] | undefined>): VisitorFilters {
  const pick = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  return { q: pick("q"), category: pick("category"), department: pick("department"), status: pick("status"), from: pick("from"), to: pick("to"), page: pick("page") };
}

/** Builds a parameterised WHERE clause for the visitors table (alias v). Values are always bound, never interpolated. */
export function buildWhere(f: VisitorFilters, startIndex = 1) {
  const parts: string[] = [];
  const params: unknown[] = [];
  const p = (value: unknown) => {
    params.push(value);
    return `$${startIndex + params.length - 1}`;
  };
  if (f.q) {
    const term = f.q.trim().slice(0, 80);
    if (term) {
      const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      const ors = [`v.full_name ilike ${p(like)}`, `v.visitor_code ilike ${p(like)}`];
      const digits = term.replace(/\D/g, "");
      if (digits.length >= 3) ors.push(`v.mobile like ${p(`%${digits}%`)}`);
      parts.push(`(${ors.join(" or ")})`);
    }
  }
  if (f.category && isCategorySlug(f.category)) parts.push(`v.category_slug = ${p(f.category)}`);
  if (f.department && /^\d+$/.test(f.department)) parts.push(`v.department_id = ${p(Number(f.department))}`);
  if (f.status === "checked_in" || f.status === "checked_out") parts.push(`v.status = ${p(f.status)}`);
  if (isDate(f.from)) parts.push(`v.visit_date >= ${p(f.from)}`);
  if (isDate(f.to)) parts.push(`v.visit_date <= ${p(f.to)}`);
  return { sql: parts.length ? `where ${parts.join(" and ")}` : "", params };
}

/** Columns for list views, with the department name joined in. */
export const LIST_SQL = `
  select v.id, v.visitor_code, v.full_name, v.mobile, v.category_slug, v.purpose, v.person_to_meet,
         v.status, to_char(v.visit_date, 'YYYY-MM-DD') as visit_date, v.registered_at, v.checked_out_at,
         v.has_photo, d.name as department
    from visitors v left join departments d on d.id = v.department_id`;

export interface ListRow {
  id: string;
  visitor_code: string;
  full_name: string;
  mobile: string;
  category_slug: CategorySlug;
  purpose: string;
  person_to_meet: string;
  status: "checked_in" | "checked_out";
  visit_date: string;
  registered_at: Date;
  checked_out_at: Date | null;
  has_photo: boolean;
  department: string | null;
}

/** Shapes rows for the client table (dates as ISO strings, photo via the admin-only file route). */
export function toTableRows(rows: ListRow[]) {
  return rows.map((r) => ({
    id: r.id,
    visitor_code: r.visitor_code,
    full_name: r.full_name,
    mobile: r.mobile,
    category_slug: r.category_slug,
    purpose: r.purpose,
    person_to_meet: r.person_to_meet,
    status: r.status,
    visit_date: r.visit_date,
    registered_at: new Date(r.registered_at).toISOString(),
    checked_out_at: r.checked_out_at ? new Date(r.checked_out_at).toISOString() : null,
    department: r.department,
    photoUrl: r.has_photo ? `/api/admin/files/${r.id}/photo` : undefined,
  }));
}

/** Full visitor record with department name; dates normalised to strings. */
export const DETAIL_SQL = `
  select v.*, to_char(v.visit_date, 'YYYY-MM-DD') as visit_date, d.name as department_name
    from visitors v left join departments d on d.id = v.department_id`;
