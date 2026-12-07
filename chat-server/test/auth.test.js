import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPassword, createLimiter, signSession, verifySession, sessionCookie, clearCookie, readCookie } from "../src/auth.js";
import { loadConfig } from "../src/config.js";
import { SECRET } from "./helpers.js";

test("checkPassword", () => {
  assert.equal(checkPassword("hunter2", "hunter2"), true);
  assert.equal(checkPassword("hunter3", "hunter2"), false);
  assert.equal(checkPassword("", "hunter2"), false);
  assert.equal(checkPassword(undefined, "hunter2"), false);
});

test("limiter blocks the 6th try in the window and frees after it", () => {
  let now = 0;
  const lim = createLimiter({ max: 5, windowMs: 600000, now: () => now });
  for (let i = 0; i < 5; i++) assert.equal(lim.hit("1.2.3.4"), true);
  assert.equal(lim.hit("1.2.3.4"), false);
  assert.equal(lim.hit("5.6.7.8"), true);
  now = 600001;
  assert.equal(lim.hit("1.2.3.4"), true);
});

test("sessions verify and tampering fails", () => {
  const t = signSession(SECRET);
  assert.equal(verifySession(t, SECRET), true);
  assert.equal(verifySession(t, "y".repeat(40)), false);
  assert.equal(verifySession(t.slice(0, -2) + "AA", SECRET), false);
  assert.equal(verifySession("garbage", SECRET), false);
  assert.equal(verifySession(null, SECRET), false);
});

test("session cookie flags", () => {
  const c = sessionCookie("tok", { cookieDomain: ".hazcreates.dev" });
  for (const f of ["chat_sid=tok", "HttpOnly", "Secure", "SameSite=Lax", "Path=/", "Max-Age=2592000", "Domain=.hazcreates.dev"]) assert.ok(c.includes(f), f);
  assert.ok(!sessionCookie("tok", {}).includes("Domain="));
  assert.ok(clearCookie({}).includes("Max-Age=0"));
});

test("readCookie", () => {
  assert.equal(readCookie("a=1; chat_sid=abc.def; b=2", "chat_sid"), "abc.def");
  assert.equal(readCookie(undefined, "chat_sid"), null);
});

test("loadConfig requires password and a long secret", () => {
  assert.throws(() => loadConfig({ SESSION_SECRET: SECRET }), /CHAT_PASSWORD/);
  assert.throws(() => loadConfig({ CHAT_PASSWORD: "p", SESSION_SECRET: "short" }), /SESSION_SECRET/);
  const c = loadConfig({ CHAT_PASSWORD: "p", SESSION_SECRET: SECRET, ALLOWED_ORIGIN: "https://a.dev, http://localhost:3000" });
  assert.deepEqual(c.origins, ["https://a.dev", "http://localhost:3000"]);
  assert.equal(c.port, 8787);
  assert.equal(c.cookieDomain, undefined);
});

test("sessions expire after 30 days on the server, not just in the cookie", () => {
  const day = 86400000, now = Date.now();
  assert.equal(verifySession(signSession(SECRET, now - 29 * day), SECRET), true);
  assert.equal(verifySession(signSession(SECRET, now - 31 * day), SECRET), false);
});
