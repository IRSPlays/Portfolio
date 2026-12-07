import { API } from "./api";
import type { ServerEvent } from "./types";

export type SocketStatus = "live" | "reconnecting";

// One WebSocket that keeps itself alive: backs off 1 → 2 → 4 … 15 s, reconnects at once when the tab
// comes back into view, and tells the caller after each reconnect so it can fetch what it missed.
export function connectSocket(profileId: string, h: {
  onEvent: (e: ServerEvent) => void; onStatus: (s: SocketStatus) => void; onReconnect: () => void;
}) {
  const url = `${API.replace(/^http/, "ws")}/ws?profile=${encodeURIComponent(profileId)}`;
  let ws: WebSocket | null = null, delay = 1000, timer: ReturnType<typeof setTimeout> | undefined, closed = false, opened = false;

  const open = () => {
    clearTimeout(timer);
    if (closed || (ws && ws.readyState <= 1)) return;
    ws = new WebSocket(url);
    ws.onopen = () => { delay = 1000; h.onStatus("live"); if (opened) h.onReconnect(); opened = true; };
    ws.onmessage = (e) => { try { h.onEvent(JSON.parse(e.data)); } catch {} };
    ws.onclose = () => {
      if (closed) return;
      h.onStatus("reconnecting");
      timer = setTimeout(open, delay);
      delay = Math.min(delay * 2, 15000);
    };
  };
  const onVisible = () => { if (document.visibilityState === "visible") { delay = 1000; open(); } };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onVisible);
  open();

  return {
    send(obj: object) { if (ws?.readyState === 1) ws.send(JSON.stringify(obj)); },
    close() {
      closed = true; clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("online", onVisible);
      ws?.close();
    },
  };
}
