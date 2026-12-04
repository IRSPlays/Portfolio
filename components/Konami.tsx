"use client";
import { useEffect, useState } from "react";
import { blip, setMood } from "@/lib/bus";

const CODE = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

// ↑↑↓↓←→←→BA = it rains chibi foxes and the site goes full Cypher mode.
export default function Konami() {
  const [rain, setRain] = useState<{ id: number; x: number; d: number; s: number; r: number }[]>([]);

  useEffect(() => {
    let i = 0;
    const onKey = (e: KeyboardEvent) => {
      i = e.key.toLowerCase() === CODE[i].toLowerCase() ? i + 1 : (e.key === CODE[0] ? 1 : 0);
      if (i === CODE.length) {
        i = 0;
        document.documentElement.classList.toggle("cypher-mode");
        blip("whoop");
        setMood({ mood: "excited", say: "CYPHER MODE ENGAGED. ✦ ✦ ✦", ttl: 4000, priority: 5 });
        const drops = Array.from({ length: 28 }, (_, k) => ({ id: Date.now() + k, x: Math.random() * 100, d: Math.random() * 1.5, s: 50 + Math.random() * 90, r: Math.random() * 720 - 360 }));
        setRain(drops);
        setTimeout(() => setRain([]), 5200);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!rain.length) return null;
  return (
    <div className="rain" aria-hidden>
      {rain.map((r) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={r.id} src="/art/chibi.webp" alt="" style={{ left: `${r.x}%`, width: r.s, animationDelay: `${r.d}s`, ["--r" as string]: `${r.r}deg` }} />
      ))}
    </div>
  );
}
