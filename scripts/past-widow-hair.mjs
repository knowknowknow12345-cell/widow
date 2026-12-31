// Loose hair and cardigan of the past Widow over time, one row a movement (dev server): idle, walk and stop of the
// recollections, run, stop and turn of the playable rig. Prints the angle of every hair joint of the last picture.
//   node scripts/past-widow-hair.mjs [out.png] [scale]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = 'screenshots/past-widow-hair.png', scale = '2'] = process.argv.slice(2);
const PORT = 5300 + (process.pid % 90);
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1800, height: 1400 } });
page.on('pageerror', (e) => console.log('ERR', e));
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForTimeout(900);
const log = await page.evaluate(async (scale) => {
  const { CharacterRenderer } = await import('/src/rendering/CharacterRenderer.ts');
  const { MemoryActor } = await import('/src/animation/MemoryActor.ts');
  const { AnimationController } = await import('/src/animation/AnimationController.ts');
  const base = { move: 'idle', facing: 1, feetX: 0, feetY: 0, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false, moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0, anchor: null, threadSocket: 'handR', grounded: true, upper: null };
  const cols = 14, cw = 110, ch = 112, rows = [], deg = (c) => c.theta.map((t) => +(t * 180 / Math.PI).toFixed(1)).join('/');
  /** ticks before the first picture, ticks between pictures, movement at tick i */
  const film = (name, before, every, step, who) => rows.push([name, before, every, step, who]);
  const play = (v) => () => { const a = new AnimationController(); a.setLook('past'); let x = 0, f = 1; return { step: (i) => { const vx = v(i); if (vx) f = Math.sign(vx); x += vx / 60; a.update(1 / 60, { ...base, move: vx ? 'run' : 'idle', vx, facing: f, feetX: x }); }, paint: (r) => r.paint(a, 0, 0, a.facing), at: () => `${deg(a.physics.ponytail)} | ${deg(a.physics.locks)} | ${deg(a.physics.jacket)}` }; };
  const scene = (v) => () => { const a = new MemoryActor('past_widow'); let x = 0, u = 0; return { step: (i) => { const vx = v(i); x += vx / 60; u += vx / 60 / 48; a.update(1 / 60, { clip: vx ? 'stroll' : 'idle', u: vx ? u : i / 240, time: i / 60, x, y: 0, facing: 1 }); }, paint: (r) => r.paint(a.her, 0, 0, 1), at: () => `${deg(a.her.physics.ponytail)} | ${deg(a.her.physics.locks)} | ${deg(a.her.physics.jacket)}` }; };
  film('idle, every 30', 60, 30, 0, scene(() => 0));
  film('walk, every 6', 60, 6, 0, scene(() => 52));
  film('walk, stop', 60, 5, 0, scene((i) => (i < 65 ? 52 : 0)));
  film('run starts', 30, 3, 0, play((i) => (i < 32 ? 0 : 280)));
  film('run', 90, 3, 0, play(() => 280));
  film('run, stop', 60, 5, 0, play((i) => (i < 66 ? 280 : 0)));
  film('run, turn', 60, 3, 0, play((i) => (i < 66 ? 280 : -280)));
  film('run, stop, left', 60, 5, 0, play((i) => (i < 66 ? -280 : 0)));
  const c = document.createElement('canvas'), g = c.getContext('2d'), log = [];
  c.width = cols * cw * scale; c.height = rows.length * ch * scale; g.imageSmoothingEnabled = false; g.fillStyle = '#5a6a62'; g.fillRect(0, 0, c.width, c.height);
  const r = new CharacterRenderer();
  rows.forEach(([name, before, every, , who], y) => {
    const w = who(); let i = 0;
    for (; i < before; i++) w.step(i);
    for (let n = 0; n < cols; n++) {
      w.paint(r); log.push(`${name} ${n}: ${w.at()}`);
      g.save(); g.scale(scale, scale); g.beginPath(); g.rect(n * cw, y * ch, cw, ch); g.clip(); g.drawImage(r.canvas, n * cw + cw / 2 - CharacterRenderer.OX, y * ch + ch - 6 - CharacterRenderer.OY); g.restore();
      for (let k = 0; k < every; k++) w.step(i++);
    }
    g.fillStyle = '#fff'; g.font = '14px monospace'; g.fillText(name, 4, y * ch * scale + 14);
  });
  c.style.cssText = 'position:fixed;left:0;top:0;z-index:99'; c.id = 'sheet'; document.body.appendChild(c);
  return log;
}, Number(scale));
console.log(log.join('\n'));
await page.locator('#sheet').screenshot({ path: out });
await browser.close();
process.exit(0);
