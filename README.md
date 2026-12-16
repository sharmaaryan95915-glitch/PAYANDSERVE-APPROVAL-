# Pay&Serve — Smart Visitor Management System

A visitor check-in kiosk and admin console for the Pay&Serve office.
Visitors register on a tablet or phone, take a live photo, and get a digital visitor pass.
Reception and admins see who is inside, search the history, export records and view analytics.

**Stack:** Next.js 15 (App Router) · React 19 · Tailwind CSS · Supabase (PostgreSQL, Auth, Storage) · Recharts

## What's inside

| Area | Where |
| --- | --- |
| Kiosk welcome screen with 8 visitor categories | `app/page.tsx` |
| 4-step registration (about you → visit → photo → review) with category-specific questions | `components/register/RegistrationFlow.tsx` |
| Live camera capture, retake and photo upload | `components/register/PhotoCapture.tsx` |
| Success animation, digital pass with QR, PNG download and print | `components/register/SuccessScreen.tsx` |
| Registration API (server-side validation, file checks, idempotency) | `app/api/visitors/route.ts` |
| Admin sign-in (Supabase Auth) | `app/admin/login` |
| Dashboard: live stats, today's visitors, check-in/out | `app/admin/(panel)/page.tsx` |
| Visitor history: search, filters, pagination, CSV/Excel export | `app/admin/(panel)/visitors` |
| Visitor profile: view, edit, check in/out, download, print, delete | `app/admin/(panel)/visitors/[id]` |
| Analytics with date ranges | `app/admin/(panel)/analytics` |
| Settings: make photo required/optional, manage departments | `app/admin/(panel)/settings` |
| Database schema, RLS, storage policies, seed data | `supabase/migrations/` |

### Category-specific questions

| Category | Extra questions |
| --- | --- |
| Job Applicant / Interview Candidate | Position, fresher/experienced (+ years), qualification, interview round, interviewer, résumé upload |
| Job Seeker | Role wanted, experience, qualification, résumé upload |
| LDP Customer | Business name, business type, loan requirement (optional), business city, reason for visit |
| Interviewer / HR, Business Partner | Company / organisation |
| Employee Guest | Relationship to the employee |
| General Visitor, Other | — |

## Security model

- **Visitors never write to the database directly.** The kiosk posts to `/api/visitors`, which validates every field with Zod,
  checks the real file type of photos and résumés (magic bytes, not the file name), rate-limits per device, and only then
  writes using the service-role key. That key is server-only (`server-only` import) and never reaches the browser.
- **Timestamps can't be faked.** A database trigger sets registration date, arrival time, check-in time, submission time,
  status and the visitor ID (`PSYYMMDD-NNNNN`, Asia/Kolkata date) on insert, ignoring anything the client sends,
  and blocks later edits to them.
- **Duplicate submissions are impossible.** Each form gets a one-time submission key with a unique constraint; a
  double tap or network retry returns the original record instead of creating a second one.
- **Row Level Security on every table.** Anonymous users can read only active categories, departments and the photo
  setting. Visitor records, visit logs and files are readable only by users listed in `admin_users`.
- **Private storage.** Photos and résumés live in the private `visitor-files` bucket and are shown to admins through
  short-lived signed URLs. Exports neutralise spreadsheet formula injection.
- `/admin/*` and `/api/admin/*` require a signed-in admin (middleware + server check + RLS).

## Setup

### 1. Create a Supabase project
At [supabase.com](https://supabase.com) create a project, then open **SQL Editor** and run the whole of
`supabase/migrations/20261216000000_visitor_management.sql`. It creates the tables, triggers, policies,
the private storage bucket and seed data. It's safe to run again.

### 2. Configure environment variables
```bash
cp .env.example .env.local
```
Fill in from **Project Settings → API**: the project URL, the `anon` public key and the `service_role` key.
Never prefix the service-role key with `NEXT_PUBLIC_`.

### 3. Install and create the admin account
```bash
npm install
```
```bash
ADMIN_EMAIL=admin@payandserve.in ADMIN_PASSWORD='choose-a-password' node --env-file=.env.local scripts/create-admin.mjs
```
Running it again for the same email resets that password. To add more staff, run it with another email.

### 4. Run
```bash
npm run dev
```
Kiosk: <http://localhost:3000> · Admin: <http://localhost:3000/admin>

For production: `npm run build && npm start`, or deploy to Vercel / Render with the same environment variables.
The camera needs HTTPS (or localhost) to work in browsers.

### Local Supabase (optional)
With Docker running, `npx supabase start` launches a local stack using `supabase/config.jsonc` and applies the migration.
Use the URL and keys it prints in `.env.local`.

## Kiosk tips
- Put the tablet browser in full-screen / kiosk mode on `/`.
- The success screen returns to the welcome page after 90 seconds for the next visitor.
- Turn off "Require a photograph" in **Settings** if the camera is unavailable.
