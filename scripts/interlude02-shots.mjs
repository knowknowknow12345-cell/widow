// INTERLUDE 02 from beginning to end in real Chromium (dist build), real key events, fixed ticks; nothing is saved:
//   npm run build && node scripts/interlude02-shots.mjs [outDir] [bar,dream,ward] [scale]
// Every line is photographed when it is complete, and the picture every `EVERY` ticks between lines.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = Number(process.env.PORT || 4841), EVERY = Number(process.env.EVERY || 45), OUT = process.argv[2] || 'screenshots/interlude02', scenes = (process.argv[3] || 'bar,dream,ward').split(','), SCALE = Number(process.argv[4] || 1);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const errors = [];
await Promise.all(scenes.map(async (scene) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SCALE });
  page.on('pageerror', (e) => errors.push(`${scene}: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${scene}: ${m.text()}`); });
  await page.goto(`http://127.0.0.1:${PORT}/?stage=interlude02&scene=${scene}`);
  await page.waitForFunction(() => window.__game?.loop.running && window.__game.interlude02);
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__game.loop.stop(); window.__draw = []; });
  await page.locator('canvas').first().focus();
  let n = 0, lines = 0, ticks = 0;
  const shot = async (kind) => { await page.locator('#stage-wrap').screenshot({ path: `${OUT}/${scene}-${String(n++).padStart(3, '0')}-${kind}.png` }); };
  for (let guard = 0; guard < 600; guard++) {
    const r = await page.evaluate(([scene, max]) => {
      const g = window.__game, t0 = performance.now(); let i = 0;
      const over = () => !g.interlude02 || g.mode !== 'interlude' || g.interlude02.scene !== scene;
      while (i < max && !over() && !g.interlude02.dialogue.view.waiting) { g.tick(); i++; if (i % 3 === 0) g.render(1); }
      if (over()) return { over: true, i };
      const a = performance.now(); g.render(1); window.__draw.push(performance.now() - a);
      return { i, line: g.interlude02.dialogue.view.waiting, text: g.interlude02.dialogue.view.text };
    }, [scene, EVERY]);
    ticks += r.i;
    if (r.over) break;
    await shot(r.line ? 'line' : 'pic');
    if (r.line) { lines++; await page.keyboard.down('KeyZ'); await page.evaluate(() => window.__game.tick()); await page.keyboard.up('KeyZ'); await page.evaluate(() => window.__game.tick()); }
  }
  const end = await page.evaluate(() => { const g = window.__game, d = window.__draw.sort((a, b) => a - b); return { mode: g.mode, scene: g.interlude02?.scene, base: !!g.base, draw: d[Math.floor(d.length * 0.95)].toFixed(1) }; });
  console.log(scene, { lines, seconds: Math.round(ticks / 60), pictures: n, ...end });
  await page.close();
}));
await browser.close();
server.kill('SIGKILL');
console.log(errors.length ? errors.join('\n') : 'no errors');
process.exit(errors.length ? 1 : 0);
