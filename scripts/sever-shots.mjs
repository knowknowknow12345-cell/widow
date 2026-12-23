// Sword kills in real Chromium (dist build), real X presses: a strip of moments per enemy type.
//   npm run build && node scripts/sever-shots.mjs [outDir]
// Dev entry only (nothing is saved). An enemy is placed in front of Widow with 1 HP, AI stopped.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4804, OUT = process.argv[2] || 'screenshots/sever';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const errors = [];
async function strip(url, kinds) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/${url}`);
  await page.waitForFunction(() => window.__game?.loop.running && window.__game.world);
  await page.locator('canvas').first().focus();
  await page.waitForTimeout(1200);
  for (const kind of kinds) {
    const ok = await page.evaluate((k) => {
      const w = window.__game.world, p = w.player;
      w.flags.aiStop = true; w.flags.god = true;
      const e = w.enemies.find((x) => x.def.kind === k && !x.down) ;
      if (!e) return false;
      for (const o of w.enemies) if (o !== e && Math.abs(o.cx - e.cx) < 200 && !o.def.boss) o.box.x += 700;
      if (e.def.flying) { const g = w.enemies.find((x) => x.def.kind === 'elite'); e.box.x = g.box.x - 60; e.box.y = g.feetY - 80; }
      p.box.x = e.cx - 58; p.box.y = (e.def.flying ? e.box.y + 80 : e.feetY) - p.box.h; p.facing = 1; p.vel.set(0, 0); e.facing = -1; e.hp = 1;
      window.__sv = e;
      return true;
    }, kind);
    if (!ok) { console.log('no', kind, 'here'); continue; }
    await page.waitForTimeout(700);
    await page.keyboard.press('x');
    await page.waitForFunction(() => window.__sv.severed, null, { timeout: 4000 });
    // stop the loop and step ticks by hand, so every shot is an exact moment
    const names = [0, 5, 12, 22, 40, 90];
    await page.evaluate(() => window.__game.loop.stop());
    for (const t of names) {
      await page.evaluate((n) => {
        const g = window.__game;
        for (let i = 0; i < 200 && window.__sv.severed.ticks < n; i++) g.tick();
        g.render(1);
      }, t);
      await page.locator('#stage-wrap').screenshot({ path: `${OUT}/${kind}-${String(t).padStart(2, '0')}.png` });
    }
    await page.evaluate(() => window.__game.loop.start());
    console.log('shot', kind);
  }
  await page.close();
}
// The opening: the doctor loses only his head (real opening, Enter on waiting lines)
async function doctor() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${PORT}/?stage=raid4`);
  await page.waitForFunction(() => window.__game?.loop.running && window.__game.raid);
  await page.locator('canvas').first().focus();
  await page.evaluate(() => { // freeze on the exact tick of the cut
    const g = window.__game, tick = g.tick.bind(g);
    g.tick = () => { if (!window.__hold) tick(); if (!window.__sv && g.raid.doctor?.severed) { window.__sv = g.raid.doctor; window.__hold = true; } };
    window.__step = tick;
  });
  for (let i = 0; i < 400 && !(await page.evaluate(() => !!window.__sv)); i++) {
    if (await page.evaluate(() => window.__game.raid.dialogue.view.waiting)) await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
  }
  for (const t of [0, 5, 12, 22, 40, 90]) {
    await page.evaluate((n) => { for (let i = 0; i < 200 && window.__sv.severed.ticks < n; i++) window.__step(); }, t);
    await page.waitForTimeout(80);
    await page.locator('#stage-wrap').screenshot({ path: `${OUT}/doctor-${String(t).padStart(2, '0')}.png` });
  }
  // a continued save: the wrecked lab with the head already on the floor
  await page.goto(`http://127.0.0.1:${PORT}/?stage=raid4&from=lab`);
  await page.waitForFunction(() => window.__game?.loop.running && window.__game.raid);
  await page.waitForTimeout(1200);
  await page.locator('#stage-wrap').screenshot({ path: `${OUT}/doctor-continue.png` });
  console.log('shot doctor');
  await page.close();
}
await Promise.all([
  doctor(),
  strip('?stage=raid4&from=L4', ['guard', 'guardRanged', 'guardElite']),
  strip('?stage=test', ['melee', 'flyer', 'ranged', 'elite']),
]);
console.log('page errors', errors.length, errors.slice(0, 5));
await browser.close();
process.exit(errors.length ? 1 : 0);
