// Widow of the past in the recollections: every clip of hers in MEMORIES, or every pose of the dream at home.
// node scripts/past-widow-sheet.mjs [out.png] [memory|home] [scale] [facing]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const [out = 'screenshots/past-widow-memory.png', what = 'memory', scale = '3', facing = '1'] = process.argv.slice(2);
const PORT = 5200 + (process.pid % 90);
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1800, height: 1400 } });
page.on('pageerror', (e) => console.log('ERR', e));
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForTimeout(900);
await page.evaluate(async ({ what, scale, facing }) => {
  const { CharacterRenderer } = await import('/src/rendering/CharacterRenderer.ts');
  const { MemoryActor } = await import('/src/animation/MemoryActor.ts');
  const { HOME, HomeWidow } = await import('/src/animation/HomeWidow.ts');
  const cells = [];
  if (what === 'home') for (const [n, c] of Object.entries(HOME.clips)) cells.push([n, (r) => { const h = new HomeWidow(); for (let i = 0; i < 40; i++) h.update(1 / 60, HOME.poses[c.frames.at(-1)], 0, 0, facing); r.paint(h.body, 0, 0, facing); }]);
  else for (const [look, clip, u, seat] of [['past_widow', 'idle', 0], ['past_widow', 'stroll', 0], ['past_widow', 'stroll', 0.25], ['past_widow', 'stroll', 0.5], ['past_widow', 'stroll', 0.75], ['past_widow', 'climb', 0.25], ['past_widow', 'climb', 0.6], ['past_widow', 'pant', 0.2], ['past_widow', 'proud', 0.5],
    ['past_widow', 'laugh', 0.2], ['past_widow', 'talk', 0.5], ['past_widow', 'sit', 0, 29], ['past_widow', 'sitTalk', 0.3, 29], ['past_widow', 'sitLaugh', 0.7, 29], ['past_widow', 'sitClose', 0, 29], ['past_widow', 'sitDrink', 0.4, 20], ['past_widow_back', 'gazeBack', 0], ['past_widow_back', 'leanBack', 0], ['past_widow_back', 'sideBack', 0], ['past_widow_range', 'aimBack', 0], ['past_widow_range', 'lowBack', 0]])
    cells.push([`${look.slice(11)} ${clip} ${u}`, (r) => { const a = new MemoryActor(look); for (let i = 0; i < 40; i++) a.update(1 / 60, { clip, u, seat, time: 1 + i / 60, x: 0, y: 0, facing }); r.paint(a.her, 0, 0, facing); }]);
  const cols = 8, cw = 104, ch = 116, c = document.createElement('canvas');
  c.width = cols * cw * scale; c.height = Math.ceil(cells.length / cols) * ch * scale;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false; g.fillStyle = '#5a6a62'; g.fillRect(0, 0, c.width, c.height);
  cells.forEach(([label, paint], i) => {
    const r = new CharacterRenderer(), x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
    paint(r);
    g.save(); g.scale(scale, scale); g.beginPath(); g.rect(x, y, cw, ch); g.clip();
    g.fillStyle = '#46544d'; g.fillRect(x, y + ch - 10, cw, 1);
    g.drawImage(r.canvas, x + cw / 2 - CharacterRenderer.OX, y + ch - 10 - CharacterRenderer.OY); g.restore();
    g.fillStyle = '#fff'; g.font = '14px monospace'; g.fillText(label, x * scale + 4, (y + ch) * scale - 5);
  });
  c.style.cssText = 'position:fixed;left:0;top:0;z-index:99'; c.id = 'sheet'; document.body.appendChild(c);
}, { what, scale: Number(scale), facing: Number(facing) });
await page.locator('#sheet').screenshot({ path: out });
await browser.close();
process.exit(0);
