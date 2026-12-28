// STAGE 02 (천항그룹 : 밤의 항구) in real Chromium (dist build), real key events, fixed ticks:
//   npm run build && node scripts/stage02-shots.mjs [outDir] [group,...] [scale]
// Groups: event (wire event, card, lessons), ui (mission, papers, AIR, end notice, section list), areas (one
// picture per place of AREA 01–10), or the ids of places in `PLACES`. Nothing is saved (`?stage=stage02`).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = Number(process.env.PORT || 4821), OUT = process.argv[2] || 'screenshots/stage02', groups = (process.argv[3] || 'event,ui,areas').split(','), SCALE = Number(process.argv[4] || 1);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const errors = [];

/** Checkpoint to start from, tile x, floor row, ticks to let the place come alive. */
const PLACES = {
  '01-gate': ['', 20, 96], '01-road': ['', 62, 96], '01-shed': ['', 104, 96],
  '02-yard': ['gate', 150, 96], '02-stacks': ['gate', 188, 96], '02-drop': ['gate', 240, 96],
  '03-unload': ['yard', 298, 96], '03-lever': ['yard', 334, 96], '03-crane': ['yard', 356, 82],
  '04-passage': ['unload', 418, 82], '04-pocket': ['wire', 423.4, 94], '04-up': ['crane', 456, 80], '04-zigzag': ['crane', 476, 68], '04-rifle': ['crane', 492, 37],
  '05-first': ['crane', 534, 37], '05-second': ['crane', 604, 37], '05-tower': ['craneMid', 672, 40], '05-shaft': ['craneMid', 760, 44], '05-lift': ['craneLate', 900, 44], '05-field': ['craneEnd', 1000, 44],
  '06-in': ['waterIn', 1032, 98], '06-hall': ['waterIn', 1060, 122], '06-wreck': ['waterMid', 1210, 120.5], '06-drain': ['waterMid', 1290, 110],
  '07-quay': ['waterEnd', 1330, 96], '07-deck': ['deck', 1366, 88], '08-hold': ['deck', 1400, 113], '08-engine': ['hold', 1424, 113],
  // hidden places and the shut upper edge (AT 파츠)
  'at-armoury': ['yard', 290, 112], 'at-reverse': ['crane', 494, 37], 'at-reverse2': ['crane', 508, 30], 'at-refresh1': ['craneLate', 888.4, 78], 'at-refresh2': ['craneLate', 916, 69], 'at-refresh3': ['craneLate', 926.5, 56], 'at-refresh4': ['craneLate', 932, 69],
  'at-release': ['craneEnd', 998, 24], 'at-gill': ['waterMid', 1186, 152], 'at-gill2': ['waterMid', 1130, 149], 'at-ricochet': ['deck', 1366, 142], 'at-pipes': ['deck', 1396, 133], 'at-guard': ['deck', 1495, 70], 'at-store': ['deck', 1546, 70], 'at-core': ['hold', 1518, 138], 'at-core2': ['hold', 1476, 164], 'at-core3': ['hold', 1503, 160],
  'top-road': ['', 116, 88], 'top-yard': ['gate', 212, 56], 'top-drop': ['yard', 289, 88], 'top-dock': ['unload', 352, 82], 'top-deck': ['deck', 1398, 72], 'top-crane': ['crane', 490, 37],
  '09-cells': ['hold', 1500, 124], '09-cells2': ['hold', 1532, 124], '10-control': ['control', 1586, 100], '10-end': ['control', 1614, 100],
};

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SCALE });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/${query}`);
  await page.waitForFunction(() => window.__game?.loop.running);
  await page.waitForTimeout(350); // fonts and sheets
  await page.evaluate(() => { const g = window.__game; g.loop.stop(); });
  await page.locator('canvas').first().focus();
  const held = new Set();
  const h = {
    page,
    /** `n` ticks with these keys held (real key events). */
    async keys(list, n) {
      for (const k of [...held]) if (!list.includes(k)) { await page.keyboard.up(k); held.delete(k); }
      for (const k of list) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
      await page.evaluate((c) => { const g = window.__game; for (let i = 0; i < c; i++) g.tick(); g.render(1); }, n);
    },
    async tap(k, n = 2) { await h.keys([k], 1); await h.keys([], n); },
    wait: (n) => h.keys([], n),
    /** Ticks until the page expression holds. */
    async until(expr, max = 1200, keys = []) {
      await h.keys(keys, 1);
      const ok = await page.evaluate(([e, m]) => { const f = new Function('g', 'w', 'd', `return ${e}`), g = window.__game; let i = 0; for (; i < m && !f(g, g.world, g.stage02); i++) g.tick(); g.render(1); return i < m; }, [expr, max]);
      if (!ok) errors.push(`waited too long: ${expr}`);
    },
    async shot(name) { await page.evaluate(() => window.__game.render(1)); await page.locator('#stage-wrap').screenshot({ path: `${OUT}/${name}.png` }); },
    put: (x, row) => page.evaluate(([tx, r]) => { const w = window.__game.world; w.player.reset(tx * 16, r * 16, w.tuning); w.camera.snapTo?.(w.player.cx, w.player.cy); }, [x, row]),
    state: () => page.evaluate(() => { const g = window.__game, w = g.world, p = w?.player, d = g.stage02; return { mode: g.mode, phase: d?.phase, zone: w?.zone.id, x: p && +(p.cx / 16).toFixed(2), row: p && +(p.feetY / 16).toFixed(2), hp: p?.hp, air: p && Math.round(p.air), lesson: d?.lesson?.id ?? null, enemies: w?.enemies.length }; }),
  };
  return h;
}
const say = async (n, h) => console.log(n, JSON.stringify(await h.state()));

/** Through the scene at the gate, Z on every line. */
const opened = async (h, to) => { for (let i = 0; i < 400 && !(await h.page.evaluate((x) => window.__game.stage02.phase === x, to)); i++) { await h.keys([], 14); await h.tap('KeyZ', 1); } };

if (groups.includes('opening')) { // the scene at the gate, one picture per beat
  const h = await open('?stage=stage02');
  await say('start', h);
  let n = 0;
  const snap = async (id) => { await say(id, h); await h.shot(`opening-${String(n++).padStart(2, '0')}-${id}`); };
  await h.wait(150); await snap('call');
  const lines = async (k) => { for (let i = 0; i < k; i++) { await h.until('d.dialogue.view.waiting'); await snap('line'); await h.tap('KeyZ'); } };
  await lines(6);
  await h.until("d.opening.thud !== null"); await h.wait(8); await snap('bang'); await h.wait(70); await snap('quiet');
  await h.until("d.opening.box === 'cut'"); await h.wait(9); await snap('cut');
  await h.until("d.opening.box === 'broken'"); for (const k of [4, 8, 14, 30]) { await h.wait(k); await snap('burst'); }
  await h.until("d.dialogue.view.speakerName === '전투원'"); await h.wait(12); await snap('intruder');
  await h.until("d.opening.guards.every((e) => !e.down) && d.dialogue.phase === 'exit' || d.dialogue.phase === 'until'"); for (let i = 0; i < 9; i++) { await h.wait(7); await snap('fight'); }
  await h.until("d.opening.phone"); await h.wait(20); await snap('phone'); await lines(1);
  await h.until("d.opening.clerk?.pose === 'shout'"); await h.wait(26); await snap('flight'); await h.wait(50); await snap('flight');
  await h.until('d.opening.alarmT > 0.8'); await snap('alarm'); await h.wait(70); await snap('more'); await h.wait(60); await snap('ready');
  await h.until("d.phase === 'title'"); await h.wait(100); await snap('title');
  await h.until("d.phase === 'play'"); await h.wait(5); await snap('play'); await h.wait(60); await snap('play');
  await h.page.close();
}

if (groups.includes('event')) {
  const h = await open('?stage=stage02&from=unload');
  await h.until("d.phase === 'play'"); await h.shot('event-0-before');
  await h.until("d.phase === 'event'", 600, ['ArrowRight']); await say('event starts', h); await h.shot('event-1-drop');
  await h.keys([], 110); await h.shot('event-2-spikes'); await h.keys([], 100); await h.shot('event-3-wall');
  await h.until('d.dialogue.view.waiting'); await h.shot('event-4-line1');
  await h.tap('KeyZ'); await h.keys([], 40); await h.shot('event-5-edge');
  await h.until('d.dialogue.view.waiting'); await h.shot('event-6-line2');
  await h.tap('KeyZ'); await h.until('d.threadT !== null'); await h.keys([], 12); await h.shot('event-7-thread'); await h.keys([], 22); await h.shot('event-8-thread');
  await h.until("d.phase === 'card'"); await h.keys([], 12); await h.shot('event-9-card-open'); await h.keys([], 70); await h.shot('event-10-card');
  await h.tap('KeyZ'); await say('free', h); await h.keys([], 60); await h.shot('event-11-lesson');
  await h.tap('KeyV', 14); await h.shot('event-12-wire'); await h.keys([], 20); await say('at the far wall', h); await h.shot('event-13-learned');
  await h.page.close();
}

if (groups.includes('ui')) {
  let h = await open('?stage=stage02');
  await opened(h, 'title'); await h.keys([], 90); await h.shot('ui-1-caption'); await h.until("d.phase === 'play'");
  await h.keys(['Escape'], 1); await h.keys([], 1); await h.shot('ui-2-pause'); await h.page.close();
  h = await open('?stage=stage02&from=yard');
  await h.until("d.phase === 'play'"); await h.put(188, 96); await h.until("d.phase === 'record'", 90, ['ArrowLeft']); await h.keys([], 60); await h.shot('ui-3-paper');
  await h.tap('KeyZ'); await h.put(326, 96); await h.keys([], 40); await h.shot('ui-4-lever-hint'); await h.page.close();
  h = await open('?stage=stage02&from=waterIn');
  await h.until("d.phase === 'play'"); await h.put(1045, 112); await h.keys([], 70); await h.shot('ui-5-air'); await say('swimming', h);
  await h.page.evaluate(() => { window.__game.world.player.air = 26; }); await h.keys([], 10); await h.shot('ui-6-air-low');
  await h.page.evaluate(() => { window.__game.world.player.air = 9; }); await h.keys([], 10); await h.shot('ui-7-air-critical'); await h.page.close();
  h = await open('?stage=stage02&from=control');
  await h.until("d.phase === 'play'"); await h.until("d.phase === 'end'", 900, ['ArrowRight']); await h.keys([], 40); await h.shot('ui-8-end'); await h.page.close();
  h = await open('');
  await h.page.evaluate(() => window.__game.menuChoose('sections')); await h.keys([], 5); await h.shot('ui-9-sections');
  for (let i = 0; i < 14; i++) await h.tap('ArrowDown', 1); await h.shot('ui-10-sections-down'); await h.page.close();
  h = await open('?stage=base');
  await h.page.evaluate(() => { window.__game.base.save.atParts.tutorialDone = true; }); await h.until('g.base.dialogue.view.waiting'); await h.tap('KeyZ'); await h.until("g.base.phase === 'free'"); await h.until("g.base.spot?.id === 'board'", 200, ['ArrowRight']);
  await h.tap('KeyZ'); await h.until("g.base.phase === 'missions'"); await h.keys([], 30); await h.shot('ui-11-mission');
  await h.tap('KeyZ', 8); await h.shot('ui-12-ask'); await h.tap('KeyZ'); await h.until('!!g.stage02', 400); await h.keys([], 100); await say('set out', h); await h.shot('ui-13-setting-out');
  await h.page.close();
}

const places = groups.includes('areas') ? Object.keys(PLACES) : groups.filter((g) => PLACES[g]);
await Promise.all([0, 1, 2].map(async (lane) => {
  for (const id of places.filter((_, i) => i % 3 === lane)) {
    const [from, x, row] = PLACES[id], h = await open(`?stage=stage02${from ? `&from=${from}` : ''}`);
    if (!from) await opened(h, 'play'); await h.until("d.phase === 'play' || d.phase === 'event'"); await h.put(x, row); await h.keys([], 100);
    await say(id, h); await h.shot(`area-${id}`); await h.page.close();
  }
}));

console.log('errors', errors.length, errors.slice(0, 5));
await browser.close();
process.exit(errors.length ? 1 : 0);
