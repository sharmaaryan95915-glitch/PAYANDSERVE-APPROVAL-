import { NextResponse, type NextRequest } from "next/server";

// Fast gate only: sends people without a session cookie to the login page.
// The session itself is verified against the database on every admin page,
// action and API call (lib/auth.ts).
const SESSION_COOKIE = "ps_admin_session";

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  if (path === "/admin/login") return NextResponse.next();
  if (!hasSession) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    const to = request.nextUrl.clone();
    to.pathname = "/admin/login";
    to.search = "";
    to.searchParams.set("next", path);
    return NextResponse.redirect(to);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
