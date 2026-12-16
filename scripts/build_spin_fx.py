#!/usr/bin/env python3
"""Spin slash resources from the user's two images (공중 회전 베기 요구사항).

Input  : assets/effects/spin/source/spin_body.webp   (the curled-up spinning heroine, one image)
         assets/effects/spin/source/spin_slash.webp  (5 x 2 sheet, 10 frames, the same dot in the middle)
Output : assets/effects/spin/body.png, assets/effects/spin/slash/01..10.png, assets/effects/spin/meta.json
         screenshots/spin-fx-sheet.png (inspection: every frame with its centre cross)

Alignment: every frame is centred on the heroine dot inside it (measured BEFORE the dot is erased),
not on the slash's bounding box, so the slash never jumps between frames. All frames share one square
canvas whose centre is the dot centre, and one scale (the largest frame's slash = SLASH_DIAMETER).
The dot is erased from the slash frames (the body sprite is drawn separately): fully inside
ERASE_IN, and in the glow band up to ERASE_OUT the dot's own glow (radial alpha profile of the dot
measured on the cleanest frame) is taken out of the alpha, so arcs crossing that band stay.
The body image: isolated specks removed, cropped square around its disc centre, scaled so its
disc has the same size as the dot in the sheet. Colours and alpha are otherwise kept.
"""
import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/effects/spin/source')
OUT = os.path.join(ROOT, 'assets/effects/spin')
H = 96
SLASH_DIAMETER = round(1.5 * H)  # SPIN_EFFECT_SIZE_MULTIPLIER 1.5 x standing height
MIN_SPECK = 8
# body ball size vs the sheet's centre dot (user request: "주인공 원의 크기를 조금 더 키워도"): 1.25x -> 72 px
BODY_SIZE_MUL = 1.25


def disc_centre(rgba, guess, radius):
    """Centre of the dot's disc: alpha-weighted centroid of its solid body near `guess` (2 passes)."""
    a = rgba[..., 3].astype(float)
    h, w = a.shape
    yy, xx = np.mgrid[0:h, 0:w]
    cx, cy = guess
    for _ in range(3):
        m = (np.hypot(xx - cx, yy - cy) < radius) & (a > 200)
        cx, cy = float((xx[m] * a[m]).sum() / a[m].sum()), float((yy[m] * a[m]).sum() / a[m].sum())
    return cx, cy


def blue_mid(rgba, box):
    x0, y0, x1, y1 = box
    sub = rgba[y0:y1, x0:x1].astype(int)
    r, b, al = sub[..., 0], sub[..., 2], sub[..., 3]
    ys, xs = np.where((b > r + 30) & (b > 100) & (al > 120))
    return ((xs.min() + xs.max()) / 2 + x0, (ys.min() + ys.max()) / 2 + y0)


def radial(a, cx, cy, rmax):
    h, w = a.shape
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.hypot(xx - cx, yy - cy)
    prof = np.zeros(rmax + 1)
    for R in range(rmax + 1):
        m = (r >= R) & (r < R + 1)
        prof[R] = a[m].mean() / 255 if m.any() else 0
    return prof


def premul_resize(arr, w, h):
    f = arr.astype(np.float64) / 255.0
    pm = np.concatenate([f[..., :3] * f[..., 3:4], f[..., 3:4]], axis=-1)
    ch = [np.asarray(Image.fromarray((pm[..., i] * 65535).astype(np.int32), 'I').resize((w, h), Image.BOX), np.float64) / 65535 for i in range(4)]
    pm = np.stack(ch, axis=-1)
    a = pm[..., 3:4]
    rgb = np.where(a > 1e-4, pm[..., :3] / np.maximum(a, 1e-4), 0)
    out = np.clip(np.round(np.concatenate([rgb, a], axis=-1) * 255), 0, 255).astype(np.uint8)
    out[out[..., 3] < 8] = 0
    return out


def drop_specks(rgba, floor=24):
    m = rgba[..., 3] >= floor
    lab, n = ndimage.label(m, structure=np.ones((3, 3)))
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= MIN_SPECK])
    out = rgba.copy()
    out[~keep & m] = 0
    out[out[..., 3] < 6] = 0  # faint webp fringe
    return out


def main():
    sheet = np.array(Image.open(os.path.join(SRC, 'spin_slash.webp')).convert('RGBA'))
    hh, ww = sheet.shape[:2]
    cw, ch = ww / 5, hh / 2
    # 1) dot centre of each frame (before erasing)
    centres = []
    for k in range(10):
        row, col = divmod(k, 5)
        box = (int(col * cw), int(row * ch), int((col + 1) * cw), int((row + 1) * ch))
        centres.append(disc_centre(sheet, blue_mid(sheet, box), 56))
    # 2) the dot's own radial alpha profile: frame 10 (almost no slash left), median over angle
    a = sheet[..., 3].astype(float)
    c10 = centres[9]
    prof = radial(a, c10[0], c10[1], 110)
    ERASE_IN = int(np.argmax(prof < 0.75))           # solid body ends
    ERASE_OUT = int(np.argmax(prof < 0.03)) + 4      # glow ends
    # 3) per frame: cut a cell, erase the dot, keep the arcs
    half = int(min(cw, ch) // 2) + 40
    frames = []
    for k, (cx, cy) in enumerate(centres):
        row, col = divmod(k, 5)
        x0, y0 = int(round(cx)) - half, int(round(cy)) - half
        canvas = np.zeros((2 * half, 2 * half, 4), np.uint8)
        # only pixels that belong to this cell's area (neighbour frames are > half away from this dot)
        sx0, sy0 = max(0, x0), max(0, y0)
        sx1, sy1 = min(ww, x0 + 2 * half), min(hh, y0 + 2 * half)
        canvas[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0] = sheet[sy0:sy1, sx0:sx1]
        # pixels closer to another frame's dot than to this one belong to that frame
        yy, xx = np.mgrid[0:2 * half, 0:2 * half]
        wx, wy = xx + x0, yy + y0
        mine = np.ones(xx.shape, bool)
        dself = np.hypot(wx - cx, (wy - cy) * 1.0)
        for j, (ox, oy) in enumerate(centres):
            if j != k:
                mine &= np.hypot(wx - ox, wy - oy) > dself
        # the cell rectangle also bounds it (rows are separated)
        cell = (wx >= col * cw - 30) & (wx < (col + 1) * cw + 30) & (wy >= row * ch - 4) & (wy < (row + 1) * ch + 4)
        canvas[~(mine & cell)] = 0
        r = np.hypot(xx - (cx - x0), yy - (cy - y0))
        al = canvas[..., 3].astype(float) / 255
        dot = np.interp(r, np.arange(len(prof)), prof * 1.5, right=0)
        rest = np.clip((al - dot) / np.maximum(1e-3, 1 - np.minimum(dot, 0.999)), 0, 1)
        rest[r < ERASE_IN] = 0
        rest[r > ERASE_OUT] = al[r > ERASE_OUT]
        canvas[..., 3] = np.round(rest * 255).astype(np.uint8)
        frames.append(drop_specks(canvas))
    # 4) common scale: the largest slash (alpha > 40) = SLASH_DIAMETER, centred on the dot
    ext = 0
    for f in frames:
        ys, xs = np.where(f[..., 3] > 40)
        if len(xs):
            ext = max(ext, xs.max() - xs.min(), ys.max() - ys.min())
    scale = SLASH_DIAMETER / ext
    # crop the shared canvas to the union of all frames (square, centred on the dot)
    rmax = 0
    for f in frames:
        ys, xs = np.where(f[..., 3] > 8)
        if len(xs):
            rmax = max(rmax, abs(xs - half).max(), abs(ys - half).max())
    rmax = min(half, int(rmax) + 2)
    side = max(1, round(2 * rmax * scale))
    if side % 2:
        side += 1
    os.makedirs(os.path.join(OUT, 'slash'), exist_ok=True)
    small = []
    for k, f in enumerate(frames):
        crop = f[half - rmax:half + rmax, half - rmax:half + rmax]
        s = premul_resize(crop, side, side)
        Image.fromarray(s, 'RGBA').save(os.path.join(OUT, 'slash', f'{k + 1:02d}.png'))
        small.append(s)
    dot_r_sheet = ERASE_IN
    # 5) body sprite
    body = np.array(Image.open(os.path.join(SRC, 'spin_body.webp')).convert('RGBA'))
    body = drop_specks(body, 24)
    bys, bxs = np.where(body[..., 3] > 0)
    bc = disc_centre(body, blue_mid(body, (bxs.min(), bys.min(), bxs.max() + 1, bys.max() + 1)), 140)
    bprof = radial(body[..., 3].astype(float), bc[0], bc[1], 200)
    body_r = int(np.argmax(bprof < 0.75))  # same definition as the sheet dot's solid body
    bscale = (dot_r_sheet * scale) / body_r * BODY_SIZE_MUL
    br = int(max(abs(bxs - bc[0]).max(), abs(bys - bc[1]).max())) + 2
    bx0, by0 = int(round(bc[0])) - br, int(round(bc[1])) - br
    bcrop = np.zeros((2 * br, 2 * br, 4), np.uint8)
    sy0, sx0 = max(0, by0), max(0, bx0)
    sub = body[sy0:by0 + 2 * br, sx0:bx0 + 2 * br]
    bcrop[sy0 - by0:sy0 - by0 + sub.shape[0], sx0 - bx0:sx0 - bx0 + sub.shape[1]] = sub
    bside = max(2, round(2 * br * bscale))
    if bside % 2:
        bside += 1
    bsmall = premul_resize(bcrop, bside, bside)
    Image.fromarray(bsmall, 'RGBA').save(os.path.join(OUT, 'body.png'))
    meta = {
        'fps': 60, 'frames': 10, 'slashSize': side, 'bodySize': bside,
        'slashDiameter': SLASH_DIAMETER, 'scale': round(scale, 5), 'bodyScale': round(bscale, 5), 'bodySizeMul': BODY_SIZE_MUL,
        'dotCentresSource': [[round(x, 1), round(y, 1)] for x, y in centres],
        'eraseRadiusSource': [ERASE_IN, ERASE_OUT],
        'frameBounds': [[int(v) for v in (lambda m: (np.where(m)[1].min(), np.where(m)[0].min(), np.where(m)[1].max() + 1, np.where(m)[0].max() + 1))(s[..., 3] > 0)] if (s[..., 3] > 0).any() else None for s in small],
    }
    with open(os.path.join(OUT, 'meta.json'), 'w') as fh:
        json.dump(meta, fh, indent=1)
    # inspection sheet (3x): slash frames with the body drawn in the centre and alone
    z = 3
    tile = side + 4
    img = Image.new('RGBA', (tile * 11 * z, tile * 2 * z), (40, 40, 52, 255))
    for k, s in enumerate(small + [None]):
        for rowi, with_body in enumerate((False, True)):
            bg = Image.new('RGBA', (side, side), (60, 58, 80, 255))
            if s is not None:
                bg.alpha_composite(Image.fromarray(s, 'RGBA'))
            if with_body or s is None:
                b = Image.fromarray(bsmall, 'RGBA')
                bg.alpha_composite(b, ((side - bside) // 2, (side - bside) // 2))
            arr = np.array(bg)
            c = side // 2
            arr[c, c - 4:c + 5] = (0, 255, 120, 255)
            arr[c - 4:c + 5, c] = (0, 255, 120, 255)
            img.paste(Image.fromarray(arr).resize((side * z, side * z), Image.NEAREST), (k * tile * z, rowi * tile * z))
    os.makedirs(os.path.join(ROOT, 'screenshots'), exist_ok=True)
    img.save(os.path.join(ROOT, 'screenshots/spin-fx-sheet.png'))
    print('dot centres', [(round(x), round(y)) for x, y in centres])
    print('erase', ERASE_IN, ERASE_OUT, 'slash canvas', side, 'scale', round(scale, 4), 'body', bside, 'bodyScale', round(bscale, 4), 'body_r', body_r, 'dot_r', dot_r_sheet)


if __name__ == '__main__':
    main()
