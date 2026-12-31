#!/usr/bin/env python3
"""
Victor Cross's standing illustration: the user's six pictures in assets/portraits/victor_cross/source (never written
to) -> the body, one head base, and eyes / nose / mouth (and sweat, blush) of five expressions with their places.

    python3 scripts/build_victor_standing.py            # assets + portrait_config.json, expression_config.json, alignment.json
    python3 scripts/check_victor_standing.py [outDir]   # previews and the pixel checks

No face is drawn or generated here. `head_default` is the base of every expression: hair, ear, earring, jaw, neck and
outline come from it alone. The other four are laid over it by what they share (hair line, ear, earring, neck: matched
points; the outline of the face: row by row), their skin tone is matched, and only what lies inside FACE is taken.
All masks are in px of head_default (1297 x 1213); the shipped files are 2/3 of that.
"""
import json
import shutil
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from standing_parts import load, over, poly, spline, spread, u8

ROOT = Path(__file__).resolve().parents[1] / 'assets/portraits/victor_cross'
SRC = ROOT / 'source'
ERA = 'present'
PICTURES = {'default': 'head_default', 'serious': 'head_serious', 'exhausted': 'head_exhausted', 'lecherous': 'head_lecherous', 'surprised': 'head_surprised'}
W, H = 1296, 1212          # the last row and column of the base are empty
K = 2 / 3                  # shipped px per px of head_default

# ------------------------------------------------------------------ masks
# What an expression may change: forehead, brows, glasses, nose, cheek lines, mouth. It stays inside the hair line, the
# ear, the jaw and (below the glasses) the outline of the face; only the glasses themselves reach over the outline.
FACE = [(326, 306), (600, 300), (628, 330), (660, 362), (698, 388), (704, 412), (706, 478), (712, 540), (704, 640), (694, 720), (672, 800),
        (612, 868), (572, 858), (520, 826), (440, 820), (392, 836), (374, 838), (364, 812), (346, 756), (330, 704), (306, 640), (304, 628), (262, 628),
        (212, 570), (212, 480), (246, 440), (276, 412), (290, 380), (300, 350)]
NOSE = [(362, 520), (410, 503), (446, 560), (480, 606), (486, 642), (446, 676), (424, 702), (396, 710), (350, 676), (332, 640), (346, 600)]
# below this line it is the mouth with its lines in the cheeks
LIPS = [(200, 662), (340, 672), (396, 706), (440, 676), (490, 634), (530, 606), (596, 590), (760, 590), (760, 900), (200, 900)]
DROPS = {'exhausted': [(544, 311, 566, 344), (510, 356, 531, 389), (710, 495, 732, 538)],
         'surprised': [(545, 301, 568, 335), (519, 329, 541, 363), (710, 497, 732, 538)]}
BLUSH = [[(486, 618), (490, 580), (560, 556), (630, 512), (694, 506), (698, 560), (672, 596), (590, 598), (540, 618), (500, 634)], [(284, 590), (362, 580), (350, 640), (350, 684), (326, 700), (300, 650)]]


def soft(m, r):
    """A mask that fades to the inside only: 0 on its old border, 1 from `r` px on."""
    d = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5)
    k = np.clip(d / r, 0, 1)
    return k * k * (3 - 2 * k)


# ------------------------------------------------------------------ alignment
def flat(a):
    k = a[..., 3:] / 255
    return a[..., :3] * k + 128 * (1 - k)


def outline(a, y):
    r = np.flatnonzero(a[int(y), :, 3] > 128)
    return r[0] if len(r) else None


def align(d, a):
    """The picture `a` on the canvas of the default `d`: one affine move, then the small rest by the shared marks."""
    d, a = d.astype(np.float32), a.astype(np.float32)
    sift = cv2.SIFT_create(6000)
    grey = lambda x: cv2.cvtColor(flat(x).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    k0, f0 = sift.detectAndCompute(grey(d), None)
    k, f = sift.detectAndCompute(grey(a), None)
    m = [x for x, y in cv2.BFMatcher().knnMatch(f0, f, k=2) if x.distance < .78 * y.distance]
    p, q = np.float64([k0[x.queryIdx].pt for x in m]), np.float64([k[x.trainIdx].pt for x in m])
    keep = ~((p[:, 0] < 610) & (p[:, 1] > 330) & (p[:, 1] < 860))   # never by eyes, nose or mouth: they are what differs
    p, q = p[keep], q[keep]
    cv2.setRNGSeed(1)
    M, _ = cv2.estimateAffine2D(p, q, method=cv2.RANSAC, ransacReprojThreshold=5)
    e = q - (p @ M[:, :2].T + M[:, 2])
    ok = np.hypot(*e.T) < 14
    p, e = p[ok], e[ok]
    h, w = d.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float64)

    def field(p, e, sigma, prior):
        S = np.zeros((h // 4 + 1, w // 4 + 1, 3))
        for (x, y), (u, v) in zip(p, e): S[int(y) // 4, int(x) // 4] += (u, v, 1)
        S = cv2.GaussianBlur(S, (0, 0), sigma / 4, borderType=cv2.BORDER_CONSTANT) * (2 * np.pi * (sigma / 4) ** 2)
        return cv2.resize(S[..., :2] / (S[..., 2:] + prior), (w, h), interpolation=cv2.INTER_CUBIC)

    F = field(p, e, 60, .3)
    r = np.hypot(*(e - F[p[:, 1].astype(int), p[:, 0].astype(int)]).T)
    F = field(p[r < 4], e[r < 4], 45, .3)
    pre = a.copy(); pre[..., :3] *= pre[..., 3:] / 255

    def warp(F):
        o = cv2.remap(pre, (xx * M[0, 0] + yy * M[0, 1] + M[0, 2] + F[..., 0]).astype(np.float32), (xx * M[1, 0] + yy * M[1, 1] + M[1, 2] + F[..., 1]).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
        al = np.clip(o[..., 3:], 0, 255)
        o[..., :3] = np.clip(o[..., :3] / np.maximum(al / 255, 1e-3), 0, 255); o[..., 3:] = al
        return o

    for _ in range(3):
        o, pp, ee = warp(F), [], []
        for y in [*range(340, 440, 6), *range(626, 935, 6)]:
            b, c = outline(d, y), outline(o, y)
            if b is not None and c is not None and abs(b - c) < 40: pp.append((b, y)); ee.append((c - b, 0))
        F = F + field(np.float64(pp), np.float64(ee), 26, .4)
    off = lambda x, y: [round(float(v), 1) for v in F[y, x]]
    note = {'affine': np.round(M, 4).tolist(), 'marks': int((r < 4).sum()), 'medianErrorPx': round(float(np.median(r[r < 4])), 2),
            'warpPx': {'hairLine': off(640, 340), 'glassesHinge': off(640, 455), 'noseTip': off(345, 635), 'ear': off(840, 520), 'earring': off(845, 645), 'chin': off(400, 930)}}
    return warp(F).astype(np.float64), note


# ------------------------------------------------------------------ expressions
def matte(C, B, m, lo=5, hi=26):
    """What was laid over B to give C, inside m."""
    d = np.abs(C - B).max(-1)
    t = np.clip((d - lo) / (hi - lo), 0, 1) * m
    a = np.clip(np.maximum(((B - C) / np.maximum(B, 1)).max(-1), ((C - B) / np.maximum(255 - B, 1)).max(-1)), .02, 1)
    return np.dstack([np.clip(B + (C - B) / a[..., None], 0, 255), np.where(t > 0, a * t, 0) * 255])


def express(name, d, serious):
    """The aligned picture without its sweat or blush, and those as layers of their own."""
    extra, note = {}, {'affine': [[1, 0, 0], [0, 1, 0]]}
    if name == 'default': return d.copy(), extra, note
    o, note = align(d, load(SRC / f'{PICTURES[name]}.webp')[:H, :W])
    skin = lambda a: np.median(a[720:850, 600:690].reshape(-1, 4)[:, :3], 0)   # the plain cheek
    tone = skin(d) / skin(o)
    plain = (np.abs(o[..., :3] - skin(o)).max(-1) < 60) & (o[..., 0] > 150)        # skin only: gold, lenses, teeth stay
    k = cv2.GaussianBlur(plain.astype(np.float64), (0, 0), 1)[..., None]
    o[..., :3] = np.clip(o[..., :3] * (1 + (tone - 1) * k), 0, 255)
    note['skinTone'] = [round(float(v), 3) for v in tone]
    if name in DROPS:
        m = np.zeros((H, W), np.uint8)
        for x0, y0, x1, y1 in DROPS[name]:
            box = o[y0:y1, x0:x1, :3]; far = np.abs(box - np.median(box.reshape(-1, 3), 0)).max(-1) > 16
            m[y0:y1, x0:x1] |= far.astype(np.uint8)
        m = cv2.dilate(m, np.ones((5, 5), np.uint8))
        clean = cv2.inpaint(u8(o[..., :3]), m, 6, cv2.INPAINT_TELEA).astype(np.float64)
        extra['sweat'] = matte(o[..., :3], clean, soft(cv2.dilate(m, np.ones((5, 5), np.uint8)), 3))
        o[..., :3] = clean
    if name == 'lecherous':
        m = soft(poly((H, W), *BLUSH), 7)
        free = 1 - (np.minimum(o[..., 0], serious[..., 0]) < 90).astype(np.float64)  # not the glasses, not the outline
        free = cv2.erode(free, np.ones((5, 5)))
        m = m * cv2.GaussianBlur(free, (0, 0), 1.2)
        clean = o[..., :3] * (1 - m[..., None]) + serious[..., :3] * m[..., None]
        extra['blush'] = matte(o[..., :3], clean, (m > 0).astype(np.float64), 0, .5)
        o[..., :3] = clean
    return o, extra, note


def cut(o, extra):
    """Eyes, nose and mouth of one picture. They overlap, and all show the same picture, so there is no seam between them."""
    face = soft(poly((H, W), FACE), 7)
    grow = lambda m, r: cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
    nose, lips = poly((H, W), NOSE), poly((H, W), LIPS)
    eyes = grow(((nose < .5) & (lips < .5)).astype(np.float64), 9)
    masks = {'eyes': soft(eyes, 4) * face, 'mouth': soft(grow(np.where(nose > .5, 0, lips), 5), 5) * face, 'nose': soft(grow(nose, 3), 5) * face}
    out = {n: np.dstack([o[..., :3], o[..., 3] * m]) for n, m in masks.items()}
    return {**out, **extra}


def base_head(d, alphas):
    """The default head without eyes, nose and mouth: plain skin of the same picture, and no more outline than every expression covers."""
    out = d.copy()
    hole = cv2.erode(poly((H, W), FACE), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (23, 23)))
    rgb = d[..., :3]
    plain = ((np.abs(rgb - (194, 119, 80)).max(-1) < 20) & (d[..., 3] > 250)).astype(np.float64)
    plain = cv2.erode(plain, np.ones((5, 5)))
    k = cv2.GaussianBlur(hole, (0, 0), 1)[..., None]
    out[..., :3] = rgb * (1 - k) + spread(rgb, plain, (6, 20, 60)) * k
    least = np.min([a for a in alphas], 0) / 255
    inner = cv2.erode(least, np.ones((7, 7)))
    ink = np.clip(inner - cv2.erode(inner, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))), 0, 1)[..., None] * k
    out[..., :3] = out[..., :3] * (1 - ink) + np.array((20, 14, 16.)) * ink
    out[..., 3] = d[..., 3] * (1 - k[..., 0]) + inner * 255 * k[..., 0]
    return out


# ------------------------------------------------------------------ neck and body
S = 0.25                                             # px of body_original per px of head_default
PIT_HEAD, PIT_BODY = (545, 1186), (489, 112)         # the pit of the throat in both
BODY_K, BODY_CUT = 2, 900                            # the body is shipped at twice its size, down to where the dialogue box covers it
# the opening of his shirt: the neck shows inside it and nowhere over the collar (px of body_original)
OPENING = [(380, -300), (470, 36), (467, 62), (465, 86), (468, 130), (474, 170), (560, 170), (556, 122), (553, 104), (556, 84), (571, 70), (583, 48), (587, 44), (588, 39), (600, 38), (612, 34), (640, -300)]


def neck(base):
    """The neck of the head ends inside the collar and fades into the skin of the throat."""
    out = base.copy()
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
    bx, by = (xx - PIT_HEAD[0]) * S + PIT_BODY[0], (yy - PIT_HEAD[1]) * S + PIT_BODY[1]
    m = poly((H, W), [((x - PIT_BODY[0]) / S + PIT_HEAD[0], (y - PIT_BODY[1]) / S + PIT_HEAD[1]) for x, y in OPENING])
    m = cv2.GaussianBlur(m, (0, 0), 1.2)
    # the head itself (chin, jaw, hair, ear) lies over the collar
    head = poly((H, W), [(0, 0), (1296, 0), (1296, 700), (938, 700), (930, 690), (806, 800), (560, 920), (400, 956), (340, 950), (0, 900)])
    m = np.maximum(m, head)
    # the dark line the picture closes its neck with is not part of him
    solid = cv2.erode(np.pad((base[..., 3] > 128).astype(np.uint8), 1), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)), iterations=1)[1:-1, 1:-1]
    rim = cv2.distanceTransform(solid, cv2.DIST_L2, 5)
    end = np.interp(xx[0], [340, 545, 760, 1040], [1098, 1186, 1118, 962])           # that line, from corner to corner
    low = np.clip((end[None] - yy) / 40, 0, 1)
    out[..., 3] *= m * np.where(yy > 940, low * low * (3 - 2 * low), 1)
    return out


def body():
    """The body with its own neck taken down to the collar: the head brings the neck, and there is only one."""
    b = load(SRC / 'body_original.webp')
    h, w = b.shape[:2]
    stump = poly((h, w), [(470, 0), (596, 0), (596, 30), (574, 52), (560, 82), (556, 92), (478, 92), (466, 84), (470, 44)])
    skin = (b[..., 0] - b[..., 2] > 34) & (b[..., 0] > 60)
    near = cv2.dilate((skin & (stump > .5)).astype(np.uint8), np.ones((7, 7), np.uint8))
    yy = np.mgrid[0:h, 0:w][0]
    keep = 1 - np.clip((78 - yy) / 6, 0, 1) * near * (stump > 0)
    b[..., 3] *= keep
    a = b[:BODY_CUT].astype(np.float32); a[..., :3] *= a[..., 3:] / 255
    a = cv2.resize(a, None, fx=BODY_K, fy=BODY_K, interpolation=cv2.INTER_LANCZOS4)
    al = np.clip(a[..., 3:], 0, 255); a[..., :3] = np.clip(a[..., :3] / np.maximum(al / 255, 1e-3), 0, 255); a[..., 3:] = al
    return a


# ------------------------------------------------------------------ out
def small(a):
    a = a.astype(np.float32).copy(); a[..., :3] *= a[..., 3:] / 255
    a = cv2.resize(a, (round(W * K), round(H * K)), interpolation=cv2.INTER_AREA)
    al = a[..., 3:].copy(); a[..., :3] = a[..., :3] / np.maximum(al / 255, 1e-3); a[al[..., 0] < 1] = 0
    return a


def save(path, a):
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(u8(a), 'RGBA').save(path, optimize=True)


Z = {'eyes': 1, 'mouth': 2, 'nose': 3, 'blush': 4, 'sweat': 5}


def work(name):
    d = load(SRC / 'head_default.webp')[:H, :W]
    s = align(d, load(SRC / 'head_serious.webp')[:H, :W])[0] if name == 'lecherous' else None
    o, extra, note = express(name, d, s)
    parts = {}
    for n, p in cut(o, extra).items():
        q = small(p); ys, xs = np.nonzero(q[..., 3] >= 1)
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        parts[n] = (int(x0), int(y0), q[y0:y1, x0:x1])
    return name, o[..., 3], parts, note


def main():
    for old in (ROOT / 'expressions', ROOT / ERA): shutil.rmtree(old, ignore_errors=True)
    with ProcessPoolExecutor(4) as pool: done = list(pool.map(work, PICTURES))
    d = load(SRC / 'head_default.webp')[:H, :W]
    save(ROOT / ERA / 'head_base.png', small(neck(base_head(d, [a for _, a, _, _ in done]))))
    b = body(); save(ROOT / 'body.png', b)
    config, notes = {}, {}
    for name, _, parts, note in done:
        config[name] = []
        for n, (x, y, q) in sorted(parts.items(), key=lambda t: Z[t[0]]):
            file = f'{ERA}/expressions/{name}/{n}.png'
            save(ROOT / file, q)
            config[name].append({'part': n, 'file': file, 'x': x, 'y': y, 'w': q.shape[1], 'h': q.shape[0], 'z': Z[n], 'visible': True})
        notes[name] = {'source': f'source/{PICTURES[name]}.webp', **note}
    rows = ',\n'.join(f'  "{n}": [\n' + ',\n'.join('    ' + json.dumps(p) for p in ps) + '\n  ]' for n, ps in config.items())
    (ROOT / ERA / 'expression_config.json').write_text('{\n' + rows + '\n}\n')
    (ROOT / 'alignment.json').write_text(json.dumps({'canvas': [W, H], 'shippedScale': round(K, 4), 'headToBody': S, 'pitOfThroat': {'head': PIT_HEAD, 'body': PIT_BODY}, 'expressions': notes}, indent=1) + '\n')
    joint = lambda p, k: [round(p[0] * k, 2), round(p[1] * k, 2)]
    (ROOT / 'portrait_config.json').write_text(json.dumps({
        'system': 'standing', 'id': 'victor_cross', 'displayName': '빅터',
        'bodies': {'default': {'file': 'body.png', 'width': b.shape[1], 'height': b.shape[0], 'neck': joint(PIT_BODY, BODY_K)}}, 'defaultBody': 'default',
        'eras': {ERA: {'base': f'{ERA}/head_base.png', 'width': round(W * K), 'height': round(H * K), 'neck': joint(PIT_HEAD, K), 'scale': round(S * BODY_K / K, 6), 'defaultExpression': 'default'}}, 'defaultEra': ERA,
        'facing': 'left', 'screen': {'side': 'right', 'scale': .74, 'x': 672, 'hairTop': 18, 'cut': 1},
        'breath': {'enabled': True, 'amplitude': 2.8, 'inhale': 1.5, 'hold': .2, 'exhale': 1.7, 'rest': .4, 'variation': .06},
        'fade': {'enabled': True, 'seconds': .25},
    }, indent=2, ensure_ascii=False) + '\n')
    for f in sorted(ROOT.rglob('*.png')):
        if 'preview' not in f.parts: print(f.relative_to(ROOT), f.stat().st_size // 1024, 'KB')


if __name__ == '__main__': main()
