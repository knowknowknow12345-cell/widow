"""Widow standing illustration v2 (오프닝 전면 개편 1–4장): hi-res parts from the user's image.

    python3 scripts/build_portrait_v2.py

Source (never overwritten): assets/portraits/widow_v2/source/standing_new.webp (1254x1254 mock-up:
cel-shaded illustration + gothic background + dialogue box + name plate + text).
The illustration is used at its ORIGINAL resolution (no pixelation, no downscale); only the
character area (x < 720, y < 931, above the mock-up's dialogue box) is kept.

1. Silhouette. The hair's black shading is the same colour as the dark background, so a colour key
   cannot work. The line art outline is much darker (sum < 55) than the background (~78). The background
   is flood-filled from the image edges through
     - left / top: only pixels within 7 of the flat background colour (27,18,31)
     - right (window, pillars, flowers) and above the head: anything that is neither outline nor a
       character colour (sum < 340: hair, skin, shirt and coat are all brighter)
   after a morphological opening (r=3), so the fill cannot squeeze through gaps under 7 px: dark
   pockets enclosed by hair strands stay (they read as shading), background seen through wide gaps goes.
   The largest connected body is kept.
2. The mock-up's name plate (x 74-334, y 886-931) is rebuilt by repeating row 885 downwards. That band
   is under the game's own dialogue box / name plate, so nothing there is redrawn beyond this minimum.
3. Parts. Every part is a soft region (polygon blurred by FEATHER) of the ORIGINAL pixels times the
   silhouette. Drawn back to front over `lower_body` (the whole figure, static): at rest every layer
   repeats the pixels under it, so the composite equals the cut-out exactly (checked below); when a part
   moves by its 1-4 px the full figure under it keeps the silhouette closed (no transparent gaps), and the
   feathered edges turn neighbouring offsets into a smooth bend instead of a seam.
Outputs: parts/widow2_*.webp, expressions/widow2_face_neutral.webp, portrait_config.json,
screenshots/portrait-v2-cutout.png, screenshots/portrait-v2-parts.png
"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'assets/portraits/widow_v2')
SRC = os.path.join(BASE, 'source/standing_new.webp')
SHOTS = os.path.join(ROOT, 'screenshots')
W, H = 720, 931          # kept area (the mock-up's dialogue box starts at y 932)
PLATE = (74, 886, 336, H)
FEATHER = 7.0            # gaussian sigma (px) of the part edges

# part regions (source px). Order = draw order (back -> front), after lower_body.
PARTS = [
    ('ponytail_tip', [(0, 560), (160, 545), (175, 700), (165, H), (0, H)]),
    ('ponytail_middle', [(0, 150), (130, 170), (250, 230), (300, 330), (295, 430), (200, 470), (160, 560), (0, 600)]),
    ('ponytail_root', [(0, 0), (380, 0), (385, 110), (300, 170), (250, 250), (150, 255), (60, 220), (0, 170)]),
    ('torso', [(135, 470), (220, 440), (290, 415), (400, 412), (520, 470), (640, 540), (690, 620), (705, H), (135, H)]),
    ('coat_lower', [(130, 860), (710, 860), (710, H), (130, H)]),
    ('arm_left', [(140, 480), (270, 450), (330, 520), (345, 640), (330, H), (140, H)]),
    ('arm_right', [(600, 720), (700, 690), (710, H), (600, H)]),
    ('chest', [(425, 505), (560, 515), (660, 560), (680, 650), (650, 740), (560, 775), (470, 760), (425, 690)]),
    ('neck', [(330, 330), (470, 385), (490, 450), (430, 480), (340, 470), (305, 400)]),
    ('hair_side', [(495, 235), (580, 235), (575, 380), (550, 470), (565, 565), (515, 570), (488, 480), (478, 330)]),
    ('face', [(300, 190), (540, 150), (572, 250), (545, 340), (485, 412), (400, 412), (320, 362), (285, 290)]),
    ('hair_front', [(215, 80), (330, 55), (470, 75), (560, 135), (578, 240), (545, 300), (485, 255), (420, 240),
                    (350, 252), (300, 275), (250, 252), (212, 170)]),
]
ORDER = ['lower_body'] + [p for p, _ in PARTS]
# hierarchy: offsets are relative to the parent (no double counting); 'head' is a transform-only node
PARENT = {
    'lower_body': None, 'coat_lower': None, 'torso': None,
    'chest': 'torso', 'arm_left': 'torso', 'arm_right': 'torso', 'neck': 'torso',
    'head': 'neck', 'face': 'head', 'hair_front': 'head', 'hair_side': 'head',
    'ponytail_root': 'head', 'ponytail_middle': 'ponytail_root', 'ponytail_tip': 'ponytail_middle',
}
# breathing: y = px up at full inhale RELATIVE to the parent (spec 3.3 for ~900 px tall art);
# absolute: torso 2.5, chest 3.6, arms 1.6, neck 2.2, face/head 1.8, side hair ~1.6 (+0.1 s),
# ponytail middle ~1.5 (+0.12 s), tip ~1.2 (+0.25 s cumulative), coat lower 0.6, lower body 0
MOTION = {
    'lower_body': {}, 'coat_lower': {'y': 0.6}, 'torso': {'y': 2.5},
    'chest': {'y': 1.1}, 'arm_left': {'y': -0.9}, 'arm_right': {'y': -0.9},
    'neck': {'y': -0.3}, 'head': {'y': -0.4}, 'face': {}, 'hair_front': {},
    'hair_side': {'y': -0.2, 'lag': 0.1, 'swayX': 0.3},
    'ponytail_root': {}, 'ponytail_middle': {'y': -0.3, 'lag': 0.12, 'swayX': -0.3},
    'ponytail_tip': {'y': -0.3, 'lag': 0.13, 'swayX': -0.4},
}


def silhouette(a):
    h, w, _ = a.shape
    s = a.sum(2)
    outline = s < 55
    xx = np.arange(w)[None, :].repeat(h, 0)
    yy = np.arange(h)[:, None].repeat(w, 1)
    left_bg = np.abs(a - np.array([27, 18, 31])).max(2) <= 7
    right_rule = (xx >= 540) | ((yy < 170) & (xx >= 330))
    passable = np.where(right_rule, ~outline & (s < 340), left_bg)
    r = 3
    op = ndi.binary_opening(passable, structure=np.ones((2 * r + 1, 2 * r + 1)))
    seeds = np.zeros_like(op); seeds[0, :] = True; seeds[:, 0] = True; seeds[:, w - 1] = True
    lab, _ = ndi.label(op)
    ids = np.unique(lab[seeds & op]); ids = ids[ids > 0]
    bg = np.isin(lab, ids)
    for _ in range(r + 1):
        bg = (ndi.binary_dilation(bg) & passable) | bg
    char = ~bg
    lab2, n2 = ndi.label(char)
    sizes = ndi.sum(char, lab2, range(1, n2 + 1))
    return lab2 == (1 + int(np.argmax(sizes)))


def soft(poly):
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon(poly, fill=255)
    return np.array(m.filter(ImageFilter.GaussianBlur(FEATHER))).astype(np.float64) / 255.0


def main():
    full = np.array(Image.open(SRC).convert('RGB')).astype(np.int64)
    a = full[:H, :W].copy()
    # name plate area: repeat the clean row above it (hidden under the game's box / plate)
    x0, y0, x1, y1 = PLATE
    char = silhouette(full[:H + 5, :W])[:H]
    a[y0:y1, x0:x1] = a[y0 - 1, x0:x1][None, :, :]
    char[y0:y1, x0:x1] = char[y0 - 1, x0:x1][None, :]
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[..., :3] = a.astype(np.uint8)
    rgba[..., 3] = np.where(char, 255, 0)

    os.makedirs(os.path.join(BASE, 'parts'), exist_ok=True)
    os.makedirs(os.path.join(BASE, 'expressions'), exist_ok=True)
    parts = {}
    layers = {'lower_body': (rgba[..., 3].astype(np.float64) / 255.0)}
    for name, poly in PARTS:
        layers[name] = soft(poly) * layers['lower_body']
    for name in ORDER:
        al = (layers[name] * 255).round().astype(np.uint8)
        ys, xs = np.nonzero(al)
        bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        img = rgba[by0:by1, bx0:bx1].copy()
        img[..., 3] = al[by0:by1, bx0:bx1]
        img[img[..., 3] == 0, :3] = 0
        rel = f'widow2_{name}.webp'
        if name == 'face':
            path = os.path.join(BASE, 'expressions', 'widow2_face_neutral.webp')
            rel_cfg = 'expressions/widow2_face_neutral.webp'
        else:
            path = os.path.join(BASE, 'parts', rel)
            rel_cfg = 'parts/' + rel
        Image.fromarray(img, 'RGBA').save(path, lossless=True, quality=100, method=6)
        parts[name] = {'x': int(bx0), 'y': int(by0), 'w': int(bx1 - bx0), 'h': int(by1 - by0), 'file': rel_cfg}

    # rest composite must equal the cut-out (source-over of identical colours)
    comp = np.zeros((H, W, 4), np.float64)
    for name in ORDER:
        p = parts[name]
        im = np.array(Image.open(os.path.join(BASE, p['file'])).convert('RGBA')).astype(np.float64) / 255.0
        sub = comp[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']]
        sa = im[..., 3:4]
        out_a = sa + sub[..., 3:4] * (1 - sa)
        out_c = np.where(out_a > 0, (im[..., :3] * sa + sub[..., :3] * sub[..., 3:4] * (1 - sa)) / np.maximum(out_a, 1e-9), 0)
        sub[..., :3] = out_c; sub[..., 3:4] = out_a
    ref = rgba.astype(np.float64) / 255.0
    on = ref[..., 3] > 0
    diff = np.abs(comp[..., :3] - ref[..., :3]).max(2) * 255
    mismatch = int(((diff > 1.5) & on).sum() + (np.abs(comp[..., 3] - ref[..., 3]) > 0.01).sum())

    cfg = {
        'id': 'widow2',
        'source': 'source/standing_new.webp',
        'width': W, 'height': H,
        'note': 'hi-res illustration px (source scale). Drawn smoothed on the UI layer; offsets in source px.',
        'restMismatchPx': mismatch,
        'order': ORDER, 'parents': PARENT, 'parts': {k: v for k, v in parts.items() if k != 'face'} | {'face': {**parts['face'], 'file': 'expressions/widow2_face_neutral.webp'}},
        'expressions': {'neutral': 'expressions/widow2_face_neutral.webp'}, 'defaultExpression': 'neutral',
        'breath': {'inhale': 1.4, 'hold': 0.2, 'exhale': 1.6, 'rest': 0.4, 'variation': 0.06},
        'motion': MOTION,
        # layout anchors (source px): the dialogue box should cover from here down (under the name plate band)
        'boxLineY': 884,
    }
    with open(os.path.join(BASE, 'portrait_config.json'), 'w') as f:
        json.dump(cfg, f, indent=1)

    os.makedirs(SHOTS, exist_ok=True)
    chk = Image.new('RGBA', (W, H), (60, 200, 60, 255))
    chk.alpha_composite(Image.fromarray(rgba, 'RGBA'))
    chk.convert('RGB').save(os.path.join(SHOTS, 'portrait-v2-cutout.png'))
    lab = Image.fromarray(rgba, 'RGBA').convert('RGB')
    d = ImageDraw.Draw(lab)
    for name, poly in PARTS:
        d.polygon(poly, outline=(0, 255, 0))
        d.text(poly[0], name, fill=(255, 255, 0))
    lab.save(os.path.join(SHOTS, 'portrait-v2-parts.png'))
    total = sum(os.path.getsize(os.path.join(BASE, p['file'])) for p in parts.values())
    print(f'rest mismatch {mismatch} px; parts {len(parts)}; {total / 1024:.0f} KiB')


if __name__ == '__main__':
    main()
