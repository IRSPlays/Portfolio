// Two-browser check of /chat against a running chat server + next dev.
// CHAT_E2E_PASSWORD=<server's CHAT_PASSWORD> node scripts/chat-e2e/e2e.cjs
const { chromium, devices } = require('playwright');
const R = Math.random().toString(36).slice(2, 6);
const OUT = (process.env.SHOTS || require('os').tmpdir() + '/chat-shots') + '/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const A = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, permissions: ['microphone'] });
  const B = await b.newContext({ ...devices['iPhone 15'], permissions: ['microphone'] });
  const errs = [];
  const pa = await A.newPage(), pb = await B.newPage();
  for (const [n, p] of [['A', pa], ['B', pb]]) { p.on('pageerror', e => errs.push(n + ' ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push(n + ' ' + m.text())); }
  const step = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); await pa.screenshot({ path: OUT + 'fail-A.png' }); await pb.screenshot({ path: OUT + 'fail-B.png' }); throw e; } };

  await step('gate shows', async () => { await pa.goto((process.env.CHAT_URL || 'http://localhost:3000/chat')); await pa.getByPlaceholder('password').waitFor(); await pa.screenshot({ path: OUT + '1-gate.png' }); });
  await step('wrong password', async () => { await pa.getByPlaceholder('password').fill('nope'); await pa.getByRole('button', { name: 'unlock' }).click(); await pa.getByText("nope, that's not it").waitFor(); });
  await step('right password → make profile', async () => { await pa.getByPlaceholder('password').fill(process.env.CHAT_E2E_PASSWORD); await pa.getByRole('button', { name: 'unlock' }).click(); await pa.locator('input[placeholder="your name"], .ch-pick-new').first().waitFor(); if (await pa.locator('.ch-pick-new').isVisible()) await pa.locator('.ch-pick-new').click(); await pa.getByPlaceholder('your name').waitFor(); });
  await step('create Haziq', async () => { await pa.getByPlaceholder('your name').fill('Haziq'+R); await pa.getByRole('radio', { name: '#7cf2b0' }).click(); await pa.getByRole('radio', { name: '🦊' }).click(); await pa.screenshot({ path: OUT + '2-make.png' }); await pa.getByRole('button', { name: "that's me" }).click(); await pa.getByPlaceholder('message…').waitFor(); });
  await step('B unlocks and picks new', async () => {
    await pb.goto((process.env.CHAT_URL || 'http://localhost:3000/chat')); await pb.getByPlaceholder('password').fill(process.env.CHAT_E2E_PASSWORD); await pb.getByRole('button', { name: 'unlock' }).click();
    await pb.getByText("who's chatting?").waitFor(); await pb.screenshot({ path: OUT + '3-pick-phone.png' });
    await pb.getByRole('button', { name: "I'm new" }).click(); await pb.getByPlaceholder('your name').fill('Aira'+R); await pb.getByRole('button', { name: "that's me" }).click();
    await pb.getByPlaceholder('message…').waitFor();
  });
  await step('presence on A', async () => { await pa.getByText(`Aira${R} online`).waitFor(); });
  await step('typing reaches B', async () => { await pa.getByPlaceholder('message…').pressSequentially('hey!! welcome', { delay: 20 }); await pb.getByText(`Haziq${R} typing…`).waitFor(); });
  await step('A sends, B receives', async () => { await pa.getByPlaceholder('message…').fill(`hey!! welcome to cypher chat :3 ${R} check https://hazcreates.dev`); await pa.keyboard.press('Enter'); await pb.getByText(`welcome to cypher chat :3 ${R}`).waitFor(); });
  await step('B reacts 🔥 via menu', async () => { await pb.locator('.ch-bubble', { hasText: `:3 ${R}` }).click({ button: 'right' }); await pb.locator('.ch-menu-emoji button', { hasText: '🔥' }).click(); await pa.locator('.ch-msg-col', { hasText: `:3 ${R}` }).locator('.ch-reacts button', { hasText: '🔥' }).waitFor(); });
  await step('B replies', async () => {
    await pb.locator('.ch-bubble', { hasText: `:3 ${R}` }).click({ button: 'right' }); await pb.getByRole('menuitem', { name: 'Reply' }).click();
    await pb.getByText(`Replying to Haziq${R}`).waitFor(); await pb.getByPlaceholder('message…').fill(`omg this is so cute 😭 ${R}`); await pb.getByRole('button', { name: 'Send', exact: true }).click();
    await pa.locator('.ch-bubble', { hasText: `so cute 😭 ${R}` }).locator('.ch-quote').waitFor();
  });
  await step('a few more', async () => {
    for (const [p, t] of [[pa, 'right?? built it all tonight'], [pa, 'voice notes + pics work too'], [pb, `wait lemme try ${R}`]]) { await p.getByPlaceholder('message…').fill(t); await p.getByRole('button', { name: 'Send', exact: true }).click(); await p.waitForTimeout(150); }
    await pa.getByText(`wait lemme try ${R}`).waitFor();
  });
  await step('seen marker', async () => { await pb.waitForTimeout(400); await pa.locator('.ch-msg-col', { hasText: `voice notes + pics work too` }).last().locator('.ch-seen').waitFor(); });
  await pa.waitForTimeout(500); await pa.screenshot({ path: OUT + '4-chat-desktop.png' }); await pb.screenshot({ path: OUT + '5-chat-phone.png' });
  await step('reload keeps history and profile', async () => { await pa.reload(); await pa.getByText(`so cute 😭 ${R}`).waitFor(); });
  console.log(errs.length ? errs : 'no page errors');
  await b.close();
})();
