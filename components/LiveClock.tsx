"use client";
import { useEffect, useState } from "react";

const time = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true });
const date = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" });

export function LiveClock({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const [hm, ampm] = now ? time.format(now).toUpperCase().split(" ") : ["--:--", ""];
  if (compact) {
    return (
      <span className="tabular-nums" suppressHydrationWarning>
        {now ? `${hm} ${ampm} IST` : ""}
      </span>
    );
  }
  return (
    <div className="text-right" aria-live="off">
      <div className="font-display text-3xl font-semibold tabular-nums text-ink sm:text-4xl" suppressHydrationWarning>
        {hm}
        <span className="ml-1.5 text-base font-medium text-ink-mute">{ampm}</span>
      </div>
      <div className="text-sm text-ink-soft" suppressHydrationWarning>
        {now ? date.format(now) : " "} · IST
      </div>
    </div>
  );
}
