// End-to-end checks for /letter. Run against `next dev` started with the env in docs/letter-setup.md plus
// LETTER_FAKE_NOW_FILE, e.g.: BASE=http://localhost:3005 LETTER_E2E_PASSWORD=... NOW_FILE=/path node scripts/letter-e2e/e2e.cjs
const { chromium } = require("playwright");
const fs = require("node:fs");
const BASE = process.env.BASE || "http://localhost:3005";
const PW = process.env.LETTER_E2E_PASSWORD;
const NOW_FILE = process.env.NOW_FILE;
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
if (!PW) { console.error("set LETTER_E2E_PASSWORD"); process.exit(2); }
const R = Math.random().toString(36).slice(2, 7);
const setClock = (ms) => NOW_FILE && fs.writeFileSync(NOW_FILE, String(ms));

const steps = [];
const step = (name, fn) => steps.push({ name, fn });
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

async function signIn(p) {
  await p.goto(BASE + "/letter");
  await p.fill("input[type=password]", PW); await p.press("input[type=password]", "Enter");
  await p.getByRole("heading", { name: /Letters/ }).waitFor();
}
async function newLetter(p, title, body) {
  await p.getByRole("button", { name: /write (a new|your first) letter/ }).click();
  await p.locator(".lt-title").waitFor();
  await p.locator(".lt-title").fill(title);
  await p.locator(".lt-body .ProseMirror").click();
  await p.keyboard.type(body);
}
const idFromUrl = (p) => new URL(p.url()).searchParams.get("id");
const api = async (p, path) => (await p.request.get(BASE + "/letter/api" + path)).json();

step("seal flushes pending save", async (p) => {
  await newLetter(p, `Flush ${R}`, `typed right before sealing ${R}`);
  await p.getByRole("button", { name: /Sign & seal/ }).click();
  await p.locator(".lt-seal-screen").waitFor();
  const j = await api(p, `/letters/${idFromUrl(p)}`);
  expect(j.letter.title === `Flush ${R}`, `title not saved: ${j.letter.title}`);
  expect(JSON.stringify(j.doc).includes(`typed right before sealing ${R}`), "body not saved before seal");
  await p.getByRole("button", { name: /keep writing/ }).click();
  await p.getByRole("button", { name: /letters/ }).first().click();
  await p.getByRole("heading", { name: /Letters/ }).waitFor();
});

step("local copy survives a reload while offline", async (p) => {
  await newLetter(p, `Offline ${R}`, "first words");
  await p.waitForFunction(() => document.querySelector(".lt-status")?.textContent?.includes("saved"));
  await p.route("**/letter/api/letters/*", (r) => (r.request().method() === "PUT" ? r.abort() : r.continue()));
  await p.locator(".lt-body .ProseMirror").click(); await p.keyboard.press("End"); await p.keyboard.type(` offline words ${R}`);
  await p.waitForFunction(() => /offline|not saved/.test(document.querySelector(".lt-status")?.textContent || ""), null, { timeout: 8000 });
  await p.reload();
  await p.locator(".lt-sheet.in .ProseMirror[contenteditable=true]").waitFor();
  expect((await p.locator(".lt-body").innerText()).includes(`offline words ${R}`), "local copy not restored after reload");
  await p.unroute("**/letter/api/letters/*");
  await p.waitForFunction(() => document.querySelector(".lt-status")?.textContent?.includes("saved"), null, { timeout: 10000 });
  const j = await api(p, `/letters/${idFromUrl(p)}`);
  expect(JSON.stringify(j.doc).includes(`offline words ${R}`), "local copy never synced to the server");
  await p.getByRole("button", { name: /letters/ }).first().click();
});

(async () => {
  setClock(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader"] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await signIn(p);
  let fails = 0;
  for (const s of steps) {
    if (ONLY && !ONLY.some((o) => s.name.includes(o))) continue;
    try { await s.fn(p); console.log(`ok   ${s.name}`); }
    catch (e) { fails++; console.log(`FAIL ${s.name}\n     ${e.message.split("\n")[0]}`); await p.screenshot({ path: `/tmp/letter-fail-${steps.indexOf(s)}.png` }); await p.goto(BASE + "/letter").catch(() => {}); }
  }
  if (errors.length) { console.log("page errors:", errors); fails++; }
  setClock(0);
  await b.close();
  console.log(`${fails} failed`); process.exit(fails ? 1 : 0);
})();
