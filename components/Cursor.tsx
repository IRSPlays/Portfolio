"use client";
import { useEffect, useRef, useState } from "react";

// The cursor is Cypher's chest core: a ring that lags, a dot that doesn't.
export default function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState("");
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    setEnabled(true);
    document.body.classList.add("has-cursor");
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf = 0;
    let state = "";

    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY;
      const t = e.target as HTMLElement;
      const c = t.closest<HTMLElement>("[data-cursor]");
      const interactive = t.closest("a, button, [role=button], input, label, select");
      const next = c?.dataset.cursor ?? (interactive ? "hover" : "");
      if (next !== state) {
        state = next;
        ring.current?.setAttribute("data-state", next ? (next === "hover" ? "hover" : "label") : "");
        setLabel(next && next !== "hover" ? next : "");
      }
    };
    const down = () => ring.current?.classList.add("is-down");
    const up = () => ring.current?.classList.remove("is-down");
    const leave = () => ring.current?.classList.add("is-hidden");
    const enter = () => ring.current?.classList.remove("is-hidden");

    const tick = () => {
      rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
      if (ring.current) ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      if (dot.current) dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      // sleep once the ring has caught up; the next pointer move wakes it
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.1 ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener("pointermove", wake, { passive: true });
    raf = requestAnimationFrame(tick);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    document.addEventListener("pointerleave", leave);
    document.addEventListener("pointerenter", enter);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      document.removeEventListener("pointerleave", leave);
      document.removeEventListener("pointerenter", enter);
      document.body.classList.remove("has-cursor");
    };
  }, []);

  if (!enabled) return null;
  return (
    <>
      <div className="cursor" ref={ring} aria-hidden>
        <div className="cursor__ring">
          <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" pathLength={1} strokeDasharray="0.1 0.025" /></svg>
          {label && <span className="cursor__label">{label}</span>}
        </div>
      </div>
      <div className="cursor-dot" ref={dot} aria-hidden />
    </>
  );
}
