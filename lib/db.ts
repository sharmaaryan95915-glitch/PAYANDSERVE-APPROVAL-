import "server-only";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined;
}

export function isDbConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

// All tables live in their own schema (default "vms") so the database can be shared with other apps.
const SCHEMA = /^[a-z_][a-z0-9_]{0,62}$/.test(process.env.DB_SCHEMA || "") ? process.env.DB_SCHEMA! : "vms";

function pool() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  if (!global.__pgPool) {
    global.__pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      options: `-c search_path=${SCHEMA},public`,
      max: 5, idleTimeoutMillis: 30_000 });
    global.__pgPool.on("error", (e) => console.error("[db] idle client error", e.message));
  }
  return global.__pgPool;
}

/** Parameterised query. Never interpolate user input into `text`. */
export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  return pool().query<T>(text, params);
}

export async function one<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  const r = await query<T>(text, params);
  return r.rows[0] ?? null;
}

/** Runs `fn` in a transaction. When adminId is given, triggers record it in the visit log. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>, adminId?: string): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("begin");
    if (adminId) await client.query("select set_config('app.admin_id', $1, true)", [adminId]);
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
}
