// Widow's standing illustration in real Chromium (dist build): the nine expressions in the dialogue, the customize
// screen, other screen sizes, and pixel checks on the game's own renderer.
//   npm run build && node scripts/widow-standing-shots.mjs [outDir] [scale]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4818, OUT = process.argv[2] || 'screenshots/widow-standing', DPR = Number(process.argv[3] || 1);
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const browser = await chromium.launch();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
const errors = [];
async function open(query, w = 1920, h = 1080, dpr = DPR) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(`http://127.0.0.1:${PORT}/?${query}`);
  await p.waitForFunction(() => window.__game?.loop.running);
  await p.locator('canvas').first().focus();
  return p;
}
const TALK = 'stage=raid4&from=lab&talk=widow';
const waiting = (p) => p.waitForFunction(() => window.__game.raid?.dialogue.view.waiting, null, { timeout: 20000 });
const shot = (p, name) => p.locator('#stage-wrap').screenshot({ path: `${OUT}/${name}.png` });

async function lines() {
  const p = await open(TALK);
  const seen = [];
  for (let i = 0; i < 13; i++) {
    await waiting(p);
    await sleep(250);
    const s = await p.evaluate(() => { const s = window.__game.renderer.storyR.portrait.standing; return `${s.shownEra}_${s.shown}`; });
    seen.push(s);
    await shot(p, `${String(i).padStart(2, '0')}_${s}`);
    await p.keyboard.press('Enter');
    await sleep(80);
  }
  check(seen.join() === ['present_neutral', 'present_irritated', 'present_rage', 'past_gentle', 'past_surprised', 'past_playful', 'past_confident', 'past_laughing', 'past_pout', 'present_neutral', 'past_gentle', 'default_neutral', 'present_neutral'].join(), 'thirteen lines: nine faces, unknown ids -> neutral / gentle, another speaker and back');
  await sleep(900);
  check(await p.evaluate(() => window.__game.renderer.storyR.portrait.drawn === '' && !window.__game.raid.dialogue.running), 'the dialogue ends and the illustration is gone');
}

async function pixels() {
  const p = await open(TALK);
  await waiting(p);
  const r = await p.evaluate(async () => {
    const st = window.__game.renderer.storyR.portrait.standing;
    // the character's config as the game holds it, taken from a real draw
    const cfg = await new Promise((res) => { const d = st.draw; st.draw = function (...a) { st.draw = d; res(a[1]); return d.apply(this, a); }; });
    const S = new st.constructor(), cv = document.createElement('canvas');
    cv.width = 1920; cv.height = 1080;
    const g = cv.getContext('2d', { willReadFrequently: true });
    const at = (era, e, t = 0) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1920, 1080); S.draw(g, cfg, e, t, 1, { era }); return g.getImageData(0, 0, 1920, 1080).data; };
    const box = (a, b) => { let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) { n++; const x = (i / 4) % 1920, y = Math.floor(i / 7680); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { n, x0, y0, x1, y1 }; };
    const out = { change: {}, stale: 0, same: 0, neck: 0, soles: 0 };
    const all = Object.entries(cfg.eras).flatMap(([era, e]) => Object.keys(e.expressions).map((x) => [era, x]));
    const ref = Object.fromEntries(all.map(([era, x]) => [era + x, at(era, x)]));
    for (const [era, x] of all) {
      const d = cfg.eras[era].defaultExpression;
      if (x !== d) out.change[`${era}/${x}`] = box(ref[era + x], ref[era + d]);
    }
    // every order of two expressions: the second looks as if the first had never been there
    for (const a of all) for (const b of all) { at(...a); if (box(at(...b), ref[b.join('')]).n) out.stale++; }
    // through a breath: no hole opens at the neck, the picture under the belt stays put
    const u = cfg.screen.scale, nx = cfg.screen.x + cfg.body.neck[0] * u, ny = cfg.screen.hairTop + cfg.head.neck[1] * cfg.head.scale * u;
    for (const era of Object.keys(cfg.eras)) for (let t = 0; t <= 4; t += 0.2) {
      const a = at(era, '', t);
      for (let y = Math.round(ny - 20); y < ny + 24; y++) for (let x = Math.round(nx + 12); x < nx + 70; x++) if (a[(y * 1920 + x) * 4 + 3] < 255) out.neck++;
    }
    // one frame in, one frame out: no frame of the running game is without a face while expressions change every frame
    const v = window.__game.raid.dialogue.view;
    let frames = 0, wrong = 0, blank = 0;
    const real = st.draw;
    const ui = window.__game.screen.ui;
    let clocks = [];
    st.draw = function (h, c, e, t, al, o) {
      real.call(st, h, c, e, t, al, o);
      frames++; clocks.push(t);
      if (st.shown !== e || st.shownEra !== o.era || al !== 1) wrong++;
      const k = ui.width / 1920, px = h.getImageData(Math.round((nx + 40) * k), Math.round((ny - 60) * k), 1, 1).data;
      if (px[3] < 255) blank++;
    };
    await new Promise((res) => { let i = 0; const f = () => { const [era, x] = all[i % all.length]; v.era = era; v.expressionId = x; if (++i > 120) res(); else requestAnimationFrame(f); }; f(); });
    st.draw = real;
    const steps = clocks.slice(1).map((c, i) => c - clocks[i]);
    return { ...out, frames, wrong, blank, clockBack: steps.filter((s) => s < 0).length, clockMax: Math.max(...steps) };
  });
  for (const [k, b] of Object.entries(r.change)) check(b.n > 200 && b.x0 > 380 && b.x1 < 610 && b.y0 > 90 && b.y1 < 360, `${k}: only the face changes on the screen (${b.n} px in ${b.x0},${b.y0}..${b.x1},${b.y1})`);
  check(r.stale === 0, 'all 81 changes: nothing of the last expression is left (0 px)');
  check(r.neck === 0, 'no hole at the neck through a breath, both hair styles');
  check(r.frames > 100 && r.wrong === 0 && r.blank === 0, `an expression per frame: ${r.frames} frames, ${r.wrong} wrong, ${r.blank} without a face`);
  check(r.clockBack === 0 && r.clockMax < 0.3, `the breathing clock runs on while expressions change (largest step ${r.clockMax.toFixed(3)} s)`);
}

const size = async (w, h) => { const q = await open(TALK, w, h, 1); await waiting(q); await sleep(300); await shot(q, `res-${w}x${h}`); check(await q.evaluate(() => window.__game.renderer.storyR.portrait.drawn === 'widow'), `${w}x${h}`); await q.close(); };
async function resize() {
  const q = await open(TALK, 1280, 720, 1);
  await waiting(q);
  await q.setViewportSize({ width: 1920, height: 1080 });
  await sleep(400);
  await shot(q, 'resized');
  const s = await q.evaluate(() => { const g = window.__game; return [g.renderer.storyR.portrait.drawn, g.screen.ui.width]; });
  check(s[0] === 'widow' && s[1] > 1280, `the window grows during a line (${s[1]} px wide)`);
}
await Promise.all([lines(), pixels()]);
await Promise.all([size(1280, 720), size(1366, 768), size(1000, 900), resize()]);
await size(2560, 1440);
check(errors.length === 0, `page errors ${errors.length} ${errors.slice(0, 3).join(' | ')}`);
console.log(`${failed} failed`);
await browser.close();
process.exit(failed ? 1 : 0);
