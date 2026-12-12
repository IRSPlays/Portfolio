"use client";
import type { LetterMeta } from "@/lib/letter/client";
export default function Seal(_: { id: string; skew: number; onBack: () => void; onSealed: (l: LetterMeta, msg: string) => void }) { return <section className="lt-screen" />; }
