// Dev helper: screenshots the running site at several scroll positions with a real (headless) Chrome.
// usage: node scripts/shoot.mjs <outDir> [width] [height]
import puppeteer from "puppeteer-core";
const out = process.argv[2] ?? "shots";
const W = +(process.argv[3] ?? 1440), H = +(process.argv[4] ?? 900);
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, isMobile: W < 700, hasTouch: W < 700 });
const errs = [];
page.on("pageerror", (e) => errs.push(String(e)));
page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await page.goto("http://localhost:3000", { waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 4500)); // boot
const total = await page.evaluate(() => document.documentElement.scrollHeight);
const ids = await page.evaluate(() => [...document.querySelectorAll("section[id], .cy-open, .cy-reel, .bench, .mani, .cx, .duo, .fox__sheet, .fox__stickers, .cy-intro, .cy-play, .cy-map, .cy-body, .feats, .lin__svg, .graves")].map((e) => Math.round(e.getBoundingClientRect().top + scrollY)));
const stops = [...new Set([0, ...ids])].sort((a, b) => a - b);
let i = 0;
for (const y of stops) {
  await page.evaluate((y) => { window.__lenis ? window.__lenis.scrollTo(y, { immediate: true }) : window.scrollTo(0, y); }, y + 2);
  await new Promise((r) => setTimeout(r, 1300));
  await page.screenshot({ path: `${out}/${String(i++).padStart(2, "0")}-${y}.jpg`, type: "jpeg", quality: 60 });
}
console.log(JSON.stringify({ total, shots: i, errs: errs.map((e) => e.slice(0, 300)) }, null, 1));
await browser.close();
