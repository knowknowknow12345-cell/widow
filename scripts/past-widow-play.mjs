// The past Widow's look on the playable character, real Chromium (dist build), real keys, both ways, as one sheet.
// The same keys are played in the present look too: positions and states must match tick for tick.
//   npm run build && node scripts/past-widow-play.mjs [out.png]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4829, OUT = process.argv[2] || 'screenshots/past-widow-play.png';
mkdirSync(dirname(OUT), { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
const R = 'ArrowRight', L = 'ArrowLeft', U = 'ArrowUp', D = 'ArrowDown', Z = 'KeyZ', X = 'KeyX', C = 'KeyC', V = 'KeyV';
// [room, keys held for so many ticks, ...]; a picture at the end of each step that has a name
const PLAY = (f, b) => [
  ['A', [[], 40, 'idle'], [[f], 9, 'run 1'], [[f], 6, 'run 2'], [[f], 6, 'run 3'], [[b], 3, 'turn'], [[f], 20], [[f, Z], 9, 'jump up'], [[f, Z], 16, 'apex'], [[f], 10, 'fall'],
    [[f], 26], [[], 2, 'land'], [[], 20], [[f, C], 6, 'dash'], [[f, C, Z], 9, 'dash jump'], [[f], 50], [[], 20], [[X], 5, 'slash'], [[], 40], [[Z, V, U], 12, 'wire up'], [[], 60], [[D], 14, 'crouch'], [[], 10]],
  ['I', [[], 20], [[f, Z], 34], [[f], 24], [[], 12, 'cling'], [[U], 14, 'climb up'], [[D], 12, 'climb down'], [[], 6]],
  [[895, 0], [[], 20], [[U, Z], 40, 'ceiling hang'], [[U], 6], [[], 14, 'hang'], [[f], 9, 'ceiling 1'], [[f], 9, 'ceiling 2'], [[], 8], [[f, C], 7, 'ceiling dash'], [[], 10], [[D], 12, 'let go'], [[], 40]],
  [[307, 1], [[], 20], [[U], 2], [[U, V], 5, 'wire up'], [[U, V], 6, 'wire up 2'], [[], 30]],
];
const browser = await chromium.launch();
async function play(look, sheet) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${PORT}/?stage=test${look === 'past' ? '&look=past' : ''}`);
  await page.waitForFunction(() => window.__game?.loop.running);
  await page.locator('canvas').first().focus();
  await page.evaluate(() => { const g = window.__game; g.loop.stop(); g.world.flags.aiStop = true; window.__sheet = document.createElement('canvas'); window.__sheet.width = 2160; window.__sheet.height = 1560; });
  let n = 0; const log = [];
  for (const [f, b] of [[R, L], [L, R]]) for (const [room, ...steps] of PLAY(f, b)) {
    // a room by its letter, or a tile column of it: straight onto the floor there
    await page.evaluate((r) => {
      const w = window.__game.world, p = w.player;
      if (typeof r === 'string') { w.teleport(r); return; }
      w.teleport(r[1] ? 'D' : 'I'); p.box.x = r[0] * 16 - p.box.w / 2; p.prevX = p.box.x;
    }, room);
    let down = [];
    for (const [keys, ticks, name] of steps) {
      for (const k of down) if (!keys.includes(k)) await page.keyboard.up(k);
      for (const k of keys) if (!down.includes(k)) await page.keyboard.down(k);
      down = keys;
      log.push(await page.evaluate(({ ticks, name, n, look }) => {
        const g = window.__game, w = g.world, p = w.player;
        for (let i = 0; i < ticks; i++) { g.tick(); g.renderer.lastTime = performance.now() / 1000 - 1 / 60; g.render(1); }
        if (name) {
          const x = window.__sheet.getContext('2d'), c = document.querySelector('#game');
          x.imageSmoothingEnabled = false;
          const cx = (n % 12) * 180, cy = Math.floor(n / 12) * 260;
          x.drawImage(c, Math.round(p.cx - w.camera.x - 60), Math.round(p.feetY - w.camera.y - 135), 120, 160, cx, cy, 180, 240);
          x.fillStyle = '#fff'; x.font = '14px monospace'; x.fillText(name, cx + 4, cy + 254);
        }
        return JSON.stringify([p.box.x, p.box.y, p.vel.x, p.vel.y, p.facing, p.move, w.camera.x, w.camera.y, p.look === look]);
      }, { ticks, name, n, look }));
      if (name) n++;
    }
    for (const k of down) await page.keyboard.up(k);
  }
  if (sheet) (await import('node:fs')).writeFileSync(sheet, Buffer.from((await page.evaluate(() => window.__sheet.toDataURL())).split(',')[1], 'base64'));
  await page.close();
  return { log, errors };
}
const [past, now] = await Promise.all([play('past', OUT), play('present', OUT.replace(/\.png$/, '-present.png'))]);
const same = past.log.every((l, i) => l === now.log[i]), states = [...new Set(past.log.map((l) => JSON.parse(l)[5]))];
console.log(same ? 'ok   same keys, same play in both looks' : 'FAIL the looks play differently', states.join(' '));
console.log(past.errors.length + now.errors.length ? `FAIL ${past.errors.concat(now.errors)}` : 'ok   no page errors');
await browser.close(); server.kill('SIGKILL');
process.exit(same && !past.errors.length && !now.errors.length ? 0 : 1);
