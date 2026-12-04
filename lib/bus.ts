"use client";
import type { Mood } from "./data";

// Tiny global event bus so any element on the page can make Cypher react.
export type MoodEvent = { mood: Mood; say?: string; ttl?: number; priority?: number };

export function setMood(e: MoodEvent) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<MoodEvent>("cypher:mood", { detail: e }));
}

// ---------- synth sound: no audio files, all WebAudio. Off by default. ----------
let ctx: AudioContext | null = null;
let enabled = false;

export function soundEnabled() { return enabled; }
export function setSound(on: boolean) {
  enabled = on;
  if (on && !ctx && typeof window !== "undefined") {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
  }
  window.dispatchEvent(new CustomEvent("cypher:sound", { detail: on }));
}

type Blip = "tick" | "boop" | "chirp" | "crunch" | "whoop" | "error" | "type";
export function blip(kind: Blip = "tick") {
  if (!enabled || !ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.connect(g).connect(ctx.destination);
  const env = (peak: number, dur: number) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  };
  switch (kind) {
    case "tick": o.type = "square"; o.frequency.setValueAtTime(1800, t); env(0.02, 0.03); break;
    case "type": o.type = "square"; o.frequency.setValueAtTime(900 + Math.random() * 500, t); env(0.012, 0.025); break;
    case "boop": o.type = "sine"; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(1100, t + 0.09); env(0.12, 0.14); break;
    case "chirp": o.type = "triangle"; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(1760, t + 0.06); o.frequency.exponentialRampToValueAtTime(1320, t + 0.12); env(0.08, 0.16); break;
    case "crunch": o.type = "sawtooth"; o.frequency.setValueAtTime(140 + Math.random() * 80, t); env(0.05, 0.06); break;
    case "whoop": o.type = "sine"; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.35); env(0.1, 0.4); break;
    case "error": o.type = "square"; o.frequency.setValueAtTime(180, t); o.frequency.setValueAtTime(140, t + 0.08); env(0.05, 0.18); break;
  }
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
