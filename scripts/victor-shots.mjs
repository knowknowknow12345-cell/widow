// VICTOR CROSS (STAGE 02 보스전) in real Chromium (dist build), real key events, fixed ticks:
//   npm run build && node scripts/victor-shots.mjs [outDir] [scene,p1,shift,p2,defeat] [scale]
// Nothing is saved (`?stage=stage02`). Patterns are called one by one so that each can be looked at.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = Number(process.env.PORT || 4837), OUT = process.argv[2] || 'screenshots/victor', groups = (process.argv[3] || 'scene,p1,shift,p2,defeat').split(','), SCALE = Number(process.argv[4] || 1);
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
  await page.goto(`http://127.0.0.1:${PORT}/?stage=stage02&from=bossGate`);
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
    /** Ticks until the page expression holds (b = room, e = Victor, s = his state). */
    async until(expr, max = 1500, keys = []) {
      await h.keys(keys, 1);
      const ok = await page.evaluate(([e, m]) => {
        const f = new Function('g', 'w', 'd', 'b', 'e', 's', `return ${e}`), g = window.__game; let i = 0;
        const yes = () => { const b = g.world.gimmicks.bossRoom, v = b.boss; return f(g, g.world, g.stage02, b, v, b.brain); };
        for (; i < m && !yes(); i++) g.tick(); g.render(1); return i < m;
      }, [expr, max]);
      if (!ok) errors.push(`waited too long: ${expr}`);
    },
    n: 0,
    async shot(name) { await page.evaluate(() => window.__game.render(1)); await page.locator('#stage-wrap').screenshot({ path: `${OUT}/${name}.png` }); },
    run: (f, a) => page.evaluate(f, a),
  };
  await h.until("d.phase === 'play'");
  return h;
}
/** Into the fight without the scene. */
async function fight() {
  const h = await open();
  await h.run(() => { window.__game.stage02.s.bossIntroSeen = true; });
  await h.until("d.phase === 'boss'", 600, ['ArrowRight']);
  await h.wait(2);
  await h.tap('KeyC');
  await h.until("b.stage === 'fight'");
  return h;
}
const next = (h, p) => h.run((q) => { const w = window.__game.world, s = w.gimmicks.bossRoom.brain; s.bag = [q]; s.last = ''; s.gap = 0.05; w.player.hp = 100; }, p);

const G = {
  async scene() {
    const h = await open();
    await h.shot('00-gate');
    await h.until("d.phase === 'boss'", 600, ['ArrowRight']);
    await h.wait(90); await h.shot('01-waiting');
    for (let i = 0; i < 6; i++) {
      await h.until('d.dialogue.view.waiting && d.dialogue.view.portrait === 1'); await h.shot(`02-line${i}`); await h.tap('KeyZ');
      if (i === 3) { await h.wait(50); await h.shot('02-look'); }
    }
    await h.until("d.dialogue.view.text.startsWith('너...') && d.dialogue.view.shown > 16"); await h.shot('02-line6');
    await h.until("w.player.move === 'dash'", 300); await h.wait(3); await h.shot('03-rush');
    await h.until("s.clip === 'leap'"); await h.wait(3); await h.shot('04-cut'); await h.wait(7); await h.shot('05-leap'); await h.wait(9); await h.shot('06-over');
    await h.until("s.clip === 'land'"); await h.wait(2); await h.shot('07-land');
    for (let i = 0; i < 3; i++) { await h.until('d.dialogue.view.waiting'); await h.shot(`08-line${i}`); await h.tap('KeyZ'); }
    await h.until("d.phase === 'bossCard'"); for (const [i, n] of [8, 10, 14, 30, 60, 32].entries()) { await h.wait(n); await h.shot(`09-card${i}`); }
    await h.until("b.stage === 'fight'"); await h.wait(20); await h.shot('10-fight');
    await h.page.close();
  },
  async p1() {
    const h = await fight();
    await h.shot('20-start');
    await h.run(() => { window.__game.world.flags.infiniteHp = true; });
    await next(h, 'crates'); await h.until("s.mode === 'crates'"); await h.wait(26); await h.shot('21-lift'); await h.until('b.crates.some((c) => c.land)'); await h.wait(26); await h.shot('22-warn');
    await h.until("b.crates.some((c) => c.state === 'drop')"); await h.wait(12); await h.shot('23-drop'); await h.wait(14); await h.shot('24-drop2'); await h.until("s.step === 'recover'"); await h.wait(8); await h.shot('25-open');
    await h.until("s.mode === 'idle'"); await next(h, 'charge'); await h.until("s.mode === 'charge'"); await h.wait(20); await h.shot('26-crouch'); await h.until('s.locked'); await h.wait(8); await h.shot('27-lock');
    await h.until("s.step === 'active'"); await h.wait(6); await h.shot('28-charge'); await h.until("s.mode === 'grab'", 120); await h.wait(6); await h.shot('29-grab'); await h.wait(28); await h.shot('30-up'); await h.wait(8); await h.shot('31-slam');
    await h.until("s.mode === 'idle'"); await next(h, 'plunge'); await h.until("s.mode === 'plunge'"); await h.wait(16); await h.shot('32-coil'); await h.wait(20); await h.shot('33-rise'); await h.until('b.mark'); await h.wait(8); await h.shot('34-mark');
    await h.until("s.step === 'active'", 200, ['ArrowLeft']); await h.wait(4); await h.shot('35-dive'); await h.until("s.step === 'recover'"); await h.wait(6); await h.shot('36-slam'); await h.wait(14); await h.shot('37-wave');
    // the sword guard: a hit, then blows that do nothing
    await h.until("s.mode === 'idle'"); await h.run(() => { const w = window.__game.world, e = w.gimmicks.bossRoom.boss; w.player.reset(e.cx + 60, e.feetY, w.tuning); w.player.facing = -1; w.gimmicks.bossRoom.brain.gap = 5; });
    await h.tap('KeyX', 6); await h.shot('38-hit'); await h.tap('KeyX', 14); await h.tap('KeyX', 14); await h.tap('KeyX', 8); await h.shot('39-guard'); await h.wait(4); await h.shot('40-guard2');
    await h.page.close();
  },
  async shift() {
    const h = await fight();
    await h.wait(30);
    await h.run(() => { const e = window.__game.world.gimmicks.bossRoom.boss; e.hp = 300; });
    await h.until("s.mode === 'shift'");
    let last = 0;
    for (const t of [20, 34, 50, 74, 92, 104, 118, 126, 140, 160, 172, 186, 210, 236]) { await h.wait(t - last); last = t; await h.shot(`50-shift${String(t).padStart(3, '0')}`); }
    await h.page.close();
  },
  async p2() {
    const h = await fight();
    await h.run(() => { const g = window.__game; g.world.flags.infiniteHp = true; g.world.gimmicks.bossRoom.boss.hp = 300; });
    await h.until("b.stage === 'wreck'"); await h.wait(20); await h.shot('60-hover');
    await h.until("s.mode === 'debris'"); await h.wait(30); await h.shot('61-gather'); await h.until("b.chunks.some((c) => c.state === 'aim')"); await h.wait(20); await h.shot('62-aim'); await h.wait(16); await h.shot('63-fly'); await h.wait(40); await h.shot('64-fly');
    await h.until("s.mode === 'airDash'"); await h.wait(20); await h.shot('65-prep'); await h.until('s.locked'); await h.wait(12); await h.shot('66-lock'); await h.until("s.step === 'active'"); await h.wait(8); await h.shot('67-dash'); await h.until("s.step === 'recover'"); await h.wait(20); await h.shot('68-recover');
    await h.keys(['KeyZ'], 3); await h.wait(40); await h.shot('69-jump');
    await h.page.close();
  },
  async defeat() {
    const h = await fight();
    await h.run(() => { const g = window.__game; g.world.flags.infiniteHp = true; g.world.gimmicks.bossRoom.boss.hp = 300; });
    await h.until("b.stage === 'wreck'"); await h.wait(150);
    await h.run(() => { const w = window.__game.world; w.combatSys.defeat(w.gimmicks.bossRoom.boss); });
    let last = 0;
    for (const t of [3, 20, 45, 80, 130, 200]) { await h.wait(t - last); last = t; await h.shot(`80-defeat${String(t).padStart(3, '0')}`); }
    await h.until("d.phase === 'end'", 500, ['ArrowDown']); await h.wait(20); await h.shot('81-notice');
    await h.page.close();
  },
};
await Promise.all(groups.map((g) => G[g]()));
await browser.close();
console.log(errors.length ? errors : 'no errors');
process.exit(errors.length ? 1 : 0);
