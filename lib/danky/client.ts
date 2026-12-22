// Browser side of /dankydanky/api.
import { PART, type Content, type Me, type Owned } from "./doc.ts";
import { zip } from "./zip.ts";
import type { Ready } from "./media.ts";
import type { Unlock } from "./scene/walk.js";

export class DankyError extends Error {
  constructor(public status: number, message: string, public openAt?: number) { super(message); }
}
const BASE = "/dankydanky/api";
async function call<T>(path: string, method = "GET", body?: object | Blob): Promise<T> {
  let res: Response;
  try { res = await fetch(BASE + path, { method, body: body instanceof Blob ? body : body && JSON.stringify(body), credentials: "same-origin", cache: "no-store" }); }
  catch { throw new DankyError(0, "offline"); }
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new DankyError(res.status, d.error || `error ${res.status}`, d.openAt);
  return d as T;
}

export const me = () => call<Me>("/auth");
export const login = (password: string) => call<Me>("/auth", "POST", { password });
export const logout = () => call<object>("/auth", "DELETE");
export const content = () => call<Content>("/content");
export const owned = () => call<Owned>("/edit");
export type Patch = { letter?: string; items?: { id: string; back: string }[]; openAt?: number | null; word?: string };
export const save = (p: Patch) => call<Owned>("/edit", "PUT", p);
export const url = (id: string, small = false) => `${BASE}/media/${id}${small ? "?small" : ""}`;
export const removeMedia = (id: string) => call<object>(`/media/${id}`, "DELETE");

export async function unlock(word: string): Promise<Unlock> {
  try { await login(word); return { ok: true }; }
  catch (e) {
    const s = e instanceof DankyError ? e : null;
    return s?.status === 423 && s.openAt ? { openAt: s.openAt } : s?.status === 401 ? { wrong: true } : s?.status === 429 ? { slow: true } : { offline: true };
  }
}
export async function reply(text: string): Promise<"sent" | "preview" | "failed"> {
  try { return (await call<{ preview?: true }>("/reply", "POST", { text })).preview ? "preview" : "sent"; } catch { return "failed"; }
}

// Files go up in pieces, because one request can only carry 4.5 MB. A dropped piece is sent again.
export async function upload(m: Ready, step: (done: number) => void): Promise<string> {
  const again = async <T>(fn: () => Promise<T>): Promise<T> => {
    for (let i = 1; ; i++) try { return await fn(); } catch (e) { if (i > 3 || (e instanceof DankyError && e.status >= 400 && e.status < 500)) throw e; await new Promise((r) => setTimeout(r, 900 * i)); }
  };
  const { id, parts } = await again(() => call<{ id: string; parts: number }>("/media", "POST", { type: m.full.type.split(";")[0], w: m.w, h: m.h, size: m.full.size }));
  await again(() => call(`/media/${id}/small`, "PUT", m.small));
  for (let i = 0; i < parts; i++) { await again(() => call(`/media/${id}/${i}`, "PUT", m.full.slice(i * PART, (i + 1) * PART))); step((i + 1) / parts); }
  return id;
}

const EXT: Record<string, string> = { "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm" };
export async function keepsake(postcard: Blob | null, c: Content, step: (i: number, n: number) => void) {
  const files: { name: string; blob: Blob }[] = [];
  if (postcard) files.push({ name: "postcard.jpg", blob: postcard });
  if (c.letter.trim()) files.push({ name: "letter.txt", blob: new Blob([c.letter]) });
  const name = (i: number) => `${String(i + 1).padStart(2, "0")}.${EXT[c.items[i].type] ?? "jpg"}`;
  const backs = c.items.map((it, i) => (it.back.trim() ? `${name(i)}\n${it.back.trim()}\n` : "")).filter(Boolean);
  if (backs.length) files.push({ name: "on the backs.txt", blob: new Blob([backs.join("\n")]) });
  for (let i = 0; i < c.items.length; i++) {
    step(i + 1, c.items.length);
    const r = await fetch(url(c.items[i].id));
    if (!r.ok) throw new Error("download failed");
    files.push({ name: name(i), blob: await r.blob() });
  }
  const a = document.createElement("a"), u = URL.createObjectURL(await zip(files));
  a.href = u; a.download = "for-danky.zip"; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 60_000);
}
