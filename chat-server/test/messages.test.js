import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { boot } from "./helpers.js";

const ready = async () => {
  const s = await boot();
  await s.login();
  const a = await (await s.json("/profiles", { name: "A", color: "#7cf2b0", emoji: "🦊" })).json();
  const b = await (await s.json("/profiles", { name: "B", color: "#ff9ec7", emoji: "🐱" })).json();
  return { s, a, b };
};
const upload = (s, qs, body, type) => s.req(`/media?${new URLSearchParams(qs)}`, { method: "POST", body, headers: { "content-type": type } });
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");

test("send text, list it, broadcast msg", async (t) => {
  const { s, a } = await ready(); t.after(s.close);
  const r = await s.json("/messages", { clientId: "c1", profileId: a.id, kind: "text", text: "hello" });
  assert.equal(r.status, 200);
  const m = await r.json();
  assert.equal(m.text, "hello");
  const list = await (await s.req("/messages")).json();
  assert.deepEqual(list.messages.map((x) => x.text), ["hello"]);
  assert.deepEqual(list.reads, {});
  assert.deepEqual(s.sent.at(-1), { t: "msg", m });
});

test("text validation: empty, too long, unknown profile, bad replyTo", async (t) => {
  const { s, a } = await ready(); t.after(s.close);
  assert.equal((await s.json("/messages", { clientId: "c1", profileId: a.id, kind: "text", text: "   " })).status, 400);
  assert.equal((await s.json("/messages", { clientId: "c2", profileId: a.id, kind: "text", text: "x".repeat(4001) })).status, 400);
  assert.equal((await s.json("/messages", { clientId: "c3", profileId: "ghost", kind: "text", text: "hi" })).status, 400);
  assert.equal((await s.json("/messages", { clientId: "c4", profileId: a.id, kind: "text", text: "hi", replyTo: 999 })).status, 400);
  assert.equal((await s.json("/messages", { profileId: a.id, kind: "text", text: "hi" })).status, 400);
});

test("after= returns only newer messages", async (t) => {
  const { s, a } = await ready(); t.after(s.close);
  const m1 = await (await s.json("/messages", { clientId: "c1", profileId: a.id, kind: "text", text: "one" })).json();
  await s.json("/messages", { clientId: "c2", profileId: a.id, kind: "text", text: "two" });
  const list = await (await s.req(`/messages?after=${m1.id}`)).json();
  assert.deepEqual(list.messages.map((x) => x.text), ["two"]);
});

test("image upload, then fetch it with Range; locked without cookie", async (t) => {
  const { s, a } = await ready(); t.after(s.close);
  const r = await upload(s, { kind: "image", profileId: a.id, clientId: "i1", width: 1, height: 1 }, PNG, "image/png");
  assert.equal(r.status, 200);
  const m = await r.json();
  assert.equal(m.kind, "image");
  assert.equal(m.width, 1);
  assert.match(m.mediaId, /^[0-9a-f-]{36}$/);
  const full = await s.req(`/media/${m.mediaId}`);
  assert.equal(full.status, 200);
  assert.equal(full.headers.get("content-type"), "image/png");
  assert.deepEqual(Buffer.from(await full.arrayBuffer()), PNG);
  const part = await s.req(`/media/${m.mediaId}`, { headers: { range: "bytes=0-9" } });
  assert.equal(part.status, 206);
  assert.equal((await part.arrayBuffer()).byteLength, 10);
  assert.equal(part.headers.get("content-range"), `bytes 0-9/${PNG.length}`);
  const anon = await fetch(`${s.base}/media/${m.mediaId}`);
  assert.equal(anon.status, 401);
});

test("voice upload keeps duration and peaks from X-Peaks", async (t) => {
  const { s, a } = await ready(); t.after(s.close);
  const peaks = Array.from({ length: 48 }, (_, i) => (i % 2 ? 2 : -1));
  const r = await s.req(`/media?${new URLSearchParams({ kind: "voice", profileId: a.id, clientId: "v1", duration: "2.4" })}`, {
    method: "POST", body: Buffer.alloc(100), headers: { "content-type": "audio/webm;codecs=opus", "x-peaks": JSON.stringify(peaks) } });
  assert.equal(r.status, 200);
  const m = await r.json();
  assert.equal(m.duration, 2.4);
  assert.equal(m.peaks.length, 48);
  assert.ok(m.peaks.every((p) => p >= 0 && p <= 1));
});

test("voice over 300 s is rejected", async (t) => {
  const { s, a } = await ready(); t.after(s.close);
  const r = await upload(s, { kind: "voice", profileId: a.id, clientId: "v1", duration: "301" }, Buffer.alloc(10), "audio/mp4");
  assert.equal(r.status, 400);
});

test("oversized image 413 leaves no file behind; wrong type 415", async (t) => {
  const { s, a } = await ready(); t.after(s.close);
  const big = await upload(s, { kind: "image", profileId: a.id, clientId: "big", width: 1, height: 1 }, Buffer.alloc(16 * 1024 * 1024), "image/webp");
  assert.equal(big.status, 413);
  assert.deepEqual(readdirSync(join(s.dataDir, "media")), []);
  const html = await upload(s, { kind: "image", profileId: a.id, clientId: "h", width: 1, height: 1 }, Buffer.from("<b>"), "text/html");
  assert.equal(html.status, 415);
  const voiceAsImage = await upload(s, { kind: "image", profileId: a.id, clientId: "h2", width: 1, height: 1 }, Buffer.alloc(5), "audio/mp4");
  assert.equal(voiceAsImage.status, 415);
});

test("media path traversal and unknown ids are 404", async (t) => {
  const { s } = await ready(); t.after(s.close);
  assert.equal((await s.req("/media/..%2F..%2Fetc%2Fpasswd")).status, 404);
  assert.equal((await s.req("/media/00000000-0000-0000-0000-000000000000")).status, 404);
});

test("delete: someone else's 403; own message deleted, file removed, update broadcast", async (t) => {
  const { s, a, b } = await ready(); t.after(s.close);
  const m = await (await upload(s, { kind: "image", profileId: a.id, clientId: "i1", width: 1, height: 1 }, PNG, "image/png")).json();
  assert.equal((await s.req(`/messages/${m.id}?profileId=${b.id}`, { method: "DELETE" })).status, 403);
  const r = await s.req(`/messages/${m.id}?profileId=${a.id}`, { method: "DELETE" });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.deleted, true);
  assert.equal(d.mediaId, null);
  assert.deepEqual(readdirSync(join(s.dataDir, "media")), []);
  assert.equal(s.sent.at(-1).t, "update");
});

test("react toggles and broadcasts", async (t) => {
  const { s, a, b } = await ready(); t.after(s.close);
  const m = await (await s.json("/messages", { clientId: "c1", profileId: a.id, kind: "text", text: "hi" })).json();
  const r = await (await s.json(`/messages/${m.id}/react`, { profileId: b.id, emoji: "🔥" })).json();
  assert.deepEqual(r.reactions, { "🔥": [b.id] });
  assert.equal(s.sent.at(-1).t, "update");
  assert.equal((await s.json(`/messages/${m.id}/react`, { profileId: b.id, emoji: "x".repeat(20) })).status, 400);
});
