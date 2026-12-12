"use client";
import type { LetterMeta } from "@/lib/letter/client";
// Placeholder until Task 8 builds the real seal screen.
export default function Seal({ onBack }: { id: string; skew: number; onBack: () => void; onSealed: (l: LetterMeta, msg: string) => void }) {
  return (
    <section className="lt-screen lt-seal-screen">
      <div className="lt-topbar"><button className="lt-ghost" onClick={onBack}>← keep writing</button></div>
    </section>
  );
}
