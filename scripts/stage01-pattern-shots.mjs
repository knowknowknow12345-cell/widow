// Usage: npm run dev, then node scripts/stage01-pattern-shots.mjs [outDir] [viteURL].
// Use the actual fixed-tick world + renderer; pause RAF to catch even a one-tick shot.
// Isolated no-save dev entry. Invulnerability and HP staging are for pattern coverage only.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2] || 'screenshots/patterns';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push(r.url());
  });
  await page.goto((process.argv[3] || 'http://localhost:5173') + '/?stage=raid4&from=research&s1=beacon=preBoss');
  await page.waitForFunction(() => window.__game?.loop.running);
  const shots = await page.evaluate(async () => {
    const game = window.__game;
    game.loop.stop();
    const { InputState } = await import('/src/core/Actions.ts');
    const { atBossState } = await import('/src/enemies/AtBossAI.ts');
    const w = game.world,
      r = game.raid,
      d = r.s1,
      e = d.bossEnemy;
    w.flags.infiniteHp = true;
    // Repeatable capture sequence in this disposable page only. Never used in the playthrough.
    let seed = 0x5101;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const shots = {};
    const shoot = (id) => {
      if (shots[id]) return;
      game.render(1);
      shots[id] = document.querySelector('#game').toDataURL().split(',')[1];
    };
    const required = ['slam', 'charge', 'shots', 'floor', 'overload'].flatMap((n) =>
      ['wind', 'act', 'open'].map((s) => n + '-' + s),
    );
    for (let i = 0; i < 30000; i++) {
      const held = d.boss === 'idle' ? ['right'] : [];
      if (d.boss === 'fight' && Math.abs(w.player.cx - e.cx) > 255) held.push(w.player.cx > e.cx ? 'left' : 'right');
      w.update(InputState.of({ held, pressed: r.dialogue.view.waiting && i % 3 === 0 ? ['confirm'] : [] }));
      const s = atBossState(e);
      if (i % 6 === 0) game.render(1);
      if (d.boss === 'intro' && s.mode === 'boot' && s.t > 0.9) shoot('boot');
      if (d.boss === 'fight') {
        if (s.mode === 'phaseShift' && s.t > 0.45) shoot('phase2');
        if (
          (s.step === 'wind' && s.t > (s.mode === 'floor' ? 1.1 : 0.48)) ||
          // At the wall the charge may have only one active tick.
          (s.step === 'act' && (s.mode === 'charge' || ((s.mode !== 'shots' || s.shots > 0) && s.t >= (s.mode === 'overload' ? 0.19 : 0.065)))) ||
          (s.step === 'open' && s.t > 0.25)
        )
          shoot(s.mode + '-' + s.step);
        if (!s.phase2 && required.slice(0, 12).every((k) => shots[k])) e.hp = 400;
        if (required.every((k) => shots[k])) {
          e.hp = 0;
          e.incapacitate();
        }
      }
      if (e.down) {
        if (e.downTimer >= 45) shoot('burst');
        if (e.downTimer >= 158) {
          shoot('wreck');
          break;
        }
      }
    }
    if (!required.every((k) => shots[k])) throw Error('Missing ' + required.filter((k) => !shots[k]));
    return shots;
  });
  for (const [name, b64] of Object.entries(shots))
    writeFileSync(out + '/' + name + '.png', Buffer.from(b64, 'base64'));
  console.log(Object.keys(shots));
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await browser.close();
}
