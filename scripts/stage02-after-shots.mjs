// After VICTOR CROSS (STAGE 02 클리어 후 시나리오): his end, the office, the computer, the clear screen; in real Chromium (dist build), real key events, fixed ticks:
//   npm run build && node scripts/stage02-after-shots.mjs [outDir] [finale,office,pc] [scale]
// Nothing is saved (`?stage=stage02`). Every line is photographed when it is complete.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = Number(process.env.PORT || 4839), OUT = process.argv[2] || 'screenshots/stage02-after', groups = (process.argv[3] || 'finale,office,pc').split(','), SCALE = Number(process.argv[4] || 1);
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
/** After the boss: state of the save set by hand, she walks in. */
async function after(patch) {
  const h = await open();
  await h.run((p) => { const d = window.__game.stage02; Object.assign(d.s, p); const r = window.__game.world.gimmicks.bossRoom; r.beaten = true; if (p.victorExecuted) r.executed = true; r.reset(); if (p.clerkDead) d.office.layDown(); }, { bossIntroSeen: true, bossDefeated: true, ...patch });
  return h;
}
/** Photographs every line of the scene that runs, until `end`. */
async function lines(h, name, end) {
  for (let i = 0; i < 60; i++) {
    await h.until(`(${end}) || d.dialogue.view.waiting`, 1500);
    if (await h.run((e) => new Function('g', 'w', 'd', `return ${e}`)(window.__game, window.__game.world, window.__game.stage02), end)) return;
    await h.shot(`${name}-${String(i).padStart(2, '0')}`);
    await h.tap('KeyZ');
  }
}

const G = {
  async finale() {
    const h = await open();
    await h.run(() => { window.__game.stage02.s.bossIntroSeen = true; });
    await h.until("d.phase === 'boss'", 600, ['ArrowRight']); await h.wait(2); await h.tap('KeyC'); await h.until("b.stage === 'fight'");
    await h.run(() => { const g = window.__game; g.world.flags.infiniteHp = true; g.world.gimmicks.bossRoom.boss.hp = 300; });
    await h.until("b.stage === 'wreck'"); await h.until("b.chunks.some((c) => c.state === 'aim')");
    await h.run(() => { const w = window.__game.world; w.flags.infiniteHp = false; w.combatSys.defeat(w.gimmicks.bossRoom.boss); });
    let last = 0;
    for (const t of [3, 20, 45, 80]) { await h.wait(t - last); last = t; await h.shot(`10-fall${String(t).padStart(3, '0')}`); }
    await h.until("s.clip === 'pant'"); await h.wait(60);
    for (let i = 0; i < 2; i++) { await h.until('d.dialogue.view.waiting'); await h.shot(`11-line${i}`); await h.tap('KeyZ'); }
    await h.until("w.player.move === 'dash'"); await h.shot('12-dash0'); await h.wait(4); await h.shot('12-dash1');
    await h.until("s.clip === 'cut'"); await h.shot('13-cut00');
    last = 0; for (const t of [6, 16, 20, 26, 34, 46, 70, 100]) { await h.wait(t - last); last = t; await h.shot(`13-cut${String(t).padStart(2, '0')}`); }
    // what is left of him goes into her thread (scene, then the card of the technique)
    await lines(h, '13-absorb', "d.phase === 'absorbCard'"); await h.wait(90); await h.shot('13-card');
    for (let i = 0; i < 20 && await h.run(() => window.__game.stage02.phase === 'absorbCard'); i++) { await h.tap('Enter'); await h.wait(20); }
    await h.until("d.phase === 'play'"); await h.wait(20); await h.shot('14-free');
    await h.until('w.player.cx > b.x1 - 10', 300, ['ArrowRight']); await h.shot('15-door');
    await h.page.close();
  },
  async office() {
    const h = await after({ victorExecuted: true });
    await h.until("d.phase === 'office'", 1500, ['ArrowRight']); await h.wait(30); await h.shot('20-in');
    await lines(h, '21-line', "d.office.raise > 0 || d.phase !== 'office'");
    await h.wait(24); await h.shot('22-raise'); await h.until('d.dialogue.view.fade >= 1'); await h.wait(30); await h.shot('22-dark');
    await h.until('d.office.dead && d.dialogue.view.fade <= 0'); await h.wait(20); await h.shot('23-dead');
    await h.until("d.phase === 'play'"); await h.until('d.atPc', 300, ['ArrowRight']); await h.wait(10); await h.shot('24-prompt');
    await h.page.close();
  },
  async pc() {
    const h = await after({ victorExecuted: true, clerkQuestioned: true, clerkDead: true });
    await h.until('d.atPc', 1500, ['ArrowRight']); await h.wait(5);
    await h.tap('KeyZ', 40); await h.shot('30-connect'); await h.wait(50); await h.shot('30-granted');
    await h.until("d.terminal.step === 'list'"); await h.wait(20); await h.shot('31-list');
    for (let i = 0; i < 5; i++) { await h.wait(25); await h.tap('KeyZ'); await h.wait(70); await h.shot(`32-file${i + 1}`); await h.tap('KeyZ'); if (i === 2) { await h.wait(10); await h.shot('33-list'); } }
    await h.until('d.dialogue.view.waiting'); await h.shot('34-found'); await h.tap('KeyZ');
    await h.until("d.terminal.step === 'saving'"); await h.wait(50); await h.shot('35-saving'); await h.until("d.terminal.step === 'saved'"); await h.wait(20); await h.shot('36-saved');
    await h.until("d.phase === 'clear'"); await h.wait(150); await h.shot('37-clear');
    await h.page.close();
  },
};
await Promise.all(groups.map((g) => G[g]()));
await browser.close();
console.log(errors.length ? errors : 'no errors');
process.exit(errors.length ? 1 : 0);
