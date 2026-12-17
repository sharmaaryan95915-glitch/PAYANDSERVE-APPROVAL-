import type { Visitor } from "./types";

/** Maps a database row to the string-based form used by the edit screen. */
export function visitorToForm(v: Visitor): Record<string, string> {
  const s = (x: unknown) => (x === null || x === undefined ? "" : String(x));
  return {
    category: v.category_slug,
    fullName: v.full_name,
    mobile: v.mobile,
    email: s(v.email),
    gender: s(v.gender),
    age: s(v.age),
    address: v.address,
    city: v.city,
    state: v.state,
    purpose: v.purpose,
    personToMeet: v.person_to_meet,
    departmentId: s(v.department_id),
    appointmentStatus: v.appointment_status,
    message: s(v.message),
    companyName: s(v.company_name),
    relationship: s(v.relationship),
    positionApplied: s(v.position_applied),
    experienceLevel: s(v.experience_level),
    experienceYears: v.experience_years != null ? String(Number(v.experience_years)) : "",
    qualification: s(v.qualification),
    interviewRound: s(v.interview_round),
    interviewerName: s(v.interviewer_name),
    businessName: s(v.business_name),
    businessType: s(v.business_type),
    loanRequirement: v.loan_requirement != null ? String(Number(v.loan_requirement)) : "",
    businessCity: s(v.business_city),
    visitReason: s(v.visit_reason),
  };
}
