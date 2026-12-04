// Dev helper: screenshot one element. usage: node scripts/shoot-one.mjs <selector> <out.jpg> [offsetY]
import puppeteer from "puppeteer-core";
const [sel, out, off = "0"] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto("http://localhost:3000", { waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 4500));
await p.evaluate((sel, off) => { const y = document.querySelector(sel).getBoundingClientRect().top + scrollY + off; window.__lenis ? window.__lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y); }, sel, +off);
await new Promise((r) => setTimeout(r, 2200));
await p.screenshot({ path: out, type: "jpeg", quality: 65 });
await b.close();
