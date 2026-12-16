"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Download, Home, Printer } from "lucide-react";
import { CATEGORY_MAP } from "@/lib/categories";
import { formatDate, formatTimeSeconds } from "@/lib/time";
import type { RegistrationResult } from "@/lib/types";
import { Logo } from "@/components/Logo";
import { downloadPassPng } from "./pass-image";

const COLORS = ["#2CC7EE", "#2E6BF6", "#FFB21E", "#12B886", "#F2545B", "#6C4BF0"];
const RETURN_AFTER = 90;

export function SuccessScreen({ result }: { result: RegistrationResult }) {
  const meta = CATEGORY_MAP[result.category];
  const [qr, setQr] = useState<string>("");
  const [left, setLeft] = useState(RETURN_AFTER);

  useEffect(() => {
    QRCode.toDataURL(`PAYANDSERVE-VISITOR:${result.visitorCode}`, { margin: 0, width: 220, color: { dark: "#0A1A3F", light: "#FFFFFF" } })
      .then(setQr)
      .catch(() => undefined);
  }, [result.visitorCode]);

  // Kiosk mode: return to the welcome screen for the next visitor.
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left <= 0) window.location.assign("/");
  }, [left]);

  const confetti = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => {
        const angle = (i / 36) * Math.PI * 2;
        const dist = 140 + ((i * 47) % 120);
        return {
          dx: `${Math.cos(angle) * dist}px`,
          dy: `${Math.sin(angle) * dist + 60}px`,
          rot: `${(i * 73) % 360}deg`,
          color: COLORS[i % COLORS.length],
          delay: `${(i % 6) * 25}ms`,
          round: i % 3 === 0,
        };
      }),
    [],
  );

  return (
    <div className="brand-field min-h-dvh">
      <header className="no-print mx-auto flex max-w-5xl items-center justify-between px-5 pt-6 sm:px-8">
        <Logo />
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-16 pt-8 sm:px-8">
        <section className="no-print flex flex-col items-center text-center" aria-live="polite">
          <div className="relative grid h-28 w-28 place-items-center">
            {confetti.map((c, i) => (
              <span
                key={i}
                aria-hidden
                className="absolute left-1/2 top-1/2 h-2.5 w-2.5 animate-confetti"
                style={
                  {
                    backgroundColor: c.color,
                    borderRadius: c.round ? "999px" : "2px",
                    animationDelay: c.delay,
                    "--dx": c.dx,
                    "--dy": c.dy,
                    "--rot": c.rot,
                  } as React.CSSProperties
                }
              />
            ))}
            <div className="grid h-28 w-28 animate-pop place-items-center rounded-full bg-gradient-to-br from-cyan-brand to-royal shadow-lift">
              <svg viewBox="0 0 52 52" className="h-14 w-14" aria-hidden>
                <path
                  d="M14 27 l8 8 l17 -18"
                  fill="none"
                  stroke="white"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="48"
                  strokeDashoffset="48"
                  className="animate-draw"
                />
              </svg>
            </div>
          </div>
          <h1 className="mt-8 text-4xl font-bold sm:text-5xl">Thank You for Visiting Pay&amp;Serve!</h1>
          <p className="mt-3 max-w-lg text-lg text-ink-soft">
            You’re checked in, {result.fullName.split(" ")[0]}. Show this pass at reception and we’ll let {result.personToMeet} know you’ve arrived.
          </p>
        </section>

        {/* Digital visitor pass */}
        <article
          id="visitor-pass"
          className="mx-auto mt-10 max-w-2xl overflow-hidden rounded-[1.75rem] bg-white shadow-lift ring-1 ring-ink/5 print:mt-0 print:shadow-none print:ring-1"
          aria-label="Digital visitor pass"
        >
          <div className="flex items-center justify-between bg-ink px-6 py-4 text-white">
            <Logo tone="light" size={30} href="#visitor-pass" />
            <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">Visitor pass</span>
          </div>
          <div className="h-1.5" style={{ background: `linear-gradient(90deg, #2CC7EE, #2E6BF6 60%, ${meta.accent})` }} />
          <div className="grid gap-6 p-6 sm:grid-cols-[140px_1fr_auto] sm:items-start">
            <div className="aspect-[3/4] w-[140px] overflow-hidden rounded-2xl bg-mist">
              {result.photoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={result.photoDataUrl} alt={`Photo of ${result.fullName}`} className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full place-items-center font-display text-4xl font-bold text-ink-mute">
                  {result.fullName.slice(0, 1)}
                </div>
              )}
            </div>
            <dl className="min-w-0 space-y-3">
              <div>
                <dt className="sr-only">Name</dt>
                <dd className="font-display text-2xl font-bold leading-tight">{result.fullName}</dd>
                <dd className="mt-1">
                  <span className="chip text-white" style={{ backgroundColor: meta.accent }}>
                    {meta.short}
                  </span>
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <PassRow label="Visitor ID" value={result.visitorCode} strong />
                <PassRow label="Meeting" value={result.personToMeet} />
                <PassRow label="Date" value={formatDate(result.registeredAt)} />
                <PassRow label="Check-in time" value={`${formatTimeSeconds(result.registeredAt)} IST`} />
                {result.department && <PassRow label="Department" value={result.department} />}
              </div>
            </dl>
            <div className="flex flex-col items-center gap-2">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr} alt={`QR code for visitor ID ${result.visitorCode}`} className="h-28 w-28" />
              ) : (
                <div className="h-28 w-28 rounded-lg bg-mist" />
              )}
              <span className="text-xs text-ink-mute">Scan at reception</span>
            </div>
          </div>
          <p className="border-t border-dashed border-mist-deep px-6 py-3 text-xs text-ink-mute">
            Valid for today only. Please return your pass and check out at reception when you leave.
          </p>
        </article>

        <div className="no-print mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            className="btn-primary"
            onClick={() => downloadPassPng({ ...result, qr, categoryLabel: meta.short, accent: meta.accent })}
          >
            <Download className="h-4 w-4" aria-hidden /> Download pass
          </button>
          <button type="button" className="btn-ghost" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden /> Print pass
          </button>
          <Link href="/" className="btn-ghost">
            <Home className="h-4 w-4" aria-hidden /> Done
          </Link>
        </div>
        <p className="no-print mt-4 text-center text-sm text-ink-mute">This screen returns to the welcome page in {Math.max(left, 0)} seconds.</p>
      </main>
    </div>
  );
}

function PassRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-mute">{label}</dt>
      <dd className={strong ? "font-display text-base font-bold tracking-wide text-royal" : "truncate font-medium text-ink"}>{value}</dd>
    </div>
  );
}
