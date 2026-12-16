export type CategorySlug =
  | "interview"
  | "ldp-customer"
  | "interviewer-hr"
  | "business-partner"
  | "general"
  | "job-seeker"
  | "employee-guest"
  | "other";

/** Which extra block of questions a category adds to the base form. */
export type ExtraSection = "interview" | "job-seeker" | "ldp" | "organisation" | "employee-guest" | null;

export interface CategoryMeta {
  slug: CategorySlug;
  name: string;
  short: string;
  blurb: string;
  /** Tile colours: background tint, ink and solid accent. */
  tint: string;
  accent: string;
  extra: ExtraSection;
  defaultPurpose: string;
  defaultDepartment?: string;
  purposes: string[];
}

export const CATEGORIES: CategoryMeta[] = [
  {
    slug: "interview",
    name: "Job Applicant / Interview Candidate",
    short: "Interview",
    blurb: "You have an interview scheduled with us today.",
    tint: "#E4F0FF",
    accent: "#2E6BF6",
    extra: "interview",
    defaultPurpose: "Job interview",
    defaultDepartment: "Human Resources",
    purposes: ["Job interview", "Document verification", "Offer discussion", "Joining formalities"],
  },
  {
    slug: "ldp-customer",
    name: "LDP Customer",
    short: "LDP customer",
    blurb: "Loans, credit lines and business support.",
    tint: "#DFF7F0",
    accent: "#0E9F74",
    extra: "ldp",
    defaultPurpose: "Loan enquiry",
    defaultDepartment: "LDP / Lending",
    purposes: ["Loan enquiry", "Document submission", "Disbursement follow-up", "Repayment / EMI query", "Account support"],
  },
  {
    slug: "interviewer-hr",
    name: "Interviewer / HR Visitor",
    short: "Interviewer / HR",
    blurb: "Panelists, recruiters and HR partners.",
    tint: "#EEE8FF",
    accent: "#6C4BF0",
    extra: "organisation",
    defaultPurpose: "Interview panel",
    defaultDepartment: "Human Resources",
    purposes: ["Interview panel", "Recruitment drive", "HR audit / review", "Campus hiring"],
  },
  {
    slug: "business-partner",
    name: "Business Partner",
    short: "Business partner",
    blurb: "Partners, merchants, vendors and distributors.",
    tint: "#FFF1D6",
    accent: "#D98A00",
    extra: "organisation",
    defaultPurpose: "Partnership meeting",
    defaultDepartment: "Sales & Partnerships",
    purposes: ["Partnership meeting", "Product demo", "Contract / agreement", "Vendor visit", "Settlement discussion"],
  },
  {
    slug: "general",
    name: "General Visitor",
    short: "General visitor",
    blurb: "A planned visit or a meeting with our team.",
    tint: "#DDF5FC",
    accent: "#0FA3C9",
    extra: null,
    defaultPurpose: "Meeting",
    purposes: ["Meeting", "Delivery / courier", "Maintenance / service", "Official visit"],
  },
  {
    slug: "job-seeker",
    name: "Job Seeker",
    short: "Job seeker",
    blurb: "Walk in to explore openings and drop your résumé.",
    tint: "#FFE6EC",
    accent: "#E0456B",
    extra: "job-seeker",
    defaultPurpose: "Walk-in job enquiry",
    defaultDepartment: "Human Resources",
    purposes: ["Walk-in job enquiry", "Résumé drop", "Internship enquiry"],
  },
  {
    slug: "employee-guest",
    name: "Employee Guest",
    short: "Employee guest",
    blurb: "Family or friends visiting someone who works here.",
    tint: "#E7F6DF",
    accent: "#4A9F2A",
    extra: "employee-guest",
    defaultPurpose: "Personal visit",
    purposes: ["Personal visit", "Lunch / break", "Dropping something off"],
  },
  {
    slug: "other",
    name: "Other",
    short: "Other",
    blurb: "Not sure which one fits? Start here.",
    tint: "#ECEFF5",
    accent: "#56627D",
    extra: null,
    defaultPurpose: "",
    purposes: [],
  },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c])) as Record<CategorySlug, CategoryMeta>;

export function isCategorySlug(value: string): value is CategorySlug {
  return value in CATEGORY_MAP;
}

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana",
  "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];
