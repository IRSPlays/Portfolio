"use client";
import { useState } from "react";
import { blip } from "@/lib/bus";

// Cyph's architecture as a living map: packets run along every link. Click a node to read about it.
type N = { id: string; x: number; y: number; label: string; sub: string; info: string; kind: "you" | "device" | "core" | "ext" | "body" };
const NODES: N[] = [
  { id: "you", x: 70, y: 250, label: "YOU", sub: "", kind: "you", info: "One human, three ways in. Everything below exists so that asking for help costs less than doing it yourself." },
  { id: "desk", x: 270, y: 110, label: "Desktop", sub: "Tauri · Windows", kind: "device", info: "Six pages: Home, Calendar, Memory, Study, Arm, Settings. One React UI, wrapped with Tauri. Rust owns the network: the webview never opens a socket, because a webview can't pin a certificate." },
  { id: "phone", x: 270, y: 250, label: "Phone", sub: "Tauri · Android", kind: "device", info: "Same app, thumb-first. Native Kotlin widgets, exact-alarm reminders and a foreground listener keep working when the web UI is asleep. Offline edits queue and replay." },
  { id: "tg", x: 270, y: 390, label: "Telegram", sub: "owner-only", kind: "device", info: "“math test fri 9am” files itself on the schedule with an Undo button. Photos, PDFs, /today, /week. Message text is never logged." },
  { id: "tunnel", x: 450, y: 250, label: "Tunnel", sub: "playit", kind: "ext", info: "The phone reaches home through a tunnel. TLS is pinned by SHA-256 end to end, so the tunnel never sees inside." },
  { id: "core", x: 640, y: 250, label: "Cyph Core", sub: "FastAPI · pinned TLS", kind: "core", info: "The brain on a 24/7 home server: chat, planner, memory, devices. Per-device revocable tokens, rate limits, lockout, a 64 KiB body cap. /chat streams; /events relays turns between devices." },
  { id: "mem", x: 640, y: 420, label: "Memory", sub: "markdown + sqlite", kind: "core", info: "Capped Markdown files about you, your notes and your people. A background curator makes small, logged edits; a nightly review promotes habits and archives old notes. Secrets are filtered out." },
  { id: "llm", x: 840, y: 120, label: "Models", sub: "qwen local · gemini", kind: "ext", info: "Chat and arm commands run on a local Qwen model. Hard questions (code, homework, long messages) route to Gemini by simple rules, with a daily cap and a silent fallback." },
  { id: "agent", x: 840, y: 330, label: "Arm agent", sub: "on the PC", kind: "body", info: "Connects outward to the core, so the server never needs to reach into your network. Streams the camera to Gemini Robotics-ER and executes its tool calls." },
  { id: "arm", x: 960, y: 450, label: "VectorM", sub: "STM32 · 6 joints", kind: "body", info: "The body. Layered motion: an always-on ‘alive’ layer (breathing, glances) under the mood layer under task moves. Joint limits, speed guard, e-stop." },
];
const LINKS: [string, string][] = [
  ["you", "desk"], ["you", "phone"], ["you", "tg"], ["desk", "core"], ["phone", "tunnel"], ["tunnel", "core"], ["tg", "core"],
  ["core", "mem"], ["core", "llm"], ["agent", "core"], ["agent", "arm"],
];
const byId = (id: string) => NODES.find((n) => n.id === id)!;
const path = (a: N, b: N) => {
  const mx = (a.x + b.x) / 2;
  return `M${a.x} ${a.y} C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`;
};

export default function SystemMap() {
  const [sel, setSel] = useState<string>("core");
  const s = byId(sel);
  return (
    <div className="smap" data-mood="wise" data-say="Rust owns the network. Remember that.">
      <span className="swipe-hint mono">swipe the map →</span>
      <div className="smap__canvas">
        <svg viewBox="0 0 1040 520" role="img" aria-label="Cyph system architecture diagram">
          <defs>
            <pattern id="gridp" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26" fill="none" stroke="rgba(196,230,255,.06)" /></pattern>
            <radialGradient id="pk"><stop offset="0" stopColor="#fff" /><stop offset=".4" stopColor="var(--mint)" /><stop offset="1" stopColor="transparent" /></radialGradient>
          </defs>
          <rect width="1040" height="520" fill="url(#gridp)" />
          {LINKS.map(([a, b], i) => {
            const d = path(byId(a), byId(b));
            const hot = sel === a || sel === b;
            return (
              <g key={i} className={`smap__link ${hot ? "is-hot" : ""}`}>
                <path d={d} id={`smap-l${i}`} />
                <circle r="5" fill="url(#pk)">
                  <animateMotion dur={`${2.2 + (i % 4) * 0.6}s`} repeatCount="indefinite" begin={`${i * 0.3}s`}><mpath href={`#smap-l${i}`} /></animateMotion>
                </circle>
              </g>
            );
          })}
          {NODES.map((n) => (
            <g key={n.id} className={`smap__node k-${n.kind} ${sel === n.id ? "sel" : ""}`} transform={`translate(${n.x} ${n.y})`}
              onClick={() => { setSel(n.id); blip("tick"); }} tabIndex={0} role="button" aria-label={n.label}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { setSel(n.id); } }}>
              <circle r={n.kind === "core" && n.id === "core" ? 46 : 32} className="smap__halo" />
              <circle r={n.kind === "core" && n.id === "core" ? 34 : 22} className="smap__dot" />
              {n.id === "core" && <image href="/art/cypher-idle.webp" x="-26" y="-28" width="52" height="55" style={{ imageRendering: "pixelated" }} />}
              <text y={n.id === "core" ? 66 : 50} className="smap__lbl">{n.label}</text>
              {n.sub && <text y={n.id === "core" ? 84 : 68} className="smap__sub">{n.sub}</text>}
            </g>
          ))}
        </svg>
      </div>
      <div className="smap__info" key={sel}>
        <span className="mono smap__kind">node // {s.kind}</span>
        <h4 className="display">{s.label}</h4>
        <p>{s.info}</p>
        <span className="mono smap__hint">click any node ↗</span>
      </div>
    </div>
  );
}
