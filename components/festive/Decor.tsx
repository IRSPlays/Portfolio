"use client";
import { useId } from "react";
import type { Season } from "@/lib/festive";

// Hand-drawn festive pieces, in the site's sticker style: ink outlines, flat fills.

export function Crescent({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`crescent ${className}`} viewBox="0 0 80 80" aria-hidden>
      <defs>
        <radialGradient id={`g${id}`} cx="30%" cy="62%" r="75%">
          <stop offset="0" stopColor="#fff6dc" /><stop offset=".55" stopColor="#ffe39a" /><stop offset="1" stopColor="#f0c25a" />
        </radialGradient>
        <radialGradient id={`h${id}`}>
          <stop offset="0" stopColor="#ffe39a" stopOpacity=".32" /><stop offset=".55" stopColor="#ffe39a" stopOpacity=".1" /><stop offset="1" stopColor="#ffe39a" stopOpacity="0" />
        </radialGradient>
        <mask id={`m${id}`}>
          <rect x="-10" y="-10" width="100" height="100" fill="#fff" />
          <circle cx="54" cy="28" r="28" fill="#000" />
        </mask>
      </defs>
      <circle cx="40" cy="40" r="62" fill={`url(#h${id})`} />
      <g mask={`url(#m${id})`}>
        <circle cx="40" cy="40" r="32" fill={`url(#g${id})`} />
        <circle cx="24" cy="50" r="2.6" fill="#e9b44c" opacity=".55" />
        <circle cx="31" cy="62" r="1.8" fill="#e9b44c" opacity=".5" />
        <circle cx="17" cy="38" r="1.4" fill="#e9b44c" opacity=".5" />
      </g>
      <path d="M70 50 L71.6 55.4 L77 57 L71.6 58.6 L70 64 L68.4 58.6 L63 57 L68.4 55.4 Z" fill="#ffd66b" />
    </svg>
  );
}

export function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 104 84" aria-hidden>
      <path d="M14 64 C 18 34, 40 6, 70 8 C 88 9, 98 22, 96 34 C 90 26, 80 22, 72 26 C 78 40, 84 52, 88 64 Z" fill="#e8434f" stroke="#0b1420" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M60 14 C 66 12, 76 14, 82 20" fill="none" stroke="#ff8a95" strokeWidth="3" strokeLinecap="round" />
      <rect x="6" y="58" width="90" height="20" rx="10" fill="#f4f8ff" stroke="#0b1420" strokeWidth="2.5" />
      <circle cx="96" cy="38" r="9" fill="#f4f8ff" stroke="#0b1420" strokeWidth="2.5" />
    </svg>
  );
}

export function Songkok({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 86 44" aria-hidden>
      <path d="M6 38 L13 9 Q43 0 73 9 L80 38 Q43 44 6 38 Z" fill="#17191f" stroke="#0b1420" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M18 12 Q43 6 68 12" fill="none" stroke="#3a3f4b" strokeWidth="3" strokeLinecap="round" />
      <path d="M9 32 Q43 38 77 32" fill="none" stroke="#f0c25a" strokeWidth="2" />
    </svg>
  );
}

export function FoxHat({ season }: { season: Season }) {
  return season === "christmas" ? <SantaHat className="fhat fhat--santa" /> : <Songkok className="fhat fhat--songkok" />;
}

/** The banner under Cypher on /connect. */
export function Ribbon({ season }: { season: Season }) {
  if (season === "christmas") {
    return (
      <div className="ribbon ribbon--xmas">
        <svg viewBox="0 0 18 34" aria-hidden><path d="M18 4 L2 4 L10 17 L2 30 L18 30 Z" /></svg>
        <span>Merry Cypher-mas</span>
        <svg viewBox="0 0 18 34" aria-hidden><path d="M0 4 L16 4 L8 17 L16 30 L0 30 Z" /></svg>
      </div>
    );
  }
  return (
    <div className="ribbon ribbon--raya" lang="ms">
      <strong>Selamat Hari Raya</strong>
      <em className="serif">maaf zahir &amp; batin</em>
    </div>
  );
}

// ---------- the string across the top of /connect ----------
const BULBS = ["#7cf2b0", "#ff5d6c", "#ffd66b", "#1fa8e8", "#f28c9b"];
const KETUPAT = ["#3fae6a", "#f0c25a", "#3fae6a", "#2f8f5a", "#f0c25a", "#3fae6a", "#2f8f5a"];
const STRINGS = [6, 14, 8, 18, 9, 13, 6];

export function Garland({ season }: { season: Season }) {
  if (season === "christmas") {
    const n = 13;
    return (
      <div className="garland" aria-hidden>
        <svg className="garland__wire" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M-1 2 Q 50 21 101 2" vectorEffect="non-scaling-stroke" /></svg>
        {Array.from({ length: n }, (_, i) => {
          const t = (i + 0.5) / n, sag = 1 - (2 * t - 1) ** 2;
          return (
            <i key={i} className="bulb" style={{ left: `${t * 100}%`, top: 6 + sag * 30, background: BULBS[i % 5], color: BULBS[i % 5], rotate: `${(0.5 - t) * 36}deg`, animationDelay: `${(i % 4) * 0.45}s` }} />
          );
        })}
      </div>
    );
  }
  return (
    <div className="garland garland--raya" aria-hidden>
      <svg className="garland__wire" viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M-1 2 Q 50 21 101 2" vectorEffect="non-scaling-stroke" /></svg>
      {KETUPAT.map((c, i) => {
        const t = (i + 0.5) / KETUPAT.length, sag = 1 - (2 * t - 1) ** 2, len = STRINGS[i];
        return (
          <svg key={i} className="ketupat" viewBox={`0 0 34 ${len + 48}`} style={{ left: `${t * 100}%`, top: 3 + sag * 26, width: 34, height: len + 48, animationDelay: `${-i * 0.5}s` }}>
            <line x1="17" y1="0" x2="17" y2={len} stroke="#f0c25a" strokeWidth="1.5" />
            <g transform={`translate(0 ${len})`}>
              <path d="M17 2 L32 17 L17 32 L2 17 Z" fill={c} stroke="#0b1420" strokeWidth="2" strokeLinejoin="round" />
              <path d="M9.5 9.5 L24.5 24.5 M13 6 L28 21 M6 13 L21 28 M24.5 9.5 L9.5 24.5 M21 6 L6 21 M28 13 L13 28" stroke="#f0c25a" strokeWidth="1.6" opacity=".9" />
              <path d="M15 31 C 13 38, 9 40, 8 46 M19 31 C 21 38, 25 40, 26 46" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" />
            </g>
          </svg>
        );
      })}
    </div>
  );
}

// ---------- the ground at the bottom of /connect ----------
const PELITA: [number, number, number, number][] = [[0, -9, 6, 0.9], [0.3, 7, -2, 1], [0.1, -4, 3, 0.94], [0.45, 10, -4, 1.06], [0.2, -7, 1, 0.96], [0.35, 5, -3, 1], [0.05, -11, 5, 0.9]];

export function Ground({ season }: { season: Season }) {
  if (season === "christmas") {
    return (
      <div className="ground" aria-hidden>
        <svg viewBox="0 0 390 200" preserveAspectRatio="none">
          <path d="M0 50 C 60 20, 110 40, 170 32 C 240 22, 300 10, 390 38 L390 200 L0 200 Z" fill="#dfe8fb" />
          <path d="M0 76 C 80 50, 150 72, 220 62 C 290 52, 340 56, 390 70 L390 200 L0 200 Z" fill="#f4f8ff" />
        </svg>
      </div>
    );
  }
  return (
    <div className="ground ground--raya" aria-hidden>
      <svg viewBox="0 0 390 200" preserveAspectRatio="none">
        <path d="M0 72 C 70 60, 120 70, 195 66 C 270 62, 330 58, 390 68 L390 200 L0 200 Z" fill="#06231a" />
        <path d="M0 72 C 70 60, 120 70, 195 66 C 270 62, 330 58, 390 68" fill="none" stroke="#f0c25a" strokeWidth="1.5" opacity=".6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="pelita-row">
        {PELITA.map(([d, r, y, k], i) => (
          <svg key={i} className="pelita" viewBox="0 0 34 46" style={{ rotate: `${r}deg`, translate: `0 ${y}px`, scale: k }}>
            <circle cx="17" cy="16" r="16" fill="rgba(255,170,70,.25)" />
            <g className="flame" style={{ animationDelay: `${d}s` }}>
              <path d="M17 4 C 22 12, 23 18, 17 24 C 11 18, 12 12, 17 4 Z" fill="#ffb347" />
              <path d="M17 12 C 19 16, 19 19, 17 22 C 15 19, 15 16, 17 12 Z" fill="#fff1a8" />
            </g>
            <path d="M4 26 L30 26 C 30 36, 24 42, 17 42 C 10 42, 4 36, 4 26 Z" fill="#b5652e" stroke="#0b1420" strokeWidth="2" />
            <path d="M7 31 L27 31" stroke="#f0c25a" strokeWidth="1.5" />
          </svg>
        ))}
      </div>
    </div>
  );
}

// ---------- the one-time present on /connect ----------
export function GiftArt({ season }: { season: Season }) {
  if (season === "christmas") {
    return (
      <svg viewBox="0 0 92 92" aria-hidden>
        <rect x="10" y="34" width="72" height="52" rx="6" fill="#e8434f" stroke="#0b1420" strokeWidth="2.5" />
        <rect x="6" y="24" width="80" height="16" rx="5" fill="#ff5d6c" stroke="#0b1420" strokeWidth="2.5" />
        <rect x="40" y="24" width="12" height="62" fill="#1f6f4a" stroke="#0b1420" strokeWidth="2.5" />
        <path d="M46 24 C 30 8, 18 14, 28 24 M46 24 C 62 8, 74 14, 64 24" fill="#1f6f4a" stroke="#0b1420" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 92 92" aria-hidden>
      <rect x="14" y="10" width="64" height="76" rx="6" fill="#0e6b4f" stroke="#0b1420" strokeWidth="2.5" />
      <path d="M14 16 L46 40 L78 16" fill="#127a5a" stroke="#0b1420" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M46 52 L54 60 L46 68 L38 60 Z" fill="#f0c25a" stroke="#0b1420" strokeWidth="2" />
      <path d="M24 76 L68 76" stroke="#f0c25a" strokeWidth="2" strokeDasharray="4 4" />
      <circle cx="46" cy="40" r="5" fill="#f0c25a" stroke="#0b1420" strokeWidth="2" />
    </svg>
  );
}
