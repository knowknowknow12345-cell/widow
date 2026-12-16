// Bind bomb blast screenshots in a real Chromium (dist build): node scripts/bomb-shots.mjs [outDir]
// Zone E (enemies, AI stopped): throw a bomb at the enemies and freeze on blast frames.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4794, OUT = process.argv[2] || 'screenshots/bomb';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForFunction(() => window.__game && window.__game.world.time.frame > 30);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const shot = async (name, cx, cy) => {
  await sleep(80);
  const box = await page.evaluate(([x, y]) => {
    const c = document.querySelector('canvas').getBoundingClientRect();
    const w = window.__game.world, cam = w.camera;
    const k = c.width / cam.viewW;
    return { x: c.x + (x - cam.x) * k - 130 * k, y: c.y + (y - cam.y) * k - 110 * k, w: 260 * k, h: 170 * k };
  }, [cx, cy]);
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: box.x, y: box.y, width: box.w, height: box.h } });
};
async function blastAt(frame, name) {
  await page.evaluate(() => {
    const w = window.__game.world;
    w.time.paused = false; w.timeScale = 1;
    w.teleport('E');
    w.resetEnemies(); w.flags.aiStop = true; w.fx.clear();
    w.player.placeAt(442 * 16 - 150, 70 * 16); w.player.vel.set(0, 0); w.player.facing = 1;
    while (w.combat.weapon !== 'bind') w.combat.switchWeapon(1);
  });
  await sleep(300);
  await page.evaluate(() => { window.__game.world.timeScale = 0.1; });
  await page.keyboard.press('x');
  let got = null;
  for (let i = 0; i < 3000 && !got; i++) {
    got = await page.evaluate((f) => {
      const w = window.__game.world, b = w.combatSys.blasts[0];
      if (b && b.frame >= f) { w.timeScale = 0; return { frame: b.frame, x: b.x, y: b.y, r: b.radius, bound: b.bound.length, state: b.state, active: w.combatSys.bombsActive }; }
      return null;
    }, frame);
    if (!got) await sleep(4);
  }
  if (got) await shot(name, got.x, got.y);
  log.push([name, JSON.stringify(got)]);
}
for (const f of [0, 2, 4, 7]) await blastAt(f, `blast_f${String(f + 1).padStart(2, '0')}`);
await blastAt(14, 'blast_binding');
for (const l of log) console.log(...l);
await browser.close();
server.kill();
