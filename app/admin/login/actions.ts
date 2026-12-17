"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { one } from "@/lib/db";
import { createSession, getAdmin } from "@/lib/auth";
import { verifyPassword, DUMMY_HASH } from "@/lib/password";
import { rateLimit } from "@/lib/rate-limit";

export async function login(_: { error: string | null }, form: FormData): Promise<{ error: string | null }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 160);
  const password = String(form.get("password") ?? "").slice(0, 200);
  const nextRaw = String(form.get("next") ?? "/admin");
  const next = nextRaw.startsWith("/admin") && !nextRaw.startsWith("//") ? nextRaw : "/admin";
  if (!email || !password) return { error: "Enter your email and password." };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`login-ip:${ip}`, 10, 15 * 60_000) || !rateLimit(`login-email:${email}`, 8, 15 * 60_000)) {
    return { error: "Too many sign-in attempts. Wait 15 minutes and try again." };
  }

  let admin: { id: string; password_hash: string } | null;
  try {
    admin = await one<{ id: string; password_hash: string }>("select id, password_hash from admin_users where email = $1", [email]);
  } catch {
    return { error: "Sign-in is unavailable because the database isn’t connected." };
  }
  // Always run the hash so response time doesn't reveal whether the email exists.
  const ok = await verifyPassword(password, admin?.password_hash ?? DUMMY_HASH);
  if (!admin || !ok) return { error: "That email and password don’t match. Check them and try again." };

  await createSession(admin.id);
  redirect(next);
}

export async function alreadySignedIn() {
  return Boolean(await getAdmin().catch(() => null));
}
