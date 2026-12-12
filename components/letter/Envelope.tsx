"use client";
import type { LockState } from "@/lib/letter/client";
import { CypherC } from "./bits";

export function Seal() {
  return (
    <div className="lt-seal">
      <div className="lt-half l"><div className="lt-wax" /><CypherC /></div>
      <div className="lt-half r"><div className="lt-wax" /><CypherC /></div>
    </div>
  );
}

export default function Envelope({ state, label, tilt = 0, width = 260, className = "" }: { state: LockState; label: string; tilt?: number; width?: number; className?: string }) {
  return (
    <div className={`lt-env is-${state} ${className}`} style={{ ["--w" as string]: `${width}px`, ["--tilt" as string]: `${tilt}deg` }}>
      {state === "draft" && <span className="lt-draft-tag">draft</span>}
      <div className="lt-env-back" /><div className="lt-env-letter" /><div className="lt-env-front" /><div className="lt-env-flap" />
      <div className="lt-env-stamp"><div /></div>
      <div className="lt-env-label">{state === "draft" ? "" : label}</div>
      <Seal />
    </div>
  );
}
