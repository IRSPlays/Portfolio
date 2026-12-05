"use client";
import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/bus";

// Festive weather on one canvas: falling snow or rising lantern embers.
// Drawn from two tiny pre-rendered sprites, so even ~150 particles cost almost nothing.
// Pauses when off screen; a still scatter for reduced motion; fades out when switched off.

type Kind = "snow" | "embers";
type P = { x: number; y: number; r: number; v: number; a: number; ph: number; amp: number };

function sprite(kind: Kind) {
  const s = 32, c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  if (kind === "snow") {
    grd.addColorStop(0, "rgba(244,248,255,1)"); grd.addColorStop(0.45, "rgba(244,248,255,.9)"); grd.addColorStop(1, "rgba(244,248,255,0)");
  } else {
    grd.addColorStop(0, "rgba(255,246,220,1)"); grd.addColorStop(0.25, "rgba(255,217,138,.95)"); grd.addColorStop(0.6, "rgba(255,170,70,.28)"); grd.addColorStop(1, "rgba(255,170,70,0)");
  }
  g.fillStyle = grd; g.fillRect(0, 0, s, s);
  return c;
}

export default function Weather({ kind, on, className = "", density = 1 }: { kind: Kind; on: boolean; className?: string; density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const onRef = useRef(on);
  const kick = useRef<() => void>(() => {});

  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const img = sprite(kind);
    const reduced = prefersReducedMotion();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0, h = 0, parts: P[] = [], raf = 0, visible = true, last = 0, stopAt = 0;

    const make = (fresh: boolean): P => {
      const r = kind === "snow" ? 0.8 + Math.random() ** 2 * 2.6 : 0.9 + Math.random() * 1.6;
      return {
        x: Math.random() * w,
        y: fresh ? Math.random() * h : kind === "snow" ? -10 : h + 10,
        r,
        v: kind === "snow" ? 16 + r * 14 + Math.random() * 10 : -(10 + Math.random() * 26),
        a: kind === "snow" ? 0.35 + Math.random() * 0.55 : 0.5 + Math.random() * 0.5,
        ph: Math.random() * Math.PI * 2,
        amp: kind === "snow" ? 6 + Math.random() * 16 : 8 + Math.random() * 14,
      };
    };

    const resize = () => {
      w = c.clientWidth; h = c.clientHeight;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(170, Math.max(24, (w * h) / (kind === "snow" ? 9000 : 15000))) * density);
      parts = Array.from({ length: n }, () => make(true));
      if (reduced || !raf) draw(0);
    };

    function draw(t: number) {
      ctx!.clearRect(0, 0, w, h);
      for (const p of parts) {
        const sway = Math.sin(t / 1000 * (kind === "snow" ? 0.6 : 0.9) + p.ph) * p.amp;
        const tw = kind === "embers" ? 0.65 + 0.35 * Math.sin(t / 380 + p.ph * 3) : 1;
        // embers fade as they climb; snow fades in over the first stretch so it never pops at the top edge
        const fade = kind === "embers" ? Math.min(1, p.y / (h * 0.35)) : Math.min(1, (p.y + 10) / 60);
        ctx!.globalAlpha = Math.max(0, p.a * tw * fade);
        const s = p.r * (kind === "snow" ? 3.2 : 5.5);
        ctx!.drawImage(img, p.x + sway - s / 2, p.y - s / 2, s, s);
      }
      ctx!.globalAlpha = 1;
    }

    function frame(now: number) {
      raf = 0;
      if (!visible) return;
      if (!onRef.current && now > stopAt) return; // finished fading out
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      for (const p of parts) {
        p.y += p.v * dt;
        if (kind === "snow" ? p.y > h + 10 : p.y < -10) Object.assign(p, make(false));
      }
      draw(now);
      raf = requestAnimationFrame(frame);
    }

    const start = () => {
      if (reduced) { draw(0); return; }
      if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); }
    };
    kick.current = () => { if (!onRef.current) stopAt = performance.now() + 700; start(); };

    resize();
    const ro = new ResizeObserver(resize); ro.observe(c);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && onRef.current) start(); });
    io.observe(c);
    if (onRef.current) start();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [kind, density]);

  useEffect(() => { onRef.current = on; kick.current(); }, [on]);

  return <canvas ref={ref} className={`weather ${on ? "is-on" : ""} ${className}`} aria-hidden />;
}
