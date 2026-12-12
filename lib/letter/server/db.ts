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

let cached: Promise<Sql> | null = null;
export function getSql(env: Record<string, string | undefined>): Promise<Sql> {
  if (!cached) cached = env.DATABASE_URL ? neonSql(env.DATABASE_URL) : pgliteSql(`${env.LETTER_DATA_DIR || ".letter-data"}/db`);
  return cached;
}
