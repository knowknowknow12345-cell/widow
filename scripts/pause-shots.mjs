// ESC → WEAPONS with real keys (dist build): npm run build && node scripts/pause-shots.mjs [outDir]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4798, OUT = process.argv[2] || 'screenshots/pause';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('ERR', e.message));
const key = async (k) => { await page.keyboard.press(k, { delay: 50 }); await page.waitForTimeout(160); };
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
for (const [name, url] of [['base', '?stage=base'], ['test', '?stage=test']]) {
  await page.goto(`http://127.0.0.1:${PORT}/${url}`);
  await page.waitForFunction(() => window.__game?.world?.time.frame > 60);
  await page.waitForTimeout(name === 'base' ? 3500 : 400);
  await key('Escape'); await shot(`${name}-1pause`);
  await key('ArrowDown'); await key('z'); await shot(`${name}-2weapons`);
  await key('ArrowDown'); await key('z'); await shot(`${name}-3spear`);
  await key('ArrowDown'); await key('ArrowDown'); await key('z'); await shot(`${name}-4gun`);
  await key('Escape'); await key('Escape'); await page.waitForTimeout(150);
  console.log(name, await page.evaluate(() => { const g = window.__game, w = g.world; return JSON.stringify({ paused: w.time.paused, menu: !!g.pauseMenu, move: w.player.move, slots: w.combat.slots }); }));
}
await browser.close();
process.exit(0);
