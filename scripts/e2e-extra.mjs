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
