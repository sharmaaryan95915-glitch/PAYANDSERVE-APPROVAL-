import type { CategorySlug } from "./categories";

export type VisitorStatus = "checked_in" | "checked_out";

export interface Visitor {
  id: string;
  visitor_code: string;
  category_slug: CategorySlug;
  full_name: string;
  mobile: string;
  email: string | null;
  gender: string | null;
  age: number | null;
  address: string;
  city: string;
  state: string;
  purpose: string;
  person_to_meet: string;
  department_id: number | null;
  appointment_status: "with_appointment" | "without_appointment";
  message: string | null;
  company_name: string | null;
  relationship: string | null;
  position_applied: string | null;
  experience_level: "fresher" | "experienced" | null;
  experience_years: number | null;
  qualification: string | null;
  interview_round: string | null;
  interviewer_name: string | null;
  resume_path: string | null;
  business_name: string | null;
  business_type: string | null;
  loan_requirement: number | null;
  business_city: string | null;
  visit_reason: string | null;
  photo_path: string | null;
  status: VisitorStatus;
  visit_date: string;
  registered_at: string;
  submitted_at: string;
  checked_in_at: string | null;
  checked_out_at: string | null;
  updated_at: string;
  departments?: { name: string } | null;
}

export interface Department {
  id: number;
  name: string;
  is_active: boolean;
}

export interface RegistrationResult {
  visitorCode: string;
  fullName: string;
  category: CategorySlug;
  personToMeet: string;
  department: string | null;
  registeredAt: string;
  photoDataUrl?: string;
}
