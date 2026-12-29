// The deployed game in real Chromium: every file it asks for arrives, no errors, the menu shows, a new game runs.
//   npm run build && node scripts/pages-check.mjs                 dist/ served under /widow/ like GitHub Pages
//   node scripts/pages-check.mjs https://<owner>.github.io/<repo>/ [shotDir] ['?stage=…' …]   also opens these scenes
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require('playwright')); }
const PORT = 4858, OUT = process.argv[3] || 'screenshots/pages';
let url = process.argv[2];
mkdirSync(OUT, { recursive: true });
if (!url) {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--base', '/widow/', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
  process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
  await new Promise((r) => server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) r(); }));
  url = `http://127.0.0.1:${PORT}/widow/`;
}
const browser = await chromium.launch();
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
const bad = [], errors = [], files = new Set(), root = new URL(url).href;
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('requestfailed', (r) => bad.push(`${r.url()} ${r.failure()?.errorText}`));
page.on('response', (r) => {
  if (!r.url().startsWith('http')) return;
  files.add(r.url());
  if (r.status() >= 400 || !r.url().startsWith(root)) bad.push(`${r.status()} ${r.url()}`);
  if (/assets\//.test(r.url()) && /text\/html/.test(r.headers()['content-type'] || '')) bad.push(`html for ${r.url()}`);
});
/** Different colours on the screen: a white or empty page has one. */
const colours = () => page.evaluate(() => {
  const seen = new Set();
  for (const c of document.querySelectorAll('#stage-wrap canvas')) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 388) if (d[i + 3]) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); }
  return seen.size;
});
const start = async (q) => {
  await page.goto(url + q);
  await page.waitForFunction(() => window.__game?.loop.running, null, { timeout: 60000 });
  await page.locator('canvas').first().focus();
  await page.waitForTimeout(1500);
};
await start('');
check(await colours() > 20, 'the menu is drawn');
await page.screenshot({ path: `${OUT}/menu.png` });
await page.keyboard.press('Enter');
await page.waitForFunction(() => window.__game.mode === 'play' && window.__game.world, null, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(2500);
check(await page.evaluate(() => window.__game.mode === 'play' && !!window.__game.world), 'Enter starts a new game');
await page.screenshot({ path: `${OUT}/new-game.png` });
for (const [q, name] of [['?stage=raid4&from=lab&talk=widow', 'dialogue'], ['?stage=base', 'hideout'], ['?stage=stage02&from=bossGate', 'stage02'], ['?stage=interlude02&scene=dream', 'dream'], ...process.argv.slice(4).map((q) => [q, q.replace(/^\?(stage=)?/, '').replace(/[^\w]+/g, '-')])]) {
  await start(q);
  for (let i = 0; i < 30 && await colours() <= 20; i++) await page.waitForTimeout(500); // some scenes open on black with a caption
  await page.waitForTimeout(2500);
  check(await colours() > 20, name);
  await page.screenshot({ path: `${OUT}/${name}.png` });
}
await start('?stage=test');
const x = () => page.evaluate(() => window.__game.world.player.cx), before = await x();
await page.keyboard.down('ArrowRight'); await page.waitForTimeout(500); await page.keyboard.up('ArrowRight');
check(await x() > before + 20, 'the keys move her');
const fonts = await page.evaluate(() => [...document.fonts].map((f) => `${f.family}:${f.status}`));
check(fonts.length >= 2 && fonts.every((f) => f.endsWith(':loaded')), `fonts ${fonts}`);
check(bad.length === 0, `${files.size} files asked for, ${bad.length} bad ${bad.slice(0, 4).join(' | ')}`);
check(errors.length === 0, `page errors ${errors.length} ${errors.slice(0, 3).join(' | ')}`);
console.log(`${url}: ${failed} failed`);
await browser.close();
process.exit(failed ? 1 : 0);
