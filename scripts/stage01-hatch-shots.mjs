// STAGE 01 피드백 1: ceiling-hatch entrance of the combat-zone guards, real Chromium (dist build):
//   npm run build && node scripts/stage01-hatch-shots.mjs [outDir]
// Dev entry (?stage=raid4&from=interior, no save). Widow is placed inside a zone trigger; the world runs
// at 1/4 speed (timeScale) and a frame is captured at each step of the entrance (marker, hatch open,
// fall, landing, ready). Also reports the console errors.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4801, OUT = process.argv[2] || 'screenshots/stage01-hatch';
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
const wrap = page.locator('#stage-wrap');
const T = 16;
const zones = [['office', 'officeRoom', 619, 26], ['warehouse', 'warehouseArena', 922, 40]];
for (const [name, id, tx, row] of zones) {
  await page.evaluate(([x, y]) => {
    const w = window.__game.world;
    w.flags.infiniteHp = true;
    w.timeScale = 0.25;
    w.respawnAt(x, y);
    w.camera.snapTo(w.player.cx, w.player.cy);
  }, [tx * T + 8, row * T]);
  const seen = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 30000) {
    const st = await page.evaluate((id) => {
      const z = window.__game.world.gimmicks.zone(id);
      if (!z) return 'none';
      if (z.state !== 'locked') return z.state;
      const d = z.drops[0];
      if (!d) return 'locked';
      if (d.phase === 'warn') return d.hatch.k > 0.6 ? 'open' : 'marker';
      if (d.phase === 'fall') { const e = d.enemy; return e && e.box.y + e.box.h < d.landY - 50 ? 'fall' : 'fall2'; }
      return d.phase;
    }, id);
    if (['marker', 'open', 'fall', 'fall2', 'ready', 'done'].includes(st) && !seen.has(st)) {
      seen.add(st);
      await wrap.screenshot({ path: `${OUT}/${name}-${seen.size}-${st}.png` });
      console.log('shot', name, st);
    }
    if (seen.has('done')) break;
    await new Promise((r) => setTimeout(r, 15));
  }
  await new Promise((r) => setTimeout(r, 1500));
  await wrap.screenshot({ path: `${OUT}/${name}-7-all.png` });
  // second wave (2차 피드백): down the first three, capture the next drops from the insertion passage
  await page.evaluate((id) => {
    const w = window.__game.world, z = w.gimmicks.zone(id);
    for (const e of w.enemyMgr.groupMembers(z.spec.group)) { e.hp = 0; e.incapacitate(); }
  }, id);
  const t1 = Date.now();
  while (Date.now() - t1 < 8000) {
    const st = await page.evaluate((id) => {
      const z = window.__game.world.gimmicks.zone(id);
      return z.wave === 1 && z.drops.some((d) => d.phase === 'fall') ? 'fall' : '';
    }, id);
    if (st) { await wrap.screenshot({ path: `${OUT}/${name}-8-wave2-fall.png` }); break; }
    await new Promise((r) => setTimeout(r, 15));
  }
  await new Promise((r) => setTimeout(r, 3500));
  await wrap.screenshot({ path: `${OUT}/${name}-9-wave2.png` });
  await page.evaluate(() => { window.__game.world.timeScale = 1; });
}
console.log(errors.length ? `errors:\n${errors.join('\n')}` : 'no console errors');
await browser.close();
process.exit(0);
