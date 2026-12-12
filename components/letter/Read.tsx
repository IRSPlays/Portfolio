"use client";
import type { FullLetter } from "@/lib/letter/client";
export default function Read(_: { id: string; skew: number; initial: Required<FullLetter> | null; onBack: () => void }) { return <section className="lt-screen" />; }
