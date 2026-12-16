import Link from "next/link";
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { applyFilters, LIST_COLUMNS, PAGE_SIZE, readFilters, toTableRows } from "@/lib/visitor-query";
import { VisitorTable } from "@/components/admin/VisitorTable";
import { FilterBar } from "@/components/admin/FilterBar";
import { PageHeader } from "@/components/admin/PageHeader";

export const metadata = { title: "Visitor history" };

export default async function VisitorsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await requireAdmin();
  const filters = readFilters(await searchParams);
  const page = Math.max(1, Number(filters.page) || 1);
  const from = (page - 1) * PAGE_SIZE;

  const query = applyFilters(supabase.from("visitors").select(LIST_COLUMNS, { count: "exact" }), filters)
    .order("registered_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  const [{ data, count, error }, { data: departments }] = await Promise.all([
    query,
    supabase.from("departments").select("id, name").order("name"),
  ]);
  const rows = await toTableRows(supabase, data);
  const total = count ?? 0;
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
        <FilterBar filters={filters} departments={departments ?? []} />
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
