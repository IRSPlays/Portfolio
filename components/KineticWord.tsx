"use client";
import { useEffect, useRef } from "react";

// Each letter swells its weight + width (Bricolage variable axes) as the cursor gets close.
// Perf: letter positions are measured once (and on resize/scroll), not every frame,
// and the loop stops as soon as every letter has settled.
export default function KineticWord({ text, className = "", min = 300, max = 800 }: { text: string; className?: string; min?: number; max?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const chars = Array.from(el.querySelectorAll<HTMLSpanElement>(".kw__c"));
    if (!matchMedia("(hover: hover)").matches) {
      chars.forEach((c) => (c.style.fontVariationSettings = `"wght" ${max}, "wdth" 92`));
      return;
    }
    let mx = -9999, my = -9999, raf = 0;
    let centers: { x: number; y: number }[] = [];
    const cur = chars.map(() => ({ w: min + (max - min) * 0.55, d: 75 }));
    const measure = () => {
      centers = chars.map((c) => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 + scrollY }; });
    };
    const tick = () => {
      raf = 0;
      let moving = false;
      chars.forEach((c, i) => {
        const k = centers[i];
        const d = k ? Math.hypot(mx - k.x, (my + scrollY - k.y) * 1.4) : 9999;
        const f = Math.max(0, 1 - d / 420);
        const tw = min + (max - min) * (0.55 + 0.45 * f);
        const td = 75 + 25 * f;
        const dw = tw - cur[i].w, dd = td - cur[i].d;
        if (Math.abs(dw) < 1.5 && Math.abs(dd) < 0.2) return;
        moving = true;
        cur[i].w += dw * 0.14;
        cur[i].d += dd * 0.14;
        c.style.fontVariationSettings = `"wght" ${Math.round(cur[i].w)}, "wdth" ${cur[i].d.toFixed(1)}`;
      });
      if (moving) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const move = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; kick(); };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { measure(); kick(); } });
    io.observe(el);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("resize", measure);
    const t = window.setTimeout(measure, 1600); // after the intro animation settles
    measure();
    return () => { cancelAnimationFrame(raf); io.disconnect(); clearTimeout(t); window.removeEventListener("pointermove", move); window.removeEventListener("resize", measure); };
  }, [min, max]);

  return (
    <span ref={ref} className={`kw ${className}`} aria-label={text}>
      {Array.from(text).map((ch, i) => (
        <span className="kw__c" key={i} aria-hidden style={{ ["--i" as string]: i }}>{ch === " " ? " " : ch}</span>
      ))}
    </span>
  );
}
