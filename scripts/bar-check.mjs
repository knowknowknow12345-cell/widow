// Run against vite preview --base /widow/ or pass the public Pages URL.
// Pass "blocked" to exercise both scenes without the room image.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

const root = process.argv[2] || 'http://127.0.0.1:4869/widow/';
const blocked = process.argv[3] === 'blocked';
const out = 'screenshots/bar-check-' + (blocked ? 'blocked' : new URL(root).hostname);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  for (const id of [1, 2]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    const room = /\/bar_room-.*\.png$/;
    let loaded = false, failures = 0;
    if (blocked) await page.route(room, route => route.abort());
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => {
      if (m.type() === 'error' && !(blocked && room.test(m.location().url))) errors.push(m.text());
    });
    page.on('requestfailed', r => {
      if (blocked && room.test(r.url())) failures++;
      else errors.push(r.url());
    });
    page.on('response', r => {
      if (r.status() >= 400) errors.push(r.url());
      if (room.test(r.url()) && r.ok()) loaded = true;
      if (room.test(r.url()) || r.url().endsWith('.js')) console.log(r.status(), r.url());
    });
    await page.goto(root + '?stage=interlude0' + id + '&scene=bar', { timeout: 90000 });
    await page.waitForFunction(() => window.__game?.loop.running, null, { timeout: 60000 });
    await page.evaluate(() => window.__game.loop.stop());
    await page.locator('#game').focus();
    const seen = new Set();
    let lines = 0, end;
    for (let n = 0; n < 160; n++) {
      const state = await page.evaluate(id => {
        const g = window.__game, d = id === 1 ? g.interlude : g.interlude02;
        for (let t = 0; t < 180; t++) {
          if (g.mode === 'play') return { end: g.world.stage.id };
          if (id === 2 && d.shown === 'dream' && d.dialogue.view.fade < 0.1) return { end: 'dream' };
          if (d.dialogue.view.waiting || d.acquired?.t >= 1.6) break;
          g.tick();
          if (t % 15 === 0) g.render(1);
        }
        g.render(1);
        const r = id === 1 ? g.interludeR : g.interlude02R;
        return { wait: d.dialogue.view.waiting, card: d.acquired?.t >= 1.6,
          portrait: !!r.story.portrait.drawn, pose: d.widow?.pose };
      }, id);
      if (state.end) { end = state.end; break; }
      const kind = state.card ? 'scanner' : state.pose === 'faint' ? 'fall' :
        state.wait ? (state.portrait ? 'portrait' : 'dialogue') : '';
      if (kind && !seen.has(kind)) {
        seen.add(kind);
        await page.locator('#stage-wrap').screenshot({ path: out + '/' + id + '-' + kind + '.png' });
      }
      if (state.wait) lines++;
      if (state.wait || state.card) {
        await page.keyboard.down('KeyZ');
        await page.evaluate(() => window.__game.tick());
        await page.keyboard.up('KeyZ');
        await page.evaluate(() => window.__game.tick());
      }
    }
    console.log({ id, end, lines, seen: [...seen], errors, loaded, failures });
    assert.deepEqual(errors, []);
    assert.ok(blocked ? failures > 0 : loaded);
    assert.equal(end, id === 1 ? 'hideoutBase' : 'dream');
    assert.equal(lines, id === 1 ? 32 : 27);
    if (id === 2) assert.ok(seen.has("fall"));
    assert.ok(seen.has('dialogue') && seen.has('portrait'));
    if (id === 1) assert.ok(seen.has('scanner'));
    await page.close();
  }
} finally { await browser.close(); }
