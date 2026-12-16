import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Resolves the signed-in admin or redirects. RLS still guards every query. */
export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: admin } = await supabase.from("admin_users").select("user_id, email, full_name, role").eq("user_id", user.id).maybeSingle();
  if (!admin) redirect("/admin/login?error=not-admin");
  return { supabase, user, admin };
}

/** Same check for route handlers: returns null instead of redirecting. */
export async function getAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: admin } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  return admin ? { supabase, user } : null;
}
