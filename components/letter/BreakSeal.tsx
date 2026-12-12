"use client";
import { useEffect, useRef, useState } from "react";
import { breakSeal, LetterApiError, type LetterMeta } from "@/lib/letter/client";
import { conditionMatches } from "@/lib/letter/server/timelock";
import Envelope from "./Envelope";
import { CypherC } from "./bits";

type Props = { letter: LetterMeta; onClose: () => void; onBroken: (l: LetterMeta) => void };
const HOLD_MS = 1300, RING = 377;

// Breaking an "open when…" seal: type the moment to prove you mean it, hold, and it unlocks a day later.
export default function BreakSeal({ letter, onClose, onBroken }: Props) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [leaving, setLeaving] = useState(false);
  const ring = useRef<SVGCircleElement>(null);
  const hold = useRef<number | null>(null);
  const ok = conditionMatches(letter.openWhen ?? "", typed);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) close(); };
    addEventListener("keydown", k);
    return () => { removeEventListener("keydown", k); if (hold.current) cancelAnimationFrame(hold.current); };
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { setLeaving(true); setTimeout(onClose, 300); };
  const setRing = (p: number) => { if (ring.current) ring.current.style.strokeDashoffset = String(RING * (1 - p)); };
  const start = () => {
    if (!ok || busy || hold.current) return;
    const t0 = performance.now();
    const tick = (n: number) => {
      const p = Math.min(1, (n - t0) / HOLD_MS); setRing(p);
      if (p < 1) hold.current = requestAnimationFrame(tick); else { hold.current = null; void go(); }
    };
    hold.current = requestAnimationFrame(tick);
  };
  const end = () => { if (hold.current) { cancelAnimationFrame(hold.current); hold.current = null; setRing(0); } };

  async function go() {
    setBusy(true); setErr("");
    try { const { letter: l } = await breakSeal(letter.id, typed); onBroken(l); }
    catch (e) {
      setBusy(false); setRing(0);
      const s = e instanceof LetterApiError ? e.status : 0;
      setErr(s === 0 ? "you're offline." : s === 400 || s === 403 ? "that's not quite what you wrote on it." : "couldn't break it. try again.");
    }
  }

  return (
    <div className={`lt-modal${leaving ? " leaving" : ""}`} role="dialog" aria-modal="true" aria-label="Break the seal" onClick={(e) => { if (e.target === e.currentTarget && !busy) close(); }}>
      <div className="lt-break">
        <button className="lt-x lt-mono" onClick={close} aria-label="Close">esc</button>
        <Envelope state="sealed" label={letter.title || "Untitled"} width={300} tilt={-2} className={busy ? "cracking" : ""} />
        <div className="lt-mono lt-k">break the seal</div>
        <h3>open when <em>{letter.openWhen}</em></h3>
        <p className="lt-break-sub">Type it to confirm. It unlocks a day after you break it, and you can change your mind until then.</p>
        <input value={typed} onChange={(e) => { setTyped(e.target.value); setErr(""); }} placeholder={letter.openWhen ?? ""} aria-label="Type the moment to confirm" autoFocus
          className={ok ? "match" : ""} onKeyDown={(e) => e.stopPropagation()} />
        {err && <p className="lt-seal-err" role="alert">{err}</p>}
        <button className="lt-holdseal lt-holdbreak" aria-label="Press and hold to break the seal" disabled={!ok || busy}
          onPointerDown={(e) => { e.preventDefault(); start(); }} onPointerUp={end} onPointerLeave={end} onPointerCancel={end} onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } }}
          onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") end(); }}>
          <svg className="lt-ring" viewBox="0 0 128 128"><circle cx="64" cy="64" r="60" stroke="rgba(238,243,234,.15)" /><circle ref={ring} cx="64" cy="64" r="60" stroke="#ffd66b" strokeDasharray={RING} strokeDashoffset={RING} /></svg>
          <div className="lt-wax" /><CypherC className="lt-c" />
          <span className="lt-lbl lt-mono">{busy ? "breaking…" : ok ? "hold to break" : "type it first"}</span>
        </button>
      </div>
    </div>
  );
}
