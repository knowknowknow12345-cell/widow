#!/usr/bin/env python3
"""한소율 standing illustration parts (한소율 대화창 스탠딩 일러스트 구현).

    python3 scripts/build_standing_han_soyul.py [--sheet out.png]

source/한소율 몸.webp, source/한소율 머리.webp (user's art, never overwritten)
  -> body.png (1024x1536) and expressions/neutral.png (1312x1199): same pixels, same canvases, only
  1. faint noise outside the figure removed, the figure's almost-opaque inside (alpha ~253) made opaque;
  2. body: the cut-off neck cap (hidden under the head) removed;
  3. head: the neck's lower cut outline removed where the body's neck and collar continue it.
Nothing is redrawn, recoloured or stretched. Placement is in portrait_config.json (read here for the join).
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[1] / 'assets/portraits/han_soyul'
CFG = json.loads((ROOT / 'portrait_config.json').read_text())
SS = 4  # mask supersampling

def load(name):
    a = np.array(Image.open(ROOT / 'source' / name).convert('RGBA'))
    al = a[..., 3].astype(float)
    # keep the figure and its soft edge only
    lab, n = nd.label(al > 128)
    size = nd.sum(al > 128, lab, range(1, n + 1))
    near = nd.binary_dilation(np.isin(lab, [i + 1 for i, s in enumerate(size) if s > 200]), iterations=3)
    al = np.clip((al - 10) / (246 - 10), 0, 1) * 255
    al[~near] = 0
    a[..., 3] = al.round().astype(np.uint8)
    a[a[..., 3] == 0] = 0
    return a

def poly_mask(shape, polys):
    h, w = shape
    m = Image.new('L', (w * SS, h * SS), 0)
    d = ImageDraw.Draw(m)
    for p in polys:
        d.polygon([(x * SS, y * SS) for x, y in p], fill=255)
    return np.array(m.resize((w, h), Image.BOX)).astype(float) / 255

def erase(a, mask):
    a[..., 3] = (a[..., 3] * (1 - mask)).round().astype(np.uint8)
    a[a[..., 3] == 0] = 0

def main():
    body, head = load('한소율 몸.webp'), load('한소율 머리.webp')
    k = CFG['head']['scale']
    hx, hy = CFG['head']['neck']       # head px
    bx, by = CFG['body']['neck']       # body px
    to_head = lambda x, y: ((x - bx) / k + hx, (y - by) / k + hy)
    # body: neck above the overlap line, hidden behind the head's own neck
    erase(body, poly_mask(body.shape[:2], [[(500, 60), (580, 60), (580, 92), (512, 92), (500, 92)]]))
    # head: below the front collar's edge (body px), then straight across the bare neck
    seam = [(470, 94), (494, 95.5), (507, 97.6), (520, 101.2), (534, 104.4), (549, 104.8), (565, 104.4), (600, 104.2)]
    cut = [to_head(x, y) for x, y in seam]
    neck = poly_mask(head.shape[:2], [cut + [(cut[-1][0], 1199), (cut[0][0], 1199)]])
    # only the neck itself: hair strands in front of it stay whole
    area = poly_mask(head.shape[:2], [[(596, 1060), (870, 1060), (850, 1140), (596, 1140)]])
    strand = poly_mask(head.shape[:2], [[(652, 1000), (690, 1000), (703, 1040), (722, 1080), (736, 1105), (747, 1125), (756, 1137), (790, 1170), (760, 1165), (736, 1137), (722, 1121), (712, 1108), (690, 1073)]])
    erase(head, neck * area * (1 - strand))
    Image.fromarray(body).save(ROOT / 'body.png', optimize=True)
    Image.fromarray(head).save(ROOT / 'expressions/neutral.png', optimize=True)
    print('body', body.shape, 'head', head.shape, 'head scale', k)

def assemble(scale=1.0, bg=(70, 90, 120, 255)):
    body, head = Image.open(ROOT / 'body.png'), Image.open(ROOT / 'expressions/neutral.png')
    k = CFG['head']['scale']; hx, hy = CFG['head']['neck']; bx, by = CFG['body']['neck']
    top = 230
    c = Image.new('RGBA', (int(1024 * scale), int((1536 + top) * scale)), bg)
    b = body.resize((int(1024 * scale), int(1536 * scale)), Image.LANCZOS)
    c.alpha_composite(b, (0, int(top * scale)))
    h = head.resize((round(head.width * k * scale), round(head.height * k * scale)), Image.LANCZOS)
    c.alpha_composite(h, (round((bx - hx * k) * scale), round((top + by - hy * k) * scale)))
    return c

if __name__ == '__main__':
    main()
    if '--sheet' in sys.argv:
        assemble(2).convert('RGB').save(sys.argv[sys.argv.index('--sheet') + 1])
