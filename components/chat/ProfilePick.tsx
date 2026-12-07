"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/chat/api";
import type { Profile } from "@/lib/chat/types";
import { Avatar } from "./bits";

const COLORS = ["#7cf2b0", "#ff9ec7", "#9ab8ff", "#ffcf6e", "#c79bff", "#7fe0ef", "#ff8f70", "#b9e769"];
const EMOJI = ["🦊", "🐱", "🐺", "🐰", "🐸", "🐼", "🦝", "🐧", "🦄", "🐲", "👾", "🌙", "⭐", "🍓", "🎧", "🌸"];

export default function ProfilePick({ onPick }: { onPick: (p: Profile) => void }) {
  const [list, setList] = useState<Profile[] | null>(null);
  const [making, setMaking] = useState(false);
  const [name, setName] = useState(""), [color, setColor] = useState(COLORS[1]), [emoji, setEmoji] = useState(EMOJI[1]);
  const [err, setErr] = useState("");
  useEffect(() => { api.profiles().then((l) => { setList(l); if (!l.length) setMaking(true); }).catch(() => setList([])); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try { onPick(await api.createProfile({ name: name.trim(), color, emoji })); }
    catch (x) { setErr(x instanceof Error ? x.message : "couldn't save"); }
  };

  return (
    <main className="ch-center">
      <section className="ch-card ch-pick">
        <h1 className="ch-h">{making ? "make your sticker" : "who's chatting?"}</h1>
        {!making && (
          <div className="ch-pick-grid">
            {list?.map((p, i) => (
              <button key={p.id} className="ch-pick-card" style={{ rotate: `${i % 2 ? 2 : -2}deg` }} onClick={() => onPick(p)}>
                <Avatar p={p} size={64} /><span>{p.name}</span>
              </button>
            ))}
            <button className="ch-pick-card ch-pick-new" onClick={() => setMaking(true)}><span className="ch-plus">+</span><span>I&apos;m new</span></button>
          </div>
        )}
        {making && (
          <form className="ch-make" onSubmit={create}>
            <div className="ch-make-preview"><Avatar p={{ id: "", name, color, emoji }} size={84} /><b>{name.trim() || "you"}</b></div>
            <label className="ch-field"><span className="sr-only">Name</span>
              <input placeholder="your name" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
            <div className="ch-swatches" role="radiogroup" aria-label="Colour">
              {COLORS.map((c) => <button type="button" key={c} role="radio" aria-checked={c === color} aria-label={c} style={{ background: c }} onClick={() => setColor(c)} />)}
            </div>
            <div className="ch-emojis" role="radiogroup" aria-label="Emoji">
              {EMOJI.map((x) => <button type="button" key={x} role="radio" aria-checked={x === emoji} onClick={() => setEmoji(x)}>{x}</button>)}
            </div>
            <p className="ch-err" role="alert">{err}</p>
            <div className="ch-row">
              {!!list?.length && <button type="button" className="ch-btn ghost" onClick={() => setMaking(false)}>back</button>}
              <button className="ch-btn" disabled={!name.trim()}>that&apos;s me</button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
