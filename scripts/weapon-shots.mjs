// Spear and gun, tick by tick, in a real Chromium (dist build): the loop is stopped, every tick is stepped and drawn.
//   npm run build && node scripts/weapon-shots.mjs [outDir] [boxes] [name,name...]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4799, OUT = process.argv[2] || 'screenshots/weapons', BOXES = process.argv[3] === 'boxes', ONLY = process.argv[4]?.split(',');
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
process.on('exit', () => server.kill('SIGKILL'));
await new Promise((r) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && r()));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForFunction(() => window.__game && window.__game.world.time.frame > 30);
await page.waitForTimeout(500);

// [name, weapon, script(tick) -> held keys, ticks to show, zone]
const run = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const X = (at) => (i) => (at.includes(i) ? ['attack'] : []);
const S = {
  spearCombo: ['spear', run(70, X([2, 14, 15])), [3, 4, 5, 6, 7, 9, 12, 16, 20, 22, 24, 26, 27, 28, 30, 34, 40, 46]],
  spearWalk: ['spear', run(40, (i) => ['right', ...X([6])(i)]), [6, 8, 10, 11, 12, 15, 18, 22]],
  spearAir: ['spear', run(50, (i) => [...(i > 1 && i < 20 ? ['jump'] : []), ...X([14])(i)]), [14, 16, 18, 19, 21, 24, 28, 32]],
  spearDash: ['spear', run(40, (i) => [...(i > 1 && i < 30 ? ['dash', 'right'] : []), ...X([5])(i)]), [5, 7, 8, 9, 11, 14, 17, 21, 25]],
  spearCharge: ['spear', run(110, (i) => (i > 1 && i < 62 ? ['attack'] : [])), [10, 16, 20, 30, 50, 60, 63, 65, 67, 69, 70, 71, 73, 76, 80, 84, 88, 94]],
  spearChargeWalk: ['spear', run(110, (i) => [...(i > 1 && i < 62 ? ['attack'] : []), ...(i > 24 && i < 40 ? ['right'] : [])]), [22, 27, 30, 34, 38, 44]],
  gunStand: ['gun', run(30, X([2])), [1, 2, 3, 4, 5, 6, 8, 10, 12, 16]],
  gunWalk: ['gun', run(30, (i) => ['right', ...X([6])(i)]), [6, 7, 8, 9, 11, 14, 17]],
  gunAir: ['gun', run(40, (i) => [...(i > 1 && i < 20 ? ['jump'] : []), ...X([14])(i)]), [14, 15, 16, 18, 21, 25]],
  gunDash: ['gun', run(40, (i) => [...(i > 1 && i < 30 ? ['dash', 'right'] : []), ...X([5])(i)]), [5, 6, 7, 9, 12, 15]],
  spearLeft: ['spear', run(40, (i) => (i === 0 ? ['left'] : X([4])(i))), [5, 7, 8, 9, 12, 17]],
  swordPlunge: ['sword', run(70, (i) => [...(i > 1 && i < 24 ? ['jump'] : []), ...(i > 21 && i < 26 ? ['down'] : []), ...X([24])(i)]), [24, 27, 30, 32, 34, 35, 36, 37, 38, 40, 43, 47, 52, 58, 64]],
  spearPlunge: ['spear', run(70, (i) => [...(i > 1 && i < 24 ? ['jump'] : []), ...(i > 21 && i < 26 ? ['down'] : []), ...X([24])(i)]), [24, 27, 30, 32, 34, 35, 36, 37, 38, 40, 43, 47, 52, 58, 64]],
  swordRise: ['sword', run(50, (i) => ['up', ...X([3])(i)]), [3, 5, 7, 8, 9, 10, 11, 12, 13, 15, 18, 21, 25, 30, 35]],
  spearRise: ['spear', run(50, (i) => ['up', ...X([3])(i)]), [3, 5, 7, 8, 9, 10, 11, 12, 13, 15, 18, 21, 25, 30, 35]],
  gunLeft: ['gun', run(40, (i) => (i === 0 ? ['left'] : X([4])(i))), [4, 5, 6, 9, 13]],
};
for (const [name, [weapon, script, show]] of Object.entries(S)) {
  if (ONLY && !ONLY.includes(name)) continue;
  const url = await page.evaluate(async ({ weapon, script, show, boxes }) => {
    const G = window.__game, w = G.world;
    G.loop.stop?.(); G.loop.running = false;
    await new Promise((r) => setTimeout(r, 60));
    const base = performance.now();
    window.__clock ??= base;
    performance.now = () => window.__clock;
    const Input = w.lastInput.constructor;
    w.flags.aiStop = true; w.flags.showHitboxes = boxes;
    w.teleport('A'); w.fx.clear(); w.combat.cancel(); w.combat.cooling.clear(); w.player.facing = 1;
    w.special.add(100); const melee = weapon === 'spear' || weapon === 'sword';
    w.combat.loadout.equipped[melee ? 'melee' : 'ranged'] = weapon;
    w.combat.weaponIndex = melee ? 0 : 1;
    let prev = new Set();
    const tick = (keys) => {
      const held = new Set(keys);
      w.update(Input.of({ held: [...held], pressed: [...held].filter((k) => !prev.has(k)), released: [...prev].filter((k) => !held.has(k)) }));
      prev = held; window.__clock += 1000 / 60; G.renderer.render(1);
    };
    for (let i = 0; i < 30; i++) tick([]);
    const CW = 330, CH = 150, cols = 5, src = document.querySelector('canvas');
    const out = document.createElement('canvas'); out.width = CW * cols; out.height = CH * Math.ceil(show.length / cols);
    const g = out.getContext('2d'); g.imageSmoothingEnabled = false;
    let n = 0;
    script.forEach((keys, i) => {
      tick(keys);
      if (!show.includes(i)) return;
      const cam = w.camera, p = w.player, sx = p.cx - cam.x - (p.facing > 0 ? 70 : CW - 70), sy = p.cy - cam.y - 85;
      const x = (n % cols) * CW, y = Math.floor(n / cols) * CH; n++;
      g.fillStyle = '#000'; g.fillRect(x, y, CW, CH);
      g.save(); g.beginPath(); g.rect(x, y, CW - 2, CH - 2); g.clip(); g.drawImage(src, Math.round(sx), Math.round(sy), CW, CH, x, y, CW, CH); g.restore();
      g.fillStyle = '#fff'; g.font = '10px monospace'; g.fillText(`${i} ${w.combat.attack?.id ?? ''} ${w.combat.attack ? w.combat.frame : ''}`, x + 4, y + 11);
    });
    return out.toDataURL();
  }, { weapon, script, show, boxes: BOXES });
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
process.exit(0);
