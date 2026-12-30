// STAGE 03 (중공업 제련 시설) in real Chromium (dist build), real key events, fixed ticks:
//   npm run build && node scripts/stage03-shots.mjs [outDir] [group,...] [scale]
// Groups: call (the call outside, the title), scrap (the scene, the warning, the line, the way out), areas (one
// picture per place), or ids of places in `PLACES`. Nothing is saved (`?stage=stage03`).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = Number(process.env.PORT || 4841), OUT = process.argv[2] || 'screenshots/stage03', groups = (process.argv[3] || 'call,scrap,areas').split(','), SCALE = Number(process.argv[4] || 1);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const errors = [];

/** Tile x, floor row. */
const PLACES = {
  '01-gate': [24, 60], '01-heap': [46, 54], '01-pit': [77, 72], '01-crane': [90, 60], '01-boxes': [126, 52], '01-high': [166, 28], '01-door': [192, 60],
  '02-in': [210, 60], '02-belt': [232, 60], '02-deck': [258, 60], '02-upper': [294, 51], '02-heap': [316, 55], '02-hollow': [315, 72], '02-end': [356, 60],
  '03-press': [397, 60], '03-crusher': [430, 60], '03-pit': [458, 44], '03-hall': [492, 44], '03-secret': [512, 14], '03-door': [538, 44],
  '05-in': [1790, 44], '05-steam': [1822, 44], '05-pool': [1858, 44], '05-island': [1902, 44], '05-under': [1909, 66], '05-low': [1915, 44],
  '06-in': [1956, 30], '06-line': [1999, 30], '06-well': [2038, 39], '06-low': [2064, 62], '06-low2': [2088, 62], '06-core': [2086, 20], '06-up': [2126, 36],
  '07-ante': [2160, 36], '07-gate': [2171, 36],
};

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SCALE });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/${query}`);
  await page.waitForFunction(() => window.__game?.loop.running);
  await page.waitForTimeout(350); // fonts and sheets
  await page.evaluate(() => { const g = window.__game; g.loop.stop(); });
  await page.locator('canvas').first().focus();
  const held = new Set();
  const h = {
    page,
    /** `n` ticks with these keys held (real key events). */
    async keys(list, n) {
      for (const k of [...held]) if (!list.includes(k)) { await page.keyboard.up(k); held.delete(k); }
      for (const k of list) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
      await page.evaluate((c) => { const g = window.__game; for (let i = 0; i < c; i++) g.tick(); g.render(1); }, n);
    },
    async tap(k, n = 2) { await h.keys([k], 1); await h.keys([], n); },
    wait: (n) => h.keys([], n),
    /** Ticks until the page expression holds. */
    async until(expr, max = 1200, keys = []) {
      await h.keys(keys, 1);
      const ok = await page.evaluate(([e, m]) => { const f = new Function('g', 'w', 'd', `return ${e}`), g = window.__game; let i = 0; for (; i < m && !f(g, g.world, g.route); i++) g.tick(); g.render(1); return i < m; }, [expr, max]);
      if (!ok) errors.push(`waited too long: ${expr}`);
    },
    async shot(name) { await page.evaluate(() => window.__game.render(1)); await page.locator('#stage-wrap').screenshot({ path: `${OUT}/${name}.png` }); },
    put: (x, row) => page.evaluate(([tx, r]) => { const w = window.__game.world; w.player.reset(tx * 16, r * 16, w.tuning); w.camera.snapTo?.(w.player.cx, w.player.cy); }, [x, row]),
    state: () => page.evaluate(() => { const g = window.__game, w = g.world, p = w?.player, d = g.route; return { mode: g.mode, phase: d?.phase, zone: w?.zone.id, x: p && +(p.cx / 16).toFixed(2), row: p && +(p.feetY / 16).toFixed(2), hp: p?.hp, enemies: w?.enemies.length }; }),
  };
  return h;
}
const say = async (n, h) => console.log(n, JSON.stringify(await h.state()));
let n = 0;
const num = (id) => String(n++).padStart(2, '0') + '-' + id;

if (groups.includes('call')) {
  const h = await open('?stage=stage03'), snap = async (id) => { await say(id, h); await h.shot('call-' + num(id)); };
  await h.wait(70); await snap('arrive');
  await h.until("d.dialogue.camera !== null", 900); await h.wait(80); await snap('plant');
  for (let i = 0; i < 40 && (await h.state()).phase === 'call'; i++) { await h.until("d.dialogue.view.waiting || d.phase !== 'call'"); if (i < 6) await snap('line'); await h.tap('KeyZ'); }
  await h.wait(100); await snap('title'); await h.until("d.phase === 'play'"); await h.wait(10); await snap('play');
  await h.page.close();
}
if (groups.includes('scrap')) {
  const h = await open('?stage=stage03&from=crusher'), snap = async (id) => { await say(id, h); await h.shot('scrap-' + num(id)); };
  await h.until("d.phase === 'play'"); await h.wait(20); await snap('before');
  await h.until("d.phase === 'scrap'", 900, ['ArrowRight']); await h.wait(60); await snap('door');
  for (let i = 0; i < 20 && (await h.state()).phase === 'scrap'; i++) { await h.until("d.dialogue.view.waiting || d.phase !== 'scrap'"); await snap('line'); await h.tap('KeyZ'); if (i === 1) { await h.wait(150); await snap('machine'); } }
  await h.until("d.phase === 'warning'"); await h.wait(60); await snap('warning');
  await h.until("d.phase === 'play'"); for (const k of [30, 60, 60]) { await h.keys(['ArrowRight'], k); await snap('run'); }
  await h.until('w.player.dead', 1500); await h.wait(8); await snap('caught');
  await h.until("!w.player.dead && d.phase === 'play' && d.dialogue.view.fade === 0"); await h.until("d.phase === 'warning'", 900, ['ArrowRight']); await h.wait(30); await snap('again'); await h.until("d.phase === 'play'"); await h.wait(20); await snap('retry');
  // further along: she is set down in each leg, with the machine behind her
  for (const [x, id] of [[776, 'leg2'], [838, 'press'], [1010, 'leg3'], [1160, 'jump'], [1310, 'leg4'], [1690, 'leg5'], [1771, 'exit']]) {
    await h.page.evaluate((tx) => { const w = window.__game.world, s = w.gimmicks.scrap; if (!s.running) s.begin(); w.player.reset(tx * 16, 44 * 16, w.tuning); s.left = tx * 16 - 330; s.front = s.left + 60; w.player.invuln = 999; }, x);
    await h.keys(['ArrowRight'], 14); await snap(id);
  }
  await h.until("d.phase === 'escaped'", 400, ['ArrowRight']); await h.wait(30); await snap('slam');
  for (let i = 0; i < 8 && (await h.state()).phase === 'escaped'; i++) { await h.until("d.dialogue.view.waiting || d.phase !== 'escaped'"); await snap('out'); await h.tap('KeyZ'); }
  await h.wait(50); await snap('card'); await h.page.close();
}
const places = Object.entries(PLACES).filter(([id]) => groups.includes('areas') || groups.includes(id));
await Promise.all([0, 1, 2].map(async (k) => {
  const mine = places.filter((_, i) => i % 3 === k);
  if (!mine.length) return;
  const h = await open('?stage=stage03&from=sort');
  await h.until("d.phase === 'play'");
  for (const [id, [x, row]] of mine) {
    await h.page.evaluate(() => { const w = window.__game.world; w.gimmicks.scrap.finish(); w.player.hp = 100; });
    await h.put(x, row); await h.page.evaluate(() => { window.__game.world.player.invuln = 400; }); await h.wait(44); await say(id, h); await h.shot(id);
  }
  await h.page.close();
}));
console.log(errors.length ? 'ERRORS\n' + [...new Set(errors)].join('\n') : 'no page errors');
await browser.close();
process.exit(errors.length ? 1 : 0);
