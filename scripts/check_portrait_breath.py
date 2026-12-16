"""Portrait breathing check: assembles the parts at many points of the breathing cycle
(same maths as src/rendering/PortraitRenderer.ts: offsets relative to the parent, lag,
pixel snapping) and counts enclosed transparent holes. Prints the max hole count (0 = no gaps)
and writes screenshots/portrait-breath.png (rest | full inhale | difference)."""
import json, math, os
import numpy as np
from PIL import Image
from scipy import ndimage

BASE = 'assets/portraits/widow'
cfg = json.load(open(os.path.join(BASE, 'portrait_config.json')))
B = cfg['breath']; M = cfg['motion']; P = cfg['parents']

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

imgs = {n: np.array(Image.open(os.path.join(BASE, cfg['parts'][n]['file'])).convert('RGBA')) for n in cfg['order']}
W, H = cfg['width'], cfg['height']
def compose(t):
    out = np.zeros((H + 8, W + 8, 4), np.uint8)
    for n in cfg['order']:
        p = cfg['parts'][n]; ox, oy = offset(n, t) if t is not None else (0, 0)
        x = int(round(p['x'] + ox)) + 4; y = int(round(p['y'] + oy)) + 4
        a = imgs[n]; m = a[..., 3] > 0
        reg = out[y:y + a.shape[0], x:x + a.shape[1]]
        reg[m] = a[m]
    return out
# The original has intentional see-through gaps (inside hair loops, between arm and body): those are the
# rest pose's enclosed holes. A breathing gap = a pixel opaque at rest that becomes an enclosed hole.
rest = compose(None)
ra = rest[..., 3] > 0
rest_hole_mask = ndimage.binary_fill_holes(ra) & ~ra
rest_holes = int(rest_hole_mask.sum())
# a gap moving with its part by up to 2 px is not a seam: ignore new holes within 2 px of a rest gap
near_rest_gap = ndimage.binary_dilation(rest_hole_mask, structure=np.ones((3, 3), bool), iterations=2)
worst = 0; worst_t = 0; worst_mask = None
for i in range(0, 361):
    t = i * 0.01 * 2
    c = compose(t)
    alpha = c[..., 3] > 0
    new = ndimage.binary_fill_holes(alpha) & ~alpha & ra & ~near_rest_gap
    if int(new.sum()) > worst: worst, worst_t, worst_mask = int(new.sum()), t, new
peak = compose(1.5)
if worst_mask is not None: print('new gap pixels at', [tuple(int(v) - 4 for v in p) for p in np.argwhere(worst_mask)][:12])
diff = (np.abs(rest.astype(int) - peak.astype(int)).sum(2) > 0)
d = np.zeros_like(rest); d[..., 3] = 255; d[diff] = (255, 80, 160, 255)
bg = lambda a: np.where(a[..., 3:4] > 0, a, np.array([24, 26, 40, 255], np.uint8))
sheet = np.concatenate([bg(rest), bg(peak), d], 1)
os.makedirs('screenshots', exist_ok=True)
Image.fromarray(sheet).resize((sheet.shape[1] * 3, sheet.shape[0] * 3), Image.NEAREST).save('screenshots/portrait-breath.png')
print(f'intentional see-through gaps at rest: {rest_holes} px; new gaps while breathing (worst over the cycle): {worst} px (t={worst_t:.2f}s); changed px at full inhale {int(diff.sum())}')
