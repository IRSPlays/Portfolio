"use client";
import type { Project } from "@/lib/data";
import { blip } from "@/lib/bus";

// Project card in Cypher's sticker style: paper card, ink outline, flat colour header, hard offset shadow.
export default function BlueprintCard({ p, index }: { p: Project; index: number }) {
  const n = String(index + 1).padStart(2, "0");
  return (
    <article
      className="bp"
      style={{ ["--hue" as string]: p.hue ?? "var(--mint)" }}
      onPointerEnter={() => blip("tick")}
      data-mood="locked-in"
      data-say={`${p.name}. ${p.tagline}`}
    >
      <header className="bp__bar mono">
        <span>No. {n}</span>
        <span>{p.year}</span>
      </header>
      <div className={`bp__fig ${p.image ? "" : "bp__fig--plain"}`}>
        {p.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.image} alt={`${p.name}: screenshot`} loading="lazy" />
        ) : (
          <span className="bp__num display" aria-hidden>{n}</span>
        )}
        <div className="bp__stamps">{p.status.map((s) => <span key={s} className="bp__stamp mono">{s}</span>)}</div>
      </div>
      <div className="bp__body">
        <h3 className="bp__name display">{p.name}</h3>
        <p className="bp__tag serif">{p.tagline}</p>
        <p className="bp__blurb">{p.blurb}</p>
        <div className="bp__foot">
          <div className="bp__stack">{p.stack.slice(0, 3).map((s) => <span key={s} className="bp__chip mono">{s}</span>)}</div>
          <div className="bp__links mono">
            {p.live && <a href={p.live} target="_blank" rel="noreferrer">live ↗</a>}
            {p.repo && <a href={p.repo} target="_blank" rel="noreferrer">code ↗</a>}
          </div>
        </div>
      </div>
    </article>
  );
}
