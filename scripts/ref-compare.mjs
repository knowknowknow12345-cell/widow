// Reference vs. rendered pose, side by side: node scripts/ref-compare.mjs [out.png] [idPrefix,...] [scale]
// Uses assets/characters/protagonist/source/motion_refs/refs.json (pose id -> crop + clip + time).
// Each cell: the reference crop (scaled to the character's height) | the rig at that clip time
// (AnimationController preview, secondary physics settled with the clip's motion).
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [outPath = 'screenshots/ref-compare.png', filter = '', scaleArg = '2'] = process.argv.slice(2);
const refs = JSON.parse(readFileSync('assets/characters/protagonist/source/motion_refs/refs.json', 'utf8')).poses
  .filter((p) => !filter || filter.split(',').some((f) => p.id.startsWith(f)));
const PORT = 5183;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 2000, height: 2000 } });
page.on('pageerror', (e) => console.log('ERR', e));
page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForTimeout(800);
await page.evaluate(async ({ refs, scale }) => {
  const { AnimationController } = await import('/src/animation/AnimationController.ts');
  const { CharacterRenderer } = await import('/src/rendering/CharacterRenderer.ts');
  const { CLIPS } = await import('/src/animation/Clips.ts');
  const load = (f) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = `/assets/characters/protagonist/source/motion_refs/${f}`; });
  const images = {};
  for (const r of refs) images[r.image] ??= await load(r.image);
  // motion the secondary physics should feel (hair / coat), and the move for surface IK
  const motion = (clip) => {
    if (/^dash|^dashAtk/.test(clip)) return { vx: 420 };
    if (clip === 'run') return { vx: 280 };
    if (clip === 'fall' || clip === 'ceilingDrop') return { vy: 420, grounded: false };
    if (clip === 'jump' || clip === 'jumpStart') return { vy: -420, grounded: false };
    if (clip.startsWith('wall') && clip !== 'wallKick') return { move: clip === 'wallCling' ? 'wallCling' : 'wallClimb', vy: clip === 'wallClimbDown' ? 60 : clip === 'wallClimbUp' ? -60 : 0, grounded: false };
    if (clip.startsWith('ceiling') && clip !== 'ceilingDrop') return { move: clip === 'ceilingMove' ? 'ceilingMove' : 'ceilingCling', vx: clip === 'ceilingMove' ? 100 : 0, grounded: false };
    if (clip === 'wire' || clip === 'wireUp') return { vx: 500, grounded: false };
    if (clip === 'wallKick') return { vx: -300, vy: -300, grounded: false };
    return {};
  };
  const cols = 4, cw = 260, ch = 140;
  const out = document.createElement('canvas');
  out.width = cols * cw * scale; out.height = Math.ceil(refs.length / cols) * ch * scale;
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#2a2040'; g.fillRect(0, 0, out.width, out.height);
  refs.forEach((r, i) => {
    const a = new AnimationController();
    const m = motion(r.clip);
    a.preview.clip = r.clip; a.preview.time = r.t; a.preview.playing = false; a.preview.flip = !!r.flip;
    const fx = 500, fy = 500;
    const base = { move: m.move ?? 'idle', facing: 1, feetX: fx, feetY: fy, vx: m.vx ?? 0, vy: m.vy ?? 0, runSpeed: 280, landFrames: 0, crouching: false,
      moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0, threadSocket: 'handR', grounded: m.grounded ?? true, anchor: null, upper: null };
    let px = fx, py = fy;
    for (let k = 0; k < 30; k++) { px += (m.vx ?? 0) / 60; py += (m.vy ?? 0) / 60 * 0; a.update(1 / 60, { ...base, feetX: px }); }
    const rr = new CharacterRenderer();
    rr.paint(a, px, py, a.facing);
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
    g.save(); g.scale(scale, scale);
    // reference crop scaled to ~ the drawn character height (the refs show the figure ~ box height)
    const [bx, by, bw, bh] = r.box;
    const k = Math.min(118 / bh, 125 / bw);
    if (r.flip) { g.save(); g.translate(x + 4 + bw * k, y + 4); g.scale(-1, 1); g.drawImage(images[r.image], bx, by, bw, bh, 0, 0, bw * k, bh * k); g.restore(); }
    else g.drawImage(images[r.image], bx, by, bw, bh, x + 4, y + 4, bw * k, bh * k);
    g.drawImage(rr.canvas, x + 190 - CharacterRenderer.OX, y + ch - 14 - CharacterRenderer.OY);
    g.fillStyle = '#556'; g.fillRect(x + 130, y + ch - 14, 125, 1); g.fillRect(x + cw - 1, y, 1, ch);
    g.restore();
    g.fillStyle = '#ffe'; g.font = `${6 * scale}px monospace`;
    g.fillText(`${r.id} ${r.clip}@${r.t}`, x * scale + 4, (y + ch) * scale - 4);
    void CLIPS;
  });
  out.style.cssText = 'position:fixed;left:0;top:0;z-index:99;image-rendering:pixelated';
  out.id = 'sheet';
  document.body.appendChild(out);
}, { refs, scale: Number(scaleArg) });
await page.locator('#sheet').screenshot({ path: outPath });
await browser.close();
process.exit(0);
