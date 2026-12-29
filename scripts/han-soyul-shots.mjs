// npm run dev, then node scripts/han-soyul-shots.mjs [outDir] [viteURL]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = createRequire(import.meta.url)('playwright')); }
const dir = process.argv[2] || 'screenshots/han-soyul';
const url = process.argv[3] || 'http://localhost:5173';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1152, height: 830 } });
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(String(e));
    console.log(e.message);
  });
  p.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push(r.url());
  });
  await p.goto(url + '/scripts/han-soyul.html');
  await p.waitForSelector('nav button', { timeout: 12000 });
  await p.click('#play');
  await p.screenshot({ path: dir + '/preview.png' });
  const result = await p.evaluate(async () => {
    const { SoyulRenderer, preloadSoyul } = await import('/src/rendering/interlude/SoyulRenderer.ts');
    await preloadSoyul();
    const { SOYUL_CLIPS } = await import('/src/animation/HanSoyul.ts');
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    const images = {},
      gaps = {},
      stats = {};
    function capture(name) {
      images[name] = canvas.toDataURL().split(',')[1];
    }
    for (const [clip, def] of Object.entries(SOYUL_CLIPS)) {
      const duration = clip === 'turn' ? 48 : Math.round(def.duration * 60);
      const r = new SoyulRenderer(),
        x = 64,
        y = 116;
      const speed = clip === 'walk' ? 72 : clip === 'run' ? 163 : 0;
      const frames = new Set();
      if (clip === 'idle') {
        r.paint(c, x, y);
        capture('rest');
      }
      for (let i = 0; i < duration; i++) {
        const facing = clip === 'turn' && i >= 12 ? -1 : 1;
        r.actor.update(1 / 60, { clip: clip === 'turn' ? 'idle' : clip, x: (i * speed) / 60, y, speed, facing });
        c.clearRect(0, 0, 128, 128);
        r.paint(c, x, y);
        const pixels = c.getImageData(0, 0, 128, 128).data;
        const alpha = (u, v) => pixels[4 * (128 * v + u) + 3];
        for (const name of [
          'UpperArmNear',
          'UpperArmFar',
          'ForearmNear',
          'ForearmFar',
          'HandNear',
          'HandFar',
          'ThighNear',
          'ThighFar',
          'ShinNear',
          'ShinFar',
          'FootNear',
          'FootFar',
          'Head',
          'Neck',
          'PonytailRoot',
          'PonytailMiddle',
          'PonytailTip',
          'Spine',
        ]) {
          const b = r.actor.rig.bone(name);
          const u = Math.floor(x + r.actor.facing * b.worldX),
            v = Math.floor(y + b.worldY);
          if (!alpha(u, v) && !alpha(u + 1, v) && !alpha(u - 1, v) && !alpha(u, v + 1) && !alpha(u, v - 1)) {
            const k = clip + '/' + name;
            (gaps[k] ??= []).push(i);
          }
        }
        // A signature of the actual rendered frame, including tiny changes in the eyes and mouth.
        let h = 0;
        for (const n of pixels) h = (h * 31 + n) | 0;
        frames.add(h);
        if (Array.from({ length: 8 }, (_, k) => Math.floor((duration * k) / 8)).includes(i))
          capture(clip + '-' + i);
      }
      stats[clip] = frames.size;
    }
    // Lossless motion contact sheet, sampled every third tick from the real rig.
    const board = document.createElement('canvas');
    board.width = 480;
    board.height = 318;
    const g = board.getContext('2d');
    const labels = ['대기', '걷기', '달리기', '방향 전환', '대화', '시선', '놀람', '피격'];
    const clips = ['idle', 'walk', 'run', 'turn', 'talk', 'look', 'surprise', 'hurt'];
    const actors = clips.map(() => new SoyulRenderer());
    const motion = [];
    for (let i = 0; i < 192; i++) {
      if (i % 3 === 0) {
        g.fillStyle = '#151421';
        g.fillRect(0, 0, 480, 318);
        g.fillStyle = '#ffca76';
        g.font = '11px Galmuri11Bold, monospace';
        g.textAlign = 'left';
        g.fillText('WIDOW   /   한소율', 12, 20);
        g.textAlign = 'right';
        g.fillStyle = '#c8bece';
        g.fillText('HAN SOYUL   ·   90 px', 468, 20);
      }
      for (const [k, clip] of clips.entries()) {
        const speed = clip === 'walk' ? 72 : clip === 'run' ? 163 : 0;
        const facing = clip === 'turn' && i >= 34 && i < 130 ? -1 : 1;
        if ((clip === 'surprise' || clip === 'hurt') && i % 96 === 20) actors[k] = new SoyulRenderer();
        const r = actors[k];
        const current =
          clip === 'turn' || ((clip === 'surprise' || clip === 'hurt') && (i % 96 < 20 || i % 96 >= 70))
            ? 'idle'
            : clip;
        r.actor.update(1 / 60, { clip: current, x: (i * speed) / 60, y: 115, speed, facing });
        if (i % 3 === 0) {
          const x = (k % 4) * 117 + 10,
            y = Math.floor(k / 4) * 142 + 30;
          g.fillStyle = '#302d3e';
          g.fillRect(x, y, 110, 135);
          g.fillStyle = '#211e30';
          g.fillRect(x, y + 113, 110, 22);
          g.fillStyle = '#62586e';
          g.fillRect(x, y + 112, 110, 1);
          g.save();
          g.beginPath();
          g.rect(x, y, 110, 112);
          g.clip();
          r.paint(g, x + 55, y + 112);
          g.restore();
          g.font = '11px Galmuri11, monospace';
          g.textAlign = 'center';
          g.fillStyle = '#f3e6d9';
          g.fillText(labels[k], x + 55, y + 128);
        }
      }
      if (i % 3 === 0) motion.push(board.toDataURL().split(',')[1]);
    }
    return { images, gaps, stats, motion };
  });
  for (const [name, data] of Object.entries(result.images))
    writeFileSync(dir + '/' + name + '.png', Buffer.from(data, 'base64'));
  result.motion.forEach((data, i) =>
    writeFileSync(dir + '/motion-' + String(i).padStart(2, '0') + '.png', Buffer.from(data, 'base64')),
  );
  console.log(result.stats, result.gaps, errors);
  if (Object.keys(result.gaps).length || errors.length || Object.values(result.stats).some((n) => n < 3))
    throw new Error('Inspect joint coverage, motion and resources');
} finally {
  await browser.close();
}
