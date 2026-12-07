"use client";
import { useEffect, useRef, useState } from "react";
import { fmtDur } from "./bits";

let current: HTMLAudioElement | null = null; // only one voice note plays at a time
const SPEEDS = [1, 1.5, 2];

export default function VoicePlayer({ src, duration, peaks }: { src: string; duration: number; peaks: number[] }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false), [pos, setPos] = useState(0), [speed, setSpeed] = useState(0), [broken, setBroken] = useState(false);
  const bars = peaks.length ? peaks : new Array(48).fill(0.3);

  useEffect(() => {
    const a = audio.current!;
    let raf = 0;
    const tick = () => { setPos(Math.min(1, a.currentTime / duration)); raf = requestAnimationFrame(tick); };
    const onPlay = () => { if (current && current !== a) current.pause(); current = a; setPlaying(true); raf = requestAnimationFrame(tick); };
    const onPause = () => { setPlaying(false); cancelAnimationFrame(raf); };
    const onEnd = () => { onPause(); setPos(0); a.currentTime = 0; };
    const onErr = () => { onPause(); setBroken(true); };
    a.addEventListener("play", onPlay); a.addEventListener("pause", onPause); a.addEventListener("ended", onEnd); a.addEventListener("error", onErr);
    return () => { cancelAnimationFrame(raf); a.removeEventListener("play", onPlay); a.removeEventListener("pause", onPause); a.removeEventListener("ended", onEnd); a.removeEventListener("error", onErr); };
  }, [duration]);

  const toggle = () => {
    const a = audio.current!;
    if (!a.paused) return a.pause();
    a.play().catch((e: DOMException) => { if (e.name === "NotSupportedError") setBroken(true); });
  };
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointermove" && e.buttons !== 1) return;
    const r = e.currentTarget.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    audio.current!.currentTime = f * duration; setPos(f);
  };
  const cycle = () => { const n = (speed + 1) % SPEEDS.length; setSpeed(n); audio.current!.playbackRate = SPEEDS[n]; };

  return (
    <div className="ch-voice">
      <button className="ch-play" onClick={toggle} aria-label={playing ? "Pause" : "Play voice note"}>
        {playing ? <svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          : <svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>}
      </button>
      <div className="ch-wave" onPointerDown={seek} onPointerMove={seek} role="slider" aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(pos * duration)} tabIndex={0}
        onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const a = audio.current!; a.currentTime = Math.max(0, Math.min(duration, a.currentTime + (e.key === "ArrowRight" ? 3 : -3))); setPos(a.currentTime / duration); } }}>
        {bars.map((b, i) => <i key={i} className={i / bars.length < pos ? "on" : ""} style={{ height: `${18 + b * 82}%` }} />)}
      </div>
      <span className="ch-vtime">{fmtDur(playing || pos ? pos * duration : duration)}</span>
      <button className="ch-speed" onClick={cycle} aria-label="Playback speed">{SPEEDS[speed]}×</button>
      <audio ref={audio} src={src} preload="metadata" />
      {broken && <span className="ch-vbroken" role="alert">can&apos;t play this voice note on this device</span>}
    </div>
  );
}
