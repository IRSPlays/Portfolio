"use client";
import { useEffect, useRef, useState } from "react";
import { getLetter, sealLetter, saveLetter, LetterApiError, type LetterMeta, type SealBody } from "@/lib/letter/client";
import { addYears, revealInstant, formatDate, zoneCity, localZone } from "@/lib/letter/time";
import { clearLocal, readLocal } from "./useAutosave";
import Envelope from "./Envelope";
import { CypherC, reducedMotion } from "./bits";

type Props = { id: string; skew: number; onBack: () => void; onSealed: (l: LetterMeta, msg: string) => void };
type Mode = { k: "years"; y: number } | { k: "date" } | { k: "when" };

const SIG_KEY = "letter:signature";
const HOLD_MS = 1300;
const RING = 377; // circumference of r=60

function untilWords(days: number) {
  const pl = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (days >= 360) return pl(Math.max(1, Math.round(days / 365.25)), "year");
  if (days >= 45) return pl(Math.round(days / 30.44), "month");
  return pl(days, "day");
}

export default function Seal({ id, skew, onBack, onSealed }: Props) {
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<Mode>({ k: "years", y: 5 });
  const [date, setDate] = useState("");
  const [when, setWhen] = useState("");
  const [name, setName] = useState("Haziq");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  // Read once, on the client: the reveal is midnight in this device's zone. (A ref filled in an effect could still
  // be "UTC" when the hold finishes, since nothing re-renders.)
  const [zone] = useState(localZone);
  const tz = { current: zone };
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (f: () => void, ms: number) => { timers.current.push(setTimeout(f, ms)); };
  const ringRef = useRef<SVGCircleElement>(null);
  const hold = useRef<{ raf: number; t0: number } | null>(null);
  const whenRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try { const s = localStorage.getItem(SIG_KEY); if (s) setName(s); } catch {}
    getLetter(id).then(({ letter }) => { if (letter.state !== "draft") onBack(); else setTitle(letter.title); }).catch(() => {});
    const t = timers.current;
    return () => { t.forEach(clearTimeout); if (hold.current) cancelAnimationFrame(hold.current.raf); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = Date.now() + skew;
  const dateISO = mode.k === "years" ? addYears(now, mode.y, tz.current) : mode.k === "date" ? date : "";
  const revealAt = dateISO ? revealInstant(dateISO, tz.current) : null;
  const days = revealAt ? Math.ceil((revealAt - now) / 86400e3) : 0;
  const tomorrow = addYears(now + 86400e3, 0, tz.current);
  const maxDate = addYears(now, 100, tz.current);
  const condition = when.trim().replace(/\s+/g, " ");
  const valid = mode.k === "when" ? condition.length >= 2 : !!revealAt && revealAt > now && name.trim().length > 0;
  const ready = valid && name.trim().length > 0 && !busy && !stage;

  const setRing = (p: number) => { if (ringRef.current) ringRef.current.style.strokeDashoffset = String(RING * (1 - p)); };
  const startHold = () => {
    if (!ready || hold.current) return;
    setError("");
    const t0 = performance.now();
    const tick = (n: number) => {
      const p = Math.min(1, (n - t0) / HOLD_MS);
      setRing(p);
      if (p < 1) hold.current = { raf: requestAnimationFrame(tick), t0 };
      else { hold.current = null; void doSeal(); }
    };
    hold.current = { raf: requestAnimationFrame(tick), t0 };
  };
  const endHold = () => {
    if (!hold.current) return;
    cancelAnimationFrame(hold.current.raf); hold.current = null;
    ringRef.current?.animate([{ strokeDashoffset: ringRef.current.style.strokeDashoffset }, { strokeDashoffset: String(RING) }], { duration: 300, easing: "ease-out" });
    setRing(0);
  };

  async function doSeal() {
    setBusy(true);
    const signature = name.trim().slice(0, 60);
    try { localStorage.setItem(SIG_KEY, signature); } catch {}
    // Words still only on this device (e.g. the browser Back button skipped Write's save) go up before the seal.
    const local = readLocal(id);
    if (local?.dirty) {
      try { await saveLetter(id, { title: local.title, doc: local.doc }); }
      catch { setBusy(false); setRing(0); setError("your last words haven't reached the server yet. go back and let them save first."); return; }
    }
    const body: SealBody = mode.k === "when" ? { openWhen: condition, signature } : { revealAt: revealAt!, revealTz: tz.current, signature };
    try {
      const { letter } = await sealLetter(id, body);
      clearLocal(id);
      const msg = mode.k === "when" ? "sealed. it'll be here when you need it." : `sealed. see you in ${untilWords(days)}.`;
      if (reducedMotion()) { setStage("s5"); later(() => onSealed(letter, msg), 300); return; }
      ([["s1", 0], ["s2", 500], ["s3", 1300], ["s4", 2200], ["s5", 3300]] as const).forEach(([c, t]) => later(() => setStage(c), t));
      later(() => onSealed(letter, msg), 4600);
    } catch (e) {
      setBusy(false); setRing(0);
      const s = e instanceof LetterApiError ? e.status : 0;
      setError(s === 0 ? "you're offline. it needs a connection to seal." : s === 409 ? "this letter is already sealed." : e instanceof Error ? e.message : "couldn't seal it");
    }
  }

  const pick = (m: Mode) => { setMode(m); setError(""); if (m.k === "when") setTimeout(() => whenRef.current?.focus(), 50); };
  const on = (m: Mode) => (mode.k === m.k && (m.k !== "years" || (mode as { y: number }).y === (m as { y: number }).y) ? "on" : "");
  const shown = revealAt ? formatDate(revealAt, tz.current) : "";

  return (
    <section className="lt-screen lt-seal-screen">
      <div className="lt-topbar"><button className="lt-ghost" onClick={onBack} disabled={!!stage}>← keep writing</button><span /></div>
      <div className="lt-seal-wrap">
        <div className="lt-seal-copy">
          <div className="lt-mono lt-k">sign &amp; seal</div>
          <h2>When should <em>you</em> read this?</h2>
          <div className="lt-presets" role="group" aria-label="When it opens">
            {[1, 5, 10].map((y) => <button key={y} className={on({ k: "years", y })} onClick={() => pick({ k: "years", y })}>in {y} {y === 1 ? "year" : "years"}</button>)}
            <label className={`lt-pickdate ${on({ k: "date" })}`}>
              <span>{mode.k === "date" && date ? formatDate(revealInstant(date, tz.current), tz.current) : "pick a date…"}</span>
              <input type="date" min={tomorrow} max={maxDate} value={date} aria-label="Pick a date"
                onChange={(e) => { setDate(e.target.value); pick({ k: "date" }); }}
                onClick={(e) => { pick({ k: "date" }); try { e.currentTarget.showPicker(); } catch {} }} />
            </label>
            <button className={on({ k: "when" })} onClick={() => pick({ k: "when" })}>open when…</button>
          </div>
          {mode.k === "when" && (
            <input ref={whenRef} className="lt-when" value={when} maxLength={120} placeholder="you get married" aria-label="Open when"
              onChange={(e) => setWhen(e.target.value)} />
          )}
          <div className="lt-datebig" aria-live="polite">
            {mode.k === "when"
              ? <><span className="lt-datebig-when">opens when {condition || "…"}</span><small>you decide the moment</small></>
              : mode.k === "date" && !date
                ? <>pick a day<small>opens at midnight · {zoneCity(tz.current)}</small></>
                : <>{shown}<small>opens at midnight · {zoneCity(tz.current)} · {days.toLocaleString()} {days === 1 ? "day" : "days"} from tonight</small></>}
          </div>
          <div className="lt-warn">
            {mode.k === "when"
              ? <>Once sealed, this stays shut until you break the seal, and then it unlocks a day later.</>
              : <>Once sealed, you can&apos;t read or change this letter until <b>{shown || "that day"}</b>. Not even with the password. That&apos;s the point.</>}
          </div>
          <label className="lt-signas">
            <span className="lt-mono">signed</span>
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-label="Signature" />
          </label>
          {error && <p className="lt-seal-err" role="alert">{error}</p>}
        </div>

        <div className={`lt-stage ${stage}`}>
          <div className="lt-mini" aria-hidden>
            <div className="lt-mini-ttl">{title || "Untitled"}</div>
            {[94, 88, 97, 72].map((w, i) => <div key={i} className="lt-ln" style={{ width: `${w}%` }} />)}
            {[90, 84, 60].map((w, i) => <div key={i} className="lt-ln" style={{ width: `${w}%`, marginTop: i ? 0 : 20 }} />)}
            <div className="lt-with">with love,</div>
            <div className="lt-sig"><span key={name}>{name.trim() || " "}</span></div>
          </div>
          <Envelope state="sealed" label={title || "Untitled"} width={360} className="lt-envbig" />
          <button className={`lt-holdseal${busy ? " busy" : ""}`} aria-label="Press and hold to seal" disabled={!ready}
            onPointerDown={(e) => { e.preventDefault(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); startHold(); }}
            onPointerUp={endHold} onPointerCancel={endHold} onPointerLeave={endHold} onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); startHold(); } }}
            onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") endHold(); }}>
            <svg className="lt-ring" viewBox="0 0 128 128"><circle cx="64" cy="64" r="60" stroke="rgba(238,243,234,.15)" /><circle ref={ringRef} cx="64" cy="64" r="60" stroke="#7cf2b0" strokeDasharray={RING} strokeDashoffset={RING} /></svg>
            <div className="lt-wax" /><CypherC className="lt-c" />
            <span className="lt-lbl lt-mono">{busy ? "sealing…" : !valid ? (mode.k === "when" ? "write the moment" : "pick a day") : "hold to seal"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
