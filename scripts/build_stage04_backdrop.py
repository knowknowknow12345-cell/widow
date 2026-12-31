"""What is seen through the windows and open walls of STAGE 04: laboratory floors, halls of culture tanks, the deep part that has grown shut.

    python3 scripts/build_stage04_backdrop.py   -> assets/characters/stage04/bb_*.png + backdrop.json      (layers repeat sideways)"""
from biolab_pixels import *

W, H = 1024, 420


def wrap(im, draw):
    for o in (-W, 0, W): draw(Pen(im, o, 0))


def figure(b, x, y, s, c, pose=0):
    """Somebody standing in fluid, far off: no more than an outline."""
    ell(b, c, x, y - 40 * s, 5 * s, 6 * s); b.p(c, x - 7 * s, y - 33 * s, x + 7 * s, y - 33 * s, x + 5 * s, y - 14 * s, x - 5 * s, y - 14 * s)
    for d in (-1, 1): b.l(c, x + d * 6 * s, y - 31 * s, x + d * 9.5 * s, y - 23 * s, x + d * (7 - pose * 2) * s, y - (15 + pose * 3) * s, w=max(2, round(3 * s))); b.l(c, x + d * 3 * s, y - 15 * s, x + d * 4 * s, y, w=max(2, round(4 * s)))


def lab_far():
    im, b = new(W, H, '#0e1716'); q = Random(1); bands(im, 0, H, ['#101b19', '#14211e', '#182724', '#14201e', '#0e1716']); b = Pen(im)
    for fl, y in enumerate((30, 160, 290)):
        b.r('#0a1110', 0, y + 112, W, 18); b.r('#2f443e', 0, y + 112, W, 1)
        for x in range(0, W, 128):
            lit = q.random() < .7; c = '#2b403a' if lit else '#121c1a'; b.r('#0a1110', x + 6, y, 116, 100); b.r(c, x + 8, y + 2, 112, 96)
            if lit: b.r('#6f9a8c', x + 18, y + 8, 40, 2); b.r('#6f9a8c', x + 70, y + 8, 40, 2); b.p('#34504800'[:7], x + 18, y + 10, x + 58, y + 10, x + 68, y + 98, x + 8, y + 98); 
            for k in range(q.randrange(2, 5)): u, h = q.randrange(10, 100), q.randrange(16, 50); b.r('#16211f', x + u, y + 98 - h, q.randrange(10, 20), h); b.r(q.choice(['#4fae7c', '#6f9a8c', '#b0403a']), x + u + 3, y + 102 - h, 3, 2)
            if q.random() < .3: figure(b, x + q.randrange(30, 90), y + 98, .8, '#0c1413', q.random() < .5)
            for v in (44, 82): b.r('#0a1110', x + v, y, 3, 100)
            if fl > 0 and q.random() < .35: [vein(b, q, x + 60, y + 2, 1.57 + q.uniform(-.8, .8), 60, 3, '#3a1a20', '#5a2a30', '#0a1110') for _ in range(3)]
    im.alpha_composite(fade(im, '#1c2f2b', 200, H, 0, 120)); return save(im, 'bb_lab_far.png')


def lab_near():
    im, b = new(W, H)
    for x in (90, 430, 760):
        def d(p, x=x): p.r('#090f0e', x, 0, 40, H); p.r('#1f2f2b', x, 0, 1, H); p.r('#13201d', x + 12, 0, 16, H); [p.r('#1f2f2b', x + 4, y, 32, 2) for y in range(20, H, 60)]
        wrap(im, d)
    wrap(im, lambda p: (p.r('#090f0e', 0, 250, W, 14), p.r('#1f2f2b', 0, 250, W, 1), [p.r('#0d1614', x, 226, 2, 24) for x in range(10, W, 30)], p.r('#1f2f2b', 0, 225, W, 1)))
    return save(im, 'bb_lab_near.png')


def tank(im, x, y, w, h, light=1.0, body=True, pose=0, seed=0, broken=False):
    """A culture tank: lit from its foot, bubbles in it, something in it."""
    q = Random(seed); c = lambda k: mix('#0a1512', Q[k], .75 * light); b = Pen(im)
    b.r('#070d0c', x - 4, y - 14, w + 8, h + 28); b.r('#1f2f2b', x - 3, y - 13, w + 6, 12); b.r('#1f2f2b', x - 3, y + h + 1, w + 6, 12); b.r('#3f5a50', x - 3, y - 13, w + 6, 1); b.r('#3f5a50', x - 3, y + h + 1, w + 6, 1)
    if broken: b.r('#0b1311', x, y, w, h); b.p(c(2), x, y + h, x, y + h * .7, x + w * .4, y + h * .84, x + w, y + h * .74, x + w, y + h); crack(b, q, x + w / 2, y + h * .4, 6, w * .5, '#3f5a50'); return
    for i in range(6): b.r(c(1 + (i > 1) + (i > 3)), x, y + h * i / 6, w, h / 6 + 1)
    b.r(c(3), x + 2, y, 2, h); b.r(c(2), x + w - 5, y, 3, h)
    if body: figure(b, x + w / 2, y + h * .8, min(h / 62, w / 27), '#0a1a12', pose); [b.l('#0a1a12', x + w / 2 + k * 4, y + h * .24, x + w / 2 + k * 9, y) for k in (-1, 1)]
    for _ in range(9): b.r(c(4), x + q.randrange(3, w - 3), y + q.randrange(4, h - 4), 1, 2)


def vat_far():
    im, b = new(W, H); bands(im, 0, H, ['#080e0d', '#0c1613', '#10201a', '#142a20', '#122219', '#0a1210']); q = Random(3)
    for row, (y, h, n, l) in enumerate(((40, 86, 16, .45), (166, 110, 12, .62), (310, 104, 14, .5))):
        s = W / n; b = Pen(im); b.r('#070d0c', 0, y + h + 12, W, 10); b.r('#26382f', 0, y + h + 12, W, 1)
        for i in range(n): tank(im, round(i * s + s * .2), y, round(s * .56), h, l * q.uniform(.7, 1.15), q.random() < .75, q.randrange(3), q.randrange(999), q.random() < .14)
    for x in range(0, W, 170): b = Pen(im); b.r('#070d0c', x, 0, 9, H); b.r('#1f2f2b', x, 0, 1, H)
    im.alpha_composite(fade(im, '#1d4a2c', 230, H, 0, 70)); return save(im, 'bb_vat_far.png')


def vat_near():
    im, b = new(W, H); q = Random(7)
    for x, w in ((60, 86), (560, 96)):
        tank(im, x, 70, w, 250, .9, True, 1, x)
        b = Pen(im); b.r('#070d0c', x + w // 2 - 8, 0, 16, 56); b.r('#1f2f2b', x + w // 2 - 7, 0, 3, 56); b.r('#070d0c', x - 10, 334, w + 20, 90); b.r('#1a2925', x - 9, 335, w + 18, 88); b.r('#3f5a50', x - 9, 335, w + 18, 1); [b.r(Q[3], x + 6 + k * 9, 350, 4, 2) for k in range(4)]
    for k in range(3): b.l('#0a1210', *[v for x in range(0, W + 1, 32) for v in (x, 24 + k * 9 + round(16 * sin(x / W * 4 * pi + k)))], w=5 - k)
    return save(im, 'bb_vat_near.png')


def deep_far():
    ov = lambda c: mix(c, '#06080a', .62); im = folds(W, 512, 21, [ov(c) for c in F], 128, 6, None, None, .02).crop((0, 0, W, H)); q = Random(5)
    glow(im, 260, 190, 150, '#7a1c22', 60, 7); glow(im, 760, 260, 170, '#7a1c22', 54, 7); b = Pen(im)
    for x in (130, 420, 690, 930):  # arches of what the halls once were
        def d(p, x=x): p.l('#070a0b', x - 60, H, x - 54, 120, x, 60, x + 54, 120, x + 60, H, w=12); p.l('#1f2f2b', x - 63, H, x - 57, 118, x - 2, 57, x + 52, 116); p.r('#070a0b', x - 60, 210, 120, 8); p.r('#1f2f2b', x - 60, 210, 120, 1)
        wrap(im, d)
    for _ in range(12): x, y, r = q.randrange(20, W - 20), q.randrange(30, H - 30), q.randrange(7, 15); b = Pen(im); ell(b, '#0a0406', x, y, r + 2, r * 1.3 + 2); ell(b, '#4c1a20', x, y, r, r * 1.3); ell(b, '#8a3a34', x, y + 2, r * .6, r * .8); ell(b, '#d08a5a', x, y + 3, r * .26, r * .4)
    return save(im, 'bb_deep_far.png')


def deep_near():
    im, b = new(W, H); q = Random(11); c = [mix(k, '#05070a', .72) for k in F]
    yy, xx = np.mgrid[0:H, 0:W]; m = np.zeros((H, W))
    for x, w in ((120, 34), (400, 22), (640, 40), (880, 26)): dx = np.abs((xx - x - np.sin(yy / 40 + x) * 9 + W / 2) % W - W / 2); m = np.maximum(m, 1 - dx / (w * (1 + ((yy - H / 2) / H * 2) ** 2 * 1.3)))
    m += noise(W, 512, 32, 5)[:H] * .3 * (m > 0); o = folds(W, 512, 9, c, 64, 5, np.vstack([m, np.zeros((512 - H, W))]) - .06, None, .05); im.alpha_composite(o.crop((0, 0, W, H))); return save(im, 'bb_deep_near.png')


out = {'lab': {'far': lab_far(), 'near': lab_near()}, 'vat': {'far': vat_far(), 'near': vat_near()}, 'deep': {'far': deep_far(), 'near': deep_near()}}
(OUT / 'backdrop.json').write_text(json.dumps(out, separators=(',', ':')) + '\n'); print('backdrops ok')
