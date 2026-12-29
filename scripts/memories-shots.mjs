// MEMORIES with real keys (dist build): npm run build && node scripts/memories-shots.mjs [outDir] [select,shooting_range,breakwater,mountain_observatory,flow,fight]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const OUT = process.argv[2] || 'screenshots/memories', what = (process.argv[3] || 'select,shooting_range,breakwater,mountain_observatory').split(',');
const PORT = 4900 + (process.pid % 90);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch();
let bad = 0;
const say = (ok, name, x = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, x); };

async function open(url) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => say(false, 'page error', e.message));
  await p.goto(`http://127.0.0.1:${PORT}/${url}`);
  await p.waitForFunction(() => window.__game && window.__game.mode !== 'menu' || location.search === '');
  return p;
}
const tap = async (p, k) => { await p.keyboard.press(k, { delay: 50 }); await p.waitForTimeout(140); };
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });
const until = (p, f, a) => p.waitForFunction(f, a, { timeout: 40000 });
const st = (p) => p.evaluate(() => { const g = window.__game, d = g.memory; return { mode: g.mode, id: d?.id, phase: d?.phase, x: Math.round(g.world?.player.cx ?? 0), y: Math.round(g.world?.player.box.y ?? 0) }; });

async function talkTo(p, phase) { // Z through the lines until `phase` (null: until the threads gather)
  for (let i = 0; i < 1500; i++) {
    const s = await p.evaluate(() => ({ phase: window.__game.memory?.phase, w: window.__game.memory?.dialogue.view.waiting, g: (window.__game.memory?.gather ?? null) !== null }));
    if (phase ? s.phase === phase : s.g) return;
    if (s.w) await tap(p, 'z'); else await p.waitForTimeout(120);
  }
  throw new Error(`no ${phase}`);
}
async function goTo(p, x) {
  const at = await p.evaluate(() => window.__game.world.player.cx), k = x > at ? 'ArrowRight' : 'ArrowLeft';
  await p.keyboard.down(k);
  await until(p, ([x, r]) => (r ? window.__game.world.player.cx >= x : window.__game.world.player.cx <= x), [x, x > at]);
  await p.keyboard.up(k); await p.waitForTimeout(100);
}

/** One whole visit; `pics` names the pictures. */
async function visit(p, id, pics) {
  await until(p, (id) => window.__game.memory?.id === id && window.__game.memory.phase === 'free', id);
  if (pics) await shot(p, `${id}-1enter`);
  // no fighting, no jump, no dash
  const y0 = (await st(p)).y;
  for (const k of ['x', 'c', 'v', 'a', 's']) await tap(p, k);
  await p.keyboard.press('z', { delay: 30 }); await p.waitForTimeout(80);
  await talkTo(p, 'free');
  say((await st(p)).y === y0 && await p.evaluate(() => window.__game.world.combat.state === 'idle' || !window.__game.world.combat.attack), `${id}: X C V A S do nothing, Z at the entrance speaks`);
  const spots = await p.evaluate(() => window.__game.memory.place.spots.filter((s) => !s.back).map((s) => ({ id: s.id, x: s.x, main: !!s.main, way: !!s.way })));
  let n = 2;
  for (const s of [...spots.filter((q) => !q.main && !q.way && q.id !== 'sunrise'), spots.find((q) => q.main)]) {
    await goTo(p, s.x); await p.waitForTimeout(350);
    if (pics) await shot(p, `${id}-${n}${s.id}`);
    say(await p.evaluate((q) => window.__game.memory.spot?.id === q, s.id), `${id}: at ${s.id}`); n++;
    await tap(p, 'z');
    if (s.main) break;
    await until(p, () => window.__game.memory.dialogue.view.waiting); if (pics) await shot(p, `${id}-${n}${s.id}-line`); n++;
    await talkTo(p, 'free');
  }
  await p.waitForTimeout(3400); if (pics) await shot(p, `${id}-${n++}recall`);
  const before = await p.evaluate(() => JSON.stringify(window.__game.memory.save.memories.rewards));
  await until(p, () => window.__game.memory.dialogue.view.waiting); if (pics) await shot(p, `${id}-${n++}recall-line`);
  await talkTo(p, null); await p.waitForTimeout(1200); if (pics) await shot(p, `${id}-${n++}weave`); // the threads begin before the last lines
  await talkTo(p, 'card'); if (pics) { await p.waitForTimeout(700); await shot(p, `${id}-${n++}card-a`); }
  await until(p, () => window.__game.memory.t > 2.2); if (pics) await shot(p, `${id}-${n++}card`);
  const after = await p.evaluate(() => { const s = window.__game.memory.save; return { r: s.memories.rewards, melee: s.weapons.melee ?? s.weapons, charge: s.abilities.chargedSword }; });
  say(after.r.includes(id) && !before.includes(id), `${id}: the ability is given with the card`, JSON.stringify(after));
  await tap(p, 'z'); await until(p, () => window.__game.memory.phase === 'free');
  if (pics) await shot(p, `${id}-${n++}after`);
  await p.waitForTimeout(1800);
  await goTo(p, await p.evaluate(() => window.__game.memory.place.spots.find((s) => s.back).x)); await p.waitForTimeout(200); if (pics) await shot(p, `${id}-${n++}back`);
  await tap(p, 'z'); await p.waitForTimeout(200); if (pics) await shot(p, `${id}-${n++}ask`);
  await tap(p, 'z');
  if (pics) { await p.waitForTimeout(250); await shot(p, `${id}-${n++}leave`); }
}

async function select(p, picks, pics) {
  await until(p, () => window.__game.mode === 'memories' && window.__game.memories.time > 1.2);
  if (pics) await shot(p, 'select-1');
  let at = await p.evaluate(() => window.__game.memories.cursor);
  const go = async (i) => { while (at < i) { await tap(p, 'ArrowRight'); at++; } while (at > i) { await tap(p, 'ArrowLeft'); at--; } };
  const m = () => p.evaluate(() => { const q = window.__game.memories; return { chosen: q.chosen, ask: q.ask, why: q.refused?.why, go: q.crossing !== null }; });
  await tap(p, 'ArrowDown'); await tap(p, 'z'); say((await m()).why === 'notYet', 'nothing chosen: refused'); if (pics) await shot(p, 'select-2refused'); await tap(p, 'ArrowUp');
  const ids = ['shooting_range', 'breakwater', 'mountain_observatory'];
  for (const i of picks) { await go(i); await tap(p, 'z'); say((await m()).chosen === ids[i], `only ${ids[i]} is chosen`); if (pics) await shot(p, `select-3${ids[i]}`); }
  await tap(p, 'ArrowDown'); if (pics) await shot(p, 'select-4button');
  await tap(p, 'z'); say((await m()).ask === 0, 'the question'); if (pics) { await p.waitForTimeout(250); await shot(p, 'select-5ask'); }
  await tap(p, 'ArrowDown'); await tap(p, 'z'); say((await m()).ask === null && !(await m()).go, 'thinks again: still open');
  await tap(p, 'z'); await tap(p, 'z'); say((await m()).go, 'goes'); await p.waitForTimeout(350); if (pics) await shot(p, 'select-6thread');
}

if (what.includes('select')) {
  const p = await open('?stage=memories'); await select(p, [1, 2], true); await until(p, () => window.__game.memory?.id === 'mountain_observatory'); say(true, 'there'); await p.close();
  const q = await open('?stage=memories&rest=2'); await until(q, () => window.__game.mode === 'memories' && window.__game.memories.time > 1.2); await shot(q, 'select-7second');
  await tap(q, 'ArrowLeft'); await tap(q, 'z'); say(await q.evaluate(() => window.__game.memories.refused?.why === 'done' && window.__game.memories.chosen === null), 'a visited place is refused'); await shot(q, 'select-8done'); await q.close();
}
await Promise.all(what.filter((w) => w.includes('_') || w === 'breakwater').map(async (id) => { const p = await open(`?stage=memories&place=${id}`); await visit(p, id, true); await p.close(); }));
if (what.includes('flow')) { // the menu's own section saves: the rest begins at the hideout, one place, back to the hideout for good; then the second one
  const p = await open('');
  await p.waitForFunction(() => window.__game?.mode === 'menu'); await p.waitForTimeout(600);
  const item = async (label) => { for (let i = 0; i < 60; i++) { const s = await p.evaluate(() => { const g = window.__game; return g.menuItems[g.menuIndex].label; }); if (s.includes(label)) { await tap(p, 'z'); return; } await tap(p, 'ArrowDown'); } throw new Error(label); };
  await item('구간'); await item('휴식 기간');
  await until(p, () => window.__game.mode === 'play' && window.__game.base?.dialogue.view.waiting); await shot(p, 'flow-1rest');
  for (let i = 0; i < 60 && await p.evaluate(() => window.__game.mode === 'play'); i++) { if (await p.evaluate(() => window.__game.base?.dialogue.view.waiting)) await tap(p, 'z'); await p.waitForTimeout(150); }
  await until(p, () => window.__game.mode === 'memories' && window.__game.memories.time > 1.2);
  await tap(p, 'Escape'); // back to the hideout, and in again by the door
  await until(p, () => window.__game.mode === 'play' && window.__game.base?.phase === 'free'); await shot(p, 'flow-2base');
  const door = await p.evaluate(() => window.__game.world.stage.width);
  await p.keyboard.down('ArrowRight'); await until(p, () => window.__game.base.spot?.id === 'exit'); await p.keyboard.up('ArrowRight'); await p.waitForTimeout(150); await shot(p, 'flow-3door'); void door;
  await tap(p, 'z');
  await select(p, [2, 0], false);
  await until(p, () => window.__game.memory?.id === 'shooting_range' && window.__game.memory.phase === 'free');
  await p.reload(); await p.waitForFunction(() => window.__game?.mode === 'menu'); await p.waitForTimeout(600); await shot(p, 'flow-4menu'); // left in the middle of the visit
  await item('이어'); await visit(p, 'shooting_range', false);
  await until(p, () => window.__game.mode === 'play' && window.__game.base?.phase === 'talk');
  for (let i = 0; i < 60 && await p.evaluate(() => window.__game.base.phase !== 'free'); i++) { if (await p.evaluate(() => window.__game.base.dialogue.view.waiting)) await tap(p, 'z'); await p.waitForTimeout(150); }
  await shot(p, 'flow-5back');
  const saved = () => p.evaluate(() => { const d = JSON.parse(localStorage.getItem('wft.save.v2')); return { m: d.memories, w: d.weapons, c: d.abilities.chargedSword, rest: d.resting }; });
  const s = await saved();
  say(s.m.state === 'done' && s.m.consumed && s.m.returned && s.m.rewards.join() === 'shooting_range' && !s.c && !s.rest && JSON.stringify(s.w).includes('gun') && !JSON.stringify(s.w).includes('spear'), 'saved: rest over after one place, only the thread gun is hers', JSON.stringify(s));
  await p.reload(); await p.waitForFunction(() => window.__game?.mode === 'menu'); await p.waitForTimeout(600); await item('이어');
  await until(p, () => window.__game.mode === 'play' && window.__game.base?.phase === 'free'); await p.waitForTimeout(1200);
  say(await p.evaluate(() => window.__game.mode === 'play') && (await saved()).m.opened === 1, 'loaded again: the second one does not open by itself');
  await p.close();
  const q = await open(''); await q.waitForFunction(() => window.__game?.mode === 'menu'); await q.waitForTimeout(600);
  const item2 = async (label) => { for (let i = 0; i < 60; i++) { const s = await q.evaluate(() => { const g = window.__game; return g.menuItems[g.menuIndex].label; }); if (s.includes(label)) { await tap(q, 'z'); return; } await tap(q, 'ArrowDown'); } throw new Error(label); };
  await item2('구간'); await item2('두 번째 자유행동');
  await until(q, () => window.__game.mode === 'play' && window.__game.base?.phase === 'free');
  await q.keyboard.down('ArrowRight'); await until(q, () => window.__game.base.spot?.id === 'exit'); await q.keyboard.up('ArrowRight'); await q.waitForTimeout(150); await tap(q, 'z');
  await select(q, [1], false); await until(q, () => window.__game.memory?.id === 'breakwater'); say(true, 'the second period leads to one of the places left'); await q.close();
}
if (what.includes('fight')) { // the new weapons on real enemies, real keys; then the hideout's WEAPONS page
  const p = await open('');
  await p.waitForFunction(() => window.__game?.mode === 'menu'); await p.waitForTimeout(600);
  const item = async (label) => { for (let i = 0; i < 80; i++) { const s = await p.evaluate(() => { const g = window.__game; return g.menuItems[g.menuIndex].label; }); if (s.includes(label)) { await tap(p, 'z'); return; } await tap(p, 'ArrowDown'); } throw new Error(label); };
  await item('구간'); await item('획득 무기');
  await until(p, () => window.__game.stage02?.phase === 'play'); await p.waitForTimeout(400);
  await p.evaluate(() => { const w = window.__game.world; window.__hits = []; w.flags.god = true; const h = w.combatSys.hitEnemy.bind(w.combatSys); w.combatSys.hitEnemy = (e, ...a) => { const hp = e.hp, r = h(e, ...a); if (e.hp < hp) window.__hits.push([w.combat.weapon, hp - e.hp]); return r; }; });
  /** Walks until an enemy stands `near`..`far` px ahead at her height. */
  const close = async (far) => { await p.keyboard.down('ArrowRight'); await until(p, (far) => { const w = window.__game.world, q = w.player; return w.enemies.some((e) => e.hp > 0 && e.box.x - q.cx > 0 && e.box.x - q.cx < far && Math.abs(e.box.y + e.box.h - q.box.y - q.box.h) < 30); }, far); await p.keyboard.up('ArrowRight'); };
  await close(300); await tap(p, 's'); await tap(p, 'x'); await shot(p, 'fight-1gun'); await p.waitForTimeout(700);
  await tap(p, 'a'); await close(120); await p.keyboard.press('x', { delay: 40 }); await p.waitForTimeout(60); await shot(p, 'fight-2spear'); await p.waitForTimeout(700);
  await close(200); await p.keyboard.down('x'); await p.waitForTimeout(1300); await p.keyboard.up('x'); await p.waitForTimeout(140); await shot(p, 'fight-3charge'); await p.waitForTimeout(500);
  const hits = await p.evaluate(() => window.__hits);
  say(hits.some(([w, d]) => w === 'gun' && d === 10) && hits.some(([w]) => w === 'spear'), 'the thread gun does 10, the spear hits, in STAGE 02', JSON.stringify(hits));
  await p.close();
}
await browser.close();
console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
