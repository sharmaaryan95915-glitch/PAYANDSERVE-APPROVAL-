import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileText, Pencil, Printer } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { DETAIL_SQL } from "@/lib/visitor-query";
import { CATEGORY_MAP } from "@/lib/categories";
import { formatDateTime, formatPlainDate, formatTimeSeconds } from "@/lib/time";
import type { Visitor } from "@/lib/types";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { StatusToggle } from "@/components/admin/VisitorTable";
import { DeleteVisitorButton } from "@/components/admin/DeleteVisitorButton";
import { VisitorEditForm } from "@/components/admin/VisitorEditForm";
import { visitorToForm } from "@/lib/visitor-form";

export const metadata = { title: "Visitor profile" };

const LOG_LABEL: Record<string, string> = {
  registered: "Registered at the kiosk",
  checked_in: "Checked in",
  checked_out: "Checked out",
  updated: "Details edited",
};

export default async function VisitorProfile({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const { edit } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await requireAdmin();

  const [v, logs, departments] = await Promise.all([
    one<Visitor>(`${DETAIL_SQL} where v.id = $1`, [id]),
    query<{ id: string; action: string; note: string | null; created_at: Date; by_email: string | null }>(
      `select l.id, l.action, l.note, l.created_at, a.email as by_email
         from visit_logs l left join admin_users a on a.id = l.performed_by
        where l.visitor_id = $1 order by l.created_at desc, l.id desc`,
      [id],
    ).then((r) => r.rows),
    query<{ id: number; name: string; is_active: boolean }>("select id, name, is_active from departments order by name").then((r) => r.rows),
  ]);
  if (!v) notFound();
  const cat = CATEGORY_MAP[v.category_slug];
  const photoUrl = v.has_photo ? `/api/admin/files/${v.id}/photo` : undefined;
  const resumeUrl = v.has_resume ? `/api/admin/files/${v.id}/resume` : undefined;

  const extra = cat?.extra;
  const isCareer = extra === "interview" || extra === "job-seeker";

  return (
    <>
      <Link href="/admin/visitors" className="no-print mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-royal">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Visitor history
      </Link>

      <section className="panel overflow-hidden">
        <div className="h-2" style={{ background: `linear-gradient(90deg, #2CC7EE, #2E6BF6 55%, ${cat?.accent})` }} />
        <div className="flex flex-col gap-6 p-6 md:flex-row md:items-start">
          <div className="aspect-[3/4] w-36 shrink-0 overflow-hidden rounded-2xl bg-mist-deep">
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <a href={photoUrl} target="_blank" rel="noopener"><img src={photoUrl} alt={`Photo of ${v.full_name}`} className="h-full w-full object-cover" /></a>
            ) : (
              <div className="grid h-full place-items-center font-display text-4xl font-bold text-ink-mute">{v.full_name.slice(0, 1)}</div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip" style={{ backgroundColor: cat?.tint, color: cat?.accent }}>{cat?.name}</span>
              <StatusBadge status={v.status} at={v.checked_out_at} showTime />
            </div>
            <h1 className="mt-2 text-3xl font-bold">{v.full_name}</h1>
            <p className="mt-1 font-mono text-lg font-semibold text-royal">{v.visitor_code}</p>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
              <Meta label="Arrival date" value={formatPlainDate(v.visit_date)} />
              <Meta label="Arrival time" value={`${formatTimeSeconds(v.registered_at)} IST`} />
              <Meta label="Checked in" value={formatDateTime(v.checked_in_at)} />
              <Meta label="Checked out" value={formatDateTime(v.checked_out_at)} />
            </dl>
          </div>
          <div className="no-print flex flex-wrap gap-2 md:max-w-[15rem] md:flex-col md:items-stretch">
            <StatusToggle id={v.id} status={v.status} size="md" />
            {edit ? (
              <Link href={`/admin/visitors/${v.id}`} className="btn-ghost">Cancel editing</Link>
            ) : (
              <Link href={`/admin/visitors/${v.id}?edit=1`} className="btn-ghost"><Pencil className="h-4 w-4" aria-hidden /> Edit details</Link>
            )}
            <a href={`/api/admin/export?format=csv&id=${v.id}`} className="btn-ghost"><Download className="h-4 w-4" aria-hidden /> Download record</a>
            <Link href={`/admin/print/${v.id}`} target="_blank" className="btn-ghost"><Printer className="h-4 w-4" aria-hidden /> Print details</Link>
            <DeleteVisitorButton id={v.id} name={v.full_name} redirectTo="/admin/visitors" />
          </div>
        </div>
      </section>

      {edit ? (
        <section className="panel mt-6 p-6">
          <h2 className="mb-5 text-xl font-semibold">Edit details</h2>
          <VisitorEditForm id={v.id} initial={visitorToForm(v)} departments={departments} />
        </section>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <Details title="Personal information" rows={[
              ["Mobile", v.mobile], ["Email", v.email], ["Gender", v.gender?.replace(/_/g, " ")], ["Age", v.age],
              ["Address", v.address], ["City", v.city], ["State", v.state],
            ]} />
            <Details title="Visit information" rows={[
              ["Category", cat?.name], ["Purpose", v.purpose], ["Person to meet", v.person_to_meet], ["Department", v.department_name],
              ["Appointment", v.appointment_status === "with_appointment" ? "With appointment" : "Without appointment"],
              ["Company / organisation", v.company_name], ["Relationship", v.relationship], ["Message", v.message],
            ]} />
            {isCareer && (
              <Details title={extra === "interview" ? "Interview details" : "Job search details"} rows={[
                ["Position", v.position_applied],
                ["Experience", v.experience_level === "experienced" ? `Experienced, ${v.experience_years != null ? Number(v.experience_years) : "?"} years` : v.experience_level ? "Fresher" : null],
                ["Qualification", v.qualification], ["Interview round", v.interview_round], ["Interviewer", v.interviewer_name],
              ]}>
                {resumeUrl ? (
                  <a href={resumeUrl} className="btn-ghost btn-sm mt-4"><FileText className="h-4 w-4" aria-hidden /> Download résumé</a>
                ) : (
                  <p className="mt-4 text-sm text-ink-mute">No résumé uploaded.</p>
                )}
              </Details>
            )}
            {extra === "ldp" && (
              <Details title="LDP customer details" rows={[
                ["Business name", v.business_name], ["Business type", v.business_type],
                ["Loan requirement", v.loan_requirement != null ? `₹${Number(v.loan_requirement).toLocaleString("en-IN")}` : null],
                ["Business city", v.business_city], ["Reason for visit", v.visit_reason],
              ]} />
            )}
          </div>
          <aside className="panel h-fit p-5">
            <h2 className="text-lg font-semibold">Visit log</h2>
            <ol className="mt-4 space-y-4 border-l-2 border-mist-deep pl-4">
              {logs.map((l) => (
                <li key={l.id} className="relative">
                  <span className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full bg-royal ring-4 ring-white" aria-hidden />
                  <p className="text-sm font-semibold">{LOG_LABEL[l.action] ?? l.action}</p>
                  <p className="text-xs text-ink-mute">
                    {formatDateTime(l.created_at)}
                    {l.by_email ? ` by ${l.by_email}` : ""}
                  </p>
                </li>
              ))}
            </ol>
            <p className="mt-5 border-t border-mist-deep pt-4 text-xs text-ink-mute">
              Submitted {formatDateTime(v.submitted_at)}. Last updated {formatDateTime(v.updated_at)}.
            </p>
          </aside>
        </div>
      )}
    </>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-mute">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function Details({ title, rows, children }: { title: string; rows: [string, string | number | null | undefined][]; children?: React.ReactNode }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== "");
  return (
    <section className="panel p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {shown.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-ink-mute">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}
