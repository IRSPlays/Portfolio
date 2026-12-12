import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { pgliteSql } from "./db.ts";
import { createStore } from "./store.ts";
import { createBlobs } from "./blobs.ts";
import { createApi } from "./api.ts";
import { BREAK_DELAY_MS } from "./timelock.ts";

let api: ReturnType<typeof createApi>;
let clock = 1_900_000_000_000;
const PW = "correct horse";
let ipN = 0;
const freshIp = () => `10.0.0.${++ipN}`;

before(async () => {
  const store = createStore(await pgliteSql()); await store.ensureSchema();
  const blobs = createBlobs({ LETTER_DATA_DIR: mkdtempSync(path.join(tmpdir(), "letter-api-")) });
  api = createApi({ store, blobs, key: randomBytes(32), password: PW, secret: "sess", secure: true, now: () => clock });
});

const U = "http://x/letter/api";
function req(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
  const init: RequestInit = { method, headers: { ...headers } };
  if (body instanceof Uint8Array) init.body = body as Uint8Array<ArrayBuffer>;
  else if (body !== undefined) { init.body = JSON.stringify(body); (init.headers as Record<string, string>)["content-type"] = "application/json"; }
  return new Request(url, init);
}
async function login(ip = freshIp()) {
  const r = await api.login(req("POST", `${U}/auth`, { password: PW }, { "x-forwarded-for": ip }));
  assert.equal(r.status, 204);
  return (r.headers.get("set-cookie") || "").split(";")[0];
}
const authed = (cookie: string) => ({ cookie });
async function newDraft(cookie: string, title = "To me", text = "hello future") {
  const r = await api.create(req("POST", `${U}/letters`, undefined, authed(cookie)));
  assert.equal(r.status, 201);
  const { letter } = await r.json();
  const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] };
  const s = await api.save(req("PUT", `${U}/letters/${letter.id}`, { title, doc }, authed(cookie)), { id: letter.id });
  assert.equal(s.status, 200);
  return letter.id as string;
}
const seal = (cookie: string, id: string, body: unknown) => api.seal(req("POST", `${U}/letters/${id}/seal`, body, authed(cookie)), { id });
const get = async (cookie: string, id: string) => (await api.get(req("GET", `${U}/letters/${id}`, undefined, authed(cookie)), { id })).json();

test("401 without cookie on every handler", async () => {
  const id = "00000000-0000-4000-8000-000000000000";
  const calls: Promise<Response>[] = [
    api.list(req("GET", `${U}/letters`)), api.create(req("POST", `${U}/letters`)),
    api.get(req("GET", `${U}/letters/${id}`), { id }), api.save(req("PUT", `${U}/letters/${id}`, {}), { id }),
    api.remove(req("DELETE", `${U}/letters/${id}`), { id }), api.seal(req("POST", `${U}/x`, {}), { id }),
    api.breakSeal(req("POST", `${U}/x`, {}), { id }), api.cancelBreak(req("DELETE", `${U}/x`), { id }),
    api.open(req("POST", `${U}/x`), { id }), api.addPs(req("POST", `${U}/x`, {}), { id }),
    api.uploadPhoto(req("POST", `${U}/photos?letter=${id}`, new Uint8Array(3))), api.getPhoto(req("GET", `${U}/photos/${id}`), { id }),
    api.backup(req("GET", `${U}/backup`)),
  ];
  for (const r of await Promise.all(calls)) { assert.equal(r.status, 401); assert.equal(r.headers.get("cache-control"), "private, no-store"); }
  const forged = await api.list(req("GET", `${U}/letters`, undefined, { cookie: "letter_sid=abc.def" }));
  assert.equal(forged.status, 401);
});

test("login wrong ×5 then 429, right password after window works", async () => {
  const ip = freshIp();
  for (let i = 0; i < 5; i++) {
    const r = await api.login(req("POST", `${U}/auth`, { password: "nope" }, { "x-forwarded-for": `${ip}, 1.2.3.4` }));
    assert.equal(r.status, 401);
  }
  const blocked = await api.login(req("POST", `${U}/auth`, { password: PW }, { "x-forwarded-for": ip }));
  assert.equal(blocked.status, 429);
  clock += 15 * 60 * 1000 + 1;
  const ok = await api.login(req("POST", `${U}/auth`, { password: PW }, { "x-forwarded-for": ip }));
  assert.equal(ok.status, 204);
  assert.match(ok.headers.get("set-cookie")!, /letter_sid=.+HttpOnly.+Path=\/letter/);
  const out = await api.logout(req("DELETE", `${U}/auth`));
  assert.match(out.headers.get("set-cookie")!, /Max-Age=0/);
});

test("create/save/get round-trips doc and title", async () => {
  const c = await login();
  const id = await newDraft(c, "To me, at thirty", "dear me");
  const j = await get(c, id);
  assert.equal(j.letter.title, "To me, at thirty"); assert.equal(j.letter.state, "draft"); assert.equal(j.letter.words, 2);
  assert.equal(j.doc.content[0].content[0].text, "dear me");
  assert.equal("bodyEnc" in j.letter, false);
  const l = await (await api.list(req("GET", `${U}/letters`, undefined, authed(c)))).json();
  assert.ok(l.letters.some((x: { id: string }) => x.id === id)); assert.equal(l.now, clock);
});

test("body hidden until reveal_at, shown at reveal_at", async () => {
  const c = await login();
  const id = await newDraft(c, "t", "secret words");
  const t = clock;
  const s = await seal(c, id, { revealAt: t + 1000, revealTz: "Asia/Singapore", signature: "Haziq" });
  assert.equal(s.status, 200);
  clock = t + 999;
  let j = await get(c, id);
  assert.equal(j.letter.state, "sealed"); assert.equal(j.doc, undefined);
  assert.equal((await api.open(req("POST", `${U}/x`, undefined, authed(c)), { id })).status, 403);
  clock = t + 1000;
  j = await get(c, id);
  assert.equal(j.letter.state, "ready"); assert.equal(j.doc.content[0].content[0].text, "secret words");
  const o = await (await api.open(req("POST", `${U}/x`, undefined, authed(c)), { id })).json();
  assert.equal(o.letter.state, "opened"); assert.deepEqual(o.postscripts, []);
});

test("seal with past date 400, seal twice and save after seal 409", async () => {
  const c = await login();
  const id = await newDraft(c);
  assert.equal((await seal(c, id, { revealAt: clock, revealTz: "UTC", signature: "H" })).status, 400);
  assert.equal((await seal(c, id, { revealAt: clock + 5000, revealTz: "UTC", openWhen: "x", signature: "H" })).status, 400);
  assert.equal((await seal(c, id, { revealAt: clock + 5000, revealTz: "UTC", signature: "  " })).status, 400);
  assert.equal((await seal(c, id, { signature: "H" })).status, 400);
  assert.equal((await seal(c, id, { revealAt: clock + 5000, revealTz: "UTC", signature: "H" })).status, 200);
  assert.equal((await seal(c, id, { revealAt: clock + 9000, revealTz: "UTC", signature: "H" })).status, 409);
  const s = await api.save(req("PUT", `${U}/letters/${id}`, { title: "x", doc: { type: "doc", content: [] } }, authed(c)), { id });
  assert.equal(s.status, 409);
  assert.equal((await api.remove(req("DELETE", `${U}/x`, undefined, authed(c)), { id })).status, 409);
});

test("open-when: break with wrong text 400; right text → waiting; at +24h ready; cancel during wait → sealed", async () => {
  const c = await login();
  const id = await newDraft(c);
  assert.equal((await seal(c, id, { openWhen: "I get married", signature: "H" })).status, 200);
  const brk = (confirm: string) => api.breakSeal(req("POST", `${U}/x`, { confirm }, authed(c)), { id });
  assert.equal((await brk("i get maried")).status, 400);
  const w = await (await brk("  I GET married ")).json();
  assert.equal(w.letter.state, "waiting"); assert.equal(w.letter.revealAt, clock + BREAK_DELAY_MS);
  assert.equal((await brk("I get married")).status, 409);
  const cancel = await (await api.cancelBreak(req("DELETE", `${U}/x`, undefined, authed(c)), { id })).json();
  assert.equal(cancel.letter.state, "sealed");
  await brk("I get married");
  const t = clock;
  clock = t + BREAK_DELAY_MS - 1; assert.equal((await get(c, id)).letter.state, "waiting");
  clock = t + BREAK_DELAY_MS; assert.equal((await get(c, id)).letter.state, "ready");
  assert.equal((await api.cancelBreak(req("DELETE", `${U}/x`, undefined, authed(c)), { id })).status, 409);
  const dated = await newDraft(c);
  await seal(c, dated, { revealAt: clock + 10, revealTz: "UTC", signature: "H" });
  assert.equal((await api.breakSeal(req("POST", `${U}/x`, { confirm: "x" }, authed(c)), { id: dated })).status, 400);
});

async function upload(c: string, letterId: string, bytes = new Uint8Array([1, 2, 3, 4]), type = "image/webp") {
  return api.uploadPhoto(req("POST", `${U}/photos?letter=${letterId}`, bytes, { ...authed(c), "content-type": type, "x-width": "40", "x-height": "30" }));
}

test("photo of sealed letter is 403 until reveal", async () => {
  const c = await login();
  const id = await newDraft(c);
  const up = await upload(c, id);
  assert.equal(up.status, 201);
  const { photo } = await up.json();
  assert.deepEqual([photo.width, photo.height], [40, 30]);
  const doc = { type: "doc", content: [{ type: "photo", attrs: { photoId: photo.id, caption: "c", size: "wide", tilt: 1 } }] };
  await api.save(req("PUT", `${U}/x`, { title: "p", doc }, authed(c)), { id });
  const g = await api.getPhoto(req("GET", `${U}/photos/${photo.id}`, undefined, authed(c)), { id: photo.id });
  assert.equal(g.status, 200); assert.equal(g.headers.get("content-type"), "image/webp");
  assert.deepEqual(new Uint8Array(await g.arrayBuffer()), new Uint8Array([1, 2, 3, 4]));
  const t = clock;
  await seal(c, id, { revealAt: t + 100, revealTz: "UTC", signature: "H" });
  assert.equal((await api.getPhoto(req("GET", `${U}/x`, undefined, authed(c)), { id: photo.id })).status, 403);
  assert.equal((await upload(c, id)).status, 409);
  clock = t + 100;
  assert.equal((await api.getPhoto(req("GET", `${U}/x`, undefined, authed(c)), { id: photo.id })).status, 200);
  assert.equal((await api.getPhoto(req("GET", `${U}/x`, undefined, authed(c)), { id: "00000000-0000-4000-8000-000000000000" })).status, 404);
});

test("upload rejects bad type and >4MB", async () => {
  const c = await login();
  const id = await newDraft(c);
  assert.equal((await upload(c, id, new Uint8Array(3), "text/html")).status, 415);
  assert.equal((await upload(c, id, new Uint8Array(4 * 1024 * 1024 + 1))).status, 413);
});

const photoDoc = (...ids: string[]) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "pic" }] }, ...ids.map((photoId) => ({ type: "photo", attrs: { photoId } }))] });
const photoStatus = async (c: string, id: string) => (await api.getPhoto(req("GET", `${U}/x`, undefined, authed(c)), { id })).status;

test("a photo removed then restored by undo still loads", async () => {
  const c = await login();
  const id = await newDraft(c);
  const { photo } = await (await upload(c, id)).json();
  await api.save(req("PUT", `${U}/x`, { title: "p", doc: photoDoc(photo.id) }, authed(c)), { id });
  await api.save(req("PUT", `${U}/x`, { title: "p", doc: photoDoc() }, authed(c)), { id });
  await api.save(req("PUT", `${U}/x`, { title: "p", doc: photoDoc(photo.id) }, authed(c)), { id });
  assert.equal(await photoStatus(c, photo.id), 200);
});

test("sealing drops photos the sealed doc doesn't use", async () => {
  const c = await login();
  const id = await newDraft(c);
  const used = (await (await upload(c, id)).json()).photo, unused = (await (await upload(c, id)).json()).photo;
  await api.save(req("PUT", `${U}/x`, { title: "p", doc: photoDoc(used.id) }, authed(c)), { id });
  assert.equal((await seal(c, id, { openWhen: "now", signature: "me" })).status, 200);
  clock += 1; // waiting for the break isn't needed to see the row is gone
  assert.equal(await photoStatus(c, unused.id), 404);
  assert.equal(await photoStatus(c, used.id), 403);
});

test("a letter can't reference another letter's photo", async () => {
  const c = await login();
  const a = await newDraft(c), b = await newDraft(c);
  const { photo } = await (await upload(c, a)).json();
  await api.save(req("PUT", `${U}/x`, { title: "b", doc: photoDoc(photo.id) }, authed(c)), { id: b });
  const doc = (await get(c, b)).doc;
  assert.ok(!JSON.stringify(doc).includes(photo.id), "foreign photo kept in doc");
  assert.equal((await api.remove(req("DELETE", `${U}/x`, undefined, authed(c)), { id: b })).status, 204);
  assert.equal(await photoStatus(c, photo.id), 200);
});

test("backup streams instead of buffering every photo", async () => {
  const c = await login();
  const id = await newDraft(c);
  await upload(c, id); await upload(c, id);
  const r = await api.backup(req("GET", `${U}/backup`, undefined, authed(c)));
  assert.equal(r.headers.get("content-length"), null);
  const reader = r.body!.getReader(); let chunks = 0, text = "";
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks++; text += new TextDecoder().decode(value); }
  assert.ok(chunks > 2, `only ${chunks} chunk(s)`);
  const j = JSON.parse(text);
  assert.ok(j.photos.length >= 2 && j.photos.every((p: { data: string }) => typeof p.data === "string" && p.data.length > 0));
});

test("parallel wrong passwords can't beat the limit", async () => {
  const ip = freshIp();
  const rs = await Promise.all(Array.from({ length: 12 }, () => api.login(req("POST", `${U}/auth`, { password: "nope" }, { "x-forwarded-for": ip }))));
  const tried = rs.filter((r) => r.status === 401).length;
  assert.ok(tried <= 5, `${tried} guesses got through`);
});

test("addresses in one IPv6 /64 share a limit", async () => {
  for (let i = 1; i <= 5; i++) await api.login(req("POST", `${U}/auth`, { password: "nope" }, { "x-forwarded-for": `2001:db8:aa:bb::${i}` }));
  const r = await api.login(req("POST", `${U}/auth`, { password: PW }, { "x-forwarded-for": "2001:db8:aa:bb:ffff::9" }));
  assert.equal(r.status, 429);
});

test("too many failures from everywhere closes the gate for an hour", async () => {
  clock += 2 * 3600e3;
  for (let i = 0; i < 50; i++) await api.login(req("POST", `${U}/auth`, { password: "nope" }, { "x-forwarded-for": `172.16.${Math.floor(i / 200)}.${i}` }));
  assert.equal((await api.login(req("POST", `${U}/auth`, { password: PW }, { "x-forwarded-for": freshIp() }))).status, 429);
  clock += 3600e3 + 1;
  assert.equal((await api.login(req("POST", `${U}/auth`, { password: PW }, { "x-forwarded-for": freshIp() }))).status, 204);
});

test("PUT rejects >2MB", async () => {
  const c = await login();
  const id = await newDraft(c);
  const big = { title: "x", doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "a".repeat(2 * 1024 * 1024) }] }] } };
  assert.equal((await api.save(req("PUT", `${U}/x`, big, authed(c)), { id })).status, 413);
});

test("postscript only after open", async () => {
  const c = await login();
  const id = await newDraft(c);
  const ps = () => api.addPs(req("POST", `${U}/x`, { text: "I did fail one paper." }, authed(c)), { id });
  assert.equal((await ps()).status, 403);
  await seal(c, id, { revealAt: clock + 10, revealTz: "UTC", signature: "H" });
  clock += 10;
  assert.equal((await ps()).status, 403);
  await api.open(req("POST", `${U}/x`, undefined, authed(c)), { id });
  const r = await ps();
  assert.equal(r.status, 201);
  assert.equal((await r.json()).postscript.text, "I did fail one paper.");
  const j = await get(c, id);
  assert.equal(j.postscripts[0].text, "I did fail one paper.");
});

test("delete draft removes it", async () => {
  const c = await login();
  const id = await newDraft(c);
  assert.equal((await api.remove(req("DELETE", `${U}/x`, undefined, authed(c)), { id })).status, 204);
  assert.equal((await api.get(req("GET", `${U}/x`, undefined, authed(c)), { id })).status, 404);
});

test("backup contains no plaintext of the body", async () => {
  const c = await login();
  const id = await newDraft(c, "backup test", "zebra-unique words");
  await upload(c, id);
  await seal(c, id, { revealAt: clock + 1e9, revealTz: "UTC", signature: "H" });
  const r = await api.backup(req("GET", `${U}/backup`, undefined, authed(c)));
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-disposition")!, /attachment; filename="letters-backup-\d{4}-\d{2}-\d{2}\.json"/);
  const text = await r.text();
  assert.equal(text.includes("zebra-unique"), false);
  const j = JSON.parse(text);
  assert.equal(j.version, 1); assert.ok(j.letters.some((l: { title: string }) => l.title === "backup test"));
  assert.ok(j.photos.length >= 1 && typeof j.photos[0].data === "string");
});
