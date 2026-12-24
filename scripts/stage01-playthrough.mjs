// Fixed-tick playthrough with unmodified AI and damage. Use only with a local Vite dev server.
// Run: node scripts/stage01-playthrough.mjs [viteURL]. No player save is shared with Playwright.
// The bot may die or exhaust the retry budget. This is a visual smoke test, not a deterministic CI gate.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
mkdirSync('screenshots/run', { recursive: true });
const b = await chromium.launch();
try {
  let page = await b.newPage({ viewport: { width: 640, height: 360 } });
  page.on('console', (m) => {
    if (m.type() === 'log' || m.type() === 'error') console.log(m.text());
  });
  await page.goto(process.argv[2] || 'http://localhost:5173/');
  await page.waitForFunction(() => window.__game?.loop.running);
  let result = await page.evaluate(async () => {
    const game = window.__game;
    game.loop.stop();
    game.menuChoose('new');
    const { InputState } = await import('/src/core/Actions.ts');
    const { atBossState } = await import('/src/enemies/AtBossAI.ts');
    const w = game.world,
      p = w.player,
      r = game.raid,
      d = r.s1;
    const { cyclePhase } = await import('/src/gimmicks/GimmickData.ts');

    let oldHp = 100;
    let since = 0,
      last = '',
      lastX = 0,
      stuck = 0,
      prev = [],
      shots = {},
      complete = false;
    function snap(name) {
      if (shots[name]) return;
      game.render(1);
      shots[name] = document.querySelector('#game').toDataURL().split(',')[1];
    }
    for (let i = 0; i < 60000; i++) {
      let x = p.cx,
        tx = x / 16,
        z = w.zone.id,
        at = d.bossEnemy,
        s = atBossState(at);
      if (d.boss === 'fight' && p.hp < oldHp)
        console.log('damage', s.mode, s.step, s.t.toFixed(2), p.hp, Math.round(x - at.cx), p.move, at.hp);
      oldHp = p.hp;
      if (last !== z + ' ' + d.boss + ' ' + w.deaths || i % 2500 === 0) {
        console.log(
          i,
          z,
          d.boss,
          w.deaths,
          tx.toFixed(2),
          (p.feetY / 16).toFixed(2),
          p.hp,
          p.move,
          at.hp,
          r.phase,
          d.doc?.step,
        );
        last = z + ' ' + d.boss + ' ' + w.deaths;
        since = i;
      }
      if (i - since > 4800 || w.deaths > 21) {
        snap('stuck');
        break;
      }
      let held = [],
        press = [];
      if (d.clear) {
        complete = true;
        console.log('CLEAR', i, w.deaths, p.hp);
        break;
      }
      if (r.cutscene || d.doc) {
        if (i % 5 === 0) press.push('confirm');
      } else if (z === 'dataroom') {
        const next = ['term1', 'term2', 'term3', 'term4'][d.terminalsDone.size];
        if (next) {
          const dx = r.point(next).x - x;
          if (Math.abs(dx) < 7) press.push('confirm');
          else held.push(dx > 0 ? 'right' : 'left');
        }
      } else {
        held = ['right'];
        // Keep the sword combo in range. Let the last wave descend before leaving the room.
        const targets = w.enemies
          .filter(
            (e) =>
              !e.down &&
              !e.dropping &&
              (e.def.guard || (e.def.atBoss && d.boss === 'fight')) &&
              Math.abs(e.feetY - p.feetY) < 85,
          )
          .sort((a, b) => Math.abs(a.cx - x) - Math.abs(b.cx - x));
        const e = targets[0],
          dx = e ? e.cx - x : 9999,
          dist = Math.abs(dx);
        const locked = w.gimmicks.zones.some((a) => a.state === 'locked');
        if (e && ((dist < 132 && (dx > 0 || locked)) || d.boss === 'fight' || locked)) {
          const dir = dx > 0 ? 'right' : 'left';
          const isBoss = e.def.atBoss;
          held = [dir];
          if (dist < (isBoss ? 108 : 64) && p.facing === Math.sign(dx)) held = [];
          if (dist < (isBoss ? 123 : 80) && i % 4 === 0) press.push('attack');
          if (!isBoss && dist < 85 && w.combat.state !== 'none') snap(e.def.kind);
        } else if (locked && tx > 640 && tx < 660) held = [];
        for (const [a, b] of [
          [212, 227],
          [252, 274],
          [870, 884],
          [1104, 1120],
        ]) {
          if (p.grounded && tx > a - 9.5 && tx < a - 7 && p.move !== 'dash') press.push('dash');
          if (p.grounded && tx > a - 0.95 && tx < a + 0.4) press.push('jump');
          if (!p.grounded && tx > a && tx < b && p.vel.y > -60 && p.airDashesLeft > 0) press.push('dash');
        }
        if (p.move === 'dash' || p.move === 'airDash') held.push('dash');
        if (p.grounded && Math.abs(x - lastX) < 0.5) stuck++;
        else stuck = 0;
        if (stuck > 3 && i % 6 === 0) press.push('jump');
        if ((p.move === 'wallCling' || p.move === 'wallClimb') && i % 8 === 0) press.push('jump');
        if (!p.grounded) held.push('jump');
        for (let c of w.gimmicks.crushers)
          if (
            x > c.spec.x - 60 &&
            x < c.spec.x - 10 &&
            c.phase !== 'idle' &&
            !(c.phase === 'warn' && c.k < 0.24) &&
            !(c.phase === 'up' && c.k > 0.88)
          ) {
            held = [];
            press = [];
          }
        for (let f of w.gimmicks.floors)
          if (
            x > f.x - 54 &&
            x < f.x - 13 &&
            p.grounded &&
            tx > 952 &&
            cyclePhase(f.cycle, w.gimmicks.time).phase !== 'off'
          )
            press.push('jump');
        for (let f of w.gimmicks.emitters)
          if (
            f.dir === 'down' &&
            x > f.x - 62 &&
            x < f.x - 19 &&
            cyclePhase(f.cycle, w.gimmicks.time).phase === 'on'
          ) {
            held = [];
            press = [];
          }
      }
      // Boss-specific evasions override the route follower.
      if (d.boss === 'fight' && !p.dead) {
        const diff = at.cx - x,
          range = Math.abs(diff),
          dir = diff > 0 ? 'right' : 'left',
          away = diff > 0 ? 'left' : 'right';
        held = range > 88 || p.facing !== Math.sign(diff) ? [dir] : [];
        press = range < 127 && i % 4 === 0 ? ['attack'] : [];
        if (s.mode === 'slam' && s.step === 'wind' && s.t > (s.phase2 ? 0.4 : 0.55)) {
          if (p.grounded) press = ['jump'];
        }
        if (s.mode === 'charge' && s.step !== 'open') {
          const rem = s.step === 'wind' ? (s.phase2 ? 0.8 : 0.95) - s.t : 0;
          if (rem < 0.27) {
            press = [];
            if (p.grounded && range < 180 && rem < 0.18) press = ['jump'];
            if (!p.grounded || range < 68) held = [s.dir > 0 ? 'left' : 'right'];
          }
        }
        if (s.mode === 'floor' && s.zoneState !== 'none') {
          const safe = [...Array(80)]
            .map((_, j) => s.x0 + 20 + j * 9)
            .filter(
              (v) =>
                v < s.x1 - 18 &&
                !s.zones.some((q) => v > q.x - 14 && v < q.x + q.w + 14) &&
                Math.abs(v - at.cx) > 65 &&
                Math.sign(v - at.cx) === Math.sign(x - at.cx),
            )
            .sort((a, b) => Math.abs(Math.abs(at.cx - a) - 90) - Math.abs(Math.abs(at.cx - b) - 90))[0];
          if (safe && Math.abs(safe - x) > 5) {
            held = [safe > x ? 'right' : 'left'];
            press = [];
          } else if (!safe && s.zoneState === 'on' && p.grounded) press = ['jump'];
          else if (safe) held = [];
          if (!safe && s.t > 1.72 && p.grounded) press = ['jump'];
          if (!safe && s.zoneState === 'on' && !p.grounded && p.vel.y > 0 && p.airDashesLeft > 0) {
            held = [away];
            press = ['dash'];
          }
        }
        if (s.mode === 'overload' && s.step !== 'open' && (s.t > 0.32 || s.step === 'act')) {
          if (range < 208) {
            held = [away];
            press = [];
          } else {
            held = [];
            press = [];
          }
        }
        const bullets = w.combatSys.projectiles.filter((o) => o.team === 'enemy' && o.vx * (x - o.x) > 0);
        if (s.mode === 'shots' && ((s.step === 'wind' && s.t > 0.33) || s.step === 'act' || bullets.length)) {
          if (range < 230) held = [away];
          else held = [];
          press = [];
          if (p.grounded && bullets.some((o) => Math.abs(o.x - x) < 90 && o.y > p.feetY - 116)) press = ['jump'];
          if (!p.grounded && p.vel.y > 0 && p.airDashesLeft && s.shots > 1) {
            held = [dir];
            press = ['dash'];
          }
        }
        if (!p.grounded) held.push('jump');
      }
      lastX = x;
      held = [...new Set(held.concat(press))];
      const released = prev.filter((k) => !held.includes(k));
      w.update(InputState.of({ held, pressed: press, released }));
      prev = held;
      if (i % 12 === 0) game.render(1);
      if (tx > 1069 && tx < 1071) snap('staff');
    }
    return { complete, shots };
  });
  for (let [name, data] of Object.entries(result.shots))
    writeFileSync('screenshots/run/' + name + '.png', Buffer.from(data, 'base64'));
  if (!result.complete) throw new Error('Playthrough ended before STAGE CLEAR');
} finally {
  await b.close();
}
