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
  await p.locator(".lt-sheet.in .ProseMirror[contenteditable=true]").waitFor();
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

async function hold(p, name) {
  const h = p.getByRole("button", { name });
  await h.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const b = await h.boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down(); await p.waitForTimeout(1600); await p.mouse.up();
}
const holdSeal = (p) => hold(p, /hold to seal/i);
const card = (p, title) => p.locator(".lt-slot", { hasText: title });

step("seal a dated letter: in 1 year", async (p) => {
  await newLetter(p, `Year ${R}`, "see you next year");
  await p.getByRole("button", { name: /Sign & seal/ }).click();
  await p.locator(".lt-seal-screen").waitFor();
  await p.getByRole("button", { name: "in 1 year" }).click();
  expect(/opens at midnight/i.test(await p.locator(".lt-datebig").innerText()), "date line missing");
  expect(/Not even with the password/.test(await p.locator(".lt-warn").innerText()), "warning copy missing");
  await holdSeal(p);
  await p.getByRole("heading", { name: /Letters/ }).waitFor({ timeout: 10000 });
  await p.locator(".lt-toast.on", { hasText: "sealed. see you in 1 year." }).waitFor();
  await card(p, `Year ${R}`).filter({ hasText: /opens in/ }).waitFor({ timeout: 5000 });
  const t = await card(p, `Year ${R}`).innerText();
  expect(/opens in (1y 0d|364d)/i.test(t), `countdown wrong: ${t.replace(/\n/g, " / ")}`);
  const j = await api(p, "/letters");
  const l = j.letters.find((x) => x.title === `Year ${R}`);
  expect(l.state === "sealed" && l.revealTz && l.signature, `bad sealed row ${JSON.stringify(l)}`);
});

step("seal an open-when letter", async (p) => {
  await newLetter(p, `When ${R}`, "for a bad day");
  await p.getByRole("button", { name: /Sign & seal/ }).click();
  await p.getByRole("button", { name: /open when/ }).click();
  await p.locator(".lt-when").fill("you have a bad day");
  expect(/opens when you have a bad day/.test(await p.locator(".lt-datebig").innerText()), "open-when line missing");
  expect(/break the seal/.test(await p.locator(".lt-warn").innerText()), "open-when warning missing");
  await holdSeal(p);
  await p.locator(".lt-toast.on", { hasText: "it'll be here when you need it" }).waitFor({ timeout: 10000 });
  await card(p, `When ${R}`).filter({ hasText: "opens when you have a bad day" }).waitFor({ timeout: 5000 });
});

async function toShelf(p) {
  await p.goto(BASE + "/letter");
  await p.getByRole("heading", { name: /Letters/ }).waitFor();
}

step("break an open-when seal, a day passes, open, read, P.S.", async (p) => {
  await toShelf(p);
  await newLetter(p, `Break ${R}`, `the words inside ${R}`);
  await p.getByRole("button", { name: /Sign & seal/ }).click();
  await p.getByRole("button", { name: /open when/ }).click();
  await p.locator(".lt-when").fill("the tests pass");
  await holdSeal(p);
  await p.locator(".lt-toast.on", { hasText: "when you need it" }).waitFor({ timeout: 10000 });
  await card(p, `Break ${R}`).locator("button").first().click();
  await p.locator(".lt-break").waitFor();
  await p.locator(".lt-break input").fill("  THE tests   pass ");
  await hold(p, /hold to break/i);
  await p.locator(".lt-toast.on", { hasText: "seal broken" }).waitFor({ timeout: 8000 });
  await card(p, `Break ${R}`).filter({ hasText: /unlocks/i }).waitFor({ timeout: 5000 });
  const j = await api(p, `/letters`);
  expect(j.letters.find((x) => x.title === `Break ${R}`).state === "waiting", "not waiting after break");

  setClock(25 * 3600e3);
  await toShelf(p);
  await card(p, `Break ${R}`).filter({ hasText: /ready to open/i }).waitFor({ timeout: 5000 });
  await card(p, `Break ${R}`).locator("button").first().click();
  await p.locator(".lt-open-screen").waitFor();
  await p.getByRole("button", { name: /open the letter/i }).click();
  await p.locator(".lt-read-screen").filter({ hasText: `the words inside ${R}` }).waitFor({ timeout: 15000 });

  await p.locator(".lt-ps-input").fill(`P.S. from later ${R}`);
  await p.getByRole("button", { name: /add P\.S\./i }).click();
  await p.locator(".lt-ps", { hasText: `P.S. from later ${R}` }).waitFor();
  await p.reload();
  await p.locator(".lt-ps", { hasText: `P.S. from later ${R}` }).waitFor({ timeout: 10000 });
  expect((await p.locator(".lt-read-screen").innerText()).includes(`the words inside ${R}`), "body missing after reload");
  setClock(0);
});

step("a sealed letter's photo is refused by URL", async (p) => {
  setClock(0);
  await toShelf(p);
  await newLetter(p, `Photo ${R}`, "with a picture");
  await p.setInputFiles("input[type=file]", require("node:path").join(__dirname, "../../public/wallpaper/assets/sit.webp"));
  await p.locator(".lt-print img").waitFor();
  const src = await p.locator(".lt-print img").getAttribute("src");
  expect((await p.request.get(BASE + src)).status() === 200, "draft photo should load");
  await p.getByRole("button", { name: /Sign & seal/ }).click();
  await p.getByRole("button", { name: "in 1 year" }).click();
  await holdSeal(p);
  await p.locator(".lt-toast.on", { hasText: "see you in 1 year" }).waitFor({ timeout: 10000 });
  const st = (await p.request.get(BASE + src)).status();
  expect(st === 403, `sealed photo returned ${st}`);
});

step("browser Back into the seal screen doesn't lose the last words", async (p) => {
  await toShelf(p);
  await newLetter(p, `Back ${R}`, "one two");
  await p.getByRole("button", { name: /Sign & seal/ }).click();
  await p.locator(".lt-seal-screen").waitFor();
  await p.getByRole("button", { name: /keep writing/ }).click();
  await p.locator(".lt-sheet.in .ProseMirror[contenteditable=true]").waitFor();
  await p.locator(".lt-body .ProseMirror").click(); await p.keyboard.press("End");
  await p.keyboard.type(" three four five");
  await p.goBack();
  await p.locator(".lt-seal-screen").waitFor();
  await p.getByRole("button", { name: /open when/ }).click();
  await p.locator(".lt-when").fill("back test");
  await holdSeal(p);
  await p.locator(".lt-toast.on", { hasText: "when you need it" }).waitFor({ timeout: 10000 });
  const l = (await api(p, "/letters")).letters.find((x) => x.title === `Back ${R}`);
  expect(l.state === "sealed" && l.words === 5, `sealed with ${l.words} words`);
});

step("an untitled letter sealed in Singapore opens at Singapore midnight", async (p) => {
  const ctx = await p.context().browser().newContext({ timezoneId: "Asia/Singapore", viewport: { width: 1440, height: 900 } });
  const q = await ctx.newPage();
  try {
    await signIn(q);
    await q.getByRole("button", { name: /write (a new|your first) letter/ }).click();
    await q.locator(".lt-sheet.in .ProseMirror[contenteditable=true]").waitFor();
    await q.locator(".lt-body .ProseMirror").click(); await q.keyboard.type(`tz ${R}`);
    const id = idFromUrl(q);
    await q.getByRole("button", { name: /Sign & seal/ }).click();
    await q.getByRole("button", { name: "in 1 year" }).click();
    await holdSeal(q);
    await q.locator(".lt-toast.on", { hasText: "see you in 1 year" }).waitFor({ timeout: 10000 });
    const l = (await api(q, "/letters")).letters.find((x) => x.id === id);
    const h = new Date(l.revealAt).getUTCHours();
    expect(l.revealTz === "Asia/Singapore" && h === 16, `revealTz ${l.revealTz}, ${new Date(l.revealAt).toISOString()}`);
  } finally { await ctx.close(); }
});

step("a stale copy on this device never overwrites newer writing", async (p) => {
  await toShelf(p);
  await newLetter(p, `Stale ${R}`, `newer words ${R}`);
  await p.waitForFunction(() => /saved/.test(document.querySelector(".lt-status")?.textContent || "") && !/saving/.test(document.querySelector(".lt-status")?.textContent || ""));
  await p.waitForTimeout(2000);
  const id = idFromUrl(p);
  await p.evaluate(([id, R]) => {
    const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: `stale words ${R}` }] }] };
    localStorage.setItem(`letter:draft:${id}`, JSON.stringify({ title: `Stale ${R}`, doc, dirty: true, base: 1, at: Date.now() - 86400e3 }));
  }, [id, R]);
  await p.reload();
  await p.locator(".lt-sheet.in .ProseMirror[contenteditable=true]").waitFor();
  await p.locator(".lt-conflict").waitFor({ timeout: 5000 });
  expect((await p.locator(".lt-body").innerText()).includes(`newer words ${R}`), "editor shows the stale copy");
  await p.waitForTimeout(2500);
  const j = await api(p, `/letters/${id}`);
  expect(JSON.stringify(j.doc).includes(`newer words ${R}`), "server copy was overwritten");
  await p.getByRole("button", { name: /keep the newer version/ }).click();
});

step("a draft can be discarded", async (p) => {
  await toShelf(p);
  await newLetter(p, `Discard ${R}`, "never mind");
  await p.getByRole("button", { name: /^discard$/ }).click();
  await p.getByRole("button", { name: /tap again to discard/ }).click();
  await p.getByRole("heading", { name: /Letters/ }).waitFor();
  expect(!(await api(p, "/letters")).letters.some((x) => x.title === `Discard ${R}`), "draft still there");
});

(async () => {
  setClock(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader"] });
  const { devices } = require("playwright");
  const ctx = await b.newContext(process.env.DEVICE === "iphone" ? devices["iPhone 15"] : { viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await signIn(p);
  let fails = 0;
  for (const s of steps) {
    if (ONLY && !ONLY.some((o) => s.name.includes(o))) continue;
    try { await s.fn(p); console.log(`ok   ${s.name}`); }
    catch (e) { fails++; console.log(`FAIL ${s.name}\n     ${e.message.split("\n")[0]}`); await p.screenshot({ path: `/tmp/letter-fail-${process.env.DEVICE || "desk"}-${steps.indexOf(s)}.png` }); await p.goto(BASE + "/letter").catch(() => {}); }
  }
  if (errors.length) { console.log("page errors:", errors); fails++; }
  setClock(0);
  await b.close();
  console.log(`${fails} failed`); process.exit(fails ? 1 : 0);
})();
