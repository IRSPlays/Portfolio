"use client";
import { useEffect, useRef } from "react";

// Adds .in when scrolled into view. CSS does the rest (see [data-reveal] in sections.css).
export default function Reveal({ as: Tag = "div", className = "", children, delay = 0, ...rest }:
  { as?: React.ElementType; className?: string; children: React.ReactNode; delay?: number } & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add("in"); io.disconnect(); } }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} data-reveal className={className} style={{ ["--d" as string]: `${delay}ms` }} {...rest}>{children}</Tag>;
}

// Splits text into masked lines/words that slide up in sequence.
export function SplitReveal({ text, className = "", as: Tag = "h2" }: { text: string; className?: string; as?: React.ElementType }) {
  const words = text.split(" ");
  return (
    <Reveal as={Tag} className={`split ${className}`} aria-label={text}>
      {words.map((w, i) => (
        <span key={i}>
          <span className="split__w" aria-hidden>
            <span style={{ ["--wi" as string]: i }}>{w}</span>
          </span>
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Reveal>
  );
}
