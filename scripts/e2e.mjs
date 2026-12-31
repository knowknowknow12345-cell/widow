// End-to-end check in a real Chromium, keyboard only: build -> vite preview -> drive the game with real key events.
// Usage: npm run build && npm run e2e            all parts side by side, each with its own server and browser
//        node scripts/e2e.mjs <part>             one part: play (controls, zones), raid (opening, tutorial, sections),
//                                                home (interlude, home base, setting out), stage02 (wire, spikes, water, last door),
//                                                memories, stage03 (MISSION SELECT, the call, SCRAP CRUSHER, a part, the last gate),
//                                                stage04 (the control room, a record, a part, the last door, home)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PARTS = ['play', 'raid', 'home', 'stage02', 'memories', 'stage03', 'stage04'], part = process.argv[2];
if (!part) {
  const runs = await Promise.all(PARTS.map((name) => new Promise((ok) => {
    const c = spawn(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'pipe' });
    let out = '';
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
    c.on('exit', (code) => ok({ name, code, out }));
  })));
  let good = 0, all = 0;
  for (const r of runs) {
    console.log(`--- ${r.name}\n${r.out.trim()}`);
    const n = /(\d+)\/(\d+) checks passed/.exec(r.out);
    if (n) { good += Number(n[1]); all += Number(n[2]); }
  }
  console.log(`\n${good}/${all} checks passed in ${runs.length} parts`);
  process.exit(runs.every((r) => r.code === 0) && all > 0 ? 0 : 1);
}
if (!PARTS.includes(part)) { console.error(`unknown part "${part}": ${PARTS.join(', ')}`); process.exit(2); }

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }

mkdirSync('screenshots', { recursive: true });
const PORT = 4179 + PARTS.indexOf(part);
const ROOT = process.env.E2E_BASE || '/'; // E2E_BASE=/widow/: under a sub-path, as on GitHub Pages
const base = `http://127.0.0.1:${PORT}${ROOT}`;
const url = `${base}?stage=test`;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--base', ROOT, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('preview did not start')), 20000);
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(to); res(); } });
  server.on('exit', (c) => rej(new Error('preview exited ' + c)));
});
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });

const browser = await chromium.launch();
const errors = [];
const openPage = async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return page;
};

/** Controls, combat, wire, surfaces, debug panel and every zone of the test map. */
async function play() {
  const page = await openPage();
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.world.time.frame > 30, null, { timeout: 10000 });
  check('page loads and game loop runs', true);

  const st = () => page.evaluate(() => {
    const w = window.__game.world, p = w.player;
    return { x: p.box.x, y: p.box.y, vx: p.vel.x, vy: p.vel.y, move: p.move, grounded: p.grounded, frame: w.time.frame,
      wire: w.thread.phase, wireFired: w.thread.fired, wireResult: w.thread.lastResult, spins: w.thread.spins, cooldown: w.thread.cooldown,
      combat: w.combat.state, attack: w.combat.attack ? w.combat.attack.id : null, attackKind: w.combat.attack ? w.combat.attack.kind : null,
      weapon: w.combat.weapon, switches: w.combat.weaponSwitches, hp: p.hp };
  });
  const wait = (ms) => page.waitForTimeout(ms);
  /** Reset to a zone, optionally placing the player (feet) at x,y. */
  const goto = (zone, x, y) => page.evaluate(([z, px, py]) => {
    const w = window.__game.world;
    w.teleport(z);
    if (px !== undefined) { w.player.placeAt(px, py); w.player.vel.set(0, 0); }
    w.thread.reset(); w.thread.cooldown = 0;
  }, [zone, x, y]);
  /** Poll a predicate on the world for `ms`, return true when it held once. */
  const sawDuring = (ms, fn) => page.evaluate(([ms, src]) => new Promise((ok) => {
    const f = new Function('w', 'return (' + src + ')(w)');
    const t0 = performance.now();
    const loop = () => {
      if (f(window.__game.world)) return ok(true);
      if (performance.now() - t0 > ms) return ok(false);
      requestAnimationFrame(loop);
    };
    loop();
  }), [ms, fn.toString()]);

  await page.click('#game');
  await goto('A');
  await wait(200);

  // ---------------------------------------------------------------- input basics
  let s0 = await st();
  await page.keyboard.down('ArrowRight');
  await wait(400);
  await page.keyboard.up('ArrowRight');
  let s1 = await st();
  check('→ moves the player right (keyboard only)', s1.x > s0.x + 60, `dx=${(s1.x - s0.x).toFixed(1)}`);
  await wait(50);
  const stopA = await st();
  await wait(250);
  const stopB = await st();
  check('releasing → stops instantly (no slide)', stopA.vx === 0 && stopB.x === stopA.x && stopB.move === 'idle',
    `vx=${stopA.vx} drift=${(stopB.x - stopA.x).toFixed(2)} move=${stopB.move}`);
  await page.keyboard.down('ArrowRight');
  await wait(200);
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.up('ArrowRight');
  const rev = await sawDuring(80, (w) => w.player.vel.x === -w.tuning.runSpeed && w.player.facing === -1);
  await page.keyboard.up('ArrowLeft');
  check('opposite arrow reverses instantly', rev);
  await wait(100);

  const scrollY = await page.evaluate(() => window.scrollY);
  for (const k of ['ArrowDown', 'ArrowUp', 'Space', 'Tab']) await page.keyboard.press(k);
  check('arrow keys / space / tab never scroll or move focus', (await page.evaluate(() => window.scrollY)) === scrollY
    && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'game');

  await wait(200);
  s0 = await st();
  await page.keyboard.down('KeyZ');
  let minY = s0.y;
  for (let i = 0; i < 12; i++) { await wait(30); minY = Math.min(minY, (await st()).y); }
  await page.keyboard.up('KeyZ');
  check('Z jumps (height ≥ 100px)', s0.y - minY > 100, `h=${(s0.y - minY).toFixed(0)}`);
  await wait(800);

  // C dash (held: the dash lasts while C is down)
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyC');
  const dashSeen = await sawDuring(300, (w) => w.player.move === 'dash' && Math.abs(w.player.vel.x - 620) < 1);
  await page.keyboard.up('KeyC');
  await page.keyboard.up('ArrowRight');
  check('C ground dash at 620 px/s', dashSeen);
  await wait(400);

  // variable dash: tap vs hold, release ends it at once, maximum = old fixed length, no repeat while held
  const dashTrial = async (holdMs) => {
    await goto('A');
    await wait(250);
    const x0 = (await st()).x;
    await page.keyboard.down('KeyC');
    await wait(holdMs);
    const stillDashing = (await st()).move === 'dash';
    await page.keyboard.up('KeyC');
    const endedFast = await sawDuring(60, (w) => w.player.move !== 'dash');
    const xEnd = (await st()).x;
    await wait(300);
    const x1 = (await st()).x;
    return { dist: x1 - x0, slide: Math.abs(x1 - xEnd), stillDashing, endedFast };
  };
  const tap = await dashTrial(60), mid = await dashTrial(170), long = await dashTrial(900);
  check('variable dash: a short press dashes less far than a longer one, the longest stops at the maximum',
    tap.dist > 5 && mid.dist > tap.dist + 25 && long.dist > mid.dist + 15 && long.dist < 0.32 * 620 + 30,
    JSON.stringify({ tap: tap.dist.toFixed(0), mid: mid.dist.toFixed(0), long: long.dist.toFixed(0) }));
  check('variable dash: releasing C ends the dash within a few frames, no slide after it',
    mid.stillDashing && mid.endedFast && tap.slide === 0 && mid.slide === 0 && long.slide === 0, JSON.stringify({ tap, mid }));
  check('variable dash: holding C past the maximum does not dash again', !long.stillDashing, JSON.stringify(long));

  // dash jump keeps speed, also after C is released
  await goto('A');
  await wait(250);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyC');
  await wait(60);
  await page.keyboard.down('KeyZ');
  await wait(30);
  await page.keyboard.up('KeyC');
  const dj = await sawDuring(400, (w) => !w.player.grounded && w.player.dashJump && w.player.vel.x === w.tuning.dashJumpSpeed);
  await page.keyboard.up('KeyZ');
  await page.keyboard.up('ArrowRight');
  check('C then Z = dash jump at dash-jump speed (kept after C is released)', dj);
  await wait(800);

  // dash attack: X during a ground dash, completes after C is released, no slide afterwards
  const dashAtk = async (air) => {
    await goto('A');
    await wait(250);
    await page.keyboard.down('ArrowRight');
    if (air) {
      await page.keyboard.down('KeyZ');
      await wait(120);
      await page.keyboard.up('KeyZ');
    }
    await page.keyboard.down('KeyC');
    const dashing = await sawDuring(200, (w) => w.player.move === 'dash' || w.player.move === 'airDash');
    const clipDash = await page.evaluate(() => window.__game.renderer.anim.baseClip);
    await page.keyboard.press('KeyX');
    const started = await sawDuring(150, (w) => w.combat.attack && w.combat.attack.kind === 'dash' && w.player.move !== 'dash' && w.player.move !== 'airDash' && w.leavesAfterImages());
    await page.keyboard.up('KeyC'); // released at once: the attack still plays to the end
    await page.keyboard.up('ArrowRight');
    const kept = await sawDuring(80, (w) => w.combat.attack && w.combat.attack.kind === 'dash' && w.player.forceVelX !== null);
    await page.screenshot({ path: `screenshots/e2e-dash-attack-${air ? 'air' : 'ground'}.png` });
    const pose = await page.evaluate(() => ({ full: window.__game.renderer.anim.rig.bone('ThighNear').angle }));
    const ended = await sawDuring(600, (w) => w.combat.state === 'none');
    await wait(air ? 700 : 100);
    const xa = (await st()).x;
    await wait(250);
    const xb = (await st()).x;
    return { dashing, clipDash, started, kept, ended, slide: Math.abs(xb - xa), pose };
  };
  const dg = await dashAtk(false);
  check('dash attack: X during a ground dash attacks, the dash state ends, afterimages stay', dg.dashing && dg.started, JSON.stringify(dg));
  check('dash attack: releasing C does not cancel it; no slide after it', dg.kept && dg.ended && dg.slide === 0, JSON.stringify(dg));
  const da = await dashAtk(true);
  check('dash attack: X during an air dash attacks too (air dash uses the dash motion)', da.dashing && ['dashStart', 'dash'].includes(da.clipDash) && da.started && da.ended && da.slide === 0, JSON.stringify(da));
  // dash jump + X = the normal air attack
  await goto('A');
  await wait(250);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyC');
  await wait(60);
  await page.keyboard.down('KeyZ');
  await wait(80);
  await page.keyboard.up('KeyC');
  await page.keyboard.press('KeyX');
  const djAir = await sawDuring(200, (w) => w.combat.attack && w.combat.attack.kind === 'air');
  await page.keyboard.up('KeyZ');
  await page.keyboard.up('ArrowRight');
  check('dash jump + X = normal air attack (not a dash attack)', djAir);
  await wait(800);

  // mouse does nothing for gameplay
  s0 = await st();
  const box = await page.locator('#game').boundingBox();
  for (const b of ['left', 'right', 'middle']) await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.3, { button: b });
  await wait(150);
  s1 = await st();
  check('mouse clicks do not attack / wire / move', s1.wireFired === s0.wireFired && s1.combat === 'none' && Math.abs(s1.x - s0.x) < 2,
    `wire ${s0.wireFired}->${s1.wireFired} combat=${s1.combat}`);
  const prevented = await page.evaluate(() => {
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    document.getElementById('game').dispatchEvent(ev);
    return ev.defaultPrevented;
  });
  check('context menu suppressed on canvas', prevented);

  // OS key repeat: a held S switches weapon once
  s0 = await st();
  await page.keyboard.down('KeyS');
  await page.keyboard.down('KeyS'); // Playwright sends repeat=true for an already held key
  await page.keyboard.down('KeyS');
  await wait(80);
  await page.keyboard.up('KeyS');
  s1 = await st();
  check('key repeat is ignored (held S = one weapon switch)', s1.switches - s0.switches === 1, `switches=${s1.switches - s0.switches}`);

  // A/S cycle with wrap
  const seq = [];
  for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyS'); await wait(40); seq.push((await st()).weapon); }
  await page.keyboard.press('KeyA'); await wait(40);
  const afterA = (await st()).weapon;
  check('S cycles 3 weapons (no whip, no spear) with wrap-around, A goes back', seq.join(',') === 'bind,sword,needle' && afterA === 'sword',
    `${seq.join(',')} / A→${afterA}`);

  // sword slash sprite effects (검격 이펙트): combo sheets, no stacking, charge shockwave on the floor
  await goto('A'); await wait(150);
  const fxWatch = () => page.evaluate(() => {
    const g = window.__fxWatch = { kinds: [], maxSword: 0, marks: 0, impacts: 0, on: true };
    const loop = () => {
      const w = window.__game.world;
      for (const s of w.fx.sprites) if (!g.kinds.includes(s.kind)) g.kinds.push(s.kind);
      g.maxSword = Math.max(g.maxSword, w.fx.sprites.filter((s) => s.group === 'playerSword').length);
      g.marks = Math.max(g.marks, w.fx.groundMarks.length);
      if (g.on) requestAnimationFrame(loop);
    };
    loop();
  });
  const fxResult = () => page.evaluate(() => { const g = window.__fxWatch; g.on = false; const w = window.__game.world; return { ...g, left: w.fx.sprites.length }; });
  await fxWatch();
  for (let i = 0; i < 8; i++) { await page.keyboard.press('KeyX'); await wait(90); }
  await wait(900);
  const fx1 = await fxResult();
  check('sword combo plays slash_01 → 02 → 03 sprites, one at a time, none left after', ['slash_01', 'slash_02', 'slash_03'].every((k) => fx1.kinds.includes(k)) && fx1.maxSword === 1 && fx1.left === 0, JSON.stringify(fx1));
  await goto('A'); await wait(150);
  await fxWatch();
  await page.keyboard.down('KeyX'); await wait(1100); await page.keyboard.up('KeyX');
  await wait(1000);
  const fx2 = await fxResult();
  check('charged sword: slash_03 + ground shockwave + floor mark, all gone after', fx2.kinds.includes('slash_03') && fx2.kinds.includes('slash_charge_impact') && fx2.marks === 1 && fx2.left === 0, JSON.stringify(fx2));

  // blur clears held keys
  await page.keyboard.down('ArrowRight');
  await wait(100);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await wait(150);
  const a = await st();
  await wait(300);
  const b = await st();
  await page.keyboard.up('ArrowRight');
  check('focus loss releases held keys (player stops)', Math.abs(b.x - a.x) < 4, `drift=${(b.x - a.x).toFixed(2)}`);
  await page.click('#game');

  // ---------------------------------------------------------------- X attack / charge
  await goto('E');
  await wait(200);
  await page.keyboard.press('KeyX');
  check('X press attacks immediately', await sawDuring(200, (w) => w.combat.state === 'attack'));
  await wait(600);
  await page.keyboard.down('KeyX');
  await wait(1100);
  await page.keyboard.up('KeyX');
  check('hold X ≥0.8s then release = charge attack', await sawDuring(400, (w) => w.combat.attack && w.combat.attack.kind === 'charge'));
  await wait(800);

  // ---------------------------------------------------------------- wire
  // ↑+V on a ceiling in zone D (beam at x 304..312, y 44*16)
  await goto('D', 308 * 16, 70 * 16);
  await wait(250);
  await page.keyboard.down('ArrowUp');
  await wait(40);
  await page.keyboard.press('KeyV');
  await wait(60);
  await page.keyboard.up('ArrowUp');
  s1 = await st();
  const wireUp = await page.evaluate(() => ({ dir: window.__game.world.thread.dir, res: window.__game.world.thread.lastResult }));
  check('↑+V fires straight up and grabs terrain', wireUp.res === 'terrain' && Math.abs(wireUp.dir.y + 1) < 1e-6, JSON.stringify(wireUp));
  check('terrain wire has no cooldown', s1.cooldown === 0, `cooldown=${s1.cooldown.toFixed(2)}`);
  await page.screenshot({ path: 'screenshots/e2e-wire-up.png' });
  await wait(1500);

  // ↗ held: no diagonal wire (STAGE 02 명세 9), it goes straight up
  await goto('D', 308 * 16, 70 * 16);
  await wait(200);
  await page.keyboard.down('ArrowUp'); await page.keyboard.down('ArrowRight');
  await wait(40);
  await page.keyboard.press('KeyV');
  await wait(60);
  await page.keyboard.up('ArrowUp'); await page.keyboard.up('ArrowRight');
  const diag = await page.evaluate(() => window.__game.world.thread.dir);
  check('↗+V: no diagonal wire, fires straight up', diag.x === 0 && diag.y === -1, JSON.stringify(diag));

  // enemy wire → automatic spin slash
  await page.evaluate(() => { window.__game.world.flags.aiStop = true; });
  await goto('E', 442 * 16 - 170, 70 * 16);
  await wait(200);
  await page.keyboard.press('ArrowRight');
  await wait(100);
  s0 = await st();
  await page.keyboard.press('KeyV');
  const dbgWire = await page.evaluate(() => { const t = window.__game.world.thread; return `${t.phase} ${t.lastResult} ${t.lastAbort}`; });
  const spun = await sawDuring(1200, (w) => w.player.move === 'wireSpin' && w.player.spinInvuln > 0);
  await wait(500);
  s1 = await st();
  check('V at an enemy: chase + automatic spin slash with invulnerability', spun && s1.spins === s0.spins + 1 && s1.wireResult === 'enemy',
    `spins ${s0.spins}->${s1.spins} result=${s1.wireResult} at-press=${dbgWire} abort=${await page.evaluate(() => window.__game.world.thread.lastAbort)}`);
  const cdE = await page.evaluate(() => ({ cd: window.__game.world.thread.cooldown, total: window.__game.world.thread.cooldownTotal, fired: window.__game.world.thread.fired }));
  check('enemy wire cooldown (1.5s) starts on press', cdE.total === 1.5 && cdE.cd > 0, JSON.stringify(cdE));
  await page.keyboard.press('KeyV');
  await wait(50);
  check('V during cooldown does nothing', (await st()).wireFired === cdE.fired);
  await page.evaluate(() => { window.__game.world.flags.aiStop = false; });

  // ---------------------------------------------------------------- one-wall climb with real key timing
  await goto('C', 220 * 16 - 9, 70 * 16);
  await wait(200);
  const yStart = (await st()).y;
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyZ'); await wait(220); await page.keyboard.up('KeyZ');
  let best = yStart;
  for (let i = 0; i < 10; i++) {
    await page.keyboard.down('KeyZ');
    await wait(120);
    await page.keyboard.up('KeyZ');
    await wait(50);
    best = Math.min(best, (await st()).y);
  }
  await page.keyboard.up('ArrowRight');
  check('one-wall climb with real Z taps gains height', yStart - best > 300, `gain=${(yStart - best).toFixed(0)}px`);
  await wait(300);

  // ---------------------------------------------------------------- pause
  await goto('A');
  await page.keyboard.press('Escape');
  await wait(50);
  const f0 = (await st()).frame;
  await wait(300);
  const f1 = (await st()).frame;
  await page.keyboard.press('Escape');
  await wait(200);
  const f2 = (await st()).frame;
  check('ESC pauses and resumes', f1 === f0 && f2 > f1 + 5, `paused Δ=${f1 - f0}, resumed Δ=${f2 - f1}`);

  // ---------------------------------------------------------------- debug panel (keyboard only)
  await page.keyboard.press('F1');
  await wait(150);
  check('F1 opens the debug panel', await page.isVisible('#debug-panel'));
  await page.evaluate(() => window.__game.debug.select('B — 대시')); // a button row: ←/→ do nothing there
  s0 = await st();
  await page.keyboard.down('ArrowRight'); await wait(300); await page.keyboard.up('ArrowRight');
  s1 = await st();
  check('panel input context: arrows do not move the player', Math.abs(s1.x - s0.x) < 2, `dx=${(s1.x - s0.x).toFixed(1)}`);
  // navigate to "무적" (first row) and toggle it with Z
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowUp');
  await page.evaluate(() => window.__game.debug.select('무적'));
  const god0 = await page.evaluate(() => window.__game.world.flags.god);
  await page.keyboard.press('KeyZ');
  const god1 = await page.evaluate(() => [window.__game.world.flags.god, document.getElementById('debug-panel').dataset.selected]);
  check('Z toggles the selected flag (무적)', god0 === false && god1[0] === true, `before=${god0} after=${god1.join(',')}`);
  await page.keyboard.press('KeyZ');
  // move down to 게임 속도 with ArrowDown and change it with ArrowLeft
  const labels = await page.evaluate(() => [...document.querySelectorAll('#debug-panel .dp-row')].map((r) => r.dataset.label));
  const speedIdx = labels.indexOf('게임 속도'), godIdx = labels.indexOf('무적');
  for (let i = 0; i < speedIdx - godIdx; i++) await page.keyboard.press('ArrowDown');
  const sel = await page.evaluate(() => document.getElementById('debug-panel').dataset.selected);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  const ts = await page.evaluate(() => window.__game.world.timeScale);
  check('↓ selects rows, ← changes values (game speed)', sel === '게임 속도' && Math.abs(ts - 0.9) < 1e-6, `sel=${sel} timeScale=${ts}`);
  await page.keyboard.press('KeyZ'); // reset to default
  // tuning value via keyboard → LocalStorage
  await page.evaluate(() => window.__game.debug.select('달리기 속도'));
  await page.keyboard.press('ArrowRight');
  await wait(400);
  const rs = await page.evaluate(() => ({ v: window.__game.world.tuning.runSpeed, saved: JSON.parse(localStorage.getItem('wft.tuning.v4') || '{}').runSpeed }));
  check('→ on a tuning row changes it live and saves to LocalStorage', rs.v > 280 && rs.saved === rs.v, JSON.stringify(rs));
  await page.keyboard.press('KeyZ');
  await wait(400);
  await page.screenshot({ path: 'screenshots/debug-panel.png' });
  // 캐릭터 애니메이션: choose a clip with →, step frames with Z, tune the bust and check LocalStorage
  await page.evaluate(() => window.__game.debug.select('애니메이션 선택'));
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await page.evaluate(() => window.__game.debug.select('프레임 이동 ▶ (1/60s)'));
  await page.keyboard.press('KeyZ'); await page.keyboard.press('KeyZ');
  await wait(100);
  const pv = await page.evaluate(() => { const a = window.__game.renderer.anim; return { clip: a.preview.clip, playing: a.preview.playing, t: a.preview.time, base: a.baseClip }; });
  check('animation tab: clip select + frame step drive the preview', !!pv.clip && !pv.playing && pv.t > 0 && pv.base === pv.clip, JSON.stringify(pv));
  await page.evaluate(() => window.__game.debug.select('가슴 강성'));
  await page.keyboard.press('ArrowRight');
  await wait(400);
  const bs = await page.evaluate(() => ({ v: window.__game.renderer.anim.physics.params.bust.stiffness, saved: JSON.parse(localStorage.getItem('wft.character.v4') || '{}').physics?.bust?.stiffness }));
  check('animation tab: physics value changes live and saves to LocalStorage', bs.v === 101 && bs.saved === 101, JSON.stringify(bs));
  await page.keyboard.press('KeyZ');
  await page.evaluate(() => window.__game.debug.select('포즈 초기화'));
  await page.keyboard.press('KeyZ');
  await wait(400);
  await page.screenshot({ path: 'screenshots/debug-anim.png' });
  // Tab: let the game have the keyboard while the panel stays open
  await page.keyboard.press('Tab');
  s0 = await st();
  await page.keyboard.down('ArrowRight'); await wait(300); await page.keyboard.up('ArrowRight');
  s1 = await st();
  check('Tab gives the keyboard back to the game with the panel open', s1.x > s0.x + 30, `dx=${(s1.x - s0.x).toFixed(1)}`);
  await page.keyboard.press('F1');
  await wait(100);
  check('F1 closes the debug panel', !(await page.isVisible('#debug-panel')));

  // ---------------------------------------------------------------- wall / ceiling surfaces (zone I)
  const T = 16, FY = 70 * 16;
  // ↓+V never fires downward: forward instead
  await goto('I', 863 * T, FY);
  await page.evaluate(() => { window.__game.world.player.facing = 1; });
  await wait(150);
  await page.keyboard.down('ArrowDown');
  await wait(40);
  await page.keyboard.press('KeyV');
  await wait(40);
  await page.keyboard.up('ArrowDown');
  const downDir = await page.evaluate(() => window.__game.world.thread.dir);
  check('↓+V fires forward, never downward', downDir.x === 1 && downDir.y === 0, JSON.stringify(downDir));
  await wait(700);

  // I1 tall wall: cling, no slide, climb, instant stop
  await goto('I', 866.5 * T, FY);
  await wait(150);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyZ');
  const clung = await sawDuring(1500, (w) => w.player.move === 'wallCling');
  await page.keyboard.up('KeyZ');
  await page.keyboard.up('ArrowRight');
  await wait(100);
  const c0 = await st();
  await wait(400);
  const c1 = await st();
  check('wall: jump + → sticks to the wall and does not slide', clung && c1.move === 'wallCling' && c1.y === c0.y, `move=${c1.move} dy=${(c1.y - c0.y).toFixed(2)}`);
  await page.keyboard.down('ArrowUp');
  await wait(500);
  await page.keyboard.up('ArrowUp');
  await wait(30);
  const c2 = await st();
  await wait(250);
  const c3 = await st();
  check('wall: ↑ climbs, releasing stops at once', c0.y - c2.y > 50 && c3.y === c2.y && c3.move === 'wallCling', `rise=${(c0.y - c2.y).toFixed(1)} drift=${(c3.y - c2.y).toFixed(2)}`);
  await page.screenshot({ path: 'screenshots/e2e-wall-cling.png' });
  await page.keyboard.down('ArrowUp');
  const roofed = await sawDuring(6000, (w) => w.player.grounded && w.player.feetY === 22 * 16);
  await page.keyboard.up('ArrowUp');
  check('wall: climbing to the top steps onto the roof', roofed);

  // I2 long ceiling: hang, move, wrap around the end onto the outer wall, then the roof
  await goto('I', 890 * T, FY);
  await wait(150);
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('KeyZ');
  const hung = await sawDuring(1500, (w) => w.player.move === 'ceilingCling');
  await page.keyboard.up('KeyZ');
  await page.keyboard.up('ArrowUp');
  await wait(100);
  await page.screenshot({ path: 'screenshots/e2e-ceiling.png' });
  await wait(700);
  await page.screenshot({ path: 'screenshots/e2e-ceiling-settled.png' });
  const h0s = await st();
  await wait(300);
  const h1s = await st();
  check('ceiling: jump + ↑ hangs (no gravity)', hung && h1s.move === 'ceilingCling' && h1s.y === h0s.y, `move=${h1s.move}`);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyC');
  const upside = await sawDuring(400, (w) => w.player.move === 'ceilingDash' && window.__game.renderer.anim.baseClip === 'ceilingDash');
  await page.keyboard.up('KeyC');
  await page.keyboard.up('ArrowRight');
  await wait(150);
  const h2s = await st();
  check('ceiling: C dashes along it upside down and she stays on it', upside && h2s.move === 'ceilingCling' && h2s.y === h1s.y, `move=${h2s.move}`);
  await page.keyboard.down('ArrowRight');
  const wrapped = await sawDuring(4000, (w) => w.player.move === 'wallCling');
  await page.keyboard.up('ArrowRight');
  check('ceiling: moving past the end wraps around the corner onto the outer wall', wrapped);
  await page.keyboard.down('ArrowUp');
  const onRoof = await sawDuring(2000, (w) => w.player.grounded && w.player.feetY === 56 * 16);
  await page.keyboard.up('ArrowUp');
  check('outer wall -> roof', onRoof);
  await page.screenshot({ path: 'screenshots/e2e-roof.png' });

  // ---------------------------------------------------------------- zone screenshots + perf
  const perf = await page.evaluate(async () => {
    const g = window.__game, r = g.renderer, orig = r.render.bind(r);
    let ms = 0, n = 0;
    r.render = (a) => { const t = performance.now(); orig(a); ms += performance.now() - t; n++; };
    const out = {};
    for (const z of g.world.stage.zones) {
      g.world.teleport(z.id);
      ms = 0; n = 0;
      await new Promise((ok) => setTimeout(ok, 600));
      out[z.id] = +(ms / Math.max(1, n)).toFixed(2);
    }
    r.render = orig;
    return out;
  });
  check('render cost per frame < 8ms in every zone', Math.max(...Object.values(perf)) < 8, JSON.stringify(perf));
  for (const z of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']) {
    await goto(z);
    await wait(250);
    await page.screenshot({ path: `screenshots/zone-${z}.png` });
  }

  // hidden tab pauses
  const h0 = await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    return window.__game.world.time.frame;
  });
  await wait(300);
  const h1 = await page.evaluate(() => window.__game.world.time.frame);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await wait(200);
  const h2 = await page.evaluate(() => window.__game.world.time.frame);
  check('hidden tab pauses simulation and resumes', h1 - h0 <= 1 && h2 > h1 + 5, `hidden Δ=${h1 - h0} resumed Δ=${h2 - h1}`);

  await page.screenshot({ path: 'screenshots/e2e-final.png' });
}

/** Main menu, opening, tutorial, continue, section list. */
async function raid() {
  // ---------- opening / tutorial (main menu → new game), real keyboard ----------
  const p2 = await openPage();
  await p2.goto(base);
  await p2.evaluate(() => localStorage.clear());
  await p2.reload();
  await p2.waitForFunction(() => window.__game && window.__game.loop.running, null, { timeout: 10000 });
  const mode0 = await p2.evaluate(() => window.__game.mode);
  check('boot shows the main menu (continue disabled without a save)', mode0 === 'menu' && await p2.evaluate(() => !window.__game.menuItems[1].enabled), mode0);
  // a hideout-era save must survive a new game untouched (명세 25)
  await p2.evaluate(() => localStorage.setItem('wft.save.v1', '{"version":1,"stage":"hideout","tutorialStep":3}'));
  await p2.keyboard.press('Enter');
  await p2.waitForTimeout(200);
  const op_s0 = await p2.evaluate(() => ({ stage: window.__game.world.stage.id, phase: window.__game.raid.phase, fade: window.__game.raid.dialogue.view.fade, hidden: window.__game.raid.hidePlayer }));
  check('Enter on 새 게임 starts the lab raid opening from black (Widow not on stage)', op_s0.stage === 'lab' && op_s0.phase === 'opening' && op_s0.fade > 0.9 && op_s0.hidden, JSON.stringify(op_s0));
  await p2.waitForFunction(() => window.__game.raid.dialogue.phase === 'typing', null, { timeout: 8000 });
  await p2.keyboard.press('KeyZ'); await p2.waitForTimeout(50);
  const op_t1 = await p2.evaluate(() => { const v = window.__game.raid.dialogue.view; return { shown: v.shown, len: v.text.length, ph: window.__game.raid.dialogue.phase, name: v.speakerName }; });
  check('Z during typing shows the whole line (박사)', op_t1.shown === op_t1.len && op_t1.ph === 'waiting' && op_t1.name === '박사', JSON.stringify(op_t1));
  // play the whole opening with Z / Enter and mashed attack keys: the cutscene is never broken
  let op_portrait = false, op_lines = 0, op_last = '';
  for (let i = 0; i < 1500; i++) {
    const s = await p2.evaluate(() => { const d = window.__game.raid, v = d.dialogue.view; return { ph: d.phase, w: v.waiting, t: v.text, p: window.__game.renderer?.storyR?.portraitDrawn ?? false }; });
    if (s.t && s.t !== op_last) { op_last = s.t; op_lines++; }
    if (s.p) op_portrait = true;
    if (s.ph !== 'opening') break;
    if (s.w) await p2.keyboard.press(i % 2 ? 'KeyZ' : 'Enter');
    else if (i % 7 === 0) await p2.keyboard.press('KeyX');
    await p2.waitForTimeout(30);
  }
  await p2.waitForFunction(() => window.__game.raid.phase === 'play' && window.__game.raid.dialogue.view.fade <= 0, null, { timeout: 12000 });
  const op_s1 = await p2.evaluate(() => { const d = window.__game.raid, w = window.__game.world; return { down: d.doctor.down, win: d.windowBroken, phone: d.phone.state, alarm: d.alarm, grounded: w.player.grounded, atk: w.combat.state, save: JSON.parse(localStorage.getItem('wft.save.v2')), uiW: document.getElementById('ui-layer').width }; });
  check('opening: 12 lines, doctor down, window + phone broken, alarm, control back; standing illustration drawn on the hi-res layer',
    op_lines === 12 && op_s1.down && op_s1.win && op_s1.phone === 'broken' && op_s1.alarm && op_s1.grounded && op_s1.atk === 'none' && op_portrait && op_s1.uiW > 640 && op_s1.save.openingSeen,
    JSON.stringify({ op_lines, op_portrait, ...op_s1, save: op_s1.save?.openingSeen }));
  await p2.screenshot({ path: 'screenshots/e2e-raid-play.png' });
  // locked abilities in real input
  await p2.keyboard.down('ArrowUp'); await p2.keyboard.press('KeyV'); await p2.keyboard.up('ArrowUp');
  await p2.keyboard.down('KeyX'); await p2.waitForTimeout(900);
  const op_lk = await p2.evaluate(() => ({ fired: window.__game.world.thread.fired, cd: window.__game.world.thread.cooldown, charging: window.__game.world.combat.charging }));
  await p2.keyboard.up('KeyX');
  check('locked: V fires nothing (no cooldown), holding X never charges', op_lk.fired === 0 && op_lk.cd === 0 && !op_lk.charging, JSON.stringify(op_lk));
  // hint 01 with real arrows: walk out of the lab
  const op_h0 = await p2.evaluate(() => window.__game.raid.hintView?.hint.id);
  await p2.keyboard.down('ArrowRight');
  await p2.waitForFunction(() => window.__game.world.zone.id === 'corridor', null, { timeout: 8000 });
  await p2.keyboard.up('ArrowRight');
  await p2.waitForTimeout(1500);
  const op_s2 = await p2.evaluate(() => ({ hint: window.__game.raid.hintView?.hint.id, save: JSON.parse(localStorage.getItem('wft.save.v2')), legacy: localStorage.getItem('wft.save.v1') }));
  check('hint 01 (move) done at the lab door → hint 02 (attack); checkpoint saved; old save untouched',
    op_h0 === 'move' && op_s2.hint === 'attack' && op_s2.save.checkpoint === 'corridor' && op_s2.save.hintsDone.includes('move') && op_s2.legacy === '{"version":1,"stage":"hideout","tutorialStep":3}',
    JSON.stringify({ op_h0, hint: op_s2.hint, cp: op_s2.save.checkpoint }));
  await p2.screenshot({ path: 'screenshots/e2e-tutorial.png' });
  // continue from the save after a reload: no opening, wrecked lab, checkpoint
  await p2.reload();
  await p2.waitForFunction(() => window.__game && window.__game.loop.running, null, { timeout: 10000 });
  const op_cont = await p2.evaluate(() => window.__game.menuItems[1]);
  await p2.keyboard.press('ArrowDown'); await p2.keyboard.press('Enter');
  await p2.waitForTimeout(1500);
  const op_s3 = await p2.evaluate(() => { const d = window.__game.raid; return { ph: d.phase, zone: window.__game.world.zone.id, down: d.doctor.down, win: d.windowBroken }; });
  check('이어하기 resumes at the checkpoint without the opening; the lab stays wrecked', op_cont.enabled && op_s3.ph === 'play' && op_s3.zone === 'corridor' && op_s3.down && op_s3.win, JSON.stringify({ op_cont, ...op_s3 }));
  // 보스 처치 후부터 (사용자 요청): writes the post-boss save, keeps the replaced save as a backup, never touches v1
  await p2.reload();
  await p2.waitForFunction(() => window.__game && window.__game.loop.running, null, { timeout: 10000 });
  const pb_before = await p2.evaluate(() => localStorage.getItem('wft.save.v2'));
  const pb_idx = await p2.evaluate(() => window.__game.menuItems.findIndex((m) => m.id === 'sections'));
  for (let i = 0; i < pb_idx; i++) { await p2.keyboard.press('ArrowDown'); await p2.waitForTimeout(60); }
  await p2.keyboard.press('Enter'); await p2.waitForTimeout(100);
  // the post-boss save now sits in the section list (구간 선택)
  const secAt = (id) => p2.evaluate((x) => window.__game.menuItems.findIndex((m) => m.id === 'section:' + x), id);
  const pb_sec = await secAt('postBoss');
  await p2.screenshot({ path: 'screenshots/e2e-sections.png' });
  for (let i = 0; i < pb_sec; i++) { await p2.keyboard.press('ArrowDown'); await p2.waitForTimeout(60); }
  await p2.keyboard.press('Enter');
  await p2.waitForTimeout(1500);
  const pb = await p2.evaluate(() => { const g = window.__game, d = g.raid; return { ph: d.phase, cut: d.cutscene, zone: g.world.zone.id, boss: d.s1.boss, save: JSON.parse(localStorage.getItem('wft.save.v2')), backup: localStorage.getItem('wft.save.v2.backup'), legacy: localStorage.getItem('wft.save.v1') }; });
  check('보스 처치 후부터: hangar after the boss, in control; post-boss save written; old save backed up; v1 untouched',
    pb_idx > 1 && pb_sec > 0 && pb.ph === 'play' && !pb.cut && pb.zone === 'hangar' && pb.boss === 'done' && pb.save.stage01.bossDefeated && !pb.save.stage01.chiefDead && pb.save.stage01.beacon === 'postBoss'
      && pb.backup === pb_before && pb.legacy === '{"version":1,"stage":"hideout","tutorialStep":3}',
    JSON.stringify({ pb_idx, ph: pb.ph, zone: pb.zone, boss: pb.boss, backedUp: pb.backup === pb_before }));
  await p2.screenshot({ path: 'screenshots/e2e-postboss.png' });
  {
  // 아지트 section: chosen by keys on top of another section; the own progress stays in the backup and can be put back
  const openSections = async () => {
    await p2.reload();
    await p2.waitForFunction(() => window.__game && window.__game.loop.running, null, { timeout: 10000 });
    await p2.locator('canvas').first().focus();
    for (let i = 0; i < pb_idx; i++) { await p2.keyboard.press('ArrowDown'); await p2.waitForTimeout(60); }
    await p2.keyboard.press('KeyZ'); await p2.waitForTimeout(100);
  };
  await openSections();
  const bs_sec = await secAt('base');
  for (let i = 0; i < bs_sec; i++) { await p2.keyboard.press('ArrowDown'); await p2.waitForTimeout(60); }
  await p2.keyboard.press('KeyZ');
  await p2.waitForFunction(() => window.__game.base?.phase === 'talk' && window.__game.base.dialogue.view.waiting, null, { timeout: 10000 });
  const bs = await p2.evaluate(() => ({ stage: window.__game.world.stage.id, missions: window.__game.base.missions.map((m) => m.status), sec: JSON.parse(localStorage.getItem('wft.save.v2')).section, backup: localStorage.getItem('wft.save.v2.backup') }));
  const pbSave = await p2.evaluate(() => localStorage.getItem('wft.save.v2'));
  await openSections();
  await p2.keyboard.press('ArrowUp'); await p2.waitForTimeout(60); // wraps to the last row: put the own progress back
  await p2.keyboard.press('KeyZ'); await p2.waitForTimeout(100);
  const rs = await p2.evaluate(() => ({ page: window.__game.menuPage, sel: window.__game.menuItems[window.__game.menuIndex].id, save: localStorage.getItem('wft.save.v2'), legacy: localStorage.getItem('wft.save.v1') }));
  check('구간 선택: 아지트 starts at the hideout; the own progress survives two sections and is put back', bs.stage === 'hideoutBase' && bs.missions.join() === 'done,available' && bs.sec === 'base' && bs.backup === pb_before && rs.save === pb_before && rs.page === 'main' && rs.sel === 'continue' && rs.legacy === '{"version":1,"stage":"hideout","tutorialStep":3}', JSON.stringify({ stage: bs.stage, sec: bs.sec, page: rs.page, sel: rs.sel }));
  await p2.evaluate((s) => localStorage.setItem('wft.save.v2', s), pbSave);
  }
}

/** Interlude, home base, mission board, setting out on STAGE 02. */
async function home() {
  // a save made by the hideout section, over one from the hideout era (which must survive everything)
  const p2 = await openPage();
  await p2.goto(base);
  await p2.evaluate(() => { localStorage.clear(); localStorage.setItem('wft.save.v1', '{"version":1,"stage":"hideout","tutorialStep":3}'); });
  await p2.reload();
  await p2.waitForFunction(() => window.__game && window.__game.loop.running, null, { timeout: 10000 });
  await p2.evaluate(() => window.__game.menuChoose('section:base'));
  await p2.waitForFunction(() => window.__game.base?.phase === 'talk' && window.__game.base.dialogue.view.waiting, null, { timeout: 10000 });
  // INTERLUDE 01 (막간): a cleared STAGE 01 continues with the interlude; once seen, the home base
  const cleared = (state) => p2.evaluate((st) => {
    const s = JSON.parse(localStorage.getItem('wft.save.v2'));
    s.stage01.stageClear = true; s.stage01.chiefDead = true; s.stage01.investigationDone = true;
    if (st === null) delete s.interlude01; else s.interlude01 = st;
    localStorage.setItem('wft.save.v2', JSON.stringify(s));
  }, state);
  const continueFromMenu = async () => {
    await p2.reload();
    await p2.waitForFunction(() => window.__game && window.__game.loop.running, null, { timeout: 10000 });
    await p2.locator('canvas').first().focus();
    await p2.keyboard.press('ArrowDown'); await p2.waitForTimeout(60);
    await p2.keyboard.press('Enter');
  };
  await cleared(null); // a save from before the interlude existed
  await continueFromMenu();
  await p2.waitForTimeout(1200);
  const il = await p2.evaluate(() => { const g = window.__game, d = g.interlude; return { mode: g.mode, scene: d && d.scene, caption: d && d.caption.lines.join('/'), save: JSON.parse(localStorage.getItem('wft.save.v2')).interlude01, legacy: localStorage.getItem('wft.save.v1') }; });
  check('INTERLUDE 01: continuing a cleared STAGE 01 (old save) starts the interlude; state saved; v1 untouched',
    il.mode === 'interlude' && il.caption === '특수 사건 형사팀/다음 날 오전' && il.save === 'detective' && il.legacy === '{"version":1,"stage":"hideout","tutorialStep":3}', JSON.stringify(il));
  await p2.keyboard.press('Escape');
  await p2.waitForTimeout(100);
  const ilP = await p2.evaluate(() => window.__game.interlude.time);
  await p2.waitForTimeout(500);
  const ilP2 = await p2.evaluate(() => ({ t: window.__game.interlude.time, paused: window.__game.interlude.paused }));
  await p2.keyboard.press('Escape');
  await p2.waitForTimeout(400);
  const ilR = await p2.evaluate(() => ({ t: window.__game.interlude.time, paused: window.__game.interlude.paused }));
  check('INTERLUDE 01: ESC pauses and resumes', ilP2.paused && ilP2.t === ilP && !ilR.paused && ilR.t > ilP, JSON.stringify({ ilP, ilP2, ilR }));
  await p2.screenshot({ path: 'screenshots/e2e-interlude.png' });
  await cleared('informant');
  await continueFromMenu();
  await p2.waitForTimeout(800);
  const ilB = await p2.evaluate(() => ({ mode: window.__game.mode, cap: window.__game.interlude.caption.lines.join('/') }));
  check('INTERLUDE 01: a save from the bar scene resumes at the bar', ilB.mode === 'interlude' && ilB.cap === '같은 날 저녁', JSON.stringify(ilB));
  await cleared('stage02Ready');
  const ilNote = await p2.evaluate(() => { location.reload(); return null; });
  await p2.waitForFunction(() => window.__game && window.__game.loop.running, null, { timeout: 10000 });
  const note = await p2.evaluate(() => window.__game.menuItems[1].note);
  await p2.locator('canvas').first().focus();
  await p2.keyboard.press('ArrowDown'); await p2.waitForTimeout(60);
  await p2.keyboard.press('Enter');
  await p2.waitForTimeout(500);
  // the next step after the interlude is the home base now (아지트 복원), not the STAGE 02 placeholder screen
  const hb = () => p2.evaluate(() => { const g = window.__game, b = g.base, w = g.world; return { mode: g.mode, stage: w.stage.id, phase: b?.phase, spot: b?.spot?.id ?? null, goal: b?.objective, x: Math.round(w.player.cx), y: w.player.feetY, paused: w.time.paused, enemies: w.enemies.length, unlocked: Object.values(w.abilities).some(Boolean), fade: b?.dialogue.view.fade, text: b?.dialogue.view.text, save: JSON.parse(localStorage.getItem('wft.save.v2')), legacy: localStorage.getItem('wft.save.v1') }; });
  const tapKey = async (k) => { await p2.keyboard.press(k); await p2.waitForTimeout(130); };
  const basePhase = (ph) => p2.waitForFunction((x) => window.__game.base?.phase === x, ph, { timeout: 10000 });
  /** Holds an arrow until the player is within reach of x (real keys, no teleport). */
  const walkBase = async (x) => {
    const k = (await hb()).x < x ? 'ArrowRight' : 'ArrowLeft';
    await p2.keyboard.down(k);
    await p2.waitForFunction(([t, r]) => { const c = window.__game.world.player.cx; return r ? c >= t - 25 : c <= t + 25; }, [x, k === 'ArrowRight'], { timeout: 8000 });
    await p2.keyboard.up(k); await p2.waitForTimeout(100);
  };
  await p2.waitForFunction(() => window.__game.base?.phase === 'talk' && window.__game.base.dialogue.view.waiting, null, { timeout: 10000 });
  const ilD = await hb();
  check('INTERLUDE 01: once seen, continue goes to the home base (no black screen, no replay)', ilNote === null && ilD.mode === 'play' && ilD.stage === 'hideoutBase' && ilD.fade === 0 && ilD.enemies === 0 && !ilD.unlocked && ilD.save.hideout.entered && ilD.legacy === '{"version":1,"stage":"hideout","tutorialStep":3}' && /INTERLUDE 01 완료/.test(note), JSON.stringify({ mode: ilD.mode, stage: ilD.stage, note }));
  await tapKey('KeyZ'); await basePhase('free'); await p2.waitForTimeout(250);
  const a0 = await hb();
  // AT parts (AT 파츠 명세 23–30): to the sofa, the lesson, the scanner on, out; then the line and the way to the board
  await walkBase(544);
  const a1 = await hb();
  await tapKey('KeyZ'); await basePhase('customize'); await p2.waitForTimeout(500);
  const at = () => p2.evaluate(() => { const g = window.__game; return { lesson: g.base.menu?.lesson ?? null, on: [...g.world.parts], save: JSON.parse(localStorage.getItem('wft.save.v2')).atParts }; });
  const c0 = await at();
  for (let i = 0; i < 12 && !(await at()).on.length; i++) await tapKey('KeyZ');
  const c1 = await at();
  for (let i = 0; i < 6; i++) { const l = (await at()).lesson; if (!l || !l.done || l.step > 0) break; await tapKey('KeyZ'); }
  await p2.screenshot({ path: 'screenshots/e2e-customize.png' });
  await tapKey('Escape');
  await p2.waitForFunction(() => window.__game.base.dialogue.view.waiting, null, { timeout: 5000 });
  const a2 = await hb(), c2 = await at();
  check('AT parts: the sofa opens the customise screen; nothing is on before, the scanner goes on by hand and is saved; ESC leaves without pausing', a1.spot === 'sofa' && c0.on.length === 0 && c1.on.join() === 'scanner' && c2.save.equipped.join() === 'scanner' && c2.save.tutorialDone && !a2.paused, JSON.stringify({ spot: a1.spot, c0: c0.on, c1: c1.on, saved: c2.save }));
  await tapKey('KeyZ'); await basePhase('free'); await p2.waitForTimeout(250);
  const g0 = await hb();
  await walkBase(384);
  const g1 = await hb();
  check('home base, first arrival: line, no jump on the closing Z, guide to the sofa, then to the board, walked by hand', ilD.text === '아까 받은 물건이나 장착해 볼까.' && a0.y === 544 && a0.x === ilD.x && a0.goal === '소파로 이동하여 AT 파츠를 장착하세요.' && a2.text === '그럼... 준비도 마쳤으니 슬슬 가볼까.' && g0.goal === '사건 게시판으로 이동하세요.' && g1.spot === 'board' && g1.goal === 'Z — 임무 확인' && !g1.save.hideout.missionTutorialDone, JSON.stringify({ text: ilD.text, a0: a0.goal, ready: a2.text, g0: g0.goal, g1: g1.goal }));
  await p2.keyboard.down('KeyZ'); await p2.waitForTimeout(700);
  const m1 = await hb();
  await p2.screenshot({ path: 'screenshots/e2e-missions.png' });
  await p2.keyboard.up('KeyZ');
  await tapKey('KeyZ'); const m2 = await hb();
  await tapKey('ArrowDown'); await tapKey('KeyZ'); const m3 = await hb();
  await tapKey('Escape'); const m4 = await hb();
  check('case board: held Z opens the mission screen once, no jump; STAGE 02 asks first, 취소한다 goes back; ESC closes without pausing', m1.phase === 'missions' && m1.y === 544 && m2.phase === 'ask' && m3.phase === 'missions' && m3.stage === 'hideoutBase' && !m3.save.stage02.active && m4.phase === 'free' && !m4.paused && m4.x === g1.x && m4.goal === null && m4.save.hideout.missionTutorialDone, JSON.stringify([m1, m2, m3, m4].map((m) => m.phase)));
  await p2.keyboard.down('ArrowRight'); await p2.waitForTimeout(3000); await p2.keyboard.up('ArrowRight'); await p2.waitForTimeout(100);
  const x1 = await hb();
  await tapKey('KeyZ');
  await p2.waitForFunction(() => window.__game.base.dialogue.view.waiting, null, { timeout: 5000 });
  const x2 = await hb();
  await tapKey('KeyZ'); await basePhase('free'); await walkBase(620);
  const x3 = await hb();
  await p2.keyboard.press('KeyZ'); await p2.waitForTimeout(120);
  const x4 = await hb();
  check('home base: right wall holds, the door only answers with the line, Z jumps elsewhere', x1.x === 790 && x1.spot === 'exit' && x2.phase === 'talk' && x2.text === '지금은 나갈 필요 없다.' && x3.stage === 'hideoutBase' && x3.y === 544 && x4.y < 540, JSON.stringify({ x: x1.x, text: x2.text, y: x4.y }));
  await continueFromMenu(); await basePhase('free');
  const rl = await hb();
  check('home base: after a restart neither the line nor the guide comes back', rl.goal === null && rl.text === '' && rl.save.hideout.arrivalSeen, JSON.stringify(rl.save.hideout));
  // AT part REVERSE: a save that still has the part it replaced; then real keys, C held, arrows to and fro
  const kept = await p2.evaluate(() => { const s = JSON.parse(localStorage.getItem('wft.save.v2')), k = JSON.stringify(s.atParts); Object.assign(s.atParts, { owned: [...s.atParts.owned, 'steel_grip'], equipped: ['scanner', 'steel_grip'] }); localStorage.setItem('wft.save.v2', JSON.stringify(s)); return k; });
  await continueFromMenu(); await basePhase('free');
  const rv = async (parts) => {
    await p2.evaluate((on) => {
      const w = window.__game.world, up = w.update.bind(w), q = w.player; window.__rv = [];
      if (!on) w.parts = new Set();
      w.update = (i) => { const x = q.box.x; up(i); window.__rv.push({ m: q.move, d: q.dashDir, f: q.facing, v: q.vel.x, dx: Math.abs(q.box.x - x) }); };
    }, parts);
    await p2.keyboard.down('ArrowRight'); await p2.keyboard.down('KeyC'); await p2.waitForTimeout(90);
    await p2.keyboard.down('ArrowLeft'); await p2.keyboard.up('ArrowRight'); await p2.waitForTimeout(90);
    await p2.keyboard.down('ArrowRight'); await p2.keyboard.up('ArrowLeft'); await p2.waitForTimeout(400);
    await p2.keyboard.up('ArrowRight'); await p2.keyboard.up('KeyC'); await p2.waitForTimeout(120);
    return p2.evaluate(() => { const w = window.__game.world, l = window.__rv.filter((r) => r.m === 'dash').slice(1); /* the tick of the press itself has no dash speed yet */ delete w.update; return { on: [...w.parts], n: l.length, path: Math.round(l.reduce((s, r) => s + r.dx, 0)), dirs: l.map((r) => r.d).filter((d, i, a) => d !== a[i - 1]).join(), full: l.every((r) => Math.abs(r.v) === w.tuning.dashSpeed && r.f === r.d), max: Math.round(w.tuning.dashDuration * 60), reach: Math.round((Math.round(w.tuning.dashDuration * 60) * w.tuning.dashSpeed) / 60) }; });
  };
  const r1 = await rv(true), r2 = await rv(false);
  check('REVERSE: the old part of a save became it, still worn; a held dash turns left and right again at full speed within the same length; without it the opposite arrow ends the dash', r1.on.join() === 'scanner,reverse' && r1.dirs === '1,-1,1' && r1.full && r1.n === r1.max && r1.path === r1.reach && r2.dirs === '1' && r2.n < r1.n, JSON.stringify([r1, r2]));
  await p2.evaluate((k) => { const s = JSON.parse(localStorage.getItem('wft.save.v2')); s.atParts = JSON.parse(k); localStorage.setItem('wft.save.v2', JSON.stringify(s)); }, kept);
  await continueFromMenu(); await basePhase('free');
  // out on STAGE 02 from the case board (명세 45), and back to it from the menu
  await walkBase(384); await tapKey('KeyZ'); await p2.waitForTimeout(600); await tapKey('KeyZ'); await tapKey('KeyZ');
  const s2 = () => p2.evaluate(() => { const g = window.__game, w = g.world, d = g.stage02; return { mode: g.mode, stage: w?.stage.id, zone: w?.zone.name, phase: d?.phase, x: w && Math.round(w.player.cx), hp: w?.player.hp, unlocked: w && Object.values(w.abilities).some(Boolean), save: JSON.parse(localStorage.getItem('wft.save.v2')), legacy: localStorage.getItem('wft.save.v1') }; });
  // the opening (AT 파츠 명세 47–54) in real time, Z on every line; other keys do nothing
  await p2.waitForFunction(() => window.__game.stage02?.dialogue.view.waiting, null, { timeout: 12000 });
  await p2.keyboard.down('ArrowRight'); await p2.waitForTimeout(400); await p2.keyboard.up('ArrowRight');
  const op = [], opState = () => p2.evaluate(() => { const g = window.__game, d = g.stage02, o = d.opening, w = g.world; return { phase: d.phase, wait: d.dialogue.view.waiting, box: o.box, down: o.guards.filter((e) => e.down).length, cut: o.guards.filter((e) => e.severed).length, clerk: !!o.clerk, alarm: o.alarmT !== null, hp: w.player.hp, seen: JSON.parse(localStorage.getItem('wft.save.v2')).stage02.openingSeen, attacks: o.backup.filter((e) => e.attack).length, x: Math.round(w.player.cx) }; });
  op.push(await opState());
  let opShot = false;
  for (const t0 = Date.now(); Date.now() - t0 < 75000;) {
    const o = await opState();
    op.push(o);
    if (o.phase === 'play') break;
    if (o.wait) await p2.keyboard.press('KeyZ');
    if (o.box === 'broken' && !opShot) { opShot = true; await p2.screenshot({ path: 'screenshots/e2e-opening.png' }); }
    await p2.waitForTimeout(60);
  }
  const oz = op.at(-1), before = op.slice(0, -1);
  check('STAGE 02 opening: keys held do nothing, the container breaks, three guards cut down, the clerk gone, the alarm on, she is unhurt, nobody attacks before control; saved as seen', op[0].x === 17 * 16 && op[0].box === 'whole' && !op[0].seen && oz.phase === 'play' && oz.box === 'broken' && oz.cut === 3 && !oz.clerk && oz.alarm && oz.hp === 100 && oz.seen && before.every((o) => o.attacks === 0) && before.some((o) => o.phase === 'title'), JSON.stringify(oz));
  const o1 = await s2();
  await p2.keyboard.press('KeyV'); await p2.waitForTimeout(80);
  const noWire = await p2.evaluate(() => window.__game.world.thread.fired);
  await p2.keyboard.down('ArrowRight'); await p2.waitForTimeout(500); await p2.keyboard.up('ArrowRight');
  const o2 = await s2();
  await p2.screenshot({ path: 'screenshots/e2e-stage02.png' });
  check('STAGE 02: 출발한다 starts it at the gate, nothing unlocked, V does nothing yet, she runs by hand; saved as under way, v1 untouched', o1.stage === 'cheonhang' && o1.zone === '항만 진입로' && !o1.unlocked && noWire === 0 && o2.x > o1.x + 80 && o1.save.stage02.active && o1.save.hideout.departReady === 'stage02' && o1.legacy === '{"version":1,"stage":"hideout","tutorialStep":3}', JSON.stringify({ x: [o1.x, o2.x], zone: o1.zone, noWire }));
  await p2.evaluate(() => { const s = JSON.parse(localStorage.getItem('wft.save.v2')); Object.assign(s.stage02, { beacon: 'yard', beacons: ['gate', 'yard'], zone: 'unload' }); localStorage.setItem('wft.save.v2', JSON.stringify(s)); });
  await p2.reload(); await p2.waitForFunction(() => window.__game && window.__game.loop.running, null, { timeout: 10000 });
  const s2note = await p2.evaluate(() => window.__game.menuItems[1].note);
  await p2.locator('canvas').first().focus(); await p2.keyboard.press('ArrowDown'); await p2.waitForTimeout(60); await p2.keyboard.press('Enter');
  await p2.waitForFunction(() => window.__game.stage02?.phase === 'play', null, { timeout: 12000 });
  const o3 = await s2();
  check('STAGE 02: continue from the menu comes back at its last checkpoint', s2note.startsWith('STAGE 02 밤의 항구 · 화물 하역 시설') && o3.stage === 'cheonhang' && Math.abs(o3.x - 278 * 16) < 4 && o3.hp === 100, JSON.stringify({ s2note, x: o3.x }));
}

/** MEMORIES (dev entry, never saved): one place by hand, a visit up to the card, the new weapon worn from the ESC menu. */
async function memories() {
  const p = await openPage();
  const until = (f, arg) => p.waitForFunction(f, arg, { timeout: 20000 }), key = async (k) => { await p.keyboard.press(k, { delay: 40 }); await p.waitForTimeout(90); };
  await p.goto(`${base}?stage=memories`); await until(() => window.__game?.mode === 'memories' && window.__game.memories.time > 1); await p.locator('canvas').first().focus();
  await key('ArrowDown'); await key('KeyZ');
  const none = await p.evaluate(() => window.__game.memories.ask ?? window.__game.memories.crossing);
  await key('ArrowUp'); await key('KeyZ'); await key('ArrowRight'); await key('KeyZ'); // the second takes the place of the first
  const one = await p.evaluate(() => window.__game.memories.chosen);
  await key('ArrowDown'); await key('KeyZ'); await key('ArrowDown'); await key('KeyZ'); // asks; thinks again
  const again = await p.evaluate(() => [window.__game.memories.ask, window.__game.memories.crossing]);
  await key('KeyZ'); await p.screenshot({ path: 'screenshots/e2e-memories.png' }); await key('KeyZ');
  await until(() => window.__game.memory?.phase === 'free');
  const at = await p.evaluate(() => [window.__game.memory.id, window.__game.memory.crew.all.length]);
  check('MEMORIES: one place at a time, a question before it is for good, and people are there', none === null && one === 'breakwater' && again.every((q) => q === null) && at[0] === one && at[1] >= 6, JSON.stringify({ none, one, again, at }));
  await p.keyboard.down('ArrowRight');
  for (const k of ['KeyX', 'KeyC', 'KeyV']) await key(k);
  await until(() => window.__game.memory.spot?.main); await p.keyboard.up('ArrowRight');
  const w0 = await p.evaluate(() => { const w = window.__game.world; return { move: w.player.move, fired: w.thread.fired, sprites: w.fx.sprites.length, owned: [...w.combat.loadout.melee, ...w.combat.loadout.ranged].join(), charge: w.abilities.chargedSword }; });
  await key('KeyZ');
  for (let i = 0; i < 1600 && await p.evaluate(() => window.__game.memory.phase !== 'card'); i++) { if (await p.evaluate(() => window.__game.memory.dialogue.view.waiting)) await key('KeyZ'); else await p.waitForTimeout(60); }
  await until(() => window.__game.memory.t > 2); await p.screenshot({ path: 'screenshots/e2e-memory-card.png' });
  const w1 = await p.evaluate(() => { const w = window.__game.world; return { owned: [...w.combat.loadout.melee, ...w.combat.loadout.ranged].join(), charge: w.abilities.chargedSword, saved: localStorage.getItem('wft.save.v2') }; });
  check('MEMORIES: only walking works there; the recollection gives the ability with its card; a dev entry saves nothing', w0.fired === 0 && w0.sprites === 0 && !w0.charge && w0.owned === 'sword,needle' && (w1.charge || w1.owned !== w0.owned) && w1.saved === null, JSON.stringify({ w0, w1 }));
}

/** MISSION SELECT and STAGE 03 (dev entries, never saved): setting out, the disposal line and its retry, a hidden part, the last gate. */
async function stage04() {
  const p = await openPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  const until = (f, arg, timeout = 20000) => p.waitForFunction(f, arg, { timeout }), key = async (k) => { await p.keyboard.press(k, { delay: 40 }); await p.waitForTimeout(120); };
  const phase = (name, ms) => until((x) => window.__game.route?.phase === x, name, ms);
  await p.goto(`${base}?stage=missions`); await until(() => window.__game?.mode === 'routes' && window.__game.routes.open >= 1); await p.locator('canvas').first().focus();
  await key('ArrowRight'); await p.screenshot({ path: 'screenshots/e2e-stage04-select.png' }); await key('KeyZ'); await p.waitForTimeout(400); await key('KeyZ'); await phase('opening');
  const said = [], places = new Set();
  for (let i = 0; i < 900; i++) {
    const s = await p.evaluate(() => { const d = window.__game.route, v = d.dialogue.view; return { phase: d.phase, wait: v.waiting, text: v.text, who: v.speakerName, place: d.opening?.place, open: d.opening?.doors.filter((k) => k === 1).length }; });
    if (s.phase !== 'opening') break;
    if (s.place) places.add(s.place);
    if (s.open === 5 && !places.has('all open')) { places.add('all open'); await p.screenshot({ path: 'screenshots/e2e-stage04-cells.png' }); }
    if (s.wait) { if (said.at(-1) !== s.text) said.push(s.text); if (said.length === 9) await p.screenshot({ path: 'screenshots/e2e-stage04-yunji.png' }); await key('Enter'); } else await p.waitForTimeout(40);
  }
  await phase('play', 25000);
  const x0 = await p.evaluate(() => window.__game.world.player.cx); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(500); await p.keyboard.up('ArrowRight');
  const a = await p.evaluate(() => ({ stage: window.__game.world.stage.id, x: window.__game.world.player.cx, saved: localStorage.getItem('wft.save.v2') }));
  check('STAGE 04: from MISSION SELECT into the control room, ten lines, all five cells open, then she can move; a dev entry saves nothing', said.length === 10 && places.has('control') && places.has('all open') && a.stage === 'biolab' && a.x > x0 + 60 && a.saved === null, JSON.stringify({ lines: said.length, places: [...places], a, x0 }));

  const put = (what) => p.evaluate((k) => { const w = window.__game.world, q = k === 'record' ? w.stage.gimmicks.find((g) => g.kind === 'record') : w.gimmicks.atItems.find((i) => i.item === k); w.enemyMgr.list.length = 0; w.player.reset(q.x, q.y, w.tuning); }, what);
  await p.goto(`${base}?stage=stage04&from=analysis`); await phase('play'); await p.locator('canvas').first().focus();
  await put('record'); await until(() => window.__game.world.player.grounded && window.__game.route.atRecord); await key('ArrowUp'); await phase('record'); await p.waitForTimeout(700); await p.screenshot({ path: 'screenshots/e2e-stage04-record.png' });
  await key('KeyZ'); await phase('play');
  await put('superconductor'); await phase('acquire'); await p.waitForTimeout(1500); await p.screenshot({ path: 'screenshots/e2e-stage04-part.png' });
  await until(() => window.__game.route.phase === 'play' || window.__game.route.phaseTime > 3); await key('KeyZ'); await phase('play');
  const part = await p.evaluate(() => { const s = window.__game.route.save.atParts; return [s.owned.includes('superconductor'), s.equipped.includes('superconductor')]; });
  check('STAGE 04: ↑ opens a record, Z closes it; a part is hers but not put on', part[0] && !part[1], JSON.stringify(part));

  await p.goto(`${base}?stage=stage04&from=finalLab`); await phase('play'); await p.locator('canvas').first().focus();
  await p.keyboard.down('ArrowRight'); await phase('end', 25000); await p.keyboard.up('ArrowRight'); await p.waitForTimeout(700); await p.screenshot({ path: 'screenshots/e2e-stage04-end.png' });
  const end = await p.evaluate(() => { const r = window.__game.route.save.routes; return { clear: r.stages.stage04.clear, cleared: r.cleared, reached: r.stages.stage04.reachedEnd }; });
  await key('KeyZ'); await until(() => window.__game.world?.stage.id === 'hideoutBase' && !window.__game.route);
  check('STAGE 04: the last door ends the way for now: not a clear, home again', !end.clear && !end.cleared.length && end.reached && !errs.length, JSON.stringify({ end, errs }));
}

async function stage03() {
  const p = await openPage();
  const until = (f, arg, timeout = 20000) => p.waitForFunction(f, arg, { timeout }), key = async (k) => { await p.keyboard.press(k, { delay: 40 }); await p.waitForTimeout(120); };
  const phase = (name) => until((x) => window.__game.route?.phase === x, name);
  const talk = async (end) => { const said = []; for (let i = 0; i < 1200; i++) { const s = await p.evaluate(() => { const d = window.__game.route, v = d.dialogue.view; return { phase: d.phase, wait: v.waiting, text: v.text }; }); if (s.phase === end) return said; if (s.wait) { if (said.at(-1) !== s.text) said.push(s.text); await key('KeyZ'); } else await p.waitForTimeout(40); } throw new Error('no ' + end); };
  await p.goto(`${base}?stage=missions`); await until(() => window.__game?.mode === 'routes' && window.__game.routes.open >= 1); await p.locator('canvas').first().focus();
  await key('ArrowDown'); await key('KeyZ'); await p.waitForTimeout(400); await key('KeyZ'); await p.waitForTimeout(400); // STAGE 05 is only a card
  const refused = await p.evaluate(() => window.__game.mode);
  await key('Escape'); await p.waitForTimeout(300); await key('ArrowUp'); await key('KeyZ'); await p.waitForTimeout(400); await key('KeyZ');
  await until(() => window.__game.route?.phase === 'call');
  const said = await talk('title'); await phase('play');
  const x0 = await p.evaluate(() => window.__game.world.player.cx);
  await p.keyboard.down('ArrowRight'); await p.waitForTimeout(500); await p.keyboard.up('ArrowRight');
  const a = await p.evaluate(() => ({ stage: window.__game.world.stage.id, x: window.__game.world.player.cx, saved: localStorage.getItem('wft.save.v2') }));
  check('MISSION SELECT: an unbuilt stage is refused; STAGE 03 is entered, the call plays, then she can move; a dev entry saves nothing', refused === 'routes' && said.length >= 8 && a.stage === 'foundry' && a.x > x0 + 60 && a.saved === null, JSON.stringify({ refused, lines: said.length, a, x0 }));

  await p.goto(`${base}?stage=stage03&from=crusher`); await until(() => window.__game?.route?.phase === 'play'); await p.locator('canvas').first().focus();
  await p.keyboard.down('ArrowRight'); await phase('scrap'); await p.keyboard.up('ArrowRight');
  const lines = await talk('warning'); await p.waitForTimeout(500); await p.screenshot({ path: 'screenshots/e2e-stage03-warning.png' });
  await until(() => window.__game.world.gimmicks.scrap.state === 'run');
  await p.keyboard.down('ArrowRight'); await until(() => window.__game.world.gimmicks.scrap.progress > 0.005 || window.__game.world.player.dead); await p.keyboard.up('ArrowRight');
  const run = await p.evaluate(() => { const s = window.__game.world.gimmicks.scrap; return { p: s.progress, belt: s.belt, dead: window.__game.world.player.dead }; });
  await p.screenshot({ path: 'screenshots/e2e-stage03-run.png' });
  await until(() => window.__game.world.player.dead); await until(() => !window.__game.world.player.dead);
  const back = await p.evaluate(() => { const w = window.__game.world; return { state: w.gimmicks.scrap.state, tile: Math.round(w.player.cx / 16), hp: w.player.hp }; });
  check('SCRAP CRUSHER: the door, the lines, the warning, the belt; standing still is caught; back at its checkpoint with all of it reset', lines.length >= 4 && run.p > 0 && run.belt > 0 && !run.dead && back.state === 'idle' && back.tile === 540 && back.hp === 100, JSON.stringify({ lines: lines.length, run, back }));

  await p.goto(`${base}?stage=stage03&from=press`); await until(() => window.__game?.route?.phase === 'play'); await p.locator('canvas').first().focus();
  await p.evaluate(() => { const w = window.__game.world, it = w.gimmicks.atItems.find((i) => i.item === 'absorber'); w.enemyMgr.list.length = 0; w.player.reset(it.x, it.y, w.tuning); });
  await phase('acquire'); await p.waitForTimeout(1500); await p.screenshot({ path: 'screenshots/e2e-stage03-part.png' });
  await until(() => { if (window.__game.route.phase === 'play') return true; return window.__game.route.phaseTime > 3; }); await key('KeyZ'); await phase('play');
  const part = await p.evaluate(() => { const s = window.__game.route.save.atParts; return [s.owned.includes('absorber'), s.equipped.includes('absorber')]; });
  check('STAGE 03: a hidden part is hers but not put on', part[0] && !part[1], JSON.stringify(part));

  // FURNACE: through the last gate, her scene (left out as from the second time on), the fight, her end, the flame, the result, MISSION SELECT
  await p.goto(`${base}?stage=stage03&from=finalGate`); await until(() => window.__game?.route?.phase === 'play'); await p.locator('canvas').first().focus();
  await p.keyboard.down('ArrowRight'); await until(() => window.__game.route.phase === 'boss', undefined, 15000); await p.keyboard.up('ArrowRight');
  await until(() => window.__game.route.dialogue.view.waiting, undefined, 20000); await p.waitForTimeout(400); await p.screenshot({ path: 'screenshots/e2e-furnace-line.png' });
  const her = await p.evaluate(() => { const g = window.__game; g.route.s.bossSeen = true; return { who: g.route.dialogue.view.speakerName, shut: !g.world.gimmicks.doors.get('bossGate').open }; });
  await p.waitForTimeout(80); await key('KeyC'); await until(() => window.__game.world.gimmicks.furnace.stage === 'fight'); await p.waitForTimeout(700); await p.screenshot({ path: 'screenshots/e2e-furnace-fight.png' });
  const fought = await p.evaluate(() => { const g = window.__game, w = g.world, f = w.gimmicks.furnace, out = { bar: !!g.route.bossBar, hp: f.boss.hp, clear: g.route.save.routes.stages.stage03.clear }; w.player.sceneSafe = false; w.combatSys.defeat(f.boss); return out; });
  await phase('finale'); await p.waitForTimeout(300); await p.keyboard.down('KeyC'); await phase('absorb'); await p.keyboard.up('KeyC'); await p.waitForTimeout(300);
  await p.keyboard.down('KeyC'); await phase('absorbCard'); await p.keyboard.up('KeyC'); await p.waitForTimeout(3300); await key('KeyZ'); await phase('clear'); await p.waitForTimeout(2900); await p.screenshot({ path: 'screenshots/e2e-furnace-clear.png' });
  const end = await p.evaluate(() => { const s = window.__game.route.save, r = s.routes; return { clear: r.stages.stage03.clear, cleared: r.cleared, flame: s.absorb.owned.includes('flame'), rest: r.secondRest }; });
  await key('KeyZ'); await until(() => window.__game.mode === 'routes', undefined, 8000); await p.waitForTimeout(900); await p.screenshot({ path: 'screenshots/e2e-furnace-select.png' });
  check('FURNACE: the gate shuts behind her, her line, the fight with its bar; her death leaves the flame, the result is counted once and MISSION SELECT opens', her.who === 'FURNACE' && her.shut && fought.bar && fought.hp === 600 && !fought.clear && end.clear && end.cleared.join() === 'stage03' && end.flame && !end.rest, JSON.stringify({ her, fought, end }));

  // pictures that never come (the robots) or come at the third try (the yard): the first entry must go on by itself
  const lost = await browser.newPage(), faults = [], tries = {};
  lost.on('pageerror', (e) => faults.push(String(e)));
  await lost.route(/\/(atFlyer|fs_materials|fs_props)-[^/]*\.png/, (r) => { const u = r.request().url().split('?')[0]; tries[u] = (tries[u] ?? 0) + 1; return u.includes('atFlyer') || tries[u] < 3 ? r.abort() : r.continue(); });
  await lost.goto(`${base}?stage=stage03`);
  await lost.waitForFunction(() => window.__game?.world?.camera.x > 500, undefined, { timeout: 20000 });
  await lost.waitForFunction(() => window.__game.route.dialogue.view.waiting, undefined, { timeout: 20000 });
  const went = await lost.evaluate(() => ({ cam: Math.round(window.__game.world.camera.x), call: window.__game.route.call?.state, fault: window.__game.faulted.text }));
  await lost.screenshot({ path: 'screenshots/e2e-stage03-lost.png' }); await lost.close();
  check('STAGE 03: pictures that fail to load do not stop the entry (the view goes ahead, comes back, the call begins)', went.cam < 100 && went.call === 'on' && !went.fault && !faults.length && Object.values(tries).every((n) => n >= 3), JSON.stringify({ went, faults, tries: Object.values(tries) }));
}

/** STAGE 02 from its checkpoints (dev entry, never saved): the wire event, spikes, the wire, the air gauge, the last door. */
async function stage02() {
  const p = await openPage();
  const st = () => p.evaluate(() => {
    const g = window.__game, w = g.world, d = g.stage02, q = w.player, px = document.querySelector('#game').getContext('2d').getImageData(40, 69, 1, 1).data;
    return {
      stage: w.stage.id, phase: d?.phase, x: Math.round(q.cx / 1.6) / 10, move: q.move, hp: q.hp, deaths: w.deaths, air: q.air, under: q.submerged, paused: w.time.paused, fired: w.thread.fired,
      open: Object.keys(w.abilities).filter((k) => w.abilities[k]).sort().join(), beacon: w.gimmicks.current, gauge: px[0] < 190 && px[1] > 190 && px[2] > 200, save: localStorage.getItem('wft.save.v2'),
    };
  });
  const until = (f, arg) => p.waitForFunction(f, arg, { timeout: 15000 });
  const phase = (name) => until((x) => window.__game.stage02?.phase === x, name);
  const enter = async (from) => { await p.goto(`${base}?stage=stage02&from=${from}`); await until(() => !!window.__game?.loop.running); await phase('play'); await p.locator('canvas').first().focus(); };
  const holding = async (key, done) => { await p.keyboard.down(key); try { await done(); } finally { await p.keyboard.up(key); } };

  await enter('unload');
  await p.keyboard.press('KeyV'); await p.waitForTimeout(80);
  const w0 = await st();
  await holding('ArrowRight', () => phase('event'));
  const w1 = await st(), lines = [];
  for (let i = 0; i < 2; i++) {
    await until((n) => { const v = window.__game.stage02.dialogue.view; return v.waiting && v.text !== n; }, lines[0] ?? '');
    lines.push(await p.evaluate(() => window.__game.stage02.dialogue.view.text));
    await p.keyboard.press('KeyZ');
  }
  await phase('card'); await p.waitForTimeout(1000);
  await p.screenshot({ path: 'screenshots/e2e-stage02-wire.png' });
  await p.keyboard.press('KeyZ'); await phase('play');
  const w2 = await st();
  check('STAGE 02: V does nothing before the closed passage; stepping down into it plays the event (no death needed); then the wire is hers, nothing else new',
    w0.fired === 0 && w0.open === '' && w1.deaths === 0 && w1.hp === 100 && lines.join('|') === '……뛰어넘기는 힘들겠네.|실을 쓰면 되겠어.' && w2.open === 'ceilingHang,wire' && w2.deaths === 0, JSON.stringify({ lines, open: w2.open }));
  await p.keyboard.press('KeyV'); await until(() => window.__game.world.player.move === 'wallCling');
  const s1 = await st();
  check('STAGE 02: V carries her over the spikes to the far wall, where she holds on', s1.x > w2.x + 15 && s1.deaths === 0 && s1.hp === 100, JSON.stringify({ from: w2.x, to: s1.x }));
  await p.keyboard.press('KeyZ', { delay: 200 }); await until(() => window.__game.world.player.dead);
  const s2 = await st();
  await until(() => window.__game.world.deaths === 1 && !window.__game.world.player.dead); await p.waitForTimeout(300);
  const s3 = await st();
  check('STAGE 02: a jump off that wall ends in the ceiling spikes, at full HP; back at the checkpoint with full HP, no event again, the wire stays', s2.hp === 0 && s2.x < s1.x && s3.hp === 100 && s3.beacon === 'wire' && s3.phase === 'play' && s3.open === 'ceilingHang,wire', JSON.stringify({ died: s2.x, back: s3.x, hp: s3.hp, beacon: s3.beacon }));

  await enter('waterIn');
  const a0 = await st();
  await holding('ArrowRight', () => until(() => window.__game.world.player.swimming));
  await holding('ArrowDown', () => until(() => window.__game.world.player.air < 98));
  await p.waitForTimeout(250);
  const a1 = await st();
  await p.screenshot({ path: 'screenshots/e2e-stage02-water.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  const a2 = await st(); await p.waitForTimeout(700); const a3 = await st();
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  const a4 = await st();
  check('STAGE 02: under water the AIR gauge appears and runs down; paused, it stands still', !a0.gauge && a0.air === 100 && a1.under && a1.gauge && a1.air < 98 && a2.paused && a3.air === a2.air && !a4.paused && a4.air < a3.air - 1, JSON.stringify([a0, a1, a2, a3, a4].map((a) => +a.air.toFixed(1))));
  await holding('KeyZ', () => until(() => !window.__game.world.player.submerged && window.__game.world.player.air === 100));
  await p.waitForTimeout(900);
  const a5 = await st();
  check('STAGE 02: head out of the water: the air comes back and the gauge goes away', a5.air === 100 && !a5.under && !a5.gauge && a5.hp === 100, JSON.stringify({ air: a5.air, gauge: a5.gauge }));

  // The boss (보스전 명세): the door opens for her, his scene line by line, the card, the fight, a real hit, low gravity
  await enter('bossGate');
  await holding('ArrowRight', () => phase('boss'));
  const boss = () => p.evaluate(() => { const w = window.__game.world, r = w.gimmicks.bossRoom, d = window.__game.stage02; return { phase: d.phase, stage: r.stage, hp: r.boss?.hp ?? 0, her: w.player.hp, down: !!r.boss?.down, bar: d.bossBar && { name: d.bossBar.name, max: r.boss.def.maxHp }, x: w.player.cx, him: r.boss?.cx }; });
  const said = [];
  for (let i = 0; i < 10; i++) {
    await until(() => { const d = window.__game.stage02; return d.phase !== 'boss' || (d.dialogue.view.waiting && d.dialogue.view.portrait === 1); }, 20000);
    const t = await p.evaluate(() => { const d = window.__game.stage02; return d.phase === 'boss' ? [d.dialogue.view.text, d.canSkipBoss] : null; });
    if (!t) break;
    said.push(t); await p.keyboard.press('KeyZ'); await p.waitForTimeout(120);
  }
  await phase('bossCard'); await p.waitForTimeout(700); await p.screenshot({ path: 'screenshots/e2e-boss-card.png' });
  await phase('play'); await p.waitForTimeout(100);
  const b1 = await boss();
  check('VICTOR CROSS: his scene plays line by line (no skip the first time), the card, then the fight: he left, she right, nobody hurt', said.length >= 4 && said.every(([, skip]) => !skip) && b1.stage === 'fight' && b1.hp === 600 && b1.her === 100 && b1.him < b1.x && b1.bar?.name === 'VICTOR CROSS', JSON.stringify({ lines: said.length, b1 }));
  await p.evaluate(() => { const w = window.__game.world, r = w.gimmicks.bossRoom; w.flags.god = true; w.flags.aiStop = true; w.player.box.x = r.boss.cx + 50; w.player.facing = -1; });
  for (let i = 0; i < 9; i++) { await p.keyboard.press('KeyX'); await p.waitForTimeout(110); }
  const b2 = await boss();
  await p.screenshot({ path: 'screenshots/e2e-boss-fight.png' });
  check('VICTOR CROSS: one sword combo lands whole (60), then the sword finds nothing for a while', b2.hp === 540, JSON.stringify(b2));
  await p.evaluate(() => { const w = window.__game.world; w.flags.aiStop = false; w.gimmicks.bossRoom.boss.hp = 300; });
  await until(() => window.__game.world.gimmicks.bossRoom.stage === 'wreck', 12000);
  const b3 = await boss();
  await p.screenshot({ path: 'screenshots/e2e-boss-phase2.png' });
  await p.evaluate(() => { const w = window.__game.world; w.combatSys.defeat(w.gimmicks.bossRoom.boss); });
  await until(() => window.__game.world.gimmicks.bossRoom.stage === 'calm' && window.__game.world.player.grounded, 12000); await p.waitForTimeout(300);
  const b4 = await boss();
  check('VICTOR CROSS: at half his strength the second phase; beaten, the room is calm, she stands, alive', b3.stage === 'wreck' && b3.hp === 300 && b4.down && !b4.bar === true && b4.her === 100, JSON.stringify([b3, b4]));

  // What follows (클리어 후 시나리오): real keys all the way to the rest period. `line` = every line as it stands complete.
  const lines2 = [];
  const talk = async (over, max = 80) => {
    for (let i = 0; i < max; i++) {
      const src = `(${over})() || (() => { const g = window.__game, v = (g.interlude02 ?? g.stage02)?.dialogue.view; return v?.waiting && v.text !== ${JSON.stringify(lines2.at(-1) ?? '')}; })()`;
      await p.waitForFunction(src, null, { timeout: 25000, polling: 30 });
      if (await p.evaluate(`(${over})()`)) return;
      lines2.push(await p.evaluate(() => { const g = window.__game; return (g.interlude02 ?? g.stage02).dialogue.view.text; }));
      await p.keyboard.press('KeyZ');
    }
  };
  const hold = async (ms = 1300) => { await p.waitForTimeout(400); await p.keyboard.down('KeyC'); await p.waitForTimeout(ms); await p.keyboard.up('KeyC'); };
  await talk("() => window.__game.stage02.phase === 'absorb'");
  const begged = lines2.length;
  await talk("() => window.__game.stage02.phase === 'absorbCard'"); await p.waitForTimeout(3300); await p.screenshot({ path: 'screenshots/e2e-absorb-card.png' });
  await p.keyboard.press('KeyZ', { delay: 50 }); await phase('play'); await p.waitForTimeout(300);
  await p.keyboard.press('KeyZ', { delay: 250 }); await p.keyboard.down('ArrowDown'); await p.keyboard.press('KeyX', { delay: 50 }); await until(() => window.__game.world.special.uses === 1 && window.__game.world.player.grounded); await p.keyboard.up('ArrowDown'); await p.waitForTimeout(700);
  const g1 = await p.evaluate(() => { const g = window.__game; return { owned: g.world.special.owned.join(), uses: g.world.special.uses, left: g.world.special.now.gravity }; });
  check('AT ABSORPTION after Victor: her eight lines, the card, then ↓ + X in the air: the plunge; the trial of the lesson costs nothing', lines2.length - begged === 8 && lines2.at(-1) === '잘만 쓰면 꽤 쓸 만하겠는데.' && g1.owned === 'gravity' && g1.uses === 1 && g1.left === 100, JSON.stringify([begged, lines2.length, g1]));
  const e1 = await p.evaluate(() => ({ dead: window.__game.stage02.s.victorExecuted, hp: window.__game.world.player.hp }));
  await holding('ArrowRight', () => phase('office'));
  await until(() => window.__game.stage02.dialogue.view.waiting); await p.screenshot({ path: 'screenshots/e2e-office.png' });
  await hold(); await phase('play');
  const e2 = await p.evaluate(() => ({ clerk: window.__game.stage02.s.clerkDead, files: window.__game.stage02.s.files.length, clear: window.__game.stage02.s.stageClear }));
  check('STAGE 02 after the fight: Victor begs and dies, she is free again; the office scene left out with C held: the clerk is dead, no file read, not clear', begged === 2 && e1.dead && e1.hp === 100 && e2.clerk && e2.files === 0 && !e2.clear, JSON.stringify([lines2, e1, e2]));
  await holding('ArrowRight', () => until(() => window.__game.stage02.atPc)); await p.waitForTimeout(150);
  await p.keyboard.press('KeyZ');
  for (let i = 0; i < 5; i++) {
    await until(() => window.__game.stage02.terminal?.step === 'list' && window.__game.stage02.terminal.t > 0.4); await p.keyboard.press('KeyZ');
    await until(() => window.__game.stage02.terminal?.step === 'file' && window.__game.stage02.terminal.t > 0.4); await p.keyboard.press('KeyZ');
  }
  await talk("() => window.__game.stage02.phase === 'clear'"); await p.waitForTimeout(3200);
  await p.screenshot({ path: 'screenshots/e2e-stage02-clear.png' });
  const e3 = await p.evaluate(() => { const s = window.__game.stage02.s; return { files: s.files.length, secured: s.filesSecured, clear: s.stageClear }; });
  check('STAGE 02: all five files read by hand, her line, the records secured, STAGE 02 CLEAR', e3.files === 5 && e3.secured && e3.clear && lines2.at(-1) === '...드디어 찾았네.', JSON.stringify([lines2.at(-1), e3]));
  await p.keyboard.press('KeyZ');
  await until(() => window.__game.interlude02?.shown === 'bar' && window.__game.interlude02.dialogue.view.waiting, 30000);
  const i1 = await p.evaluate(() => window.__game.mode);
  await hold();
  await until(() => window.__game.interlude02.scene === 'dream' && window.__game.interlude02.dialogue.view.waiting, 30000);
  // the whole picture, box included, has no colour at all
  const colour = () => p.evaluate(() => {
    let most = 0;
    for (const c of document.querySelectorAll('#stage-wrap canvas')) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 8) most = Math.max(most, Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])); }
    return most;
  });
  const grey = await colour();
  await p.screenshot({ path: 'screenshots/e2e-dream.png' });
  await hold();
  await until(() => window.__game.interlude02.shown === 'ward' && window.__game.interlude02.dialogue.view.fade === 0 || window.__game.interlude02.dialogue.view.waiting, 30000);
  await talk("() => window.__game.interlude02.shown === 'ward' && window.__game.interlude02.dialogue.view.fade === 0"); await p.waitForTimeout(200);
  const full = await colour();
  await p.screenshot({ path: 'screenshots/e2e-hospital.png' });
  await hold();
  await until(() => window.__game.world?.stage.id === 'hideoutBase' && window.__game.mode === 'play', 20000);
  const i2 = await p.evaluate(() => { const g = window.__game; return { rest: g.base.save.resting, state: g.base.save.interlude02, saved: localStorage.getItem('wft.save.v2') }; });
  check('INTERLUDE 02: bar → dream (no colour anywhere, the dialogue box included) → hospital in colour → the hideout in the rest period; a dev entry saves nothing', i1 === 'interlude' && grey <= 2 && full > 40 && i2.rest && i2.state === 'complete' && i2.saved === null, JSON.stringify({ i1, grey, full, i2 }));
}

try {
  await { play, raid, home, stage02, memories, stage03, stage04 }[part]();
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('e2e run', false, String(e && e.stack || e));
} finally {
  await browser.close();
  server.kill();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
}
