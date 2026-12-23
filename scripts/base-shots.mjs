// Home base (아지트) in real Chromium (dist build), keyboard only:
//   npm run build && node scripts/base-shots.mjs [outDir]
// Starts from a stored save with INTERLUDE 01 done (menu → 이어하기), walks the room, uses the exit, reloads.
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
const st = () => page.evaluate(() => { const g = window.__game, b = g.base, p = g.world?.player; return { mode: g.mode, phase: b?.phase, spot: b?.spot?.id ?? null, choice: b?.choice, x: p && Math.round(p.cx), feet: p && p.feetY, cam: g.world && Math.round(g.world.camera.x), w: g.world?.stage.width, hp: p?.hp, enemies: g.world?.enemies.length, ab: g.world && Object.values(g.world.abilities).some(Boolean), save: JSON.parse(localStorage.getItem('wft.save.v2') || 'null') }; });
const say = async (n) => { const s = await st(); console.log(n, JSON.stringify({ ...s, save: s.save && { i: s.save.interlude01, h: s.save.hideout } })); return s; };
const hold = async (k, ms) => { await page.keyboard.down(k); await sleep(ms); await page.keyboard.up(k); };
const go = `http://127.0.0.1:${PORT}/`;
await page.goto(go);
await page.waitForFunction(() => window.__game?.loop.running);
// a real save from before the base existed: post-boss preset, then cleared, no `hideout` field
await page.evaluate(() => { const g = window.__game; g.menuChoose('postBoss'); const s = JSON.parse(localStorage.getItem('wft.save.v2')); s.stage01.stageClear = true; s.stage01.chiefDead = true; s.interlude01 = 'stage02Ready'; delete s.hideout; localStorage.setItem('wft.save.v2', JSON.stringify(s)); });
const cont = async () => { await page.goto(go); await page.waitForFunction(() => window.__game?.loop.running); await page.locator('canvas').first().focus(); await page.keyboard.press('ArrowDown'); await sleep(80); await shot('0-menu'); await page.keyboard.press('Enter'); };
await cont();
await sleep(1300); await shot('1-caption');
await page.waitForFunction(() => window.__game.base?.phase === 'free');
await sleep(1500); await say('spawn'); await shot('2-left');
await hold('ArrowLeft', 2500); await say('left end');
await hold('ArrowRight', 1500); await sleep(300); await shot('3-middle');
await page.keyboard.press('KeyZ'); await sleep(200); await shot('4-jump');
await hold('ArrowRight', 4000); await sleep(600); await say('right end'); await shot('5-right-wall');
await hold('ArrowLeft', 200); await sleep(500); await say('door'); await shot('6-door-prompt');
await page.keyboard.press('Enter'); await sleep(200); await say('ask'); await shot('7-ask');
await page.keyboard.press('ArrowDown'); await sleep(100); await page.keyboard.press('Enter'); await sleep(200); await say('stay');
await page.keyboard.press('Enter'); await sleep(150); await page.keyboard.press('KeyZ'); await sleep(200); await say('not ready'); await shot('8-not-ready');
await page.keyboard.press('KeyZ'); await sleep(200); await say('back');
await hold('ArrowLeft', 400); await say('moves again');
await cont(); await page.waitForFunction(() => window.__game.base?.phase === 'free'); await say('reloaded');
// whole room: the camera's two ends side by side come from 2-left / 5-right-wall
console.log('page errors', errors.length, errors.slice(0, 3));
await browser.close();
process.exit(errors.length ? 1 : 0);
