// The fight with FURNACE in real Chromium (dist build), from the gate to the result screen, real key events only:
//   npm run build && node scripts/furnace-play.mjs [outDir] [rounds] [seconds between pictures]
// The player is tests/furnacebot.ts, bundled into the page (it sees the warnings and decides which keys to hold). No
// parts, no needles, no debug flags. When she dies the stage puts her back at the gate and she goes in again.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { build } from 'esbuild';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = Number(process.env.PORT || 4851), OUT = process.argv[2] || 'screenshots/furnace-play', TRIES = Number(process.argv[3] || 6), EVERY = Number(process.argv[4] || 2);
mkdirSync(OUT, { recursive: true });
const bot = (await build({ entryPoints: ['tests/furnacebot.ts'], bundle: true, write: false, format: 'iife', globalName: 'Furnace', logLevel: 'error' })).outputFiles[0].text;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch(), errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/?stage=stage03&from=finalGate`);
await page.waitForFunction(() => window.__game?.loop.running);
await page.waitForTimeout(400);
await page.addScriptTag({ content: bot });
await page.locator('canvas').first().focus();
const CODES = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', jump: 'KeyZ', attack: 'KeyX', dash: 'KeyC', wire: 'KeyV' };
let held = [];
const press = async (keys, fresh) => { // `fresh`: pressed anew even if it is down already
  for (const k of held) if (!keys.includes(k) || fresh.includes(k)) await page.keyboard.up(CODES[k]);
  for (const k of keys) if (!held.includes(k) || fresh.includes(k)) await page.keyboard.down(CODES[k]);
  held = keys;
};
await page.evaluate((every) => {
  const g = window.__game, w = g.world, room = w.gimmicks.furnace;
  g.loop.stop();
  w.parts = new Set();
  const s = window.__play = { t: 0, log: [], shots: [], cost: [], deaths: 0, won: false, wait: 0, bot: new Furnace.FurnaceBot(w), next: null, k: '', hp: 100, tries: 0 };
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360;
  s.shot = (name) => { const c = cv.getContext('2d'); for (const l of document.querySelectorAll('#stage-wrap canvas')) c.drawImage(l, 0, 0, 640, 360); s.shots.push([name, cv.toDataURL('image/jpeg', 0.85)]); };
  const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); void pixel;
  s.want = () => {
    const d = g.route, p = w.player, tap = (k) => (++s.wait % 16 === 0 ? { held: [k], fresh: [k] } : { held: [], fresh: [] });
    if (p.dead) return { held: [], fresh: [] };
    if (d.phase === 'boss') return d.dialogue.view.waiting ? tap(d.canSkipBoss ? 'dash' : 'jump') : { held: [], fresh: [] };
    if (d.phase === 'absorbCard' && d.phaseTime > 3) return tap('jump');
    if (d.phase !== 'play' || room.stage === 'calm') return d.dialogue.view.waiting ? tap('jump') : { held: [], fresh: [] };
    if (room.stage === 'open') return { held: ['right'], fresh: [] };
    const i = s.bot.input();
    return { held: [...i.heldSet], fresh: [...i.pressedSet] };
  };
  /** Ticks until other keys are wanted. */
  s.run = (now, first) => {
    for (;;) {
      if (!first) {
        s.next ??= s.want();
        const n = s.next;
        if (n.held.length !== now.length || n.held.some((k) => !now.includes(k)) || n.fresh.some((k) => now.includes(k)) || (n.fresh.length && !first)) return { ...n, t: s.t, deaths: s.deaths, won: s.won, n: s.log.length };
      }
      first = false; s.next = null;
      g.tick(); s.t++;
      const t0 = performance.now(); g.render(1); s.cost.push(performance.now() - t0);
      const p = w.player, e = room.boss, b = room.brain, k = `${g.route.phase} ${room.stage} ${b.mode}`;
      if (k !== s.k) { s.k = k; s.log.push(`${(s.t / 60).toFixed(1)}s ${k} · her ${p.hp} · FURNACE ${Math.max(0, e.hp)}`); }
      if (p.hp < s.hp) s.log.push(`${(s.t / 60).toFixed(1)}s   -${s.hp - p.hp} (${b.mode}/${b.step})`);
      s.hp = p.hp;
      if (p.dead && !s.dead) { s.dead = true; s.deaths++; s.shot('death'); }
      if (!p.dead && s.dead) { s.dead = false; s.bot = new Furnace.FurnaceBot(w); }
      if (s.t % Math.round(every * 60) === 0) s.shot(`${(s.t / 60).toFixed(0)}s ${b.mode}`);
      if (g.route.phase === 'clear' && g.route.phaseTime > 2.7) s.won = true;
      if (s.won || s.t % 60 === 0) return { ...(s.next = s.want()), t: s.t, deaths: s.deaths, won: s.won, n: s.log.length };
    }
  };
}, EVERY);
let told = 0, r = { held: [], fresh: [] }, first = false;
const began = Date.now();
while (!r.won && (r.deaths ?? 0) < TRIES && Date.now() - began < 480_000) {
  await press(r.held, r.fresh);
  r = await page.evaluate(([k, f]) => window.__play.run(k, f), [r.held, first]);
  first = true;
  if (r.n > told) { for (const l of await page.evaluate((n) => window.__play.log.slice(n), told)) console.log(l); told = r.n; }
}
await press([], []);
const res = await page.evaluate(() => { const s = window.__play, c = [...s.cost].sort((a, b) => a - b), at = (q) => +c[Math.floor((c.length - 1) * q)].toFixed(1); s.shot('end'); return { won: s.won, deaths: s.deaths, seconds: Math.round(s.t / 60), hp: window.__game.world.player.hp, parts: window.__game.world.parts.size, frameMs: { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) }, shots: s.shots }; });
res.shots.forEach(([, url], i) => writeFileSync(`${OUT}/${String(i).padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64')));
writeFileSync(`${OUT}/names.json`, JSON.stringify(res.shots.map((s) => s[0])));
delete res.shots;
console.log(JSON.stringify(res));
console.log('page errors', errors.length, errors.slice(0, 5));
await browser.close();
process.exit(errors.length || !res.won ? 1 : 0);
