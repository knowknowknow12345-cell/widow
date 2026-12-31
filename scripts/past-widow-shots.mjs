// The recollections of MEMORIES tick by tick (dist build): one picture for every thing she of then does.
// npm run build && node scripts/past-widow-shots.mjs [outDir] [shooting_range,breakwater,mountain_observatory] [lines]
// SITE=https://… plays the deployed game instead of dist/.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const OUT = process.argv[2] || 'screenshots/past-widow', places = (process.argv[3] || 'shooting_range,breakwater,mountain_observatory').split(','), everyLine = process.argv[4] === 'lines';
const PORT = 5300 + (process.pid % 90);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch(), errors = [];
await Promise.all(places.map(async (place) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push(`${place}: ${e}`));
  await page.goto(`${process.env.SITE ?? `http://127.0.0.1:${PORT}/`}?stage=memories&place=${place}`);
  await page.waitForFunction(() => window.__game?.memory?.phase === 'free');
  await page.waitForTimeout(500);
  await page.evaluate(() => { // from here time goes by ticks: springs and pictures see 1/60 s each
    const g = window.__game; g.loop.stop();
    let now = performance.now(); performance.now = () => now;
    window.__go = () => { g.tick(); now += 1000 / 60; g.render(1); };
  });
  const run = (key, stop, max = 4000) => page.evaluate(async ([key, stop, max]) => {
    const f = new Function('g', `return ${stop}`), g = window.__game, send = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { code: k, key: k, bubbles: true }));
    if (key) send('keydown', key);
    let i = 0; for (; i < max && !f(g); i++) window.__go();
    if (key) send('keyup', key);
    window.__go(); return i;
  }, [key, stop, max]);
  const main = await page.evaluate(() => window.__game.memory.place.spots.find((s) => s.main).x);
  await run('ArrowRight', `g.world.player.cx >= ${main - 4}`);
  await run('KeyZ', `g.memory.phase !== 'free'`, 5);
  let n = 0, last = '', met = 0;
  for (let k = 0; k < 400; k++) {
    // until she does something else (and has got there), a line waits, or it is over
    const r = await page.evaluate((last) => {
      const g = window.__game, m = g.memory, id = () => { const q = m.past.her; return q.seen > 0 ? `${q.fig.clip}${q.back ? '-back' : ''}${q.fig.held ? '-' + q.fig.held : ''}` : ''; };
      let i = 0;
      for (; i < 900; i++) { if (m.phase === 'card' || (id() !== last && id())) break; if (m.dialogue.view.waiting) break; window.__go(); }
      const fresh = id() && id() !== last;
      if (fresh) for (let j = 0; j < 34 && !m.dialogue.view.waiting; j++) window.__go();
      return { id: id(), fresh, line: m.dialogue.view.waiting, over: m.phase === 'card' };
    }, last);
    if (r.over) break;
    if (r.fresh || (everyLine && r.line)) await page.locator('#stage-wrap').screenshot({ path: `${OUT}/${place}-${String(n++).padStart(2, '0')}-${r.id || 'line'}.png` });
    if (r.fresh) met++;
    last = r.id || last;
    if (r.line) await run('KeyZ', '!g.memory.dialogue.view.waiting', 6);
  }
  console.log(place, { pictures: n, poses: met });
  await page.close();
}));
await browser.close();
console.log(errors.length ? errors.join('\n') : 'no errors');
process.exit(errors.length ? 1 : 0);
