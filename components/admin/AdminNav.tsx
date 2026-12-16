"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { ChartColumn, ExternalLink, LayoutDashboard, LogOut, Menu, Settings, Users, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { signOut } from "@/app/admin/actions";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/visitors", label: "Visitor history", icon: Users },
  { href: "/admin/analytics", label: "Analytics", icon: ChartColumn },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminNav({ email, name }: { email: string; name: string | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

  return (
    <div className="no-print sticky top-0 z-30 lg:relative lg:z-auto lg:border-r lg:border-mist-deep lg:bg-white">
      <div className="flex items-center justify-between border-b border-mist-deep bg-white px-4 py-3 lg:hidden">
        <Logo href="/admin" size={30} />
        <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="admin-nav">
          {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          <span className="sr-only">Menu</span>
        </button>
      </div>
      <aside
        id="admin-nav"
        className={clsx(
          "z-20 flex-col border-b border-mist-deep bg-white px-4 py-6 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:border-b-0",
          open ? "flex" : "hidden",
        )}
      >
        <div className="hidden px-2 lg:block">
          <Logo href="/admin" sub="Visitor management" />
        </div>
        <nav className="mt-2 space-y-1 lg:mt-10" aria-label="Admin">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={active(href) ? "page" : undefined}
              className={clsx(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition",
                active(href) ? "bg-royal text-white shadow-lift" : "text-ink-soft hover:bg-mist hover:text-ink",
              )}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden />
              {label}
            </Link>
          ))}
          <Link href="/" target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium text-ink-soft hover:bg-mist hover:text-ink">
            <ExternalLink className="h-[18px] w-[18px]" aria-hidden />
            Open check-in kiosk
          </Link>
        </nav>
        <div className="mt-auto border-t border-mist-deep pt-4">
          <p className="truncate px-3 text-sm font-semibold">{name || "Administrator"}</p>
          <p className="truncate px-3 text-xs text-ink-mute">{email}</p>
          <form action={signOut}>
            <button type="submit" className="mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium text-ink-soft hover:bg-coral/10 hover:text-coral">
              <LogOut className="h-[18px] w-[18px]" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
