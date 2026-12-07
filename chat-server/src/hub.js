import { WebSocketServer } from "ws";
import { hasSession } from "./http.js";

// Live layer: one socket per open tab. Knows who is online, relays typing + read receipts,
// and pushes new/changed messages that the HTTP routes hand to broadcast().
export function createHub(cfg, store, { typingMs = 6000, pingMs = 25000 } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  const typingTimers = new Map();

  const sendAll = (obj, skip) => {
    const data = JSON.stringify(obj);
    for (const ws of wss.clients) if (ws.readyState === 1 && ws.profileId !== skip) ws.send(data);
  };
  const presence = () => sendAll({ t: "presence", online: [...new Set([...wss.clients].map((w) => w.profileId))] });
  const setTyping = (profileId, on) => {
    clearTimeout(typingTimers.get(profileId));
    if (on) typingTimers.set(profileId, setTimeout(() => setTyping(profileId, false), typingMs));
    else typingTimers.delete(profileId);
    sendAll({ t: "typing", profileId, on }, profileId);
  };

  const reject = (socket, code, text) => { socket.write(`HTTP/1.1 ${code} ${text}\r\nConnection: close\r\n\r\n`); socket.destroy(); };

  function handleUpgrade(req, socket, head) {
    const url = new URL(req.url, "http://x");
    if (url.pathname !== "/ws") return reject(socket, 404, "Not Found");
    if (!cfg.origins.includes(req.headers.origin)) return reject(socket, 403, "Forbidden");
    if (!hasSession(req, cfg)) return reject(socket, 401, "Unauthorized");
    const profileId = url.searchParams.get("profile");
    if (!profileId || !store.getProfile(profileId)) return reject(socket, 400, "Bad Request");
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.profileId = profileId; ws.alive = true;
      ws.on("pong", () => { ws.alive = true; });
      ws.on("message", (raw) => {
        let msg; try { msg = JSON.parse(raw); } catch { return; }
        if (msg.t === "ping") ws.send(JSON.stringify({ t: "pong" }));
        else if (msg.t === "typing") setTyping(profileId, msg.on === true);
        else if (msg.t === "read" && Number.isInteger(msg.upTo) && msg.upTo > 0) {
          store.setRead(profileId, msg.upTo);
          sendAll({ t: "read", profileId, upTo: store.getReads()[profileId] }, profileId);
        }
      });
      ws.on("close", () => {
        presence();
        if (![...wss.clients].some((w) => w.profileId === profileId) && typingTimers.has(profileId)) setTyping(profileId, false);
      });
      presence();
    });
  }

  const ping = setInterval(() => {
    for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
  }, pingMs);

  return {
    handleUpgrade,
    broadcast: (obj) => sendAll(obj),
    close() { clearInterval(ping); for (const t of typingTimers.values()) clearTimeout(t); for (const ws of wss.clients) ws.terminate(); wss.close(); },
  };
}
