#!/usr/bin/env python3
"""Sword slash effect frames from the user's 5 sprite sheets (검격 이펙트 요구사항).

Input  : assets/effects/sword/source/<name>.webp  (originals, never overwritten)
Output : assets/effects/sword/<name>/01.png .. 10.png  +  assets/effects/sword/meta.json
         screenshots/slash-fx-sheet.png  (inspection sheet: every frame on its canvas + pivot)

Each sheet is 5 columns x 2 rows, played left->right on the top row then the bottom row.
Slicing does not trust the exact grid alone: the alpha mask is split into connected
components and each component goes to the cell that holds its centroid, so a stroke or a
particle crossing a cell line stays with its own frame.

Every frame of one sheet keeps its position inside its cell (the artist's anchoring), all
frames share one canvas (union of the frames' bounds relative to their cell) and one scale
factor (the sheet's largest frame matches the target size), so the original size change
from frame to frame is kept: no per-frame normalisation.

Clean-up: alpha below ALPHA_FLOOR is cut (webp fringe noise), isolated specks smaller than
MIN_SPECK source pixels are dropped. Colours and the remaining alpha are kept.
Downscaling is a premultiplied box/area filter at the final size; the game draws with
imageSmoothingEnabled = false at scale 1 (one texel = one world pixel).
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/effects/sword/source')
OUT = os.path.join(ROOT, 'assets/effects/sword')
H = 96  # standing sprite height (rig.json height)
ALPHA_FLOOR = 24
MIN_SPECK = 6

# target size of the sheet's largest frame: ('w'|'h', world px)   (spec section 8)
SHEETS = {
    'slash_01': ('w', round(1.1 * H)),            # 1st hit, horizontal
    'slash_02': ('h', round(1.2 * H)),            # 2nd hit, rising
    'slash_03': ('h', round(1.5 * H)),            # 3rd hit, big downward cut (charge reuses x1.25)
    'slash_charge_impact': ('h', round(1.5 * H)),  # ground shockwave
    'slash_dash': ('w', round(1.5 * H)),          # dash slash
}
# pivot of each sheet in source-cell pixels (x, y relative to the cell's top-left).
# slash_01 / 02 / 03 / dash: the inner end of the crescent where the blade starts the swing
# (bottom-left tail), placed at the sword hand. impact: bottom centre = the ground point.
# Chosen by reading the frames (see screenshots/slash-fx-sheet.png); None = computed below.
PIVOTS = {
    'slash_01': None,
    'slash_02': None,
    'slash_03': None,
    'slash_charge_impact': None,
    'slash_dash': None,
}


def frames_of(sheet: np.ndarray):
    hgt, wid = sheet.shape[:2]
    cw, ch = wid / 5, hgt / 2
    alpha = sheet[..., 3].astype(np.int32)
    mask = alpha >= ALPHA_FLOOR
    lab, n = ndimage.label(mask, structure=np.ones((3, 3)))
    cells = [np.zeros(mask.shape, bool) for _ in range(10)]
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    coms = ndimage.center_of_mass(mask, lab, range(1, n + 1))
    for i, (sz, (cy, cx)) in enumerate(zip(sizes, coms), start=1):
        if sz < MIN_SPECK:
            continue
        col = min(4, int(cx // cw))
        row = min(1, int(cy // ch))
        cells[row * 5 + col] |= lab == i
    out = []
    for k in range(10):
        row, col = divmod(k, 5)
        ox, oy = int(round(col * cw)), int(round(row * ch))
        img = sheet.copy()
        img[~cells[k]] = 0
        out.append((img, ox, oy, cells[k]))
    return out, cw, ch


def bbox(m):
    ys, xs = np.where(m)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def premul_resize(arr: np.ndarray, w: int, h: int) -> np.ndarray:
    f = arr.astype(np.float64) / 255.0
    rgb = f[..., :3] * f[..., 3:4]
    pm = np.concatenate([rgb, f[..., 3:4]], axis=-1)
    ch = [np.asarray(Image.fromarray((pm[..., i] * 65535).astype(np.uint16).astype(np.int32), 'I').resize((w, h), Image.BOX), np.float64) / 65535 for i in range(4)]
    pm = np.stack(ch, axis=-1)
    a = pm[..., 3:4]
    rgb = np.where(a > 1e-4, pm[..., :3] / np.maximum(a, 1e-4), 0)
    out = np.concatenate([rgb, a], axis=-1)
    out = np.clip(np.round(out * 255), 0, 255).astype(np.uint8)
    out[out[..., 3] < 10] = 0  # resampling fringe
    return out


def main():
    meta = {'fps': 60, 'frames': 10, 'sheets': {}}
    gallery = []
    for name, (axis, target) in SHEETS.items():
        sheet = np.array(Image.open(os.path.join(SRC, f'{name}.webp')).convert('RGBA'))
        frames, cw, ch = frames_of(sheet)
        # union of the frames' bounds, relative to the cell origin
        x0 = y0 = 1e9
        x1 = y1 = -1e9
        fb = []
        for img, ox, oy, m in frames:
            if not m.any():
                fb.append(None)
                continue
            a, b, c, d = bbox(m)
            fb.append((a - ox, b - oy, c - ox, d - oy))
            x0, y0, x1, y1 = min(x0, a - ox), min(y0, b - oy), max(x1, c - ox), max(y1, d - oy)
        # largest frame decides the scale
        dims = [(f[2] - f[0], f[3] - f[1]) for f in fb if f]
        big = max(d[0 if axis == 'w' else 1] for d in dims)
        scale = target / big
        cwid, chgt = int(x1 - x0), int(y1 - y0)
        ow, oh = max(1, round(cwid * scale)), max(1, round(chgt * scale))
        os.makedirs(os.path.join(OUT, name), exist_ok=True)
        tiles = []
        for k, (img, ox, oy, m) in enumerate(frames):
            canvas = np.zeros((chgt, cwid, 4), np.uint8)
            sx0, sy0 = int(ox + x0), int(oy + y0)
            src = img[max(0, sy0):sy0 + chgt, max(0, sx0):sx0 + cwid]
            dx, dy = max(0, -sx0), max(0, -sy0)
            canvas[dy:dy + src.shape[0], dx:dx + src.shape[1]] = src
            small = premul_resize(canvas, ow, oh)
            Image.fromarray(small, 'RGBA').save(os.path.join(OUT, name, f'{k + 1:02d}.png'))
            tiles.append(small)
        # pivot (canvas px at output scale)
        allm = np.zeros((oh, ow), bool)
        for t in tiles:
            allm |= t[..., 3] > 40
        if PIVOTS[name] is not None:
            px, py = PIVOTS[name]
            pivot = [round((px - x0) * scale, 1), round((py - y0) * scale, 1)]
        elif name == 'slash_charge_impact':
            ys, xs = np.where(tiles[5][..., 3] > 40)
            pivot = [round(float((xs.min() + xs.max()) / 2), 1), float(ys.max())]
        else:
            # leftmost painted column of the largest frame, at its average row: the tail of the crescent
            biggest = int(np.argmax([(t[..., 3] > 40).sum() for t in tiles]))
            ys, xs = np.where(tiles[biggest][..., 3] > 40)
            lx = xs.min()
            sel = xs <= lx + 3
            pivot = [float(lx), round(float(ys[sel].mean()), 1)]
        meta['sheets'][name] = {
            'w': ow, 'h': oh, 'pivot': pivot, 'sourceScale': round(scale, 5),
            'frameBounds': [[int(v) for v in np.array(bbox(t[..., 3] > 0)) ] if (t[..., 3] > 0).any() else None for t in tiles],
        }
        gallery.append((name, tiles, pivot))
        print(f'{name}: canvas {ow}x{oh} scale {scale:.4f} pivot {pivot}')
    with open(os.path.join(OUT, 'meta.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    # inspection sheet: 3x zoom, checkerboard, pivot cross
    z = 3
    rows = []
    for name, tiles, pivot in gallery:
        h, w = tiles[0].shape[:2]
        row = Image.new('RGBA', ((w + 4) * 10 * z, (h + 4) * z), (40, 40, 52, 255))
        for k, t in enumerate(tiles):
            bg = Image.new('RGBA', (w, h), (70, 70, 86, 255))
            bg.alpha_composite(Image.fromarray(t, 'RGBA'))
            px, py = int(pivot[0]), int(pivot[1])
            arr = np.array(bg)
            arr[max(0, py):py + 1, max(0, px - 3):px + 4] = (0, 255, 120, 255)
            arr[max(0, py - 3):py + 4, max(0, px):px + 1] = (0, 255, 120, 255)
            bg = Image.fromarray(arr).resize((w * z, h * z), Image.NEAREST)
            row.paste(bg, ((w + 4) * k * z, 2 * z))
        rows.append(row)
    W = max(r.width for r in rows)
    out = Image.new('RGBA', (W, sum(r.height for r in rows)), (30, 30, 40, 255))
    y = 0
    for r in rows:
        out.paste(r, (0, y))
        y += r.height
    os.makedirs(os.path.join(ROOT, 'screenshots'), exist_ok=True)
    out.save(os.path.join(ROOT, 'screenshots/slash-fx-sheet.png'))


if __name__ == '__main__':
    sys.exit(main())
