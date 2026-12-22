// Every /dankydanky/api endpoint as a plain (Request) => Response function. Route files only forward to these.
import { randomUUID } from "node:crypto";
import type { Blobs } from "../../letter/server/blobs.ts";
import { encrypt, decrypt } from "../../letter/server/crypto.ts";
import { checkPassword, readCookie } from "../../letter/server/session.ts";
import { clientKey } from "../../letter/server/api.ts";
import type { Store } from "./store.ts";
import { COOKIE, sign, verify, setCookie, clearCookie, hashWord, wordMatches, type Role } from "./session.ts";
import { cleanItems, cleanLetter, cleanReply, plainWord, MAX_BYTES, MIN_WORD, PART, type Item, type Shown } from "../doc.ts";

export type Deps = { store: Store; blobs: Blobs; key: Buffer; ownerPassword: string; secret: string; secure: boolean; now: () => number };
type Params = { id?: string; part?: string };
type Handler = (req: Request, p?: Params) => Promise<Response>;
type State = { letter: string; items: Item[]; openAt: number | null; word: string | null };

const NO_STORE = { "cache-control": "private, no-store" };
const WINDOW = 15 * 60_000, MAX_TRIES = 10, ALL_WINDOW = 3600_000, ALL_MAX = 120, MAX_REPLIES = 100;
const TYPES: Record<string, "photo" | "video"> = { "image/jpeg": "photo", "image/webp": "photo", "image/png": "photo", "video/mp4": "video", "video/webm": "video" };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...NO_STORE, ...extra } });
const fail = (status: number, error: string, more: object = {}) => json({ error, ...more }, status);

async function body(req: Request): Promise<Record<string, unknown> | null> {
  try { const t = await req.text(), d = t.length > 400_000 ? null : JSON.parse(t); return d && typeof d === "object" && !Array.isArray(d) ? d : null; } catch { return null; }
}

export function createApi(d: Deps) {
  const { store, blobs, key } = d;
  const blank: State = { letter: "", items: [], openAt: null, word: null };
  const load = async (): Promise<State> => { const box = await store.getState(); return box ? { ...blank, ...JSON.parse(decrypt(key, box).toString()) } : { ...blank }; };
  const shown = async (s: State): Promise<Shown[]> => {
    const all = new Map((await store.listMedia()).map((m) => [m.id, m]));
    return s.items.flatMap((i) => { const m = all.get(i.id); if (!m) return []; const { parts: _, ...rest } = m; return [{ ...rest, back: i.back }]; });
  };
  const owned = async (s: State) => json({
    letter: s.letter, items: await shown(s), openAt: s.openAt, hasWord: !!s.word,
    replies: (await store.listReplies()).map((r) => ({ id: r.id, at: r.at, text: decrypt(key, r.box).toString() })),
  });
  const role = (req: Request): Role | null => verify(d.secret, readCookie(req.headers.get("cookie"), COOKIE), d.now());
  const waiting = (s: State) => s.openAt != null && d.now() < s.openAt;

  const owner = (fn: (req: Request, p: Params) => Promise<Response>): Handler => async (req, p = {}) => {
    const r = role(req);
    return r === "owner" ? fn(req, p) : r ? fail(403, "not yours") : fail(401, "signed out");
  };
  // Danky, once the day has come, or Haziq at any time.
  const inside = (fn: (req: Request, p: Params, s: State, r: Role) => Promise<Response>): Handler => async (req, p = {}) => {
    const r = role(req);
    if (!r) return fail(401, "signed out");
    const s = await load();
    return r === "guest" && waiting(s) ? fail(423, "not yet", { openAt: s.openAt }) : fn(req, p, s, r);
  };

  const login: Handler = async (req) => {
    const ip = clientKey(req.headers.get("x-forwarded-for")), now = d.now();
    if ((await store.countAllAttempts(now - ALL_WINDOW)) >= ALL_MAX) return fail(429, "slow down");
    await store.addAttempt(ip, now);
    if ((await store.countAttempts(ip, now - WINDOW)) > MAX_TRIES) return fail(429, "slow down");
    const b = await body(req), given = typeof b?.password === "string" ? b.password.slice(0, 200) : "";
    const s = await load();
    const who: Role | null = checkPassword(given, d.ownerPassword) ? "owner" : s.word && wordMatches(plainWord(given), s.word) ? "guest" : null;
    if (!who) { await store.pruneAttempts(now - ALL_WINDOW); return fail(401, "wrong"); }
    await store.clearAttempts(ip);
    if (who === "guest" && waiting(s)) return fail(423, "not yet", { openAt: s.openAt });
    return json({ role: who }, 200, { "set-cookie": setCookie(sign(d.secret, who, now), d.secure) });
  };
  const logout: Handler = async () => json({}, 200, { "set-cookie": clearCookie(d.secure) });
  const me: Handler = async (req) => { const r = role(req); return json({ role: r === "guest" && waiting(await load()) ? null : r }); };

  const content = inside(async (_req, _p, s) => json({ letter: s.letter, items: await shown(s) }));
  const edit = owner(async () => owned(await load()));

  // Any of: letter, items, openAt, word. What isn't sent stays as it is.
  const save = owner(async (req) => {
    const b = await body(req);
    if (!b) return fail(400, "bad json");
    const s = await load();
    if ("letter" in b) s.letter = cleanLetter(b.letter);
    if ("items" in b) s.items = cleanItems(b.items, new Set((await store.listMedia()).map((m) => m.id)));
    if ("openAt" in b) {
      if (b.openAt !== null && !(typeof b.openAt === "number" && Number.isFinite(b.openAt))) return fail(400, "bad date");
      s.openAt = b.openAt as number | null;
    }
    if ("word" in b) {
      const w = typeof b.word === "string" ? plainWord(b.word) : "";
      if (w.length < MIN_WORD || w.length > 100) return fail(400, `use at least ${MIN_WORD} letters`);
      if (checkPassword(w, plainWord(d.ownerPassword))) return fail(400, "that is your own password");
      s.word = hashWord(w);
    }
    await store.setState(encrypt(key, Buffer.from(JSON.stringify(s))), d.now());
    return owned(s);
  });

  const addMedia = owner(async (req) => {
    const b = await body(req), type = String(b?.type ?? ""), kind = TYPES[type], size = Number(b?.size);
    if (!kind) return fail(415, "photos and videos only");
    if (!Number.isInteger(size) || size < 1) return fail(400, "empty");
    if (size > MAX_BYTES) return fail(413, "too large");
    const px = (x: unknown) => Math.max(1, Math.min(20_000, Math.round(Number(x)) || 1));
    const m = { id: randomUUID() as string, kind, type, w: px(b?.w), h: px(b?.h), size, parts: Math.ceil(size / PART) };
    await store.addMedia(m, d.now());
    return json({ id: m.id, parts: m.parts }, 201);
  });
  const putPart = owner(async (req, p) => {
    const m = p.id && UUID.test(p.id) ? await store.getMedia(p.id) : null, small = p.part === "small", n = small ? -1 : Number(p.part);
    if (!m || !Number.isInteger(n) || n < -1 || n >= m.parts || (n === -1 && !small)) return fail(404, "no such piece");
    const bytes = Buffer.from(await req.arrayBuffer());
    const want = n < m.parts - 1 ? PART : m.size - PART * (m.parts - 1);
    if (small ? !bytes.length || bytes.length > PART : bytes.length !== want) return fail(400, "that piece is the wrong size");
    const old = await store.setPart(m.id, n, await blobs.put(randomUUID().replace(/-/g, ""), encrypt(key, bytes)));
    if (old) await blobs.del([old]).catch(() => {});
    return json({});
  });
  const removeMedia = owner(async (_req, p) => {
    if (!p.id || !UUID.test(p.id)) return fail(404, "no such file");
    const s = await load(), items = s.items.filter((i) => i.id !== p.id);
    if (items.length !== s.items.length) { s.items = items; await store.setState(encrypt(key, Buffer.from(JSON.stringify(s))), d.now()); }
    await blobs.del(await store.deleteMedia(p.id)).catch(() => {});
    return json({});
  });
  // Pieces are decrypted one at a time and streamed, so a long clip never has to fit in one response body.
  const getMedia = inside(async (req, p, s, r) => {
    const m = p.id && UUID.test(p.id) ? await store.getMedia(p.id) : null;
    if (!m || (r === "guest" && !s.items.some((i) => i.id === m.id))) return fail(404, "no such file");
    const small = new URL(req.url).searchParams.has("small");
    const parts = (await store.listParts(m.id)).filter((x) => (x.part < 0) === small);
    if (parts.length !== (small ? 1 : m.parts)) return fail(404, "no such file");
    let i = 0;
    const stream = new ReadableStream<Uint8Array>({
      async pull(c) { if (i >= parts.length) return c.close(); c.enqueue(new Uint8Array(decrypt(key, await blobs.get(parts[i++].key)))); },
    });
    return new Response(stream, { headers: { "content-type": small ? "image/jpeg" : m.type, "x-content-type-options": "nosniff", "cache-control": "private, max-age=2592000, immutable" } });
  });

  const reply = inside(async (req, _p, _s, r) => {
    const text = cleanReply((await body(req))?.text);
    if (!text) return fail(400, "empty");
    if (r === "owner") return json({ preview: true });            // Haziq trying it out shouldn't write to himself
    if ((await store.countReplies()) >= MAX_REPLIES) return fail(429, "that is a lot of notes");
    await store.addReply(randomUUID(), encrypt(key, Buffer.from(text)), d.now());
    return json({}, 201);
  });

  return { login, logout, me, content, edit, save, addMedia, putPart, removeMedia, getMedia, reply };
}
export type Api = ReturnType<typeof createApi>;
