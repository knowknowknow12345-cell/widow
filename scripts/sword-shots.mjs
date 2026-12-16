// Thread sword sprite in every sword attack, real Chromium (dist build):
//   npm run build && node scripts/sword-shots.mjs [outDir] [debug]
// Each attack is frozen at: forming (frame 1), impact (startup), last hit frame, unravelling (end).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4796, OUT = process.argv[2] || 'screenshots/sword', DEBUG = process.argv[3] === 'debug';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForFunction(() => window.__game && window.__game.world.time.frame > 30);
await page.evaluate((dbg) => { const w = window.__game.world; w.flags.aiStop = true; w.flags.showHitboxes = dbg; }, DEBUG);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  await sleep(90);
  const box = await page.evaluate(() => {
    const c = document.querySelector('canvas').getBoundingClientRect();
    const w = window.__game.world, cam = w.camera, p = w.player;
    const k = c.width / cam.viewW;
    return { x: c.x + (p.cx - cam.x) * k - 110 * k, y: c.y + (p.cy - cam.y) * k - 110 * k, w: 220 * k, h: 170 * k };
  });
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: box.x, y: box.y, width: box.w, height: box.h } });
};
const reset = (zone) => page.evaluate((z) => { const w = window.__game.world; w.time.paused = false; w.timeScale = 1; w.teleport(z); w.fx.clear(); w.combat.cancel(); }, zone);
// freeze when attack `id` reaches frame `which` (number, or 'impact' | 'last' | 'end')
const freezeOn = (id, which) => page.evaluate(([aid, wh]) => new Promise((ok) => {
  const t0 = performance.now();
  const tick = () => {
    const w = window.__game.world, c = w.combat, a = c.attack;
    if (a && a.id === aid) {
      const total = a.startup + a.active + a.recovery;
      const f = wh === 'impact' ? a.startup : wh === 'last' ? a.startup + a.active - 1 : wh === 'end' ? total - 2 : wh;
      if (c.frame >= f) { w.timeScale = 0; ok(c.frame); return; }
    }
    if (performance.now() - t0 > 25000) { ok(-1); return; }
    requestAnimationFrame(tick);
  };
  tick();
}), [id, which]);
const log = [];
async function attack(id, zone, setup, keysDown, presses, whiches, tag = id) {
  for (const wh of whiches) {
    await reset(zone); await sleep(350);
    if (setup) await page.evaluate(setup);
    await sleep(120);
    await page.evaluate(() => { window.__game.world.timeScale = 0.12; });
    const p = freezeOn(id, wh);
    for (const k of keysDown) await page.keyboard.down(k);
    for (const k of presses) {
      if (k.startsWith('hold:')) { const [, key, ms] = k.split(':'); await page.keyboard.down(key); await sleep(+ms); await page.keyboard.up(key); }
      else { await page.keyboard.press(k); }
      await sleep(900);
    }
    const f = await p;
    for (const k of keysDown) await page.keyboard.up(k);
    const vis = await page.evaluate(() => window.__game.renderer?.swordR?.visual ?? null).catch(() => null);
    await shot(`${tag}_${wh}`); log.push([tag, wh, f, vis ? `${vis.phase} ${vis.reveal.toFixed(2)}` : '']);
  }
}
const W = [1, 'impact', 'last', 'end'];
if (!process.env.ONLY_WALL) {
await attack('sword1', 'A', null, [], ['x'], W);
await attack('sword2', 'A', null, [], ['x', 'x'], W);
await attack('sword3', 'A', null, [], ['x', 'x', 'x', 'x'], W);
await attack('swordWalk', 'A', null, ['ArrowRight'], ['x'], ['impact', 'end']);
await attack('swordDashAttack', 'A', null, ['ArrowRight', 'c'], ['x'], ['impact', 'last']);
await attack('swordCharge', 'A', null, [], ['hold:x:9000'], [2, 'impact', 'last', 'end']);
// facing left: turn first, then a standing combo
async function left(id, n, wh) {
  await reset('A'); await sleep(300);
  await page.keyboard.press('ArrowLeft'); await sleep(200);
  await page.evaluate(() => { window.__game.world.timeScale = 0.12; });
  const p = freezeOn(id, wh);
  for (let i = 0; i < n; i++) { await page.keyboard.press('x'); await sleep(900); }
  const f = await p; await shot(`left_${id}_${wh}`); log.push(['left ' + id, wh, f]);
}
await left('sword1', 1, 'impact');
await left('sword3', 4, 'impact');
}
// on a wall: the wall slash (swordAir, the upper-body slash, not the spin)
async function wall(wh, ceiling = false) {
  await reset('I'); await sleep(200);
  await page.evaluate((cx) => { const w = window.__game.world; w.player.placeAt(cx * 16, 70 * 16); w.player.vel.set(0, 0); w.thread.reset(); }, ceiling ? 890 : 866.5);
  await sleep(150);
  const dir = ceiling ? 'ArrowUp' : 'ArrowRight', state = ceiling ? 'ceilingCling' : 'wallCling';
  await page.keyboard.down(dir); await page.keyboard.down('KeyZ');
  await page.waitForFunction((st) => window.__game.world.player.move === st, state, { timeout: 3000 }).catch(() => {});
  await page.keyboard.up('KeyZ'); await page.keyboard.up(dir); await sleep(150);
  await page.evaluate(() => { window.__game.world.timeScale = 0.12; });
  const p = freezeOn('swordAir', wh);
  await page.keyboard.press('x');
  const f = await p; await shot(`${ceiling ? 'ceiling' : 'wall'}_swordAir_${wh}`); log.push([ceiling ? 'ceiling' : 'wall', wh, f]);
}
await wall('impact');
await wall('end');
await wall('impact', true);


for (const l of log) console.log(...l);
await browser.close();
server.kill();
