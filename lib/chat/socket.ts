import { API } from "./api";
import type { ServerEvent } from "./types";

export type SocketStatus = "live" | "reconnecting";

// One WebSocket that keeps itself alive. Backs off 1 → 2 → 4 … 15 s between tries. A heartbeat (every 25 s,
// and right away when the tab comes back into view or the network returns) catches "zombie" sockets that
// still say OPEN after a laptop sleeps: no pong within 5 s → drop it and reconnect. onOpen fires on every
// successful open so the caller can sync what it missed.
export function connectSocket(profileId: string, h: {
  onEvent: (e: ServerEvent) => void; onStatus: (s: SocketStatus) => void; onOpen: () => void;
}) {
  const url = `${API.replace(/^http/, "ws")}/ws?profile=${encodeURIComponent(profileId)}`;
  let ws: WebSocket | null = null, delay = 1000, closed = false;
  let retry: ReturnType<typeof setTimeout> | undefined, pongWait: ReturnType<typeof setTimeout> | undefined;

  const drop = (sock: WebSocket) => {
    sock.onopen = sock.onmessage = sock.onclose = null;
    try { sock.close(); } catch {}
    if (ws === sock) ws = null;
  };
  const scheduleRetry = () => {
    if (closed) return;
    h.onStatus("reconnecting");
    clearTimeout(retry);
    retry = setTimeout(open, delay);
    delay = Math.min(delay * 2, 15000);
  };
  function open() {
    clearTimeout(retry);
    if (closed || (ws && ws.readyState <= 1)) return;
    const sock = new WebSocket(url);
    ws = sock;
    sock.onopen = () => { delay = 1000; h.onStatus("live"); h.onOpen(); };
    sock.onmessage = (e) => {
      clearTimeout(pongWait);
      let ev: ServerEvent | { t: "pong" };
      try { ev = JSON.parse(e.data); } catch { return; }
      if (ev.t !== "pong") h.onEvent(ev);
    };
    sock.onclose = () => { if (ws === sock) ws = null; clearTimeout(pongWait); scheduleRetry(); };
  }
  function heartbeat() {
    if (closed) return;
    const sock = ws;
    if (!sock || sock.readyState !== 1) { delay = 1000; open(); return; }
    clearTimeout(pongWait);
    sock.send(JSON.stringify({ t: "ping" }));
    pongWait = setTimeout(() => { if (ws === sock) { drop(sock); delay = 1000; scheduleRetry(); } }, 5000);
  }

  const onWake = () => { if (document.visibilityState === "visible") { heartbeat(); h.onOpen(); } };
  const beat = setInterval(() => { if (document.visibilityState === "visible") heartbeat(); }, 25000);
  document.addEventListener("visibilitychange", onWake);
  window.addEventListener("online", onWake);
  open();

  return {
    send(obj: object) { if (ws?.readyState === 1) ws.send(JSON.stringify(obj)); },
    close() {
      closed = true; clearTimeout(retry); clearTimeout(pongWait); clearInterval(beat);
      document.removeEventListener("visibilitychange", onWake); window.removeEventListener("online", onWake);
      if (ws) drop(ws);
    },
  };
}
