// Review-fix checks: offline gap (missed delete + message), mic released after a failed start, unplayable voice note.
// Same env as e2e.cjs.
const { chromium, devices } = require('playwright');
const R = Math.random().toString(36).slice(2, 6);
const URL_ = process.env.CHAT_URL || 'http://localhost:3000/chat';
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const A = await b.newContext({ viewport: { width: 1200, height: 800 }, permissions: ['microphone'] });
  const B = await b.newContext({ ...devices['iPhone 15'], permissions: ['microphone'] });
  // Lets the test turn a socket into a "zombie": still OPEN, but nothing arrives (what a sleeping laptop gets).
  await B.addInitScript(() => {
    const W = window.WebSocket; window.__sockets = [];
    window.WebSocket = class extends W {
      constructor(...a) { super(...a); window.__sockets.push(this); this.addEventListener('message', (e) => { if (this.__dead) e.stopImmediatePropagation(); }); }
    };
  });
  const join = async (ctx, name) => {
    const p = await ctx.newPage();
    await p.goto(URL_); await p.getByPlaceholder('password').fill(process.env.CHAT_E2E_PASSWORD); await p.getByRole('button', { name: 'unlock' }).click();
    await p.locator('.ch-pick-new, input[placeholder="your name"]').first().waitFor();
    if (await p.locator('.ch-pick-new').isVisible()) await p.locator('.ch-pick-new').click();
    await p.getByPlaceholder('your name').fill(name + R); await p.getByRole('button', { name: "that's me" }).click(); await p.getByPlaceholder('message…').waitFor();
    return p;
  };
  const send = async (p, t) => { await p.getByPlaceholder('message…').fill(t); await p.getByRole('button', { name: 'Send', exact: true }).click(); };
  let failed = 0;
  const step = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, e.message.split('\n')[0]); } };
  const pa = await join(A, 'Haziq'), pb = await join(B, 'Aira');

  await step('sleep gap: zombie socket is replaced on wake; missed delete + new message both land', async () => {
    await send(pa, `regret this ${R}`); await pb.getByText(`regret this ${R}`).waitFor();
    await pb.evaluate(() => window.__sockets.forEach((w) => { w.__dead = true; }));
    await pa.locator('.ch-bubble', { hasText: `regret this ${R}` }).click({ button: 'right' });
    await pa.getByRole('menuitem', { name: 'Delete' }).click();
    await send(pa, `while you were away ${R}`); await pa.waitForTimeout(800);
    if (!(await pb.getByText(`regret this ${R}`).isVisible())) throw new Error('test setup: B was not deaf');
    await pb.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // the lid opens
    await pb.getByText(`while you were away ${R}`).waitFor({ timeout: 15000 });
    await pb.getByText(`regret this ${R}`).waitFor({ state: 'detached', timeout: 15000 });
  });

  await step('lost "stopped typing" does not leave the indicator stuck', async () => {
    await pb.reload(); await pb.getByPlaceholder('message…').waitFor(); await pb.waitForTimeout(800);
    await pa.getByPlaceholder('message…').pressSequentially('hmm', { delay: 30 });
    await pb.getByText(`Haziq${R} typing…`).waitFor();
    await pb.evaluate(() => window.__sockets.forEach((w) => { w.__dead = true; }));
    await pa.getByPlaceholder('message…').fill('');
    await pb.getByText(`Haziq${R} typing…`).waitFor({ state: 'detached', timeout: 12000 });
    await pb.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // wake: replace the deaf socket
    await pb.getByText(`Haziq${R} online`).waitFor({ timeout: 15000 });
  });

  await step('mic is released when recording fails after permission', async () => {
    const C = await b.newContext({ viewport: { width: 900, height: 800 }, permissions: ['microphone'] });
    await C.addInitScript(() => {
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (c) => { const s = await real(c); window.__stream = s; return s; };
      window.MediaRecorder = class { constructor() { throw new DOMException('nope', 'NotSupportedError'); } static isTypeSupported() { return true; } };
    });
    const pc = await join(C, 'Old');
    await pc.getByRole('button', { name: 'Hold to record a voice note' }).click();
    await pc.getByText("couldn't start recording").waitFor();
    const live = await pc.evaluate(() => window.__stream.getTracks().filter((t) => t.readyState === 'live').length);
    if (live) throw new Error(`${live} mic track(s) still live`);
    await C.close();
  });

  await step('unplayable voice note says so instead of failing silently', async () => {
    const n0 = await pb.locator('.ch-voice').count();
    const pid = await pa.evaluate(() => localStorage.getItem('chat.profile'));
    const api = process.env.CHAT_API || 'http://localhost:8787';
    await pa.evaluate(async ([api, pid, R]) => {
      const qs = new URLSearchParams({ kind: 'voice', profileId: pid, clientId: 'bad-' + R, duration: '2' });
      await fetch(`${api}/media?${qs}`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'audio/webm' }, body: new Uint8Array(64) });
    }, [api, pid, R]);
    await pb.waitForFunction((n) => document.querySelectorAll('.ch-voice').length > n, n0, { timeout: 10000 });
    await pb.locator('.ch-play').last().click();
    await pb.locator('.ch-voice').last().getByText("can't play this voice note").waitFor({ timeout: 8000 });
  });

  console.log(failed ? `${failed} failed` : 'all ok');
  await b.close();
  process.exit(failed ? 1 : 0);
})();
