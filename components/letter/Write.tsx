"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import { letterExtensions } from "./editor/extensions";
import { useAutosave, readLocal, clearLocal, type SaveStatus } from "./useAutosave";
import { chooseDraft, type Local } from "@/lib/letter/draft";
import { getLetter, uploadPhoto, deleteLetter, LetterApiError, type LetterMeta } from "@/lib/letter/client";
import { compressImage } from "@/lib/chat/media";
import { emptyDoc, docStats, sanitizeDoc, type Doc } from "@/lib/letter/doc";
import { formatDate, formatTime } from "@/lib/letter/time";

type Props = { id: string; onBack: () => void; onSeal: () => void; onSignedOut: () => void };

function statusText(s: SaveStatus, savedAt: number, now: number) {
  if (s === "saving") return "saving…";
  if (s === "offline") return "offline · kept on this device";
  if (s === "error") return "couldn't reach the server · retrying";
  if (s === "signedout") return "signed out · kept on this device";
  const sec = Math.max(0, Math.round((now - savedAt) / 1000));
  return `saved · ${sec < 10 ? "just now" : sec < 60 ? `${sec}s ago` : sec < 3600 ? `${Math.floor(sec / 60)}m ago` : formatTime(savedAt)}`;
}

export default function Write({ id, onBack, onSeal, onSignedOut }: Props) {
  const [meta, setMeta] = useState<LetterMeta | null>(null);
  const [title, setTitle] = useState("");
  const [failed, setFailed] = useState("");
  const [stats, setStats] = useState({ words: 0, photos: 0 });
  const [uploading, setUploading] = useState(0);
  const [note, setNote] = useState("");
  const [conflict, setConflict] = useState<Local | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const auto = useAutosave(id);
  const titleRef = useRef("");
  const editorRef = useRef<Editor | null>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const push = useCallback(() => {
    const ed = editorRef.current; if (!ed) return;
    const doc = ed.getJSON() as Doc;
    const st = docStats(doc); setStats((o) => (o.words === st.words && o.photos === st.photos ? o : { words: st.words, photos: st.photos }));
    auto.change({ title: titleRef.current, doc });
  }, [auto.change]); // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = useCallback(async (files: File[], at?: number) => {
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    for (const f of imgs) {
      setUploading((n) => n + 1);
      try {
        const { blob, width, height } = await compressImage(f);
        const { photo } = await uploadPhoto(id, blob, width, height);
        const tilt = Math.round((Math.random() * 6 - 3) * 10) / 10;
        const ed = editorRef.current;
        if (ed) {
          const node = { type: "photo", attrs: { photoId: photo.id, caption: "", size: "wide", tilt } };
          const chain = ed.chain().focus();
          (at != null ? chain.insertContentAt(at, node) : chain.insertContent(node)).run();
          caretAfterPhoto(ed);
        }
      } catch (e) {
        const s = e instanceof LetterApiError ? e.status : 0;
        setNote(s === 0 ? "photos need a connection" : s === 413 ? "that photo is too big" : "couldn't add that photo");
        setTimeout(() => setNote(""), 4000);
      } finally { setUploading((n) => n - 1); }
    }
  }, [id]);

  // useEditor re-applies options whenever they change identity, so every handler goes through a ref.
  const pushRef = useRef(push); pushRef.current = push;
  const addRef = useRef(addFiles); addRef.current = addFiles;
  const editor = useEditor({
    extensions: letterExtensions(),
    immediatelyRender: false,
    editable: false,
    content: emptyDoc(),
    editorProps: {
      attributes: { spellcheck: "true", "aria-label": "Letter" },
      handlePaste: (_v, e) => {
        const files = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith("image/"));
        if (!files.length) return false;
        void addRef.current(files); return true;
      },
      handleDrop: (view, e, _s, moved) => {
        if (moved) return false;
        const files = Array.from((e as DragEvent).dataTransfer?.files || []).filter((f) => f.type.startsWith("image/"));
        if (!files.length) return false;
        e.preventDefault();
        const pos = view.posAtCoords({ left: (e as DragEvent).clientX, top: (e as DragEvent).clientY })?.pos;
        void addRef.current(files, pos); return true;
      },
    },
    onUpdate: () => pushRef.current(),
  }, []);
  editorRef.current = editor;

  // Load: the server copy, unless this device holds newer words that never reached it.
  useEffect(() => {
    if (!editor) return;
    let gone = false;
    getLetter(id).then(({ letter, doc }) => {
      if (gone) return;
      setMeta(letter);
      if (letter.state !== "draft") { onBack(); return; }
      const local = readLocal(id);
      const pick = chooseDraft(local, letter.updatedAt);
      const useLocal = pick === "local";
      if (pick === "conflict") setConflict(local);
      const t = useLocal ? local!.title : letter.title;
      const d = sanitizeDoc(useLocal ? local!.doc : doc ?? emptyDoc());
      titleRef.current = t; setTitle(t);
      editor.commands.setContent(d, { emitUpdate: false });
      editor.setEditable(true);
      const st = docStats(d); setStats({ words: st.words, photos: st.photos });
      auto.prime({ title: t, doc: d }, letter.updatedAt, useLocal);
      if (!t) setTimeout(() => document.querySelector<HTMLInputElement>(".lt-title")?.focus(), 400);
    }).catch((e) => {
      if (gone) return;
      if (e instanceof LetterApiError && e.status === 401) return onSignedOut();
      const local = readLocal(id);
      if (local) { // offline but this device has the draft: keep writing.
        titleRef.current = local.title; setTitle(local.title);
        editor.commands.setContent(sanitizeDoc(local.doc), { emitUpdate: false });
        editor.setEditable(true);
        auto.prime({ title: local.title, doc: local.doc }, local.base ?? 0, local.dirty);
        setMeta({ id } as LetterMeta);
      } else setFailed(e instanceof LetterApiError && e.status === 404 ? "this letter doesn't exist" : "couldn't load this letter");
    });
    return () => { gone = true; };
  }, [editor, id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  useEffect(() => { if (auto.status === "signedout") onSignedOut(); }, [auto.status, onSignedOut]);

  const leave = async () => { await auto.flush(); onBack(); };
  // This device had words that never reached the server, but the letter was changed elsewhere since.
  const restoreLocal = () => {
    if (!conflict || !editor) return;
    titleRef.current = conflict.title; setTitle(conflict.title);
    editor.commands.setContent(sanitizeDoc(conflict.doc), { emitUpdate: false });
    setConflict(null); push();
  };
  const dropLocal = () => { clearLocal(id); setConflict(null); };
  const discard = async () => {
    if (!discarding) { setDiscarding(true); setTimeout(() => setDiscarding(false), 4000); return; }
    try { await deleteLetter(id); clearLocal(id); onBack(); }
    catch { setDiscarding(false); setNote("couldn't discard it right now"); setTimeout(() => setNote(""), 4000); }
  };
  const seal = async () => {
    if (uploading) { setNote("wait for the photos to finish"); return; }
    if (!stats.words && !stats.photos) { setNote("write something first"); setTimeout(() => setNote(""), 3000); return; }
    const ok = await auto.flush();
    if (ok) onSeal(); else { setNote("can't seal while offline"); setTimeout(() => setNote(""), 4000); }
  };

  if (failed) return (
    <section className="lt-screen lt-center"><div className="lt-empty"><p>{failed}</p><button className="lt-ghost" onClick={onBack}>← letters</button></div></section>
  );

  return (
    <section className="lt-screen lt-write">
      <div className="lt-topbar">
        <span className="lt-topbar-l">
          <button className="lt-ghost" onClick={leave}>← letters</button>
          <button className={`lt-ghost lt-discard${discarding ? " armed" : ""}`} onClick={discard}>{discarding ? "tap again to discard" : "discard"}</button>
        </span>
        <span className={`lt-status lt-mono s-${auto.status}`}><i />{statusText(auto.status, auto.savedAt, now)}</span>
      </div>
      {conflict && (
        <div className="lt-conflict" role="alert">
          <p>This device has words from {formatTime(conflict.at || Date.now())} that never reached your letters, and the letter was changed somewhere else since. Showing the newer version.</p>
          <span><button onClick={restoreLocal}>use this device&apos;s words</button><button onClick={dropLocal}>keep the newer version</button></span>
        </div>
      )}
      <div className="lt-desk">
        <article className={`lt-sheet${meta ? " in" : ""}`} ref={sheetRef}>
          <div className="lt-sheet-meta"><span className="lt-mono">draft · {stats.words.toLocaleString()} {stats.words === 1 ? "word" : "words"}</span><span className="lt-date">{formatDate(now)}</span></div>
          <input className="lt-title" value={title} placeholder="To me, at…" aria-label="Title" maxLength={120}
            onChange={(e) => { titleRef.current = e.target.value; setTitle(e.target.value); push(); }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); editor?.commands.focus("start"); } }} />
          <div className="lt-body"><EditorContent editor={editor} /></div>
          <div className="lt-clear" />
          {editor && <Chrome editor={editor} sheet={sheetRef} onPhoto={() => fileRef.current?.click()} />}
          {uploading > 0 && <div className="lt-uploading" aria-live="polite"><span />developing {uploading > 1 ? `${uploading} photos` : "photo"}…</div>}
        </article>
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void addFiles(Array.from(e.target.files || [])); e.target.value = ""; }} />
      <div className="lt-dock">
        <span className="lt-words lt-mono">{note || `${stats.words.toLocaleString()} words · ${stats.photos} ${stats.photos === 1 ? "photo" : "photos"}`}</span>
        <button className="lt-cta" onClick={seal}><span className="lt-dot" />Sign &amp; seal</button>
      </div>
    </section>
  );
}

// After inserting a photo the print is selected, so the next keystroke would replace it: park the caret in the line below.
function caretAfterPhoto(ed: Editor) {
  const { selection, doc } = ed.state;
  if (!("node" in selection)) return;
  const after = selection.to, next = doc.nodeAt(after);
  if (next?.isTextblock) ed.commands.setTextSelection(after + 1);
  else ed.chain().insertContentAt(after, { type: "paragraph" }).setTextSelection(after + 1).run();
}

type Spot = { kind: "none" } | { kind: "bar"; left: number; top: number } | { kind: "plus"; top: number };
const same = (a: Spot, b: Spot) => JSON.stringify(a) === JSON.stringify(b);

// Positions are measured in editor event handlers, never during render: coordsAtPos can flush ProseMirror's
// DOM observer, and a transaction fired mid-render would loop.
function measure(editor: Editor, sheet: HTMLElement | null, menuOpen: boolean): Spot {
  if (!sheet || !editor.isEditable || editor.isDestroyed) return { kind: "none" };
  const box = sheet.getBoundingClientRect();
  const { selection } = editor.state;
  const { from, to, empty } = selection;
  const focused = editor.isFocused || menuOpen;
  if (!focused) return { kind: "none" };
  if (!empty && !("node" in selection)) {
    const a = editor.view.coordsAtPos(from), b = editor.view.coordsAtPos(to);
    const left = Math.round(Math.max(10, Math.min(box.width - 230, (a.left + b.right) / 2 - box.left - 115)));
    const above = Math.min(a.top, b.top);
    const top = Math.round(above < 80 ? Math.max(a.bottom, b.bottom) - box.top + 10 : above - box.top - 50);
    return { kind: "bar", left, top };
  }
  const $f = selection.$from;
  if (empty && $f.depth === 1 && $f.parent.type.name === "paragraph" && $f.parent.content.size === 0)
    return { kind: "plus", top: Math.round(editor.view.coordsAtPos(from).top - box.top - 4) };
  return { kind: "none" };
}

// Selection toolbar and the "+" beside empty lines.
function Chrome({ editor, sheet, onPhoto }: { editor: Editor; sheet: React.RefObject<HTMLElement | null>; onPhoto: () => void }) {
  const [spot, setSpot] = useState<Spot>({ kind: "none" });
  const [menu, setMenu] = useState(false);
  const [, tick] = useState(0);
  const menuRef = useRef(menu); menuRef.current = menu;
  useEffect(() => {
    let raf = 0;
    const f = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const next = measure(editor, sheet.current, menuRef.current);
        setSpot((o) => (same(o, next) ? o : next));
        tick((n) => n + 1); // active marks in the toolbar
      });
    };
    const evs = ["selectionUpdate", "transaction", "blur", "focus"] as const;
    evs.forEach((e) => editor.on(e, f));
    addEventListener("resize", f);
    return () => { cancelAnimationFrame(raf); evs.forEach((e) => editor.off(e, f)); removeEventListener("resize", f); };
  }, [editor, sheet]);
  const plusTop = spot.kind === "plus" ? spot.top : null;
  useEffect(() => { if (plusTop === null) setMenu(false); }, [plusTop]);

  if (spot.kind === "bar") {
    const c = () => editor.chain().focus();
    const btn = (label: React.ReactNode, on: boolean, run: () => void, name: string) => (
      <button type="button" className={on ? "on" : ""} aria-label={name} onMouseDown={(e) => { e.preventDefault(); run(); }}>{label}</button>
    );
    return (
      <div className="lt-toolbar" style={{ left: spot.left, top: spot.top }} role="toolbar">
        {btn(<b>B</b>, editor.isActive("bold"), () => c().toggleBold().run(), "Bold")}
        {btn(<i style={{ fontFamily: "var(--f-serif)" }}>I</i>, editor.isActive("italic"), () => c().toggleItalic().run(), "Italic")}
        {btn(<u>U</u>, editor.isActive("underline"), () => c().toggleUnderline().run(), "Underline")}
        <span className="sep" />
        {btn("H", editor.isActive("heading"), () => c().toggleHeading({ level: 2 }).run(), "Heading")}
        {btn("❝", editor.isActive("blockquote"), () => c().toggleBlockquote().run(), "Quote")}
      </div>
    );
  }
  if (spot.kind !== "plus") return null;
  const act = (run: () => void) => (e: React.MouseEvent) => { e.preventDefault(); setMenu(false); run(); };
  return (
    <div className="lt-plus-wrap" style={{ top: spot.top }}>
      <button type="button" className={`lt-plus${menu ? " open" : ""}`} aria-label="Add" onMouseDown={(e) => { e.preventDefault(); setMenu((m) => !m); }}>+</button>
      {menu && (
        <div className="lt-plus-menu">
          <button type="button" onMouseDown={act(onPhoto)}>photo</button>
          <button type="button" onMouseDown={act(() => editor.chain().focus().setHorizontalRule().run())}>divider</button>
          <button type="button" onMouseDown={act(() => editor.chain().focus().setHeading({ level: 2 }).run())}>heading</button>
          <button type="button" onMouseDown={act(() => editor.chain().focus().setBlockquote().run())}>quote</button>
        </div>
      )}
    </div>
  );
}
