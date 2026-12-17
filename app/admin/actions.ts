"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { query, tx } from "@/lib/db";
import { destroySession, getAdmin } from "@/lib/auth";
import { adminEditSchema, toVisitorRow, flattenErrors } from "@/lib/validation";

type ActionResult = { ok: true; message?: string } | { ok: false; error: string; fields?: Record<string, string> };

const uuid = z.uuid();

/** Every action re-checks the session in the database before touching data. */
async function requireAdminId() {
  const admin = await getAdmin();
  if (!admin) throw new Error("Your session has ended. Sign in again.");
  return admin.id;
}

const fail = (e: unknown): ActionResult => ({ ok: false, error: e instanceof Error ? e.message : "Something went wrong." });

export async function signOut() {
  await destroySession();
  redirect("/admin/login");
}

export async function setVisitorStatus(id: string, status: "checked_in" | "checked_out"): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || !["checked_in", "checked_out"].includes(status)) return { ok: false, error: "Invalid request" };
  try {
    const adminId = await requireAdminId();
    await tx((c) => c.query("update visitors set status = $2 where id = $1", [id, status]), adminId);
    revalidatePath("/admin", "layout");
    return { ok: true, message: status === "checked_in" ? "Checked in" : "Checked out" };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteVisitor(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid request" };
  try {
    await requireAdminId();
    // Files and visit logs are removed by ON DELETE CASCADE.
    const r = await query("delete from visitors where id = $1", [id]);
    if (!r.rowCount) return { ok: false, error: "That record no longer exists." };
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Visitor deleted" };
  } catch (e) {
    return fail(e);
  }
}

export async function updateVisitor(id: string, data: Record<string, string>): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid request" };
  const parsed = adminEditSchema.safeParse(data);
  if (!parsed.success) return { ok: false, error: "Some details need fixing.", fields: flattenErrors(parsed.error) };
  try {
    const adminId = await requireAdminId();
    const row = toVisitorRow(parsed.data) as Record<string, unknown>;
    const cols = Object.keys(row); // fixed column names from toVisitorRow, never user input
    const sets = cols.map((c, i) => `${c} = $${i + 2}`).join(", ");
    await tx((c) => c.query(`update visitors set ${sets} where id = $1`, [id, ...cols.map((k) => row[k])]), adminId);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Changes saved" };
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "23514" || code === "23503") return { ok: false, error: "A value failed a database check. Review the fields and try again." };
    return fail(e);
  }
}

export async function setPhotoRequired(required: boolean): Promise<ActionResult> {
  try {
    await requireAdminId();
    await query("update app_settings set photo_required = $1, updated_at = now() where id = 1", [!!required]);
    revalidatePath("/admin/settings");
    return { ok: true, message: required ? "Photo is now required" : "Photo is now optional" };
  } catch (e) {
    return fail(e);
  }
}

export async function addDepartment(name: string): Promise<ActionResult> {
  const clean = z.string().trim().min(2).max(80).safeParse(name);
  if (!clean.success) return { ok: false, error: "Department name must be 2–80 characters." };
  try {
    await requireAdminId();
    await query("insert into departments (name) values ($1)", [clean.data]);
    revalidatePath("/admin/settings");
    return { ok: true, message: "Department added" };
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { ok: false, error: "That department already exists." };
    return fail(e);
  }
}

export async function setDepartmentActive(id: number, active: boolean): Promise<ActionResult> {
  if (!Number.isInteger(id)) return { ok: false, error: "Invalid request" };
  try {
    await requireAdminId();
    await query("update departments set is_active = $2 where id = $1", [id, !!active]);
    revalidatePath("/admin/settings");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
