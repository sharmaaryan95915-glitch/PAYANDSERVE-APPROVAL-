import { requireAdmin } from "@/lib/auth";
import { one } from "@/lib/db";
import { todayIST, shiftDate, formatPlainDate } from "@/lib/time";
import { PageHeader } from "@/components/admin/PageHeader";
import { AnalyticsCharts, type AnalyticsData } from "@/components/admin/AnalyticsCharts";
import { RangePicker } from "@/components/admin/RangePicker";

export const metadata = { title: "Analytics" };

const ANALYTICS_SQL = `
with v as (select * from visitors where visit_date between $1::date and $2::date)
select json_build_object(
  'daily', coalesce((
    select json_agg(json_build_object('date', to_char(d, 'YYYY-MM-DD'), 'count', coalesce(c.n, 0)) order by d)
    from generate_series($1::date, $2::date, interval '1 day') d
    left join (select visit_date, count(*) n from v group by visit_date) c on c.visit_date = d::date
  ), '[]'::json),
  'monthly', coalesce((
    select json_agg(json_build_object('month', to_char(m, 'YYYY-MM'), 'count', n) order by m)
    from (select date_trunc('month', visit_date) m, count(*) n from v group by 1) x
  ), '[]'::json),
  'categories', coalesce((
    select json_agg(json_build_object('slug', c.slug, 'name', c.name, 'count', coalesce(x.n, 0)) order by c.sort_order)
    from visitor_categories c left join (select category_slug, count(*) n from v group by 1) x on x.category_slug = c.slug
  ), '[]'::json),
  'departments', coalesce((
    select json_agg(json_build_object('name', coalesce(d.name, 'Unassigned'), 'count', x.n) order by x.n desc)
    from (select department_id, count(*) n from v group by 1) x left join departments d on d.id = x.department_id
  ), '[]'::json),
  'total', (select count(*) from v)
) as result`;

const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const today = todayIST();
  let from = isDate(sp.from) ? sp.from! : shiftDate(today, -29);
  let to = isDate(sp.to) ? sp.to! : today;
  if (from > to) [from, to] = [to, from];
  // Cap at roughly two years so the daily series stays readable.
  if (shiftDate(from, 731) < to) from = shiftDate(to, -731);

  let error = false;
  let analytics: AnalyticsData = { daily: [], monthly: [], categories: [], departments: [], total: 0 };
  try {
    const r = await one<{ result: AnalyticsData }>(ANALYTICS_SQL, [from, to]);
    if (r) analytics = { ...r.result, total: Number(r.result.total) };
  } catch (e) {
    console.error("analytics failed", (e as Error).message);
    error = true;
  }

  return (
    <>
      <PageHeader
        title="Analytics"
        description={`${formatPlainDate(from)} to ${formatPlainDate(to)} · ${analytics.total.toLocaleString("en-IN")} visitors`}
      />
      <RangePicker from={from} to={to} today={today} />
      {error ? (
        <p className="panel mt-6 p-10 text-center text-coral">Analytics could not be loaded. Refresh to try again.</p>
      ) : (
        <AnalyticsCharts data={analytics} />
      )}
    </>
  );
}
