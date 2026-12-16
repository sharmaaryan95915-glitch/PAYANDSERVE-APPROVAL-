import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";

export function Logo({ href = "/", size = 40, tone = "dark", sub }: { href?: string; size?: number; tone?: "dark" | "light"; sub?: string }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-3" aria-label="Pay&Serve home">
      <Image src="/payandserve-logo.png" alt="" width={size} height={size} priority className="shrink-0" />
      <span className="leading-none">
        <span className={clsx("block font-display text-[1.35rem] font-bold tracking-tight", tone === "dark" ? "text-ink" : "text-white")}>
          Pay<span className="text-cyan-brand">&amp;</span>Serve
        </span>
        {sub && <span className={clsx("mt-1 block text-xs font-medium", tone === "dark" ? "text-ink-mute" : "text-white/70")}>{sub}</span>}
      </span>
    </Link>
  );
}
