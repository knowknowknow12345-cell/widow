// STAGE 02, the whole of it, in real Chromium (dist build) with real key events (명세 50):
//   npm run build && node scripts/stage02-play.mjs [outDir] [from-checkpoint, or -] [seconds between pictures]
// The player is tests/bot02.ts, bundled into the page: it reads the world and decides which keys to hold; every key
// goes through the keyboard of the browser. Without a checkpoint it starts in the hideout and takes the mission from
// the board. Soldiers fight back. Prints checkpoints, deaths and what a frame costs; writes NNN.jpg + names.json.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { build } from 'esbuild';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4823, OUT = process.argv[2] || 'screenshots/stage02-play', FROM = process.argv[3] && process.argv[3] !== '-' ? process.argv[3] : '', EVERY = Number(process.argv[4] || 5);
mkdirSync(OUT, { recursive: true });
const bot = (await build({ entryPoints: ['tests/bot02.ts'], bundle: true, write: false, format: 'iife', globalName: 'Bot02', logLevel: 'error' })).outputFiles[0].text;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch(), errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/?stage=${FROM ? `stage02&from=${FROM}` : 'base'}`);
await page.waitForFunction(() => window.__game?.loop.running);
await page.waitForTimeout(400);
await page.addScriptTag({ content: bot });
await page.locator('canvas').first().focus();

const CODES = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', jump: 'KeyZ', attack: 'KeyX', dash: 'KeyC', wire: 'KeyV', menu: 'Escape' };
let held = [];
const press = async (keys) => {
  for (const k of held) if (!keys.includes(k)) await page.keyboard.up(CODES[k]);
  for (const k of keys) if (!held.includes(k)) await page.keyboard.down(CODES[k]);
  held = keys;
};

await page.evaluate((every) => {
  const g = window.__game;
  g.loop.stop();
  const s = window.__play = { t: 0, bot: null, gen: null, world: null, cp: null, next: null, dead: false, log: [], shots: [], cost: [], slow: [], wait: 0, over: false };
  const small = document.createElement('canvas'); small.width = 640; small.height = 360;
  const G = small.getContext('2d'), pixel = document.querySelector('#game').getContext('2d');
  s.shot = (name) => {
    for (const id of ['#game', '#ui-layer']) { const c = document.querySelector(id); if (c) G.drawImage(c, 0, 0, 640, 360); }
    s.shots.push([name, small.toDataURL('image/jpeg', 0.9)]);
  };
  const say = (text) => s.log.push(`${(s.t / 60).toFixed(1).padStart(6)}s  ${text}`);
  /** Keys wanted for the next tick. */
  s.want = () => {
    const w = g.world, d = g.stage02;
    if (!d) { // the hideout: words, then to the board, the mission, "출발한다"
      const b = g.base;
      if (!b) return [];
      if (b.phase === 'free') { // the sofa first (the scanner), then the board
        const goal = b.save.atParts.tutorialDone ? 'board' : 'sofa', x = goal === 'board' ? 384 : 544, dx = x - g.world.player.cx;
        if (b.spot?.id !== goal) return [dx > 0 ? 'right' : 'left'];
      }
      if (b.phase === 'customize' && b.menu.guideOut) return ++s.wait % 24 === 0 ? ['menu'] : [];
      return ++s.wait % 24 === 0 ? ['jump'] : [];
    }
    if (s.world !== w) { s.world = w; s.bot = new Bot02.Bot(w); s.gen = null; s.cp = undefined; say(`STAGE 02, ${w.enemies.length} soldiers`); }
    if (d.phase !== 'play') {
      if (d.phase !== s.phase) { s.phase = d.phase; say(`phase ${d.phase}`); }
      if (d.phase === 'boss' || d.phase === 'leaving') // his fight: scripts/victor-play.mjs
        { s.over = true; return []; }
      return ++s.wait % 24 === 0 ? ['jump'] : [];
    }
    if (s.phase !== 'play') { s.phase = 'play'; s.cp = undefined; }
    if (w.player.dead) { if (!s.dead) { s.dead = true; s.deaths = (s.deaths ?? 0) + 1; say(`died at ${s.bot.x.toFixed(1)}, ${s.bot.row.toFixed(1)} (${w.zone.id})`); s.shot(`death ${s.deaths} at ${s.bot.x.toFixed(0)}`); } s.cp = undefined; return []; }
    s.dead = false;
    const cp = w.gimmicks.current;
    if (s.cp !== cp) { if (cp !== s.last) { say(`checkpoint ${cp} (HP ${Math.round(w.player.hp)})`); s.last = cp; s.shot(`checkpoint ${cp}`); } s.cp = cp; s.gen = s.bot.leg(cp); }
    try {
      const r = s.gen.next();
      if (r.done) { s.gen = (function* () { for (;;) yield ['right']; })(); return ['right']; } // past the last leg: through the door of the boss
      return [...new Set(r.value)];
    } catch (e) { say(`the bot is lost: ${e.message}`); s.lost = (s.lost ?? 0) + 1; if (s.lost > 6) s.over = true; s.gen = s.bot.leg(cp); return []; }
  };
  /** What the parts of the renderer take (for the slow frames in the report). */
  const watch = () => {
    s.parts = {};
    if (s.watched === g.renderer) return;
    s.watched = g.renderer;
    for (const [key, r] of Object.entries(g.renderer)) {
      if (!r || typeof r !== 'object' || 'canvas' in r) continue;
      for (const name of Object.getOwnPropertyNames(Object.getPrototypeOf(r) ?? {})) {
        if (!/^draw/.test(name) || typeof r[name] !== 'function') continue;
        const f = r[name];
        r[name] = function (...a) { const t = performance.now(), out = f.apply(this, a); s.parts[`${key}.${name}`] = (s.parts[`${key}.${name}`] ?? 0) + performance.now() - t; return out; };
      }
    }
  };
  /** Ticks until other keys are wanted. */
  s.run = (now) => {
    for (;;) {
      if (!s.next) s.next = s.want();
      if (s.over || s.next.length !== now.length || s.next.some((k) => !now.includes(k))) return { keys: s.next, over: s.over, t: s.t, n: s.log.length };
      s.next = null;
      g.tick(); s.t++;
      watch();
      const t0 = performance.now(); g.render(1); pixel.getImageData(0, 0, 1, 1); const ms = performance.now() - t0; // read back: drawn now, not with some later frame
      s.cost.push(ms);
      if (ms > 12 && g.world?.player) s.slow.push([+ms.toFixed(1), g.world.zone.id, Math.round(g.world.player.cx / 16), s.t, Object.entries(s.parts).filter(([, v]) => v > 3).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')]);
      if (g.stage02 && s.t % (every * 60) === 0) s.shot(`${(s.t / 60).toFixed(0)}s ${g.world.zone.id} ${s.bot ? s.bot.x.toFixed(0) : ''}`);
      if (s.t % 30 === 0) { s.next = s.want(); return { keys: s.next, over: s.over, t: s.t, n: s.log.length }; } // node keeps the time limit
    }
  };
}, EVERY);

const began = Date.now();
let told = 0, r = { keys: [], t: 0 };
while (!r.over && r.t < 60 * 900 && Date.now() - began < 420_000) {
  await press(r.keys);
  r = await page.evaluate((k) => window.__play.run(k), r.keys);
  if (r.n > told) { for (const l of await page.evaluate((n) => window.__play.log.slice(n), told)) console.log(l); told = r.n; }
}
await press([]);
await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 50; i++) g.tick(); g.render(1); window.__play.shot('end'); });
const res = await page.evaluate(() => {
  const s = window.__play, c = [...s.cost].sort((a, b) => a - b), at = (q) => +c[Math.floor((c.length - 1) * q)].toFixed(1);
  return { seconds: Math.round(s.t / 60), deaths: s.deaths ?? 0, lost: s.lost ?? 0, end: s.phase, frameMs: { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) }, over12ms: s.slow.length, worst: s.slow.sort((a, b) => b[0] - a[0]).slice(0, 12), shots: s.shots };
});
res.shots.forEach(([, url], i) => writeFileSync(`${OUT}/${String(i).padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64')));
writeFileSync(`${OUT}/names.json`, JSON.stringify(res.shots.map((s) => s[0])));
delete res.shots;
console.log(JSON.stringify(res));
console.log('page errors', errors.length, errors.slice(0, 5));
await browser.close();
process.exit(errors.length || res.end !== 'boss' ? 1 : 0);
