"use client";
import { useEffect, useRef } from "react";
import { watchVisible } from "@/lib/visible";

// Two crossing tape bands. They run faster (and reverse) with your scroll velocity.
const A = ["FAILING WITH HONOUR", "PAIN FIRST, REST LATER", "BUILT ON THE EDGE", "ONE CONSUMER GPU", "SAVH CO-DESIGNED", "RESIDENT FOX"];
const B = ["CORTEX", "CYPH", "AETHER", "COPARTNER", "VECTORM", "NRPC", "ECHO", "KOPITALK", "SG60 LENS", "SIDEKICK"];

function Band({ items, dir, className }: { items: string[]; dir: 1 | -1; className: string }) {
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = track.current!;
    let x = 0, v = 0, last = scrollY, raf = 0;
    // width measured on resize only: reading scrollWidth every frame forced a layout per frame
    let w = el.scrollWidth / 2 || 1;
    const ro = new ResizeObserver(() => { w = el.scrollWidth / 2 || 1; });
    ro.observe(el);
    const tick = () => {
      const dy = scrollY - last; last = scrollY;
      v += (dy * 0.25 - v) * 0.1;
      x -= (0.6 + Math.abs(v)) * dir * (v < -0.5 ? -1 : 1);
      if (x <= -w) x += w; if (x > 0) x -= w;
      el.style.transform = `translate3d(${x}px,0,0)`;
      raf = requestAnimationFrame(tick);
    };
    const stop = watchVisible(el.parentElement!, (vis) => {
      if (vis && !raf) { last = scrollY; raf = requestAnimationFrame(tick); }
      if (!vis && raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    return () => { stop(); ro.disconnect(); cancelAnimationFrame(raf); };
  }, [dir]);
  const row = [...items, ...items];
  return (
    <div className={`band ${className}`}>
      <div className="band__track" ref={track}>
        {[...row, ...row].map((t, i) => (
          <span key={i} className="band__item display">{t}<svg viewBox="0 0 24 24"><path d="M12 1C13 8 16 11 23 12C16 13 13 16 12 23C11 16 8 13 1 12C8 11 11 8 12 1Z" fill="currentColor" /></svg></span>
        ))}
      </div>
    </div>
  );
}

export default function Marquee() {
  return (
    <div className="bands" aria-hidden>
      <Band items={A} dir={1} className="band--mint" />
      <Band items={B} dir={-1} className="band--ink" />
    </div>
  );
}
