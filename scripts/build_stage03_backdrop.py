"""Backdrops of STAGE 03 (중공업 제련 시설): the yard at dusk and the far halls inside the plant (parallax layers).

    python3 scripts/build_stage03_backdrop.py    → assets/characters/stage03/fs_*.png + backdrop.json

Every layer repeats sideways. `ground` = the row that stands on the horizon; `lamps` = red warning lights."""
from foundry_pixels import *

R = Random(303)


def wrap(im, W, H, draw):
    """Draws the same thing at x, x-W and x+W: the layer repeats without a seam."""
    for o in (-W, 0, W): draw(Pen(im, o, 0))


# ------------------------------------------------------------------ outside
def sky():
    im = Image.new('RGBA', (640, 420), K[0])
    bands(im, 0, 420, ['#0e0a0d', '#150e11', '#1f1315', '#2c1917', '#3d2119', '#512b1b', '#69371d', '#7f4420', '#8b4e25'])
    b = Pen(im)
    glow(im, 150, 250, 120, '#d06a26', 22, 6)
    for r, c in ((15, '#7a3f24'), (13, '#a85a30'), (11, '#c67a44')): ell(b, c, 150, 214, r)
    for y in (208, 214, 219): b.r('#7a3f24', 134, y, 32, 2)
    for _ in range(34): b.r(R.choice(['#2b1b1c', '#39231f']), R.randrange(640), R.randrange(120), 1, 1)
    return save(im, 'fs_sky.png')


def smog():
    W, Hh = 1280, 190; im, _ = new(W, Hh)
    for k in range(34):
        x, y, w, c = R.randrange(W), 6 + int(R.random() * 160), R.randrange(130, 360), R.choice(['#181013', '#24161580'[:7], '#351f1a', '#46291d'])
        for j in range(R.randrange(3, 8)):
            ww, dx = int(w * (1 - abs(j - 2) * .16 - R.random() * .1)), R.randrange(-18, 18)
            wrap(im, W, Hh, lambda b: b.r(c + 'b8', x + dx + (w - ww) // 2, y + j * 3, ww, 3))
        wrap(im, W, Hh, lambda b: b.r('#7a452a90', x + w * .2, y - 1, w * .45, 1))
    return save(im, 'fs_smog.png')


def plant():
    """The works on the horizon: halls with sawtooth roofs, cooling stacks, gantries, glowing windows."""
    W, Hh, g = 1280, 230, 222; im, _ = new(W, Hh); lamps, smoke = [], []
    for z, (c, hi) in enumerate((('#3a231d', '#54321f'), ('#271917', '#40271c'), ('#181112', '#2d1c18'))):
        x = -20
        while x < W - 20:
            w, h = R.randrange(60, 150), R.randrange(26, 62) + (2 - z) * 22; y = g - h; kind = R.randrange(5)
            def house(b, x=x, y=y, w=w, h=h, kind=kind, z=z, c=c, hi=hi, s=R.randrange(1 << 30)):
                q = Random(s); b.r(c, x, y, w, h)
                if kind < 2:
                    for u in range(0, w - 14, 20): b.p(c, x + u, y, x + u + 20, y - 11, x + u + 20, y); b.l(hi, x + u, y, x + u + 20, y - 11)
                elif kind == 2: b.p(c, x, y, x + 10, y - 12, x + w - 10, y - 12, x + w, y); b.l(hi, x + 10, y - 12, x + w - 10, y - 12)
                elif kind == 3:  # a blast furnace: fat body, bell, slanting hoist
                    b.p(c, x + w * .3, y, x + w * .36, y - 46, x + w * .64, y - 46, x + w * .7, y); b.r(c, x + w * .42, y - 66, w * .16, 20); b.l(c, x, y + 8, x + w * .5, y - 58, w=5); b.l(hi, x, y + 6, x + w * .5, y - 60); b.r(H[2], x + w * .4, y - 6, w * .2, 3); b.r(H[3], x + w * .44, y - 6, w * .1, 2)
                b.r(hi, x, y, w, 1); b.r(hi, x, y, 1, h)
                for v in range(y + 8, g - 8, 11):
                    for u in range(x + 6, x + w - 8, 9):
                        if q.random() < .24: b.r(q.choice([H[2], H[3], '#c98a3e', '#7a4a24']), u, v, 4, 3)
            wrap(im, W, Hh, house)
            if z < 2 and R.random() < .75:  # chimneys
                cx, ch, cw = x + R.randrange(8, w - 8), R.randrange(70, 118) - z * 10, R.randrange(8, 15)
                def stack(b, cx=cx, ch=ch, cw=cw, y=y, c=c, hi=hi):
                    b.p(c, cx, y, cx + 2, y - ch, cx + cw - 2, y - ch, cx + cw, y); b.l(hi, cx, y, cx + 2, y - ch); b.r(hi, cx, y - ch, cw, 2)
                    for t in (.2, .34): b.r('#6e2a1c' if z else '#7d3422', cx + 1, y - ch * (1 - t), cw - 2, 4)
                top = y - ch
                if top < 4: ch, top = y - 4, 4
                wrap(im, W, Hh, lambda b: stack(b, ch=ch)); lamps.append([(cx + cw // 2) % W, top - 2]); smoke.append([(cx + cw // 2) % W, top])
            x += w + R.randrange(-6, 14)
    haze = canvas(W, Hh); d = ImageDraw.Draw(haze)
    for y in range(150, Hh): d.line((0, y, W, y), rgb('#a35a2a', round((y - 150) * .9)))
    im = Image.composite(Image.alpha_composite(im, haze), im, im.getchannel('A'))
    return {**save(im, 'fs_plant.png'), 'ground': g, 'lamps': lamps, 'smoke': smoke}


def hills():
    """Mountains of scrap in the middle distance, destroyed machines sticking out of them."""
    W, Hh, g = 1536, 180, 178; im, b0 = new(W, Hh)
    top = [0.0] * W
    for cx, w, h in ((150, 210, 128), (430, 150, 84), (690, 240, 150), (980, 170, 96), (1230, 230, 134), (1450, 130, 70)):
        for x in range(W):
            d = min(abs(x - cx), W - abs(x - cx)) / w
            if d < 1: top[x] = max(top[x], h * (1 - d) ** .82)
    for x in range(W):
        h = int(top[x] + 12 + 3 * sin(x * .11) + 2 * sin(x * .37)); b0.r('#1a1112', x, g - h, 1, h + 2); b0.r('#3e2519', x, g - h, 1, 1)
    tones = ('#2c1a16', '#38211a', '#221617', '#2a2322', '#432716', '#1f1a1b', '#50301c')
    for _ in range(900):
        x = R.randrange(W); h = top[x] + 10; y = g - R.random() ** .8 * h + 4
        if y < Hh - 2: s = R.randrange(1 << 30); w, q = R.randrange(9, 26), R.randrange(8, 17); wrap(im, W, Hh, lambda b: junk(b, Random(s), x, y, w, q, tones))
    for cx, s in ((168, 1), (704, 1.25), (1216, 1.1)):  # what is left of big machines: head, shoulders, an arm in the air
        y = g - top[cx] - 10; c, hi = '#241a1a', '#5a3a28'; q = Pen(im, cx, y)
        q.p(c, -26 * s, 24 * s, -20 * s, 0, 18 * s, -4 * s, 30 * s, 24 * s); q.l(hi, -20 * s, 0, 18 * s, -4 * s); q.r(c, -8 * s, -16 * s, 17 * s, 16 * s); q.r(hi, -8 * s, -16 * s, 17 * s, 1); q.r('#120c0d', -5 * s, -10 * s, 11 * s, 3 * s)
        q.l(c, 20 * s, 2 * s, 38 * s, -20 * s, 30 * s, -46 * s, w=round(8 * s)); q.l(hi, 17 * s, 0, 34 * s, -20 * s, 27 * s, -46 * s); q.l(c, 30 * s, -46 * s, 22 * s, -58 * s, w=3); q.l(c, 30 * s, -46 * s, 34 * s, -60 * s, w=3)
    return {**save(im, 'fs_hills.png'), 'ground': g}


def cranes():
    """Gantry cranes and stacked boxes just behind the yard."""
    W, Hh, g = 1408, 300, 292; im, _ = new(W, Hh); lamps = []
    c, hi, dk = '#1b1314', '#4a2d20', '#0f0b0c'
    for cx, h, arm in ((210, 250, 230), (940, 214, 280)):
        def crane(b):
            y = g - h
            for sx in (-34, 34):
                b.r(c, cx + sx - 5, y + 40, 10, h - 40); b.r(hi, cx + sx - 5, y + 40, 1, h - 40)
            for v in range(y + 44, g - 30, 34): b.l(c, cx - 30, v, cx + 30, v + 34, w=3); b.l(c, cx + 30, v, cx - 30, v + 34, w=3); b.r(c, cx - 34, v, 68, 4); b.r(hi, cx - 34, v, 68, 1)
            b.r(c, cx - 110, y + 28, 110 + arm, 14); b.r(hi, cx - 110, y + 28, 110 + arm, 1); b.r(dk, cx - 100, y + 34, 90 + arm, 3)
            for u in range(cx - 100, cx + arm, 16): b.l(dk, u, y + 41, u + 8, y + 30, u + 16, y + 41)
            b.p(c, cx - 10, y + 28, cx, y - 12, cx + 10, y + 28); b.l(hi, cx, y - 12, cx + arm - 8, y + 28); b.l(hi, cx, y - 12, cx - 100, y + 28)
            b.r(c, cx - 118, y + 34, 34, 30); b.r(hi, cx - 118, y + 34, 34, 1); b.r(c, cx + 14, y + 42, 26, 22); b.r('#c9803a', cx + 18, y + 48, 14, 6)
        wrap(im, W, Hh, crane); lamps += [[cx, g - h - 14], [cx + arm - 4, g - h + 24]]
    for x, n, w in ((420, 3, 96), (520, 2, 96), (600, 4, 84), (1120, 3, 100), (1230, 2, 90), (30, 2, 80)):
        for k in range(n):
            col = R.choice(['#2e1b15', '#231a1a', '#342014', '#1f1e1e'])
            def box(b): b.r(dk, x, g - 34 * (k + 1), w, 34); b.r(col, x + 1, g - 34 * (k + 1) + 1, w - 2, 32); b.r(mix(col, '#d08a50', .3), x + 1, g - 34 * (k + 1) + 1, w - 2, 1); [b.r(mix(col, K[0], .4), u, g - 34 * (k + 1) + 4, 2, 27) for u in range(x + 6, x + w - 4, 7)]
            wrap(im, W, Hh, box)
    return {**save(im, 'fs_cranes.png'), 'ground': g, 'lamps': lamps}


# ------------------------------------------------------------------ inside: what is seen through the open walls of the halls
def hall(name, far, near, light, seed, kind):
    """Two layers: columns, trusses and machines far off in smoke lit by `light`; darker machinery nearer."""
    R.seed(seed); W, Hh = 1024, 420
    im = Image.new('RGBA', (W, Hh), far[0]); bands(im, 0, Hh, far); b = Pen(im)
    for x in range(40, W, 128):  # columns of light from the roof, columns of steel
        layer = canvas(W, Hh); ImageDraw.Draw(layer).polygon([(x + 30, 0), (x + 66, 0), (x + 20, Hh), (x - 50, Hh)], rgb(light, 12)); im.alpha_composite(layer)
    for x in range(0, W, 128):
        c, hi = mix(far[1], K[0], .35), mix(far[2], light, .25); b.r(c, x, 0, 18, Hh); b.r(hi, x, 0, 1, Hh); b.r(mix(c, K[0], .4), x + 12, 0, 6, Hh)
        for y in (60, 200, 340): b.l(c, x + 18, y, x + 128, y - 44, w=5); b.l(c, x + 18, y - 44, x + 128, y, w=5); b.r(c, x, y - 50, 128, 7); b.r(hi, x, y - 50, 128, 1)
    n = 5
    for i in range(n):
        x = i * W // n + R.randrange(20, 60); c, hi = mix(far[1], K[0], .5), mix(far[2], light, .45)
        if kind == 'furnace':
            y = 250 + R.randrange(-20, 20); b.p(c, x, Hh, x + 14, y, x + 96, y, x + 110, Hh); b.r(c, x + 30, y - 60, 50, 60); b.l(hi, x + 14, y, x + 96, y); b.r(hi, x + 30, y - 60, 1, 60)
            glow(im, x + 55, y + 60, 60, H[3], 70, 6); ell(b, H[2], x + 55, y + 60, 17); ell(b, H[3], x + 55, y + 62, 13); ell(b, H[4], x + 55, y + 64, 8); b.l(H[3], x + 55, y + 78, x + 40, y + 112, x - 6, y + 120, w=3)
        elif kind == 'lab':
            y = 150; drum(b, x, y, 54, 200, mix(A[0], far[1], .45), (.12, .88)); glow(im, x + 27, y + 100, 62, A[2], 40, 6); b.r(A[1], x + 9, y + 34, 36, 130); b.r(A[2], x + 12, y + 60, 14, 100); b.r(A[3], x + 14, y + 70, 3, 80); b.l(c, x + 27, y, x + 27, 0, w=6); b.r(c, x - 14, y + 200, 84, 80)
        else:
            y = 210 + R.randrange(-30, 30); gear(b, x + 40, y, 44, .2 * i, mix(c, far[3], .3), 14); gear(b, x + 100, y + 48, 28, .5, mix(c, far[3], .2), 10); b.r(c, x, y + 60, 130, 200); b.r(hi, x, y + 60, 130, 1); b.r(H[2], x + 16, y + 74, 5, 3); b.r(H[3], x + 60, y + 74, 5, 3)
    a = save(im, f'fs_{name}_far.png')
    im, _ = new(W, Hh); lamps = []; c, hi, dk = near
    def body(b):
        q = Random(seed + 9)
        for x in (90, 470, 800):
            w = q.randrange(110, 170); h = q.randrange(120, 210); y = Hh - h
            b.r(dk, x - 2, y - 2, w + 4, h + 2); b.r(c, x, y, w, h); b.r(hi, x, y, w, 2); b.r(hi, x, y, 1, h)
            for v in range(y + 14, Hh, 30): b.r(dk, x + 8, v, w - 16, 18); b.r(mix(c, hi, .3), x + 8, v, w - 16, 1)
            for u in range(x + 14, x + w - 10, 26): b.r(q.choice([H[2], H[3], A[2] if kind == 'lab' else U[4], dk]), u, y + 6, 5, 3)
            pipe(b, (x + w // 2, y, x + w // 2, y - 60, x + w // 2 + 60, y - 90, x + w // 2 + 60, -10), 13, mix(c, U[1], .5), hi, dk)
        for y in (74, 92): pipe(b, (0, y, W, y), 11 if y == 74 else 6, mix(c, U[1], .4), hi, dk)
        for x in range(0, W, 256): b.r(dk, x + 20, 0, 26, Hh); b.r(c, x + 22, 0, 22, Hh); b.r(hi, x + 22, 0, 2, Hh); [b.r(dk, x + 28, v, 10, 22) for v in range(10, Hh, 40)]
        for x in (300, 700):  # chains with hooks
            for y in range(98, 210, 6): b.r(hi if y // 6 % 2 else dk, x, y, 3, 5)
            b.l(hi, x + 1, 210, x + 1, 218, x + 9, 224, x + 4, 231, x - 3, 226, w=3)
    wrap(im, W, Hh, body)
    for x in (33, 289, 545, 801): lamps.append([x, 40])
    return {'far': a, 'near': {**save(im, f'fs_{name}_near.png'), 'lamps': lamps}}


art = {'sky': sky(), 'smog': smog(), 'plant': plant(), 'hills': hills(), 'cranes': cranes(),
       'works': hall('works', ('#0f0c0c', '#1a1311', '#271a15', '#35221a', '#42291c'), ('#15100f', '#38251c', '#0a0808'), '#e08a48', 41, 'works'),
       'fire': hall('fire', ('#180b08', '#2b100a', '#45180b', '#66250d', '#8a3810'), ('#190e0b', '#5a2814', '#0b0706'), '#ff8a3a', 42, 'furnace'),
       'lab': hall('lab', ('#0a0d10', '#11171b', '#182127', '#1f2c33', '#28383f'), ('#10151a', '#2f454e', '#080a0d'), '#8fdff0', 43, 'lab')}
(OUT / 'backdrop.json').write_text(json.dumps(art, separators=(',', ':')) + '\n')
print('backdrop', list(art))
