"""Breathing check for the hi-res portrait (widow_v2). Same maths as src/rendering/PortraitRenderer.ts
(offsets relative to the parent, lag, sub-pixel shifts drawn with smoothing = bilinear here).

    python3 scripts/check_portrait_v2.py

Prints, over a whole breathing cycle:
  - holes: pixels inside the rest silhouette whose alpha drops below 0.95 (transparent gaps), max over time
  - max part offset (px)
and writes screenshots/portrait-v2-breath.png: rest | full inhale | |difference| x4 (full figure), and
3x crops of face/neck, chest/buttons and ponytail at rest and full inhale.
"""
import json, math, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'assets/portraits/widow_v2')
cfg = json.load(open(os.path.join(BASE, 'portrait_config.json')))
B, M, P = cfg['breath'], cfg['motion'], cfg['parents']
W, H = cfg['width'], cfg['height']


def smooth(k): return k * k * (3 - 2 * k)


def breath(t):
    cyc = B['inhale'] + B['hold'] + B['exhale'] + B['rest']
    n = math.floor(t / cyc); u = t - n * cyc
    s = math.sin(n * 127.1 + 311.7) * 43758.5453; h = s - math.floor(s)
    amp = 1 + (h * 2 - 1) * B['variation']
    if u < B['inhale']: v = smooth(u / B['inhale'])
    elif u - B['inhale'] < B['hold']: v = 1
    elif u - B['inhale'] - B['hold'] < B['exhale']: v = 1 - smooth((u - B['inhale'] - B['hold']) / B['exhale'])
    else: v = 0
    return v * amp


def offset(name, t):
    m = M.get(name, {}); lag = m.get('lag', 0); par = P.get(name)
    bx, by = offset(par, t - lag) if par else (0.0, 0.0)
    b = breath(t - lag)
    return bx + m.get('swayX', 0) * b, by - m.get('y', 0) * b


imgs = {}
for name in cfg['order']:
    p = cfg['parts'][name]
    a = np.array(Image.open(os.path.join(BASE, p['file'])).convert('RGBA')).astype(np.float64) / 255.0
    a[..., :3] *= a[..., 3:4]  # premultiplied (canvas compositing)
    imgs[name] = a


def compose(t):
    out = np.zeros((H, W, 4))
    for name in cfg['order']:
        p = cfg['parts'][name]
        ox, oy = offset(name, t)
        big = np.zeros((H, W, 4))
        big[p['y']:p['y'] + p['h'], p['x']:p['x'] + p['w']] = imgs[name]
        sh = ndi.shift(big, (oy, ox, 0), order=1, mode='constant')
        out = sh + out * (1 - sh[..., 3:4])
    return out


rest = compose(-0.5)  # in the rest phase (breath 0)
inside = ndi.binary_erosion(rest[..., 3] > 0.99, iterations=2)
cyc = B['inhale'] + B['hold'] + B['exhale'] + B['rest']
worst, worst_t, maxoff = 0, 0.0, 0.0
for i in range(24):
    t = cyc * i / 24
    c = compose(t)
    holes = int((inside & (c[..., 3] < 0.95)).sum())
    if holes > worst: worst, worst_t = holes, t
    maxoff = max(maxoff, max(abs(offset(n, t)[1]) for n in cfg['order']))
print(f'holes max {worst} px (t={worst_t:.2f}s); max part offset {maxoff:.2f} px')

peak = compose(B['inhale'] + 0.1)
def rgb(c):
    bg = np.array([0.16, 0.12, 0.2])
    return (np.clip(c[..., :3] + bg * (1 - c[..., 3:4]), 0, 1) * 255).astype(np.uint8)
diff = (np.clip(np.abs(peak[..., :3] - rest[..., :3]).max(2) * 4, 0, 1) * 255).astype(np.uint8)
sheet = Image.new('RGB', (W * 3, H))
sheet.paste(Image.fromarray(rgb(rest)), (0, 0)); sheet.paste(Image.fromarray(rgb(peak)), (W, 0))
sheet.paste(Image.fromarray(diff).convert('RGB'), (W * 2, 0))
os.makedirs(os.path.join(ROOT, 'screenshots'), exist_ok=True)
sheet.save(os.path.join(ROOT, 'screenshots/portrait-v2-breath.png'))
crops = [(330, 280, 530, 480), (420, 560, 620, 760), (0, 150, 200, 350)]
row = Image.new('RGB', (600 * 2, 600 * len(crops) // 1))
z = Image.new('RGB', (1200, 1800))
for k, (x0, y0, x1, y1) in enumerate(crops):
    for j, c in enumerate((rest, peak)):
        z.paste(Image.fromarray(rgb(c)).crop((x0, y0, x1, y1)).resize((600, 600), Image.NEAREST), (j * 600, k * 600))
z.save(os.path.join(ROOT, 'screenshots/portrait-v2-breath-zoom.png'))
