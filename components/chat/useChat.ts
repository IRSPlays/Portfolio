"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/chat/api";
import { connectSocket, type SocketStatus } from "@/lib/chat/socket";
import { compressImage } from "@/lib/chat/media";
import { syncQuery } from "@/lib/chat/sync";
import type { Message, Pending, Profile, ServerEvent } from "@/lib/chat/types";

const uid = () => crypto.randomUUID();

// A soft two-note blip, made on the fly so there's no sound file to ship.
function blip() {
  try {
    const ctx = new AudioContext(), t = ctx.currentTime;
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; o.type = "sine";
      g.gain.setValueAtTime(0, t + i * 0.09); g.gain.linearRampToValueAtTime(0.08, t + i * 0.09 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.25);
      o.connect(g).connect(ctx.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.3);
    });
    setTimeout(() => ctx.close(), 800);
  } catch {}
}

// All the live state of the chat for one profile: history, sends in flight, who's typing / online / has read what.
export function useChat(me: Profile) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [reads, setReads] = useState<Record<string, number>>({});
  const [typing, setTyping] = useState<string[]>([]);
  const [online, setOnline] = useState<string[]>([]);
  const [status, setStatus] = useState<"loading" | SocketStatus>("loading");
  const [hasMore, setHasMore] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const sock = useRef<ReturnType<typeof connectSocket> | null>(null);
  const lastId = useRef(0), sentRead = useRef(0), unread = useRef(0), typingOn = useRef(0);
  const loaded = useRef<Message[]>([]), syncing = useRef(false), typingTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const merge = useCallback((incoming: Message[]) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const map = new Map(prev.map((m) => [m.id, m]));
      for (const m of incoming) map.set(m.id, m);
      const arr = [...map.values()].sort((a, b) => a.id - b.id);
      lastId.current = arr.at(-1)?.id ?? 0;
      loaded.current = arr;
      return arr;
    });
    const done = new Set(incoming.map((m) => m.clientId));
    setPending((p) => p.filter((x) => { if (done.has(x.clientId) && x.previewUrl) URL.revokeObjectURL(x.previewUrl); return !done.has(x.clientId); }));
  }, []);

  // Runs on every socket open and whenever the tab wakes: first time → the latest page; after that → everything
  // from the oldest loaded message on, so missed messages, deletes and reactions all land.
  const sync = useCallback(async () => {
    if (syncing.current) return;
    syncing.current = true;
    try {
      const first = !loaded.current.length;
      let q = syncQuery(loaded.current);
      for (let i = 0; i < 40; i++) {
        const { messages: got, reads: r } = await api.messages(q);
        merge(got); setReads((old) => ({ ...old, ...r }));
        if (first) { setHasMore(got.length === 50); break; }
        if (got.length < 50) break;
        q = { after: got[got.length - 1].id };
      }
    } catch {} finally { syncing.current = false; }
  }, [merge]);

  const setTitle = () => { document.title = unread.current ? `(${unread.current}) chat` : "chat"; };

  useEffect(() => {
    const stopTyping = (pid: string) => { clearTimeout(typingTimers.current.get(pid)); typingTimers.current.delete(pid); setTyping((t) => t.filter((x) => x !== pid)); };
    const onEvent = (e: ServerEvent) => {
      if (e.t === "msg" || e.t === "update") {
        merge([e.m]);
        if (e.t === "msg" && e.m.profileId !== me.id) {
          stopTyping(e.m.profileId);
          if (document.hidden) { unread.current++; setTitle(); blip(); }
        }
      } else if (e.t === "typing") {
        if (e.profileId === me.id) return;
        if (!e.on) return stopTyping(e.profileId);
        setTyping((t) => [...new Set([...t, e.profileId])]);
        clearTimeout(typingTimers.current.get(e.profileId)); // a lost "stopped typing" can't leave it stuck
        typingTimers.current.set(e.profileId, setTimeout(() => stopTyping(e.profileId), 8000));
      } else if (e.t === "presence") setOnline(e.online);
      else if (e.t === "read") setReads((r) => ({ ...r, [e.profileId]: e.upTo }));
    };
    sock.current = connectSocket(me.id, {
      onEvent, onStatus: setStatus,
      onOpen: () => { typingTimers.current.forEach(clearTimeout); typingTimers.current.clear(); setTyping([]); void sync(); },
    });
    void sync(); // history even if the socket can't connect yet
    const onVis = () => { if (!document.hidden) { unread.current = 0; setTitle(); } };
    document.addEventListener("visibilitychange", onVis);
    setTitle();
    const timers = typingTimers.current;
    return () => { sock.current?.close(); timers.forEach(clearTimeout); document.removeEventListener("visibilitychange", onVis); };
  }, [me.id, merge, sync]);

  const loadOlder = useCallback(async () => {
    if (loadingOlder || !hasMore || !messages.length) return;
    setLoadingOlder(true);
    try {
      const { messages: got } = await api.messages({ before: messages[0].id });
      merge(got); setHasMore(got.length === 50);
    } finally { setLoadingOlder(false); }
  }, [loadingOlder, hasMore, messages, merge]);

  // Queues an optimistic bubble, runs the send, and lets the bubble retry itself on failure.
  const enqueue = useCallback((base: Omit<Pending, "clientId" | "profileId" | "createdAt" | "progress" | "failed" | "retry">,
    run: (clientId: string, onProgress: (f: number) => void) => Promise<Message>) => {
    const clientId = uid();
    const patch = (x: Partial<Pending>) => setPending((p) => p.map((q) => (q.clientId === clientId ? { ...q, ...x } : q)));
    const go = () => {
      patch({ failed: false, error: undefined, progress: 0 });
      run(clientId, (f) => patch({ progress: f })).then((m) => merge([m]))
        .catch((e) => patch({ failed: true, error: e instanceof ApiError && e.status && e.status !== 0 ? e.message : "couldn't send — tap to retry" }));
    };
    setPending((p) => [...p, { ...base, clientId, profileId: me.id, createdAt: Date.now(), progress: 0, failed: false, retry: go }]);
    go();
  }, [me.id, merge]);

  const sendText = useCallback((text: string, replyTo: number | null) => {
    enqueue({ kind: "text", text, replyTo }, (clientId) => api.sendText({ clientId, profileId: me.id, text, replyTo }));
  }, [enqueue, me.id]);

  const sendImage = useCallback(async (file: File, replyTo: number | null) => {
    const { blob, width, height } = await compressImage(file);
    enqueue({ kind: "image", previewUrl: URL.createObjectURL(blob), width, height, replyTo },
      (clientId, onProgress) => api.upload(blob, { kind: "image", clientId, profileId: me.id, replyTo, width, height }, onProgress));
  }, [enqueue, me.id]);

  const sendVoice = useCallback((blob: Blob, duration: number, peaks: number[], replyTo: number | null) => {
    enqueue({ kind: "voice", previewUrl: URL.createObjectURL(blob), duration, peaks, replyTo },
      (clientId, onProgress) => api.upload(blob, { kind: "voice", clientId, profileId: me.id, replyTo, duration: Math.round(duration * 10) / 10, peaks }, onProgress));
  }, [enqueue, me.id]);

  const dismiss = useCallback((clientId: string) => setPending((p) => p.filter((x) => x.clientId !== clientId)), []);
  const react = useCallback((id: number, emoji: string) => { api.react(id, me.id, emoji).then((m) => merge([m])).catch(() => {}); }, [me.id, merge]);
  const remove = useCallback((id: number) => { api.remove(id, me.id).then((m) => merge([m])).catch(() => {}); }, [me.id, merge]);

  const setTypingOn = useCallback((on: boolean) => {
    const now = Date.now();
    if (on && now - typingOn.current < 3000) return;
    typingOn.current = on ? now : 0;
    sock.current?.send({ t: "typing", on });
  }, []);

  const markRead = useCallback((upTo: number) => {
    if (upTo <= sentRead.current || document.hidden) return;
    sentRead.current = upTo;
    sock.current?.send({ t: "read", upTo });
  }, []);

  return { messages, pending, reads, typing, online, status, hasMore, loadingOlder, loadOlder,
    sendText, sendImage, sendVoice, dismiss, react, remove, setTypingOn, markRead };
}
