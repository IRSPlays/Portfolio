// Dev helper: capture real screenshots of the live project deployments into art-source/sites/
import puppeteer from "puppeteer-core";
import fs from "node:fs";
const SITES = {
  nrpc: "https://www.nrpc-platform.app",
  "swag-fcs": "https://swag-day-fcs.vercel.app",
  echo: "https://project-echo-beta.vercel.app",
  kopitalk: "https://kopi-talk-family-board-game-ecosyst.vercel.app",
  "kopitalk-slides": "https://kopitalk-slides.vercel.app",
  sidekick: "https://side-kick-eta.vercel.app",
  webos: "https://portfolio-steel-omega-63.vercel.app",
  "asirive-cortex": "https://www.asirive.com/cortex",
};
fs.mkdirSync("art-source/sites", { recursive: true });
const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const [k, url] of Object.entries(SITES)) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  try {
    await page.goto(url, { waitUntil: "networkidle2", timeout: 45000 });
    await new Promise((r) => setTimeout(r, 4000));
    await page.screenshot({ path: `art-source/sites/${k}.png` });
    console.log("ok", k, await page.title());
  } catch (e) { console.log("FAIL", k, String(e).slice(0, 120)); }
  await page.close();
}
await browser.close();
