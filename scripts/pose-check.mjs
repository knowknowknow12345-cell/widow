// (LOOK=past: Widow of the past)
// Joint-gap check over every clip: renders each pose (outline off) and counts the opaque pixels that are
// not connected to the main figure (minus loose strands that are separate inside their own part image).
// A crack between joint parts shows up as a separate island.
// node scripts/pose-check.mjs [maxIslandPx=0]  -> prints the worst poses, exit 1 if any pose is over the limit.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const limit = Number(process.argv[2] ?? 0);
const PORT = 5183;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e));
await page.goto(`http://127.0.0.1:${PORT}/?stage=test${process.env.LOOK === 'past' ? '&look=past' : ''}`);
await page.waitForTimeout(800);
const res = await page.evaluate(async () => {
  const { AnimationController } = await import('/src/animation/AnimationController.ts');
  const { CLIPS } = await import('/src/animation/Clips.ts');
  const { CharacterRenderer } = await import('/src/rendering/CharacterRenderer.ts');
  const r = new CharacterRenderer();
  r.outline = false;
  const base = { move: 'idle', facing: 1, feetX: 0, feetY: 0, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false,
    moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0, threadSocket: 'handR', anchor: null, upper: null, grounded: true };
  /** 8-connected components of the opaque pixels: labels + the label of the largest one. */
  const components = (d, W, H) => {
    const lab = new Int32Array(W * H).fill(-1);
    const sizes = [];
    for (let i = 0; i < W * H; i++) {
      if (d[i * 4 + 3] < 128 || lab[i] >= 0) continue;
      const id = sizes.length; let n = 0; const st = [i]; lab[i] = id;
      while (st.length) {
        const j = st.pop(); n++;
        const x = j % W, y = (j - x) / W;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const k = yy * W + xx;
          if (lab[k] < 0 && d[k * 4 + 3] >= 128) { lab[k] = id; st.push(k); }
        }
      }
      sizes.push(n);
    }
    return { lab, main: sizes.indexOf(Math.max(...sizes)) };
  };
  const pixels = (a) => {
    r.paint(a, 0, 0, a.facing);
    return r.canvas.getContext('2d').getImageData(0, 0, r.canvas.width, r.canvas.height).data;
  };
  /**
   * Opaque pixels not connected to the main figure, minus the ones that are already a separate
   * piece inside their own part image (loose hair strands of the original art: at rest they touch
   * other parts, in motion they float). What remains is a crack between joint parts.
   */
  const islands = (a) => {
    const W = r.canvas.width, H = r.canvas.height;
    const { lab, main } = components(pixels(a), W, H);
    const loose = [];
    for (let i = 0; i < W * H; i++) if (lab[i] >= 0 && lab[i] !== main) loose.push(i);
    if (!loose.length) return 0;
    const vis = a.rig.parts.filter((p) => p.visible && !p.clipHidden);
    const intrinsic = new Set();
    for (const p of vis) {
      for (const q of vis) q.visible = q === p;
      const d = pixels(a);
      const own = components(d, W, H);
      for (const i of loose) if (own.lab[i] >= 0 && own.lab[i] !== own.main) intrinsic.add(i);
    }
    for (const q of vis) q.visible = true;
    return loose.filter((i) => !intrinsic.has(i)).length;
  };
  const out = [];
  // every clip on the whole body (debug preview path), physics off so only the joints are judged
  for (const name of Object.keys(CLIPS)) {
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const a = new AnimationController(); a.setLook(new URLSearchParams(location.search).get('look') ?? 'present');
      a.display.secondaryPhysics = false;
      a.preview.clip = name; a.preview.playing = false; a.preview.time = t;
      a.update(1 / 60, base);
      out.push([`${name}@${t}`, islands(a)]);
    }
  }
  // attack overlays through the real combat path (whole-body clips on the ground and in the air)
  for (const name of Object.keys(CLIPS).filter((n) => CLIPS[n].impact !== undefined)) {
    for (const air of [false, true]) for (const t of [0, 0.2, 0.5, 1]) {
      const a = new AnimationController(); a.setLook(new URLSearchParams(location.search).get('look') ?? 'present');
      a.display.secondaryPhysics = false;
      for (let i = 0; i < 4; i++) a.update(1 / 60, { ...base, move: air ? 'jump' : 'idle', vy: air ? -100 : 0, grounded: !air, upper: { clip: name, t, startupT: 0.15 } });
      out.push([`${name}${air ? '(air)' : ''}@${t}`, islands(a)]);
    }
  }
  return out;
});
await browser.close();
res.sort((a, b) => b[1] - a[1]);
const bad = res.filter(([, n]) => n > limit);
console.log(`poses checked: ${res.length}, over ${limit} px: ${bad.length}`);
if (process.env.SHOW) for (const [k, n] of res.filter(([k]) => new RegExp(process.env.SHOW).test(k))) console.log(`${String(n).padStart(4)}  ${k}`);
for (const [k, n] of res.slice(0, 15)) console.log(`${String(n).padStart(4)}  ${k}`);
process.exit(bad.length ? 1 : 0);
