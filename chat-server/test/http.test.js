import { test } from "node:test";
import assert from "node:assert/strict";
import { boot } from "./helpers.js";

test("wrong password 401, right password 204 with session cookie", async (t) => {
  const s = await boot(); t.after(s.close);
  const bad = await s.json("/auth", { password: "nope" });
  assert.equal(bad.status, 401);
  const good = await s.json("/auth", { password: "letmein" });
  assert.equal(good.status, 204);
  assert.match(good.headers.get("set-cookie"), /^chat_sid=[^;]+;.*HttpOnly/);
});

test("6th wrong try is rate limited", async (t) => {
  const s = await boot(); t.after(s.close);
  for (let i = 0; i < 5; i++) assert.equal((await s.json("/auth", { password: "x" })).status, 401);
  assert.equal((await s.json("/auth", { password: "letmein" })).status, 429);
});

test("rate limit follows X-Forwarded-For first entry", async (t) => {
  const s = await boot(); t.after(s.close);
  const as = (ip) => s.req("/auth", { method: "POST", body: '{"password":"x"}', headers: { "content-type": "application/json", "x-forwarded-for": `${ip}, 10.0.0.1` } });
  for (let i = 0; i < 5; i++) await as("9.9.9.9");
  assert.equal((await as("9.9.9.9")).status, 429);
  assert.equal((await as("8.8.8.8")).status, 401);
});

test("/me and /profiles need the session", async (t) => {
  const s = await boot(); t.after(s.close);
  assert.equal((await s.req("/me")).status, 401);
  assert.equal((await s.req("/profiles")).status, 401);
  await s.login();
  assert.equal((await s.req("/me")).status, 200);
  const r = await s.req("/profiles");
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), []);
});

test("create profile validates input", async (t) => {
  const s = await boot(); t.after(s.close);
  await s.login();
  assert.equal((await s.json("/profiles", { name: "", color: "#7cf2b0", emoji: "🦊" })).status, 400);
  assert.equal((await s.json("/profiles", { name: "x".repeat(25), color: "#7cf2b0", emoji: "🦊" })).status, 400);
  assert.equal((await s.json("/profiles", { name: "Haziq", color: "red", emoji: "🦊" })).status, 400);
  const ok = await s.json("/profiles", { name: "  Haziq ", color: "#7cf2b0", emoji: "🦊" });
  assert.equal(ok.status, 200);
  const p = await ok.json();
  assert.equal(p.name, "Haziq");
  assert.equal((await (await s.req("/profiles")).json()).length, 1);
});

test("CORS: allowed origin gets credentials headers, others get none", async (t) => {
  const s = await boot(); t.after(s.close);
  const pre = await s.req("/profiles", { method: "OPTIONS", headers: { "access-control-request-method": "POST" } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), "https://hazcreates.dev");
  assert.equal(pre.headers.get("access-control-allow-credentials"), "true");
  const evil = await s.req("/me", { headers: { origin: "https://evil.example" } });
  assert.equal(evil.headers.get("access-control-allow-origin"), null);
});

test("logout clears the cookie", async (t) => {
  const s = await boot(); t.after(s.close);
  await s.login();
  const r = await s.req("/logout", { method: "POST" });
  assert.equal(r.status, 204);
  assert.match(r.headers.get("set-cookie"), /Max-Age=0/);
});

test("unknown route 404, bad JSON 400", async (t) => {
  const s = await boot(); t.after(s.close);
  await s.login();
  assert.equal((await s.req("/nope")).status, 404);
  assert.equal((await s.req("/profiles", { method: "POST", body: "{bad", headers: { "content-type": "application/json" } })).status, 400);
});
