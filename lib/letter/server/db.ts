// One tiny SQL interface over two engines: Neon (production, over HTTP) and PGlite (local dev and tests).
export interface Sql { query<T = any>(text: string, params?: unknown[]): Promise<T[]> }

export async function pgliteSql(dir?: string): Promise<Sql> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const db = dir ? new PGlite(dir) : new PGlite();
  return { query: async (text, params) => (await db.query(text, params as unknown[])).rows as never[] };
}

export async function neonSql(url: string): Promise<Sql> {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url);
  return { query: async (text, params) => (await sql.query(text, params as unknown[])) as never[] };
}

// One engine per process. Next bundles each route separately, so a module-level cache would give every route its own
// PGlite over the same folder, and they would not see each other's writes.
const g = globalThis as { __letterSql?: Promise<Sql> };
export function getSql(env: Record<string, string | undefined>): Promise<Sql> {
  if (!g.__letterSql) g.__letterSql = env.DATABASE_URL ? neonSql(env.DATABASE_URL) : pgliteSql(`${env.LETTER_DATA_DIR || ".letter-data"}/db`);
  return g.__letterSql;
}
