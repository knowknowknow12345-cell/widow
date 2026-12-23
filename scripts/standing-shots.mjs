// Standing illustration check in real Chromium (dist build), keyboard only:
//   npm run build && node scripts/standing-shots.mjs [outDir] [id]
// Uses the temporary dev entry ?stage=raid4&from=lab&talk=<id> (never saves).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4811, OUT = process.argv[2] || 'screenshots/standing', ID = process.argv[3] || 'han_soyul';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function open(w, h, extra = '', dpr = 1) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/?stage=raid4&from=lab&talk=${ID}${extra}`);
  await page.waitForFunction(() => window.__game?.loop.running && window.__game.raid);
  await page.locator('canvas').first().focus();
  return page;
}
const st = (p) => p.evaluate(() => { const g = window.__game, d = g.raid.dialogue, s = g.renderer.storyR.portrait; return { drawn: s.drawn, shown: s.standing.shown, w: d.view.waiting, box: d.view.box, ui: g.screen.ui.width, y: Math.round(g.world.player.pos?.y ?? 0) }; });
const waiting = (p) => p.waitForFunction(() => window.__game.raid.dialogue.view.waiting, null, { timeout: 20000 });
const wrap = (p) => p.locator('#stage-wrap');
const p = await open(1920, 1080);
for (let i = 0; i < 5; i++) {
  await waiting(p); await sleep(450);
  console.log(i, JSON.stringify(await st(p)));
  await wrap(p).screenshot({ path: `${OUT}/line${i}.png` });
  await p.keyboard.press('Enter');
  if (i === 1) for (let k = 0; k < 6; k++) { await wrap(p).screenshot({ path: `${OUT}/swap${k}.png` }); }
  await sleep(120);
}
await sleep(900);
console.log('after', JSON.stringify(await st(p)));
await wrap(p).screenshot({ path: `${OUT}/after.png` });
await p.keyboard.down('ArrowRight'); await sleep(400); await p.keyboard.up('ArrowRight');
console.log('player can move', await p.evaluate(() => window.__game.world.player.move), errors.length, errors.slice(0, 3));
await Promise.all([[1280, 720], [2560, 1440], [1366, 768], [1000, 900]].map(async ([w, h]) => {
  const q = await open(w, h);
  await waiting(q); await sleep(450);
  await wrap(q).screenshot({ path: `${OUT}/res-${w}x${h}.png` });
  await q.close();
}));
const s = await open(1920, 1080, `&say=${encodeURIComponent(process.env.SAY || '선배님... 정말 오랜만이에요.')}`);
await waiting(s); await sleep(450);
for (let k = 0; k < 6; k++) { await wrap(s).screenshot({ path: `${OUT}/breath${k}.png` }); await sleep(350); }
console.log('page errors', errors.length, errors.slice(0, 3));
await browser.close();
process.exit(errors.length ? 1 : 0);
