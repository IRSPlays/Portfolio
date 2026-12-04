"use client";
import { useEffect, useRef } from "react";
import { blip } from "@/lib/bus";

// Telephone wires strung between two poles, simulated with verlet ropes.
// Sweep the cursor through them and they twang. Pixel Cypher sits on the middle wire and rides it.
type P = { x: number; y: number; px: number; py: number; pin: boolean };
type Rope = { pts: P[]; rest: number; color: string; width: number };

export default function Wires() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const rider = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    let W = 0, H = 0, ropes: Rope[] = [], raf = 0, visible = true;
    const dpr = Math.min(devicePixelRatio, 2);
    const mouse = { x: -999, y: -999, px: -999, py: -999 };
    let lastTwang = 0;

    const build = () => {
      W = c.clientWidth; H = c.clientHeight;
      c.width = W * dpr; c.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const poleL = W * 0.04, poleR = W * 0.96;
      const tops = [0.16, 0.2, 0.245];
      const N = Math.max(26, Math.round(W / 34));
      ropes = tops.map((t, k) => {
        const yL = H * (t + 0.02), yR = H * (t - 0.035 + k * 0.012);
        const pts: P[] = [];
        for (let i = 0; i <= N; i++) {
          const f = i / N;
          const x = poleL + (poleR - poleL) * f, y = yL + (yR - yL) * f;
          pts.push({ x, y, px: x, py: y, pin: i === 0 || i === N });
        }
        const len = Math.hypot(poleR - poleL, yR - yL);
        return { pts, rest: (len / N) * 1.035, color: k === 1 ? "rgba(11,20,32,.92)" : "rgba(11,20,32,.78)", width: k === 1 ? 2.4 : 1.8 };
      });
    };
    build();
    const ro = new ResizeObserver(build); ro.observe(c);

    const move = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      mouse.px = mouse.x; mouse.py = mouse.y;
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    };
    window.addEventListener("pointermove", move, { passive: true });
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(step); });
    io.observe(c);

    function step(now: number) {
      raf = 0;
      if (!visible) return;
      const mvx = mouse.x - mouse.px, mvy = mouse.y - mouse.py;
      for (const rope of ropes) {
        for (const p of rope.pts) {
          if (p.pin) continue;
          const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985;
          p.px = p.x; p.py = p.y;
          p.x += vx; p.y += vy + 0.35 + Math.sin(now / 900 + p.x / 140) * 0.012;
          const d = Math.hypot(p.x - mouse.x, p.y - mouse.y);
          if (d < 28) {
            p.x += mvx * 0.45; p.y += mvy * 0.45;
            if (Math.abs(mvy) > 6 && now - lastTwang > 160) { lastTwang = now; blip("tick"); }
          }
        }
        for (let it = 0; it < 6; it++) {
          for (let i = 0; i < rope.pts.length - 1; i++) {
            const a = rope.pts[i], b = rope.pts[i + 1];
            const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 1;
            const diff = (dist - rope.rest) / dist / 2;
            if (!a.pin) { a.x += dx * diff; a.y += dy * diff; }
            if (!b.pin) { b.x -= dx * diff; b.y -= dy * diff; }
          }
        }
      }
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(11,20,32,.95)";
      for (const x of [W * 0.04, W * 0.96]) {
        ctx.fillRect(x - 5, H * 0.12, 10, H);
        ctx.fillRect(x - 34, H * 0.14, 68, 7);
        ctx.fillRect(x - 26, H * 0.185, 52, 5);
      }
      for (const rope of ropes) {
        ctx.beginPath();
        ctx.moveTo(rope.pts[0].x, rope.pts[0].y);
        for (let i = 1; i < rope.pts.length - 1; i++) {
          const a = rope.pts[i], b = rope.pts[i + 1];
          ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        const last = rope.pts[rope.pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.strokeStyle = rope.color; ctx.lineWidth = rope.width; ctx.stroke();
      }
      const r = ropes[1];
      if (r && rider.current) {
        const i = Math.round(r.pts.length * 0.3);
        const a = r.pts[i], b = r.pts[i + 1];
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        rider.current.style.transform = `translate3d(${a.x}px, ${a.y}px, 0) rotate(${ang}rad)`;
      }
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); window.removeEventListener("pointermove", move); };
  }, []);

  return (
    <div className="wires" aria-hidden>
      <canvas ref={canvas} />
      <div className="wires__rider" ref={rider}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/cypher-idle.webp" alt="" width={64} height={68} />
      </div>
    </div>
  );
}
