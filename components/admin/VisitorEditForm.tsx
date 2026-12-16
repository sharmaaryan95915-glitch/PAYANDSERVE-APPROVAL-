"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { CATEGORIES, CATEGORY_MAP, INDIAN_STATES, type CategorySlug } from "@/lib/categories";
import { updateVisitor } from "@/app/admin/actions";
import { SelectField, TextArea, TextField } from "@/components/ui/fields";

export function VisitorEditForm({ id, initial, departments }: { id: string; initial: Record<string, string>; departments: { id: number; name: string }[] }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const field = (k: string, label: string, extra: Record<string, unknown> = {}) => (
    <TextField label={label} value={f[k] ?? ""} onChange={set(k)} error={errors[k]} {...extra} />
  );

  const extra = CATEGORY_MAP[f.category as CategorySlug]?.extra;
  const isCareer = extra === "interview" || extra === "job-seeker";

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const res = await updateVisitor(id, f);
      if (!res.ok) {
        setErrors(res.fields ?? {});
        setMsg({ ok: false, text: res.error });
        return;
      }
      setErrors({});
      router.push(`/admin/visitors/${id}`);
      router.refresh();
    });
  };

  return (
    <form onSubmit={save} className="space-y-8" noValidate>
      <fieldset className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="mb-3 text-base font-semibold">Personal information</legend>
        {field("fullName", "Full name")}
        {field("mobile", "Mobile number", { inputMode: "numeric" })}
        {field("email", "Email", { type: "email", optional: true })}
        <SelectField label="Gender" optional value={f.gender ?? ""} onChange={set("gender")} options={[{ value: "male", label: "Male" }, { value: "female", label: "Female" }, { value: "other", label: "Other" }, { value: "prefer_not_to_say", label: "Prefer not to say" }]} placeholder="Not given" />
        {field("age", "Age", { type: "number", optional: true })}
        {field("city", "City")}
        <SelectField label="State" value={f.state ?? ""} onChange={set("state")} error={errors.state} options={INDIAN_STATES.map((s) => ({ value: s, label: s }))} />
        <TextArea label="Address" value={f.address ?? ""} onChange={set("address")} error={errors.address} rows={2} className="sm:col-span-2" />
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="mb-3 text-base font-semibold">Visit information</legend>
        <SelectField label="Category" value={f.category} onChange={set("category")} options={CATEGORIES.map((c) => ({ value: c.slug, label: c.name }))} error={errors.category} />
        {field("purpose", "Purpose of visit")}
        {field("personToMeet", "Person to meet")}
        <SelectField label="Department" value={f.departmentId ?? ""} onChange={set("departmentId")} options={departments.map((d) => ({ value: String(d.id), label: d.name }))} error={errors.departmentId} />
        <SelectField label="Appointment" value={f.appointmentStatus} onChange={set("appointmentStatus")} options={[{ value: "with_appointment", label: "With appointment" }, { value: "without_appointment", label: "Without appointment" }]} error={errors.appointmentStatus} />
        {extra === "organisation" && field("companyName", "Company / organisation")}
        {extra === "employee-guest" && field("relationship", "Relationship")}
        <TextArea label="Message" optional value={f.message ?? ""} onChange={set("message")} rows={2} className="sm:col-span-2 lg:col-span-3" />
      </fieldset>

      {isCareer && (
        <fieldset className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <legend className="mb-3 text-base font-semibold">Career details</legend>
          {field("positionApplied", "Position")}
          <SelectField label="Experience" value={f.experienceLevel ?? ""} onChange={set("experienceLevel")} options={[{ value: "fresher", label: "Fresher" }, { value: "experienced", label: "Experienced" }]} error={errors.experienceLevel} />
          {f.experienceLevel === "experienced" && field("experienceYears", "Years of experience", { type: "number" })}
          {field("qualification", "Qualification")}
          {extra === "interview" && field("interviewRound", "Interview round")}
          {extra === "interview" && field("interviewerName", "Interviewer", { optional: true })}
        </fieldset>
      )}

      {extra === "ldp" && (
        <fieldset className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <legend className="mb-3 text-base font-semibold">LDP customer details</legend>
          {field("businessName", "Business name")}
          {field("businessType", "Business type")}
          {field("loanRequirement", "Loan requirement (₹)", { optional: true })}
          {field("businessCity", "Business city")}
          <TextArea label="Reason for visit" value={f.visitReason ?? ""} onChange={set("visitReason")} error={errors.visitReason} rows={2} className="sm:col-span-2" />
        </fieldset>
      )}

      <p className="text-sm text-ink-mute">Arrival date, time and visitor ID are fixed at registration and can’t be edited.</p>
      {msg && <p role="alert" className={msg.ok ? "text-mint" : "text-sm font-medium text-coral"}>{msg.text}</p>}
      <button type="submit" className="btn-primary" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />} Save changes
      </button>
    </form>
  );
}
