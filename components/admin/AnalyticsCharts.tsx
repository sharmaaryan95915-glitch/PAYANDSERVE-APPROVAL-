"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CATEGORY_MAP, type CategorySlug } from "@/lib/categories";

export interface AnalyticsData {
  daily: { date: string; count: number }[];
  monthly: { month: string; count: number }[];
  categories: { slug: CategorySlug; name: string; count: number }[];
  departments: { name: string; count: number }[];
  total: number;
}

// Chart roles. Single-series charts use the brand blue; the two-way comparison
// uses blue + orange (validated: CVD ΔE 31.5, orange carries direct labels for contrast relief).
const C = {
  series1: "#2E6BF6",
  series2: "#F47230",
  grid: "#E4EAF4",
  axis: "#6B7894",
  text: "#0A1A3F",
};

const dayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });
const monthFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "short", year: "numeric" });
const fmtDay = (d: string) => dayFmt.format(new Date(`${d}T00:00:00Z`));
const fmtMonth = (m: string) => monthFmt.format(new Date(`${m}-01T00:00:00Z`));

function ChartTip({ active, payload, label, labelFormat }: { active?: boolean; payload?: { value: number }[]; label?: string; labelFormat?: (l: string) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-mist-deep bg-white px-3 py-2 text-sm shadow-lift">
      <p className="text-xs text-ink-mute">{labelFormat && label ? labelFormat(label) : label}</p>
      <p className="font-semibold text-ink">
        {payload[0].value.toLocaleString("en-IN")} {payload[0].value === 1 ? "visitor" : "visitors"}
      </p>
    </div>
  );
}

function Card({ title, sub, children, table }: { title: string; sub?: string; children: React.ReactNode; table: [string, number][] }) {
  return (
    <section className="panel flex flex-col p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {sub && <p className="text-sm text-ink-soft">{sub}</p>}
      <div className="mt-4 flex-1">{children}</div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer select-none font-medium text-ink-soft hover:text-royal">Show as table</summary>
        <table className="mt-2 w-full">
          <tbody>
            {table.map(([k, v]) => (
              <tr key={k} className="border-b border-mist-deep/70">
                <td className="py-1.5 pr-4">{k}</td>
                <td className="py-1.5 text-right tabular-nums">{v.toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

const axisProps = { stroke: C.axis, tick: { fill: C.axis, fontSize: 12 }, tickLine: false, axisLine: false } as const;

export function AnalyticsCharts({ data }: { data: AnalyticsData }) {
  const peak = data.daily.reduce((m, d) => (d.count > m.count ? d : m), { date: "", count: 0 });
  const days = data.daily.length || 1;
  const avg = data.total / days;
  const cats = [...data.categories].sort((a, b) => b.count - a.count);
  const interview = data.categories.find((c) => c.slug === "interview")?.count ?? 0;
  const ldp = data.categories.find((c) => c.slug === "ldp-customer")?.count ?? 0;
  const split = interview + ldp;
  const deptHeight = Math.max(120, data.departments.length * 40);

  if (data.total === 0) {
    return (
      <div className="panel mt-6 px-6 py-16 text-center">
        <p className="text-lg font-semibold">No visitors in this date range</p>
        <p className="mt-1 text-ink-soft">Pick a wider range above to see trends.</p>
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-2">
      <div className="xl:col-span-2">
        <Card
          title="Daily visitors"
          sub={`Average ${avg.toFixed(1)} a day · busiest day ${peak.count ? `${fmtDay(peak.date)} (${peak.count})` : "—"}`}
          table={data.daily.map((d) => [fmtDay(d.date), d.count])}
        >
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.daily} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="dailyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={C.series1} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={C.series1} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={C.grid} />
                <XAxis dataKey="date" tickFormatter={fmtDay} minTickGap={28} {...axisProps} />
                <YAxis allowDecimals={false} width={48} {...axisProps} />
                <Tooltip content={<ChartTip labelFormat={fmtDay} />} cursor={{ stroke: C.axis, strokeDasharray: "3 3" }} />
                <Area type="monotone" dataKey="count" stroke={C.series1} strokeWidth={2} fill="url(#dailyFill)" activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card title="Monthly visitors" table={data.monthly.map((m) => [fmtMonth(m.month), m.count])}>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.monthly} margin={{ top: 20, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={C.grid} />
              <XAxis dataKey="month" tickFormatter={fmtMonth} {...axisProps} />
              <YAxis allowDecimals={false} width={48} {...axisProps} />
              <Tooltip content={<ChartTip labelFormat={fmtMonth} />} cursor={{ fill: "rgba(46,107,246,.06)" }} />
              <Bar dataKey="count" fill={C.series1} radius={[4, 4, 0, 0]} maxBarSize={44}>
                {data.monthly.length <= 12 && <LabelList dataKey="count" position="top" fill={C.text} fontSize={12} />}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card title="Interview candidates vs LDP customers" sub="Share of the two main visitor groups" table={[["Interview candidates", interview], ["LDP customers", ldp]]}>
        {split === 0 ? (
          <p className="py-16 text-center text-ink-soft">Neither group visited in this range.</p>
        ) : (
          <div className="flex h-64 flex-col justify-center">
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: "Interview candidates", value: interview, color: C.series1 },
                { label: "LDP customers", value: ldp, color: C.series2 },
              ].map((s) => (
                <div key={s.label}>
                  <p className="flex items-center gap-2 text-sm text-ink-soft">
                    <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: s.color }} aria-hidden /> {s.label}
                  </p>
                  <p className="mt-1 font-display text-4xl font-bold tabular-nums">{s.value.toLocaleString("en-IN")}</p>
                  <p className="text-sm text-ink-mute">{Math.round((s.value / split) * 100)}% of the two</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex h-4 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={`Interview ${interview}, LDP ${ldp}`}>
              {interview > 0 && <div style={{ flexGrow: interview, backgroundColor: C.series1 }} className="rounded-l-full" />}
              {ldp > 0 && <div style={{ flexGrow: ldp, backgroundColor: C.series2 }} className="rounded-r-full" />}
            </div>
          </div>
        )}
      </Card>

      <Card title="Visitor categories" sub="All visitors in range, by type" table={cats.map((c) => [CATEGORY_MAP[c.slug]?.short ?? c.name, c.count])}>
        <div style={{ height: cats.length * 40 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cats.map((c) => ({ ...c, label: CATEGORY_MAP[c.slug]?.short ?? c.name }))} layout="vertical" margin={{ top: 0, right: 40, left: 0, bottom: 0 }} barCategoryGap={8}>
              <XAxis type="number" hide allowDecimals={false} />
              <YAxis type="category" dataKey="label" width={130} {...axisProps} tick={{ fill: C.text, fontSize: 13 }} />
              <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(46,107,246,.06)" }} />
              <Bar dataKey="count" fill={C.series1} radius={[0, 4, 4, 0]} maxBarSize={22}>
                <LabelList dataKey="count" position="right" fill={C.text} fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card title="Department-wise visitors" sub="Which teams received visitors" table={data.departments.map((d) => [d.name, d.count])}>
        <div style={{ height: deptHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.departments} layout="vertical" margin={{ top: 0, right: 40, left: 0, bottom: 0 }} barCategoryGap={8}>
              <XAxis type="number" hide allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={150} {...axisProps} tick={{ fill: C.text, fontSize: 13 }} />
              <Tooltip content={<ChartTip />} cursor={{ fill: "rgba(46,107,246,.06)" }} />
              <Bar dataKey="count" fill={C.series1} radius={[0, 4, 4, 0]} maxBarSize={22}>
                <LabelList dataKey="count" position="right" fill={C.text} fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
