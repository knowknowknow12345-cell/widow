// Home base (아지트) in real Chromium (dist build), keyboard only:
//   npm run build && node scripts/base-shots.mjs [outDir]
// Starts from a stored save with INTERLUDE 01 done (menu → 이어하기), first arrival, case board, mission screen, door, reload.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4813, OUT = process.argv[2] || 'screenshots/base';
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (n) => { await page.locator('#stage-wrap').screenshot({ path: `${OUT}/${n}.png` }); };
const st = () => page.evaluate(() => { const g = window.__game, b = g.base, p = g.world?.player; return { mode: g.mode, phase: b?.phase, spot: b?.spot?.id ?? null, sel: b?.selected, goal: b?.objective, x: p && Math.round(p.cx), feet: p && p.feetY, cam: g.world && Math.round(g.world.camera.x), w: g.world?.stage.width, hp: p?.hp, enemies: g.world?.enemies.length, ab: g.world && Object.values(g.world.abilities).some(Boolean), save: JSON.parse(localStorage.getItem('wft.save.v2') || 'null') }; });
const say = async (n) => { const s = await st(); console.log(n, JSON.stringify({ ...s, save: s.save && { i: s.save.interlude01, h: s.save.hideout } })); return s; };
const hold = async (k, ms) => { await page.keyboard.down(k); await sleep(ms); await page.keyboard.up(k); };
const go = `http://127.0.0.1:${PORT}/`;
await page.goto(go);
await page.waitForFunction(() => window.__game?.loop.running);
// a real save from before the base existed: post-boss preset, then cleared, no `hideout` field
await page.evaluate(() => { const g = window.__game; g.menuChoose('section:postBoss'); const s = JSON.parse(localStorage.getItem('wft.save.v2')); s.stage01.stageClear = true; s.stage01.chiefDead = true; s.interlude01 = 'stage02Ready'; delete s.hideout; localStorage.setItem('wft.save.v2', JSON.stringify(s)); });
const cont = async () => { await page.goto(go); await page.waitForFunction(() => window.__game?.loop.running); await page.locator('canvas').first().focus(); await page.keyboard.press('ArrowDown'); await sleep(80); await shot('0-menu'); await page.keyboard.press('Enter'); };
const tap = async (k) => { await page.keyboard.press(k); await sleep(350); };
const phase = (p) => page.waitForFunction((x) => window.__game.base?.phase === x, p, { timeout: 10000 });
const line = () => page.waitForFunction(() => window.__game.base.dialogue.view.waiting, null, { timeout: 10000 });
await cont();
await sleep(1300); await shot('01-caption');
for (let i = 0; i < 40 && (await st()).phase !== 'talk'; i++) { if ((await st()).phase === 'acquire') { await sleep(1300); await shot('02-late-scanner'); await page.keyboard.press('KeyZ'); } await sleep(200); } // a save from before the parts is handed the scanner here
await line(); await shot('02-arrival-line');
await tap('KeyZ'); await phase('free'); await sleep(300); await say('guide'); await shot('03-guide');
const walk = async (x) => { const r = await page.evaluate((t) => window.__game.world.player.cx < t, x), k = r ? 'ArrowRight' : 'ArrowLeft'; await page.keyboard.down(k); await page.waitForFunction(([t, right]) => { const c = window.__game.world.player.cx; return right ? c >= t - 20 : c <= t + 20; }, [x, r]); await page.keyboard.up(k); await sleep(300); };
if ((await st()).goal?.startsWith('소파')) { // the scanner first (AT 파츠 명세 23–30)
  await walk(544); await tap('KeyZ'); await sleep(400); await shot('03-customize');
  for (let i = 0; i < 12 && !(await page.evaluate(() => window.__game.world.parts.size)); i++) await tap('KeyZ');
  await tap('KeyZ'); await tap('Escape'); await line(); await tap('KeyZ'); await phase('free');
}
await walk(384); await say('board'); await shot('04-board-prompt');
await page.keyboard.press('KeyZ'); await sleep(90); await shot('05-opening'); await sleep(400); await say('missions'); await shot('06-mission-stage02');
await tap('ArrowUp'); await shot('07-mission-stage01'); await tap('KeyZ'); await say('done case, Z');
await tap('ArrowDown'); await tap('KeyZ'); await say('ask'); await shot('08-ask');
await tap('ArrowDown'); await tap('KeyZ'); await say('cancelled'); await shot('09-cancelled');
await tap('Escape'); await say('closed'); await shot('10-closed');
await page.keyboard.press('KeyX'); await hold('ArrowRight', 2500); await sleep(500); await say('door'); await shot('11-door-prompt');
await page.keyboard.press('KeyZ'); await line(); await say('door line'); await shot('12-door-line');
await tap('KeyZ'); await phase('free'); await hold('ArrowLeft', 500); await page.keyboard.press('KeyZ'); await sleep(200); await say('jump'); await shot('13-jump');
await cont(); await phase('free'); await sleep(1200); await say('reloaded'); await shot('14-reloaded');
console.log('page errors', errors.length, errors.slice(0, 3));
await browser.close();
process.exit(errors.length ? 1 : 0);
