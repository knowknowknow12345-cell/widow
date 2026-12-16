// Sword hitboxes vs slash effects in a real Chromium (dist build): node scripts/hitbox-shots.mjs [outDir]
// Freezes each attack on its last hit frame with the hitbox / effect debug overlay on.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4795, OUT = process.argv[2] || 'screenshots/hitbox';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForFunction(() => window.__game && window.__game.world.time.frame > 30);
await page.evaluate(() => { const w = window.__game.world; w.flags.showHitboxes = true; w.flags.showSlashFx = true; w.flags.aiStop = true; });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await sleep(80);
  const box = await page.evaluate(() => {
    const c = document.querySelector('canvas').getBoundingClientRect();
    const w = window.__game.world, cam = w.camera, p = w.player;
    const k = c.width / cam.viewW;
    return { x: c.x + (p.cx - cam.x) * k - 120 * k, y: c.y + (p.cy - cam.y) * k - 120 * k, w: 280 * k, h: 190 * k };
  });
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: box.x, y: box.y, width: box.w, height: box.h } });
};
const reset = () => page.evaluate(() => { const w = window.__game.world; w.time.paused = false; w.timeScale = 1; w.teleport('A'); w.fx.clear(); w.combat.cancel(); });
// freeze when attack `id` is on its last active frame
const freezeOn = (id) => page.evaluate((aid) => new Promise((ok) => {
  const t0 = performance.now();
  const tick = () => {
    const w = window.__game.world, c = w.combat, a = c.attack;
    if (a && a.id === aid && c.frame >= a.startup + a.active - 1) { w.timeScale = 0; ok(true); return; }
    if (performance.now() - t0 > 8000) { ok(false); return; }
    requestAnimationFrame(tick);
  };
  tick();
}), id);
const log = [];
async function attack(id, keysDown, presses) {
  await reset(); await sleep(400);
  await page.evaluate(() => { window.__game.world.timeScale = 0.15; });
  const p = freezeOn(id);
  for (const k of keysDown) await page.keyboard.down(k);
  for (const k of presses) { await page.keyboard.press(k); await sleep(700); }
  const ok = await p;
  for (const k of keysDown) await page.keyboard.up(k);
  await shot(id); log.push([id, ok]);
}
await attack('sword1', [], ['x']);
await attack('sword2', [], ['x', 'x']);
await attack('sword3', [], ['x', 'x', 'x', 'x']);
await attack('swordWalk', ['ArrowRight'], ['x']);
await attack('swordDashAttack', ['ArrowRight', 'c'], ['x']);
for (const l of log) console.log(...l);
await browser.close();
server.kill();
