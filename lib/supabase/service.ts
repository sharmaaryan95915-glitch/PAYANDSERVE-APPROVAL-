import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Service-role client. Bypasses RLS, so it is used ONLY inside server code
 * after input has been validated (visitor self-registration). The key is never
 * shipped to the browser because this module is marked server-only.
 */
export function createServiceClient() {
  return createClient(env.supabaseUrl(), env.serviceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const STORAGE_BUCKET = "visitor-files";
