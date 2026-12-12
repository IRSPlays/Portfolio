"use client";
import { useEffect, useState } from "react";

// The C from the Cypher wordmark, pressed into every wax seal.
export function CypherC({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 -43 24 44" aria-hidden>
      <path d="M11.625,0.391C8.562,0.391 6.109,-0.566 4.266,-2.484C2.43,-4.41 1.516,-7.051 1.516,-10.406L1.516,-29.75C1.516,-33.926 2.344,-37.07 4,-39.188C5.664,-41.301 8.273,-42.359 11.828,-42.359C14.922,-42.359 17.41,-41.508 19.297,-39.812C21.191,-38.125 22.141,-35.68 22.141,-32.484L22.141,-30.371L13.677,-23.193L13.781,-31.469C13.781,-32.664 13.633,-33.492 13.344,-33.953C13.051,-34.41 12.547,-34.641 11.828,-34.641C11.078,-34.641 10.562,-34.379 10.281,-33.859C10.008,-33.336 9.875,-32.57 9.875,-31.562L9.875,-10.5C9.875,-9.395 10.035,-8.586 10.359,-8.078C10.68,-7.578 11.172,-7.328 11.828,-7.328C13.129,-7.328 13.781,-8.383 13.781,-10.5L13.838,-13.657L22.267,-21.001L22.234,-10.156C22.234,-3.125 18.695,0.391 11.625,0.391Z" />
    </svg>
  );
}

// Server-corrected "now" that ticks once a second. skew = serverNow - Date.now() at the last fetch.
export function useNow(skew: number, everyMs = 1000) {
  const [now, setNow] = useState(() => Date.now() + skew);
  useEffect(() => {
    setNow(Date.now() + skew);
    const t = setInterval(() => setNow(Date.now() + skew), everyMs);
    return () => clearInterval(t);
  }, [skew, everyMs]);
  return now;
}

export const reducedMotion = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// Title with its last word in italics, like the mockup ("To me, at *thirty*").
export function Titled({ text }: { text: string }) {
  const t = text.trim() || "Untitled";
  const i = t.lastIndexOf(" ");
  return i < 0 ? <em>{t}</em> : <>{t.slice(0, i + 1)}<em>{t.slice(i + 1)}</em></>;
}
