"use client";
import type { Message, Profile } from "@/lib/chat/types";

export function Avatar({ p, size = 32, dot }: { p?: Profile; size?: number; dot?: boolean }) {
  return (
    <span className="ch-av" style={{ width: size, height: size, fontSize: size * 0.55, background: p?.color ?? "#556" }} title={p?.name}>
      {p?.emoji ?? "?"}
      {dot && <i className="ch-dot" />}
    </span>
  );
}

export const fmtTime = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export function fmtDay(t: number) {
  const d = new Date(t), today = new Date(), y = new Date(); y.setDate(today.getDate() - 1);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return "Today";
  if (same(d, y)) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", ...(d.getFullYear() !== today.getFullYear() && { year: "numeric" }) });
}
export const fmtDur = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function snippet(m?: Message | null) {
  if (!m) return "message";
  if (m.deleted) return "deleted message";
  if (m.kind === "image") return "📷 Photo";
  if (m.kind === "voice") return `🎤 Voice note${m.duration ? ` · ${fmtDur(m.duration)}` : ""}`;
  return m.text ?? "";
}

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g;
export function Linkify({ text }: { text: string }) {
  return <>{text.split(URL_RE).map((part, i) => (i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part))}</>;
}
