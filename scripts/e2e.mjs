// End-to-end check in a real Chromium: build -> vite preview -> drive the game.
// Usage: npm run build && npm run e2e
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

// Use the project's playwright if installed, otherwise a globally available one.
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }

const PORT = 4179;
const url = `http://127.0.0.1:${PORT}/`;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('preview did not start')), 20000);
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(to); res(); } });
  server.on('exit', (c) => rej(new Error('preview exited ' + c)));
});

process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
let exitCode = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.__game && window.__game.world.time.frame > 30, null, { timeout: 10000 });
  check('page loads and game loop runs', true);

  const st = () => page.evaluate(() => {
    const w = window.__game.world, p = w.player;
    return { x: p.box.x, y: p.box.y, vx: p.vel.x, vy: p.vel.y, move: p.move, grounded: p.grounded, frame: w.time.frame,
      thread: w.thread ? w.thread.mode : null, combat: w.combat ? w.combat.state : null, hp: p.hp, mp: p.mp };
  });

  await page.click('#game');
  const s0 = await st();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  const s1 = await st();
  check('keyboard moves player right', s1.x > s0.x + 30, `dx=${(s1.x - s0.x).toFixed(1)}`);

  const scrollY = await page.evaluate(() => window.scrollY);
  await page.keyboard.press('Space');
  check('space does not scroll page', (await page.evaluate(() => window.scrollY)) === scrollY);

  // aim mapping after resize
  for (const vp of [{ width: 1920, height: 1080 }, { width: 900, height: 700 }, { width: 500, height: 400 }]) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(100);
    const box = await page.locator('#game').boundingBox();
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.75);
    await page.waitForTimeout(50);
    const m = await page.evaluate(() => window.__game.input.mouse);
    check(`mouse mapping at ${vp.width}x${vp.height}`, Math.abs(m.x - 160) < 1.5 && Math.abs(m.y - 270) < 1.5, `got ${m.x.toFixed(1)},${m.y.toFixed(1)}`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  // focus loss clears held keys
  await page.click('#game');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(100);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(150);
  const a = await st();
  await page.waitForTimeout(300);
  const b = await st();
  await page.keyboard.up('KeyD');
  check('blur resets held keys (player stops)', Math.abs(b.x - a.x) < 4, `drift=${(b.x - a.x).toFixed(2)}`);

  // right click must not open context menu
  const prevented = await page.evaluate(() => {
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    document.getElementById('game').dispatchEvent(ev);
    return ev.defaultPrevented;
  });
  check('context menu suppressed on canvas', prevented);

  if (globalThis.process.env.E2E_EXTRA !== '0') {
    const extra = await import('./e2e-extra.mjs').catch(() => null);
    if (extra) {
      await extra.run(page, { check, st });
      if (extra.combat) await extra.combat(page, { check, st });
      if (extra.stealth) await extra.stealth(page, { check, st });
      if (extra.debugPanel) await extra.debugPanel(page, { check, st });
      if (extra.perf) await extra.perf(page, { check, st });
      if (extra.visibility) await extra.visibility(page, { check, st });
    }
  }

  await page.screenshot({ path: 'screenshots/e2e-final.png' });
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('e2e run', false, String(e));
} finally {
  await browser.close();
  server.kill();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  exitCode = failed.length ? 1 : 0;
  process.exit(exitCode);
}
