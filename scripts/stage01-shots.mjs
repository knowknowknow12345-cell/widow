// STAGE 01 (승사전자) zone views, real Chromium (dist build):
//   npm run build && node scripts/stage01-shots.mjs [outDir] [spots]
// Enters with the dev entry (?stage=raid4&from=interior, no save), then places Widow at fixed spots and
// captures the screen (pixel canvas + hi-res UI). `spots` = comma list of names (default: all).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4799, OUT = process.argv[2] || 'screenshots/stage01';
const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/?stage=raid4&from=interior`);
await page.waitForFunction(() => window.__game && window.__game.loop.running && window.__game.raid);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrap = page.locator('#stage-wrap');
const T = 16;
// [name, tileX, floorRow, waitMs, setup]
const spots = [
  ['01-bulkhead', 546, 26, 900],
  ['02-office', 580, 26, 600],
  ['03-office-room', 624, 26, 400, 'freeze'],
  ['04-corridor', 664, 26, 400],
  ['05-production-belts', 712, 40, 700],
  ['06-production-crushers', 752, 40, 1600],
  ['07-production-combined', 788, 40, 1300],
  ['08-warehouse-lift', 836, 40, 900],
  ['09-warehouse-pit', 872, 26, 900],
  ['09b-warehouse-pit-floor', 874, 40, 300],
  ['10-warehouse-tower', 912, 20, 600],
  ['11-power-strips', 966, 40, 1800],
  ['12-power-emitters', 998, 40, 1700],
  ['13-power-shaft', 1016, 40, 1500],
  ['14-research', 1078, 24, 1600],
  ['15-research-pit', 1100, 24, 900],
  ['16-research-end', 1150, 24, 900],
  ['17-hangar', 1180, 24, 900],
  ['18-executive', 1226, 24, 600],
  ['19-dataroom', 1270, 24, 600],
];
for (const [name, tx, row, wait, setup] of spots) {
  if (only && !only.has(name)) continue;
  await page.evaluate(([x, y, setup]) => {
    const w = window.__game.world;
    w.flags.infiniteHp = true;
    w.flags.aiStop = setup === 'freeze';
    w.respawnAt(x, y);
    w.camera.snapTo(w.player.cx, w.player.cy);
  }, [tx * T + 8, row * T, setup ?? '']);
  await sleep(wait);
  await wrap.screenshot({ path: `${OUT}/${name}.png` });
  console.log('shot', name);
}
console.log('errors', errors.length ? errors : 'none');
await browser.close();
server.kill('SIGKILL');
process.exit(0);
