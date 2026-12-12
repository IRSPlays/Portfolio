// The copy of a draft kept on this device, and which copy wins when a letter is opened for writing.
import type { Doc } from "./doc.ts";

// base: the server's updatedAt this copy was built on. at: when this device last changed it.
export type Local = { title: string; doc: Doc; dirty: boolean; base: number; at: number };

// "local": this device has unsent words on top of the server's latest. "conflict": it has unsent words, but the
// server changed since (another device): keep the server copy and ask. Never overwrite silently.
export function chooseDraft(local: Local | null, serverUpdatedAt: number): "server" | "local" | "conflict" {
  if (!local?.dirty) return "server";
  return typeof local.base === "number" && local.base >= serverUpdatedAt ? "local" : "conflict";
}

const keyOf = (id: string) => `letter:draft:${id}`;
export function readLocal(id: string): Local | null {
  try { return JSON.parse(localStorage.getItem(keyOf(id)) || "null"); } catch { return null; }
}
export const writeLocal = (id: string, v: Local) => { try { localStorage.setItem(keyOf(id), JSON.stringify(v)); } catch {} };
export const clearLocal = (id: string) => { try { localStorage.removeItem(keyOf(id)); } catch {} };
