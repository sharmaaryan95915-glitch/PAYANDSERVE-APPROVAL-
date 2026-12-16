"use client";
import { useRouter, usePathname } from "next/navigation";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import type { VisitorFilters } from "@/lib/visitor-query";

export function FilterBar({ filters, departments }: { filters: VisitorFilters; departments: { id: number; name: string }[] }) {
  const router = useRouter();
  const path = usePathname();
  const [f, setF] = useState<VisitorFilters>(filters);
  const set = (k: keyof VisitorFilters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const apply = (next: VisitorFilters) => {
    const sp = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => v && k !== "page" && sp.set(k, v));
    router.push(`${path}${sp.size ? `?${sp}` : ""}`);
  };
  const active = Object.entries(filters).some(([k, v]) => v && k !== "page");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply(f);
      }}
      className="grid gap-3 border-b border-mist-deep p-4 sm:grid-cols-2 lg:grid-cols-[2fr_repeat(3,1fr)] xl:grid-cols-[2fr_1fr_1fr_1fr_0.9fr_0.9fr_auto]"
      role="search"
    >
      <label className="relative sm:col-span-2 lg:col-span-1">
        <span className="sr-only">Search by name, mobile or visitor ID</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute" aria-hidden />
        <input value={f.q ?? ""} onChange={set("q")} placeholder="Name, mobile or visitor ID" className="input py-2.5 pl-10" type="search" />
      </label>
      <Select label="Category" value={f.category} onChange={set("category")} options={CATEGORIES.map((c) => [c.slug, c.short])} all="All categories" />
      <Select label="Department" value={f.department} onChange={set("department")} options={departments.map((d) => [String(d.id), d.name])} all="All departments" />
      <Select label="Status" value={f.status} onChange={set("status")} options={[["checked_in", "Inside"], ["checked_out", "Checked out"]]} all="Any status" />
      <label>
        <span className="sr-only">From date</span>
        <input type="date" value={f.from ?? ""} onChange={set("from")} className="input py-2.5" aria-label="From date" />
      </label>
      <label>
        <span className="sr-only">To date</span>
        <input type="date" value={f.to ?? ""} onChange={set("to")} min={f.from} className="input py-2.5" aria-label="To date" />
      </label>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary btn-sm flex-1 py-2.5">Apply</button>
        {active && (
          <button
            type="button"
            className="btn-ghost btn-sm py-2.5"
            onClick={() => {
              setF({});
              apply({});
            }}
            aria-label="Clear filters"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
    </form>
  );
}

function Select({ label, value, onChange, options, all }: { label: string; value?: string; onChange: React.ChangeEventHandler<HTMLSelectElement>; options: [string, string][]; all: string }) {
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select value={value ?? ""} onChange={onChange} className="input py-2.5" aria-label={label}>
        <option value="">{all}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
