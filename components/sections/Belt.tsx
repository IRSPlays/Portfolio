"use client";
import { useMemo, useState } from "react";
import Reveal, { SplitReveal } from "../Reveal";
import { PROJECTS, STACK } from "@/lib/data";
import { blip } from "@/lib/bus";

// The tech stack as a circuit board. Hover a chip: traces light up to every project that used it.
export default function Belt() {
  const [chip, setChip] = useState<string | null>(null);
  const users = useMemo(() => (chip ? PROJECTS.filter((p) => p.stack.includes(chip)) : []), [chip]);
  const count = (s: string) => PROJECTS.filter((p) => p.stack.includes(s)).length;

  return (
    <section className="section belt" id="belt" data-section-mood="smirk" data-section-say="My utility belt. Every pouch is load bearing.">
      <div className="wrap">
        <Reveal><span className="eyebrow">05 — utility belt</span></Reveal>
        <SplitReveal className="h-chapter" text="Tools on the belt." />
        <Reveal><p className="lede">Not a list of logos. Each chip is wired to the projects that actually used it. Hover one.</p></Reveal>

        <div className="pcb">
          <svg className="pcb__traces" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {Array.from({ length: 14 }).map((_, i) => (
              <path key={i} d={`M${(i * 7.3) % 100} 0 V${20 + (i * 13) % 50} H${(i * 17) % 100} V100`} />
            ))}
          </svg>
          <div className="pcb__groups">
            {STACK.map((g) => (
              <div className="pcb__group" key={g.group}>
                <span className="pcb__glabel mono">{g.group}</span>
                <div className="pcb__chips">
                  {g.items.map((s) => (
                    <button
                      key={s}
                      className={`ic ${chip === s ? "on" : ""} ${chip && chip !== s ? "off" : ""}`}
                      onPointerEnter={() => { setChip(s); blip("tick"); }}
                      onFocus={() => setChip(s)}
                      onPointerLeave={() => setChip(null)}
                      onBlur={() => setChip(null)}
                    >
                      <span className="ic__pins" aria-hidden />
                      <span className="ic__name">{s}</span>
                      <span className="ic__n mono">{count(s) || "·"}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="pcb__out" aria-live="polite">
            <span className="mono pcb__k">{chip ? `${chip} → ${users.length} project${users.length === 1 ? "" : "s"}` : "hover a chip"}</span>
            <ul>
              {(chip ? users : PROJECTS.slice(0, 6)).map((p) => (
                <li key={p.slug} className={chip ? "on" : ""} style={{ ["--hue" as string]: p.hue }}>
                  <span className="pcb__led" /> <b>{p.name}</b> <span className="mono">{p.year}</span>
                </li>
              ))}
              {chip && users.length === 0 && <li className="mono">used in the archive & experiments</li>}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
