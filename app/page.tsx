import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Logo } from "@/components/Logo";
import { LiveClock } from "@/components/LiveClock";

export default function Home() {
  return (
    <div className="brand-field relative min-h-dvh overflow-hidden">
      {/* Oversized brand mark: the one decorative move on the page. */}
      <img
        src="/payandserve-logo.png"
        alt=""
        aria-hidden
        className="pointer-events-none absolute -right-40 top-24 hidden w-[44rem] opacity-[0.07] lg:block"
      />

      <header className="relative mx-auto flex max-w-7xl items-center justify-between px-5 pt-6 sm:px-8">
        <Logo sub="Visitor check-in" />
        <LiveClock />
      </header>

      <main className="relative mx-auto max-w-7xl px-5 pb-16 pt-10 sm:px-8 lg:pt-16">
        <section className="max-w-2xl animate-rise">
          <h1 className="text-[2.6rem] font-bold leading-[1.05] text-ink sm:text-6xl">
            Welcome to Pay&amp;Serve.
            <span className="block text-ink-soft">Tell us why you’re here.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
            Every visitor checks in at this screen before going inside. It takes about two minutes, and you’ll get a
            digital visitor pass when you’re done.
          </p>
        </section>

        <section aria-label="Choose your visitor type" className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {CATEGORIES.map((c, i) => (
            <Link
              key={c.slug}
              href={`/register/${c.slug}`}
              style={{ backgroundColor: c.tint, animationDelay: `${120 + i * 40}ms` }}
              className="group relative flex min-h-[9.5rem] animate-rise flex-col rounded-[1.4rem] p-5 ring-1 ring-black/[0.04] transition hover:-translate-y-0.5 hover:shadow-lift sm:min-h-[11rem]"
            >
              <span
                className="grid h-12 w-12 place-items-center rounded-2xl text-white shadow-sm"
                style={{ backgroundColor: c.accent }}
              >
                <CategoryIcon slug={c.slug} className="h-6 w-6" strokeWidth={2.2} />
              </span>
              <span className="mt-4 font-display text-lg font-semibold leading-snug text-ink">{c.name}</span>
              <span className="mt-1 text-sm leading-snug text-ink-soft">{c.blurb}</span>
              <ArrowRight
                className="absolute right-5 top-6 h-5 w-5 text-ink/30 transition group-hover:translate-x-0.5 group-hover:text-ink"
                aria-hidden
              />
            </Link>
          ))}
        </section>

        <footer className="mt-12 flex flex-col gap-3 border-t border-ink/10 pt-6 text-sm text-ink-mute sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-mint" aria-hidden />
            Your details and photo are stored securely and used only for office security.
          </p>
          <Link href="/admin/login" className="font-medium text-ink-soft underline-offset-4 hover:text-royal hover:underline">
            Staff sign-in
          </Link>
        </footer>
      </main>
    </div>
  );
}
