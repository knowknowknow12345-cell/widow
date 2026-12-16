// Sword combo / walking slash poses in a real Chromium (dist build), frozen at chosen attack frames.
// node scripts/attack-shots.mjs [outDir] [debug]  -> <outDir>/<attack>_f<frame>.png
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4792, OUT = process.argv[2] || 'screenshots/attacks';
const debug = process.argv[3] === 'debug';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForFunction(() => window.__game && window.__game.world.time.frame > 30);
await page.evaluate((dbg) => { const w = window.__game.world; w.flags.showHitboxes = dbg; w.flags.aiStop = true; }, debug);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reset = async () => { await page.evaluate(() => { const w = window.__game.world; w.timeScale = 1; w.teleport('A'); }); await sleep(500); };
const shot = async (name) => {
  await sleep(60);
  const box = await page.evaluate(() => {
    const c = document.querySelector('canvas').getBoundingClientRect();
    const w = window.__game.world, cam = w.camera, p = w.player, k = c.width / cam.viewW;
    const sx = c.x + (p.cx - cam.x) * k, sy = c.y + (p.box.y + p.box.h - cam.y) * k;
    return { x: sx - 90 * k, y: sy - 140 * k, w: 200 * k, h: 160 * k };
  });
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: box.x, y: box.y, width: box.w, height: box.h } });
};
/** Wait for attack `id` at frame >= f, then freeze. */
const freezeAt = async (id, f) => {
  for (let i = 0; i < 2000; i++) {
    const ok = await page.evaluate(([id, f]) => { const w = window.__game.world, c = w.combat; if (c.attack && c.attack.id === id && c.frame >= f) { w.timeScale = 0; return true; } return false; }, [id, f]);
    if (ok) return true;
    await sleep(3);
  }
  return false;
};
const FRAMES = { sword1: [1, 3, 10, 16], sword2: [1, 3, 10, 16], sword3: [1, 4, 12, 22], swordWalk: [1, 3, 10] };
for (const [id, frames] of Object.entries(FRAMES)) {
  for (const f of frames) {
    await reset();
    await page.evaluate(() => { window.__game.world.timeScale = 0.1; });
    const n = id === 'sword2' ? 2 : id === 'sword3' ? 3 : 1;
    if (id === 'swordWalk') await page.keyboard.down('ArrowRight');
    if (id === 'swordWalk') await sleep(300);
    for (let i = 0; i < n; i++) {
      await page.keyboard.press('x');
      if (i < n - 1) {
        const prev = `sword${i + 1}`;
        await freezeAt(prev, 8); // combo window opens after the active frames
        await page.evaluate(() => { window.__game.world.timeScale = 0.1; });
      }
    }
    const ok = await freezeAt(id, f);
    await shot(`${id}_f${String(f).padStart(2, '0')}`);
    if (id === 'swordWalk') await page.keyboard.up('ArrowRight');
    console.log(id, f, ok);
  }
}
await browser.close();
server.kill('SIGKILL');
