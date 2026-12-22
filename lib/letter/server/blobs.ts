// Encrypted photo bytes: Vercel Blob in production (random, unlisted names), a local folder otherwise.
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";

export type Blobs = { put(key: string, data: Buffer): Promise<string>; get(ref: string): Promise<Buffer>; del(refs: string[]): Promise<void> };

// `space` keeps each private page in its own folder of the store.
export function createBlobs(env: Record<string, string | undefined>, space = "letter"): Blobs {
  // Newer Blob stores sign in with BLOB_STORE_ID + Vercel's OIDC token (the SDK reads both itself); older ones use a token.
  if (env.BLOB_READ_WRITE_TOKEN || env.BLOB_STORE_ID) {
    const auth = env.BLOB_READ_WRITE_TOKEN ? { token: env.BLOB_READ_WRITE_TOKEN } : {};
    return {
      async put(key, data) {
        const { put } = await import("@vercel/blob");
        return (await put(`${space}/${key}`, data, { access: "public", addRandomSuffix: true, contentType: "application/octet-stream", ...auth })).url;
      },
      async get(ref) {
        const r = await fetch(ref, { cache: "no-store" });
        if (!r.ok) throw new Error(`blob ${r.status}`);
        return Buffer.from(await r.arrayBuffer());
      },
      async del(refs) { if (refs.length) { const { del } = await import("@vercel/blob"); await del(refs, auth); } },
    };
  }
  const dir = path.resolve(env.LETTER_DATA_DIR || ".letter-data", space === "letter" ? "photos" : space);
  const file = (ref: string) => {
    if (!/^[A-Za-z0-9_-]+$/.test(ref)) throw new Error("bad blob ref");
    return path.join(dir, ref);
  };
  return {
    async put(key, data) { await mkdir(dir, { recursive: true }); await writeFile(file(key), data); return key; },
    async get(ref) { return readFile(file(ref)); },
    async del(refs) { await Promise.all(refs.map((r) => rm(file(r), { force: true }))); },
  };
}
