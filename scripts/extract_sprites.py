#!/usr/bin/env python3
"""
Protagonist sprite preprocessing (stage 1).

LEGACY: built the parts from the first separated sheet. The current parts come from
scripts/build_from_reference.py; running this script would overwrite them.

Reads the ORIGINAL sheet (never modified):
  assets/characters/protagonist/source/original_sprite_sheet.webp
and writes one transparent PNG per part to
  assets/characters/protagonist/parts/
plus parts/manifest.json (size of every part) and a review contact sheet.

Pipeline (same for every part, so all parts share one pixel scale):
  1. alpha threshold (>= 128): drops the faint semi-transparent haze / fringe
  2. palette quantisation of the whole sheet (median cut) -> no anti-aliased
     in-between colours; the pink jacket / pink eyes / black outline / boots
     each keep their own palette entries
  3. uniform reduction by CELL source pixels per game pixel: a cell is opaque
     when enough of it is covered; its colour is the most frequent palette
     colour in the cell (no blending = nearest-neighbour style, crisp pixels)
  4. trim empty borders
  5. manual, documented fixes (EDITS): ponytail split into 3 joints, sleeves
     removed from the jacket bodies, jacket tails split off, neck split off
Run:  python3 scripts/extract_sprites.py
Requires Pillow, numpy, scipy.
"""
from __future__ import annotations

import json
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/characters/protagonist/source/original_sprite_sheet.webp')
OUT = os.path.join(ROOT, 'assets/characters/protagonist/parts')

# Source pixels per game pixel. Chosen so the assembled standing figure is 64px tall
# (see rig.json / tests). Every part uses this same value.
CELL = 11.6
ALPHA_MIN = 128
COVER = 0.42  # cell coverage needed to be opaque

# Source boxes (sheet pixels, x0 y0 x1 y1), found by connected-component analysis.
BOXES: dict[str, tuple[int, int, int, int]] = {
    'ponytail_full': (97, 55, 270, 402),
    'ponytail_alt_strand': (268, 100, 382, 376),
    'ponytail_alt_upper': (408, 34, 540, 282),
    'hair_front': (579, 59, 830, 338),
    'head_full': (875, 81, 1081, 306),
    'eyebrow_near': (1153, 88, 1230, 109),
    'eyebrow_far': (1292, 91, 1367, 110),
    'eyebrow_alt': (1407, 100, 1470, 119),
    'eye_near': (1140, 159, 1235, 208),
    'eye_far': (1278, 159, 1361, 208),
    'eye_closed': (1401, 174, 1470, 199),
    'mouth_idle': (1177, 264, 1203, 272),
    'mouth_smile': (1249, 262, 1279, 277),
    'mouth_open': (1326, 261, 1355, 280),
    'beauty_mark': (1425, 260, 1435, 269),
    'jacket_src_a': (53, 451, 202, 752),
    'jacket_src_b': (259, 449, 438, 738),
    'collar': (453, 402, 569, 481),
    'bust': (504, 502, 647, 622),
    'torso': (723, 491, 881, 644),
    'upper_arm_near': (955, 411, 1055, 539),
    'upper_arm_far': (1137, 411, 1228, 531),
    'forearm_near': (962, 567, 1043, 691),
    'forearm_far': (1114, 569, 1192, 687),
    'hand_near': (1278, 619, 1337, 675),
    'hand_far': (1378, 619, 1434, 675),
    'pelvis': (163, 801, 320, 924),
    'thigh_near': (415, 791, 493, 930),
    'thigh_far': (559, 786, 631, 929),
    'shin_near': (703, 784, 791, 950),
    'shin_far': (839, 784, 926, 950),
    'foot_near': (1145, 816, 1240, 913),
    'foot_far': (1010, 817, 1088, 913),
}

# Tiny face details would vanish at the shared scale: they keep at least their
# brightest/darkest cell (coverage threshold lowered), never a different scale.
TINY = {'mouth_idle', 'mouth_smile', 'mouth_open', 'beauty_mark', 'eyebrow_near', 'eyebrow_far', 'eyebrow_alt', 'eye_closed'}


def load() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    im = Image.open(SRC).convert('RGBA')
    arr = np.array(im)
    mask = arr[:, :, 3] >= ALPHA_MIN
    rgb = Image.fromarray(arr[:, :, :3])
    # palette from opaque pixels only
    sample = arr[mask][:, :3]
    side = int(np.ceil(np.sqrt(len(sample))))
    pad = np.zeros((side * side, 3), np.uint8)
    pad[: len(sample)] = sample
    pad[len(sample):] = sample[0]
    pal_img = Image.fromarray(pad.reshape(side, side, 3)).quantize(colors=48, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    q = np.array(rgb.quantize(palette=pal_img, dither=Image.Dither.NONE))
    palette = np.array(pal_img.getpalette()[: 48 * 3], np.uint8).reshape(48, 3)
    return mask, q, palette


def reduce(mask: np.ndarray, q: np.ndarray, palette: np.ndarray, box, tiny: bool) -> np.ndarray:
    x0, y0, x1, y1 = box
    m = mask[y0:y1, x0:x1]
    qq = q[y0:y1, x0:x1]
    ys, xs = np.nonzero(m)
    bx0, by0 = xs.min(), ys.min()
    w = int(np.ceil((xs.max() - bx0 + 1) / CELL))
    h = int(np.ceil((ys.max() - by0 + 1) / CELL))
    out = np.zeros((h, w, 4), np.uint8)
    cover = np.zeros((h, w))
    for j in range(h):
        for i in range(w):
            sx0 = int(round(bx0 + i * CELL)); sx1 = int(round(bx0 + (i + 1) * CELL))
            sy0 = int(round(by0 + j * CELL)); sy1 = int(round(by0 + (j + 1) * CELL))
            cm = m[sy0:sy1, sx0:sx1]
            if cm.size == 0:
                continue
            cov = cm.mean()
            cover[j, i] = cov
            if cov <= 0:
                continue
            vals = qq[sy0:sy1, sx0:sx1][cm]
            col = np.bincount(vals, minlength=len(palette)).argmax()
            out[j, i, :3] = palette[col]
            out[j, i, 3] = 255 if cov >= (0.12 if tiny else COVER) else 0
    if not out[:, :, 3].any():  # keep the strongest cell
        j, i = np.unravel_index(cover.argmax(), cover.shape)
        out[j, i, 3] = 255
    return trim(out)


def trim(a: np.ndarray) -> np.ndarray:
    ys, xs = np.nonzero(a[:, :, 3])
    if len(xs) == 0:
        return a
    return a[ys.min(): ys.max() + 1, xs.min(): xs.max() + 1].copy()


def save(name: str, a: np.ndarray, manifest: dict) -> None:
    a = trim(a)
    Image.fromarray(a, 'RGBA').save(os.path.join(OUT, name + '.png'))
    manifest[name] = {'w': int(a.shape[1]), 'h': int(a.shape[0])}


def ascii_dump(name: str, a: np.ndarray) -> str:
    rows = [f'{name} {a.shape[1]}x{a.shape[0]}']
    for row in a:
        rows.append(''.join('.' if p[3] == 0 else ('#' if p[:3].sum() < 180 else ('o' if p[0] > p[2] + 40 else '+')) for p in row))
    return '\n'.join(rows)


# ----------------------------------------------------------------------------- manual fixes
def split_rows(a: np.ndarray, cuts: list[int], overlap: int) -> list[np.ndarray]:
    """Horizontal slices [0,c1+ov), [c1-?..]: each later slice starts `overlap` rows above its cut."""
    edges = [0] + cuts + [a.shape[0]]
    parts = []
    for k in range(len(edges) - 1):
        s = max(0, edges[k] - (overlap if k > 0 else 0))
        parts.append(a[s: edges[k + 1]].copy())
    return parts


def clear(a: np.ndarray, rects: list[tuple[int, int, int, int]]) -> np.ndarray:
    a = a.copy()
    for x0, y0, x1, y1 in rects:
        a[y0:y1, x0:x1, 3] = 0
    return a


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    mask, q, palette = load()
    raw = {n: reduce(mask, q, palette, b, n in TINY) for n, b in BOXES.items()}
    if '--dump' in sys.argv:
        for n, a in raw.items():
            print(ascii_dump(n, a))
        return
    manifest: dict = {}
    for n, a in raw.items():
        if n in ('ponytail_full', 'head_full', 'jacket_src_a', 'jacket_src_b'):
            continue
        save(n, a, manifest)
    apply_edits(raw, manifest)
    with open(os.path.join(OUT, 'manifest.json'), 'w') as f:
        json.dump({'cell': CELL, 'parts': manifest}, f, indent=1, sort_keys=True)
    contact(manifest)
    print(f'{len(manifest)} parts written to {OUT}')


EDITS_DOC: list[str] = []


def apply_edits(raw: dict, manifest: dict) -> None:
    from edits_protagonist import apply  # noqa: E402  (local module next to this script)
    for line in apply(raw, save, manifest, split_rows, clear, trim):
        EDITS_DOC.append(line)
    with open(os.path.join(OUT, 'EDITS.md'), 'w') as f:
        f.write('# Manual part fixes (generated by scripts/extract_sprites.py)\n\n' + '\n'.join(f'- {l}' for l in EDITS_DOC) + '\n')


def contact(manifest: dict) -> None:
    names = sorted(manifest)
    z = 6
    cols = 8
    cw = max(m['w'] for m in manifest.values()) * z + 10
    ch = max(m['h'] for m in manifest.values()) * z + 22
    sheet = Image.new('RGBA', (cols * cw, ((len(names) + cols - 1) // cols) * ch), (52, 44, 74, 255))
    from PIL import ImageDraw
    d = ImageDraw.Draw(sheet)
    for k, n in enumerate(names):
        im = Image.open(os.path.join(OUT, n + '.png'))
        im = im.resize((im.width * z, im.height * z), Image.NEAREST)
        x, y = (k % cols) * cw + 5, (k // cols) * ch + 5
        sheet.alpha_composite(im, (x, y))
        d.text((x, y + ch - 20), n, fill=(255, 255, 255, 255))
    os.makedirs(os.path.join(ROOT, 'screenshots'), exist_ok=True)
    sheet.save(os.path.join(ROOT, 'screenshots', 'parts-contact.png'))


if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    main()
