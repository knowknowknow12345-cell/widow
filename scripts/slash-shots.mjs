// Slash effect screenshots in a real Chromium (dist build): node scripts/slash-shots.mjs [outDir] [debug]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
import { spawn } from 'node:child_process';
const PORT = 4791, OUT = process.argv[2] || 'screenshots/slash';
mkdirSync(OUT, { recursive: true });
const debug = process.argv[3] === 'debug';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForFunction(() => window.__game && window.__game.world.time.frame > 30);
await page.evaluate((dbg) => { const w = window.__game.world; w.flags.showSlashFx = dbg; w.flags.showHitboxes = dbg; w.flags.infiniteMp = true; w.flags.aiStop = true; }, debug);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reset = async () => {
  await page.evaluate(() => { const w = window.__game.world; w.time.paused = false; w.timeScale = 1; w.teleport('A'); });
  await sleep(600);
};
const waitFx = async (kind, frame) => {
  for (let i = 0; i < 600; i++) {
    const ok = await page.evaluate(([k, f]) => { const w = window.__game.world; const s = w.fx.sprites.find((x) => x.kind === k); if (s && w.fx.spriteFrame(s) >= f) { w.timeScale = 0; return true; } return false; }, [kind, frame]);
    if (ok) return true;
    await sleep(5);
  }
  return false;
};
const shot = async (name) => {
  await sleep(80);
  // crop 260x180 world px around the player (canvas = 640x360 world px at zoom 1)
  const box = await page.evaluate(() => {
    const c = document.querySelector('canvas').getBoundingClientRect();
    const w = window.__game.world, cam = w.camera, p = w.player;
    const k = c.width / cam.viewW;
    const sx = c.x + (p.cx - cam.x) * k, sy = c.y + (p.box.y + p.box.h - cam.y) * k;
    return { x: sx - 120 * k, y: sy - 150 * k, w: 260 * k, h: 180 * k };
  });
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: box.x, y: box.y, width: box.w, height: box.h } });
};
async function attack(name, kind, frame, pre = async () => {}, keys = ['x']) {
  await reset();
  await pre();
  await page.evaluate(() => { window.__game.world.timeScale = 0.08; });
  for (const k of keys) await page.keyboard.down(k);
  await sleep(400);
  for (const k of keys) await page.keyboard.up(k);
  const ok = await waitFx(kind, frame);
  await shot(name);
  console.log(name, ok);
}
const KEY = { x: 'x', c: 'c', z: 'z', left: 'ArrowLeft' };
// combo: hit 1 at frame, then press again for 2, 3
await attack('s1_f5', 'slash_01', 4);
await attack('s1_f2', 'slash_01', 1);
await attack('s1_f8', 'slash_01', 7);
await reset();
await page.evaluate(() => { window.__game.world.timeScale = 0.15; });
for (let n = 0; n < 3; n++) { await page.keyboard.press('x'); await sleep(700); }
await sleep(10);
for (const [k, nm] of [['slash_02', 's2_f5'], ['slash_03', 's3_f5']]) {
  await reset(); await page.evaluate(() => { window.__game.world.timeScale = 0.12; });
  const target = k === 'slash_02' ? 2 : 3;
  for (let n = 0; n < target; n++) {
    await page.keyboard.press('x');
    if (n < target - 1) { for (let i = 0; i < 300; i++) { const ok = await page.evaluate((nn) => { const c = window.__game.world.combat; return c.attack && c.attack.id === `sword${nn + 1}` && c.frame >= c.attack.startup + c.attack.active; }, n); if (ok) break; await sleep(5); } }
  }
  const ok = await waitFx(k, 4); await shot(nm); console.log(nm, ok);
}
// charge (hold x ~1s at normal speed then release at slow speed)
for (const [nm, kind, f] of [['charge_f5', 'slash_03', 4], ['charge_f8', 'slash_charge_impact', 3], ['charge_impact_end', 'slash_charge_impact', 8]]) {
  await reset();
  await page.keyboard.down('x'); await sleep(1100);
  await page.evaluate(() => { window.__game.world.timeScale = 0.08; });
  await page.keyboard.up('x');
  const ok = await waitFx(kind, f); await shot(nm); console.log(nm, ok);
}
// dash attack
await attack('dash_f3', 'slash_dash', 3, async () => { await page.keyboard.down('ArrowRight'); await page.keyboard.down('c'); await sleep(120); await page.evaluate(() => { window.__game.world.timeScale = 0.08; }); }, ['x']);
await page.keyboard.up('ArrowRight'); await page.keyboard.up('c');
// left facing
await attack('left_s1_f5', 'slash_01', 4, async () => { await page.keyboard.down('ArrowLeft'); await sleep(60); await page.keyboard.up('ArrowLeft'); });
// air slash
await attack('air_f5', 'slash_03', 4, async () => { await page.keyboard.down('z'); await sleep(250); await page.keyboard.up('z'); });
await browser.close();
server.kill('SIGKILL');
