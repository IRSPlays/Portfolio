import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { encrypt, decrypt, keyFrom } from "./crypto.ts";
import { signSession, verifySession, checkPassword, readCookie, sessionCookie, COOKIE, MAX_AGE } from "./session.ts";
import { lockState, isReadable, conditionMatches, BREAK_DELAY_MS } from "./timelock.ts";

const key = randomBytes(32);

test("encrypt/decrypt round-trips", () => {
  const box = encrypt(key, Buffer.from("dear future me"));
  assert.equal(decrypt(key, box).toString(), "dear future me");
  assert.ok(!box.includes(Buffer.from("future")));
});

test("decrypt throws on a flipped byte", () => {
  const box = encrypt(key, Buffer.from("hello"));
  box[box.length - 1] ^= 1;
  assert.throws(() => decrypt(key, box));
});

test("keyFrom rejects 31 bytes", () => {
  assert.throws(() => keyFrom(randomBytes(31).toString("base64")));
  assert.equal(keyFrom(key.toString("base64")).length, 32);
});

test("session valid at iat+29d, invalid at iat+31d, invalid with other secret, invalid garbage", () => {
  const t = 1_800_000_000_000;
  const tok = signSession("s3cret", t);
  assert.equal(verifySession("s3cret", tok, t + 29 * 86400e3), true);
  assert.equal(verifySession("s3cret", tok, t + 31 * 86400e3), false);
  assert.equal(verifySession("other", tok, t), false);
  assert.equal(verifySession("s3cret", "garbage.x", t), false);
  assert.equal(verifySession("s3cret", undefined, t), false);
});

test("cookie helpers", () => {
  const c = sessionCookie("abc", true);
  assert.match(c, /^letter_sid=abc;/);
  assert.match(c, /HttpOnly/); assert.match(c, /Secure/); assert.match(c, /SameSite=Strict/);
  assert.match(c, /Path=\/letter/); assert.match(c, new RegExp(`Max-Age=${MAX_AGE}`));
  assert.doesNotMatch(sessionCookie("abc", false), /Secure/);
  assert.equal(readCookie("a=1; letter_sid=xyz; b=2", COOKIE), "xyz");
  assert.equal(readCookie(null, COOKIE), undefined);
});

test("checkPassword true/false", () => {
  assert.equal(checkPassword("open sesame", "open sesame"), true);
  assert.equal(checkPassword("open sesam", "open sesame"), false);
});

const base = { status: "sealed" as const, revealAt: null as number | null, openWhen: null as string | null, breakRequestedAt: null as number | null, openedAt: null as number | null };
test("lockState covers every state", () => {
  const now = 1000;
  assert.equal(lockState({ ...base, status: "draft" }, now), "draft");
  assert.equal(lockState({ ...base, revealAt: 2000 }, now), "sealed");
  assert.equal(lockState({ ...base, revealAt: 1000 }, now), "ready");
  assert.equal(lockState({ ...base, revealAt: 500, openedAt: 900 }, now), "opened");
  assert.equal(lockState({ ...base, openWhen: "x" }, now), "sealed");
  const t = 10_000;
  const w = { ...base, openWhen: "x", breakRequestedAt: t, revealAt: t + BREAK_DELAY_MS };
  assert.equal(lockState(w, t + 23 * 3600e3), "waiting");
  assert.equal(lockState(w, t + 24 * 3600e3), "ready");
  assert.deepEqual(["draft", "sealed", "waiting", "ready", "opened"].map((s) => isReadable(s as never)), [true, false, false, true, true]);
});

test("conditionMatches ignores case and spacing", () => {
  assert.equal(conditionMatches("Get  Married", " get married "), true);
  assert.equal(conditionMatches("get married", "get maried"), false);
});
