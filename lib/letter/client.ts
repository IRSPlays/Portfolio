// Browser fetchers for /letter/api. Shapes mirror lib/letter/server/api.ts.
import type { Doc } from "./doc.ts";

import type { LetterMeta, Postscript } from "./server/api.ts";
export type { LetterMeta, Postscript } from "./server/api.ts";
export type { LockState } from "./server/timelock.ts";
export type FullLetter = { letter: LetterMeta; doc?: Doc; postscripts?: Postscript[] };
export type SealBody = { revealAt: number; revealTz: string; signature: string } | { openWhen: string; signature: string };

export class LetterApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const BASE = "/letter/api";
async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (typeof init.body === "string") headers.set("content-type", "application/json");
  let res: Response;
  try { res = await fetch(BASE + path, { ...init, headers, credentials: "same-origin", cache: "no-store" }); }
  catch { throw new LetterApiError(0, "offline"); }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new LetterApiError(res.status, (data as { error?: string }).error || `error ${res.status}`);
  return data as T;
}
const send = (method: string, body?: unknown): RequestInit => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const login = (password: string) => call<void>("/auth", send("POST", { password }));
export const logout = () => call<void>("/auth", send("DELETE"));
export const listLetters = () => call<{ letters: LetterMeta[]; now: number }>("/letters");
export const createLetter = () => call<{ letter: LetterMeta }>("/letters", send("POST"));
export const getLetter = (id: string) => call<FullLetter>(`/letters/${id}`);
export const saveLetter = (id: string, body: { title: string; doc: Doc }) => call<{ letter: LetterMeta }>(`/letters/${id}`, send("PUT", body));
export const deleteLetter = (id: string) => call<void>(`/letters/${id}`, send("DELETE"));
export const sealLetter = (id: string, body: SealBody) => call<{ letter: LetterMeta }>(`/letters/${id}/seal`, send("POST", body));
export const breakSeal = (id: string, confirm: string) => call<{ letter: LetterMeta }>(`/letters/${id}/break`, send("POST", { confirm }));
export const cancelBreak = (id: string) => call<{ letter: LetterMeta }>(`/letters/${id}/break`, send("DELETE"));
export const openLetter = (id: string) => call<Required<FullLetter>>(`/letters/${id}/open`, send("POST"));
export const addPostscript = (id: string, text: string) => call<{ postscript: Postscript }>(`/letters/${id}/ps`, send("POST", { text }));
export const uploadPhoto = (letterId: string, blob: Blob, width: number, height: number) =>
  call<{ photo: { id: string; width: number; height: number } }>(`/photos?letter=${letterId}`, {
    method: "POST", body: blob, headers: { "content-type": blob.type || "image/webp", "x-width": String(width), "x-height": String(height) },
  });
export const photoUrl = (id: string) => `${BASE}/photos/${id}`;
export const backupUrl = `${BASE}/backup`;
