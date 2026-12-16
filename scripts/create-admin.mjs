#!/usr/bin/env node
// Creates (or resets) the Pay&Serve admin account in Supabase Auth and
// registers it in public.admin_users.
//
// Usage (reads .env.local automatically when run via `node --env-file`):
//   ADMIN_EMAIL=admin@payandserve.in ADMIN_PASSWORD='your-password' \
//     node --env-file=.env.local scripts/create-admin.mjs
//
// The password is never stored in this repository.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = (process.env.ADMIN_EMAIL || process.env.NEXT_PUBLIC_ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const fullName = process.env.ADMIN_NAME || "Pay&Serve Admin";

if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (e.g. in .env.local).");
  process.exit(1);
}
if (!email || !password) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUser(target) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === target);
    if (hit || data.users.length < 200) return hit;
  }
}

let user = await findUser(email);
if (user) {
  const { error } = await supabase.auth.admin.updateUserById(user.id, { password, email_confirm: true });
  if (error) throw error;
  console.log(`Updated password for existing user ${email}`);
} else {
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } });
  if (error) throw error;
  user = data.user;
  console.log(`Created user ${email}`);
}

const { error } = await supabase.from("admin_users").upsert({ user_id: user.id, email, full_name: fullName, role: "admin" });
if (error) throw error;
console.log("Admin access granted. Sign in at /admin/login.");
