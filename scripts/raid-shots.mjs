// 4th raid opening + field tutorial, real Chromium (dist build), real keyboard input:
//   npm run build && node scripts/raid-shots.mjs [outDir] [width] [height]
// Menu → 새 게임 → the lab opening (Enter advances lines) → title → control. Then a few tutorial
// areas reached with the debug API (teleport) to show the hints. Screenshots include the hi-res
// UI layer (standing illustration) over the pixel canvas.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4798, OUT = process.argv[2] || 'screenshots/raid';
const W = Number(process.argv[3] || 1920), H = Number(process.argv[4] || 1080);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForFunction(() => window.__game && window.__game.loop.running);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wrap = page.locator('#stage-wrap');
const shot = async (name) => { await wrap.screenshot({ path: `${OUT}/${name}.png` }); console.log('shot', name); };
const key = async (k) => { await page.keyboard.press(k); await sleep(50); };
const st = () => page.evaluate(() => {
  const g = window.__game, d = g.raid;
  if (!d) return { mode: g.mode };
  const v = d.dialogue.view, p = g.world.player, doc = d.doctor;
  return { phase: d.phase, dlg: d.dialogue.phase, text: v.text, shown: v.shown, waiting: v.waiting, name: v.speakerName, fade: v.fade,
    hidden: d.hidePlayer, broken: d.windowBroken, alarm: d.alarm, docDown: !!doc?.down, phone: d.phone.state, px: p.cx, feet: p.feetY,
    move: p.move, atk: g.world.combat.attack?.id ?? '', hint: d.hintView?.hint.id ?? '', zone: g.world.zone.id, portrait: g.renderer?.storyR?.portraitDrawn ?? false,
    hp: p.hp, shakeT: g.world.camera.shakeFrames ?? 0 };
});
const waitFor = async (fn, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await st(); if (fn(s)) return s; await sleep(30); } console.log('timeout', JSON.stringify(await st())); return null; };

await sleep(300);
await shot('01-menu');
await key('Enter'); // 새 게임
await sleep(250);
await shot('02-black');
// ---- scene 1: the call
await waitFor((s) => s.text.startsWith('예, 실험은') && s.waiting);
await shot('03-scene1-phone');
const seen = new Set();
const once = async (id, cond, s) => { if (!seen.has(id) && cond(s)) { seen.add(id); await shot(id); } };
for (let i = 0; i < 4000; i++) {
  const s = await st();
  if (s.phase !== 'opening') break;
  await once('04-scene1-laugh', (q) => q.text.startsWith('하하') && q.waiting, s);
  await once('05-scene2-impact', (q) => q.text === '' && q.alarm === false && q.dlg === 'exit' && seen.has('04-scene1-laugh'), s);
  await once('06-scene2-what', (q) => q.text.startsWith('……뭐야') && q.waiting, s);
  await once('07-scene2-cut', (q) => q.text.startsWith('잠시만요') && q.shown > 10, s);
  await once('08-scene3-glass', (q) => q.broken && !q.hidden && q.px < 60, s);
  await once('09-scene3-air', (q) => q.broken && q.px > 150 && q.feet < 600, s);
  await once('10-scene3-slash', (q) => q.atk === 'swordDashAttack', s);
  await once('11-scene3-down', (q) => q.docDown && q.phone === 'floor', s);
  await once('12-phone-voice', (q) => q.name.includes('전화기') && q.waiting, s);
  await once('13-phone-broken', (q) => q.phone === 'broken', s);
  await once('14-widow-first', (q) => q.text.startsWith('……시끄럽네') && q.waiting && q.portrait, s);
  if (seen.has('14-widow-first') && !seen.has('14b-widow-breath')) { seen.add('14b-widow-breath'); await sleep(700); await shot('14b-widow-breath'); continue; }
  await once('15-widow-fourth', (q) => q.text.startsWith('여기가 네 번째') && q.waiting, s);
  if (s.waiting) { await sleep(120); await key('Enter'); }
  else await sleep(25);
}
await waitFor((s) => s.phase === 'title');
await sleep(1300);
await shot('16-title');
await waitFor((s) => s.phase === 'play' && s.fade < 0.05);
await sleep(700);
await shot('17-control-hint-move');
console.log('state after opening', JSON.stringify(await st()));
// ---- walk to the door (hint 01 done), meet the first guard
await page.keyboard.down('ArrowRight');
await waitFor((s) => s.zone === 'corridor', 8000);
await page.keyboard.up('ArrowRight');
await sleep(500);
await shot('18-hint-attack');
// hints in later areas (teleport, dev API only for moving between areas)
const tp = async (zone, name, ms = 900) => {
  await page.evaluate((z) => window.__game.raid.devTeleport(z), zone);
  await sleep(ms);
  await shot(name);
};
await tp('broken', '19-hint-jump');
await tp('long', '20-hint-dash');
await tp('collapsed', '21-hint-dashjump');
await tp('skybridge', '22-hint-airdash');
await tp('shaft', '23-hint-wall');
await tp('elite', '24-hint-dashattack', 1400);
await tp('ranged', '25-hint-switch', 1200);
await tp('interior', '26-interior', 1200);
// back in the lab: wrecked state persists
await tp('lab', '27-lab-after', 900);
console.log('errors', errors.length ? errors : 'none');
await browser.close();
server.kill('SIGKILL');
process.exit(0);
