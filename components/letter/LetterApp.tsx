"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import SkyShader from "@/components/SkyShader";
import type { FullLetter, LetterMeta, LockState } from "@/lib/letter/client";
import { listLetters, createLetter, logout, cancelBreak, LetterApiError } from "@/lib/letter/client";
import { formatDate, formatTime } from "@/lib/letter/time";
import Gate from "./Gate";
import Shelf from "./Shelf";
import Write from "./Write";
import Seal from "./Seal";
import Open from "./Open";
import Read from "./Read";
import BreakSeal from "./BreakSeal";

export type View = "shelf" | "write" | "seal" | "open" | "read";
type Stage = "checking" | "locked" | "in";
type Toast = { text: string; sub?: string; action?: { label: string; run: () => void } } | null;

const WARM: Record<View | "gate", number> = { gate: 0, shelf: .25, write: .15, seal: .4, open: .85, read: .6 };

function fromUrl(): { v: View; id: string | null } {
  const q = new URLSearchParams(location.search);
  const v = q.get("v") as View | null;
  const id = q.get("id");
  return v && ["write", "seal", "open", "read"].includes(v) && id ? { v, id } : { v: "shelf", id: null };
}

export default function LetterApp() {
  const [stage, setStage] = useState<Stage>("checking");
  const [view, setView] = useState<{ v: View; id: string | null }>({ v: "shelf", id: null });
  const [letters, setLetters] = useState<LetterMeta[]>([]);
  const [skew, setSkew] = useState(0);
  const [toast, setToast] = useState<Toast>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [opened, setOpened] = useState<Required<FullLetter> | null>(null);
  const [breaking, setBreaking] = useState<LetterMeta | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const say = useCallback((t: Toast, ms = 3200) => {
    setToast(t); clearTimeout(toastTimer.current);
    if (t) toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await listLetters();
      setLetters(r.letters); setSkew(r.now - Date.now()); setStage("in");
      return true;
    } catch (e) {
      if (e instanceof LetterApiError && e.status === 401) setStage("locked");
      else say({ text: "couldn't reach your letters", sub: "check your connection" });
      return false;
    }
  }, [say]);

  const go = useCallback((v: View, id: string | null = null, replace = false) => {
    const url = v === "shelf" ? location.pathname : `${location.pathname}?v=${v}&id=${id}`;
    history[replace ? "replaceState" : "pushState"]({}, "", url);
    setView({ v, id });
    if (v === "shelf") void refresh();
  }, [refresh]);

  useEffect(() => {
    setView(fromUrl());
    void refresh().then((ok) => { if (!ok) setStage((s) => (s === "checking" ? "locked" : s)); });
    const pop = () => { setView(fromUrl()); void refresh(); };
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, [refresh]);

  const pick = (l: LetterMeta, s: LockState) => {
    if (s === "draft") return go("write", l.id);
    if (s === "ready") return go("open", l.id);
    if (s === "opened") { setOpened(null); return go("read", l.id); }
    if (s === "waiting") return say({
      text: `unlocks ${formatTime(l.revealAt!)}`, sub: "you broke the seal. it opens a day later.",
      action: { label: "cancel, keep it sealed", run: async () => { await cancelBreak(l.id); say({ text: "kept sealed." }); void refresh(); } },
    }, 6000);
    if (l.openWhen) { say(null); return setBreaking(l); } // a toast would sit on top of the modal and catch the hold
    say({ text: `sealed until ${formatDate(l.revealAt!, l.revealTz ?? undefined)}`, sub: "no peeking" });
  };

  const newLetter = async () => {
    try { const { letter } = await createLetter(); go("write", letter.id); }
    catch { say({ text: "couldn't start a letter", sub: "try again in a moment" }); }
  };

  const signOut = async () => { await logout().catch(() => {}); setLetters([]); setStage("locked"); history.replaceState({}, "", location.pathname); };

  const v = stage === "in" ? view.v : "gate";
  return (
    <main className="lt-root" data-view={v}>
      <SkyShader className="lt-sky" warm={WARM[v]} lift={.35 - WARM[v] * .3} />
      <div className="lt-veil" /><div className="lt-grain" />

      {stage === "checking" && <section className="lt-screen lt-center"><div className="lt-spinner" aria-label="loading" /></section>}
      {stage === "locked" && <Gate onIn={() => { void refresh(); setView(fromUrl()); }} />}
      {stage === "in" && view.v === "shelf" && (
        <Shelf letters={letters} skew={skew} fresh={fresh} onPick={pick} onNew={newLetter} onSignOut={signOut} />
      )}
      {stage === "in" && view.v === "write" && view.id && (
        <Write key={view.id} id={view.id} onBack={() => go("shelf")} onSeal={() => go("seal", view.id)} onSignedOut={() => setStage("locked")} />
      )}
      {stage === "in" && view.v === "seal" && view.id && (
        <Seal key={view.id} id={view.id} skew={skew} onBack={() => go("write", view.id)}
          onSealed={(l, msg) => { setFresh(l.id); go("shelf"); say({ text: msg }, 4200); }} />
      )}
      {stage === "in" && view.v === "open" && view.id && (
        <Open key={view.id} id={view.id} onBack={() => go("shelf")}
          onOpened={(data) => { setOpened(data); go("read", view.id, true); }}
          onError={(msg) => { go("shelf"); say({ text: msg }); }} />
      )}
      {stage === "in" && view.v === "read" && view.id && (
        <Read key={view.id} id={view.id} skew={skew} initial={opened?.letter.id === view.id ? opened : null} onBack={() => go("shelf")} />
      )}
      {breaking && (
        <BreakSeal letter={breaking} onClose={() => setBreaking(null)}
          onBroken={(l) => { setBreaking(null); setFresh(l.id); void refresh(); say({ text: `seal broken. it unlocks ${formatTime(l.revealAt!)}.`, sub: "changed your mind? tap it to cancel." }, 5000); }} />
      )}

      <div className={`lt-toast${toast ? " on" : ""}`} role="status" aria-live="polite">
        {toast && <>{toast.text}{toast.sub && <small className="lt-mono">{toast.sub}</small>}
          {toast.action && <button onClick={() => { toast.action!.run(); }}>{toast.action.label}</button>}</>}
      </div>
    </main>
  );
}
