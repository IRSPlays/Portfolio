"use client";
// Haziq's side: drop in photos and clips, put them in order, write on the backs, write the letter, set the word and the day.
import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import * as api from "@/lib/danky/client";
import { prepare, CLIP_SECONDS } from "@/lib/danky/media";
import { MAX_BACK, MAX_ITEMS, MAX_LETTER, MIN_WORD, type Owned, type Shown } from "@/lib/danky/doc";

type Job = { key: number; name: string; note: string; bad?: boolean };
const local = (ms: number | null) => { if (ms == null) return ""; const d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
const place = (i: number, n: number) => (i < 4 ? "Washing line" : n <= 19 ? "Bridge" : "Sea");

export default function Edit() {
  const [state, setState] = useState<"load" | "gate" | "in" | "down">("load"), [msg, setMsg] = useState("");
  const [letter, setLetter] = useState(""), [items, setItems] = useState<Shown[]>([]), [openAt, setOpenAt] = useState<number | null>(null), [hasWord, setHasWord] = useState(false), [replies, setReplies] = useState<Owned["replies"]>([]);
  const [saved, setSaved] = useState(""), [jobs, setJobs] = useState<Job[]>([]), [over, setOver] = useState(false), [wordMsg, setWordMsg] = useState(""), [drag, setDrag] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api.owned();
      setLetter(d.letter); setItems(d.items); live.current = d.items; setOpenAt(d.openAt); setHasWord(d.hasWord); setReplies(d.replies); setState("in");
    } catch (e) {
      const s = e instanceof api.DankyError ? e.status : 0;
      setState(s === 401 || s === 403 ? "gate" : "down");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Everything saves by itself. Changes made while a save is on its way go in the next one.
  const live = useRef<Shown[]>([]), pending = useRef<api.Patch>({}), busy = useRef(false), timer = useRef(0);
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (busy.current || !Object.keys(pending.current).length) return;
    busy.current = true;
    const p = pending.current; pending.current = {};
    setSaved("Saving…");
    try { await api.save(p); }
    catch (e) {
      pending.current = { ...p, ...pending.current }; busy.current = false;
      if (e instanceof api.DankyError && e.status === 401) { setSaved("You’ve been signed out. Copy anything new, then sign in again."); return; }
      setSaved("Not saved yet. Trying again…"); timer.current = window.setTimeout(flush, 4000);
      return;
    }
    busy.current = false;
    if (Object.keys(pending.current).length) flush(); else setSaved("Saved");
  }, []);
  const change = useCallback((p: api.Patch, soon = 700) => { Object.assign(pending.current, p); setSaved("Saving…"); clearTimeout(timer.current); timer.current = window.setTimeout(flush, soon); }, [flush]);
  const arrange = useCallback((next: Shown[], soon?: number) => { live.current = next; setItems(next); change({ items: next.map((i) => ({ id: i.id, back: i.back })) }, soon); }, [change]);
  const working = jobs.some((j) => !j.bad);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (working || busy.current || Object.keys(pending.current).length) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [working]);

  // Photos go three at a time. Clips go one by one, because each has to play through to be made smaller.
  const queue = useRef<{ f: File; key: number }[]>([]), running = useRef({ photo: 0, clip: 0 }), count = useRef(0);
  const pump = useCallback(() => {
    for (const q of [...queue.current]) {
      const kind = /^video|\.(mp4|mov|m4v|webm)$/i.test(q.f.type || q.f.name) ? "clip" : "photo";
      if (running.current[kind] >= (kind === "clip" ? 1 : 3)) continue;
      queue.current = queue.current.filter((x) => x !== q); running.current[kind]++;
      const note = (n: string, bad?: boolean) => setJobs((j) => j.map((x) => (x.key === q.key ? { ...x, note: n, bad } : x)));
      (async () => {
        note(kind === "clip" ? "Reading the clip" : "Making it smaller");
        const r = await prepare(q.f, (d) => note(`Making it smaller, ${Math.round(d * 100)}%`));
        const id = await api.upload(r, (d) => note(`Sending, ${Math.round(d * 100)}%`));
        arrange([...live.current, { id, kind: kind === "clip" ? "video" : "photo", type: r.full.type, w: r.w, h: r.h, size: r.full.size, back: "" }], 100);
        setJobs((j) => j.filter((x) => x.key !== q.key));
      })().catch((e) => note(e instanceof api.DankyError ? (e.status === 0 ? "The connection dropped. Add it again." : e.status === 401 ? "You’ve been signed out. Sign in and add it again." : e.message) : e instanceof Error ? e.message : "That didn’t work.", true))
        .finally(() => { running.current[kind]--; pump(); });
    }
  }, [arrange]);
  const add = (files: FileList | File[]) => {
    const all = [...files].filter((f) => /^(image|video)\//.test(f.type) || /\.(jpe?g|png|webp|heic|mp4|mov|m4v|webm)$/i.test(f.name)).sort((a, b) => a.lastModified - b.lastModified || a.name.localeCompare(b.name));
    const room = MAX_ITEMS - live.current.length - queue.current.length - running.current.photo - running.current.clip, take = all.slice(0, Math.max(0, room));
    setMsg(all.length > take.length ? `The walk holds ${MAX_ITEMS}. ${all.length - take.length} were left out; remove some to make room.` : "");
    const next = take.map((f) => ({ f, key: ++count.current }));
    queue.current.push(...next); setJobs((j) => [...j, ...next.map((n) => ({ key: n.key, name: n.f.name, note: "Waiting" }))]); pump();
  };
  const move = (from: number, to: number) => { if (to < 0 || to >= items.length || from === to) return; const n = [...items]; n.splice(to, 0, ...n.splice(from, 1)); arrange(n); };
  const remove = async (it: Shown, i: number) => {
    if (!confirm(`Remove ${it.kind === "video" ? "clip" : "photo"} ${i + 1} from the walk?`)) return;
    arrange(live.current.filter((x) => x.id !== it.id), 0);
    await api.removeMedia(it.id).catch(() => setMsg("That one is off the walk, but the file is still stored."));
  };
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) add(e.dataTransfer.files); };

  const signIn = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setMsg("");
    try { const { role } = await api.login(String(new FormData(e.currentTarget).get("password"))); if (role === "owner") await load(); else setMsg("That’s Danky’s word. This side needs yours."); }
    catch (x) { const s = x instanceof api.DankyError ? x.status : 0; setMsg(s === 401 ? "That isn’t it. It’s the same password as your letter page." : s === 423 ? "That’s Danky’s word. This side needs yours." : s === 429 ? "Too many tries. Wait 15 minutes." : "Can’t reach the page right now."); }
  };
  const setWord = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = e.currentTarget; setWordMsg("Saving…");
    try { await api.save({ word: String(new FormData(f).get("word")) }); setHasWord(true); setWordMsg("Saved. That’s the word now."); f.reset(); }
    catch (x) { setWordMsg(x instanceof api.DankyError && x.status === 400 ? `Not that one: ${x.message}.` : "That didn’t save. Try again."); }
  };

  if (state === "load") return <main className="danky-page narrow"><p role="status">Opening…</p></main>;
  if (state === "down") return <main className="danky-page narrow"><h1>Danky’s walk</h1><p>The page can’t reach its storage. Check that it’s set up in Vercel, then try again.</p><button className="main" onClick={() => { setState("load"); load(); }}>Try again</button></main>;
  if (state === "gate") return (
    <main className="danky-page narrow"><h1>Danky’s walk</h1>
      <form onSubmit={signIn}><label htmlFor="password">Your password</label><div className="row"><input id="password" name="password" type="password" autoComplete="current-password" required /><button className="main">Come in</button></div><p role="status">{msg}</p></form>
    </main>
  );
  return (
    <main className="danky-page">
      <header><h1>Danky’s walk</h1><p className="saved" role="status">{saved}</p><a className="as-button main" href="/dankydanky" target="_blank" rel="noreferrer">See it as he will</a><button onClick={async () => { await flush(); await api.logout().catch(() => {}); location.reload(); }}>Sign out</button></header>

      {replies.length > 0 && <section><h2>Danky wrote back</h2>{replies.map((r) => <blockquote key={r.id}><p className="hand">{r.text}</p><time dateTime={new Date(r.at).toISOString()}>{new Date(r.at).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" })}</time></blockquote>)}</section>}

      <section>
        <h2>Photos and clips <small>{items.length} of {MAX_ITEMS}</small></h2>
        <p>He meets them in this order. The first four hang on the washing line, and the rest carry him across the sea. Drag to move one.</p>
        <label className={over ? "drop over" : "drop"} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
          <input type="file" multiple accept="image/*,video/*,.mp4,.mov" onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
          <b>Drop photos and clips here, or choose files</b><span>Straight off the camera is fine; they’re made smaller here first. Clips keep their first {CLIP_SECONDS} seconds and take about that long each, so leave this tab in front.</span>
        </label>
        <p role="status" className="warn">{msg}</p>
        {jobs.length > 0 && <ul className="jobs">{jobs.map((j) => <li key={j.key} className={j.bad ? "bad" : ""}><b>{j.name}</b><span>{j.note}</span>{j.bad && <button onClick={() => setJobs((x) => x.filter((y) => y.key !== j.key))}>Dismiss</button>}</li>)}</ul>}
        <ol className="prints">
          {items.map((it, i) => (
            <li key={it.id} className={drag === it.id ? "lifted" : ""} onDragOver={(e) => { if (drag) e.preventDefault(); }} onDrop={(e) => { if (!drag) return; e.preventDefault(); move(items.findIndex((x) => x.id === drag), i); setDrag(null); }}>
              <div className="pic" draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", ""); setDrag(it.id); }} onDragEnd={() => setDrag(null)}>
                <img src={api.url(it.id, true)} alt={`${it.kind === "video" ? "Clip" : "Photo"} ${i + 1}`} loading="lazy" draggable={false} />
                <span>{i + 1} · {place(i, items.length)}{it.kind === "video" ? " · clip" : ""}</span>
              </div>
              <textarea className="hand" aria-label={`Written on the back of ${i + 1}`} placeholder="Write on the back" maxLength={MAX_BACK} value={it.back} onChange={(e) => arrange(live.current.map((x) => (x.id === it.id ? { ...x, back: e.target.value } : x)))} />
              <div className="row"><button aria-label={`Move ${i + 1} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)}>Earlier</button><button aria-label={`Move ${i + 1} later`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>Later</button><button aria-label={`Remove ${i + 1}`} onClick={() => remove(it, i)}>Remove</button></div>
            </li>
          ))}
        </ol>
      </section>

      <section><h2><label htmlFor="letter">Your letter</label></h2><p>He reads this after the hug.</p><textarea id="letter" className="hand letter" maxLength={MAX_LETTER} value={letter} placeholder="Danky," onChange={(e) => { setLetter(e.target.value); change({ letter: e.target.value }); }} /></section>

      <section className="two">
        <form onSubmit={setWord}><h2><label htmlFor="word">Danky’s word</label></h2><p>{hasWord ? "A word is set. Type a new one to change it." : "He can’t get in until you set one."} Capitals don’t matter.</p><div className="row"><input id="word" name="word" autoComplete="off" autoCapitalize="off" minLength={MIN_WORD} maxLength={100} required /><button className="main">Set the word</button></div><p role="status">{wordMsg}</p></form>
        <div><h2><label htmlFor="when">When it opens</label></h2><p>Before this, the right word only tells him the date. Leave it empty to let him in any time. This is in your time zone.</p><div className="row"><input id="when" type="datetime-local" value={local(openAt)} onChange={(e) => { const t = e.target.value ? new Date(e.target.value).getTime() : null; setOpenAt(t); change({ openAt: t }, 300); }} />{openAt != null && <button onClick={() => { setOpenAt(null); change({ openAt: null }, 0); }}>Clear</button>}</div></div>
      </section>
    </main>
  );
}
