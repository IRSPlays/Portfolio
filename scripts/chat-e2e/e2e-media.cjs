// Voice notes (fake mic), photos and a mic-blocked device. Same env as e2e.cjs.
const { chromium, devices } = require('playwright');
const sharp = require('sharp');
const OUT = (process.env.SHOTS || require('os').tmpdir() + '/chat-shots') + '/';
const R = Math.random().toString(36).slice(2, 6);
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const A = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['microphone'] });
  const B = await b.newContext({ ...devices['iPhone 15'], permissions: ['microphone'] });
  const C = await b.newContext({ viewport: { width: 900, height: 800 } });
  await C.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
  const errs = [];
  const join = async (ctx, name) => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ' ' + e.message));
    await p.goto((process.env.CHAT_URL || 'http://localhost:3000/chat')); await p.getByPlaceholder('password').fill(process.env.CHAT_E2E_PASSWORD); await p.getByRole('button', { name: 'unlock' }).click();
    await p.locator('.ch-pick-new, input[placeholder="your name"]').first().waitFor();
    if (await p.locator('.ch-pick-new').isVisible()) await p.locator('.ch-pick-new').click();
    await p.getByPlaceholder('your name').fill(name + R); await p.getByRole('button', { name: "that's me" }).click(); await p.getByPlaceholder('message…').waitFor();
    return p;
  };
  const step = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); for (const [n, p] of Object.entries(pages)) await p.screenshot({ path: OUT + 'fail-' + n + '.png' }); throw e; } };
  const pages = {};
  pages.A = await join(A, 'Haziq'); pages.B = await join(B, 'Aira');
  const { A: pa, B: pb } = pages;

  await step('hold-to-record voice note (2.2 s) arrives for B', async () => {
    const n0 = await pb.locator('.ch-voice').count();
    const mic = pa.getByRole('button', { name: 'Hold to record a voice note' }); const box = await mic.boundingBox();
    await pa.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await pa.mouse.down();
    await pa.locator('.ch-rec').waitFor(); await pa.waitForTimeout(2200); await pa.screenshot({ path: OUT + '6-recording.png' });
    await pa.mouse.up();
    await pb.waitForFunction((n) => document.querySelectorAll('.ch-voice').length > n, n0, { timeout: 10000 });
    const t = await pb.locator('.ch-vtime').last().textContent();
    if (!/^0:0[2-3]$/.test(t)) throw new Error('duration shown ' + t);
  });
  await step('B plays the voice note', async () => {
    await pb.locator('.ch-play').last().click();
    await pb.waitForFunction(() => { const a = [...document.querySelectorAll('.ch-voice audio')].pop(); return a && a.currentTime > 0.3; }, null, { timeout: 8000 });
    await pb.screenshot({ path: OUT + '7-voice-phone.png' });
  });
  await step('tap mic = locked recording, then send', async () => {
    await pa.getByRole('button', { name: 'Hold to record a voice note' }).click();
    await pa.getByRole('button', { name: 'Send voice note' }).waitFor(); await pa.waitForTimeout(1500);
    const n1 = await pb.locator('.ch-voice').count();
    await pa.getByRole('button', { name: 'Send voice note' }).click();
    await pb.waitForFunction((n) => document.querySelectorAll('.ch-voice').length > n, n1, { timeout: 10000 });
  });
  await step('slide left cancels', async () => {
    const before = await pb.locator('.ch-voice').count();
    const box = await pa.locator('.ch-mic').boundingBox(); const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await pa.mouse.move(x, y); await pa.mouse.down(); await pa.waitForTimeout(800);
    await pa.mouse.move(x - 60, y, { steps: 4 }); await pa.mouse.move(x - 120, y, { steps: 4 }); await pa.mouse.up();
    await pa.waitForTimeout(1500);
    if ((await pb.locator('.ch-voice').count()) !== before) throw new Error('cancelled note was sent');
  });
  await step('photo upload arrives and opens in viewer', async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#172a52"/><stop offset=".6" stop-color="#7880cc"/><stop offset="1" stop-color="#f29aa8"/></linearGradient></defs><rect width="1600" height="1000" fill="url(#g)"/><circle cx="1200" cy="260" r="90" fill="#fff6e0"/><text x="120" y="860" font-size="150" font-family="sans-serif" font-weight="800" fill="#7cf2b0">sunset ${R}</text></svg>`;
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    const i0 = await pb.locator('.ch-img img').count();
    await pa.locator('input[type=file]').setInputFiles({ name: 'sunset.png', mimeType: 'image/png', buffer: png });
    await pb.waitForFunction((n) => document.querySelectorAll('.ch-img img').length > n, i0, { timeout: 10000 });
    await pb.waitForFunction(() => { const i = [...document.querySelectorAll('.ch-img img')].pop(); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 10000 });
    const nw = await pb.evaluate(() => [...document.querySelectorAll('.ch-img img')].pop().naturalWidth);
    if (nw !== 1600) throw new Error('natural width ' + nw);
    await pb.locator('.ch-img').last().click(); await pb.locator('.ch-viewer img').waitFor(); await pb.screenshot({ path: OUT + '8-viewer-phone.png' });
    await pb.getByRole('button', { name: 'close' }).click();
  });
  await step('text after media, desktop view', async () => {
    await pb.getByPlaceholder('message…').fill(`the sky!! 😭 ${R}`); await pb.getByRole('button', { name: 'Send', exact: true }).click();
    await pa.getByText(`the sky!! 😭 ${R}`).waitFor(); await pa.waitForTimeout(400); await pa.screenshot({ path: OUT + '9-media-desktop.png' });
    await pb.waitForTimeout(300); await pb.screenshot({ path: OUT + '10-media-phone.png' });
  });
  await step('mic blocked shows a note and text still sends', async () => {
    const pc = await join(C, 'Blocked');
    await pc.getByRole('button', { name: 'Hold to record a voice note' }).click();
    await pc.getByText('mic blocked').waitFor();
    if (!(await pc.locator('.ch-mic').isDisabled())) throw new Error('mic not disabled');
    await pc.getByPlaceholder('message…').fill(`text still works ${R}`); await pc.getByRole('button', { name: 'Send', exact: true }).click();
    await pa.getByText(`text still works ${R}`).waitFor();
  });
  console.log(errs.length ? errs : 'no page errors');
  await b.close();
})();
