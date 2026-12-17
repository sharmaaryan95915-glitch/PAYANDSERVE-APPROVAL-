import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { one, query } from "@/lib/db";

export const SESSION_COOKIE = "ps_admin_session";
const SESSION_HOURS = 12;

export interface Admin {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
}

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/** Creates a server-side session and sets an httpOnly cookie holding a random token. */
export async function createSession(adminId: string) {
  const token = randomBytes(32).toString("base64url");
  const ua = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  await query(
    `insert into admin_sessions (token_hash, admin_id, expires_at, user_agent) values ($1, $2, now() + make_interval(hours => $3), $4)`,
    [hashToken(token), adminId, SESSION_HOURS, ua],
  );
  await query("update admin_users set last_login_at = now() where id = $1", [adminId]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await query("delete from admin_sessions where token_hash = $1", [hashToken(token)]);
  jar.delete(SESSION_COOKIE);
}

/** Returns the signed-in admin, or null. Every call checks the session in the database. */
export async function getAdmin(): Promise<Admin | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  return one<Admin>(
    `select a.id, a.email, a.full_name, a.role
       from admin_sessions s join admin_users a on a.id = s.admin_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [hashToken(token)],
  );
}

/** For pages: the signed-in admin or a redirect to the login screen. */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
