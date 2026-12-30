// AT ABSORPTION in real Chromium (dist build), real key events, fixed ticks:
//   npm run build && node scripts/absorb-shots.mjs [outDir] [harbor,objects,menu] [scale]
// harbor: the scene after VICTOR CROSS, its card, the lesson · objects: zone J of the test map · menu: ESC → AT ABILITIES.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = Number(process.env.PORT || 4861), OUT = process.argv[2] || 'screenshots/absorb', groups = (process.argv[3] || 'harbor,objects,menu').split(','), SCALE = Number(process.argv[4] || 1);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch(), errors = [];
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SCALE });
  page.on('pageerror', (e) => errors.push(String(e.stack))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/${q}`);
  await page.waitForFunction(() => window.__game?.loop.running); await page.waitForTimeout(400);
  await page.evaluate(() => { const g = window.__game; g.loop.stop(); const t0 = performance.now(); window.__c = t0; performance.now = () => window.__c; });
  await page.locator('canvas').first().focus();
  const held = new Set();
  const h = {
    async keys(list, n) {
      for (const k of [...held]) if (!list.includes(k)) { await page.keyboard.up(k); held.delete(k); }
      for (const k of list) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
      await page.evaluate((c) => { const g = window.__game; for (let i = 0; i < c; i++) { g.tick(); window.__c += 1000 / 60; if (i > c - 14) g.render(1); } }, n);
    },
    async tap(k, n = 2) { await h.keys([k], 1); await h.keys([], n); },
    async until(e, max = 1500, keys = []) { for (let i = 0; i < max; i += 4) { if (await h.run(e)) return; await h.keys(keys, 4); } errors.push(`waited too long: ${e}`); },
    run: (e) => page.evaluate((x) => new Function('g', 'w', 'd', `return ${x}`)(window.__game, window.__game.world, window.__game.stage02 ?? window.__game.route), e),
    shot: (n) => page.locator('#stage-wrap').screenshot({ path: `${OUT}/${n}.png` }),
  };
  return h;
}
const G = {
  async harbor() {
    const h = await open('?stage=stage02&from=bossGate');
    await h.until("d.phase === 'play'");
    await h.run("(Object.assign(d.s, { bossIntroSeen: true, bossDefeated: true, victorExecuted: true }), w.gimmicks.bossRoom.beaten = w.gimmicks.bossRoom.executed = true, w.gimmicks.bossRoom.reset(), 0)");
    await h.until("d.phase === 'absorb'", 1500, ['ArrowRight']);
    for (let i = 0; i < 8; i++) { await h.until("d.dialogue.view.waiting || d.phase !== 'absorb'", 1500); await h.shot(`harbor-${i}`); await h.tap('KeyZ'); if (i === 1) { await h.keys([], 60); await h.shot('harbor-reach'); } if (i === 3) { await h.keys([], 40); await h.shot('harbor-drain'); } }
    await h.until("d.phase === 'absorbCard'"); await h.keys([], 50); await h.shot('card-merge'); await h.keys([], 120); await h.shot('card');
    await h.tap('KeyZ', 40); await h.shot('lesson');
    await h.keys(['KeyZ'], 24); await h.keys(['ArrowDown', 'KeyX'], 14); await h.shot('lesson-drop'); await h.keys([], 8); await h.shot('lesson-field'); await h.keys([], 30); await h.shot('lesson-done');
  },
  async objects() {
    const h = await open('?stage=test');
    await h.run('(w.flags.aiStop = true, 0)');
    const at = async (x, y = 70) => { await h.run(`(w.player.box.x = ${x} * 16, w.player.box.y = ${y} * 16 - w.player.box.h, w.player.facing = 1, w.special.add(100), 0)`); await h.keys([], 90); };
    await at(1026); await h.shot('ceiling-whole'); await h.keys(['KeyZ'], 20); await h.keys(['ArrowDown', 'KeyX'], 2);
    await h.until('w.gravity.count > 0', 60); for (const [n, k] of [[8, 'field'], [30, 'shake'], [28, 'falls'], [18, 'open'], [90, 'done']]) { await h.keys([], n); await h.shot(`ceiling-${k}`); }
    await at(1048); await h.shot('ladder-rolled'); await h.keys(['KeyZ'], 20); await h.keys(['ArrowDown', 'KeyX'], 2); await h.until('w.gravity.count > 1', 60); await h.keys([], 26); await h.shot('ladder-half'); await h.keys([], 60); await h.shot('ladder-down');
    for (const [x, n, end] of [[1015.2, 'weak', 0], [1059.5, 'ice', 140], [1068.5, 'compound', 140], [1077.5, 'matter', 140], [1085.5, 'waste', 160], [1096, 'rope', 120], [1101.4, 'heat', 90]]) {
      await at(x); await h.shot(`${n}-0`); await h.keys(['ArrowUp', 'KeyX'], 2); await h.keys([], 11); await h.shot(`${n}-1`); if (end) { await h.keys([], 40); await h.shot(`${n}-2`); await h.keys([], end - 40); await h.shot(`${n}-3`); }
    }
  },
  async store() { // the shut maintenance room of STAGE 03
    const h = await open('?stage=stage03'); for (let i = 0; i < 90 && !(await h.run("d.phase === 'play'")); i++) { await h.keys([], 20); await h.tap('KeyZ'); }
    await h.run("(w.checkpoint = { x: 497.6 * 16, y: 44 * 16 }, w.respawn(), w.enemies.length = 0, w.player.hp = 100, 0)"); await h.keys([], 100); await h.shot('store-0');
    await h.keys(['KeyZ'], 22); await h.keys(['ArrowDown', 'KeyX'], 2); await h.until('w.gravity.count > 0', 60);
    for (const [n, k] of [[6, 1], [40, 2], [26, 3], [14, 4], [80, 5]]) { await h.keys([], n); await h.shot(`store-${k}`); }
    await h.until('w.player.cx < 494.6 * 16', 200, ['ArrowLeft']); await h.keys(['ArrowUp'], 2); await h.keys(['ArrowUp', 'KeyV'], 2); await h.keys([], 60); await h.shot('store-6');
    await h.until('w.player.cx > 499 * 16', 200, ['ArrowRight']); await h.keys(['ArrowDown'], 4); await h.keys([], 40); await h.shot('store-7'); await h.until("d.phase === 'acquire'", 200, ['ArrowRight']); await h.keys([], 150); await h.shot('store-8');
  },
  async menu() {
    const h = await open('?stage=stage03'); for (let i = 0; i < 90 && !(await h.run("d.phase === 'play'")); i++) { await h.keys([], 20); await h.tap('KeyZ'); }
    await h.run("(w.special.use('gravity'), 0)"); await h.shot('hud'); await h.tap('Escape'); await h.shot('pause'); await h.tap('ArrowDown'); await h.tap('ArrowDown'); await h.tap('KeyZ', 4); await h.shot('abilities');
  },
};
await Promise.all(groups.map((g) => G[g]()));
await browser.close();
console.log(errors.length ? errors.slice(0, 8).join('\n') : 'no errors');
process.exit(errors.length ? 1 : 0);
