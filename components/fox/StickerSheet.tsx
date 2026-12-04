"use client";
import { useEffect, useRef } from "react";
import { MOODS } from "@/lib/data";
import { blip, setMood } from "@/lib/bus";

// All 14 expressions as die-cut stickers. Grab, throw, watch them bounce off the walls.
type B = { el: HTMLDivElement; x: number; y: number; vx: number; vy: number; r: number; vr: number; w: number; h: number; held: boolean };

export default function StickerSheet() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = box.current!;
    const els = Array.from(root.querySelectorAll<HTMLDivElement>(".stk"));
    let W = root.clientWidth, H = root.clientHeight;
    const bodies: B[] = els.map((el, i) => {
      const w = el.offsetWidth, h = el.offsetHeight;
      const cols = Math.max(3, Math.floor(W / 150));
      return { el, w, h, held: false, x: 20 + (i % cols) * ((W - w - 40) / Math.max(1, cols - 1)), y: 20 + Math.floor(i / cols) * 120, vx: (Math.random() - 0.5) * 2, vy: 0, r: (Math.random() - 0.5) * 30, vr: 0 };
    });
    let raf = 0, visible = false;
    let drag: { b: B; ox: number; oy: number; lx: number; ly: number; lt: number } | null = null;

    const onResize = () => { W = root.clientWidth; H = root.clientHeight; };
    const ro = new ResizeObserver(onResize); ro.observe(root);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(tick); });
    io.observe(root);

    function tick() {
      raf = 0;
      if (!visible) return;
      for (const b of bodies) {
        if (!b.held) {
          b.vy += 0.45; // gravity
          b.vx *= 0.995; b.vy *= 0.995; b.vr *= 0.98;
          b.x += b.vx; b.y += b.vy; b.r += b.vr;
          if (b.x < 0) { b.x = 0; b.vx *= -0.6; b.vr += b.vy * 0.1; }
          if (b.x > W - b.w) { b.x = W - b.w; b.vx *= -0.6; b.vr -= b.vy * 0.1; }
          if (b.y > H - b.h) { b.y = H - b.h; b.vy *= -0.42; b.vx *= 0.86; b.vr = b.vx * 0.6; if (Math.abs(b.vy) < 0.8) b.vy = 0; }
          if (b.y < 0) { b.y = 0; b.vy *= -0.5; }
        }
        b.el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0) rotate(${b.r}deg)`;
      }
      // cheap pairwise separation so they stack instead of overlapping completely
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], c = bodies[j];
        const dx = (c.x + c.w / 2) - (a.x + a.w / 2), dy = (c.y + c.h / 2) - (a.y + a.h / 2);
        const min = (a.w + c.w) / 2 * 0.72, d = Math.hypot(dx, dy) || 1;
        if (d < min) {
          const push = (min - d) / d * 0.25;
          if (!a.held) { a.x -= dx * push; a.y -= dy * push; }
          if (!c.held) { c.x += dx * push; c.y += dy * push; }
        }
      }
      raf = requestAnimationFrame(tick);
    }

    const down = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLDivElement>(".stk");
      if (!el) return;
      const b = bodies.find((x) => x.el === el)!;
      const r = root.getBoundingClientRect();
      b.held = true; el.classList.add("held");
      el.style.zIndex = String(100 + Math.floor(performance.now() / 100) % 1000);
      drag = { b, ox: e.clientX - r.left - b.x, oy: e.clientY - r.top - b.y, lx: e.clientX, ly: e.clientY, lt: performance.now() };
      root.setPointerCapture(e.pointerId);
      blip("boop");
      setMood({ mood: el.dataset.m as never, say: el.dataset.line, ttl: 1800, priority: 3 });
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const r = root.getBoundingClientRect();
      const now = performance.now(), dt = Math.max(16, now - drag.lt);
      drag.b.vx = ((e.clientX - drag.lx) / dt) * 16; drag.b.vy = ((e.clientY - drag.ly) / dt) * 16;
      drag.b.x = e.clientX - r.left - drag.ox; drag.b.y = e.clientY - r.top - drag.oy;
      drag.b.r += drag.b.vx * 0.3;
      drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now;
    };
    const up = () => { if (!drag) return; drag.b.held = false; drag.b.vr = drag.b.vx * 0.8; drag.b.el.classList.remove("held"); drag = null; };
    root.addEventListener("pointerdown", down);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerup", up);
    root.addEventListener("pointercancel", up);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); root.removeEventListener("pointerdown", down); root.removeEventListener("pointermove", move); root.removeEventListener("pointerup", up); root.removeEventListener("pointercancel", up); };
  }, []);

  return (
    <div className="stickers" ref={box} data-cursor="grab">
      <span className="stickers__hint hand">grab a sticker. throw it. he can take it.</span>
      {MOODS.map((m) => (
        <div key={m.id} className="stk" data-m={m.id} data-line={m.line}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" decoding="async" src={`/art/head-${m.id}.webp`} alt={`Cypher, ${m.label}`} draggable={false} />
          <span className="stk__lbl mono">{m.label}</span>
        </div>
      ))}
    </div>
  );
}
