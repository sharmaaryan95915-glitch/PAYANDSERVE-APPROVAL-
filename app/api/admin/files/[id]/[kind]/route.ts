import { NextResponse, type NextRequest } from "next/server";
import { getAdmin } from "@/lib/auth";
import { one } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

/** Serves a visitor's photo or résumé to signed-in admins only. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || (kind !== "photo" && kind !== "resume")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!(await getAdmin())) return NextResponse.json({ error: "Not authorised" }, { status: 403 });

  const file = await one<{ mime: string; data: Buffer; visitor_code: string }>(
    `select f.mime, f.data, v.visitor_code from visitor_files f join visitors v on v.id = f.visitor_id
      where f.visitor_id = $1 and f.kind = $2`,
    [id, kind],
  );
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const name = `${file.visitor_code}-${kind}.${EXT[file.mime] ?? "bin"}`;
  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mime,
      "Content-Length": String(file.data.length),
      // Photos display inline; résumés download so a crafted document can't run in our origin.
      "Content-Disposition": `${kind === "photo" ? "inline" : "attachment"}; filename="${name}"`,
      "Cache-Control": "private, max-age=600",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  });
}
