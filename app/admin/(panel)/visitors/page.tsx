import Link from "next/link";
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { buildWhere, LIST_SQL, PAGE_SIZE, readFilters, toTableRows, type ListRow } from "@/lib/visitor-query";
import { query } from "@/lib/db";
import { VisitorTable } from "@/components/admin/VisitorTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { PageHeader } from "@/components/admin/PageHeader";

export const metadata = { title: "Visitor history" };

export default async function VisitorsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const filters = readFilters(await searchParams);
  const page = Math.max(1, Math.min(10_000, Number(filters.page) || 1));
  const offset = (page - 1) * PAGE_SIZE;
  const where = buildWhere(filters);

  let error = false;
  let rows: ReturnType<typeof toTableRows> = [];
  let total = 0;
  let departments: { id: number; name: string }[] = [];
  try {
    const n = where.params.length;
    const [list, count, deps] = await Promise.all([
      query<ListRow>(`${LIST_SQL} ${where.sql} order by v.registered_at desc limit $${n + 1} offset $${n + 2}`, [...where.params, PAGE_SIZE, offset]),
      query<{ n: string }>(`select count(*) as n from visitors v ${where.sql}`, where.params),
      query<{ id: number; name: string }>("select id, name from departments order by name"),
    ]);
    rows = toTableRows(list.rows);
    total = Number(count.rows[0]?.n ?? 0);
    departments = deps.rows;
  } catch (e) {
    console.error("visitor list failed", (e as Error).message);
    error = true;
  }
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const qs = (extra: Record<string, string>) => {
    const sp = new URLSearchParams();
    Object.entries({ ...filters, ...extra }).forEach(([k, v]) => v && sp.set(k, v));
    return sp.toString();
  };

  return (
    <>
      <PageHeader
        title="Visitor history"
        description={`${total.toLocaleString("en-IN")} ${total === 1 ? "visitor" : "visitors"} match your filters`}
        actions={
          <>
            <a href={`/api/admin/export?${qs({ format: "csv", page: "" })}`} className="btn-ghost btn-sm">
              <FileText className="h-4 w-4" aria-hidden /> Export CSV
            </a>
            <a href={`/api/admin/export?${qs({ format: "xlsx", page: "" })}`} className="btn-primary btn-sm">
              <FileSpreadsheet className="h-4 w-4" aria-hidden /> Export Excel
            </a>
          </>
        }
      />
      <section className="panel">
        <FilterBar filters={filters} departments={departments} />
        {error ? (
          <p className="px-6 py-10 text-center text-coral">Visitor records could not be loaded. Refresh the page to try again.</p>
        ) : (
          <VisitorTable rows={rows} empty="No visitors match these filters. Clear a filter or widen the date range." />
        )}
        {pages > 1 && (
          <nav className="flex items-center justify-between border-t border-mist-deep px-5 py-3 text-sm" aria-label="Pagination">
            <span className="text-ink-soft">
              Page {page} of {pages}
            </span>
            <div className="flex gap-2">
              {page > 1 ? (
                <Link href={`?${qs({ page: String(page - 1) })}`} className="btn-ghost btn-sm">
                  <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
                </Link>
              ) : null}
              {page < pages ? (
                <Link href={`?${qs({ page: String(page + 1) })}`} className="btn-ghost btn-sm">
                  Next <ChevronRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : null}
            </div>
          </nav>
        )}
      </section>
    </>
  );
}
