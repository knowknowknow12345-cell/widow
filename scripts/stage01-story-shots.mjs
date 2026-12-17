// STAGE 01 story scenes in real Chromium (dist build), driven with real key presses:
//   npm run build && node scripts/stage01-story-shots.mjs [outDir] [scenes]
// scenes: boss,chief,data (default all). Uses the dev entry ?stage=raid4&from=<zone>&s1=... (never saves).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4801, OUT = process.argv[2] || 'screenshots/stage01-story';
const only = new Set((process.argv[3] || 'boss,chief,data').split(','));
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
  const g = window.__game, d = g.raid, s = d.s1, v = d.dialogue.view, p = g.world.player;
  return { full: v.shown >= v.text.length, boss: s.boss, doc: s.doc && s.doc.step, clear: !!s.clear, waiting: v.waiting, text: v.text, box: v.box, cut: d.cutscene, x: p.cx, zone: g.world.zone.id, mode: g.finishedMode ?? g.mode };
});
/** Wait (pressing Enter on waiting lines) until cond(state) holds; shoot when a new line is fully shown. */
async function play(cond, max = 40000, onLine = null) {
  const t0 = Date.now();
  let last = '', pressed = '';
  while (Date.now() - t0 < max) {
    const s = await state();
    if (cond(s)) return s;
    if (s.box >= 1 && s.full && s.text && s.text !== last) { last = s.text; if (onLine) await onLine(s.text); }
    if (s.waiting && s.text !== pressed) { pressed = s.text; await page.keyboard.press('Enter'); }
    await sleep(60);
  }
  throw new Error('timeout ' + JSON.stringify(await state()));
}
async function open(query) {
  await page.goto(`http://127.0.0.1:${PORT}/?stage=raid4&${query}`);
  await page.waitForFunction(() => window.__game && window.__game.loop.running && window.__game.raid);
  await page.locator('canvas').first().focus();
  await sleep(1200);
}

if (only.has('boss')) {
  await open('from=research&s1=beacon=preBoss');
  await page.evaluate(() => { window.__game.world.flags.infiniteHp = true; });
  await shot('b01-preboss-checkpoint');
  await page.keyboard.down('ArrowRight');
  await play((s) => s.boss === 'intro');
  await page.keyboard.up('ArrowRight');
  await sleep(700); await shot('b02-intro-doors-alarm');
  await sleep(1300); await shot('b03-intro-boot');
  let n = 0;
  await play((s) => s.boss === 'fight' && !s.cut, 40000, async () => { await shot(`b04-intro-line${++n}`); });
  await sleep(500); await shot('b05-fight-bar');
  // fight a little: run, jump, attack
  for (let i = 0; i < 14; i++) {
    await page.keyboard.down(i % 4 < 2 ? 'ArrowRight' : 'ArrowLeft');
    await page.keyboard.press('KeyX');
    await sleep(220);
    await page.keyboard.up('ArrowRight'); await page.keyboard.up('ArrowLeft');
    if (i === 5 || i === 11) await shot(`b06-fight-${i}`);
  }
  await page.evaluate(() => { const b = window.__game.raid.s1.bossEnemy; b.hp = Math.floor(b.def.hp * 0.45); });
  await sleep(1600); await shot('b07-phase2');
  for (let i = 0; i < 6; i++) { await sleep(900); await shot(`b08-phase2-${i}`); }
  await page.evaluate(() => { const b = window.__game.raid.s1.bossEnemy; b.hp = 1; });
  await page.evaluate(() => { const g = window.__game, b = g.raid.s1.bossEnemy; b.hp = 0; b.incapacitate(); });
  await sleep(500); await shot('b09-defeat-overload');
  await sleep(1200); await shot('b10-defeat-explosions');
  await sleep(1300); await shot('b11-defeat-collapse');
  await play((s) => s.boss === 'done' && !s.cut);
  await sleep(600); await shot('b12-after-boss');
}

if (only.has('chief')) {
  await open('from=hangar&s1=beacon=postBoss,bossDefeated');
  await shot('c01-hangar-wreck');
  await page.keyboard.down('ArrowRight');
  await play((s) => s.cut);
  await page.keyboard.up('ArrowRight');
  await sleep(900); await shot('c02-chief-backs-away');
  for (let i = 0; i < 4; i++) { await sleep(300); await shot(`c02b-slow-walk-${i}`); }
  await sleep(600); await shot('c03-widow-approaches');
  let n = 0;
  await play((s) => s.box === 0 && n >= 3, 40000, async () => { await shot(`c04-line${++n}`); });
  await sleep(250); await shot('c05-snap');
  await sleep(600); await shot('c06-limp');
  await sleep(900); await shot('c07-fallen');
  for (let i = 0; i < 3; i++) { await sleep(350); await shot(`c07b-walk-to-dataroom-${i}`); }
  await play((s) => !s.cut);
  await sleep(400); await shot('c08-dataroom');
}

if (only.has('data')) {
  await open('from=dataroom&s1=beacon=postBoss,bossDefeated,chiefDead');
  const goTo = async (id) => {
    const x = await page.evaluate((id) => window.__game.raid.point(id).x, id);
    for (let i = 0; i < 80; i++) {
      const s = await state();
      if (Math.abs(s.x - x) < 8) break;
      const key = s.x < x ? 'ArrowRight' : 'ArrowLeft';
      await page.keyboard.down(key); await sleep(40); await page.keyboard.up(key);
    }
    await sleep(300);
  };
  await goTo('term1');
  await shot('d01-terminal-prompt');
  const names = { term1: 't1', term2: 't2', term3: 't3', term4: 't4' };
  for (const id of ['term1', 'term2', 'term3', 'term4']) {
    await goTo(id);
    await page.keyboard.press('Enter');
    await sleep(250); if (id === 'term1') await shot('d02-auth');
    await sleep(800); if (id === 'term1') await shot('d03-progress');
    await sleep(800); if (id === 'term1') await shot('d04-granted');
    await play((s) => s.doc === 'doc' || s.doc === 'search');
    await sleep(id === 'term4' ? 4200 : 1400);
    await shot(`d05-${names[id]}`);
    await page.keyboard.press('Enter');
    await sleep(300);
  }
  await sleep(600); await shot('d06-final-review');
  let n = 0;
  await play((s) => n >= 2 && !s.waiting && s.box === 0, 40000, async () => { await shot(`d07-ending-line${++n}`); });
  await sleep(1500); await shot('d08-ending-stays');
  await sleep(2500); await shot('d09-ending-fade');
  await play((s) => s.clear, 40000);
  await sleep(2600); await shot('d10-stage-clear');
  await page.keyboard.press('Enter');
  // STAGE 01 clear → INTERLUDE 01 (dev entry: in memory only)
  await sleep(600);
  const il = await page.evaluate(() => ({ mode: window.__game.mode, cap: window.__game.interlude && window.__game.interlude.caption.lines.join('/') }));
  console.log('after clear', JSON.stringify(il));
  if (il.mode !== 'interlude') errors.push('STAGE 01 clear did not start INTERLUDE 01: ' + JSON.stringify(il));
  await sleep(1400); await shot('d11-interlude-caption');
}

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
await browser.close();
server.kill('SIGKILL');
process.exit(errors.length ? 1 : 0);
