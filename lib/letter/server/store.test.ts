import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { pgliteSql } from "./db.ts";
import { createStore } from "./store.ts";
import { createBlobs } from "./blobs.ts";
import { BREAK_DELAY_MS } from "./timelock.ts";

async function fresh() { const s = createStore(await pgliteSql()); await s.ensureSchema(); return s; }
const enc = (s: string) => Buffer.from(s);

test("ensureSchema is idempotent", async () => {
  const s = await fresh();
  await s.ensureSchema();
  assert.deepEqual(await s.listLetters(), []);
});

test("create → update draft → seal → updateDraft returns null after seal", async () => {
  const s = await fresh(); const id = randomUUID();
  const c = await s.createLetter({ id, title: "", bodyEnc: enc("a"), now: 1 });
  assert.equal(c.status, "draft"); assert.equal(c.createdAt, 1);
  const u = await s.updateDraft(id, { title: "To me", bodyEnc: enc("bb"), words: 2, photos: 0, now: 5 });
  assert.equal(u!.title, "To me"); assert.equal(u!.bodyEnc.toString(), "bb"); assert.equal(u!.updatedAt, 5);
  const sealed = await s.seal(id, { sealedAt: 6, revealAt: 1000, revealTz: "Asia/Singapore", openWhen: null, signature: "Haziq" });
  assert.equal(sealed!.status, "sealed"); assert.equal(sealed!.revealAt, 1000); assert.equal(sealed!.revealTz, "Asia/Singapore");
  assert.equal(await s.updateDraft(id, { title: "x", bodyEnc: enc("x"), words: 1, photos: 0, now: 7 }), null);
  assert.equal(await s.seal(id, { sealedAt: 8, revealAt: 2000, revealTz: "UTC", openWhen: null, signature: "H" }), null);
  assert.equal((await s.getLetter(id))!.bodyEnc.toString(), "bb");
});

test("setBreak sets reveal_at = at+24h and clears with null", async () => {
  const s = await fresh(); const id = randomUUID();
  await s.createLetter({ id, title: "t", bodyEnc: enc("a"), now: 1 });
  await s.seal(id, { sealedAt: 2, revealAt: null, revealTz: null, openWhen: "I get married", signature: "H" });
  const b = await s.setBreak(id, 100);
  assert.equal(b!.breakRequestedAt, 100); assert.equal(b!.revealAt, 100 + BREAK_DELAY_MS);
  const c = await s.setBreak(id, null);
  assert.equal(c!.breakRequestedAt, null); assert.equal(c!.revealAt, null);
});

test("setBreak refused for dated letters", async () => {
  const s = await fresh(); const id = randomUUID();
  await s.createLetter({ id, title: "t", bodyEnc: enc("a"), now: 1 });
  await s.seal(id, { sealedAt: 2, revealAt: 5000, revealTz: "UTC", openWhen: null, signature: "H" });
  assert.equal(await s.setBreak(id, 100), null);
  assert.equal((await s.getLetter(id))!.revealAt, 5000);
});

test("markOpened only sets once", async () => {
  const s = await fresh(); const id = randomUUID();
  await s.createLetter({ id, title: "t", bodyEnc: enc("a"), now: 1 });
  await s.seal(id, { sealedAt: 2, revealAt: 3, revealTz: "UTC", openWhen: null, signature: "H" });
  await s.markOpened(id, 10); await s.markOpened(id, 20);
  assert.equal((await s.getLetter(id))!.openedAt, 10);
});

test("deleteDraft returns photo blob keys and refuses sealed", async () => {
  const s = await fresh(); const a = randomUUID(), b = randomUUID();
  await s.createLetter({ id: a, title: "", bodyEnc: enc("a"), now: 1 });
  await s.addPhoto({ id: randomUUID(), letterId: a, blobKey: "k1", width: 10, height: 20, now: 2 });
  assert.deepEqual(await s.deleteDraft(a), ["k1"]);
  assert.equal(await s.getLetter(a), null);
  await s.createLetter({ id: b, title: "", bodyEnc: enc("a"), now: 1 });
  await s.seal(b, { sealedAt: 2, revealAt: 9, revealTz: "UTC", openWhen: null, signature: "H" });
  assert.deepEqual(await s.deleteDraft(b), []);
  assert.ok(await s.getLetter(b));
});

test("photos and postscripts", async () => {
  const s = await fresh(); const l = randomUUID(), p = randomUUID();
  await s.createLetter({ id: l, title: "", bodyEnc: enc("a"), now: 1 });
  await s.addPhoto({ id: p, letterId: l, blobKey: "k", width: 3, height: 4, now: 2 });
  assert.deepEqual(await s.getPhoto(p), { id: p, letterId: l, blobKey: "k", width: 3, height: 4, createdAt: 2 });
  assert.equal((await s.listPhotos(l)).length, 1);
  assert.deepEqual(await s.deletePhotos([p]), ["k"]);
  await s.addPostscript({ id: randomUUID(), letterId: l, bodyEnc: enc("ps"), now: 9 });
  const ps = await s.listPostscripts(l);
  assert.equal(ps[0].bodyEnc.toString(), "ps"); assert.equal(ps[0].createdAt, 9);
  const dump = await s.dumpAll();
  assert.equal(dump.letters.length, 1); assert.equal(dump.postscripts.length, 1);
});

test("attempts counted since window", async () => {
  const s = await fresh();
  await s.addAttempt("1.1.1.1", 100); await s.addAttempt("1.1.1.1", 200); await s.addAttempt("2.2.2.2", 200);
  assert.equal(await s.countAttempts("1.1.1.1", 150), 1);
  assert.equal(await s.countAttempts("1.1.1.1", 0), 2);
  await s.clearAttempts("1.1.1.1");
  assert.equal(await s.countAttempts("1.1.1.1", 0), 0);
});

test("local blobs put/get/del round-trip", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "letter-"));
  const b = createBlobs({ LETTER_DATA_DIR: dir });
  const ref = await b.put("abc", Buffer.from("bytes"));
  assert.equal((await b.get(ref)).toString(), "bytes");
  await b.del([ref]);
  await assert.rejects(b.get(ref));
  await assert.rejects(b.get("../../etc/passwd"));
});
