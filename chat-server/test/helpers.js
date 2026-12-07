import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
export const tmpDir = () => mkdtempSync(join(tmpdir(), "chat-test-"));
export const SECRET = "x".repeat(40);

import { createServer } from "node:http";
import { openDb } from "../src/db.js";
import { createApp } from "../src/http.js";
import { loadConfig } from "../src/config.js";
import { messageRoutes } from "../src/messages.js";

export const ORIGIN = "https://hazcreates.dev";

// Boots the app on a random port. Returns base url, store, a spy hub, and helpers that carry the session.
export async function boot({ withHub } = {}) {
  const dataDir = tmpDir();
  const cfg = loadConfig({ CHAT_PASSWORD: "letmein", SESSION_SECRET: SECRET, ALLOWED_ORIGIN: ORIGIN, DATA_DIR: dataDir });
  const store = openDb(dataDir);
  const sent = [];
  const hub = withHub ? withHub(cfg, store) : { broadcast: (o) => sent.push(o) };
  const server = createServer(createApp(cfg, store, hub, [messageRoutes]));
  if (hub.handleUpgrade) server.on("upgrade", hub.handleUpgrade);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = "";
  const req = (path, opts = {}) => fetch(base + path, { ...opts, headers: { origin: ORIGIN, ...(cookie && { cookie }), ...opts.headers } });
  const login = async () => {
    const r = await req("/auth", { method: "POST", body: JSON.stringify({ password: "letmein" }), headers: { "content-type": "application/json" } });
    cookie = r.headers.get("set-cookie").split(";")[0];
    return cookie;
  };
  const json = (path, body, method = "POST") => req(path, { method, body: JSON.stringify(body), headers: { "content-type": "application/json" } });
  return { base, cfg, store, hub, sent, server, req, login, json, dataDir, close: () => { server.closeAllConnections?.(); server.close(); hub.close?.(); } };
}
