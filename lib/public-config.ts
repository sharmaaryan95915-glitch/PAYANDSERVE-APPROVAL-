import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Department } from "./types";

const FALLBACK_DEPARTMENTS = [
  "Human Resources", "LDP / Lending", "Sales & Partnerships", "Operations", "Finance & Accounts",
  "Technology", "Customer Support", "Compliance & Legal", "Marketing", "Management",
].map((name, i) => ({ id: i + 1, name, is_active: true }));

/** Public kiosk data: active departments and the photo rule. Uses the anon key (RLS read-only). */
export async function getPublicConfig(): Promise<{ departments: Department[]; photoRequired: boolean; configured: boolean }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { departments: FALLBACK_DEPARTMENTS, photoRequired: true, configured: false };

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const [deps, settings] = await Promise.all([
    supabase.from("departments").select("id, name, is_active").eq("is_active", true).order("name"),
    supabase.from("app_settings").select("photo_required").eq("id", 1).maybeSingle(),
  ]);
  return {
    departments: (deps.data as Department[] | null) ?? [],
    photoRequired: settings.data?.photo_required ?? true,
    configured: true,
  };
}
