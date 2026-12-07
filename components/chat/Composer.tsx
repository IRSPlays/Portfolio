"use client";
import { useEffect, useRef, useState } from "react";
import type { Message, Profile } from "@/lib/chat/types";
import { snippet } from "./bits";
import VoiceRecorder from "./VoiceRecorder";

type Props = {
  replyTo: Message | null; replyAuthor?: Profile; onCancelReply: () => void;
  onText: (text: string) => void; onTyping: (on: boolean) => void;
  onImages: (files: File[]) => void; onVoice: (blob: Blob, duration: number, peaks: number[]) => void;
};

export default function Composer({ replyTo, replyAuthor, onCancelReply, onText, onTyping, onImages, onVoice }: Props) {
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false), [note, setNote] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 6000); return () => clearTimeout(t); }, [note]);
  const images = (list: FileList | File[] | null) => {
    const imgs = [...(list ?? [])].filter((f) => f.type.startsWith("image/"));
    if (imgs.length) onImages(imgs);
    return imgs.length > 0;
  };
  const ta = useRef<HTMLTextAreaElement>(null);
  const coarse = useRef(false);
  useEffect(() => { coarse.current = matchMedia("(pointer: coarse)").matches; }, []);
  useEffect(() => { if (replyTo) ta.current?.focus(); }, [replyTo]);

  const fit = () => { const el = ta.current!; el.style.height = "0px"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; };
  const send = () => {
    const t = text.trim();
    if (!t) return;
    onText(t); setText(""); onTyping(false);
    requestAnimationFrame(fit);
  };

  return (
    <div className="ch-composer">
      {replyTo && (
        <div className="ch-replying">
          <div className="ch-quote" style={{ borderColor: replyAuthor?.color }}><b>Replying to {replyAuthor?.name}</b><span>{snippet(replyTo)}</span></div>
          <button onClick={onCancelReply} aria-label="Cancel reply">✕</button>
        </div>
      )}
      {note && <p className="ch-note" role="alert">{note}</p>}
      <div className={`ch-compose-row ${recording ? "is-recording" : ""}`}>
        <button className="ch-icon" onClick={() => file.current?.click()} aria-label="Send a photo" disabled={recording}>
          <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" /></svg>
        </button>
        <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { images(e.target.files); e.target.value = ""; }} />
        <textarea ref={ta} rows={1} value={text} placeholder="message…" maxLength={4000} aria-label="Message"
          onChange={(e) => { setText(e.target.value); fit(); onTyping(!!e.target.value.trim()); }}
          onBlur={() => onTyping(false)}
          onPaste={(e) => { if (images(e.clipboardData.files)) e.preventDefault(); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !coarse.current && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
            if (e.key === "Escape" && replyTo) onCancelReply();
          }} />
        {text.trim() ? (
          <button className="ch-send" onClick={send} aria-label="Send">
            <svg viewBox="0 0 24 24"><path d="M3.4 20.4 21 12 3.4 3.6l-.1 6.5L15 12 3.3 13.9z" /></svg>
          </button>
        ) : <VoiceRecorder onSend={onVoice} onActive={setRecording} onError={setNote} />}
      </div>
    </div>
  );
}
