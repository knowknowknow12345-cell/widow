// AT parts in real Chromium (dist build), keyboard only: the bar event, the sofa and its lesson, the menu, the cards.
//   npm run build && node scripts/parts-shots.mjs [outDir] [bar,base,menu,items,reverse] [scale]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const OUT = process.argv[2] || 'screenshots/parts', WHAT = (process.argv[3] || 'bar,base,menu,items,reverse').split(','), SCALE = Number(process.argv[4] || 1), PORT = 4831;
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch(), errors = [], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const open = async (q) => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SCALE });
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(`http://127.0.0.1:${PORT}/?${q}`);
  await p.waitForFunction(() => window.__game?.loop.running);
  await p.locator('canvas').first().focus();
  const shot = async (n) => p.locator('#stage-wrap').screenshot({ path: `${OUT}/${n}.png` });
  return { p, shot, wait: (f, a, ms = 30000) => p.waitForFunction(f, a, { timeout: ms }), key: async (k, ms = 200) => { await p.keyboard.press(k); await sleep(ms); } };
};
const walk = async (b, x) => {
  const right = await b.p.evaluate((t) => window.__game.world.player.cx < t, x), k = right ? 'ArrowRight' : 'ArrowLeft';
  await b.p.keyboard.down(k); await b.wait(([t, r]) => { const c = window.__game.world.player.cx; return r ? c >= t - 20 : c <= t + 20; }, [x, right]); await b.p.keyboard.up(k); await sleep(120);
};
const jobs = {
  async bar() {
    const b = await open('stage=interlude01&scene=bar');
    let seen = 0;
    for (let i = 0; i < 260; i++) {
      const s = await b.p.evaluate(() => { const d = window.__game.interlude; return d ? { n: d.linesShown.at(-1), wait: d.dialogue.view.waiting, card: d.acquired?.t ?? null } : null; });
      if (!s) break;
      if (s.card !== null) { await sleep(1300); await b.shot('bar-card'); await b.key('KeyZ'); seen++; continue; }
      if (s.wait && ['s02', 's04', 's07'].includes(s.n)) await b.shot(`bar-${s.n}`);
      await b.key('KeyZ', 90);
    }
    console.log('bar: card seen', seen);
  },
  async base() {
    const b = await open('stage=base');
    await b.wait(() => window.__game.base.dialogue.view.waiting); await b.shot('base-1-line'); await b.key('KeyZ', 500);
    await b.shot('base-2-guide'); await walk(b, 544); await b.shot('base-3-prompt');
    await b.key('KeyZ', 600); await b.shot('base-4-lesson');
    for (let i = 0; i < 4; i++) await b.key('KeyZ', 200);
    await b.shot('base-5-put-on'); await b.key('KeyZ', 80); await b.shot('base-6-on'); await b.key('KeyZ', 300); await b.shot('base-7-out');
    await b.key('Escape', 200); await b.wait(() => window.__game.base.dialogue.view.waiting); await b.shot('base-8-ready'); await b.key('KeyZ', 500); await b.shot('base-9-board');
    await walk(b, 384); await b.key('KeyZ', 700); await b.shot('base-10-mission');
  },
  async menu() {
    const b = await open('stage=base');
    await b.p.evaluate(() => { const s = window.__game.base.save.atParts; s.owned = ['scanner', 'deflector', 'ricochet', 'refresh', 'repeater', 'reverse', 'release', 'gill']; s.cores = ['core_cheonhang']; s.capacity = 7; s.tutorialDone = true; s.equipped = ['scanner', 'reverse']; window.__game.base.save.hideout.readySeen = true; });
    await b.wait(() => ['free', 'talk'].includes(window.__game.base.phase)); await sleep(300);
    await walk(b, 544); await b.key('KeyZ', 500); await b.shot('menu-1');
    await b.key('ArrowDown'); await b.key('KeyZ'); await b.shot('menu-2'); await b.key('ArrowDown'); await b.key('ArrowDown'); await b.key('KeyZ', 420); await b.shot('menu-3-full');
    for (let i = 0; i < 4; i++) await b.key('ArrowDown'); await sleep(1900); await b.shot('menu-4'); await b.key('ArrowUp'); await b.key('ArrowUp', 500); await b.shot('menu-5-reverse');
  },
  async items() {
    const b = await open('stage=stage02&from=deck');
    await b.wait(() => window.__game.stage02?.phase === 'play');
    await b.p.evaluate(() => { const w = window.__game.world, q = w.player; w.flags.aiStop = true; ['scanner', 'deflector', 'ricochet', 'refresh', 'repeater', 'reverse', 'release', 'gill', 'core_cheonhang'].forEach((item, i) => w.gimmicks.atItems.push({ kind: 'atItem', id: 'x' + i, item, x: q.cx + 45 + (i % 5) * 52, y: q.feetY - (i > 4 ? 60 : 0), taken: false })); });
    await sleep(300); await b.shot('items-1');
    await b.p.evaluate(() => { for (const i of window.__game.world.gimmicks.atItems) if (!['deflector', 'core_cheonhang'].includes(i.item)) i.taken = true; });
    await b.p.keyboard.down('ArrowRight'); await b.wait(() => window.__game.stage02.phase === 'acquire'); await b.p.keyboard.up('ArrowRight');
    await sleep(180); await b.shot('items-2-absorb'); await sleep(200); await b.shot('items-3-absorb'); await sleep(1300); await b.shot('items-4-card'); await b.key('KeyZ', 300);
    await b.p.evaluate(() => { const w = window.__game.world, c = w.gimmicks.atItems.find((i) => i.item.startsWith('core')); if (!c.taken) { c.x = w.player.cx; c.y = w.player.feetY; } });
    await sleep(2600); await b.shot('items-5-core');
  },
  /** A held dash turned around, on the ground and in the air (ticks stepped by hand, real keys). */
  async reverse() {
    const b = await open('stage=stage02&from=deck');
    await b.wait(() => window.__game.stage02?.phase === 'play');
    await b.p.evaluate(() => { const g = window.__game, w = g.world, d = g.stage02; g.loop.stop(); w.parts = new Set(['reverse']); w.flags.aiStop = true; void d; });
    const tick = (n) => b.p.evaluate((c) => { const g = window.__game; for (let i = 0; i < c; i++) g.tick(); g.render(1); }, n), kb = b.p.keyboard;
    await kb.down('ArrowRight'); await kb.down('KeyC'); await tick(8); await b.shot('reverse-1-right');
    await kb.up('ArrowRight'); await kb.down('ArrowLeft'); await tick(1); await b.shot('reverse-2-turn'); await tick(5); await b.shot('reverse-3-left');
    await kb.up('KeyC'); await kb.up('ArrowLeft'); await tick(20);
    await kb.down('KeyZ'); await tick(14); await kb.down('ArrowRight'); await kb.down('KeyC'); await tick(5); await kb.up('ArrowRight'); await kb.down('ArrowLeft'); await tick(4); await b.shot('reverse-4-air');
    await kb.down('KeyX'); await tick(5); await b.shot('reverse-5-air-cut');
    for (const k of ['KeyX', 'KeyC', 'KeyZ', 'ArrowLeft']) await kb.up(k);
    // where it lies in the stage, walked into
    const c = await open('stage=stage02&from=crane');
    await c.wait(() => window.__game.stage02?.phase === 'play');
    await c.p.evaluate(() => { const w = window.__game.world; w.flags.aiStop = true; w.player.reset(506 * 16, 30 * 16, w.tuning); w.camera.snapTo?.(w.player.cx, w.player.cy); });
    await sleep(500); await c.shot('reverse-6-place');
    await c.p.keyboard.down('ArrowRight'); await c.wait(() => window.__game.stage02.phase === 'acquire'); await c.p.keyboard.up('ArrowRight');
    await sleep(1800); await c.shot('reverse-7-card');
  },
};
await Promise.all(WHAT.map((k) => jobs[k]().catch((e) => errors.push(`${k}: ${e.message.split('\n')[0]}`))));
console.log('errors', errors);
await browser.close();
process.exit(errors.length ? 1 : 0);
