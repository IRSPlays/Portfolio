"use client";
import { useEffect, useRef, useState } from "react";
import { peaksOf, pickMime } from "@/lib/chat/media";
import { fmtDur } from "./bits";

const MAX_S = 300;
type Rec = { rec: MediaRecorder; stream: MediaStream; ctx: AudioContext; chunks: Blob[]; t0: number; raf: number; mime: string };

// Hold the mic to talk, let go to send. Slide left to cancel, slide up to lock (hands-free).
// A quick tap (or a click on desktop) starts a locked recording straight away.
export default function VoiceRecorder({ onSend, onActive, onError }: {
  onSend: (blob: Blob, duration: number, peaks: number[]) => void; onActive: (on: boolean) => void; onError: (msg: string) => void;
}) {
  const [state, setState] = useState<"idle" | "starting" | "holding" | "locked">("idle");
  const [secs, setSecs] = useState(0), [levels, setLevels] = useState<number[]>([]), [drag, setDrag] = useState({ x: 0, y: 0 });
  const [blocked, setBlocked] = useState(false);
  const lockOnStart = useRef(false);
  const r = useRef<Rec | null>(null), down = useRef({ x: 0, y: 0, t: 0 }), wantStop = useRef<null | boolean>(null), stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => () => { if (r.current) finish(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function start(locked: boolean) {
    setState("starting"); onActive(true);
    let stream: MediaStream | null = null, ctx: AudioContext | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const mime = pickMime((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 64000 } : undefined);
      ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      const cur: Rec = { rec, stream, ctx, chunks: [], t0: performance.now(), raf: 0, mime: rec.mimeType || mime };
      rec.ondataavailable = (e) => e.data.size && cur.chunks.push(e.data);
      rec.start(250);
      r.current = cur;
      const tick = () => {
        an.getByteTimeDomainData(buf);
        let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128) / 128);
        setLevels((l) => [...l.slice(-39), Math.min(1, peak * 2.2)]);
        const s = (performance.now() - cur.t0) / 1000;
        setSecs(s);
        if (s >= MAX_S) { finish(true); return; }
        cur.raf = requestAnimationFrame(tick);
      };
      cur.raf = requestAnimationFrame(tick);
      setState(locked || lockOnStart.current ? "locked" : "holding"); lockOnStart.current = false;
      if (wantStop.current !== null) { const send = wantStop.current; wantStop.current = null; finish(send); }
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop()); // never leave the mic on after a failed start
      void ctx?.close().catch(() => {});
      setState("idle"); onActive(false);
      const name = (e as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") { setBlocked(true); onError("mic blocked — allow it in your browser's site settings to send voice notes"); }
      else if (name === "NotFoundError") { setBlocked(true); onError("no microphone found"); }
      else onError("couldn't start recording");
    }
  }

  function finish(send: boolean) {
    const cur = r.current;
    if (!cur) { if (stateRef.current === "starting") wantStop.current = send; return; }
    r.current = null;
    cancelAnimationFrame(cur.raf);
    const duration = (performance.now() - cur.t0) / 1000;
    cur.rec.onstop = async () => {
      cur.stream.getTracks().forEach((t) => t.stop());
      void cur.ctx.close();
      if (send && duration >= 0.6) {
        const blob = new Blob(cur.chunks, { type: cur.mime || "audio/webm" });
        onSend(blob, Math.min(duration, MAX_S), await peaksOf(blob));
      }
    };
    if (cur.rec.state !== "inactive") cur.rec.stop(); else cur.rec.onstop?.(new Event("stop"));
    setState("idle"); setLevels([]); setSecs(0); setDrag({ x: 0, y: 0 }); onActive(false);
  }

  const onDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (blocked || state === "locked") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    down.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    void start(false);
  };
  const onMove = (e: React.PointerEvent) => {
    if (stateRef.current !== "holding" && stateRef.current !== "starting") return;
    const dx = Math.min(0, e.clientX - down.current.x), dy = Math.min(0, e.clientY - down.current.y);
    setDrag({ x: dx, y: dy });
    if (dx < -90) finish(false);
    else if (dy < -70) { setState("locked"); setDrag({ x: 0, y: 0 }); }
  };
  const onUp = () => {
    const s = stateRef.current;
    if (s !== "holding" && s !== "starting") return;
    if (performance.now() - down.current.t < 300) { if (s === "holding") setState("locked"); else lockOnStart.current = true; setDrag({ x: 0, y: 0 }); return; }
    finish(true);
  };

  const active = state !== "idle";
  return (
    <>
      {active && (
        <div className="ch-rec" role="status" aria-live="polite">
          {state === "locked" && <button className="ch-rec-trash" onClick={() => finish(false)} aria-label="Discard recording">
            <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg></button>}
          <span className="ch-rec-dot" />
          <span className="ch-rec-time">{fmtDur(secs)}</span>
          <span className="ch-rec-bars">{levels.map((l, i) => <i key={i} style={{ height: `${12 + l * 88}%` }} />)}</span>
          {state !== "locked" && <span className="ch-rec-hint" style={{ translate: `${drag.x * 0.6}px 0`, opacity: 1 + drag.x / 110 }}>‹ slide to cancel</span>}
        </div>
      )}
      {(state === "holding" || state === "starting") && <span className="ch-rec-lock" style={{ translate: `0 ${drag.y * 0.5}px` }} aria-hidden>🔒<small>↑</small></span>}
      {state === "locked" ? (
        <button className="ch-send" onClick={() => finish(true)} aria-label="Send voice note">
          <svg viewBox="0 0 24 24"><path d="M3.4 20.4 21 12 3.4 3.6l-.1 6.5L15 12 3.3 13.9z" /></svg>
        </button>
      ) : (
        <button className={`ch-icon ch-mic ${active ? "is-rec" : ""}`} disabled={blocked} aria-label={blocked ? "Microphone unavailable" : "Hold to record a voice note"}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => finish(false)}
          onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && state === "idle") { e.preventDefault(); void start(true); } }}
          onContextMenu={(e) => e.preventDefault()} style={{ translate: `${drag.x}px ${drag.y}px` }}>
          <svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
        </button>
      )}
    </>
  );
}
