// OLD hideout opening / tutorial / ending (development only since the opening rework; the real game
// starts at the 4th raid: scripts/raid-shots.mjs). Screenshots in real Chromium (dist build):
//   npm run build && node scripts/story-shots.mjs [outDir]
// Plays the real flow with keyboard input (menu → new game → opening lines) and
// uses the debug API only to jump between tutorial areas.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4797, OUT = process.argv[2] || 'screenshots/story';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/?stage=hideout`);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForFunction(() => window.__game && window.__game.loop.running);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const canvas = page.locator('#stage-wrap'); // game canvas + hi-res UI layer
const shot = async (name) => { await canvas.screenshot({ path: `${OUT}/${name}.png` }); console.log('shot', name); };
const key = async (k) => { await page.keyboard.press(k); await sleep(60); };
const st = () => page.evaluate(() => {
  const g = window.__game, d = g.story;
  return d ? { phase: d.phase, step: d.stepIndex, dlg: d.dialogue.phase, blocking: d.dialogue.blocking, text: d.dialogue.view.text, shown: d.dialogue.view.shown } : { mode: g.mode };
});
const waitFor = async (fn, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn(await st())) return true; await sleep(50); } return false; };

await sleep(300);
await shot('01-menu');
await sleep(400);
await shot('02-opening-black');
await waitFor((s) => s.dlg === 'enter' || s.dlg === 'typing');
await sleep(120);
await shot('03-portrait-entering');
await waitFor((s) => s.dlg === 'waiting');
await shot('04-line1');
// advance with Z, capturing a few moments
let n = 0;
while (n < 40) {
  const s = await st();
  if (s.phase !== 'opening') break;
  if (s.dlg === 'waiting') {
    if (s.text.includes('절대로.') && s.text.length < 6) await shot('07-absolutely');
    if (s.text.startsWith('뭐, 서두르다가')) await shot('06-after-camera');
    await key('KeyZ');
    n++;
  } else if (s.dlg === 'wait' && s.text === '') { await sleep(700); await shot('05-camera-pan'); await waitFor((q) => q.dlg !== 'wait'); }
  else await sleep(60);
}
await waitFor((s) => s.phase === 'step');
await sleep(500);
await shot('08-tutorial-step1');
// zones (debug teleport) for the layout review
const zones = ['living', 'move', 'dash', 'wall', 'sword', 'needle', 'combo', 'door'];
for (const z of zones) {
  await page.evaluate((id) => { const w = window.__game.world; w.teleport(id); }, z);
  await sleep(700);
  await shot(`10-zone-${z}`);
}
// a few real steps through the UI: jump step complete mark
await page.evaluate(() => window.__game.story.devSkipTo(6)); // sword step (two lines first)
await waitFor((s) => s.dlg === 'waiting');
await shot('11-step7-dialogue');
await key('KeyZ'); await waitFor((s) => s.dlg === 'waiting'); await key('KeyZ');
await waitFor((s) => s.phase === 'step');
await page.evaluate(() => { const w = window.__game.world; w.respawnAt(197 * 16, 34 * 16); w.player.facing = 1; });
await sleep(400);
await page.keyboard.down('KeyX'); await sleep(40); await page.keyboard.up('KeyX');
await sleep(120);
await shot('12-dummy-hit');
await waitFor((s) => s.phase === 'stepDone', 3000);
await shot('13-step-done');
// high dummy + far dummy views
await page.evaluate(() => { const w = window.__game.world; w.respawnAt(226 * 16, 34 * 16); });
await sleep(600);
await shot('14-high-dummy');
await page.evaluate(() => { const w = window.__game.world; w.respawnAt(288 * 16, 34 * 16); });
await sleep(600);
await shot('15-far-dummy');
// ending
await page.evaluate(() => window.__game.story.devSkipTo(15));
await waitFor((s) => s.dlg === 'waiting');
await shot('16-ending-line');
while ((await st()).phase === 'endingTalk') { const s = await st(); if (s.dlg === 'waiting') await key('KeyZ'); else await sleep(60); }
await sleep(300);
await shot('17-to-door');
await page.evaluate(() => { const w = window.__game.world; w.respawnAt(362 * 16, 34 * 16); });
await page.keyboard.down('ArrowRight');
await waitFor((s) => s.phase === 'doorTalk', 8000);
await page.keyboard.up('ArrowRight');
await waitFor((s) => s.dlg === 'waiting');
await shot('18-door-line');
while ((await st()).phase === 'doorTalk') { const s = await st(); if (s.dlg === 'waiting') await key('KeyZ'); else await sleep(60); }
await sleep(500);
await shot('19-walk-out');
await waitFor((s) => s.phase === 'title', 8000);
await sleep(1800);
await shot('20-title');
await waitFor(async () => (await page.evaluate(() => window.__game.mode)) === 'transition', 10000);
await sleep(300);
await shot('21-next-stage-placeholder');
const save = await page.evaluate(() => localStorage.getItem('wft.save.v1'));
console.log('save', save);
console.log('errors', errors.length ? errors : 'none');
await browser.close();
server.kill('SIGKILL');
process.exit(0);
