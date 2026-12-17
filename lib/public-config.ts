import "server-only";
import { isDbConfigured, one, query } from "./db";
import type { Department } from "./types";

const FALLBACK_DEPARTMENTS = [
  "Human Resources", "LDP / Lending", "Sales & Partnerships", "Operations", "Finance & Accounts",
  "Technology", "Customer Support", "Compliance & Legal", "Marketing", "Management",
].map((name, i) => ({ id: i + 1, name, is_active: true }));

/** Kiosk data: active departments and the photo rule. */
export async function getPublicConfig(): Promise<{ departments: Department[]; photoRequired: boolean; configured: boolean }> {
  if (!isDbConfigured()) return { departments: FALLBACK_DEPARTMENTS, photoRequired: true, configured: false };
  const [deps, settings] = await Promise.all([
    query<Department>("select id, name, is_active from departments where is_active order by name"),
    one<{ photo_required: boolean }>("select photo_required from app_settings where id = 1"),
  ]);
  return { departments: deps.rows, photoRequired: settings?.photo_required ?? true, configured: true };
}
