"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Doc } from "@/lib/letter/doc";
import { saveLetter, LetterApiError } from "@/lib/letter/client";

export type SaveStatus = "saved" | "saving" | "offline" | "error" | "signedout";
type Draft = { title: string; doc: Doc };
type Local = Draft & { dirty: boolean };

const keyOf = (id: string) => `letter:draft:${id}`;
export function readLocal(id: string): Local | null {
  try { return JSON.parse(localStorage.getItem(keyOf(id)) || "null"); } catch { return null; }
}
export const clearLocal = (id: string) => { try { localStorage.removeItem(keyOf(id)); } catch {} };
const writeLocal = (id: string, v: Local) => { try { localStorage.setItem(keyOf(id), JSON.stringify(v)); } catch {} };

// Debounced save with a device-side copy: every edit lands in localStorage first, so a dead connection or a reload never loses words.
export function useAutosave(id: string) {
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [savedAt, setSavedAt] = useState<number>(Date.now());
  const latest = useRef<Draft | null>(null);
  const version = useRef(0), savedVersion = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inflight = useRef<Promise<void> | null>(null);

  const save = useCallback(async (): Promise<void> => {
    if (inflight.current) { await inflight.current; if (savedVersion.current === version.current) return; }
    const v = version.current, d = latest.current;
    if (!d || savedVersion.current === v) return;
    setStatus("saving");
    inflight.current = (async () => {
      try {
        await saveLetter(id, d);
        savedVersion.current = v; setSavedAt(Date.now());
        if (v === version.current) { writeLocal(id, { ...d, dirty: false }); setStatus("saved"); }
      } catch (e) {
        const s = e instanceof LetterApiError ? e.status : 0;
        setStatus(s === 0 ? "offline" : s === 401 ? "signedout" : "error");
      } finally { inflight.current = null; }
    })();
    await inflight.current;
    if (savedVersion.current !== version.current && version.current !== v) await save();
  }, [id]);

  const change = useCallback((d: Draft) => {
    latest.current = d; version.current++;
    writeLocal(id, { ...d, dirty: true });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 1500);
  }, [id, save]);

  const flush = useCallback(async () => { clearTimeout(timer.current); await save(); return savedVersion.current === version.current; }, [save]);

  // Keep trying while the server is unreachable, and the moment the browser says it's back.
  useEffect(() => {
    if (status !== "offline" && status !== "error") return;
    const retry = () => void save();
    const t = setInterval(retry, 5000);
    addEventListener("online", retry);
    return () => { clearInterval(t); removeEventListener("online", retry); };
  }, [status, save]);

  useEffect(() => () => clearTimeout(timer.current), []);
  return { status, savedAt, change, flush, prime: (d: Draft, dirty: boolean) => { latest.current = d; if (dirty) { version.current++; void save(); } } };
}
