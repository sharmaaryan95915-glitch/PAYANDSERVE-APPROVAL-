#!/usr/bin/env node
// Applies db/schema.sql (idempotent) and makes sure the admin account from
// ADMIN_EMAIL / ADMIN_PASSWORD exists with that password. Runs before `next start`.
// The password is only ever stored as an scrypt hash.
import { readFile } from "node:fs/promises";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import pg from "pg";

const scryptAsync = promisify(scrypt);
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[migrate] DATABASE_URL is not set — skipping database setup.");
  process.exit(0);
}

// All tables live in their own schema so the database can be shared with other apps.
const schema = process.env.DB_SCHEMA || "vms";
if (!/^[a-z_][a-z0-9_]{0,62}$/.test(schema)) {
  console.error("[migrate] DB_SCHEMA must be lowercase letters, digits or _.");
  process.exit(1);
}
const client = new pg.Client({ connectionString: url, options: `-c search_path=${schema},public` });
await client.connect();
try {
  await client.query("select pg_advisory_lock(727001)");
  await client.query(`create schema if not exists ${schema}`);
  const sql = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  await client.query(sql);
  console.log("[migrate] schema up to date");

  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (email && password) {
    const existing = await client.query("select id, password_hash from admin_users where email = $1", [email]);
    if (existing.rowCount === 0) {
      await client.query("insert into admin_users (email, full_name, password_hash) values ($1, $2, $3)", [
        email,
        process.env.ADMIN_NAME || "Pay&Serve Admin",
        await hashPassword(password),
      ]);
      console.log(`[migrate] created admin ${email}`);
    } else if (!(await verifyPassword(password, existing.rows[0].password_hash))) {
      await client.query("update admin_users set password_hash = $2 where email = $1", [email, await hashPassword(password)]);
      await client.query("delete from admin_sessions where admin_id = $1", [existing.rows[0].id]);
      console.log(`[migrate] updated password for ${email} and signed out its sessions`);
    }
  }
  await client.query("delete from admin_sessions where expires_at < now()");
} finally {
  await client.query("select pg_advisory_unlock(727001)").catch(() => undefined);
  await client.end();
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `scrypt$16384$8$1$${salt.toString("base64")}$${key.toString("base64")}`;
}

async function verifyPassword(password, stored) {
  const [alg, n, r, p, salt, key] = String(stored).split("$");
  if (alg !== "scrypt") return false;
  const expected = Buffer.from(key, "base64");
  const got = await scryptAsync(password, Buffer.from(salt, "base64"), expected.length, { N: +n, r: +r, p: +p, maxmem: 64 * 1024 * 1024 });
  return timingSafeEqual(got, expected);
}
