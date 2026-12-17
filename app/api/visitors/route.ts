import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { one, tx } from "@/lib/db";
import { visitorSchema, toVisitorRow, flattenErrors, PHOTO_TYPES, RESUME_TYPES, MAX_FILE_BYTES } from "@/lib/validation";
import { CATEGORY_MAP } from "@/lib/categories";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type InsertedVisitor = {
  visitor_code: string;
  full_name: string;
  category_slug: keyof typeof CATEGORY_MAP;
  person_to_meet: string;
  registered_at: Date;
  department: string | null;
};

const PUBLIC_SQL = `select v.visitor_code, v.full_name, v.category_slug, v.person_to_meet, v.registered_at, d.name as department
  from visitors v left join departments d on d.id = v.department_id where v.submission_key = $1`;

function respond(v: InsertedVisitor, status = 201) {
  return NextResponse.json(
    {
      visitorCode: v.visitor_code,
      fullName: v.full_name,
      category: v.category_slug,
      personToMeet: v.person_to_meet,
      department: v.department,
      registeredAt: new Date(v.registered_at).toISOString(),
    },
    { status },
  );
}

/** Checks the first bytes so a renamed file cannot pass as a photo or résumé. */
async function sniff(file: File): Promise<string | null> {
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  if (hex.startsWith("ffd8ff")) return "image/jpeg";
  if (hex.startsWith("89504e47")) return "image/png";
  if (hex.startsWith("52494646") && hex.slice(16, 24) === "57454250") return "image/webp";
  if (hex.startsWith("25504446")) return "application/pdf";
  if (hex.startsWith("d0cf11e0")) return "application/msword";
  if (hex.startsWith("504b0304")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return null;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`register:${ip}`, 12, 60_000)) {
    return NextResponse.json({ error: "Too many submissions from this device. Wait a minute and try again." }, { status: 429 });
  }
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Registration is offline: the database isn’t connected yet. Please ask the receptionist." }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "The form could not be read. Refresh the page and try again." }, { status: 400 });
  }

  // Honeypot: real visitors never see or fill this field.
  if (String(form.get("website") ?? "").length > 0) {
    return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
  }

  const submissionKey = z.uuid().safeParse(form.get("submissionKey"));
  if (!submissionKey.success) {
    return NextResponse.json({ error: "Missing submission key. Refresh the page and try again." }, { status: 400 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(String(form.get("data") ?? "{}"));
  } catch {
    return NextResponse.json({ error: "The form data was malformed." }, { status: 400 });
  }

  const parsed = visitorSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "Some details need fixing.", fields: flattenErrors(parsed.error) }, { status: 422 });
  }

  // Duplicate protection: the same submission key returns the original record.
  const existing = await one<InsertedVisitor>(PUBLIC_SQL, [submissionKey.data]);
  if (existing) return respond(existing, 200);

  const [settings, dept] = await Promise.all([
    one<{ photo_required: boolean }>("select photo_required from app_settings where id = 1"),
    one<{ id: number }>("select id from departments where id = $1 and is_active", [parsed.data.departmentId]),
  ]);
  if (!dept) {
    return NextResponse.json({ error: "Some details need fixing.", fields: { departmentId: "Choose a department from the list" } }, { status: 422 });
  }

  const photo = form.get("photo");
  const resume = form.get("resume");
  const photoFile = photo instanceof File && photo.size > 0 ? photo : null;
  const resumeFile = resume instanceof File && resume.size > 0 ? resume : null;
  const photoRequired = settings?.photo_required ?? true;

  if (photoRequired && !photoFile) {
    return NextResponse.json({ error: "A photograph is required.", fields: { photo: "Take or upload a photograph" } }, { status: 422 });
  }

  const fileErrors: Record<string, string> = {};
  let photoType: string | null = null;
  let resumeType: string | null = null;
  if (photoFile) {
    photoType = await sniff(photoFile);
    if (photoFile.size > MAX_FILE_BYTES) fileErrors.photo = "Photo must be under 5 MB";
    else if (!photoType || !PHOTO_TYPES.includes(photoType)) fileErrors.photo = "Photo must be a JPG, PNG or WebP image";
  }
  if (resumeFile) {
    const extra = CATEGORY_MAP[parsed.data.category].extra;
    resumeType = await sniff(resumeFile);
    if (extra !== "interview" && extra !== "job-seeker") fileErrors.resume = "Résumé upload is only for job applicants";
    else if (resumeFile.size > MAX_FILE_BYTES) fileErrors.resume = "Résumé must be under 5 MB";
    else if (!resumeType || !RESUME_TYPES.includes(resumeType)) fileErrors.resume = "Résumé must be a PDF or Word document";
  }
  if (Object.keys(fileErrors).length) {
    return NextResponse.json({ error: "Some files need fixing.", fields: fileErrors }, { status: 422 });
  }

  const row: Record<string, unknown> = {
    ...toVisitorRow(parsed.data),
    submission_key: submissionKey.data,
    has_photo: Boolean(photoFile),
    has_resume: Boolean(resumeFile),
  };
  const cols = Object.keys(row);
  const photoBytes = photoFile ? Buffer.from(await photoFile.arrayBuffer()) : null;
  const resumeBytes = resumeFile ? Buffer.from(await resumeFile.arrayBuffer()) : null;

  try {
    // Visitor + files in one transaction: either everything is saved or nothing is.
    // Timestamps, visit date, status and visitor ID are set by the database trigger.
    await tx(async (c) => {
      const ins = await c.query<{ id: string }>(
        `insert into visitors (${cols.join(", ")}) values (${cols.map((_, i) => `$${i + 1}`).join(", ")}) returning id`,
        cols.map((k) => row[k]),
      );
      const id = ins.rows[0].id;
      if (photoBytes && photoType)
        await c.query("insert into visitor_files (visitor_id, kind, mime, size_bytes, data) values ($1, 'photo', $2, $3, $4)", [id, photoType, photoBytes.length, photoBytes]);
      if (resumeBytes && resumeType)
        await c.query("insert into visitor_files (visitor_id, kind, mime, size_bytes, data) values ($1, 'resume', $2, $3, $4)", [id, resumeType, resumeBytes.length, resumeBytes]);
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") {
      const again = await one<InsertedVisitor>(PUBLIC_SQL, [submissionKey.data]);
      if (again) return respond(again, 200);
    }
    console.error("visitor insert failed", (e as Error).message);
    return NextResponse.json({ error: "We could not save your registration. Please ask the receptionist for help." }, { status: 500 });
  }

  const saved = await one<InsertedVisitor>(PUBLIC_SQL, [submissionKey.data]);
  return respond(saved!);
}
