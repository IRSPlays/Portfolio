"use client";
import { useEffect, useRef, useState } from "react";
import { blip } from "@/lib/bus";
import { watchVisible } from "@/lib/visible";

// A 2D schematic of the VectorM arm. Drag the joint sliders, or let the "alive" layer breathe.
const J = [
  { k: "BASE", min: -90, max: 90 },
  { k: "SHOULDER", min: -60, max: 60 },
  { k: "ELBOW", min: -100, max: 100 },
  { k: "WRIST", min: -90, max: 90 },
  { k: "ROLL", min: -180, max: 180 },
  { k: "GRIP", min: 0, max: 100 },
];

export default function ArmRig() {
  const [q, setQ] = useState([0, -20, 45, -25, 0, 40]);
  const [alive, setAlive] = useState(true);
  const [t, setT] = useState(0);
  const root = useRef<HTMLDivElement>(null);

  // breathe only while on screen: each frame is a React render
  useEffect(() => {
    if (!alive) return;
    let raf = 0;
    const tick = (now: number) => { setT(now / 1000); raf = requestAnimationFrame(tick); };
    const stop = watchVisible(root.current!, (v) => {
      if (v && !raf) raf = requestAnimationFrame(tick);
      if (!v && raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    return () => { stop(); cancelAnimationFrame(raf); };
  }, [alive]);

  const breathe = alive ? [Math.sin(t * 0.6) * 6, Math.sin(t * 0.9) * 4, Math.sin(t * 0.9 + 1) * 5, Math.sin(t * 1.3) * 6, 0, 0] : [0, 0, 0, 0, 0, 0];
  const a = q.map((v, i) => v + breathe[i]);

  const base = { x: 200, y: 300 };
  const L = [110, 95, 50];
  let ang = -90 + a[1];
  const p1 = { x: base.x + Math.cos((ang * Math.PI) / 180) * L[0], y: base.y - 30 + Math.sin((ang * Math.PI) / 180) * L[0] };
  ang += a[2];
  const p2 = { x: p1.x + Math.cos((ang * Math.PI) / 180) * L[1], y: p1.y + Math.sin((ang * Math.PI) / 180) * L[1] };
  ang += a[3];
  const p3 = { x: p2.x + Math.cos((ang * Math.PI) / 180) * L[2], y: p2.y + Math.sin((ang * Math.PI) / 180) * L[2] };
  const g = 6 + (a[5] / 100) * 12;
  const perp = ((ang + 90) * Math.PI) / 180;
  const sx = 1 - Math.abs(a[0]) / 200;

  return (
    <div className="arm" ref={root}>
      <svg viewBox="0 0 420 340" className="arm__svg" aria-label="VectorM arm schematic">
        <defs><pattern id="ag" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(31,168,232,.12)" /></pattern></defs>
        <rect width="420" height="340" fill="url(#ag)" />
        <g transform={`translate(${base.x} 0) scale(${sx} 1) translate(${-base.x} 0)`}>
          <rect x={base.x - 50} y={base.y - 4} width="100" height="16" rx="4" className="arm__base" />
          <rect x={base.x - 24} y={base.y - 34} width="48" height="32" rx="6" className="arm__base" />
          <line x1={base.x} y1={base.y - 30} x2={p1.x} y2={p1.y} className="arm__seg" />
          <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} className="arm__seg" />
          <line x1={p2.x} y1={p2.y} x2={p3.x} y2={p3.y} className="arm__seg thin" />
          <line x1={p3.x} y1={p3.y} x2={p3.x + Math.cos(perp) * g} y2={p3.y + Math.sin(perp) * g} className="arm__grip" />
          <line x1={p3.x} y1={p3.y} x2={p3.x - Math.cos(perp) * g} y2={p3.y - Math.sin(perp) * g} className="arm__grip" />
          {[{ x: base.x, y: base.y - 30 }, p1, p2, p3].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={i === 0 ? 9 : 7} className="arm__joint" />)}
        </g>
        <text x="16" y="24" className="arm__txt">VECTORM // STM32F103C8T6 // NO HAL · NO RTOS</text>
        <text x="16" y="326" className="arm__txt">CRC-16/CCITT · {alive ? "ALIVE LAYER: ON" : "ALIVE LAYER: OFF"}</text>
      </svg>
      <div className="arm__ctrl">
        {J.map((j, i) => (
          <label key={j.k} className="arm__row mono">
            <span>J{i + 1} {j.k}</span>
            <input type="range" min={j.min} max={j.max} value={q[i]} onChange={(e) => { const n = [...q]; n[i] = +e.target.value; setQ(n); blip("tick"); }} />
            <output>{Math.round(a[i])}°</output>
          </label>
        ))}
        <div className="arm__btns">
          <button className="btn" onClick={() => setAlive(!alive)}>{alive ? "pause alive layer" : "resume alive layer"}</button>
          <button className="btn" onClick={() => { setQ([0, -20, 45, -25, 0, 40]); blip("chirp"); }}>/center</button>
          <button className="btn estop" onClick={() => { setAlive(false); blip("error"); }}>e-stop</button>
        </div>
      </div>
    </div>
  );
}
