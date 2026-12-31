// (LOOK=past: Widow of the past)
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
const page = await browser.newPage({ viewport: { width: 1700, height: 1300 } });
page.on('pageerror', (e) => console.log('ERR', e));
await page.goto(`http://127.0.0.1:${PORT}/?stage=test${process.env.LOOK === 'past' ? '&look=past' : ''}`);
await page.waitForTimeout(800);
await page.evaluate(async () => {
  const { AnimationController } = await import('/src/animation/AnimationController.ts');
  const { CharacterRenderer } = await import('/src/rendering/CharacterRenderer.ts');
  // [label, AnimInput overrides, upper clip]
  const moves = [
    ['idle', {}], ['run', { move: 'run', vx: 280 }], ['skid', { move: 'skid', vx: 200, skidFrames: 4 }], ['turn', { move: 'run', turnFrames: 4 }],
    ['jumpStart', { move: 'jump', vy: -800, moveFrames: 1 }], ['jump', { move: 'jump', vy: -500 }], ['apex', { move: 'jump', vy: -50 }],
    ['fall', { move: 'fall', vy: 500 }], ['dash', { move: 'dash', vx: 620 }], ['dashJump', { move: 'jump', vy: -400, dashJump: true }],
    ['airDash', { move: 'airDash' }], ['wallCling', { move: 'wallCling' }], ['wallKick', { move: 'jump', vy: -800, wallKickFrames: 2 }],
    ['wallClimbUp', { move: 'wallClimb', vy: -180 }], ['wallClimbDown', { move: 'wallClimb', vy: 220 }],
    ['ceilingCling', { move: 'ceilingCling' }], ['ceilingMove', { move: 'ceilingMove', vx: 240 }], ['ceilingDash', { move: 'ceilingDash', vx: 650 }],
    ['ceil→wall', { move: 'corner', corner: { kind: 'ceilingToWall', t: 0.5 } }], ['wall→ceil', { move: 'corner', corner: { kind: 'wallToCeiling', t: 0.5 } }],
    ['mantle', { move: 'corner', corner: { kind: 'wallToRoof', t: 0.6 } }],
    ['wallSlash', { move: 'wallCling' }, 'wallSlash'], ['ceilingSlash', { move: 'ceilingCling' }, 'ceilingSlash'],
    ['wallWire', { move: 'wireFire', wireFrom: 'wall' }], ['ceilingWire', { move: 'wireFire', wireFrom: 'ceiling' }], ['crouch', { move: 'crouch' }], ['sneak', { move: 'sneak', vx: 120 }],
    ['wireFire', { move: 'wireFire', anchorDx: 120, anchorDy: -160 }], ['wire', { move: 'wire', anchorDx: 200, anchorDy: -80 }],
    ['wireSpin', { move: 'wireSpin' }], ['wireArrive', { move: 'idle', wireArriveFrames: 6 }],
    ['hurt', { move: 'hurt' }], ['dead', { move: 'dead' }], ['locked', { move: 'locked' }],
    ['slash1', {}, 'slash1'], ['slash2', {}, 'slash2'], ['slash3', {}, 'slash3'], ['airSlash', { move: 'jump', vy: -100 }, 'airSlash'],
    ['dashSlash', { move: 'dash' }, 'dashSlash'], ['chargeSlash', {}, 'chargeSlash'],
    ['whip', {}, 'whip'], ['whip2', {}, 'whip2'], ['whipSpin', {}, 'whipSpin'], ['spear', {}, 'spear'], ['spearAir', { move: 'jump', vy: -100 }, 'spearAir'],
    ['spearCharge', {}, 'spearCharge'], ['needle', {}, 'needle'], ['bind', {}, 'bind'], ['bindCharge', {}, 'bindCharge'],
    ['spearMulti', {}, 'spearMulti'], ['needleBurst', {}, 'needleBurst'], ['needleAir', { move: 'jump', vy: -100 }, 'needleAir'],
    ['whipAir', { move: 'jump', vy: -100 }, 'whipAir'], ['bindAir', { move: 'jump', vy: -100 }, 'bindAir'], ['bindTighten', {}, 'bindTighten'],
    ['bindHold', {}, 'bindHold'], ['weaponSwitch', {}, 'weaponSwitch'],
    ['hurtHeavy', { move: 'hurt', hurtHeavy: true }], ['knockback', { move: 'hurt', vx: -180, grounded: false }],
    ['idle (left)', { facing: -1 }], ['run (left)', { move: 'run', vx: -280, facing: -1 }], ['ceiling (left)', { move: 'ceilingCling', facing: -1 }],
  ];
  const out = document.createElement('canvas');
  const cols = 10, cw = 168, ch = 176;
  out.width = cols * cw; out.height = Math.ceil(moves.length / cols) * ch;
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#2a2040'; g.fillRect(0, 0, out.width, out.height);
  moves.forEach(([label, o, upper], i) => {
    const a = new AnimationController(); a.setLook(new URLSearchParams(location.search).get('look') ?? 'present');
    const fx = 500, fy = 500;
    const anchor = o.anchorDx !== undefined ? { x: fx + o.anchorDx, y: fy + o.anchorDy } : null;
    const base = { move: 'idle', facing: 1, feetX: fx, feetY: fy, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false,
      moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0, threadSocket: 'handR' };
    const frames = label === 'wireSpin' ? 6 : 12;
    for (let k = 0; k < frames; k++) a.update(1 / 60, { ...base, ...o, anchor, upper: upper ? { clip: upper, t: 0.45 } : null });
    const move = label;
    const r = new CharacterRenderer();
    r.paint(a, fx, fy, a.facing);
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
    g.drawImage(r.canvas, x + cw / 2 - CharacterRenderer.OX, y + ch - 18 - CharacterRenderer.OY);
    g.fillStyle = '#fff'; g.font = '9px monospace';
    g.fillText(move, x + 4, y + ch - 6);
  });
  out.style.cssText = 'position:fixed;left:0;top:0;z-index:99;image-rendering:pixelated;width:' + out.width + 'px';
  out.id = 'gallery';
  document.body.appendChild(out);
});
await page.locator('#gallery').screenshot({ path: process.env.LOOK === 'past' ? 'screenshots/pose-gallery-past.png' : 'screenshots/pose-gallery.png' });
await browser.close();
process.exit(0);
