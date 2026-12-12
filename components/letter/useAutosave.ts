"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Doc } from "@/lib/letter/doc";
import { saveLetter, LetterApiError } from "@/lib/letter/client";
import { writeLocal } from "@/lib/letter/draft";
export { readLocal, clearLocal } from "@/lib/letter/draft";

export type SaveStatus = "saved" | "saving" | "offline" | "error" | "signedout";
type Draft = { title: string; doc: Doc };

// Debounced save with a device-side copy: every edit lands in localStorage first, so a dead connection or a reload
// never loses words. The copy remembers which server version it was built on (base), so a stale copy can't
// silently overwrite newer writing from another device.
export function useAutosave(id: string) {
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [savedAt, setSavedAt] = useState<number>(Date.now());
  const latest = useRef<Draft | null>(null);
  const base = useRef(0);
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
        const { letter } = await saveLetter(id, d);
        savedVersion.current = v; base.current = letter.updatedAt; setSavedAt(Date.now());
        if (v === version.current) { writeLocal(id, { ...d, dirty: false, base: base.current, at: Date.now() }); setStatus("saved"); }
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
    writeLocal(id, { ...d, dirty: true, base: base.current, at: Date.now() });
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

  // Leaving the screen any way (browser Back, closing the tab, switching apps) sends what's pending.
  useEffect(() => {
    const out = () => { if (savedVersion.current !== version.current) void flush(); };
    const hidden = () => { if (document.visibilityState === "hidden") out(); };
    addEventListener("pagehide", out); document.addEventListener("visibilitychange", hidden);
    return () => { removeEventListener("pagehide", out); document.removeEventListener("visibilitychange", hidden); out(); };
  }, [flush]);

  const prime = useCallback((d: Draft, serverUpdatedAt: number, dirty: boolean) => {
    latest.current = d; base.current = serverUpdatedAt;
    if (dirty) { version.current++; void save(); }
  }, [save]);
  return { status, savedAt, change, flush, prime };
}
