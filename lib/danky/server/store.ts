// Danky's page in the same database as /letter, in its own tables. Text is encrypted before it gets here.
import type { Sql } from "../../letter/server/db.ts";
import type { Media } from "../doc.ts";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS danky_state (id integer PRIMARY KEY, body_enc text NOT NULL, updated_at bigint NOT NULL);
CREATE TABLE IF NOT EXISTS danky_media (
  id text PRIMARY KEY, kind text NOT NULL, type text NOT NULL, w integer NOT NULL, h integer NOT NULL,
  size bigint NOT NULL, parts integer NOT NULL, created_at bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS danky_parts (
  media_id text NOT NULL REFERENCES danky_media(id) ON DELETE CASCADE, part integer NOT NULL, blob_key text NOT NULL, PRIMARY KEY (media_id, part)
);
CREATE TABLE IF NOT EXISTS danky_replies (id text PRIMARY KEY, body_enc text NOT NULL, created_at bigint NOT NULL);
CREATE TABLE IF NOT EXISTS danky_attempts (ip text NOT NULL, at bigint NOT NULL);
CREATE INDEX IF NOT EXISTS danky_attempts_ip ON danky_attempts (ip, at);
`;
export type MediaRow = Media & { parts: number };
const media = (r: any): MediaRow => ({ id: r.id, kind: r.kind, type: r.type, w: Number(r.w), h: Number(r.h), size: Number(r.size), parts: Number(r.parts) });

// Part -1 is the small version used inside the scene; 0… are the full file, in order.
export function createStore(sql: Sql) {
  return {
    async ensureSchema() { for (const s of SCHEMA.split(";").map((x) => x.trim()).filter(Boolean)) await sql.query(s); },
    async getState(): Promise<Buffer | null> { const r = await sql.query("SELECT body_enc FROM danky_state WHERE id=1"); return r[0] ? Buffer.from(r[0].body_enc, "base64") : null; },
    async setState(box: Buffer, now: number) {
      await sql.query("INSERT INTO danky_state (id, body_enc, updated_at) VALUES (1,$1,$2) ON CONFLICT (id) DO UPDATE SET body_enc=$1, updated_at=$2", [box.toString("base64"), now]);
    },
    async addMedia(m: MediaRow, now: number) {
      await sql.query("INSERT INTO danky_media (id, kind, type, w, h, size, parts, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)", [m.id, m.kind, m.type, m.w, m.h, m.size, m.parts, now]);
    },
    async getMedia(id: string) { const r = await sql.query("SELECT * FROM danky_media WHERE id=$1", [id]); return r[0] ? media(r[0]) : null; },
    // Only finished uploads: every piece of the file plus its small version.
    async listMedia() {
      return (await sql.query("SELECT m.* FROM danky_media m WHERE m.parts + 1 = (SELECT count(*) FROM danky_parts p WHERE p.media_id = m.id) ORDER BY m.created_at")).map(media);
    },
    // Returns the blob a re-sent piece replaces, so it can be removed.
    async setPart(id: string, part: number, key: string): Promise<string | null> {
      const old = await sql.query("SELECT blob_key FROM danky_parts WHERE media_id=$1 AND part=$2", [id, part]);
      await sql.query("INSERT INTO danky_parts (media_id, part, blob_key) VALUES ($1,$2,$3) ON CONFLICT (media_id, part) DO UPDATE SET blob_key=$3", [id, part, key]);
      return old[0]?.blob_key ?? null;
    },
    async listParts(id: string) { return (await sql.query("SELECT part, blob_key FROM danky_parts WHERE media_id=$1 ORDER BY part", [id])).map((r: any) => ({ part: Number(r.part), key: r.blob_key as string })); },
    async deleteMedia(id: string) {
      const keys = (await sql.query("DELETE FROM danky_parts WHERE media_id=$1 RETURNING blob_key", [id])).map((r: any) => r.blob_key as string);
      await sql.query("DELETE FROM danky_media WHERE id=$1", [id]);
      return keys;
    },
    async addReply(id: string, box: Buffer, now: number) { await sql.query("INSERT INTO danky_replies (id, body_enc, created_at) VALUES ($1,$2,$3)", [id, box.toString("base64"), now]); },
    async listReplies() { return (await sql.query("SELECT * FROM danky_replies ORDER BY created_at DESC")).map((r: any) => ({ id: r.id as string, box: Buffer.from(r.body_enc, "base64"), at: Number(r.created_at) })); },
    async countReplies() { return Number((await sql.query("SELECT count(*) AS c FROM danky_replies"))[0].c); },
    async addAttempt(ip: string, now: number) { await sql.query("INSERT INTO danky_attempts (ip, at) VALUES ($1,$2)", [ip, now]); },
    async countAttempts(ip: string, since: number) { return Number((await sql.query("SELECT count(*) AS c FROM danky_attempts WHERE ip=$1 AND at>=$2", [ip, since]))[0].c); },
    async countAllAttempts(since: number) { return Number((await sql.query("SELECT count(*) AS c FROM danky_attempts WHERE at>=$1", [since]))[0].c); },
    async clearAttempts(ip: string) { await sql.query("DELETE FROM danky_attempts WHERE ip=$1", [ip]); },
    async pruneAttempts(before: number) { await sql.query("DELETE FROM danky_attempts WHERE at<$1", [before]); },
  };
}
export type Store = ReturnType<typeof createStore>;
