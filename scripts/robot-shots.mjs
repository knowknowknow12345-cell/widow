// Screens of the AT machines (STAGE 03 명세 9) on the flat of the test stage: `npm run build && node scripts/robot-shots.mjs [outDir]`
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? 'screenshots/robots'; mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4197, strictPort: false } }), url = server.resolvedUrls.local[0];
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
for (const kind of ['atFlyer', 'atShield', 'atCrusher', 'atTurret']) {
  await p.goto(url + '?stage=test'); await p.waitForFunction(() => window.__game?.loop?.running); await p.locator('canvas').first().focus();
  await p.evaluate((kind) => {
    const w = window.__game.world, q = w.player, E = w.enemyMgr.list[0].constructor; w.flags.god = true; w.enemyMgr.list.length = 0;
    w.enemyMgr.list.push(window.__e = new E({ kind, x: q.cx + (kind === 'atFlyer' ? 190 : kind === 'atTurret' ? 170 : 150), y: kind === 'atTurret' ? q.feetY - 150 : q.feetY, facing: -1, ...(kind === 'atTurret' ? { mount: 'ceiling' } : {}) }));
  }, kind);
  const shot = async (name, f) => { await p.waitForFunction(f, null, { timeout: 9000 }); await p.evaluate(() => { window.__game.loop.stop(); }); await p.waitForTimeout(30); await p.screenshot({ path: `${out}/${kind}-${name}.png` }); await p.evaluate(() => { window.__game.loop.start(); }); };
  await shot('see', () => window.__e.alert === 'combat' && !window.__e.attack);
  if (kind === 'atShield') await shot('shield', () => window.__e.shield >= 1);
  await shot('wind', () => window.__e.attack && window.__e.attack.frame > window.__e.attack.windup - 10);
  await shot('hit', () => window.__e.attack && window.__e.attack.frame > window.__e.attack.windup + 1);
  await shot('after', () => window.__e.attack && window.__e.attack.frame > window.__e.attack.windup + 16);
  await p.evaluate(() => { const w = window.__game.world; window.__e.hitDir = 1; w.combatSys.defeat(window.__e); });
  await shot('broken', () => window.__e.downTimer > 12);
}
console.log(errors.length ? 'ERRORS ' + errors.join('\n') : 'no page errors');
await browser.close(); server.httpServer.close(); process.exit(errors.length ? 1 : 0);
