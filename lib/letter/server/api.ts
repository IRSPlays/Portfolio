// Every /letter/api endpoint as a plain (Request) => Response function. Next route files only forward to these.
import { randomUUID } from "node:crypto";
import type { Store, LetterRow } from "./store.ts";
import type { Blobs } from "./blobs.ts";
import { encrypt, decrypt } from "./crypto.ts";
import { signSession, verifySession, checkPassword, sessionCookie, clearCookie, readCookie, COOKIE } from "./session.ts";
import { lockState, isReadable, conditionMatches, type LockState } from "./timelock.ts";
import { sanitizeDoc, docStats, emptyDoc, keepPhotos, type Doc } from "../doc.ts";

export type Deps = { store: Store; blobs: Blobs; key: Buffer; password: string; secret: string; secure: boolean; now: () => number };
type Params = { id?: string };
type Handler = (req: Request, params?: Params) => Promise<Response>;

export type LetterMeta = {
  id: string; title: string; state: LockState; createdAt: number; updatedAt: number; sealedAt: number | null;
  revealAt: number | null; revealTz: string | null; openWhen: string | null; breakRequestedAt: number | null;
  openedAt: number | null; signature: string | null; words: number; photos: number;
};
export type Postscript = { id: string; text: string; createdAt: number };

const NO_STORE = { "cache-control": "private, no-store" };
const LIMIT_DOC = 2 * 1024 * 1024, LIMIT_PHOTO = 4 * 1024 * 1024;
const WINDOW = 15 * 60 * 1000, MAX_TRIES = 5, GLOBAL_WINDOW = 3600 * 1000, GLOBAL_MAX = 50;
const TYPES = new Set(["image/webp", "image/jpeg", "image/png", "image/gif"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...NO_STORE, ...extra } });
const fail = (status: number, error: string) => json({ error }, status);
const empty = (status: number, extra: Record<string, string> = {}) => new Response(null, { status, headers: { ...NO_STORE, ...extra } });

// Rate-limit key: the client address, with IPv6 cut to its /64 (one connection usually owns the whole /64).
export function clientKey(forwarded: string | null): string {
  const ip = (forwarded || "local").split(",")[0].trim().toLowerCase();
  if (!ip.includes(":")) return ip;
  const [head, tail = ""] = ip.split("::");
  const h = head ? head.split(":") : [], t = ip.includes("::") && tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t] : h;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

async function body(req: Request, limit: number): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; res: Response }> {
  const text = await req.text();
  if (text.length > limit) return { ok: false, res: fail(413, "too large") };
  try {
    const data = JSON.parse(text || "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? { ok: true, data } : { ok: false, res: fail(400, "bad json") };
  } catch { return { ok: false, res: fail(400, "bad json") }; }
}

export function createApi(d: Deps) {
  const { store, blobs, key } = d;
  const meta = (l: LetterRow): LetterMeta => ({
    id: l.id, title: l.title, state: lockState(l, d.now()), createdAt: l.createdAt, updatedAt: l.updatedAt, sealedAt: l.sealedAt,
    revealAt: l.revealAt, revealTz: l.revealTz, openWhen: l.openWhen, breakRequestedAt: l.breakRequestedAt,
    openedAt: l.openedAt, signature: l.signature, words: l.words, photos: l.photos,
  });
  const readDoc = (l: LetterRow): Doc => sanitizeDoc(JSON.parse(decrypt(key, l.bodyEnc).toString()));
  const sealDoc = (doc: Doc) => encrypt(key, Buffer.from(JSON.stringify(doc)));
  const postscripts = async (id: string): Promise<Postscript[]> =>
    (await store.listPostscripts(id)).map((p) => ({ id: p.id, text: decrypt(key, p.bodyEnc).toString(), createdAt: p.createdAt }));

  // Wrap a handler so it only runs with a valid session, and with the letter loaded when the route has an id.
  const authed = (fn: (req: Request, p: Params) => Promise<Response>): Handler => async (req, p = {}) => {
    if (!verifySession(d.secret, readCookie(req.headers.get("cookie"), COOKIE), d.now())) return fail(401, "signed out");
    return fn(req, p);
  };
  const withLetter = (fn: (req: Request, l: LetterRow) => Promise<Response>): Handler => authed(async (req, p) => {
    const l = p.id && UUID.test(p.id) ? await store.getLetter(p.id) : null;
    return l ? fn(req, l) : fail(404, "no such letter");
  });

  const login: Handler = async (req) => {
    const ip = clientKey(req.headers.get("x-forwarded-for"));
    const now = d.now();
    if ((await store.countAllAttempts(now - GLOBAL_WINDOW)) >= GLOBAL_MAX) return fail(429, "slow down");
    // Record the try before counting, so a burst of parallel requests can't all slip under the limit.
    await store.addAttempt(ip, now);
    if ((await store.countAttempts(ip, now - WINDOW)) > MAX_TRIES) return fail(429, "slow down");
    const b = await body(req, 10_000);
    const password = b.ok && typeof b.data.password === "string" ? b.data.password : "";
    if (!checkPassword(password, d.password)) { await store.pruneAttempts(now - GLOBAL_WINDOW); return fail(401, "wrong"); }
    await store.clearAttempts(ip);
    return empty(204, { "set-cookie": sessionCookie(signSession(d.secret, now), d.secure) });
  };
  const logout: Handler = async () => empty(204, { "set-cookie": clearCookie(d.secure) });

  const list = authed(async () => json({ letters: (await store.listLetters()).map(meta), now: d.now() }));

  const create = authed(async () => {
    const l = await store.createLetter({ id: randomUUID(), title: "", bodyEnc: sealDoc(emptyDoc()), now: d.now() });
    return json({ letter: meta(l) }, 201);
  });

  const get = withLetter(async (_req, l) => {
    const m = meta(l);
    if (!isReadable(m.state)) return json({ letter: m });
    return json({ letter: m, doc: readDoc(l), ...(m.state === "opened" ? { postscripts: await postscripts(l.id) } : {}) });
  });

  const save = withLetter(async (req, l) => {
    const b = await body(req, LIMIT_DOC);
    if (!b.ok) return b.res;
    if (l.status !== "draft") return fail(409, "sealed");
    const title = typeof b.data.title === "string" ? b.data.title.slice(0, 140) : "";
    // Photos aren't deleted while drafting (undo can bring one back); unused ones go when the letter is sealed.
    const own = new Set((await store.listPhotos(l.id)).map((p) => p.id));
    const doc = keepPhotos(sanitizeDoc(b.data.doc), own);
    const stats = docStats(doc);
    const u = await store.updateDraft(l.id, { title, bodyEnc: sealDoc(doc), words: stats.words, photos: stats.photos, now: d.now() });
    if (!u) return fail(409, "sealed");
    return json({ letter: meta(u) });
  });

  const remove = withLetter(async (_req, l) => {
    if (l.status !== "draft") return fail(409, "sealed");
    await blobs.del(await store.deleteDraft(l.id));
    return empty(204);
  });

  const seal = withLetter(async (req, l) => {
    const b = await body(req, 10_000);
    if (!b.ok) return b.res;
    const { revealAt, revealTz, openWhen, signature } = b.data;
    const sig = typeof signature === "string" ? signature.trim().slice(0, 60) : "";
    const dated = typeof revealAt === "number" && Number.isFinite(revealAt);
    const when = typeof openWhen === "string" && openWhen.trim() !== "";
    if (!sig || dated === when) return fail(400, "choose a date or an open-when moment, and sign it");
    if (dated && (revealAt as number) <= d.now()) return fail(400, "that date has passed");
    if (l.status !== "draft") return fail(409, "already sealed");
    const s = await store.seal(l.id, {
      sealedAt: d.now(), signature: sig,
      revealAt: dated ? (revealAt as number) : null,
      revealTz: dated ? (typeof revealTz === "string" ? revealTz.slice(0, 64) : "UTC") : null,
      openWhen: when ? (openWhen as string).trim().slice(0, 120) : null,
    });
    if (!s) return fail(409, "already sealed");
    const keep = new Set(docStats(readDoc(s)).photoIds);
    const unused = (await store.listPhotos(s.id)).filter((p) => !keep.has(p.id)).map((p) => p.id);
    await blobs.del(await store.deletePhotos(unused)).catch(() => {});
    return json({ letter: meta(s) });
  });

  const breakSeal = withLetter(async (req, l) => {
    const b = await body(req, 10_000);
    if (!b.ok) return b.res;
    if (l.status !== "sealed" || !l.openWhen) return fail(400, "this letter opens on a date");
    if (lockState(l, d.now()) !== "sealed") return fail(409, "already broken");
    if (!conditionMatches(l.openWhen, typeof b.data.confirm === "string" ? b.data.confirm : "")) return fail(400, "that doesn't match the envelope");
    const u = await store.setBreak(l.id, d.now());
    return u ? json({ letter: meta(u) }) : fail(409, "already broken");
  });

  const cancelBreak = withLetter(async (_req, l) => {
    if (lockState(l, d.now()) !== "waiting") return fail(409, "nothing to cancel");
    const u = await store.setBreak(l.id, null);
    return u ? json({ letter: meta(u) }) : fail(409, "nothing to cancel");
  });

  const open = withLetter(async (_req, l) => {
    const state = lockState(l, d.now());
    if (state !== "ready" && state !== "opened") return fail(403, "not yet");
    await store.markOpened(l.id, d.now());
    const fresh = (await store.getLetter(l.id))!;
    return json({ letter: meta(fresh), doc: readDoc(fresh), postscripts: await postscripts(l.id) });
  });

  const addPs = withLetter(async (req, l) => {
    const b = await body(req, 20_000);
    if (!b.ok) return b.res;
    if (lockState(l, d.now()) !== "opened") return fail(403, "open it first");
    const text = typeof b.data.text === "string" ? b.data.text.trim().slice(0, 4000) : "";
    if (!text) return fail(400, "empty");
    const ps = { id: randomUUID(), text, createdAt: d.now() };
    await store.addPostscript({ id: ps.id, letterId: l.id, bodyEnc: encrypt(key, Buffer.from(text)), now: ps.createdAt });
    return json({ postscript: ps }, 201);
  });

  const uploadPhoto = authed(async (req) => {
    const letterId = new URL(req.url).searchParams.get("letter") || "";
    const l = UUID.test(letterId) ? await store.getLetter(letterId) : null;
    if (!l) return fail(404, "no such letter");
    if (l.status !== "draft") return fail(409, "sealed");
    const type = (req.headers.get("content-type") || "").split(";")[0].trim();
    if (!TYPES.has(type)) return fail(415, "photos only");
    const bytes = Buffer.from(await req.arrayBuffer());
    if (bytes.length > LIMIT_PHOTO) return fail(413, "too large");
    if (!bytes.length) return fail(400, "empty");
    const width = Math.max(1, Math.min(10000, Number(req.headers.get("x-width")) || 1));
    const height = Math.max(1, Math.min(10000, Number(req.headers.get("x-height")) || 1));
    const id = randomUUID();
    const box = encrypt(key, Buffer.concat([Buffer.from(JSON.stringify({ type }) + "\n"), bytes]));
    const blobKey = await blobs.put(id.replace(/-/g, ""), box);
    await store.addPhoto({ id, letterId: l.id, blobKey, width, height, now: d.now() });
    return json({ photo: { id, width, height } }, 201);
  });

  const getPhoto = authed(async (_req, p) => {
    const ph = p.id && UUID.test(p.id) ? await store.getPhoto(p.id) : null;
    const l = ph ? await store.getLetter(ph.letterId) : null;
    if (!ph || !l) return fail(404, "no such photo");
    if (!isReadable(lockState(l, d.now()))) return fail(403, "still sealed");
    const plain = decrypt(key, await blobs.get(ph.blobKey));
    const nl = plain.indexOf(10);
    const { type } = JSON.parse(plain.subarray(0, nl).toString());
    return new Response(new Uint8Array(plain.subarray(nl + 1)), { headers: { "content-type": type, ...NO_STORE } });
  });

  // Streamed, one photo at a time, so it stays under serverless response limits however many photos there are.
  const backup = authed(async () => {
    const dump = await store.dumpAll();
    const day = new Date(d.now()).toISOString().slice(0, 10);
    const head = JSON.stringify({
      version: 1, exportedAt: d.now(),
      note: "Bodies, postscripts and photo data are AES-256-GCM boxes (iv 12 | tag 16 | ciphertext), base64. Decrypt with LETTER_KEY.",
      letters: dump.letters, postscripts: dump.postscripts,
    });
    const enc = new TextEncoder();
    let i = -1;
    const stream = new ReadableStream<Uint8Array>({
      async pull(c) {
        if (i === -1) { c.enqueue(enc.encode(head.slice(0, -1) + ',"photos":[')); i = 0; return; }
        if (i < dump.photos.length) {
          const r = dump.photos[i];
          const data = (await blobs.get(r.blob_key as string)).toString("base64");
          c.enqueue(enc.encode((i ? "," : "") + JSON.stringify({ ...r, data })));
          i++; return;
        }
        c.enqueue(enc.encode("]}")); c.close();
      },
    });
    return new Response(stream, { headers: { "content-type": "application/json", ...NO_STORE, "content-disposition": `attachment; filename="letters-backup-${day}.json"` } });
  });

  return { login, logout, list, create, get, save, remove, seal, breakSeal, cancelBreak, open, addPs, uploadPhoto, getPhoto, backup };
}
export type Api = ReturnType<typeof createApi>;
