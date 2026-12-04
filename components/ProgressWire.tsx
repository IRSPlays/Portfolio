"use client";
import { useEffect, useRef } from "react";

// A telephone wire across the top of the screen that fills as you scroll.
export default function ProgressWire() {
  const fill = useRef<SVGPathElement>(null);

  useEffect(() => {
    let raf = 0, cur = 0, target = 0;
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      target = max > 0 ? scrollY / max : 0;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const tick = () => {
      cur += (target - cur) * 0.12;
      if (fill.current) fill.current.style.strokeDashoffset = String(1 - cur);
      raf = Math.abs(target - cur) > 0.0005 ? requestAnimationFrame(tick) : 0;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);

  return (
    <div className="pwire" aria-hidden>
      <svg viewBox="0 0 1000 24" preserveAspectRatio="none">
        <path d="M0 4 Q500 24 1000 4" className="pwire__base" />
        <path d="M0 4 Q500 24 1000 4" className="pwire__fill" ref={fill} pathLength={1} />
      </svg>
    </div>
  );
}
