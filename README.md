# Pay&Serve — Smart Visitor Management System

A visitor check-in kiosk and admin console for the Pay&Serve office.
Visitors register on a tablet or phone, take a live photo, and get a digital visitor pass.
Reception and admins see who is inside, search the history, export records and view analytics.

**Stack:** Next.js 15 (App Router) · React 19 · Tailwind CSS · PostgreSQL (`pg`) · Recharts — no third-party auth or storage service

## What's inside

| Area | Where |
| --- | --- |
| Kiosk welcome screen with 8 visitor categories | `app/page.tsx` |
| 4-step registration (about you → visit → photo → review) with category-specific questions | `components/register/RegistrationFlow.tsx` |
| Live camera capture, retake and photo upload | `components/register/PhotoCapture.tsx` |
| Success animation, digital pass with QR, PNG download and print | `components/register/SuccessScreen.tsx` |
| Registration API (server-side validation, file checks, idempotency) | `app/api/visitors/route.ts` |
| Admin sign-in (scrypt passwords, server-side sessions) | `app/admin/login`, `lib/auth.ts` |
| Dashboard: live stats, today's visitors, check-in/out | `app/admin/(panel)/page.tsx` |
| Visitor history: search, filters, pagination, CSV/Excel export | `app/admin/(panel)/visitors` |
| Visitor profile: view, edit, check in/out, download, print, delete | `app/admin/(panel)/visitors/[id]` |
| Analytics with date ranges | `app/admin/(panel)/analytics` |
| Settings: make photo required/optional, manage departments | `app/admin/(panel)/settings` |
| Database schema, triggers, seed data | `db/schema.sql` (applied by `scripts/migrate.mjs`) |
| Admin-only photo / résumé download | `app/api/admin/files/[id]/[kind]` |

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

- **The browser never talks to the database.** All SQL runs on the server with parameterised queries; `DATABASE_URL`
  is server-only and never reaches the client.
- **Validated input.** `/api/visitors` validates every field with Zod, checks the real file type of photos and résumés
  (magic bytes, not the file name), has a honeypot and rate-limits per device.
- **Timestamps can't be faked.** A database trigger sets registration date, arrival time, check-in time, submission time,
  status and the visitor ID (`PSYYMMDD-NNNNN`, Asia/Kolkata date) on insert, ignoring anything the client sends,
  and blocks later edits to them.
- **Duplicate submissions are impossible.** Each form gets a one-time submission key with a unique constraint; a
  double tap or network retry returns the original record instead of creating a second one.
- **Admin accounts.** Passwords are hashed with scrypt and compared in constant time; logins are rate-limited.
  Sessions are random 256-bit tokens in an httpOnly cookie; only their SHA-256 is stored, and they expire after 12 hours.
  Signing out (or changing the password) revokes them server-side.
- **Private files.** Photos and résumés are stored in the database and served only to signed-in admins.
  Exports neutralise spreadsheet formula injection. Every admin change is recorded in `visit_logs`.

## Setup

### 1. Get a PostgreSQL database
Any PostgreSQL 14+ works (Render, Neon, a local install…). Copy its connection string.

### 2. Configure environment variables
```bash
cp .env.example .env.local
```
Set `DATABASE_URL`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Never commit `.env.local`. Tables are created in their own
schema (`vms`, or `DB_SCHEMA`), so the database can be shared with other apps.

### 3. Install and run
```bash
npm install
```
```bash
npm run dev
```
On every start, `scripts/migrate.mjs` applies `db/schema.sql` (safe to repeat) and creates the admin from
`ADMIN_EMAIL` / `ADMIN_PASSWORD`. Changing `ADMIN_PASSWORD` and restarting updates the password and signs out old sessions.

Kiosk: <http://localhost:3000> · Admin: <http://localhost:3000/admin>

### Deploying on Vercel + Neon (recommended)
1. Create a Postgres database on [Neon](https://neon.tech) (region Singapore) and copy its **direct** connection
   string (the host without `-pooler`).
2. On [Vercel](https://vercel.com), **Add New → Project**, import this repository, and add the environment variables
   `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `NEXT_PUBLIC_ADMIN_EMAIL`. Click **Deploy**.

Vercel runs `npm run vercel-build`, which applies the schema and creates the admin before building.
`vercel.json` keeps the functions in Singapore (`sin1`), next to the database.

### Deploying on Render
Web service with build command `npm ci && npm run build` and start command `npm start`, plus environment variables
`DATABASE_URL` (the database's **Internal Database URL**), `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `NODE_VERSION=22`.
The camera needs HTTPS (or localhost) to work in browsers.

## Kiosk tips
- Put the tablet browser in full-screen / kiosk mode on `/`.
- The success screen returns to the welcome page after 90 seconds for the next visitor.
- Turn off "Require a photograph" in **Settings** if the camera is unavailable.
