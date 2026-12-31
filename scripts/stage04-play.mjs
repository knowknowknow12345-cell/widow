// STAGE 04, the whole of it, in real Chromium (dist build) with real key events:
//   npm run build && node scripts/stage04-play.mjs [outDir] [way,phantom,carapace,superconductor,core_biolab] [seconds between pictures]
// The player is tests/bot04.ts, bundled into the page: it reads the world and decides which keys to hold; every key goes
// through the keyboard of the browser. No part is worn, everything fights back, death starts again at the checkpoint.
// `way`: MISSION SELECT, the opening line by line, eleven areas, the last door. The others start at the checkpoint before a wing / store.
// The runs go side by side. Prints checkpoints, deaths, what a frame costs; writes <run>/NNN.jpg + names.json.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { build } from 'esbuild';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = Number(process.env.PORT || 4857), OUT = process.argv[2] || 'screenshots/stage04-play', EVERY = Number(process.argv[4] || 6), LIMIT = Number(process.env.LIMIT || 280) * 1000;
const RUNS = { way: '', phantom: 'phantomGate', carapace: 'carapaceGate', superconductor: 'analysis', core_biolab: 'analysis' };
const want = (process.argv[3] && process.argv[3] !== '-' ? process.argv[3].split(',') : Object.keys(RUNS));
const bot = (await build({ entryPoints: ['tests/bot04.ts'], bundle: true, write: false, format: 'iife', globalName: 'Bot04', logLevel: 'error' })).outputFiles[0].text;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const CODES = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', jump: 'KeyZ', attack: 'KeyX', dash: 'KeyC', wire: 'KeyV', prevWeapon: 'KeyA', nextWeapon: 'KeyS', confirm: 'Enter' };

const setup = ([every, run]) => {
  const g = window.__game;
  g.loop.stop();
  const s = window.__play = { t: 0, bot: null, gen: null, world: null, next: null, dead: false, deaths: 0, lost: 0, log: [], shots: [], cost: [], said: [], got: [], wait: 0, over: false, ok: false };
  const small = document.createElement('canvas'); small.width = 640; small.height = 360;
  const G = small.getContext('2d'), pixel = document.querySelector('#game').getContext('2d');
  s.shot = (name) => { g.render(1); for (const id of ['#game', '#ui-layer']) { const c = document.querySelector(id); if (c) G.drawImage(c, 0, 0, 640, 360); } s.shots.push([name, small.toDataURL('image/jpeg', 0.9)]); };
  const say = (text) => s.log.push(`${(s.t / 60).toFixed(1).padStart(6)}s  ${text}`), way = run === 'way', item = run === 'superconductor' || run === 'core_biolab';
  const plan = (cp) => (item ? s.bot.hidden(run) : s.bot.leg(way && cp === 'phantomGate' ? 'nerve' : way && cp === 'carapaceGate' ? 'vault' : cp));
  s.want = () => {
    if (g.mode === 'routes') { // MISSION SELECT: to the second card, its briefing, yes
      if (++s.wait % 40) return [];
      s.step = (s.step ?? 0) + 1; return s.step === 1 ? ['right'] : ['jump'];
    }
    const w = g.world, d = g.route;
    if (!d) return [];
    if (s.world !== w) { s.world = w; s.bot = new Bot04.Bot04(w); s.gen = null; s.cp = undefined; s.last = undefined; say(`${w.stage.id}, ${w.enemies.length} enemies, parts worn: ${[...w.parts].join() || 'none'}`); }
    for (const q of d.save.atParts.owned.concat(d.save.atParts.cores)) if (!s.got.includes(q)) { s.got.push(q); say(`has ${q}`); }
    if (d.phase !== 'play') {
      if (d.phase !== s.phase) { s.phase = d.phase; say(`phase ${d.phase}`); }
      if (d.phase === 'opening') { const v = d.dialogue.view; if (v.waiting && s.said.at(-1) !== v.text) { s.said.push(v.text); s.shot(`line ${s.said.length}`); } }
      if (d.phase === 'end') { if (++s.wait % 50) return []; s.shot('the last door'); s.ok = way; s.over = true; return []; }
      return ++s.wait % 24 === 0 ? ['confirm'] : [];
    }
    if (s.phase !== 'play') { s.phase = 'play'; }
    if (w.player.dead) { if (!s.dead) { s.dead = true; s.deaths++; say(`died at ${s.bot.x.toFixed(1)}, ${s.bot.row.toFixed(1)} (${w.zone.id})`); s.shot(`death ${s.deaths} at ${s.bot.x.toFixed(0)}`); if (s.deaths > 24) s.over = true; } s.gen = null; return []; }
    if (s.dead) { s.dead = false; s.pause = (s.deaths * 37) % 200; }
    if (s.pause > 0) { s.pause--; return []; }
    const cp = w.gimmicks.current;
    if (cp !== s.last) { if (cp) { say(`checkpoint ${cp} (HP ${Math.round(w.player.hp)})`); s.shot(`checkpoint ${cp}`); } s.last = cp; if (way && !['phantomGate', 'carapaceGate'].includes(cp)) s.gen = null; }
    if (!s.gen) s.gen = cp === 'finalLab' ? (function* () { for (;;) yield ['right']; })() : plan(cp);
    try {
      const r = s.gen.next();
      if (!r.done) return [...new Set(r.value)];
      if (way) { s.gen = (function* () { for (;;) yield ['right']; })(); return ['right']; }
      s.ok = d.save.atParts.owned.includes(run) || d.save.atParts.cores.includes(run);
      if (!s.ok && s.lost < 12) { s.lost++; say(`missed it at ${s.bot.x.toFixed(1)}, ${s.bot.row.toFixed(1)}: again`); s.shot('missed'); d.devGoTo(cp); s.gen = null; s.pause = s.lost * 37; return []; }
      s.over = true; s.shot('done'); say('done'); return [];
    } catch (e) { say(`lost: ${e.message}`); s.shot(`lost ${s.bot.x.toFixed(0)}`); if (++s.lost > 12) s.over = true; w.gimmicks.current === cp && d.devGoTo(cp ?? ''); s.gen = null; return []; }
  };
  s.run = (now) => {
    for (let i = 0; i < 240; i++) {
      if (!s.next) s.next = s.want();
      if (s.over || s.next.length !== now.length || s.next.some((k) => !now.includes(k))) break;
      s.next = null; g.tick(); s.t++;
      if (s.t % 4 === 0) { const t0 = performance.now(); g.render(1); pixel.getImageData(0, 0, 1, 1); s.cost.push(performance.now() - t0); }
      if (g.route && s.phase === 'play' && s.t % (every * 60) === 0) s.shot(`${(s.t / 60).toFixed(0)}s ${g.world.zone.id} ${s.bot ? s.bot.x.toFixed(0) : ''}`);
    }
    return { keys: s.next ?? now, over: s.over, t: s.t, n: s.log.length };
  };
};

const browser = await chromium.launch();
async function play(name) {
  const errors = [], page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), dir = `${OUT}/${name}`; mkdirSync(dir, { recursive: true });
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/${name === 'way' ? '?stage=missions' : `?stage=stage04&from=${RUNS[name]}`}`);
  await page.waitForFunction((r) => (r ? window.__game?.mode === 'routes' && window.__game.routes.open >= 1 : window.__game?.loop.running), name === 'way'); await page.waitForTimeout(800);
  await page.addScriptTag({ content: bot }); await page.locator('canvas').first().focus(); await page.evaluate(setup, [EVERY, name]);
  let held = [], told = 0, r = { keys: [], t: 0, n: 0 }; const began = Date.now(), out = [];
  while (!r.over && Date.now() - began < LIMIT) {
    for (const k of held) if (!r.keys.includes(k)) await page.keyboard.up(CODES[k]);
    for (const k of r.keys) if (!held.includes(k)) await page.keyboard.down(CODES[k]);
    held = r.keys; r = await page.evaluate((k) => window.__play.run(k), held);
    if (r.n > told) { out.push(...await page.evaluate((n) => window.__play.log.slice(n), told)); told = r.n; }
  }
  const res = await page.evaluate(() => { const s = window.__play, c = [...s.cost].sort((a, b) => a - b), at = (q) => +c[Math.floor((c.length - 1) * q)].toFixed(1), sv = window.__game.route?.save.routes; s.shot('end'); return { ok: s.ok, seconds: Math.round(s.t / 60), deaths: s.deaths, lost: s.lost, lines: s.said.length, got: s.got, reachedEnd: sv?.stages.stage04.reachedEnd, cleared: sv?.cleared, frameMs: { p50: at(0.5), p95: at(0.95), max: at(1) }, shots: s.shots }; });
  res.shots.forEach(([, url], i) => writeFileSync(`${dir}/${String(i).padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'))); writeFileSync(`${dir}/names.json`, JSON.stringify(res.shots.map((q) => q[0]))); delete res.shots;
  console.log(`== ${name}\n${out.join('\n')}\n${JSON.stringify(res)}\nerrors ${errors.length} ${errors.slice(0, 4).join(' | ')}`); await page.close();
  return res.ok && !errors.length;
}
const done = await Promise.all(want.map((n) => play(n).catch((e) => { console.log(`== ${n}: ${e}`); return false; })));
await browser.close(); console.log(want.map((n, i) => `${n} ${done[i] ? 'OK' : 'NOT DONE'}`).join(', ')); process.exit(done.every(Boolean) ? 0 : 1);
