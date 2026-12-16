import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isCategorySlug } from "./categories";
import { STORAGE_BUCKET } from "./supabase/service";
import type { Visitor } from "./types";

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
  return {
    q: pick("q"),
    category: pick("category"),
    department: pick("department"),
    status: pick("status"),
    from: pick("from"),
    to: pick("to"),
    page: pick("page"),
  };
}

/** Applies search + filters to a visitors query. Every value is validated or escaped. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyFilters<Q extends { or: any; eq: any; gte: any; lte: any }>(query: Q, f: VisitorFilters): Q {
  let q = query;
  if (f.q) {
    const term = f.q.replace(/[,()%*\\]/g, " ").trim().slice(0, 80);
    if (term) {
      const digits = term.replace(/\D/g, "");
      const parts = [`full_name.ilike.%${term}%`, `visitor_code.ilike.%${term}%`];
      if (digits.length >= 3) parts.push(`mobile.ilike.%${digits}%`);
      q = q.or(parts.join(","));
    }
  }
  if (f.category && isCategorySlug(f.category)) q = q.eq("category_slug", f.category);
  if (f.department && /^\d+$/.test(f.department)) q = q.eq("department_id", Number(f.department));
  if (f.status === "checked_in" || f.status === "checked_out") q = q.eq("status", f.status);
  if (isDate(f.from)) q = q.gte("visit_date", f.from);
  if (isDate(f.to)) q = q.lte("visit_date", f.to);
  return q;
}

/** Short-lived signed URLs for private photos (admins only via storage RLS). */
export async function signPhotos(supabase: SupabaseClient, rows: Pick<Visitor, "id" | "photo_path">[], expiresIn = 60 * 30) {
  const paths = rows.map((r) => r.photo_path).filter((p): p is string => !!p);
  const map: Record<string, string> = {};
  if (!paths.length) return map;
  const { data } = await supabase.storage.from(STORAGE_BUCKET).createSignedUrls(paths, expiresIn);
  const byPath = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  for (const r of rows) if (r.photo_path && byPath.get(r.photo_path)) map[r.id] = byPath.get(r.photo_path)!;
  return map;
}

export const LIST_COLUMNS =
  "id, visitor_code, full_name, mobile, category_slug, purpose, person_to_meet, department_id, status, visit_date, registered_at, checked_in_at, checked_out_at, photo_path, departments(name)";

type ListRow = Pick<
  Visitor,
  "id" | "visitor_code" | "full_name" | "mobile" | "category_slug" | "purpose" | "person_to_meet" | "status" | "visit_date" | "registered_at" | "checked_out_at" | "photo_path"
> & { departments: { name: string } | { name: string }[] | null };

/** Shapes list rows for the client table and attaches signed photo URLs. */
export async function toTableRows(supabase: SupabaseClient, data: unknown[] | null) {
  const rows = (data ?? []) as ListRow[];
  const photos = await signPhotos(supabase, rows);
  return rows.map((r) => {
    const dept = Array.isArray(r.departments) ? r.departments[0] : r.departments;
    return {
      id: r.id,
      visitor_code: r.visitor_code,
      full_name: r.full_name,
      mobile: r.mobile,
      category_slug: r.category_slug,
      purpose: r.purpose,
      person_to_meet: r.person_to_meet,
      status: r.status,
      visit_date: r.visit_date,
      registered_at: r.registered_at,
      checked_out_at: r.checked_out_at,
      department: dept?.name ?? null,
      photoUrl: photos[r.id],
    };
  });
}
