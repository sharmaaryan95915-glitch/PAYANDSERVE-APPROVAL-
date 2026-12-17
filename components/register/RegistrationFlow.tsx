"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Check, FileText, Loader2, Pencil, Upload } from "lucide-react";
import { CATEGORY_MAP, INDIAN_STATES, type CategorySlug } from "@/lib/categories";
import { visitorSchema, RESUME_TYPES, MAX_FILE_BYTES } from "@/lib/validation";
import type { Department, RegistrationResult } from "@/lib/types";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Logo } from "@/components/Logo";
import { LiveClock } from "@/components/LiveClock";
import { TextField, TextArea, SelectField, Segmented } from "@/components/ui/fields";
import { PhotoCapture, type CapturedPhoto } from "./PhotoCapture";
import { SuccessScreen } from "./SuccessScreen";

type Form = Record<string, string>;

const STEPS = [
  { key: "personal", title: "About you", fields: ["fullName", "mobile", "email", "gender", "age", "address", "city", "state"] },
  {
    key: "visit",
    title: "Your visit",
    fields: [
      "purpose", "personToMeet", "departmentId", "appointmentStatus", "message", "companyName", "relationship",
      "positionApplied", "experienceLevel", "experienceYears", "qualification", "interviewRound", "interviewerName",
      "businessName", "businessType", "loanRequirement", "businessCity", "visitReason", "resume",
    ],
  },
  { key: "photo", title: "Photograph", fields: ["photo"] },
  { key: "review", title: "Review & check in", fields: [] },
] as const;

const QUALIFICATIONS = ["10th", "12th", "Diploma", "B.A.", "B.Com", "B.Sc", "BBA", "BCA", "B.Tech / B.E.", "M.Com", "MBA", "MCA", "M.Tech", "CA / CS", "Other"];
const ROUNDS = ["First round", "Second round", "Technical round", "HR round", "Final round"];
const BUSINESS_TYPES = ["Retail / Kirana store", "Proprietorship", "Partnership firm", "Private limited", "Services", "Manufacturing", "Trading / Wholesale", "Agriculture", "Other"];
const RELATIONSHIPS = ["Family", "Friend", "Relative", "Other"];
const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

export function RegistrationFlow({
  category,
  departments,
  photoRequired,
  configured,
}: {
  category: CategorySlug;
  departments: Department[];
  photoRequired: boolean;
  configured: boolean;
}) {
  const meta = CATEGORY_MAP[category];
  const defaultDept = departments.find((d) => d.name === meta.defaultDepartment);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(() => ({
    category,
    purpose: meta.defaultPurpose,
    departmentId: defaultDept ? String(defaultDept.id) : "",
    appointmentStatus: category === "interview" ? "with_appointment" : "",
    state: "",
  }));
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [resume, setResume] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const [consent, setConsent] = useState(false);
  const submissionKey = useRef<string>("");
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    submissionKey.current = crypto.randomUUID();
  }, []);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [k]: value }));
    if (errors[k]) setErrors(({ [k]: _, ...rest }) => rest);
  };
  const setValue = (k: string, value: string) => {
    setForm((f) => ({ ...f, [k]: value }));
    if (errors[k]) setErrors(({ [k]: _, ...rest }) => rest);
  };

  const deptOptions = useMemo(() => departments.map((d) => ({ value: String(d.id), label: d.name })), [departments]);
  const extra = meta.extra;
  const isCareer = extra === "interview" || extra === "job-seeker";

  /** Validates the whole form but reports only the fields on the given step. */
  function validateStep(index: number) {
    const fields = STEPS[index].fields as readonly string[];
    const next: Record<string, string> = {};
    const parsed = visitorSchema.safeParse(form);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        if (fields.includes(key) && !next[key]) next[key] = issue.message;
      }
    }
    if (fields.includes("photo") && photoRequired && !photo) next.photo = "Take or upload a photograph to continue";
    if (fields.includes("resume") && resume) {
      if (resume.size > MAX_FILE_BYTES) next.resume = "Résumé must be under 5 MB";
      else if (resume.type && !RESUME_TYPES.includes(resume.type)) next.resume = "Upload a PDF or Word document";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  const go = (to: number) => {
    setStep(to);
    setSubmitError(null);
    requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      panelRef.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus({ preventScroll: true });
    });
  };

  const next = () => {
    if (validateStep(step)) go(step + 1);
  };

  async function submit() {
    if (submitting || result) return; // guards double taps
    for (let i = 0; i < 3; i++) {
      if (!validateStep(i)) {
        go(i);
        return;
      }
    }
    if (!consent) {
      setSubmitError("Tick the consent box to check in.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const body = new FormData();
      body.set("submissionKey", submissionKey.current);
      body.set("data", JSON.stringify(form));
      body.set("website", "");
      if (photo) body.set("photo", new File([photo.blob], "photo.jpg", { type: "image/jpeg" }));
      if (resume && isCareer) body.set("resume", resume);
      const res = await fetch("/api/visitors", { method: "POST", body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.fields) {
          setErrors(json.fields);
          const firstStep = STEPS.findIndex((s) => (s.fields as readonly string[]).some((f) => json.fields[f]));
          if (firstStep >= 0) go(firstStep);
        }
        setSubmitError(json.error ?? "Something went wrong. Please try again.");
        return;
      }
      setResult({ ...(json as RegistrationResult), photoDataUrl: photo?.url });
      window.scrollTo({ top: 0 });
    } catch {
      setSubmitError("You appear to be offline. Check the connection and try again — your details are still here.");
    } finally {
      setSubmitting(false);
    }
  }

  if (result) return <SuccessScreen result={result} />;

  const deptName = departments.find((d) => String(d.id) === form.departmentId)?.name;

  return (
    <div className="min-h-dvh bg-mist">
      <header className="sticky top-0 z-20 border-b border-mist-deep/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <Logo size={34} />
          <div className="hidden text-sm text-ink-soft sm:block">
            <LiveClock compact />
          </div>
          <Link href="/" className="btn-ghost btn-sm">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Change<span className="hidden sm:inline"> visitor type</span>
          </Link>
        </div>
        {/* Mobile progress */}
        <div className="h-1 bg-mist-deep lg:hidden">
          <div className="h-full transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%`, backgroundColor: meta.accent }} />
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[300px_1fr] lg:py-10">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl p-5" style={{ backgroundColor: meta.tint }}>
            <span className="grid h-11 w-11 place-items-center rounded-2xl text-white" style={{ backgroundColor: meta.accent }}>
              <CategoryIcon slug={category} className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <p className="mt-3 font-display text-lg font-semibold leading-snug">{meta.name}</p>
            <p className="mt-1 text-sm text-ink-soft">{meta.blurb}</p>
          </div>
          <ol className="mt-5 hidden space-y-1 lg:block" aria-label="Registration steps">
            {STEPS.map((s, i) => {
              const done = i < step;
              const current = i === step;
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    disabled={i > step}
                    onClick={() => go(i)}
                    aria-current={current ? "step" : undefined}
                    className={clsx(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] transition",
                      current ? "bg-white font-semibold text-ink shadow-sm" : "text-ink-soft enabled:hover:bg-white/60",
                    )}
                  >
                    <span
                      className={clsx(
                        "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                        done ? "text-white" : current ? "text-white" : "bg-mist-deep text-ink-mute",
                      )}
                      style={done || current ? { backgroundColor: meta.accent } : undefined}
                    >
                      {done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
                    </span>
                    {s.title}
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>

        <div ref={panelRef} className="scroll-mt-24">
          <div className="panel p-5 shadow-lift sm:p-8">
            <p className="text-sm font-medium text-ink-mute">
              Step {step + 1} of {STEPS.length}
            </p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{STEPS[step].title}</h1>

            {!configured && (
              <p className="mt-4 rounded-xl bg-marigold/15 px-4 py-3 text-sm text-ink">
                Preview mode: no database is connected yet, so submissions won’t be saved. Set <code>DATABASE_URL</code> on the server.
              </p>
            )}

            <div className="mt-6">
              {step === 0 && (
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField label="Full name" autoComplete="name" value={form.fullName ?? ""} onChange={set("fullName")} error={errors.fullName} className="sm:col-span-2" placeholder="As on your ID card" />
                  <TextField label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={16} value={form.mobile ?? ""} onChange={set("mobile")} error={errors.mobile} placeholder="98765 43210" />
                  <TextField label="Email address" type="email" autoComplete="email" optional value={form.email ?? ""} onChange={set("email")} error={errors.email} placeholder="name@example.com" />
                  <Segmented label="Gender" name="gender" optional value={form.gender ?? ""} onChange={(v) => setValue("gender", v)} options={GENDERS} accent={meta.accent} />
                  <TextField label="Age" type="number" inputMode="numeric" min={10} max={120} optional value={form.age ?? ""} onChange={set("age")} error={errors.age} className="sm:max-w-[10rem]" />
                  <TextArea label="Complete address" autoComplete="street-address" rows={2} value={form.address ?? ""} onChange={set("address")} error={errors.address} className="sm:col-span-2" placeholder="House / flat, street, area, PIN code" />
                  <TextField label="City" autoComplete="address-level2" value={form.city ?? ""} onChange={set("city")} error={errors.city} />
                  <SelectField label="State" autoComplete="address-level1" value={form.state ?? ""} onChange={set("state")} error={errors.state} options={INDIAN_STATES.map((s) => ({ value: s, label: s }))} placeholder="Choose state" />
                </div>
              )}

              {step === 1 && (
                <div className="space-y-8">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <TextField label="Purpose of visit" value={form.purpose ?? ""} onChange={set("purpose")} error={errors.purpose} placeholder="What brings you in today?" />
                      {meta.purposes.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {meta.purposes.map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setValue("purpose", p)}
                              className={clsx(
                                "rounded-full border px-3 py-1 text-sm transition",
                                form.purpose === p ? "border-transparent text-white" : "border-mist-deep bg-white text-ink-soft hover:border-ink/25",
                              )}
                              style={form.purpose === p ? { backgroundColor: meta.accent } : undefined}
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <TextField label="Person you’re here to meet" value={form.personToMeet ?? ""} onChange={set("personToMeet")} error={errors.personToMeet} placeholder="Name of the employee" />
                    <SelectField label="Department" value={form.departmentId ?? ""} onChange={set("departmentId")} error={errors.departmentId} options={deptOptions} placeholder="Choose department" />
                    <Segmented
                      className="sm:col-span-2"
                      label="Do you have an appointment?"
                      name="appointmentStatus"
                      value={form.appointmentStatus ?? ""}
                      onChange={(v) => setValue("appointmentStatus", v)}
                      error={errors.appointmentStatus}
                      accent={meta.accent}
                      options={[
                        { value: "with_appointment", label: "Yes, I have an appointment" },
                        { value: "without_appointment", label: "No appointment" },
                      ]}
                    />
                  </div>

                  {extra === "organisation" && (
                    <ExtraBlock title={category === "business-partner" ? "Your company" : "Your organisation"} accent={meta.accent}>
                      <TextField label={category === "business-partner" ? "Company name" : "Company / agency"} value={form.companyName ?? ""} onChange={set("companyName")} error={errors.companyName} className="sm:col-span-2" />
                    </ExtraBlock>
                  )}

                  {extra === "employee-guest" && (
                    <ExtraBlock title="About your host" accent={meta.accent}>
                      <Segmented label="Your relationship to the employee" name="relationship" value={form.relationship ?? ""} onChange={(v) => setValue("relationship", v)} error={errors.relationship} options={RELATIONSHIPS.map((r) => ({ value: r, label: r }))} accent={meta.accent} className="sm:col-span-2" />
                    </ExtraBlock>
                  )}

                  {isCareer && (
                    <ExtraBlock title={extra === "interview" ? "Interview details" : "What you’re looking for"} accent={meta.accent}>
                      <TextField label={extra === "interview" ? "Position applied for" : "Role you’re interested in"} value={form.positionApplied ?? ""} onChange={set("positionApplied")} error={errors.positionApplied} placeholder="e.g. Relationship Manager" />
                      <SelectField label="Highest qualification" value={form.qualification ?? ""} onChange={set("qualification")} error={errors.qualification} options={QUALIFICATIONS.map((q) => ({ value: q, label: q }))} />
                      <Segmented label="Experience" name="experienceLevel" value={form.experienceLevel ?? ""} onChange={(v) => setValue("experienceLevel", v)} error={errors.experienceLevel} accent={meta.accent} options={[{ value: "fresher", label: "Fresher" }, { value: "experienced", label: "Experienced" }]} />
                      {form.experienceLevel === "experienced" ? (
                        <TextField label="Years of experience" type="number" inputMode="decimal" min={0} max={50} step={0.5} value={form.experienceYears ?? ""} onChange={set("experienceYears")} error={errors.experienceYears} />
                      ) : (
                        <div className="hidden sm:block" />
                      )}
                      {extra === "interview" && (
                        <>
                          <SelectField label="Interview round" value={form.interviewRound ?? ""} onChange={set("interviewRound")} error={errors.interviewRound} options={ROUNDS.map((r) => ({ value: r, label: r }))} />
                          <TextField label="Interviewer’s name" optional value={form.interviewerName ?? ""} onChange={set("interviewerName")} error={errors.interviewerName} hint="If you know who is interviewing you" />
                        </>
                      )}
                      <ResumeInput file={resume} onChange={(f) => { setResume(f); setErrors(({ resume: _, ...r }) => r); }} error={errors.resume} />
                    </ExtraBlock>
                  )}

                  {extra === "ldp" && (
                    <ExtraBlock title="Business details" accent={meta.accent}>
                      <TextField label="Business name" value={form.businessName ?? ""} onChange={set("businessName")} error={errors.businessName} />
                      <SelectField label="Business type" value={form.businessType ?? ""} onChange={set("businessType")} error={errors.businessType} options={BUSINESS_TYPES.map((b) => ({ value: b, label: b }))} />
                      <TextField label="Loan requirement (₹)" optional type="text" inputMode="numeric" value={form.loanRequirement ?? ""} onChange={set("loanRequirement")} error={errors.loanRequirement} placeholder="e.g. 5,00,000" />
                      <TextField label="Business city" value={form.businessCity ?? ""} onChange={set("businessCity")} error={errors.businessCity} placeholder={form.city || ""} />
                      <TextArea label="Reason for visit" rows={2} value={form.visitReason ?? ""} onChange={set("visitReason")} error={errors.visitReason} className="sm:col-span-2" />
                    </ExtraBlock>
                  )}

                  <TextArea label="Anything else we should know?" optional value={form.message ?? ""} onChange={set("message")} error={errors.message} placeholder="Accessibility needs, documents you’re carrying, etc." />
                </div>
              )}

              {step === 2 && (
                <div>
                  <p className="mb-5 max-w-prose text-ink-soft">
                    {photoRequired
                      ? "We need a clear photo of your face for your visitor pass. Use the camera, or upload a recent photo."
                      : "A photo helps reception recognise you. You can skip this step if you prefer."}
                  </p>
                  <PhotoCapture value={photo} onChange={(p) => { setPhoto(p); setErrors(({ photo: _, ...r }) => r); }} error={errors.photo} />
                </div>
              )}

              {step === 3 && (
                <div className="space-y-6">
                  <div className="grid gap-6 sm:grid-cols-[160px_1fr]">
                    <div className="aspect-[3/4] w-40 overflow-hidden rounded-2xl bg-mist-deep">
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photo.url} alt="Your photograph" className="h-full w-full object-cover" />
                      ) : (
                        <div className="grid h-full place-items-center text-sm text-ink-mute">No photo</div>
                      )}
                    </div>
                    <div className="space-y-5">
                      <ReviewGroup title="About you" onEdit={() => go(0)} rows={[
                        ["Name", form.fullName], ["Mobile", form.mobile], ["Email", form.email],
                        ["Gender", GENDERS.find((g) => g.value === form.gender)?.label], ["Age", form.age],
                        ["Address", [form.address, form.city, form.state].filter(Boolean).join(", ")],
                      ]} />
                      <ReviewGroup title="Your visit" onEdit={() => go(1)} rows={[
                        ["Purpose", form.purpose], ["Meeting", form.personToMeet], ["Department", deptName],
                        ["Appointment", form.appointmentStatus === "with_appointment" ? "Yes" : form.appointmentStatus ? "No" : undefined],
                        ["Company", extra === "organisation" ? form.companyName : undefined],
                        ["Relationship", extra === "employee-guest" ? form.relationship : undefined],
                        ["Position", isCareer ? form.positionApplied : undefined],
                        ["Experience", isCareer ? (form.experienceLevel === "experienced" ? `${form.experienceYears} yrs` : form.experienceLevel ? "Fresher" : undefined) : undefined],
                        ["Qualification", isCareer ? form.qualification : undefined],
                        ["Round", extra === "interview" ? form.interviewRound : undefined],
                        ["Interviewer", extra === "interview" ? form.interviewerName : undefined],
                        ["Résumé", isCareer ? resume?.name : undefined],
                        ["Business", extra === "ldp" ? [form.businessName, form.businessType].filter(Boolean).join(" — ") : undefined],
                        ["Loan", extra === "ldp" && form.loanRequirement ? `₹${form.loanRequirement}` : undefined],
                        ["Business city", extra === "ldp" ? form.businessCity : undefined],
                        ["Reason", extra === "ldp" ? form.visitReason : undefined],
                        ["Note", form.message],
                      ]} />
                    </div>
                  </div>
                  <p className="rounded-xl bg-mist px-4 py-3 text-sm text-ink-soft">
                    Your check-in date and time are recorded automatically in Indian Standard Time when you press “Check in”.
                  </p>
                  <label className="flex cursor-pointer items-start gap-3 text-[15px]">
                    <input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setSubmitError(null); }} className="mt-1 h-5 w-5 rounded accent-royal" />
                    <span>I confirm these details are correct and agree that Pay&amp;Serve may store them and my photo for office security.</span>
                  </label>
                </div>
              )}
            </div>

            {/* Honeypot (hidden from people and assistive tech) */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

            {submitError && (
              <p role="alert" className="mt-6 rounded-xl bg-coral/10 px-4 py-3 text-sm font-medium text-coral">
                {submitError}
              </p>
            )}

            <div className="mt-8 flex flex-col-reverse gap-3 border-t border-mist-deep pt-6 sm:flex-row sm:items-center sm:justify-between">
              {step > 0 ? (
                <button type="button" onClick={() => go(step - 1)} className="btn-ghost" disabled={submitting}>
                  <ArrowLeft className="h-4 w-4" aria-hidden /> Back
                </button>
              ) : (
                <span />
              )}
              {step < STEPS.length - 1 ? (
                <button type="button" onClick={next} className="btn-primary sm:min-w-48">
                  {step === 2 && !photo && !photoRequired ? "Skip photo" : "Continue"} <ArrowRight className="h-4 w-4" aria-hidden />
                </button>
              ) : (
                <button type="button" onClick={submit} disabled={submitting} className="btn-primary sm:min-w-56" style={{ backgroundColor: meta.accent }}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Checking you in…
                    </>
                  ) : (
                    <>
                      <Check className="h-5 w-5" aria-hidden /> Check in
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExtraBlock({ title, accent, children }: { title: string; accent: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border-l-4 bg-mist/60 p-5" style={{ borderColor: accent }}>
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function ResumeInput({ file, onChange, error }: { file: File | null; onChange: (f: File | null) => void; error?: string }) {
  return (
    <div className="sm:col-span-2">
      <span className="field-label">
        Résumé <span className="font-normal text-ink-mute">(optional — PDF or Word, up to 5 MB)</span>
      </span>
      <label
        className={clsx(
          "flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed bg-white px-4 py-4 transition hover:border-royal/50 has-[:focus-visible]:shadow-ring",
          error ? "border-coral" : "border-mist-deep",
        )}
      >
        {file ? <FileText className="h-6 w-6 text-royal" aria-hidden /> : <Upload className="h-6 w-6 text-ink-mute" aria-hidden />}
        <span className="min-w-0 flex-1 truncate text-[15px]">{file ? file.name : "Choose a file to upload"}</span>
        {file && (
          <button type="button" className="text-sm font-semibold text-coral" onClick={(e) => { e.preventDefault(); onChange(null); }}>
            Remove
          </button>
        )}
        <input
          type="file"
          className="sr-only"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        />
      </label>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

function ReviewGroup({ title, rows, onEdit }: { title: string; rows: [string, string | undefined][]; onEdit: () => void }) {
  const shown = rows.filter(([, v]) => v);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 text-sm font-semibold text-royal hover:underline">
          <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
        </button>
      </div>
      <dl className="grid grid-cols-[7.5rem_1fr] gap-x-4 gap-y-1.5 text-[15px]">
        {shown.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-mute">{k}</dt>
            <dd className="break-words text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
