"""Widow standing portrait parts from the user's dialogue mock-up (오프닝 및 튜토리얼 4장).

    python3 scripts/build_portrait.py

Source (never overwritten): assets/portraits/widow/source/original.webp (1254x1254: portrait + gothic
background + dialogue box mock-up, drawn at ~4.28 px per art pixel).

1. Scale once to the art's own pixel grid (293x293, box filter): 1 art px = 1 game px on the 640x360 canvas.
2. Silhouette: a hand-traced hull (right side, where the window / flowers / pillar sit) + a flood fill of
   the dark background from the image edges and outside the hull + very dark enclosed patches (background
   seen through hair loops) -> transparent; a 1-px dark ring of the original outline is put back.
3. The mock-up's name plate and dialogue box cover the bottom: rows from the plate / box edge down are
   rebuilt by repeating the last clean rows (the game's own box covers this band again).
4. Parts: LABEL polygons (first match wins), every part keeps the ORIGINAL pixels; under the parts drawn
   above it, it also keeps up to UNDERLAY px of original pixels (hidden at rest) so breathing offsets
   never open a transparent gap. Rest pose composite == the cut-out, pixel for pixel (checked here and
   in tests/portrait.test.ts).
Outputs: parts/*.png, expressions/widow_face_neutral.png, portrait_config.json, screenshots/portrait-*.png
"""
import json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'assets/portraits/widow')
SRC = os.path.join(BASE, 'source/original.webp')
SHOTS = os.path.join(ROOT, 'screenshots')
N = 293                      # native art size (1254 / ~4.28)
H = 232                      # portrait canvas height kept (the box covers from ~218 down)
W = 162
UNDERLAY = 3

# silhouette hull (right side traced on the art grid; left / top are cut by the flood fill)
HULL = [(0, 0), (82, 0), (96, 12), (108, 20), (118, 30), (125, 40), (131, 50), (135, 57), (135, 86), (132, 92),
        (126, 100), (123, 110), (121, 118), (136, 125), (143, 130), (151, 140), (155, 150), (155, 161), (151, 166),
        (141, 171), (144, 180), (147, 190), (151, 200), (156, 210), (158, 218), (158, H), (0, H)]
PLATE = (16, 205, 80, 232)   # mock-up name plate (x0, y0, x1, y1): rebuilt from the rows above
BOX_TOP = 217                # mock-up dialogue box top row

# part regions (first match wins); anything else: x < 46 -> ponytail by height, otherwise torso
LABELS = [
    ('face', [(70, 60), (86, 54), (104, 58), (118, 60), (121, 72), (113, 92), (102, 98), (90, 94), (78, 86), (70, 72)]),
    ('hair_front', [(56, 14), (78, 8), (100, 14), (118, 24), (130, 40), (133, 56), (120, 60), (104, 57), (86, 53), (70, 59), (60, 50), (54, 32)]),
    ('hair_side', [(118, 60), (134, 56), (136, 88), (128, 104), (124, 122), (115, 124), (112, 100), (113, 92), (121, 72)]),
    ('hair_side', [(54, 52), (70, 59), (70, 72), (78, 86), (76, 104), (66, 112), (52, 112), (48, 80)]),
    ('neck', [(84, 90), (102, 98), (113, 92), (114, 112), (102, 120), (84, 112)]),
    ('chest', [(98, 118), (114, 116), (128, 121), (142, 129), (152, 140), (157, 151), (156, 164), (146, 172), (120, 174), (100, 172), (97, 145)]),
    ('lower_body', [(98, 206), (142, 206), (142, H), (98, H)]),
    ('arm_right', [(138, 166), (152, 168), (160, 214), (160, H), (142, H), (138, 196)]),
    ('coat_lower', [(34, 200), (100, 200), (100, H), (34, H)]),
    ('arm_left', [(46, 104), (66, 98), (84, 104), (96, 116), (100, 140), (99, 200), (34, 200), (38, 150), (42, 116)]),
    ('ponytail_root', [(0, 0), (84, 0), (80, 14), (58, 20), (54, 50), (48, 62), (20, 62), (0, 58)]),
]
# ponytail below the root: middle down to PONY_SPLIT, tip below
PONY_X, PONY_SPLIT = 46, 138
# hierarchy (spec 5.6) and draw order (back -> front)
PARENT = {
    'lower_body': None, 'torso': None, 'coat_lower': None,
    'chest': 'torso', 'neck': 'torso', 'arm_left': 'torso', 'arm_right': 'torso',
    'head': 'neck', 'face': 'head', 'hair_front': 'head', 'hair_side': 'head',
    'ponytail_root': 'head', 'ponytail_middle': 'ponytail_root', 'ponytail_tip': 'ponytail_middle',
}
ORDER = ['ponytail_tip', 'ponytail_middle', 'ponytail_root', 'lower_body', 'torso', 'arm_right', 'coat_lower',
         'arm_left', 'chest', 'neck', 'hair_side', 'face', 'hair_front']
FILES = {
    'lower_body': 'widow_lower_body.png', 'torso': 'widow_torso.png', 'chest': 'widow_chest.png', 'neck': 'widow_neck.png',
    'hair_front': 'widow_hair_front.png', 'hair_side': 'widow_hair_side.png', 'ponytail_root': 'widow_ponytail_root.png',
    'ponytail_middle': 'widow_ponytail_middle.png', 'ponytail_tip': 'widow_ponytail_tip.png', 'arm_left': 'widow_arm_left.png',
    'arm_right': 'widow_arm_right.png', 'coat_lower': 'widow_coat_lower.png',
}


def poly_mask(pts, w=N, h=N):
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.array(m) > 0


def silhouette(nat):
    r, g, b = nat[..., 0], nat[..., 1], nat[..., 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    hull = poly_mask(HULL)
    bglike = (lum < 62) & ((r - g) < 35)
    border = np.zeros_like(hull); border[0, :] = True; border[:, 0] = True
    seed = ~hull | (border & bglike)
    lab, _ = ndimage.label(bglike | seed)
    ids = np.unique(lab[seed]); ids = ids[ids > 0]
    char = hull & ~np.isin(lab, ids)
    lab2, n2 = ndimage.label(char)
    sizes = ndimage.sum(char, lab2, range(1, n2 + 1))
    char = np.isin(lab2, [i + 1 for i, s in enumerate(sizes) if s >= 6])
    hole = char & (lum < 50) & ((r - g) < 30)          # background seen through hair loops
    lh, nh = ndimage.label(hole)
    hs = ndimage.sum(hole, lh, range(1, nh + 1))
    char &= ~np.isin(lh, [i + 1 for i, s in enumerate(hs) if s >= 6])
    ring = ndimage.binary_dilation(char) & ~char & hull & (lum < 70)   # the original dark outline
    return char | ring


def rebuild_bottom(rgb, alpha):
    """Rows hidden by the mock-up plate / box: repeat the last clean rows (mirrored, so texture continues)."""
    for x in range(N):
        y0 = (PLATE[1] if PLATE[0] <= x < PLATE[2] else BOX_TOP) - 1
        k = 0
        for y in range(y0 + 1, N):
            src = y0 - (k % 6)
            rgb[y, x] = rgb[src, x]; alpha[y, x] = alpha[src, x]
            k += 1


def main():
    nat = np.array(Image.open(SRC).convert('RGB').resize((N, N), Image.BOX)).astype(np.int32)
    char = silhouette(nat)
    rgb = nat.astype(np.uint8).copy()
    alpha = char.copy()
    rebuild_bottom(rgb, alpha)
    rgb, alpha = rgb[:H, :W], alpha[:H, :W]
    cut = np.dstack([rgb, np.where(alpha, 255, 0).astype(np.uint8)])
    cut[~alpha, :3] = 0
    # labels
    lab = np.full((H, W), '', dtype=object)
    for name, pts in LABELS:
        m = poly_mask(pts, W, H) & (lab == '') & alpha
        lab[m] = name
    yy, xx = np.mgrid[0:H, 0:W]
    rest = (lab == '') & alpha
    lab[rest & (xx < PONY_X) & (yy >= PONY_SPLIT)] = 'ponytail_tip'
    lab[rest & (xx < PONY_X) & (yy < PONY_SPLIT)] = 'ponytail_middle'
    lab[(lab == '') & alpha] = 'torso'
    parts = {}
    above = {n: ORDER[i + 1:] for i, n in enumerate(ORDER)}
    for name in ORDER:
        own = lab == name
        upper = np.isin(lab, above[name])
        under = ndimage.binary_dilation(own, iterations=UNDERLAY) & upper & alpha
        m = own | under
        ys, xs = np.nonzero(m)
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        img = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
        sub = m[y0:y1, x0:x1]
        img[sub] = cut[y0:y1, x0:x1][sub]
        parts[name] = {'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0), 'own': int(own.sum()), 'under': int(under.sum())}
        fname = FILES.get(name)
        path = os.path.join(BASE, 'expressions/widow_face_neutral.png') if name == 'face' else os.path.join(BASE, 'parts', fname)
        Image.fromarray(img).save(path)
        parts[name]['file'] = os.path.relpath(path, BASE)
    # rest composite check
    comp = np.zeros((H, W, 4), np.uint8)
    for name in ORDER:
        p = parts[name]
        img = np.array(Image.open(os.path.join(BASE, p['file'])))
        a = img[..., 3] > 0
        region = comp[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']]
        region[a] = img[a]
    diff = int((np.abs(comp.astype(int) - cut.astype(int)).sum(2) > 0).sum())
    config = {
        'id': 'widow', 'source': 'source/original.webp', 'width': W, 'height': H,
        'note': 'art px = game px on the 640x360 canvas; offsets are part top-left in portrait space',
        'restMismatchPx': diff,
        'order': ORDER,
        'parents': PARENT,
        'parts': parts,
        # every expressions/widow_face_<id>.png (same size and place as the neutral face) is listed; ids not found
        # here fall back to 'neutral' at runtime. Only the neutral face exists in the source image.
        'expressions': {f[len('widow_face_'):-4]: 'expressions/' + f for f in sorted(os.listdir(os.path.join(BASE, 'expressions')))
                        if f.startswith('widow_face_') and f.endswith('.png')},
        'defaultExpression': 'neutral',
        # breathing (spec 5). 'y' = extra upward px at full inhale RELATIVE TO THE PARENT, 'lag' = seconds behind
        # the parent, 'swayX' = sideways px (hair / ponytail follow-through; translation instead of rotation so
        # the pixel grid stays intact). Totals at this 232 px height: torso ~1 px, head ~1.3 px, ponytail tip
        # ~1.4 px late by ~0.4 s = the spec's 900 px amplitudes x 232/900.
        'breath': {'inhale': 1.4, 'hold': 0.2, 'exhale': 1.6, 'rest': 0.4, 'variation': 0.06},
        'motion': {
            'lower_body': {'y': 0},
            'coat_lower': {'y': 0.4},
            'torso': {'y': 1.0},
            'chest': {'y': 0.45},
            'arm_left': {'y': 0, 'lag': 0.06},
            'arm_right': {'y': 0, 'lag': 0.06},
            'neck': {'y': 0.1},
            'head': {'y': 0.15, 'lag': 0.08},
            'face': {'y': 0},
            'hair_front': {'y': 0},
            'hair_side': {'y': 0.1, 'lag': 0.1, 'swayX': 0.4},
            'ponytail_root': {'y': 0},
            'ponytail_middle': {'y': 0.1, 'lag': 0.12, 'swayX': 0.5},
            'ponytail_tip': {'y': 0.15, 'lag': 0.25, 'swayX': 0.8},
        },
    }
    with open(os.path.join(BASE, 'portrait_config.json'), 'w') as f:
        json.dump(config, f, indent=1)
    # review sheets
    os.makedirs(SHOTS, exist_ok=True)
    colors = {n: tuple(int(c) for c in np.random.RandomState(i * 7 + 3).randint(60, 255, 3)) for i, n in enumerate(ORDER)}
    lm = np.zeros((H, W, 3), np.uint8)
    for n in ORDER:
        lm[lab == n] = colors[n]
    bgc = np.zeros((H, W, 3), np.uint8); bgc[:] = (40, 200, 90)
    on = cut[..., 3] > 0
    bgc[on] = cut[on, :3]
    orig = nat[:H, :W].astype(np.uint8)
    dark = np.zeros((H, W, 3), np.uint8); dark[:] = (24, 26, 40)
    dark[comp[..., 3] > 0] = comp[comp[..., 3] > 0, :3]
    sheet = np.concatenate([orig, bgc, lm, dark], axis=1)
    im = Image.fromarray(sheet).resize((sheet.shape[1] * 3, H * 3), Image.NEAREST)
    d = ImageDraw.Draw(im)
    for i, t in enumerate(['source (native)', 'cut-out', 'parts', 'rest composite']):
        d.text((i * W * 3 + 4, 4), t, fill=(255, 255, 0))
    im.save(os.path.join(SHOTS, 'portrait-parts.png'))
    print(f'portrait {W}x{H}, parts {len(ORDER)}, rest mismatch {diff} px')
    for n in ORDER:
        print(f"  {n:16s} {parts[n]['w']:3d}x{parts[n]['h']:3d} at ({parts[n]['x']},{parts[n]['y']}) own {parts[n]['own']} underlay {parts[n]['under']}")


if __name__ == '__main__':
    main()
