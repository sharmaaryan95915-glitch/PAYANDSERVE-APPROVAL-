import { notFound } from "next/navigation";
import Image from "next/image";
import { requireAdmin } from "@/lib/auth";
import { STORAGE_BUCKET } from "@/lib/supabase/service";
import { CATEGORY_MAP } from "@/lib/categories";
import { formatDateTime, formatPlainDate, formatTimeSeconds } from "@/lib/time";
import type { Visitor } from "@/lib/types";
import { PrintTrigger } from "@/components/admin/PrintTrigger";

export const metadata = { title: "Print visitor" };
export const dynamic = "force-dynamic";

export default async function PrintVisitor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("visitors").select("*, departments(name)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const v = data as Visitor;
  const cat = CATEGORY_MAP[v.category_slug];
  const photo = v.photo_path ? (await supabase.storage.from(STORAGE_BUCKET).createSignedUrl(v.photo_path, 600)).data?.signedUrl : undefined;

  const rows: [string, unknown][] = [
    ["Visitor ID", v.visitor_code], ["Category", cat?.name], ["Mobile", v.mobile], ["Email", v.email],
    ["Gender", v.gender?.replace(/_/g, " ")], ["Age", v.age], ["Address", `${v.address}, ${v.city}, ${v.state}`],
    ["Purpose", v.purpose], ["Person to meet", v.person_to_meet], ["Department", v.departments?.name],
    ["Appointment", v.appointment_status === "with_appointment" ? "With appointment" : "Without appointment"],
    ["Company / organisation", v.company_name], ["Relationship", v.relationship],
    ["Position", v.position_applied], ["Experience", v.experience_level === "experienced" ? `Experienced, ${v.experience_years ?? "?"} yrs` : v.experience_level ? "Fresher" : null],
    ["Qualification", v.qualification], ["Interview round", v.interview_round], ["Interviewer", v.interviewer_name],
    ["Business", v.business_name ? `${v.business_name} (${v.business_type ?? "—"})` : null],
    ["Loan requirement", v.loan_requirement != null ? `₹${Number(v.loan_requirement).toLocaleString("en-IN")}` : null],
    ["Business city", v.business_city], ["Reason for visit", v.visit_reason], ["Message", v.message],
    ["Arrival date", formatPlainDate(v.visit_date)], ["Arrival time", `${formatTimeSeconds(v.registered_at)} IST`],
    ["Checked in", formatDateTime(v.checked_in_at)], ["Checked out", formatDateTime(v.checked_out_at)],
    ["Status", v.status === "checked_in" ? "Inside" : "Checked out"],
  ];

  return (
    <div className="min-h-dvh bg-white">
      <div className="mx-auto max-w-3xl p-8 print:p-0">
        <div className="mb-6 flex justify-end print:hidden"><PrintTrigger /></div>
        <header className="flex items-center justify-between border-b-2 border-ink pb-4">
          <div className="flex items-center gap-3">
            <Image src="/payandserve-logo.png" alt="" width={44} height={44} />
            <div>
              <p className="font-display text-xl font-bold">Pay&amp;Serve</p>
              <p className="text-sm text-ink-soft">Visitor record</p>
            </div>
          </div>
          <p className="text-right text-sm text-ink-soft">Printed {formatDateTime(new Date())} IST</p>
        </header>
        <section className="mt-6 flex gap-6">
          <div className="h-44 w-36 shrink-0 overflow-hidden rounded-xl border border-mist-deep bg-mist">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {photo && <img src={photo} alt="" className="h-full w-full object-cover" />}
          </div>
          <div>
            <h1 className="text-3xl font-bold">{v.full_name}</h1>
            <p className="mt-1 font-mono text-lg font-semibold text-royal">{v.visitor_code}</p>
            <p className="mt-1 text-ink-soft">{cat?.name}</p>
          </div>
        </section>
        <table className="mt-6 w-full border-collapse text-sm">
          <tbody>
            {rows.filter(([, val]) => val !== null && val !== undefined && val !== "").map(([k, val]) => (
              <tr key={k} className="border-b border-mist-deep">
                <th className="w-48 py-2 pr-4 text-left font-medium text-ink-soft">{k}</th>
                <td className="py-2">{String(val)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <footer className="mt-10 grid grid-cols-2 gap-10 text-sm text-ink-soft">
          <div className="border-t border-ink pt-2">Visitor signature</div>
          <div className="border-t border-ink pt-2">Reception / security</div>
        </footer>
      </div>
    </div>
  );
}
