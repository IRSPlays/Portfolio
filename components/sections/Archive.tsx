"use client";
import { useMemo, useState } from "react";
import Reveal, { SplitReveal } from "../Reveal";
import type { Repo } from "@/lib/github";
import { blip } from "@/lib/bus";

const CAT: Record<string, (r: Repo) => boolean> = {
  all: () => true,
  ai: (r) => /ai|model|gemini|neural|llm|agent|vision|recogn|cortex|aether|copartner|cyph|sidekick|tron|echo/i.test(r.name + r.description),
  hardware: (r) => /cortex|vectorm|wearable|arm|pybricks|robot|stm32|pi/i.test(r.name + r.description),
  web: (r) => r.language === "TypeScript" || r.language === "HTML" || r.language === "JavaScript" || !!r.homepage,
  games: (r) => /game|fnaf|blox|eaglecraft|play/i.test(r.name + r.description),
  live: (r) => !!r.homepage,
};
const LANG_COLOR: Record<string, string> = { TypeScript: "#1fa8e8", Python: "#7cf2b0", C: "#9ba7e6", "C#": "#f28c9b", Swift: "#ffb36b", HTML: "#ffd66b", JavaScript: "#ffd66b" };

export default function Archive({ repos }: { repos: Repo[] }) {
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [forks, setForks] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const list = useMemo(() => repos.filter((r) => (forks || !r.fork) && CAT[cat](r) && (r.name + r.description + (r.language ?? "")).toLowerCase().includes(q.toLowerCase())), [repos, cat, q, forks]);
  const langs = useMemo(() => {
    const m: Record<string, number> = {};
    repos.filter((r) => !r.fork).forEach((r) => { const l = r.language ?? "Other"; m[l] = (m[l] ?? 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [repos]);
  const total = repos.filter((r) => !r.fork).length;

  return (
    <section className="section arc" id="archive" data-section-mood="puzzled" data-section-say="The whole archive. Even the ones with no README. Especially those.">
      <div className="wrap">
        <div className="arc__head">
          <div>
            <Reveal><span className="eyebrow">06 — the archive</span></Reveal>
            <SplitReveal className="h-chapter" text="Every repo." />
            <SplitReveal className="h-chapter h-chapter--serif" text="No filter." />
          </div>
          <Reveal className="arc__meta">
            <strong className="display">{total}</strong>
            <span className="mono">original repos · synced from github daily</span>
            <div className="arc__langs">
              {langs.map(([l, n]) => <span key={l} style={{ flex: n, background: LANG_COLOR[l] ?? "var(--olive-2)" }} title={`${l}: ${n}`} />)}
            </div>
            <div className="arc__langkey mono">{langs.slice(0, 5).map(([l, n]) => <span key={l}><i style={{ background: LANG_COLOR[l] ?? "var(--olive-2)" }} />{l} {n}</span>)}</div>
          </Reveal>
        </div>

        <div className="arc__bar">
          <div className="arc__cats" role="tablist">
            {Object.keys(CAT).map((c) => (
              <button key={c} role="tab" aria-selected={cat === c} className={`arc__cat mono ${cat === c ? "on" : ""}`} onClick={() => { setCat(c); blip("tick"); }}>{c}</button>
            ))}
          </div>
          <label className="arc__search">
            <span className="mono">grep</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="search repos…" aria-label="Search repositories" />
          </label>
          <label className="arc__forks mono"><input type="checkbox" checked={forks} onChange={(e) => setForks(e.target.checked)} /> show forks</label>
        </div>

        <div className="arc__table" role="table">
          <div className="arc__row arc__row--h mono" role="row">
            <span>#</span><span>repository</span><span className="hide-sm">language</span><span className="hide-sm">updated</span><span>★</span>
          </div>
          {list.map((r, i) => (
            <div key={r.owner + r.name} className={`arc__row ${open === r.name ? "open" : ""}`} role="row"
              onClick={() => setOpen(open === r.name ? null : r.name)} data-cursor={open === r.name ? "close" : "expand"}>
              <span className="mono arc__i">{String(i + 1).padStart(2, "0")}</span>
              <span className="arc__name">
                <b>{r.name.replace(/-/g, " ").replace(/\s+$/, "")}</b>
                {r.owner === "Asirive" && <span className="arc__org mono">asirive</span>}
                {r.homepage && <span className="arc__live mono">● live</span>}
                {r.fork && <span className="arc__org mono">fork</span>}
              </span>
              <span className="mono hide-sm arc__lang"><i style={{ background: LANG_COLOR[r.language ?? ""] ?? "var(--olive-2)" }} />{r.language ?? "—"}</span>
              <span className="mono hide-sm">{r.pushed.slice(0, 7)}</span>
              <span className="mono">{r.stars || ""}</span>
              <div className="arc__drawer">
                <p>{r.description || <em className="serif">No description. A mystery, even to its author.</em>}</p>
                <div className="arc__links mono">
                  <a href={r.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>source ↗</a>
                  {r.homepage && <a href={r.homepage} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{r.homepage.replace(/^https?:\/\//, "").slice(0, 40)} ↗</a>}
                  <span>created {r.created}</span>
                </div>
              </div>
            </div>
          ))}
          {list.length === 0 && <div className="arc__empty hand">no repos match. cypher checked twice.</div>}
        </div>
      </div>
    </section>
  );
}
