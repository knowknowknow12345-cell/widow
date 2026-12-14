#!/usr/bin/env python3
"""
Protagonist parts from the full-body reference (stage R).

Reads the ORIGINAL reference image (never modified):
  assets/characters/protagonist/source/reference_full_body.webp
and rebuilds every body part so that all parts share ONE pixel grid and the
assembled rest pose (rig.json) reproduces the reference at 64px tall.

Pipeline
  1. native grid recovery: the reference is pixel art upscaled by ~12.5x on an
     opaque black background. One median sample per native cell gives the clean
     42x82 art; background = near-black (RGB sum <= 45) connected regions, except
     enclosed dark islands of <= 2 cells (pupils, beauty mark) which are features.
  2. semantic labels per native cell (colour class + region rules, see LABEL
     RULES below); dark outline cells join the nearest labelled region (BFS).
  3. one shared downscale 82 -> 64 rows (factor 1.28): per game pixel the
     area-weighted majority colour (outline / dark x1.35 and pink x1.2 win ties,
     >= 40% coverage = opaque) and the area-weighted majority label. Every part
     is cut from this ONE image, so parts tile exactly and share the pixel scale.
  4. occlusion fill: each part is extended under the parts that cover it at rest
     (torso under the arms, pelvis under the jacket, limb ends into the next
     joint ...) with its own nearest interior colour, so joints never open gaps
     when bones rotate.
  5. face parts: eyes / brows / mouth are cut from the head and the head_base
     under them is painted with skin, so blink / expressions can swap them.
  6. writes parts/*.png, parts/manifest.json, parts/EDITS.md, rig.json part
     positions (rest pose = reference) and screenshots/reference-parts.png.
Run:  python3 scripts/build_from_reference.py
Requires Pillow, numpy, scipy.
"""
from __future__ import annotations

import json
import os
from collections import deque

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'assets/characters/protagonist')
SRC = os.path.join(BASE, 'source/reference_full_body.webp')
OUT = os.path.join(BASE, 'parts')
SHOT = os.path.join(ROOT, 'screenshots')

# native pixel grid of the reference (period / offset in source pixels)
GRID = dict(px=12.48, ox=11.8, py=12.54, oy=6.1)
TARGET_H = 64


# ----------------------------------------------------------------- 1. native
def native() -> np.ndarray:
    a = np.array(Image.open(SRC).convert('RGB')).astype(int)
    px, ox, py, oy = GRID['px'], GRID['ox'], GRID['py'], GRID['oy']
    nx = int((a.shape[1] - ox) // px)
    ny = int((a.shape[0] - oy) // py)
    out = np.zeros((ny, nx, 3), int)
    for j in range(ny):
        for i in range(nx):
            x0 = int(ox + i * px + px * 0.25); x1 = int(ox + (i + 1) * px - px * 0.25)
            y0 = int(oy + j * py + py * 0.25); y1 = int(oy + (j + 1) * py - py * 0.25)
            out[j, i] = np.median(a[y0:y1 + 1, x0:x1 + 1].reshape(-1, 3), axis=0)
    bg = out.sum(axis=2) <= 45
    lab, n = ndimage.label(bg)
    sizes = ndimage.sum(bg, lab, range(1, n + 1))
    alpha = np.where(bg, 0, 255)
    for k, sz in enumerate(sizes, 1):
        if sz <= 2:
            alpha[lab == k] = 255
    img = np.dstack([out, alpha])
    ys, xs = np.nonzero(alpha)
    return img[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


# ----------------------------------------------------------------- 2. labels
def labels(src: np.ndarray) -> np.ndarray:
    H, W = src.shape[:2]
    op = src[..., 3] > 0
    r, g, b = src[..., 0], src[..., 1], src[..., 2]
    s = r + g + b
    Y, X = np.mgrid[0:H, 0:W]
    dark = op & (s < 230)
    pink = op & ~dark & (r - b > 35) & (g < 150) & ~((r > 200) & (g > 150))
    navy = op & ~dark & (b >= r) & (s < 420) & (Y >= 46)  # grey hair above is not pants
    skin = op & ~dark & (r > 190) & (g > 140) & (r - b > 20) & ~pink
    light = op & ~dark & ~pink & ~navy & ~skin
    nd = op & ~dark
    L = np.full((H, W), '', object)

    def R(x0, x1, y0, y1):
        return (X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1)

    def put(n, m):
        L[m & op & (L == '')] = n

    # LABEL RULES (native coordinates, first match wins)
    put('jacket_near', pink & R(19, 26, 28, 33))                  # collar flap
    put('ponytail', nd & (R(0, 14, 0, 47) | R(10, 21, 0, 4)) & ~pink)
    put('head', nd & R(15, 41, 0, 27))                            # eyes are pink
    put('head', nd & R(15, 41, 28, 29) & ~pink)
    put('head', light & R(33, 41, 30, 34))                        # side lock
    put('neck', skin & R(24, 33, 28, 32))
    put('bust', nd & ~pink & ~navy & R(24, 35, 30, 40))
    put('torso', nd & ~pink & ~navy & R(23, 35, 41, 48))
    put('hand_near', skin & R(13, 21, 51, 56))
    put('hand_far', skin & R(34, 41, 51, 56))
    put('forearm_near', (pink | light) & R(12, 21, 43, 50))
    put('upper_arm_near', pink & R(12, 21, 33, 42))
    put('forearm_far', (pink | light) & R(34, 41, 45, 50))
    put('upper_arm_far', pink & R(35, 41, 31, 44))
    put('jacket_tail_near', pink & (R(8, 17, 51, 62) | R(18, 22, 55, 62)))
    put('jacket_tail_far', pink & R(32, 40, 52, 62))
    put('jacket_near', pink & R(15, 28, 28, 62))
    put('jacket_far', pink & R(29, 41, 28, 62))
    put('pelvis', nd & R(21, 36, 46, 59))
    put('thigh_near', nd & R(10, 25, 60, 67)); put('thigh_far', nd & R(26, 40, 60, 67))
    put('shin_near', nd & R(10, 25, 68, 74)); put('shin_far', nd & R(26, 40, 68, 74))
    put('foot_near', op & R(8, 25, 75, 82)); put('foot_far', op & R(26, 41, 75, 82))
    q = deque((y, x) for y, x in zip(*np.nonzero(L != '')))
    while q:
        y, x = q.popleft()
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < H and 0 <= xx < W and op[yy, xx] and L[yy, xx] == '':
                L[yy, xx] = L[y, x]
                q.append((yy, xx))
    return L


# ----------------------------------------------------------------- 3. downscale
def downscale(src: np.ndarray, L: np.ndarray):
    H0, W0 = src.shape[:2]
    f = H0 / TARGET_H
    W = int(round(W0 / f))
    col = np.zeros((TARGET_H, W, 4), np.uint8)
    lab = np.full((TARGET_H, W), '', object)
    for j in range(TARGET_H):
        for i in range(W):
            ys, ye, xs, xe = j * f, (j + 1) * f, i * f, (i + 1) * f
            acc: dict = {}; lacc: dict = {}; cov = 0.0
            for sy in range(int(ys), int(np.ceil(ye))):
                wy = min(ye, sy + 1) - max(ys, sy)
                for sx in range(int(xs), int(np.ceil(xe))):
                    if sy >= H0 or sx >= W0:
                        continue
                    w = (min(xe, sx + 1) - max(xs, sx)) * wy
                    p = src[sy, sx]
                    if p[3] == 0:
                        continue
                    cov += w
                    c = tuple(int(v) for v in p[:3]); lum = sum(c)
                    bonus = 1.35 if lum < 200 else (1.2 if (c[0] - c[2] > 60 and c[0] > 180 and c[1] < 120) else 1.0)
                    acc[c] = acc.get(c, 0) + w * bonus
                    lacc[L[sy, sx]] = lacc.get(L[sy, sx], 0) + w
            if cov / (f * f) < 0.4:
                continue
            col[j, i, :3] = max(acc, key=acc.get); col[j, i, 3] = 255
            lab[j, i] = max(lacc, key=lacc.get)
    return col, lab


def debug_sheet(col, lab, path):
    names = sorted(set(lab[col[..., 3] > 0]))
    rng = np.random.RandomState(3)
    cols = {n: tuple(int(c) for c in rng.randint(40, 255, 3)) for n in names}
    H, W = lab.shape
    z = 12
    img = Image.new('RGB', (W * z * 2 + 20, H * z), (30, 30, 30))
    d = ImageDraw.Draw(img)
    base = Image.fromarray(col).resize((W * z, H * z), Image.NEAREST)
    img.paste(base, (0, 0), base)
    for y in range(H):
        for x in range(W):
            if col[y, x, 3]:
                d.rectangle([W * z + 20 + x * z, y * z, W * z + 20 + x * z + z - 1, y * z + z - 1], fill=cols[lab[y, x]])
    for n in names:
        ys, xs = np.nonzero(lab == n)
        d.text((W * z + 20 + xs.mean() * z - 20, ys.mean() * z - 5), n, fill=(255, 255, 255))
    img.save(path)


# ----------------------------------------------------------------- 4/5. parts
ORIGIN = (21, 64)  # game-grid column / row of the rig origin: under the pelvis (the body rotates around it), ground line
# rest draw order (same z values as before; collar no longer exists)
Z = {
    'ponytail_tip': 1, 'ponytail_middle': 2, 'ponytail_root': 3, 'jacket_tail_far': 10,
    'upper_arm_far': 20, 'forearm_far': 21, 'hand_far': 22, 'thigh_far': 30, 'shin_far': 31,
    'foot_far': 32, 'jacket_far': 35, 'pelvis': 40, 'torso': 50, 'bust': 60, 'jacket_near': 70,
    'thigh_near': 80, 'shin_near': 81, 'foot_near': 82, 'jacket_tail_near': 90,
    'upper_arm_near': 100, 'forearm_near': 101, 'hand_near': 102, 'neck': 105, 'head_base': 110,
    'eye_far': 120, 'eye_near': 121, 'eye_closed_far': 121.5, 'eye_closed_near': 121.6,
    'eyebrow_far': 122, 'eyebrow_near': 123, 'mouth': 124, 'beauty_mark': 125, 'hair_front': 130,
}
# how far (px) a part reaches under the parts drawn over it at rest
FILL = {'upper_arm_far': 5, 'torso': 4, 'bust': 2, 'pelvis': 4, 'jacket_near': 3, 'jacket_far': 3, 'neck': 2}
FILL_DEFAULT = 2
# ponytail joints: rows (game grid) of the three segments, 2px overlap
PONY_ROWS = {'ponytail_root': (0, 11), 'ponytail_middle': (10, 23), 'ponytail_tip': (22, 40)}
# face rectangles on the game grid (x0, x1, y0, y1), found on screenshots/reference-labels.png
FACE = {
    'eyebrow_near': (18, 22, 15, 15), 'eye_near': (19, 22, 16, 18),
    'eyebrow_far': (25, 29, 16, 16), 'eye_far': (25, 29, 17, 18),
    'mouth': (22, 25, 20, 20), 'beauty_mark': (20, 20, 19, 19),
}
HAIR_FRONT_ROWS = (2, 14)
UPRIGHT = {'Pelvis', 'Spine', 'Torso', 'Neck', 'Head'}
HAIR_FRONT_COLS = (13, 31)


def is_dark(c):
    return int(c[0]) + int(c[1]) + int(c[2]) < 230


def grow(col, own, cover, k):
    """Extend `own` (bool mask) up to k px into `cover` using the colour of the
    nearest own interior (non-outline) pixel."""
    H, W = own.shape
    out = col.copy()
    interior = own & ~np.array([[is_dark(col[y, x]) for x in range(W)] for y in range(H)])
    src = interior if interior.any() else own
    _, (iy, ix) = ndimage.distance_transform_edt(~src, return_indices=True)
    dist = ndimage.distance_transform_edt(~own)
    add = cover & ~own & (dist <= k)
    for y, x in zip(*np.nonzero(add)):
        out[y, x] = col[iy[y, x], ix[y, x]]
    return own | add, out


def cut(col, mask):
    ys, xs = np.nonzero(mask)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    img = col[y0:y1 + 1, x0:x1 + 1].copy()
    img[~mask[y0:y1 + 1, x0:x1 + 1], 3] = 0
    img[mask[y0:y1 + 1, x0:x1 + 1], 3] = 255
    return img, int(x0), int(y0)


def rect(x0, x1, y0, y1, shape):
    m = np.zeros(shape, bool)
    m[y0:y1 + 1, x0:x1 + 1] = True
    return m


def build_parts(col, lab):
    H, W = lab.shape
    op = col[..., 3] > 0
    masks = {n: (lab == n) & op for n in set(lab[op])}
    # ponytail -> 3 joints
    pony = masks.pop('ponytail')
    for n, (r0, r1) in PONY_ROWS.items():
        m = pony.copy(); m[:r0] = False; m[r1 + 1:] = False
        masks[n] = m
    masks['head_base'] = masks.pop('head')
    log = []
    parts = {}
    # occlusion fill: grow every body part under the parts drawn above it
    zof = {n: Z[n] for n in masks}
    for n, m in masks.items():
        above = np.zeros_like(m)
        for o, om in masks.items():
            if o != n and zof[o] > zof[n]:
                above |= om
        k = FILL.get(n, FILL_DEFAULT)
        g, c = grow(col, m, above, k)
        log.append(f'{n}: {int(m.sum())} px from the reference + {int((g & ~m).sum())} px hidden fill (<= {k}px under higher parts)')
        parts[n] = cut(c, g)
    # face (head_base keeps the reference face; overlays are exact copies so the rest pose is unchanged)
    head = masks['head_base']
    for n, (x0, x1, y0, y1) in FACE.items():
        m = rect(x0, x1, y0, y1, (H, W)) & head
        if n.startswith('eye') or n == 'mouth':
            m &= np.array([[not (int(col[y, x, 2]) > 200 and int(col[y, x, 0]) > 200 and int(col[y, x, 1]) > 200 and n.startswith('eyebrow')) for x in range(W)] for y in range(H)])
        img, x, y = cut(col, m | rect(x0, x1, y0, y1, (H, W)))
        parts[n] = (img, x, y)
    skin = np.array([252, 226, 210, 255], np.uint8)
    for side in ('near', 'far'):
        x0, x1, y0, y1 = FACE['eye_' + side]
        img = parts['eye_' + side][0].copy()
        for yy in range(img.shape[0]):
            for xx in range(img.shape[1]):
                c = img[yy, xx]
                hairish = c[0] > 150 and c[1] > 150 and c[2] > 170 and abs(int(c[0]) - int(c[2])) < 40 and not (c[0] > 240 and c[1] > 230 and c[2] > 230)
                if not hairish:
                    img[yy, xx] = skin
        mid = img.shape[0] // 2
        line = np.array([40, 20, 32, 255], np.uint8)
        for xx in range(img.shape[1]):
            if (img[mid, xx] == skin).all():
                img[mid, xx] = line
        parts['eye_closed_' + side] = (img, x0, y0)
    x0, x1, y0, y1 = FACE['mouth']
    mw = x1 - x0 + 1
    idle = np.zeros((1, mw, 4), np.uint8); idle[0, 1:mw - 1] = (92, 50, 56, 255)
    opn = np.zeros((2, mw, 4), np.uint8); opn[0, 1:mw - 1] = (60, 24, 36, 255); opn[1, 1:mw - 1] = (214, 96, 128, 255)
    parts['mouth_smile'] = parts.pop('mouth')
    parts['mouth_idle'] = (idle, x0, y0)
    parts['mouth_open'] = (opn, x0, y0)
    # hair_front: the fringe above the eyes, drawn over the eyebrows
    hf = head.copy(); hf[:HAIR_FRONT_ROWS[0]] = False; hf[HAIR_FRONT_ROWS[1] + 1:] = False
    hf[:, :HAIR_FRONT_COLS[0]] = False; hf[:, HAIR_FRONT_COLS[1] + 1:] = False
    hf &= np.array([[not (int(col[y, x, 0]) - int(col[y, x, 2]) > 20) for x in range(W)] for y in range(H)])
    parts['hair_front'] = cut(col, hf)
    log.append('face: eyes / brows / mouth / beauty mark are exact copies of the reference face (rest pose unchanged); '
               'eye_closed_* = eye area painted skin with a 1px lid line; mouth_idle / mouth_open drawn in the reference mouth colours '
               '(the reference has only the smile). hair_front = fringe rows %d-%d.' % HAIR_FRONT_ROWS)
    return parts, masks, log


# ----------------------------------------------------------------- 6. rig
def joint(masks, a, b):
    """mean position of the boundary between part a and part b (game grid, pixel centres)."""
    A, B = masks[a], masks[b]
    nb = ndimage.binary_dilation(B)
    edge = A & nb
    if not edge.any():
        dA = ndimage.distance_transform_edt(~A)
        ys, xs = np.nonzero(B & (dA <= dA[B].min() + 0.5))
    else:
        ys, xs = np.nonzero(edge | (B & ndimage.binary_dilation(A)))
    return float(xs.mean()) + 0.5, float(ys.mean()) + 0.5


def top(m):
    ys, xs = np.nonzero(m)
    t = ys.min()
    return float(xs[ys <= t + 1].mean()) + 0.5, float(t) + 0.5


def bottom(m):
    ys, xs = np.nonzero(m)
    t = ys.max()
    return float(xs[ys >= t - 1].mean()) + 0.5, float(t) + 0.5


def rig_xy(p):
    return round(p[0] - ORIGIN[0]), round(p[1] - ORIGIN[1])


def ang(a, b):
    return round(float(np.degrees(np.arctan2(b[1] - a[1], b[0] - a[0]))))


def build_rig(rig, parts, masks):
    M = masks
    P = {}
    hip = (np.mean([top(M['thigh_near'])[0], top(M['thigh_far'])[0]]), top(M['thigh_near'])[1])
    P['Pelvis'] = (hip[0], hip[1] - 2)
    P['Spine'] = (P['Pelvis'][0], P['Pelvis'][1] - 4)
    P['Torso'] = P['Spine']
    bys, bxs = np.nonzero(M['bust'])
    P['Bust'] = (float(bxs.mean()) + 0.5, float(bys.mean()) + 0.5)
    P['Neck'] = joint(M, 'neck', 'bust') if M['neck'].any() else (P['Spine'][0], P['Spine'][1] - 12)
    P['Head'] = (P['Neck'][0], P['Neck'][1] - 2)
    P['ShoulderNear'] = P['UpperArmNear'] = top(M['upper_arm_near'])
    P['ForearmNear'] = joint(M, 'upper_arm_near', 'forearm_near')
    P['HandNear'] = joint(M, 'forearm_near', 'hand_near')
    # the far shoulder is hidden under the side lock: level with the near shoulder
    P['ShoulderFar'] = P['UpperArmFar'] = (top(M['upper_arm_far'])[0], P['ShoulderNear'][1])
    P['ForearmFar'] = joint(M, 'upper_arm_far', 'forearm_far')
    P['HandFar'] = joint(M, 'forearm_far', 'hand_far')
    for s in ('Near', 'Far'):
        l = s.lower()
        P['Thigh' + s] = top(M['thigh_' + l])
        P['Shin' + s] = joint(M, 'thigh_' + l, 'shin_' + l)
        P['Foot' + s] = joint(M, 'shin_' + l, 'foot_' + l)
        P['Jacket' + s] = top(M['jacket_' + l]) if M['jacket_' + l].any() else P['Shoulder' + s]
        P['JacketTail' + s] = top(M['jacket_tail_' + l])
    P['PonytailRoot'] = joint(M, 'ponytail_root', 'head_base')
    P['PonytailMiddle'] = (bottom(M['ponytail_root'])[0], PONY_ROWS['ponytail_middle'][0] + 1.0)
    P['PonytailTip'] = (bottom(M['ponytail_middle'])[0], PONY_ROWS['ponytail_tip'][0] + 1.0)
    ex = FACE['eye_near']; P['Eyes'] = ((ex[0] + FACE['eye_far'][1] + 1) / 2, ex[2] + 1.5)
    P['Eyebrows'] = (P['Eyes'][0], FACE['eyebrow_near'][2] + 0.5)
    mx = FACE['mouth']; P['Mouth'] = ((mx[0] + mx[1] + 1) / 2, mx[2] + 0.5)
    hys, _ = np.nonzero(M['head_base'])
    P['FrontHair'] = P['Head']
    ends = {
        'Pelvis': 'Spine', 'Spine': 'Neck', 'Neck': 'Head', 'Head': (P['Head'][0], float(hys.min())),
        'UpperArmNear': 'ForearmNear', 'ForearmNear': 'HandNear', 'HandNear': bottom(M['hand_near']),
        'UpperArmFar': 'ForearmFar', 'ForearmFar': 'HandFar', 'HandFar': bottom(M['hand_far']),
        'ThighNear': 'ShinNear', 'ShinNear': 'FootNear', 'ThighFar': 'ShinFar', 'ShinFar': 'FootFar',
        'JacketNear': 'JacketTailNear', 'JacketFar': 'JacketTailFar',
        'JacketTailNear': bottom(M['jacket_tail_near']), 'JacketTailFar': bottom(M['jacket_tail_far']),
        'PonytailRoot': 'PonytailMiddle', 'PonytailMiddle': 'PonytailTip', 'PonytailTip': bottom(M['ponytail_tip']),
    }
    for b in rig['bones']:
        n = b['name']
        if n == 'Root':
            continue
        p = P[n]
        b['x'], b['y'] = rig_xy(p)
        if n in ends:
            e = ends[n]
            e = P[e] if isinstance(e, str) else e
            ex_, ey_ = rig_xy(e)
            length = float(np.hypot(ex_ - b['x'], ey_ - b['y']))
            if length >= 1:
                b['angle'] = ang((b['x'], b['y']), (ex_, ey_))
                b['length'] = round(length)
        if n.startswith('Foot'):
            b['angle'], b['length'] = 0, 4
        if n in UPRIGHT:
            b['angle'] = -90  # the body axis is kept vertical so clips rotate it predictably
    names = {p['name']: p for p in rig['parts']}
    new = []
    for p in rig['parts']:
        img_name = p['image']
        n = p['name']
        if n == 'collar':
            continue
        if n.startswith('eye_closed'):
            img_name = n
        key = 'mouth_smile' if n == 'mouth' else img_name
        _, x, y = parts[key]
        p['image'] = img_name
        p['x'], p['y'] = x - ORIGIN[0], y - ORIGIN[1]
        new.append(p)
    rig['parts'] = new
    return rig


def contact(parts, path):
    z = 8
    names = sorted(parts)
    cw, ch = 24 * z, 28 * z
    cols = 8
    out = Image.new('RGBA', (cols * cw, ((len(names) + cols - 1) // cols) * (ch + 14)), (60, 170, 90, 255))
    d = ImageDraw.Draw(out)
    for i, n in enumerate(names):
        img = Image.fromarray(parts[n][0])
        x, y = (i % cols) * cw, (i // cols) * (ch + 14)
        out.alpha_composite(img.resize((img.width * z, img.height * z), Image.NEAREST), (x + 4, y + 14))
        d.text((x + 4, y + 2), f'{n} {img.width}x{img.height}', fill=(0, 0, 0))
    out.save(path)


def main():
    src = native()
    L = labels(src)
    col, lab = downscale(src, L)
    os.makedirs(SHOT, exist_ok=True)
    debug_sheet(col, lab, os.path.join(SHOT, 'reference-labels.png'))
    parts, masks, log = build_parts(col, lab)
    # replace the part images: remove stale PNGs from the earlier sheet-based set
    for f in os.listdir(OUT):
        if f.endswith('.png'):
            os.remove(os.path.join(OUT, f))
    manifest = {'source': 'source/reference_full_body.webp', 'grid': GRID, 'native': list(src.shape[:2]),
                'game': [int(col.shape[0]), int(col.shape[1])], 'parts': {}}
    for n, (img, x, y) in sorted(parts.items()):
        Image.fromarray(img).save(os.path.join(OUT, n + '.png'))
        manifest['parts'][n] = {'w': int(img.shape[1]), 'h': int(img.shape[0]), 'x': x - ORIGIN[0], 'y': y - ORIGIN[1]}
    json.dump(manifest, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1, sort_keys=True)
    rp = os.path.join(BASE, 'rig.json')
    rig = build_rig(json.load(open(rp)), parts, masks)
    # head height = top of the head (hair) to the chin outline below the lowest face skin
    head = masks['head_base']
    face_skin = head & np.array([[int(col[y, x, 0]) > 190 and int(col[y, x, 1]) > 140 and int(col[y, x, 0]) - int(col[y, x, 2]) > 20
                                  and int(col[y, x, 0]) - int(col[y, x, 2]) < 90 for x in range(col.shape[1])] for y in range(col.shape[0])])
    hy = np.nonzero(head)[0].min()
    chin = int(np.nonzero(face_skin)[0].max()) + 1
    rig['headHeight'] = chin - int(hy) + 1
    rig['headTop'] = int(hy) - ORIGIN[1]
    rig['chinY'] = chin - ORIGIN[1]
    rig['_doc'] = rig['_doc'].split(' Source:')[0] + ' Source: source/reference_full_body.webp via scripts/build_from_reference.py (bone joints / part positions regenerated; z kept).'
    txt = json.dumps(rig, indent=1, ensure_ascii=False)
    open(rp, 'w').write(txt + '\n')
    with open(os.path.join(OUT, 'EDITS.md'), 'w') as f:
        f.write('# Part processing (generated by scripts/build_from_reference.py)\n\n')
        f.write(f'- source: reference_full_body.webp (original kept untouched). Native pixel grid {GRID}; native art {src.shape[1]}x{src.shape[0]} -> one shared downscale to {col.shape[1]}x{col.shape[0]} (64px tall, factor {src.shape[0] / TARGET_H:.3f}). No per-part resizing.\n')
        f.write('- background: opaque black removed (RGB sum <= 45 connected regions); enclosed dark islands <= 2 cells kept (pupils / beauty mark).\n')
        f.write('- detail loss: 82 -> 64 rows merges some 1px hair strands and the eye highlights; outline and pink tones win ties so the silhouette, jacket, eyes and boots keep their colours.\n')
        f.write('- ponytail split into root / middle / tip at rows %s (2px overlap).\n' % PONY_ROWS)
        for l in log:
            f.write('- ' + l + '\n')
    contact(parts, os.path.join(SHOT, 'reference-parts.png'))
    print('native', src.shape, '-> game', col.shape, 'parts', len(parts))


if __name__ == '__main__':
    main()
