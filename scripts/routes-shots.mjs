// The informant's call, MISSION SELECT and the equipment pages with real keys (dist build): npm run build && node scripts/routes-shots.mjs [outDir] [call,open,cards,equip,board] [scale]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const OUT = process.argv[2] || 'screenshots/routes', what = (process.argv[3] || 'call,open,cards,equip,board').split(','), scale = Number(process.argv[4] || 1);
const PORT = 5000 + (process.pid % 90);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch();
let bad = 0;
const say = (ok, name, x = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, x); };
async function open(url) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale });
  p.on('pageerror', (e) => say(false, 'page error', e.message));
  p.on('console', (m) => { if (m.type() === 'error') say(false, 'console', m.text()); });
  await p.goto(`http://127.0.0.1:${PORT}/${url}`);
  return p;
}
const tap = async (p, k, wait = 160) => { await p.keyboard.press(k, { delay: 50 }); await p.waitForTimeout(wait); };
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });
const until = (p, f, a) => p.waitForFunction(f, a, { timeout: 60000 });

if (what.includes('call')) { // from the menu, as a player does: the save right after the first free action
  const p = await open('');
  await p.waitForFunction(() => window.__game);
  await p.evaluate(() => { const g = window.__game; g.menuPage = 'sections'; g.menuIndex = g.menuItems.findIndex((i) => i.id === 'section:memDone'); });
  await tap(p, 'z');
  await until(p, () => window.__game.base);
  const said = [];
  let n = 0, last = '';
  for (let i = 0; i < 900; i++) {
    const s = await p.evaluate(() => { const g = window.__game, b = g.base, c = b?.call; return { mode: g.mode, phase: b?.phase, call: c?.state, t: c?.t, routes: c?.routes.length, w: b?.dialogue.view.waiting, who: b?.dialogue.view.speakerName, text: b?.dialogue.view.text, x: g.world?.player.cx }; });
    if (s.mode === 'routes') break;
    if (s.call === 'ring' && last !== 'ring') { last = 'ring'; await p.waitForTimeout(350); await shot(p, 'call-0ring'); const x0 = await p.evaluate(() => window.__game.world.player.cx); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(250); await p.keyboard.up('ArrowRight'); say(await p.evaluate(() => window.__game.world.player.cx) === x0, 'ringing: the controls are hers no more'); }
    if (s.w && s.text) { if (s.phase === 'call') said.push(`${s.who}: ${s.text}`); if ([1, 2, 7, 11, 12, 20].includes(said.length) && s.phase === 'call') await shot(p, `call-${++n}line${said.length}`); await tap(p, 'z', 90); } else await p.waitForTimeout(60);
    if (s.call === 'over' && last !== 'over') { last = 'over'; await shot(p, 'call-over'); }
  }
  console.log(said.join('\n'));
  say(said.length === 20, 'twenty lines', said.length);
  await until(p, () => window.__game.mode === 'routes');
  say(await p.evaluate(() => { const r = JSON.parse(localStorage.getItem('wft.save.v2')).routes; return r.contacted && r.opened; }), 'the call and the opening are saved');
  await p.close();
}
if (what.includes('open')) {
  const p = await open('?stage=missions&first');
  await until(p, () => window.__game?.mode === 'routes');
  for (const t of [0.25, 0.6, 0.85, 1.2, 1.75, 2.1, 2.7]) { await until(p, (t) => window.__game.routes.time >= t, t); await shot(p, `open-${t}`); }
  await p.close();
}
if (what.includes('cards')) {
  const p = await open('?stage=missions');
  await until(p, () => window.__game?.mode === 'routes' && window.__game.routes.open >= 1);
  await p.waitForTimeout(300); await shot(p, 'cards-1');
  for (const [k, n] of [['ArrowRight', 2], ['ArrowDown', 4], ['ArrowLeft', 3]]) { await tap(p, k, 250); await shot(p, `cards-${n}`); }
  await tap(p, 'ArrowDown', 200); await shot(p, 'cards-equip'); await tap(p, 'ArrowUp'); await tap(p, 'ArrowUp');
  await tap(p, 'z', 400); await shot(p, 'detail-3'); await tap(p, 'Escape'); await tap(p, 'ArrowRight'); await tap(p, 'z', 400); await shot(p, 'detail-4');
  await tap(p, 'z', 350); await shot(p, 'detail-4refused');
  say(await p.evaluate(() => window.__game.mode === 'routes' && !window.__game.routes.save.routes.stages.stage04.active), 'an unbuilt stage is not entered');
  await tap(p, 'Escape'); await tap(p, 'Escape', 600);
  say(await p.evaluate(() => window.__game.mode === 'play' && !!window.__game.base), 'ESC: back in the hideout');
  await p.close();
}
if (what.includes('equip')) {
  const p = await open('?stage=missions');
  await until(p, () => window.__game?.mode === 'routes' && window.__game.routes.open >= 1);
  await tap(p, 'ArrowDown'); await tap(p, 'ArrowDown'); await tap(p, 'z', 300); await shot(p, 'equip-weapons');
  await tap(p, 'ArrowDown'); await tap(p, 'ArrowDown'); await tap(p, 'ArrowDown'); await tap(p, 'z', 300);
  say(await p.evaluate(() => window.__game.routes.save.weapons.equipped.ranged) === 'gun', 'the gun is in the ranged slot');
  await tap(p, 'ArrowRight', 500); await shot(p, 'equip-parts'); await tap(p, 'z', 400); await shot(p, 'equip-parts2');
  await tap(p, 'Escape', 300); await shot(p, 'equip-back');
  await p.close();
}
if (what.includes('board')) {
  const p = await open('');
  await p.waitForFunction(() => window.__game);
  await p.evaluate(() => { const g = window.__game; g.menuPage = 'sections'; g.menuIndex = g.menuItems.findIndex((i) => i.id === 'section:routes'); });
  await tap(p, 'z');
  await until(p, () => window.__game.base?.phase === 'free');
  await shot(p, 'board-0');
  for (let i = 0, k = 'ArrowRight'; i < 60 && !(await p.evaluate(() => window.__game.base.spot?.id === 'board')); i++) { // walk about until she is at the board
    await p.keyboard.press(k, { delay: 160 });
    if (await p.evaluate(() => window.__game.base.spot?.id === 'exit')) k = 'ArrowLeft';
  }
  await p.waitForTimeout(150);
  await tap(p, 'z', 500); await shot(p, 'board-1');
  await tap(p, 'ArrowUp', 250); await shot(p, 'board-2'); await tap(p, 'ArrowDown'); await tap(p, 'z', 900);
  say(await p.evaluate(() => window.__game.mode) === 'routes', 'the board leads to MISSION SELECT'); await shot(p, 'board-3');
  await p.close();
}
await browser.close();
console.log(bad ? `${bad} problem(s)` : 'all ok');
process.exit(bad ? 1 : 0);
