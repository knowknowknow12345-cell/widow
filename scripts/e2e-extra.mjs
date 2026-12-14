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
  // re-attach to the next beam in the air
  await aimAt(189.5 * 16, 19 * 16 - 2);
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
