"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { addDepartment, setDepartmentActive, setPhotoRequired } from "@/app/admin/actions";
import type { Department } from "@/lib/types";

function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={clsx("relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50", checked ? "bg-royal" : "bg-mist-deep")}
    >
      <span className={clsx("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all", checked ? "left-6" : "left-1")} />
    </button>
  );
}

export function SettingsPanel({ photoRequired, departments }: { photoRequired: boolean; departments: Department[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [photo, setPhoto] = useState(photoRequired);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, onOk?: () => void) =>
    start(async () => {
      const res = await fn();
      setMsg(res.ok ? (res.message ? { ok: true, text: res.message } : null) : { ok: false, text: res.error ?? "Something went wrong" });
      if (res.ok) {
        onOk?.();
        router.refresh();
      }
    });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="panel p-6">
        <h2 className="text-lg font-semibold">Visitor photograph</h2>
        <div className="mt-4 flex items-start justify-between gap-6">
          <p className="text-ink-soft">
            {photo
              ? "Every visitor must take or upload a photo before they can check in."
              : "Photos are optional. Visitors can skip the photo step."}
          </p>
          <Switch
            checked={photo}
            label="Require a photograph"
            disabled={pending}
            onChange={(v) => {
              setPhoto(v);
              run(() => setPhotoRequired(v), undefined);
            }}
          />
        </div>
      </section>

      <section className="panel p-6 lg:row-span-2">
        <h2 className="text-lg font-semibold">Departments</h2>
        <p className="mt-1 text-sm text-ink-soft">Hidden departments stay on old records but aren’t offered at the kiosk.</p>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => addDepartment(name), () => setName(""));
          }}
        >
          <label className="flex-1">
            <span className="sr-only">New department name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New department name" className="input py-2.5" maxLength={80} />
          </label>
          <button type="submit" className="btn-primary btn-sm" disabled={pending || name.trim().length < 2}>
            <Plus className="h-4 w-4" aria-hidden /> Add department
          </button>
        </form>
        <ul className="mt-4 divide-y divide-mist-deep/70">
          {departments.map((d) => (
            <li key={d.id} className="flex items-center justify-between py-3">
              <span className={clsx("font-medium", !d.is_active && "text-ink-mute line-through")}>{d.name}</span>
              <Switch checked={d.is_active} label={`Show ${d.name} at the kiosk`} disabled={pending} onChange={(v) => run(() => setDepartmentActive(d.id, v))} />
            </li>
          ))}
        </ul>
      </section>

      {msg && (
        <p role="status" className={clsx("rounded-xl px-4 py-3 text-sm font-medium", msg.ok ? "bg-mint/10 text-[#0B8A63]" : "bg-coral/10 text-coral")}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
