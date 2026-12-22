import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { pgliteSql } from "../../letter/server/db.ts";
import { createBlobs } from "../../letter/server/blobs.ts";
import { createStore } from "./store.ts";
import { createApi, type Api } from "./api.ts";
import { PART } from "../doc.ts";

const OWNER = "Haziq edits here", U = "http://x/dankydanky/api";
const sql = await pgliteSql();
let api: Api, now = 1_900_000_000_000, n = 0;
beforeEach(async () => {
  const store = createStore(sql); await store.ensureSchema();
  for (const t of ["state", "parts", "media", "replies", "attempts"]) await sql.query(`DELETE FROM danky_${t}`);
  api = createApi({ store, blobs: createBlobs({ LETTER_DATA_DIR: mkdtempSync(path.join(tmpdir(), "danky-")) }, "danky"), key: randomBytes(32), ownerPassword: OWNER, secret: "s", secure: true, now: () => now });
});
const req = (method: string, url: string, body?: unknown, cookie = "", ip = `10.1.0.${++n}`) =>
  new Request(U + url, { method, headers: { cookie, "x-forwarded-for": ip }, body: body instanceof Uint8Array ? (body as Uint8Array<ArrayBuffer>) : body === undefined ? undefined : JSON.stringify(body) });
const tryWord = (password: string, ip?: string) => api.login(req("POST", "/auth", { password }, "", ip));
async function enter(word: string) { const r = await tryWord(word); assert.equal(r.status, 200); return r.headers.get("set-cookie")!.split(";")[0]; }
async function upload(cookie: string, bytes: Uint8Array, type = "image/jpeg") {
  const { id, parts } = await (await api.addMedia(req("POST", "/media", { type, w: 30, h: 20, size: bytes.length }, cookie))).json();
  for (let i = 0; i < parts; i++) assert.equal((await api.putPart(req("PUT", "", bytes.slice(i * PART, (i + 1) * PART), cookie), { id, part: String(i) })).status, 200);
  assert.equal((await api.putPart(req("PUT", "", new Uint8Array([7]), cookie), { id, part: "small" })).status, 200);
  return id as string;
}
const save = (cookie: string, b: object) => api.save(req("PUT", "/edit", b, cookie));

test("before a word is set, only Haziq gets in", async () => {
  assert.equal((await tryWord("danky")).status, 401);
  assert.equal((await tryWord("")).status, 401);
  await enter(OWNER);
});

test("Danky's word ignores capitals and stray spaces, and gives him the guest side only", async () => {
  const o = await enter(OWNER);
  assert.equal((await save(o, { word: "  Blue  Paws ", letter: "hi" })).status, 200);
  const g = await enter("blue paws ");
  assert.equal((await (await api.content(req("GET", "/content", undefined, g))).json()).letter, "hi");
  for (const h of ["edit", "save", "addMedia"] as const) assert.equal((await api[h](req("POST", "", {}, g))).status, 403);
  assert.equal((await api.removeMedia(req("DELETE", "", undefined, g), { id: crypto.randomUUID() })).status, 403);
});

test("nothing is readable without a session, or with a tampered one", async () => {
  const o = await enter(OWNER), id = await upload(o, randomBytes(50));
  await save(o, { word: "blue paws", items: [{ id, back: "" }] });
  for (const c of ["", "danky_sid=junk", (await enter("blue paws")).slice(0, -3) + "abc"]) {
    assert.equal((await api.content(req("GET", "", undefined, c))).status, 401);
    assert.equal((await api.getMedia(req("GET", "", undefined, c), { id })).status, 401);
    assert.equal((await api.reply(req("POST", "", { text: "x" }, c))).status, 401);
  }
});

test("before the day, the right word says when and opens nothing", async () => {
  const o = await enter(OWNER);
  await save(o, { word: "blue paws" });
  const early = await enter("blue paws");
  await save(o, { openAt: now + 1000 });
  const r = await tryWord("blue paws");
  assert.equal(r.status, 423); assert.equal((await r.json()).openAt, now + 1000); assert.equal(r.headers.get("set-cookie"), null);
  assert.equal((await api.content(req("GET", "", undefined, early))).status, 423);
  assert.equal((await (await api.me(req("GET", "", undefined, early))).json()).role, null);
  assert.equal((await api.content(req("GET", "", undefined, o))).status, 200, "Haziq can preview");
  now += 1000;
  assert.equal((await api.content(req("GET", "", undefined, early))).status, 200);
});

test("a clip bigger than one request comes back byte for byte", async () => {
  const o = await enter(OWNER), bytes = new Uint8Array(randomBytes(PART * 2 + 123)), id = await upload(o, bytes, "video/mp4");
  await save(o, { word: "blue paws", items: [{ id, back: "the back" }] });
  const g = await enter("blue paws"), r = await api.getMedia(req("GET", "", undefined, g), { id });
  assert.equal(r.headers.get("content-type"), "video/mp4");
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), Buffer.from(bytes));
  assert.deepEqual([...new Uint8Array(await (await api.getMedia(req("GET", "?small", undefined, g), { id })).arrayBuffer())], [7]);
  const { items } = await (await api.content(req("GET", "", undefined, g))).json();
  assert.equal(items.length, 1); assert.equal(items[0].back, "the back"); assert.equal(items[0].kind, "video");
});

test("half-finished and unplaced uploads never reach Danky", async () => {
  const o = await enter(OWNER);
  const { id: half } = await (await api.addMedia(req("POST", "", { type: "image/jpeg", w: 1, h: 1, size: 9 }, o))).json();
  const loose = await upload(o, randomBytes(5));
  const s = await (await save(o, { word: "blue paws", items: [{ id: half, back: "" }, { id: "nope", back: "" }] })).json();
  assert.equal(s.items.length, 0);
  const g = await enter("blue paws");
  assert.equal((await api.getMedia(req("GET", "", undefined, g), { id: loose })).status, 404);
});

test("saving one thing leaves the rest alone, and removing a file takes it off the walk", async () => {
  const o = await enter(OWNER), a = await upload(o, randomBytes(5)), b = await upload(o, randomBytes(5));
  await save(o, { letter: "dear", items: [{ id: b, back: "B" }, { id: a, back: "A" }] });
  const s = await (await save(o, { openAt: null })).json();
  assert.equal(s.letter, "dear"); assert.deepEqual(s.items.map((i: { id: string }) => i.id), [b, a]);
  await api.removeMedia(req("DELETE", "", undefined, o), { id: b });
  assert.deepEqual((await (await api.edit(req("GET", "", undefined, o))).json()).items.map((i: { id: string }) => i.id), [a]);
});

test("uploads refuse other file types, huge files and pieces of the wrong size", async () => {
  const o = await enter(OWNER), add = (b: object) => api.addMedia(req("POST", "", b, o));
  assert.equal((await add({ type: "text/html", size: 5 })).status, 415);
  assert.equal((await add({ type: "video/mp4", size: 9e9 })).status, 413);
  const { id } = await (await add({ type: "image/jpeg", size: 5, w: 1, h: 1 })).json();
  assert.equal((await api.putPart(req("PUT", "", new Uint8Array(4), o), { id, part: "0" })).status, 400);
  for (const part of ["1", "-1", "x"]) assert.equal((await api.putPart(req("PUT", "", new Uint8Array(5), o), { id, part })).status, 404);
});

test("Danky can write back; Haziq's own test runs don't count", async () => {
  const o = await enter(OWNER); await save(o, { word: "blue paws" });
  const g = await enter("blue paws");
  assert.equal((await api.reply(req("POST", "", { text: "  thank you  " }, g))).status, 201);
  assert.equal((await api.reply(req("POST", "", { text: "   " }, g))).status, 400);
  assert.deepEqual(await (await api.reply(req("POST", "", { text: "testing" }, o))).json(), { preview: true });
  assert.deepEqual((await (await api.edit(req("GET", "", undefined, o))).json()).replies.map((r: { text: string }) => r.text), ["thank you"]);
});

test("guessing is slowed down per address, and a right answer clears it", async () => {
  const o = await enter(OWNER); await save(o, { word: "blue paws" });
  for (let i = 0; i < 9; i++) assert.equal((await tryWord("no", "9.9.9.9")).status, 401);
  assert.equal((await tryWord("blue paws", "9.9.9.9")).status, 200);
  for (let i = 0; i < 10; i++) assert.equal((await tryWord("no", "9.9.9.9")).status, 401);
  assert.equal((await tryWord("blue paws", "9.9.9.9")).status, 429);
  assert.equal((await tryWord("blue paws", "8.8.8.8")).status, 200);
});

test("a word that is too short, or the same as Haziq's, is refused", async () => {
  const o = await enter(OWNER);
  assert.equal((await save(o, { word: "abc" })).status, 400);
  assert.equal((await save(o, { word: OWNER.toLowerCase() })).status, 400);
});
