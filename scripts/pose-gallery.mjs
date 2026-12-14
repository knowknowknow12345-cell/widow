// Renders every animation clip of the rig into one image (screenshots/pose-gallery.png).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 5179;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.on('pageerror', (e) => console.log('ERR', e));
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForTimeout(800);
await page.evaluate(async () => {
  const { AnimationController } = await import('/src/animation/AnimationController.ts');
  const { CharacterRenderer } = await import('/src/rendering/CharacterRenderer.ts');
  const moves = [
    ['idle', null], ['run', null], ['jump', null], ['fall', null], ['dash', null], ['airDash', null],
    ['wallSlide', null], ['wallCling', null], ['wallClimb', null], ['ceilingHang', null], ['crouch', null], ['sneak', null],
    ['swing', null], ['wireDash', null], ['threadJump', null], ['hurt', null], ['dead', null], ['locked', null],
    ['idle', 'slash1'], ['idle', 'slash2'], ['idle', 'slash3'], ['jump', 'airSlash'], ['dash', 'dashSlash'], ['idle', 'charge'],
    ['idle', 'chargeSlash'], ['idle', 'whip'], ['idle', 'spear'], ['idle', 'needle'], ['idle', 'guard'], ['idle', 'parry'],
  ];
  const out = document.createElement('canvas');
  const cols = 10, cw = 112, ch = 120;
  out.width = cols * cw; out.height = Math.ceil(moves.length / cols) * ch;
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#2a2040'; g.fillRect(0, 0, out.width, out.height);
  moves.forEach(([move, upper], i) => {
    const a = new AnimationController();
    const fx = 500, fy = 500;
    const anchor = move === 'swing' ? { x: fx + 40, y: fy - 140 } : move === 'wireDash' ? { x: fx + 200, y: fy - 80 } : null;
    for (let k = 0; k < 20; k++) a.update(1 / 60, { move, facing: 1, feetX: fx, feetY: fy, vx: move === 'run' || move === 'sneak' ? 150 : 0, vy: 0, runSpeed: 150, landFrames: 0, crouching: false, anchor, threadSocket: 'handL', upper: upper ? { clip: upper, t: 0.45 } : null });
    const r = new CharacterRenderer();
    r.paint(a, fx, fy, 1);
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
    g.drawImage(r.canvas, x - 10, y - 10);
    g.fillStyle = '#fff'; g.font = '9px monospace';
    g.fillText(upper ? `${move}+${upper}` : move, x + 4, y + ch - 6);
  });
  out.style.cssText = 'position:fixed;left:0;top:0;z-index:99;image-rendering:pixelated;width:' + out.width * 1.25 + 'px';
  out.id = 'gallery';
  document.body.appendChild(out);
});
await page.locator('#gallery').screenshot({ path: 'screenshots/pose-gallery.png' });
await browser.close();
process.exit(0);
