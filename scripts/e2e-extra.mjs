// Additional real-browser scenarios on the actual test stage.
export async function run(page, { check, st }) {
  const aimAt = async (wx, wy) => {
    const box = await page.locator('#game').boundingBox();
    const cam = await page.evaluate(() => ({ x: window.__game.world.camera.x, y: window.__game.world.camera.y }));
    await page.mouse.move(box.x + ((wx - cam.x) / 640) * box.width, box.y + ((wy - cam.y) / 360) * box.height);
  };
  const tp = (id) => page.evaluate((z) => window.__game.world.teleport(z), id);
  await page.click('#game');

  // --- Zone C: swing off the cliff, release, keep momentum ---
  await tp('C');
  await page.waitForTimeout(200);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(250);
  await page.keyboard.press('Space');
  await page.waitForTimeout(120);
  await aimAt(176.5 * 16, 22 * 16 - 2);
  await page.keyboard.down('KeyQ');
  await page.waitForTimeout(60);
  const s1 = await st();
  check('C: swing attaches in browser', s1.thread === 'swing', `mode=${s1.thread} move=${s1.move}`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'screenshots/swing.png' });
  const s2 = await st();
  await page.keyboard.up('KeyQ');
  await page.waitForTimeout(34);
  const s3 = await st();
  check('C: release keeps momentum', s3.thread === 'none' && Math.abs(s3.vx) > 100, `vx before=${s2.vx.toFixed(0)} after=${s3.vx.toFixed(0)}`);
  // re-attach to whichever beam is in range ahead (position depends on frame timing)
  const target = await page.evaluate(() => {
    const w = window.__game.world, p = w.player;
    let best = null;
    for (const s of w.stage.solids) {
      if (s.oneWay || s.noThread || s.w > 64 || s.y > p.cy) continue;
      const x = s.x + s.w / 2, y = s.y + s.h - 1;
      const d = Math.hypot(x - p.cx, y - (p.cy - 6));
      if (x > p.cx - 20 && d < w.tuning.swingMaxLength - 10 && (!best || x > best.x)) best = { x, y };
    }
    return best;
  });
  if (target) await aimAt(target.x, target.y);
  await page.keyboard.down('KeyQ');
  await page.waitForTimeout(60);
  const s4 = await st();
  check('C: re-attach in the air', s4.thread === 'swing' && !s4.grounded, `mode=${s4.thread}`);
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyQ');
  await page.keyboard.up('KeyD');

  // --- Zone D: wire dash to a far platform, no tunnelling ---
  await tp('D');
  await page.waitForTimeout(300);
  await aimAt(282 * 16 + 6, 34 * 16 + 4);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(40);
  const w1 = await st();
  check('D: wire dash starts', w1.thread === 'wire' || w1.move === 'wireDash', `move=${w1.move}`);
  await page.waitForTimeout(80);
  await page.screenshot({ path: 'screenshots/wire.png' });
  await page.waitForTimeout(700);
  const inside = await page.evaluate(() => window.__game.world.collision.overlapsSolid(window.__game.world.player.box));
  check('D: player never ends inside terrain', !inside);
}

export async function combat(page, { check }) {
  const tp = (id) => page.evaluate((z) => window.__game.world.teleport(z), id);
  await tp('E');
  await page.evaluate(() => { const w = window.__game.world; w.player.placeAt(366 * 16, 50 * 16); w.flags.showHitboxes = true; });
  await page.waitForTimeout(200);
  const box = await page.locator('#game').boundingBox();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.6);
  const dummy = () => page.evaluate(() => { const w = window.__game.world; const d = w.enemies.find((e) => e.def.kind === 'dummy' && e.spawn.x === 368 * 16); return { hp: d.hp, hits: w.combat.hitsLanded }; });
  const before = await dummy();
  await page.mouse.down(); await page.waitForTimeout(30); await page.mouse.up();
  await page.waitForTimeout(150);
  await page.mouse.down(); await page.waitForTimeout(30); await page.mouse.up();
  await page.waitForTimeout(60);
  await page.screenshot({ path: 'screenshots/combat.png' });
  await page.waitForTimeout(400);
  const after = await dummy();
  check('E: mouse click attacks hit the dummy', after.hp < before.hp, `hp ${before.hp} -> ${after.hp}, hits ${after.hits}`);
  await page.evaluate(() => { window.__game.world.flags.showHitboxes = false; });
}

export async function stealth(page, { check }) {
  // place the player right behind the first patroller in F and press F
  await page.evaluate(() => {
    const w = window.__game.world;
    w.teleport('F');
    w.resetEnemies();
    const e = w.enemies.find((en) => en.def.kind === 'patrol');
    e.facing = 1; e.patrolDir = 1;
    w.player.placeAt(e.cx - 24, e.feetY);
    w.flags.showVision = true;
  });
  await page.waitForTimeout(80);
  const prompt = await page.evaluate(() => !!window.__game.world.skills.assassinTarget);
  check('F: assassination prompt appears behind unaware enemy', prompt);
  await page.screenshot({ path: 'screenshots/stealth.png' });
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(800);
  const down = await page.evaluate(() => window.__game.world.enemies.find((en) => en.def.kind === 'patrol').down);
  check('F: assassination incapacitates the patroller', down);
  await page.evaluate(() => { window.__game.world.flags.showVision = false; });

  // boss fight smoke test
  await page.evaluate(() => {
    const w = window.__game.world;
    w.restartBoss();
    w.flags.god = true;
    w.player.placeAt(w.stage.bossArena.x0 + 60, 800);
  });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'screenshots/boss.png' });
  const boss = await page.evaluate(() => { const b = window.__game.world.enemies.find((e) => e.def.boss); return { phase: b.phase, attack: b.attack?.id ?? null }; });
  check('G: boss activates in the arena', boss.phase > 0, JSON.stringify(boss));
  await page.evaluate(() => { const w = window.__game.world; w.flags.god = false; w.restartBoss(); });
}

export async function debugPanel(page, { check, st }) {
  await page.evaluate(() => { localStorage.removeItem('wft.tuning.v1'); });
  await page.click('#game');
  await page.keyboard.press('Backquote');
  await page.waitForTimeout(150);
  const visible = await page.isVisible('#debug-panel');
  check('debug panel toggles with ` key', visible);
  const statsOk = await page.evaluate(() => /FPS\s+\d/.test(document.querySelector('.dp-stats').textContent));
  check('debug panel shows live stats', statsOk);

  // canvas keeps working at the reduced size: mouse mapping still exact
  const box = await page.locator('#game').boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.waitForTimeout(50);
  const m = await page.evaluate(() => window.__game.input.mouse);
  check('mouse mapping with panel open', Math.abs(m.x - 320) < 1.5 && Math.abs(m.y - 180) < 1.5, `got ${m.x.toFixed(1)},${m.y.toFixed(1)}`);

  // zone teleport button + focus returns to canvas
  await page.click('#debug-panel button[data-zone="E"]');
  await page.waitForTimeout(100);
  const zone = await page.evaluate(() => window.__game.world.zone.id);
  const focused = await page.evaluate(() => document.activeElement === document.getElementById('game'));
  check('zone teleport button (E)', zone === 'E', `zone=${zone}`);
  check('canvas regains focus after panel click', focused);
  const s0 = await st();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyD');
  const s1 = await st();
  check('keyboard works right after panel click', s1.x > s0.x + 15, `dx=${(s1.x - s0.x).toFixed(1)}`);

  // god toggle button
  await page.click('#debug-panel button[data-flag^="무적"]');
  const god = await page.evaluate(() => window.__game.world.flags.god);
  check('god mode button toggles flag', god === true);
  await page.click('#debug-panel button[data-flag^="무적"]');

  // slider -> tuning -> save -> localStorage
  const slider = page.locator('#debug-panel input[data-key="runSpeed"]');
  await slider.evaluate((el) => { el.value = '200'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const rs = await page.evaluate(() => window.__game.world.tuning.runSpeed);
  await page.click('#debug-panel button:has-text("저장")');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('wft.tuning.v1') || '{}').runSpeed);
  check('tuning slider applies and saves to LocalStorage', rs === 200 && saved === 200, `runSpeed=${rs} saved=${saved}`);
  await page.click('#debug-panel button:has-text("기본값 복원")');
  const back = await page.evaluate(() => window.__game.world.tuning.runSpeed);
  check('restore defaults', back === 150, `runSpeed=${back}`);

  // key rebinding: threadJump -> KeyB, then restore defaults
  await page.click('#debug-panel details:has-text("키 설정") summary');
  await page.click('#debug-panel .dp-bind[data-action="threadJump"] button:has-text("변경")');
  await page.keyboard.press('KeyB');
  const binds = await page.evaluate(() => window.__game.input.bindings.threadJump.join(','));
  const bound = await page.evaluate(() => window.__game.input.isBound('KeyB'));
  check('key rebinding captures new key', binds === 'KeyB' && bound, binds);
  await page.click('#debug-panel button:has-text("키 설정 기본값")');
  const restored = await page.evaluate(() => window.__game.input.bindings.threadJump.join(','));
  check('key bindings restore defaults', restored === 'KeyV', restored);

  await page.screenshot({ path: 'screenshots/debug-panel.png' });
  await page.keyboard.press('Backquote');
  await page.waitForTimeout(100);
  check('debug panel closes', !(await page.isVisible('#debug-panel')));
  await page.evaluate(() => { localStorage.removeItem('wft.bindings.v1'); localStorage.removeItem('wft.tuning.v1'); });
}

export async function perf(page, { check }) {
  // Measure render + update cost per frame in every zone (headless Chromium, software GPU).
  const out = await page.evaluate(async () => {
    const g = window.__game;
    const r = g.renderer;
    const orig = r.render.bind(r);
    let renderMs = 0, frames = 0;
    r.render = (a) => { const t = performance.now(); orig(a); renderMs += performance.now() - t; frames++; };
    const res = {};
    for (const z of g.world.stage.zones) {
      g.world.teleport(z.id);
      renderMs = 0; frames = 0;
      const f0 = g.world.time.frame, t0 = performance.now();
      await new Promise((ok) => setTimeout(ok, 1000));
      res[z.id] = { render: +(renderMs / Math.max(1, frames)).toFixed(2), fps: +(frames / ((performance.now() - t0) / 1000)).toFixed(1), ticks: g.world.time.frame - f0 };
    }
    r.render = orig;
    return res;
  });
  const worst = Math.max(...Object.values(out).map((v) => v.render));
  check('render cost per frame < 8ms in every zone', worst < 8, JSON.stringify(out));
}

export async function visibility(page, { check }) {
  const f0 = await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    return window.__game.world.time.frame;
  });
  await page.waitForTimeout(400);
  const f1 = await page.evaluate(() => window.__game.world.time.frame);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(300);
  const f2 = await page.evaluate(() => window.__game.world.time.frame);
  check('hidden tab pauses simulation and resumes', f1 - f0 <= 1 && f2 > f1 + 5, `frames hidden=${f1 - f0} resumed=${f2 - f1}`);
}
