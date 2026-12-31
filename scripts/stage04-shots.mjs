// STAGE 04 (지하 생명공학 연구소) in real Chromium (dist build), one picture per place, everything alive around her:
//   npm run build && node scripts/stage04-shots.mjs [outDir] [place prefix,... | opening | parts] [scale] [ticks]
// `opening`: the scene of the control room, real keys, one picture per line. `parts`: 팬텀 and 등딱지 at work.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = Number(process.env.PORT || 4844), OUT = process.argv[2] || 'screenshots/stage04', want = (process.argv[3] || '').split(',').filter(Boolean), SCALE = Number(process.argv[4] || 1), TICKS = Number(process.argv[5] || 40);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });

/** Tile x, floor row as written in BiolabStage. */
const PLACES = {
  '01-in': [14, 40], '01-gate': [34, 40], '01-post': [60, 40], '01-shaft': [85, 48], '01-low': [100, 66],
  '02-in': [122, 66], '02-glass': [146, 66], '02-up': [162, 60], '02-end': [184, 66],
  '03-in': [208, 66], '03-mid': [243, 66], '03-end': [282, 57],
  '04-sensor': [310, 66], '04-arm': [334, 66], '04-theatre': [357, 66],
  '05-in': [383, 66], '05-low': [402, 66], '05-shaft': [418, 59], '05-hole': [439, 45], '05-gate': [457, 34],
  '06-in': [479, 45], '06-mid': [497, 50], '06-tank': [512, 58], '06-high': [526, 44], '06-end': [546, 58],
  '07-in': [570, 54], '07-hall': [598, 58], '07-gate': [576, 36], '07-low': [606, 36], '07-shaft': [641, 36], '07-pit': [617, 16], '07-end': [586, 11], '07-item': [569, 5],
  '08-in': [650, 72], '08-mid': [682, 63], '08-gate': [699, 72], '08-wing': [630, 72], '08-a': [650, 98], '08-b': [702, 98], '08-c': [712, 132], '08-d': [662, 132], '08-item': [627, 132],
  '09-in': [722, 72], '09-hall': [748, 72], '09-store': [784, 52], '09-foot': [797, 72], '09-low': [797, 96], '09-pit': [817, 106], '09-core': [810, 83],
  '10-in': [824, 72], '10-mid': [846, 72], '10-end': [870, 72], '11-in': [892, 72], '11-window': [911, 72], '11-door': [925, 72],
};
const browser = await chromium.launch(), errors = [];
const names = Object.keys(PLACES).filter((n) => !want.length || want.some((q) => n.startsWith(q)));
const open = async (query) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SCALE });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/${query}`);
  await page.waitForFunction(() => window.__game?.loop.running); await page.waitForTimeout(1500);
  await page.evaluate(() => window.__game.loop.stop()); await page.locator('canvas').first().focus();
  const run = (n) => page.evaluate((c) => { const g = window.__game; for (let i = 0; i < c; i++) g.tick(); g.render(1); }, n);
  return { page, run, key: async (k) => { await page.keyboard.down(k); await run(1); await page.keyboard.up(k); await run(1); }, shot: async (n) => { await run(0); await page.locator('#stage-wrap').screenshot({ path: `${OUT}/${n}.png` }); } };
};
if (!want.length || want.includes('opening')) {
  const p = await open('?stage=stage04'), st = () => p.page.evaluate(() => { const d = window.__game.route, v = d.dialogue.view; return { phase: d.phase, place: d.opening?.place, box: v.box, text: v.text, all: v.shown >= v.text.length, doors: d.opening?.doors.filter((k) => k > 0.5).length }; });
  let last = '', n = 0, cells = 0;
  for (let i = 0; i < 700; i++) {
    const s = await st();
    if (s.phase !== 'opening') break;
    if (s.box > 0.9 && s.all && s.text && s.text !== last) { last = s.text; await p.run(20); await p.shot(`open-${String(n++).padStart(2, '0')}`); await p.key('Enter'); }
    else if (s.place === 'cells' && s.doors >= [1, 3, 5][cells]) { await p.run(cells === 2 ? 70 : 4); await p.shot(`open-cells-${cells++}`); }
    else await p.run(6);
  }
  await p.run(150); await p.shot('open-title'); console.log(n, 'lines,', cells, 'pictures of the cells; then:', (await st()).phase);
  if (n !== 10 || cells !== 3) errors.push(`opening: ${n} lines, ${cells} cells`);
}
for (const part of !want.length || want.includes('parts') ? ['phantom', 'carapace'] : []) { // one at a time: both together ask for a capacity of 8
  const p = await open(`?stage=stage04&from=implant&parts=${part}`); await p.run(260);
  await p.page.evaluate(() => { window.__game.world.enemyMgr.list.length = 0; });
  if (part === 'phantom') { await p.page.keyboard.down('ArrowLeft'); await p.run(2); await p.page.keyboard.down('c'); await p.run(9); await p.shot('parts-phantom'); continue; }
  await p.shot('parts-shell');
  const hit = (behind) => p.page.evaluate((k) => { const w = window.__game.world, q = w.player, hp = q.hp, at = { x: q.cx + (k ? -1 : 1) * q.facing * 10, y: q.cy }; const r = w.combatSys.hurtPlayer(20, q.cx + (k ? -1 : 1) * q.facing * 60, { at }); return `${r} ${hp} -> ${q.hp}`; }, behind);
  const back = await hit(true); await p.run(2); await p.shot('parts-guard'); await p.run(120); const front = await hit(false);
  console.log('등딱지: from behind', back, ', from the front', front); if (!back.startsWith('guarded') || front.startsWith('guarded')) errors.push('carapace');
}
await Promise.all([0, 1, 2].map(async (lane) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SCALE });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/?stage=stage04&from=analysis`);
  await page.waitForFunction(() => window.__game?.loop.running);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__game; g.loop.stop(); g.world.flags.infiniteHp = true; for (let i = 0; i < 300; i++) g.tick(); });
  for (const n of names.filter((_, i) => i % 3 === lane)) {
    const [x, r] = PLACES[n];
    await page.evaluate(() => { for (const q of window.__game.world.gimmicks.atItems) q.taken = true; }); // no card over the picture
    await page.evaluate(([tx, row, k]) => { const g = window.__game, w = g.world; w.player.reset(tx * 16, (row + 20) * 16, w.tuning); w.camera.snapTo(w.player.cx, w.player.cy); for (let i = 0; i < k; i++) g.tick(); g.render(1); }, [x, r, TICKS]);
    await page.waitForTimeout(120);
    await page.evaluate(() => window.__game.render(1));
    await page.locator('#stage-wrap').screenshot({ path: `${OUT}/${n}.png` });
  }
}));
await browser.close();
console.log(names.length, 'places', errors.length ? [...new Set(errors)] : 'no errors');
process.exit(errors.length ? 1 : 0);
