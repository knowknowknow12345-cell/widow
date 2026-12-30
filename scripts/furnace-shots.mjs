// FURNACE (STAGE 03 최종보스) in real Chromium (dist build), real key events, fixed ticks:
//   npm run build && node scripts/furnace-shots.mjs [outDir] [scene,p1,shift,p2,end] [scale]
// Nothing is saved (`?stage=stage03`). Patterns are called one by one so that each can be looked at.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = Number(process.env.PORT || 4847), OUT = process.argv[2] || 'screenshots/furnace', groups = (process.argv[3] || 'scene,p1,shift,p2,end').split(','), SCALE = Number(process.argv[4] || 1);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const errors = [];

async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SCALE });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/?stage=stage03&from=finalGate`);
  await page.waitForFunction(() => window.__game?.loop.running);
  await page.waitForTimeout(350);
  await page.evaluate(() => { const g = window.__game; g.loop.stop(); });
  await page.locator('canvas').first().focus();
  const held = new Set();
  const h = {
    page,
    async keys(list, n) {
      for (const k of [...held]) if (!list.includes(k)) { await page.keyboard.up(k); held.delete(k); }
      for (const k of list) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
      await page.evaluate((c) => { const g = window.__game; for (let i = 0; i < c; i++) g.tick(); g.render(1); }, n);
    },
    async tap(k, n = 2) { await h.keys([k], 1); await h.keys([], n); },
    wait: (n) => h.keys([], n),
    /** Ticks until the page expression holds (b = room, e = FURNACE, s = her state). */
    async until(expr, max = 1500, keys = []) {
      await h.keys(keys, 1);
      const ok = await page.evaluate(([e, m]) => {
        const f = new Function('g', 'w', 'd', 'b', 'e', 's', `return ${e}`), g = window.__game; let i = 0;
        const yes = () => { const b = g.world.gimmicks.furnace, v = b.boss; return f(g, g.world, g.route, b, v, b.brain); };
        for (; i < m && !yes(); i++) g.tick(); g.render(1); return i < m;
      }, [expr, max]);
      if (!ok) errors.push(`waited too long: ${expr}`);
    },
    n: 0,
    async shot(name) { for (let i = 0; i < (await page.evaluate(() => window.__game.route?.dialogue.view.box) ? 12 : 1); i++) { await page.evaluate(() => window.__game.render(1)); await page.waitForTimeout(25); } await page.locator('#stage-wrap').screenshot({ path: `${OUT}/${name}.png` }); },
    run: (f, a) => page.evaluate(f, a),
  };
  await h.until("d.phase === 'play'");
  return h;
}
/** Into the fight without the scene. */
async function fight() {
  const h = await open();
  await h.run(() => { window.__game.route.s.bossSeen = true; });
  await h.until("d.phase === 'boss'", 900, ['ArrowRight']);
  await h.wait(3);
  await h.tap('KeyC');
  await h.until("b.stage === 'fight'");
  return h;
}
const next = async (h, p) => { await h.run((q) => { const w = window.__game.world; Object.assign(w.gimmicks.furnace.brain, { mode: 'idle', t: 0, bag: [q], last: '', gap: 0.02 }); w.player.hp = 100; }, p); await h.until(`s.mode === '${p}'`); };
const put = (h, x) => h.run((q) => { const w = window.__game.world, r = w.gimmicks.furnace; w.player.reset(r.x0 + q, r.floor, w.tuning); w.movement.refreshContacts(); }, x);

/** The four patterns from their tell to the opening behind them; `n` = number of the first picture. */
async function patterns(h, n, list) {
  await h.run(() => { window.__game.world.flags.infiniteHp = true; });
  const at = async (name) => h.shot(`${n++}-${name}`);
  for (const k of list) {
    await put(h, k === 'clock' ? 60 : 300); await next(h, k);
    if (k === 'charge') { await h.wait(18); await at('charge-turn'); await h.until('s.locked'); await h.wait(10); await at('charge-lock'); await h.until("s.step === 'active'"); await h.wait(7); await at('charge'); await h.until("s.step === 'recover'"); await h.wait(3); await at('charge-blast'); await h.wait(24); await at('charge-lava'); await h.wait(34); await at('charge-pull'); }
    if (k === 'barrage') { await h.wait(30); await at('raise'); for (let q = 0; q < 6; q++) { await h.until(`b.blades.some((v) => v.n === ${q} && v.t > 0.02)`); await at('swing'); await h.wait(12); await at('blades'); await h.wait(12); if (q < 2) await at('next'); } await h.until("s.step === 'recover'"); await h.wait(20); await at('pant'); }
    if (k === 'spin') { await h.wait(40); await at('spin-tell'); await h.keys(['ArrowUp', 'KeyV'], 1); await h.until("w.player.move === 'ceilingCling'", 90, ['ArrowUp']); await h.until("s.step === 'active'"); await h.wait(30); await at('spin'); await h.until('b.scrap.length > 0'); await h.wait(2); await at('spin-wall'); await h.wait(18); await at('scrap-warn'); await h.until('b.scrap.some((q) => q.t > 0.25)'); await at('scrap-fall'); await h.wait(12); await at('scrap-fall'); await h.until("s.step === 'recover'"); await h.wait(24); await at('spin-end'); await h.tap('ArrowDown', 30); }
    if (k === 'clock') { for (const [q, m] of [[10, 'leap'], [20, 'gather'], [30, 'gather']]) { await h.wait(q); await at(`fire-${m}`); } await h.until("s.step === 'active'"); for (const q of [10, 14, 14, 14, 14, 30, 30, 60, 60]) { await h.wait(q); await at('fire'); } await h.until("s.step === 'recover'"); await h.wait(10); await at('fire-land'); await h.wait(26); await at('fire-steam'); }
  }
}

const G = {
  async scene() {
    const h = await open();
    await h.shot('00-gate');
    await h.until("d.phase === 'boss'", 900, ['ArrowRight']);
    for (let i = 0; i < 60; i++) { // a picture a second and one for every line
      await h.wait(30);
      const q = await h.run(() => { const g = window.__game, v = g.route.dialogue.view; return { p: g.route.phase, wait: v.waiting, text: v.text }; });
      if (q.p !== 'boss') break;
      if (q.wait || i % 2 === 0) await h.shot(`01-${String(i).padStart(2, '0')}`);
      if (q.wait) await h.tap('KeyZ');
    }
    await h.until("d.phase === 'bossCard'"); for (const [i, n] of [6, 8, 14, 40, 60, 24].entries()) { await h.wait(n); await h.shot(`09-card${i}`); }
    await h.until("b.stage === 'fight'"); await h.wait(20); await h.shot('10-fight');
    await h.page.close();
  },
  async p1() { const h = await fight(); await h.wait(20); await patterns(h, 20, ['charge', 'barrage', 'spin']); await put(h, 300);
    await h.run(() => { const w = window.__game.world, e = w.gimmicks.furnace.boss; Object.assign(w.gimmicks.furnace.brain, { mode: 'idle', t: 0, gap: 5 }); w.player.reset(e.cx - 60, e.feetY, w.tuning); w.player.facing = 1; w.movement.refreshContacts(); });
    await h.tap('KeyX', 6); await h.shot('40-hit'); await h.tap('KeyX', 14); await h.tap('KeyX', 14); await h.tap('KeyX', 8); await h.shot('41-guard'); await h.page.close(); },
  async shift() {
    const h = await fight();
    await h.run(() => { window.__game.world.gimmicks.furnace.boss.hp = 300; });
    await h.until("d.phase === 'bossShift'");
    for (let i = 0; i < 60; i++) {
      await h.wait(30);
      const q = await h.run(() => ({ p: window.__game.route.phase, wait: window.__game.route.dialogue.view.waiting }));
      if (q.p !== 'bossShift') break;
      if (q.wait || i % 2 === 0) await h.shot(`50-${String(i).padStart(2, '0')}`);
      if (q.wait) await h.tap('KeyZ');
    }
    await h.shot('59-phase2');
    await h.page.close();
  },
  async p2() {
    const h = await fight();
    await h.run(() => { window.__game.world.gimmicks.furnace.boss.hp = 300; });
    await h.until("d.phase === 'bossShift'"); await h.wait(8);
    await h.until("b.stage === 'overheat'", 300, ['KeyC']); await h.keys([], 40); await h.shot('60-overheat');
    await patterns(h, 61, (process.env.ONLY || 'clock,charge,barrage,spin').split(','));
    await h.page.close();
  },
  async end() {
    const h = await fight();
    await h.run(() => { const w = window.__game.world; w.gimmicks.furnace.boss.hp = 300; });
    await h.until("d.phase === 'bossShift'"); await h.wait(8); await h.until("b.stage === 'overheat'", 300, ['KeyC']); await h.wait(90);
    await h.run(() => { const w = window.__game.world; w.combatSys.defeat(w.gimmicks.furnace.boss); });
    let was = '';
    for (let i = 0; i < 150; i++) {
      await h.wait(30);
      const q = await h.run(() => ({ p: window.__game.route?.phase, t: window.__game.route?.phaseTime, wait: window.__game.route?.dialogue.view.waiting }));
      if (q.wait || q.p !== was || i % 3 === 0) await h.shot(`80-${String(i).padStart(3, '0')}-${q.p}`);
      was = q.p;
      if (q.wait) await h.tap('KeyZ');
      if (q.p === 'absorbCard' && q.t > 3) await h.tap('KeyZ');
      if (q.p === 'clear' && q.t > 3) { await h.shot('99-result'); await h.tap('KeyZ'); await h.wait(150); await h.shot('99-select'); break; }
    }
    await h.page.close();
  },
};
await Promise.all(groups.map((g) => G[g]()));
await browser.close();
console.log(errors.length ? errors : 'no errors');
process.exit(errors.length ? 1 : 0);
