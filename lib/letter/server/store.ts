// Letters, photos, postscripts and login attempts. Ciphertext is stored as base64 text so both engines treat it the same.
import type { Sql } from "./db.ts";
import { BREAK_DELAY_MS } from "./timelock.ts";

export type LetterRow = {
  id: string; title: string; status: "draft" | "sealed"; bodyEnc: Buffer; words: number; photos: number;
  createdAt: number; updatedAt: number; sealedAt: number | null; revealAt: number | null; revealTz: string | null;
  openWhen: string | null; breakRequestedAt: number | null; openedAt: number | null; signature: string | null;
};
export type PhotoRow = { id: string; letterId: string; blobKey: string; width: number; height: number; createdAt: number };
export type PsRow = { id: string; letterId: string; bodyEnc: Buffer; createdAt: number };

const SCHEMA = `
CREATE TABLE IF NOT EXISTS letters (
  id text PRIMARY KEY, title text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'draft', body_enc text NOT NULL,
  words integer NOT NULL DEFAULT 0, photos integer NOT NULL DEFAULT 0,
  created_at bigint NOT NULL, updated_at bigint NOT NULL, sealed_at bigint, reveal_at bigint, reveal_tz text,
  open_when text, break_requested_at bigint, opened_at bigint, signature text
);
CREATE TABLE IF NOT EXISTS photos (
  id text PRIMARY KEY, letter_id text NOT NULL REFERENCES letters(id) ON DELETE CASCADE, blob_key text NOT NULL,
  width integer NOT NULL, height integer NOT NULL, created_at bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS postscripts (
  id text PRIMARY KEY, letter_id text NOT NULL REFERENCES letters(id) ON DELETE CASCADE, body_enc text NOT NULL, created_at bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (ip text NOT NULL, at bigint NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_ip ON attempts (ip, at);
`;

const n = (x: unknown) => (x == null ? null : Number(x));
const b64 = (b: Buffer) => b.toString("base64");
const unb64 = (s: string) => Buffer.from(s, "base64");

function letter(r: any): LetterRow {
  return {
    id: r.id, title: r.title, status: r.status, bodyEnc: unb64(r.body_enc), words: Number(r.words), photos: Number(r.photos),
    createdAt: Number(r.created_at), updatedAt: Number(r.updated_at), sealedAt: n(r.sealed_at), revealAt: n(r.reveal_at),
    revealTz: r.reveal_tz ?? null, openWhen: r.open_when ?? null, breakRequestedAt: n(r.break_requested_at),
    openedAt: n(r.opened_at), signature: r.signature ?? null,
  };
}
const photo = (r: any): PhotoRow => ({ id: r.id, letterId: r.letter_id, blobKey: r.blob_key, width: Number(r.width), height: Number(r.height), createdAt: Number(r.created_at) });
const ps = (r: any): PsRow => ({ id: r.id, letterId: r.letter_id, bodyEnc: unb64(r.body_enc), createdAt: Number(r.created_at) });

export function createStore(sql: Sql) {
  const one = async (text: string, p: unknown[]) => { const r = await sql.query(text, p); return r[0] ? letter(r[0]) : null; };
  return {
    async ensureSchema() { for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) await sql.query(stmt); },
    async listLetters() { return (await sql.query("SELECT * FROM letters ORDER BY created_at DESC")).map(letter); },
    getLetter: (id: string) => one("SELECT * FROM letters WHERE id = $1", [id]),
    async createLetter(r: { id: string; title: string; bodyEnc: Buffer; now: number }) {
      return (await one("INSERT INTO letters (id, title, body_enc, created_at, updated_at) VALUES ($1,$2,$3,$4,$4) RETURNING *", [r.id, r.title, b64(r.bodyEnc), r.now]))!;
    },
    updateDraft: (id: string, r: { title: string; bodyEnc: Buffer; words: number; photos: number; now: number }) =>
      one("UPDATE letters SET title=$2, body_enc=$3, words=$4, photos=$5, updated_at=$6 WHERE id=$1 AND status='draft' RETURNING *",
        [id, r.title, b64(r.bodyEnc), r.words, r.photos, r.now]),
    seal: (id: string, r: { sealedAt: number; revealAt: number | null; revealTz: string | null; openWhen: string | null; signature: string }) =>
      one("UPDATE letters SET status='sealed', sealed_at=$2, updated_at=$2, reveal_at=$3, reveal_tz=$4, open_when=$5, signature=$6 WHERE id=$1 AND status='draft' RETURNING *",
        [id, r.sealedAt, r.revealAt, r.revealTz, r.openWhen, r.signature]),
    setBreak: (id: string, at: number | null) =>
      one("UPDATE letters SET break_requested_at=$2, reveal_at=$3 WHERE id=$1 AND status='sealed' AND open_when IS NOT NULL AND opened_at IS NULL RETURNING *",
        [id, at, at == null ? null : at + BREAK_DELAY_MS]),
    async markOpened(id: string, now: number) { await sql.query("UPDATE letters SET opened_at=$2 WHERE id=$1 AND opened_at IS NULL", [id, now]); },
    async deleteDraft(id: string) {
      const l = await one("SELECT * FROM letters WHERE id=$1 AND status='draft'", [id]);
      if (!l) return [];
      const keys = (await sql.query("SELECT blob_key FROM photos WHERE letter_id=$1", [id])).map((r: any) => r.blob_key as string);
      await sql.query("DELETE FROM photos WHERE letter_id=$1", [id]);
      await sql.query("DELETE FROM letters WHERE id=$1 AND status='draft'", [id]);
      return keys;
    },
    async addPhoto(r: { id: string; letterId: string; blobKey: string; width: number; height: number; now: number }) {
      await sql.query("INSERT INTO photos (id, letter_id, blob_key, width, height, created_at) VALUES ($1,$2,$3,$4,$5,$6)", [r.id, r.letterId, r.blobKey, r.width, r.height, r.now]);
    },
    async getPhoto(id: string) { const r = await sql.query("SELECT * FROM photos WHERE id=$1", [id]); return r[0] ? photo(r[0]) : null; },
    async listPhotos(letterId: string) { return (await sql.query("SELECT * FROM photos WHERE letter_id=$1 ORDER BY created_at", [letterId])).map(photo); },
    async deletePhotos(ids: string[]) {
      if (!ids.length) return [];
      return (await sql.query("DELETE FROM photos WHERE id = ANY($1) RETURNING blob_key", [ids])).map((r: any) => r.blob_key as string);
    },
    async addPostscript(r: { id: string; letterId: string; bodyEnc: Buffer; now: number }) {
      await sql.query("INSERT INTO postscripts (id, letter_id, body_enc, created_at) VALUES ($1,$2,$3,$4)", [r.id, r.letterId, b64(r.bodyEnc), r.now]);
    },
    async listPostscripts(letterId: string) { return (await sql.query("SELECT * FROM postscripts WHERE letter_id=$1 ORDER BY created_at", [letterId])).map(ps); },
    async countAttempts(ip: string, since: number) { return Number((await sql.query("SELECT count(*) AS c FROM attempts WHERE ip=$1 AND at >= $2", [ip, since]))[0].c); },
    async addAttempt(ip: string, now: number) { await sql.query("INSERT INTO attempts (ip, at) VALUES ($1,$2)", [ip, now]); },
    async countAllAttempts(since: number) { return Number((await sql.query("SELECT count(*) AS c FROM attempts WHERE at >= $1", [since]))[0].c); },
    async pruneAttempts(before: number) { await sql.query("DELETE FROM attempts WHERE at < $1", [before]); },
    async clearAttempts(ip: string) { await sql.query("DELETE FROM attempts WHERE ip=$1", [ip]); },
    async dumpAll() {
      return {
        letters: (await sql.query("SELECT * FROM letters ORDER BY created_at")) as Record<string, unknown>[],
        photos: (await sql.query("SELECT * FROM photos ORDER BY created_at")) as Record<string, unknown>[],
        postscripts: (await sql.query("SELECT * FROM postscripts ORDER BY created_at")) as Record<string, unknown>[],
      };
    },
  };
}
export type Store = ReturnType<typeof createStore>;
