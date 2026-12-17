import Link from "next/link";
import { Briefcase, CalendarDays, CalendarRange, Download, Landmark, UserRound } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { LIST_SQL, toTableRows, type ListRow } from "@/lib/visitor-query";
import { one, query } from "@/lib/db";
import { todayIST, formatPlainDate } from "@/lib/time";
import { VisitorTable } from "@/components/admin/VisitorTable";
import { PageHeader } from "@/components/admin/PageHeader";
import { AutoRefresh } from "@/components/admin/AutoRefresh";
import { LiveClock } from "@/components/LiveClock";

export const metadata = { title: "Dashboard" };

type Stats = { today: number; month: number; interview: number; ldp: number; general: number; checked_in: number; total: number };

export default async function Dashboard() {
  await requireAdmin();
  const today = todayIST();
  const [stats, todayRes, staleRes] = await Promise.all([
    one<Record<keyof Stats, string>>(
      `select count(*) filter (where visit_date = $1::date) as today,
              count(*) filter (where date_trunc('month', visit_date) = date_trunc('month', $1::date)) as month,
              count(*) filter (where category_slug = 'interview' and date_trunc('month', visit_date) = date_trunc('month', $1::date)) as interview,
              count(*) filter (where category_slug = 'ldp-customer' and date_trunc('month', visit_date) = date_trunc('month', $1::date)) as ldp,
              count(*) filter (where category_slug = 'general' and date_trunc('month', visit_date) = date_trunc('month', $1::date)) as general,
              count(*) filter (where status = 'checked_in') as checked_in,
              count(*) as total
         from visitors`,
      [today],
    ),
    query<ListRow>(`${LIST_SQL} where v.visit_date = $1 order by v.registered_at desc limit 15`, [today]),
    query<ListRow>(`${LIST_SQL} where v.status = 'checked_in' and v.visit_date < $1 order by v.registered_at desc limit 10`, [today]),
  ]);
  const s = Object.fromEntries(Object.entries(stats ?? {}).map(([k, v]) => [k, Number(v)])) as Stats;
  const rows = toTableRows(todayRes.rows);
  const stale = toTableRows(staleRes.rows);

  const tiles = [
    { label: "Visitors today", value: s.today, icon: CalendarDays, color: "#2E6BF6", href: `/admin/visitors?from=${today}&to=${today}` },
    { label: "This month", value: s.month, icon: CalendarRange, color: "#0FA3C9", href: `/admin/visitors?from=${today.slice(0, 8)}01` },
    { label: "Interview candidates", value: s.interview, sub: "this month", icon: Briefcase, color: "#6C4BF0", href: "/admin/visitors?category=interview" },
    { label: "LDP customers", value: s.ldp, sub: "this month", icon: Landmark, color: "#0E9F74", href: "/admin/visitors?category=ldp-customer" },
    { label: "General visitors", value: s.general, sub: "this month", icon: UserRound, color: "#D98A00", href: "/admin/visitors?category=general" },
  ];

  return (
    <>
      <AutoRefresh />
      <PageHeader
        title="Dashboard"
        description={<>Today, {formatPlainDate(today)} · <LiveClock compact /></>}
        actions={
          <a href={`/api/admin/export?format=xlsx&from=${today}&to=${today}`} className="btn-ghost btn-sm">
            <Download className="h-4 w-4" aria-hidden /> Export today
          </a>
        }
      />

      <section className="grid gap-4 lg:grid-cols-[minmax(260px,1fr)_2.4fr]" aria-label="Statistics">
        <Link href="/admin/visitors?status=checked_in" className="group relative overflow-hidden rounded-3xl bg-ink p-6 text-white shadow-lift">
          <img src="/payandserve-logo.png" alt="" aria-hidden className="pointer-events-none absolute -bottom-16 -right-12 w-44 opacity-20 transition group-hover:opacity-40" />
          <p className="flex items-center gap-2 text-sm font-medium text-white/70">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-70" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-mint" />
            </span>
            Currently inside
          </p>
          <p className="mt-4 font-display text-7xl font-bold tabular-nums">{s.checked_in}</p>
          <p className="mt-2 text-sm text-white/70">checked-in visitors who haven’t checked out</p>
        </Link>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5 lg:grid-cols-3">
          {tiles.map(({ label, value, sub, icon: Icon, color, href }) => (
            <Link key={label} href={href} className="panel flex flex-col p-5 transition hover:border-royal/30 hover:shadow-lift">
              <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ backgroundColor: `${color}1A`, color }}>
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="mt-4 font-display text-4xl font-bold tabular-nums">{value}</span>
              <span className="mt-1 text-sm font-medium text-ink-soft">{label}</span>
              {sub && <span className="text-xs text-ink-mute">{sub}</span>}
            </Link>
          ))}
        </div>
      </section>

      {stale.length > 0 && (
        <section className="panel mt-6 border-marigold/50">
          <div className="flex items-center justify-between gap-4 border-b border-mist-deep px-5 py-4">
            <div>
              <h2 className="text-lg font-semibold">Still marked inside from earlier days</h2>
              <p className="text-sm text-ink-soft">These visitors never checked out. Check them out to keep the count accurate.</p>
            </div>
          </div>
          <VisitorTable rows={stale} />
        </section>
      )}

      <section className="panel mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mist-deep px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold">Today’s visitors</h2>
            <p className="text-sm text-ink-soft">Latest check-ins first. Refreshes every minute.</p>
          </div>
          <Link href="/admin/visitors" className="btn-ghost btn-sm">See full history</Link>
        </div>
        <VisitorTable rows={rows} empty="No one has checked in today yet. New registrations from the kiosk appear here automatically." />
      </section>
    </>
  );
}
