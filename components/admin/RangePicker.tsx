"use client";
import { useRouter, usePathname } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { shiftDate } from "@/lib/time";

export function RangePicker({ from, to, today }: { from: string; to: string; today: string }) {
  const router = useRouter();
  const path = usePathname();
  const [f, setF] = useState(from);
  const [t, setT] = useState(to);
  const go = (a: string, b: string) => router.push(`${path}?from=${a}&to=${b}`);
  const presets: [string, string, string][] = [
    ["Last 7 days", shiftDate(today, -6), today],
    ["Last 30 days", shiftDate(today, -29), today],
    ["Last 90 days", shiftDate(today, -89), today],
    ["This month", `${today.slice(0, 8)}01`, today],
    ["This year", `${today.slice(0, 4)}-01-01`, today],
  ];
  return (
    <div className="panel flex flex-wrap items-end gap-3 p-4">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick ranges">
        {presets.map(([label, a, b]) => {
          const on = a === from && b === to;
          return (
            <button
              key={label}
              type="button"
              onClick={() => { setF(a); setT(b); go(a, b); }}
              aria-pressed={on}
              className={clsx("rounded-lg px-3 py-2 text-sm font-medium transition", on ? "bg-royal text-white" : "bg-mist text-ink-soft hover:text-ink")}
            >
              {label}
            </button>
          );
        })}
      </div>
      <form className="ml-auto flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); go(f, t); }}>
        <label className="text-xs font-medium text-ink-mute">
          From
          <input type="date" value={f} max={t} onChange={(e) => setF(e.target.value)} className="input mt-1 py-2" />
        </label>
        <label className="text-xs font-medium text-ink-mute">
          To
          <input type="date" value={t} min={f} max={today} onChange={(e) => setT(e.target.value)} className="input mt-1 py-2" />
        </label>
        <button type="submit" className="btn-primary btn-sm py-2.5">Apply range</button>
      </form>
    </div>
  );
}
