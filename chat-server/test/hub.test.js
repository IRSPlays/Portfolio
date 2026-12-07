import { test } from "node:test";
import assert from "node:assert/strict";
import WebSocket from "ws";
import { boot, ORIGIN } from "./helpers.js";
import { createHub } from "../src/hub.js";

const start = async () => {
  const s = await boot({ withHub: (cfg, store) => createHub(cfg, store, { typingMs: 150, pingMs: 60000 }) });
  const cookie = await s.login();
  const mk = async (name) => (await s.json("/profiles", { name, color: "#7cf2b0", emoji: "🦊" })).json();
  const a = await mk("A"), b = await mk("B");
  const wsUrl = s.base.replace("http", "ws");
  const open = (profile, headers = { origin: ORIGIN, cookie }) => new Promise((resolve, reject) => {
    const ws = new WebSocket(`${wsUrl}/ws?profile=${profile}`, { headers });
    ws.got = [];
    ws.on("message", (d) => ws.got.push(JSON.parse(d)));
    ws.on("open", () => resolve(ws));
    ws.on("unexpected-response", (_, res) => reject(new Error(`status ${res.statusCode}`)));
    ws.on("error", reject);
  });
  const waitFor = async (ws, pred, ms = 1000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const hit = ws.got.find(pred); if (hit) return hit; await new Promise((r) => setTimeout(r, 10)); }
    return null;
  };
  return { s, a, b, open, waitFor, cookie };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("rejects bad origin, missing cookie and unknown profile", async (t) => {
  const { s, a, open, cookie } = await start(); t.after(s.close);
  await assert.rejects(open(a.id, { origin: "https://evil.example", cookie }), /status 403/);
  await assert.rejects(open(a.id, { origin: ORIGIN }), /status 401/);
  await assert.rejects(open("ghost"), /status 400/);
});

test("presence lists every connected profile once", async (t) => {
  const { s, a, b, open, waitFor } = await start(); t.after(s.close);
  const wa = await open(a.id); const wa2 = await open(a.id); const wb = await open(b.id);
  t.after(() => [wa, wa2, wb].forEach((w) => w.close()));
  const p = await waitFor(wa, (m) => m.t === "presence" && m.online.length === 2);
  assert.deepEqual(p.online.sort(), [a.id, b.id].sort());
  wb.close();
  assert.ok(await waitFor(wa, (m) => m.t === "presence" && m.online.length === 1 && m.online[0] === a.id));
});

test("typing goes to others, not to your own other tab, and switches off by itself", async (t) => {
  const { s, a, b, open, waitFor } = await start(); t.after(s.close);
  const wa = await open(a.id); const wa2 = await open(a.id); const wb = await open(b.id);
  t.after(() => [wa, wa2, wb].forEach((w) => w.close()));
  wa.send(JSON.stringify({ t: "typing", on: true }));
  assert.ok(await waitFor(wb, (m) => m.t === "typing" && m.profileId === a.id && m.on === true));
  assert.ok(await waitFor(wb, (m) => m.t === "typing" && m.profileId === a.id && m.on === false));
  await sleep(50);
  assert.equal(wa2.got.filter((m) => m.t === "typing").length, 0);
});

test("read is stored and sent to others", async (t) => {
  const { s, a, b, open, waitFor } = await start(); t.after(s.close);
  const wa = await open(a.id); const wb = await open(b.id);
  t.after(() => [wa, wb].forEach((w) => w.close()));
  wb.send(JSON.stringify({ t: "read", upTo: 7 }));
  assert.ok(await waitFor(wa, (m) => m.t === "read" && m.profileId === b.id && m.upTo === 7));
  assert.deepEqual(s.store.getReads(), { [b.id]: 7 });
});

test("broadcast reaches every socket; junk frames are ignored", async (t) => {
  const { s, a, b, open, waitFor } = await start(); t.after(s.close);
  const wa = await open(a.id); const wb = await open(b.id);
  t.after(() => [wa, wb].forEach((w) => w.close()));
  wa.send("not json"); wa.send(JSON.stringify({ t: "read", upTo: "x" }));
  await s.json("/messages", { clientId: "c1", profileId: a.id, kind: "text", text: "yo" });
  assert.ok(await waitFor(wa, (m) => m.t === "msg" && m.m.text === "yo"));
  assert.ok(await waitFor(wb, (m) => m.t === "msg" && m.m.text === "yo"));
});

test("app-level ping gets a pong (client heartbeat)", async (t) => {
  const { s, a, open, waitFor } = await start(); t.after(s.close);
  const wa = await open(a.id); t.after(() => wa.close());
  wa.send(JSON.stringify({ t: "ping" }));
  assert.ok(await waitFor(wa, (m) => m.t === "pong"));
});
