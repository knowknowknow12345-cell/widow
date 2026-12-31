// (LOOK=past: Widow of the past)
// Zoomed pose sheet for chosen clips / moments: node scripts/pose-sheet.mjs <spec.json> <out.png> [scale]
// spec: [[label, AnimInput overrides, upperClip|null, upperT, frames, startupT?], ...]
// Each cell runs the real AnimationController (+ secondary physics) for `frames` ticks, then paints.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const [specPath, outPath = 'screenshots/pose-sheet.png', scaleArg = '3'] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const PORT = 5181;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1800, height: 1400 } });
page.on('pageerror', (e) => console.log('ERR', e));
await page.goto(`http://127.0.0.1:${PORT}/?stage=test${process.env.LOOK === 'past' ? '&look=past' : ''}`);
await page.waitForTimeout(800);
await page.evaluate(async ({ spec, scale }) => {
  const { AnimationController } = await import('/src/animation/AnimationController.ts');
  const { CharacterRenderer } = await import('/src/rendering/CharacterRenderer.ts');
  const cols = Math.min(6, spec.length), cw = 150, ch = 150;
  const out = document.createElement('canvas');
  out.width = cols * cw * scale; out.height = Math.ceil(spec.length / cols) * ch * scale;
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#2a2040'; g.fillRect(0, 0, out.width, out.height);
  spec.forEach(([label, o, upper, ut, frames, startupT], i) => {
    const a = new AnimationController(); a.setLook(new URLSearchParams(location.search).get('look') ?? 'present');
    const fx = 500, fy = 500;
    const anchor = o.anchorDx !== undefined ? { x: fx + o.anchorDx, y: fy + o.anchorDy } : null;
    const base = { move: 'idle', facing: 1, feetX: fx, feetY: fy, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false,
      moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0, threadSocket: 'handR', grounded: true };
    const n = frames ?? 12;
    for (let k = 0; k < n; k++) {
      const s = { ...base, ...o, feetX: fx + (o.vx ?? 0) * k / 60, anchor, upper: upper ? { clip: upper, t: ut ?? 0.45, startupT } : null };
      a.update(1 / 60, s);
    }
    const r = new CharacterRenderer();
    const feetX = fx + (o.vx ?? 0) * (n - 1) / 60;
    r.paint(a, feetX, fy, a.facing);
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
    g.save(); g.scale(scale, scale);
    g.drawImage(r.canvas, x + cw / 2 - CharacterRenderer.OX, y + ch - 20 - CharacterRenderer.OY);
    g.fillStyle = '#556'; g.fillRect(x, y + ch - 20, cw, 1);
    g.restore();
    g.fillStyle = '#fff'; g.font = `${10 * scale / 2 + 4}px monospace`;
    g.fillText(label, x * scale + 4, (y + ch) * scale - 6);
  });
  out.style.cssText = 'position:fixed;left:0;top:0;z-index:99;image-rendering:pixelated';
  out.id = 'sheet';
  document.body.appendChild(out);
}, { spec, scale: Number(scaleArg) });
await page.locator('#sheet').screenshot({ path: outPath });
await browser.close();
process.exit(0);
