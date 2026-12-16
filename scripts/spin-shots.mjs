// Wire spin slash screenshots in a real Chromium (dist build): node scripts/spin-shots.mjs [outDir] [debug]
// Wires to an enemy in zone E and freezes the game (timeScale 0) on each spin frame.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4793, OUT = process.argv[2] || 'screenshots/spin';
mkdirSync(OUT, { recursive: true });
const debug = process.argv[3] === 'debug';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForFunction(() => window.__game && window.__game.world.time.frame > 30);
await page.evaluate((dbg) => { const w = window.__game.world; w.flags.showSlashFx = dbg; w.flags.showHitboxes = dbg; w.flags.aiStop = true; }, debug);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await sleep(80);
  const box = await page.evaluate(() => {
    const c = document.querySelector('canvas').getBoundingClientRect();
    const w = window.__game.world, cam = w.camera, p = w.player;
    const k = c.width / cam.viewW;
    const sx = c.x + (p.cx - cam.x) * k, sy = c.y + (p.cy - cam.y) * k;
    return { x: sx - 100 * k, y: sy - 100 * k, w: 200 * k, h: 200 * k };
  });
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: box.x, y: box.y, width: box.w, height: box.h } });
};
const log = [];
async function spinAt(frame, left = false) {
  await page.evaluate(([l]) => {
    const w = window.__game.world;
    w.time.paused = false; w.timeScale = 1;
    w.teleport('E');
    w.player.placeAt(l ? 442 * 16 + 170 : 442 * 16 - 170, 70 * 16); w.player.vel.set(0, 0);
    w.thread.reset(); w.thread.cooldown = 0; w.fx.clear();
    w.resetEnemies(); w.flags.aiStop = true;
  }, [left]);
  await sleep(300);
  await page.keyboard.press(left ? 'ArrowLeft' : 'ArrowRight');
  await sleep(80);
  await page.evaluate(() => { window.__game.world.timeScale = 0.06; });
  await page.keyboard.press('KeyV');
  let got = null;
  for (let i = 0; i < 2000 && !got; i++) {
    got = await page.evaluate((f) => {
      const w = window.__game.world, th = w.thread;
      if (th.phase === 'spin' && th.spinFrame >= f) {
        w.timeScale = 0;
        const s = w.fx.sprites.find((x) => x.kind === 'spin_slash');
        return { spinFrame: th.spinFrame, fx: s ? w.fx.spriteFrame(s) : null, cx: w.player.cx, cy: w.player.cy, sx: s && s.x, sy: s && s.y, hit: th.spinHitActive, move: w.player.move };
      }
      return null;
    }, frame);
    if (!got) await sleep(4);
  }
  return got;
}
for (let f = 0; f < 10; f++) {
  const r = await spinAt(f);
  await shot(`spin_f${String(f + 1).padStart(2, '0')}`);
  log.push(['R', f + 1, JSON.stringify(r)]);
}
for (const f of [1, 4]) {
  const r = await spinAt(f, true);
  await shot(`spinL_f${String(f + 1).padStart(2, '0')}`);
  log.push(['L', f + 1, JSON.stringify(r)]);
}
// right after the spin: the jointed character is back, nothing of the spin is left
{
  await spinAt(9);
  await page.evaluate(() => { window.__game.world.timeScale = 0.06; });
  for (let i = 0; i < 1000; i++) { const done = await page.evaluate(() => { const w = window.__game.world; if (w.thread.phase !== 'spin') { w.timeScale = 0; return true; } return false; }); if (done) break; await sleep(4); }
  const st = await page.evaluate(() => { const w = window.__game.world; return { move: w.player.move, spinFx: w.fx.sprites.filter((s) => s.kind === 'spin_slash').length }; });
  await shot('spin_after');
  log.push(['after', JSON.stringify(st)]);
}
// sword air attack = the same spin (jump, X in the air), frozen on spin frames
async function airSpinAt(frame) {
  await page.evaluate(() => {
    const w = window.__game.world;
    w.time.paused = false; w.timeScale = 1;
    w.teleport('E');
    w.player.placeAt(442 * 16 - 60, 70 * 16); w.player.vel.set(0, 0);
    w.thread.reset(); w.fx.clear(); w.resetEnemies(); w.flags.aiStop = true;
  });
  await sleep(300);
  await page.keyboard.down('z'); await sleep(90);
  await page.evaluate(() => { window.__game.world.timeScale = 0.06; });
  await page.keyboard.press('x');
  let got = null;
  for (let i = 0; i < 2000 && !got; i++) {
    got = await page.evaluate((f) => {
      const w = window.__game.world, c = w.combat;
      const k = c.spinAttackFrames;
      if (k !== null && k >= f) {
        w.timeScale = 0;
        const s = w.fx.sprites.find((x) => x.kind === 'spin_slash');
        return { attack: c.attack.id, frame: k, fx: s ? w.fx.spriteFrame(s) : null, grounded: w.player.grounded };
      }
      return null;
    }, frame);
    if (!got) await sleep(4);
  }
  await page.keyboard.up('z');
  return got;
}
for (const f of [0, 2, 4, 7]) {
  const r = await airSpinAt(f);
  await shot(`air_f${String(f + 1).padStart(2, '0')}`);
  log.push(['air', f + 1, JSON.stringify(r)]);
}
for (const l of log) console.log(...l);
await browser.close();
server.kill();
