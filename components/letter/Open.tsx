"use client";
import type { FullLetter } from "@/lib/letter/client";
export default function Open(_: { id: string; onBack: () => void; onOpened: (d: Required<FullLetter>) => void; onError: (msg: string) => void }) { return <section className="lt-screen" />; }
