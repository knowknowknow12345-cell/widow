// The sword's dash attack tick by tick, real Chromium (dist build), as one contact sheet:
//   npm run build && node scripts/dash-cut-shots.mjs [out.png] [left] [air] [nofx]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4797, OUT = process.argv[2] || 'screenshots/dash-cut.png', opt = new Set(process.argv.slice(3));
mkdirSync(dirname(OUT), { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${PORT}/?stage=test`);
await page.waitForFunction(() => window.__game?.loop.running);
await page.locator('canvas').first().focus();
await page.evaluate(() => {
  const g = window.__game; g.loop.stop(); g.world.flags.aiStop = true; g.world.teleport('A');
  window.__sheet = document.createElement('canvas'); window.__sheet.width = 2000; window.__sheet.height = 1200;
});
const tick = (n) => page.evaluate((c) => { const g = window.__game; for (let i = 0; i < c; i++) { g.tick(); g.renderer.lastTime = performance.now() / 1000 - 1 / 60; g.render(1); } }, n);
const dir = opt.has('left') ? 'ArrowLeft' : 'ArrowRight';
await tick(40);
if (opt.has('left')) { await page.keyboard.down('ArrowRight'); await tick(60); await page.keyboard.up('ArrowRight'); await tick(5); }
if (opt.has('air')) { await page.keyboard.down('KeyZ'); await tick(16); }
await page.keyboard.down(dir); await page.keyboard.down('KeyC'); await tick(6);
await page.keyboard.down('KeyX');
for (let i = 0; i < 20; i++) {
  await tick(1);
  if (opt.has('nofx')) await page.evaluate(() => { const f = window.__game.world.fx; f.sprites.length = 0; f.afterImages.length = 0; f.particles.length = 0; window.__game.render(1); });
  await page.evaluate((n) => {
    const w = window.__game.world, c = document.querySelector('#game'), x = window.__sheet.getContext('2d'), p = w.player;
    x.imageSmoothingEnabled = false;
    const sx = Math.round(p.cx - w.camera.x - 75), sy = Math.round(p.feetY - w.camera.y - 130);
    x.drawImage(c, sx, sy, 200, 150, (n % 5) * 400, Math.floor(n / 5) * 300, 400, 300);
    x.fillStyle = '#fff'; x.font = '16px monospace';
    x.fillText(`${w.combat.attack?.id ?? '-'} f${w.combat.frame}`, (n % 5) * 400 + 6, Math.floor(n / 5) * 300 + 16);
  }, i);
}
const url = await page.evaluate(() => window.__sheet.toDataURL());
const { writeFileSync } = await import('node:fs');
writeFileSync(OUT, Buffer.from(url.split(',')[1], 'base64'));
await browser.close(); server.kill();
