import { requireAdmin } from "@/lib/auth";
import { todayIST, shiftDate, formatPlainDate } from "@/lib/time";
import { PageHeader } from "@/components/admin/PageHeader";
import { AnalyticsCharts, type AnalyticsData } from "@/components/admin/AnalyticsCharts";
import { RangePicker } from "@/components/admin/RangePicker";

export const metadata = { title: "Analytics" };

const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const today = todayIST();
  let from = isDate(sp.from) ? sp.from! : shiftDate(today, -29);
  let to = isDate(sp.to) ? sp.to! : today;
  if (from > to) [from, to] = [to, from];
  // Cap at roughly two years so the daily series stays readable.
  if (shiftDate(from, 731) < to) from = shiftDate(to, -731);

  const { data, error } = await supabase.rpc("visitor_analytics", { from_date: from, to_date: to });
  const analytics = (data ?? { daily: [], monthly: [], categories: [], departments: [], total: 0 }) as AnalyticsData;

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
