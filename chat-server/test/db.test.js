import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { tmpDir } from "./helpers.js";

const setup = () => {
  const store = openDb(tmpDir());
  const a = store.createProfile({ name: "Haziq", color: "#7cf2b0", emoji: "🦊" });
  const b = store.createProfile({ name: "Friend", color: "#ff9ec7", emoji: "🐱" });
  return { store, a, b };
};
const text = (p, i, extra = {}) => ({ clientId: `c${i}`, profileId: p.id, kind: "text", text: `msg ${i}`, ...extra });

test("profiles are created and listed", () => {
  const { store, a } = setup();
  assert.equal(store.listProfiles().length, 2);
  assert.deepEqual(store.getProfile(a.id), a);
  assert.equal(store.getProfile("nope"), null);
});

test("addMessage is idempotent on clientId", () => {
  const { store, a } = setup();
  const m1 = store.addMessage(text(a, 1));
  const m2 = store.addMessage(text(a, 1));
  assert.equal(m1.id, m2.id);
  assert.equal(store.listMessages({}).length, 1);
  assert.equal(m1.text, "msg 1");
  assert.equal(m1.deleted, false);
  assert.deepEqual(m1.reactions, {});
});

test("listMessages: newest page ascending, before and after cursors", () => {
  const { store, a } = setup();
  for (let i = 1; i <= 60; i++) store.addMessage(text(a, i));
  const latest = store.listMessages({});
  assert.equal(latest.length, 50);
  assert.equal(latest[0].text, "msg 11");
  assert.equal(latest.at(-1).text, "msg 60");
  const older = store.listMessages({ before: latest[0].id });
  assert.deepEqual(older.map((m) => m.text), Array.from({ length: 10 }, (_, i) => `msg ${i + 1}`));
  const newer = store.listMessages({ after: latest.at(-3).id });
  assert.deepEqual(newer.map((m) => m.text), ["msg 59", "msg 60"]);
});

test("deleteMessage only by the author, clears content", () => {
  const { store, a, b } = setup();
  const m = store.addMessage(text(a, 1));
  assert.equal(store.deleteMessage(m.id, b.id), null);
  const d = store.deleteMessage(m.id, a.id);
  assert.equal(d.deleted, true);
  assert.equal(d.text, null);
});

test("toggleReaction adds then removes", () => {
  const { store, a, b } = setup();
  const m = store.addMessage(text(a, 1));
  assert.deepEqual(store.toggleReaction(m.id, b.id, "🔥").reactions, { "🔥": [b.id] });
  assert.deepEqual(store.toggleReaction(m.id, b.id, "🔥").reactions, {});
});

test("voice message keeps peaks and duration; reply keeps replyTo", () => {
  const { store, a, b } = setup();
  const m = store.addMessage(text(a, 1));
  const v = store.addMessage({ clientId: "v1", profileId: b.id, kind: "voice", mediaId: "id1", duration: 2.5, peaks: [0.1, 0.9], replyTo: m.id });
  assert.deepEqual(v.peaks, [0.1, 0.9]);
  assert.equal(v.duration, 2.5);
  assert.equal(v.replyTo, m.id);
});

test("reads are stored per profile and only move forward", () => {
  const { store, a } = setup();
  store.setRead(a.id, 5);
  store.setRead(a.id, 3);
  assert.deepEqual(store.getReads(), { [a.id]: 5 });
});
