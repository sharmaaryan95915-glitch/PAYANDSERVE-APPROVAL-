"use client";
import clsx from "clsx";
import { useId } from "react";

type Base = { label: string; error?: string; hint?: string; optional?: boolean; className?: string };

function Label({ id, label, optional }: { id: string; label: string; optional?: boolean }) {
  return (
    <label htmlFor={id} className="field-label">
      {label}
      {optional && <span className="ml-1.5 font-normal text-ink-mute">(optional)</span>}
    </label>
  );
}

function Help({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error)
    return (
      <p id={`${id}-msg`} className="field-error" role="alert">
        {error}
      </p>
    );
  if (hint)
    return (
      <p id={`${id}-msg`} className="field-hint">
        {hint}
      </p>
    );
  return null;
}

export function TextField({
  label,
  error,
  hint,
  optional,
  className,
  ...props
}: Base & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={className}>
      <Label id={id} label={label} optional={optional} />
      <input
        id={id}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        {...props}
      />
      <Help id={id} error={error} hint={hint} />
    </div>
  );
}

export function TextArea({ label, error, hint, optional, className, ...props }: Base & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div className={className}>
      <Label id={id} label={label} optional={optional} />
      <textarea
        id={id}
        rows={3}
        className="input resize-y"
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        {...props}
      />
      <Help id={id} error={error} hint={hint} />
    </div>
  );
}

export function SelectField({
  label,
  error,
  hint,
  optional,
  className,
  options,
  placeholder = "Select…",
  ...props
}: Base & React.SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[]; placeholder?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <Label id={id} label={label} optional={optional} />
      <select
        id={id}
        className="input appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%236B7894%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_0.9rem_center] bg-no-repeat pr-10"
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        {...props}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Help id={id} error={error} hint={hint} />
    </div>
  );
}

/** Pill-style single choice. Uses real radio inputs for keyboard + screen readers. */
export function Segmented({
  label,
  name,
  value,
  onChange,
  options,
  error,
  optional,
  className,
  accent = "#2E6BF6",
}: Base & { name: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; accent?: string }) {
  const id = useId();
  return (
    <fieldset className={className} aria-describedby={error ? `${id}-msg` : undefined}>
      <legend className="field-label">
        {label}
        {optional && <span className="ml-1.5 font-normal text-ink-mute">(optional)</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active = value === o.value;
          return (
            <label
              key={o.value}
              className={clsx(
                "cursor-pointer select-none rounded-xl border px-4 py-2.5 text-[15px] font-medium transition has-[:focus-visible]:shadow-ring",
                active ? "border-transparent text-white" : "border-mist-deep bg-white text-ink hover:border-ink/25",
              )}
              style={active ? { backgroundColor: accent } : undefined}
            >
              <input type="radio" name={name} value={o.value} checked={active} onChange={() => onChange(o.value)} className="sr-only" />
              {o.label}
            </label>
          );
        })}
      </div>
      <Help id={id} error={error} />
    </fieldset>
  );
}
