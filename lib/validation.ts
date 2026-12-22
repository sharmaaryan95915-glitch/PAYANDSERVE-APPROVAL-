import { z } from "zod";
import { CATEGORIES, CATEGORY_MAP, type CategorySlug } from "./categories";

const slugs = CATEGORIES.map((c) => c.slug) as [CategorySlug, ...CategorySlug[]];

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
const required = (label: string, max = 200) => z.string().trim().min(1, `${label} is required`).max(max);

const optionalNumber = (min: number, max: number, label: string) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v, ctx) => {
      if (v === undefined || v === "") return null;
      const n = typeof v === "number" ? v : Number(String(v).replace(/[,\s₹]/g, ""));
      if (!Number.isFinite(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: `${label} must be between ${min} and ${max}` });
        return z.NEVER;
      }
      return n;
    });

/** Fields shared by every visitor category. */
export const baseVisitorSchema = z.object({
  category: z.enum(slugs),
  fullName: required("Full name", 120).min(2, "Enter your full name").regex(/^[\p{L} .'-]+$/u, "Use letters only"),
  mobile: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, ""))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number")),
  email: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => (v ? v.toLowerCase() : null))
    .refine((v) => v === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Enter a valid email address"),
  gender: z
    .enum(["male", "female", "other", "prefer_not_to_say", ""])
    .optional()
    .transform((v) => (v ? v : null)),
  age: optionalNumber(10, 120, "Age"),
  address: required("Address", 400),
  city: required("City", 80),
  state: required("State", 80),

  purpose: required("Purpose of visit", 160),
  personToMeet: required("Person to meet", 120),
  departmentId: z.coerce.number().int().positive("Choose a department"),
  appointmentStatus: z.enum(["with_appointment", "without_appointment"], { message: "Tell us if you have an appointment" }),
  message: optionalText(1000),

  companyName: optionalText(160),
  relationship: optionalText(80),

  positionApplied: optionalText(120),
  experienceLevel: z
    .enum(["fresher", "experienced", ""])
    .optional()
    .transform((v) => (v ? v : null)),
  experienceYears: optionalNumber(0, 50, "Years of experience"),
  qualification: optionalText(120),
  interviewRound: optionalText(60),
  interviewerName: optionalText(120),

  businessName: optionalText(160),
  businessType: optionalText(80),
  loanRequirement: optionalNumber(0, 100_000_000, "Loan requirement"),
  businessCity: optionalText(80),
  visitReason: optionalText(400),
});

/** Category-specific rules layered on top of the base schema. */
export const visitorSchema = baseVisitorSchema.superRefine((v, ctx) => {
  const need = (field: keyof typeof v, message: string) => {
    if (!v[field]) ctx.addIssue({ code: "custom", path: [field], message });
  };
  switch (v.category) {
    case "interview":
      need("positionApplied", "Position applied for is required");
      need("experienceLevel", "Choose fresher or experienced");
      need("qualification", "Qualification is required");
      need("interviewRound", "Interview round is required");
      break;
    case "job-seeker":
      need("positionApplied", "Tell us the role you are looking for");
      need("experienceLevel", "Choose fresher or experienced");
      need("qualification", "Qualification is required");
      break;
    case "ldp-customer":
      need("businessName", "Business name is required");
      need("businessType", "Business type is required");
      need("businessCity", "Business city is required");
      need("visitReason", "Reason for visit is required");
      break;
    case "interviewer-hr":
    case "business-partner":
      need("companyName", "Company or organisation is required");
      break;
    case "employee-guest":
      need("relationship", "Relationship is required");
      break;
  }
  if (v.experienceLevel === "experienced" && v.experienceYears === null && (v.category === "interview" || v.category === "job-seeker")) {
    ctx.addIssue({ code: "custom", path: ["experienceYears"], message: "Years of experience is required" });
  }
});

export type VisitorInput = z.input<typeof baseVisitorSchema>;
export type VisitorParsed = z.output<typeof baseVisitorSchema>;

/** Admin edit form: same rules, but category can change and nothing is required for the extras. */
export const adminEditSchema = baseVisitorSchema;

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const RESUME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
// 3 MB keeps photo + résumé under the 4.5 MB request limit of serverless hosts (Vercel).
export const MAX_FILE_BYTES = 3 * 1024 * 1024;

/** Maps parsed form data to database column names. */
export function toVisitorRow(v: VisitorParsed) {
  const extra = CATEGORY_MAP[v.category].extra;
  const isCareer = extra === "interview" || extra === "job-seeker";
  const isLdp = extra === "ldp";
  const row = {
    category_slug: v.category,
    full_name: v.fullName,
    mobile: v.mobile,
    email: v.email,
    gender: v.gender,
    age: v.age,
    address: v.address,
    city: v.city,
    state: v.state,
    purpose: v.purpose,
    person_to_meet: v.personToMeet,
    department_id: v.departmentId,
    appointment_status: v.appointmentStatus,
    message: v.message,
    company_name: v.companyName,
    relationship: v.relationship,
    position_applied: v.positionApplied,
    experience_level: v.experienceLevel,
    experience_years: v.experienceLevel === "experienced" ? v.experienceYears : null,
    qualification: v.qualification,
    interview_round: v.interviewRound,
    interviewer_name: v.interviewerName,
    business_name: v.businessName,
    business_type: v.businessType,
    loan_requirement: v.loanRequirement,
    business_city: v.businessCity,
    visit_reason: v.visitReason,
  };
  // Drop answers that do not belong to the chosen category.
  if (extra !== "organisation") row.company_name = null;
  if (extra !== "employee-guest") row.relationship = null;
  if (!isCareer) {
    row.position_applied = row.experience_level = row.qualification = null;
    row.experience_years = null;
  }
  if (extra !== "interview") row.interview_round = row.interviewer_name = null;
  if (!isLdp) {
    row.business_name = row.business_type = row.business_city = row.visit_reason = null;
    row.loan_requirement = null;
  }
  return row;
}

export function flattenErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

