"use client";
// The same gift without the 3D walk: for browsers that can't draw it, and for anyone using a screen reader.
import { useEffect, useState, type FormEvent } from "react";
import * as api from "@/lib/danky/client";
import type { Content } from "@/lib/danky/doc";

const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

export default function Flat() {
  const [c, setC] = useState<Content | null>(null), [gate, setGate] = useState(false), [msg, setMsg] = useState(""), [wrote, setWrote] = useState(""), [kept, setKept] = useState("");
  const load = () => api.content().then(setC, (e) => { setGate(true); if (e.status === 0) setMsg("No connection. Try again in a moment."); });
  useEffect(() => { load(); }, []);
  const enter = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const r = await api.unlock(String(new FormData(e.currentTarget).get("word")));
    if (r.ok) return load();
    setMsg(r.openAt ? `That’s the word! It opens on ${day(r.openAt)}. Come back then.` : r.wrong ? "Not that one. Try again." : r.slow ? "Too many guesses. Try again in 15 minutes." : "No connection. Try again in a moment.");
  };
  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget, r = await api.reply(String(new FormData(f).get("text")));
    if (r === "sent") f.reset();
    setWrote(r === "sent" ? "Sent. Haziq will read it." : r === "preview" ? "This works. It isn’t saved, because you’re signed in as Haziq." : "That didn’t send. Try again.");
  };
  const keep = () => { setKept("Packing it up…"); if (c) api.keepsake(null, c, (i, n) => setKept(`Packing ${i} of ${n}…`)).then(() => setKept("Saved. It’s yours now."), () => setKept("That didn’t save. Try again.")); };

  if (!c) return (
    <main className="danky-page narrow">
      <h1>For Danky</h1>
      {gate && <form onSubmit={enter} autoComplete="off"><label htmlFor="word">What’s the word?</label><div className="row"><input id="word" name="word" type="password" autoCapitalize="off" autoCorrect="off" /><button className="main">Open</button></div><p role="status">{msg}</p></form>}
    </main>
  );
  return (
    <main className="danky-page">
      <h1>Happy birthday, Danky</h1>
      {c.letter.trim() && <p className="hand letter">{c.letter}</p>}
      <div className="flat-prints">
        {c.items.map((it, i) => (
          <figure key={it.id}>
            {it.kind === "photo" ? <img src={api.url(it.id)} width={it.w} height={it.h} alt={`Photo ${i + 1} of ${c.items.length}`} loading="lazy" /> : <video src={api.url(it.id)} poster={api.url(it.id, true)} width={it.w} height={it.h} controls playsInline preload="none" aria-label={`Clip ${i + 1} of ${c.items.length}`} />}
            {it.back.trim() && <figcaption className="hand">{it.back}</figcaption>}
          </figure>
        ))}
      </div>
      <form onSubmit={send}><label htmlFor="text">Write back to Haziq</label><textarea id="text" name="text" className="hand" maxLength={4000} required /><div className="row"><button className="main">Send</button><button type="button" onClick={keep}>Save it all</button></div><p role="status">{wrote || kept}</p></form>
    </main>
  );
}
