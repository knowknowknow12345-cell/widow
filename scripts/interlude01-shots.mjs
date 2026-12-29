// INTERLUDE 01 in real Chromium (dist build), driven with real key presses (Enter on waiting lines):
//   npm run build && node scripts/interlude01-shots.mjs [outDir]
// Uses the dev entry ?stage=interlude01 (never saves). Shoots every line once it is fully shown, plus the
// captions, the handover, the 'WIDOW' close-up, the bar beats and the home base at the end.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4803, OUT = process.argv[2] || 'screenshots/interlude01';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrap = page.locator('#stage-wrap');
const shot = async (name) => { await wrap.screenshot({ path: `${OUT}/${name}.png` }); console.log('shot', name); };
const state = () => page.evaluate(() => {
  const g = window.__game, d = g.interlude, v = d.dialogue.view;
  return { card: d.acquired?.t ?? 0, fade: v.fade, mode: g.mode, scene: d.scene, full: v.shown >= v.text.length, waiting: v.waiting, text: v.text, box: v.box, caption: d.caption.alpha, insert: d.insert.alpha,
    ip: d.actors.informant.pose, sp: d.actors.soyul.pose, wp: d.actors.widow.pose, file: d.props.file, env: d.props.envelope, glass: d.props.glass, lines: d.linesShown.length, portrait: g.interludeR?.portraitDrawn };
});
await page.goto(`http://127.0.0.1:${PORT}/?stage=interlude01`);
await page.waitForFunction(() => window.__game && window.__game.loop.running && window.__game.interlude);
await page.locator('canvas').first().focus();
const taken = new Set();
const once = async (key, name, cond) => { if (!taken.has(key) && cond) { taken.add(key); await shot(name); } };
let last = '', pressed = '', n = 0;
const t0 = Date.now();
while (Date.now() - t0 < 300000) {
  const s = await state();
  if (s.mode === 'play') break; // the home base
  await once('cap1', 'i00-caption-office', s.caption >= 1 && s.scene === 'black' && s.lines === 0);
  await once('walkin', 'i01-office-walkin', s.scene === 'office' && s.sp === 'walk' && s.lines === 0 && s.fade < 0.02);
  await once('hand', 'i02-handfile', s.file === 'soyul' && s.sp === 'receive');
  await once('read', 'i03-read', s.sp === 'read' && s.scene === 'office' && s.insert === 0);
  await once('ins', 'i04-insert-widow', s.insert >= 1 && s.scene === 'office');
  await once('flu', 'i05-flustered', s.sp === 'flustered');
  await once('hall', 'i06-hallway-stop', s.scene === 'hallway' && s.sp === 'read' && s.lines < 20 && s.fade < 0.02);
  await once('sigh', 'i07-sigh', s.sp === 'sigh');
  await once('cap2', 'i08-caption-bar', s.caption >= 1 && s.scene === 'black' && s.lines > 0);
  await once('bar', 'i09-bar-open', s.scene === 'bar' && s.lines === 20 && s.box === 0 && s.fade < 0.02);
  await once('setg', 'i10-glass-set', s.glass === 'table' && s.ip === 'setGlass');
  await once('env', 'i11-envelope', s.env === 'table' && s.ip === 'handEnvelope');
  await once('reach', 'i12-widow-reach', s.wp === 'reach' && s.env !== 'hidden' && !taken.has('reach'));
  await once('price', 'i13-finger-price', s.ip === 'fingerPrice' && s.box === 0);
  await once('stand', 'i14-widow-stands', s.wp === 'stand' && s.box === 0);
  await once('leave', 'i15-widow-leaves', s.wp === 'walk');
  await once('drink', 'i16-informant-drinks', s.glass === 'mouth');
  if (s.box >= 1 && s.full && s.text && s.text !== last) { last = s.text; await shot(`l${String(++n).padStart(2, '0')}`); }
  if (s.card >= 1.6) {
    await once('scanner', 'i13-scanner', true);
    await page.keyboard.press('KeyZ');
  }
  if (s.waiting && s.text !== pressed) { pressed = s.text; await sleep(80); await page.keyboard.press('Enter'); }
  await sleep(50);
}
await sleep(1000);
await shot('i98-base-caption');
await page.waitForFunction(() => window.__game.base?.phase === 'talk' && window.__game.base.dialogue.view.waiting, null, { timeout: 10000 });
await shot('i98-base-line');
await page.keyboard.press('KeyZ');
await page.waitForFunction(() => window.__game.base?.phase === 'free', null, { timeout: 10000 });
await sleep(1500);
await shot('i99-base');
const fin = await page.evaluate(() => ({ mode: window.__game.mode, stage: window.__game.world.stage.id, lines: window.__game.interlude.linesShown.length, state: window.__game.interlude.save.interlude01 }));
console.log(JSON.stringify(fin));
console.log('errors', errors.length ? errors : 'none');
await browser.close();
process.exit(fin.mode === 'play' && fin.stage === 'hideoutBase' && fin.lines === 52 && taken.has('scanner') && !errors.length ? 0 : 1);
