"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Download, Eye, LogIn, LogOut, MoreHorizontal, Pencil, Printer } from "lucide-react";
import { CATEGORY_MAP, type CategorySlug } from "@/lib/categories";
import { formatPlainDate, formatTime } from "@/lib/time";
import { setVisitorStatus } from "@/app/admin/actions";
import { StatusBadge } from "./StatusBadge";
import { DeleteVisitorButton } from "./DeleteVisitorButton";

export interface VisitorRow {
  id: string;
  visitor_code: string;
  full_name: string;
  mobile: string;
  category_slug: CategorySlug;
  purpose: string;
  person_to_meet: string;
  status: "checked_in" | "checked_out";
  visit_date: string;
  registered_at: string;
  checked_out_at: string | null;
  department: string | null;
  photoUrl?: string;
}

export function Avatar({ url, name, size = 40 }: { url?: string; name: string; size?: number }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={`Photo of ${name}`} width={size} height={size} className="shrink-0 rounded-xl object-cover" style={{ width: size, height: size }} loading="lazy" />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-xl bg-mist-deep font-display text-sm font-bold text-ink-soft" style={{ width: size, height: size }} aria-hidden>
      {name.slice(0, 1)}
    </span>
  );
}

export function StatusToggle({ id, status, size = "sm" }: { id: string; status: VisitorRow["status"]; size?: "sm" | "md" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const checkingOut = status === "checked_in";
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await setVisitorStatus(id, checkingOut ? "checked_out" : "checked_in");
            if (!res.ok) setError(res.error);
            else router.refresh();
          })
        }
        className={clsx("btn-ghost whitespace-nowrap", size === "sm" && "btn-sm")}
        title={checkingOut ? "Mark as checked out" : "Check in again"}
      >
        {checkingOut ? <LogOut className="h-4 w-4 text-coral" aria-hidden /> : <LogIn className="h-4 w-4 text-mint" aria-hidden />}
        {pending ? "Saving…" : checkingOut ? "Check out" : "Check in"}
      </button>
      {error && <span className="sr-only" role="alert">{error}</span>}
    </>
  );
}

function RowMenu({ row, withStatus }: { row: VisitorRow; withStatus?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      // Keep the menu while its delete dialog is open.
      if (box.current?.contains(e.target as Node) || box.current?.querySelector("dialog[open]")) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !box.current?.querySelector("dialog[open]") && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="btn-ghost btn-sm px-2" aria-haspopup="menu" aria-expanded={open} aria-label={`More actions for ${row.full_name}`}>
        <MoreHorizontal className="h-4 w-4" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-48 overflow-hidden rounded-xl border border-mist-deep bg-white py-1 shadow-lift">
          {withStatus && (
            <button
              type="button"
              role="menuitem"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await setVisitorStatus(row.id, row.status === "checked_in" ? "checked_out" : "checked_in");
                  if (res.ok) {
                    setOpen(false);
                    router.refresh();
                  }
                })
              }
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm font-semibold text-ink hover:bg-mist 2xl:hidden"
            >
              {row.status === "checked_in" ? <LogOut className="h-4 w-4 text-coral" aria-hidden /> : <LogIn className="h-4 w-4 text-mint" aria-hidden />}
              {pending ? "Saving…" : row.status === "checked_in" ? "Check out" : "Check in"}
            </button>
          )}
          <MenuLink href={`/admin/visitors/${row.id}`} icon={Eye} label="View profile" />
          <MenuLink href={`/admin/visitors/${row.id}?edit=1`} icon={Pencil} label="Edit details" />
          <MenuLink href={`/api/admin/export?format=csv&id=${row.id}`} icon={Download} label="Download record" external />
          <MenuLink href={`/admin/print/${row.id}`} icon={Printer} label="Print details" external />
          <div className="my-1 border-t border-mist-deep" />
          <DeleteVisitorButton id={row.id} name={row.full_name} variant="menu" />
        </div>
      )}
    </div>
  );
}

function MenuLink({ href, icon: Icon, label, external }: { href: string; icon: typeof Eye; label: string; external?: boolean }) {
  return (
    <Link href={href} role="menuitem" target={external ? "_blank" : undefined} prefetch={false} className="flex items-center gap-2.5 px-3 py-2 text-sm text-ink hover:bg-mist">
      <Icon className="h-4 w-4 text-ink-mute" aria-hidden /> {label}
    </Link>
  );
}

export function VisitorTable({ rows, empty }: { rows: VisitorRow[]; empty?: React.ReactNode }) {
  if (!rows.length) {
    return <div className="px-6 py-16 text-center text-ink-soft">{empty ?? "No visitors match these filters."}</div>;
  }
  return (
    <>
      {/* Desktop table */}
      <div className="hidden min-[1400px]:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-mist-deep text-xs font-semibold text-ink-mute">
            <tr>
              <th className="py-3 pl-5 pr-3 font-semibold">Visitor</th>
              <th className="px-2.5 font-semibold">Visitor ID</th>
              <th className="px-2.5 font-semibold">Mobile</th>
              <th className="px-2.5 font-semibold">Category</th>
              <th className="px-2.5 font-semibold">Purpose</th>
              <th className="px-2.5 font-semibold">Meeting</th>
              <th className="whitespace-nowrap px-2.5 font-semibold">Arrival date</th>
              <th className="whitespace-nowrap px-2.5 font-semibold">Arrival time</th>
              <th className="px-2.5 font-semibold">Status</th>
              <th className="py-3 pl-2 pr-4 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mist-deep/70">
            {rows.map((r) => {
              const cat = CATEGORY_MAP[r.category_slug];
              return (
                <tr key={r.id} className="align-middle hover:bg-mist/50">
                  <td className="py-3 pl-5 pr-3">
                    <Link href={`/admin/visitors/${r.id}`} className="flex items-center gap-3 font-semibold text-ink hover:text-royal">
                      <Avatar url={r.photoUrl} name={r.full_name} />
                      <span className="max-w-[12rem] truncate">{r.full_name}</span>
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-2.5 font-mono text-[13px] font-medium text-royal">{r.visitor_code}</td>
                  <td className="whitespace-nowrap px-2.5 tabular-nums">{r.mobile}</td>
                  <td className="px-3">
                    <span className="chip whitespace-nowrap" style={{ backgroundColor: cat?.tint, color: cat?.accent }}>
                      {cat?.short ?? r.category_slug}
                    </span>
                  </td>
                  <td className="max-w-[9rem] truncate px-2.5" title={r.purpose}>{r.purpose}</td>
                  <td className="max-w-[10rem] px-2.5">
                    <span className="block truncate">{r.person_to_meet}</span>
                    {r.department && <span className="block truncate text-xs text-ink-mute">{r.department}</span>}
                  </td>
                  <td className="whitespace-nowrap px-3">{formatPlainDate(r.visit_date)}</td>
                  <td className="whitespace-nowrap px-2.5 tabular-nums">{formatTime(r.registered_at)}</td>
                  <td className="px-3">
                    <StatusBadge status={r.status} at={r.checked_out_at} />
                  </td>
                  <td className="py-3 pl-2 pr-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <span className="hidden 2xl:block"><StatusToggle id={r.id} status={r.status} /></span>
                      <RowMenu row={r} withStatus />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Card list for tablets / phones */}
      <ul className="divide-y divide-mist-deep/70 min-[1400px]:hidden">
        {rows.map((r) => {
          const cat = CATEGORY_MAP[r.category_slug];
          return (
            <li key={r.id} className="flex gap-3 p-4">
              <Avatar url={r.photoUrl} name={r.full_name} size={52} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/visitors/${r.id}`} className="font-semibold hover:text-royal">{r.full_name}</Link>
                  <StatusBadge status={r.status} at={r.checked_out_at} />
                </div>
                <p className="mt-0.5 text-sm text-ink-soft">
                  <span className="font-mono text-royal">{r.visitor_code}</span> · {r.mobile}
                </p>
                <p className="mt-0.5 truncate text-sm text-ink-soft">
                  <span style={{ color: cat?.accent }} className="font-semibold">{cat?.short}</span> — {r.purpose}, meeting {r.person_to_meet}
                </p>
                <p className="mt-0.5 text-xs text-ink-mute">
                  {formatPlainDate(r.visit_date)}, {formatTime(r.registered_at)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <RowMenu row={r} />
                <StatusToggle id={r.id} status={r.status} />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
