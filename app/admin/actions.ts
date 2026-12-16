"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { STORAGE_BUCKET } from "@/lib/supabase/service";
import { adminEditSchema, toVisitorRow, flattenErrors } from "@/lib/validation";

type ActionResult = { ok: true; message?: string } | { ok: false; error: string; fields?: Record<string, string> };

/** Every action re-checks the session; RLS is the final gate either way. */
async function adminClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in required");
  const { data: admin } = await supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!admin) throw new Error("Not authorised");
  return supabase;
}

const uuid = z.uuid();

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function setVisitorStatus(id: string, status: "checked_in" | "checked_out"): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || !["checked_in", "checked_out"].includes(status)) return { ok: false, error: "Invalid request" };
  try {
    const supabase = await adminClient();
    const { error } = await supabase.from("visitors").update({ status }).eq("id", id);
    if (error) return { ok: false, error: "Status could not be updated." };
    revalidatePath("/admin", "layout");
    return { ok: true, message: status === "checked_in" ? "Checked in" : "Checked out" };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function deleteVisitor(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid request" };
  try {
    const supabase = await adminClient();
    const { data: row } = await supabase.from("visitors").select("photo_path, resume_path").eq("id", id).maybeSingle();
    const { error } = await supabase.from("visitors").delete().eq("id", id);
    if (error) return { ok: false, error: "The record could not be deleted." };
    const files = [row?.photo_path, row?.resume_path].filter((p): p is string => !!p);
    if (files.length) await supabase.storage.from(STORAGE_BUCKET).remove(files);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Visitor deleted" };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function updateVisitor(id: string, data: Record<string, string>): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid request" };
  const parsed = adminEditSchema.safeParse(data);
  if (!parsed.success) return { ok: false, error: "Some details need fixing.", fields: flattenErrors(parsed.error) };
  try {
    const supabase = await adminClient();
    const { error } = await supabase.from("visitors").update(toVisitorRow(parsed.data)).eq("id", id);
    if (error) return { ok: false, error: error.code === "23514" ? "A value failed a database check." : "Changes could not be saved." };
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Changes saved" };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function setPhotoRequired(required: boolean): Promise<ActionResult> {
  try {
    const supabase = await adminClient();
    const { error } = await supabase.from("app_settings").update({ photo_required: !!required, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) return { ok: false, error: "Setting could not be saved." };
    revalidatePath("/admin/settings");
    return { ok: true, message: required ? "Photo is now required" : "Photo is now optional" };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function addDepartment(name: string): Promise<ActionResult> {
  const clean = z.string().trim().min(2).max(80).safeParse(name);
  if (!clean.success) return { ok: false, error: "Department name must be 2–80 characters." };
  try {
    const supabase = await adminClient();
    const { error } = await supabase.from("departments").insert({ name: clean.data });
    if (error) return { ok: false, error: error.code === "23505" ? "That department already exists." : "Department could not be added." };
    revalidatePath("/admin/settings");
    return { ok: true, message: "Department added" };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function setDepartmentActive(id: number, active: boolean): Promise<ActionResult> {
  if (!Number.isInteger(id)) return { ok: false, error: "Invalid request" };
  try {
    const supabase = await adminClient();
    const { error } = await supabase.from("departments").update({ is_active: !!active }).eq("id", id);
    if (error) return { ok: false, error: "Department could not be updated." };
    revalidatePath("/admin/settings");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
