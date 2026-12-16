import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceClient, STORAGE_BUCKET } from "@/lib/supabase/service";
import { visitorSchema, toVisitorRow, flattenErrors, PHOTO_TYPES, RESUME_TYPES, MAX_FILE_BYTES } from "@/lib/validation";
import { CATEGORY_MAP } from "@/lib/categories";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PUBLIC_FIELDS = "id, visitor_code, full_name, category_slug, person_to_meet, registered_at, departments(name)";

type InsertedVisitor = {
  id: string;
  visitor_code: string;
  full_name: string;
  category_slug: keyof typeof CATEGORY_MAP;
  person_to_meet: string;
  registered_at: string;
  departments: { name: string } | { name: string }[] | null;
};

function respond(v: InsertedVisitor, status = 201) {
  const dept = Array.isArray(v.departments) ? v.departments[0] : v.departments;
  return NextResponse.json(
    {
      visitorCode: v.visitor_code,
      fullName: v.full_name,
      category: v.category_slug,
      personToMeet: v.person_to_meet,
      department: dept?.name ?? null,
      registeredAt: v.registered_at,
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

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`register:${ip}`, 12, 60_000)) {
    return NextResponse.json({ error: "Too many submissions from this device. Wait a minute and try again." }, { status: 429 });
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

  const supabase = createServiceClient();

  // Duplicate protection: the same submission key returns the original record.
  const existing = await supabase.from("visitors").select(PUBLIC_FIELDS).eq("submission_key", submissionKey.data).maybeSingle();
  if (existing.data) return respond(existing.data as unknown as InsertedVisitor, 200);

  const [{ data: settings }, { data: dept }] = await Promise.all([
    supabase.from("app_settings").select("photo_required").eq("id", 1).maybeSingle(),
    supabase.from("departments").select("id").eq("id", parsed.data.departmentId).eq("is_active", true).maybeSingle(),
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

  // Upload files under a folder named after the submission key (idempotent on retry).
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(new Date());
  const folder = `${month.replace("-", "/")}/${submissionKey.data}`;
  let photoPath: string | null = null;
  let resumePath: string | null = null;

  if (photoFile && photoType) {
    photoPath = `${folder}/photo.${EXT[photoType]}`;
    const up = await supabase.storage.from(STORAGE_BUCKET).upload(photoPath, photoFile, { contentType: photoType, upsert: true });
    if (up.error) return NextResponse.json({ error: "Your photo could not be saved. Try again." }, { status: 502 });
  }
  if (resumeFile && resumeType) {
    resumePath = `${folder}/resume.${EXT[resumeType]}`;
    const up = await supabase.storage.from(STORAGE_BUCKET).upload(resumePath, resumeFile, { contentType: resumeType, upsert: true });
    if (up.error) return NextResponse.json({ error: "Your résumé could not be saved. Try again." }, { status: 502 });
  }

  // Timestamps, visit date, status and visitor ID are all set by the database trigger.
  const insert = await supabase
    .from("visitors")
    .insert({ ...toVisitorRow(parsed.data), submission_key: submissionKey.data, photo_path: photoPath, resume_path: resumePath })
    .select(PUBLIC_FIELDS)
    .single();

  if (insert.error) {
    if (insert.error.code === "23505") {
      const again = await supabase.from("visitors").select(PUBLIC_FIELDS).eq("submission_key", submissionKey.data).single();
      if (again.data) return respond(again.data as unknown as InsertedVisitor, 200);
    }
    console.error("visitor insert failed", insert.error);
    return NextResponse.json({ error: "We could not save your registration. Please ask the receptionist for help." }, { status: 500 });
  }

  return respond(insert.data as unknown as InsertedVisitor);
}
