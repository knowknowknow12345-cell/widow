#!/usr/bin/env python3
"""정보상 standing illustration parts.

    python3 scripts/build_standing_informant.py [--sheet out.png]

source/head.webp, source/body.webp (user's art, never overwritten) -> expressions/default.png and body.png on their own
canvases: background noise removed, the inside made opaque, and the two cut ends of the neck taken away:
  1. body: the cap of the neck above the collar, which the head's own neck covers;
  2. head: the neck where the body's collar stands in front of it, and its drawn cut line at the bottom.
Nothing is redrawn, recoloured or stretched. Placement is in portrait_config.json (read here for the join).
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
import build_standing_han_soyul as S

S.ROOT = Path(__file__).resolve().parents[1] / 'assets/portraits/informant'
S.CFG = CFG = json.loads((S.ROOT / 'portrait_config.json').read_text())
K = CFG['head']['scale']
(HX, HY), (BX, BY) = CFG['head']['neck'], CFG['body']['neck']
to_head = lambda p: ((p[0] - BX) / K + HX, (p[1] - BY) / K + HY)

def main():
    body, head = S.load('body.webp'), S.load('head.webp')
    S.erase(body, S.poly_mask(body.shape[:2], [[(480, 20), (566, 20), (566, 48), (557.5, 50), (557.5, 56), (492, 56), (480, 56)]]))
    neck = S.poly_mask(head.shape[:2], [[(500, 985), (640, 955), (890, 855), (960, 940), (960, 1199), (500, 1199)]])
    # the bottom of the neck, just inside the drawn cut line: from here on the body's own neck goes on
    low = S.poly_mask(head.shape[:2], [[(480, 1010), (521, 1022), (696, 1150), (917, 968), (960, 930), (960, 1199), (480, 1199)]])
    # the shaded side of the neck runs out softly into the body's plain skin
    shade = S.poly_mask(head.shape[:2], [[(480, 900), (672, 900), (672, 1199), (480, 1199)]])
    low = low * (1 - shade) + np.clip(nd.gaussian_filter(np.pad(low, 40, mode='edge'), 13)[70:-10, 40:-40] * 1.05, 0, 1) * shade
    # in front of the neck: the shirt collar and the coat's
    collar = S.poly_mask(head.shape[:2], [[to_head(p) for p in [(518, 125), (526, 84), (558.5, 65), (559.5, 53), (566, 53.5), (577, 57), (600, 68), (640, 84), (640, 300), (518, 300)]]])
    left = S.poly_mask(head.shape[:2], [[to_head(p) for p in [(440, 62), (489, 62), (499, 125), (499, 300), (440, 300)]]])
    # hair in front of the neck stays whole
    hair = S.poly_mask(head.shape[:2], [[(480, 850), (508, 850), (508, 990), (480, 990)], [(912, 800), (1100, 800), (1100, 905), (925, 922), (921, 905)]])
    for m in (low * neck, collar, left):
        S.erase(head, m * (1 - hair))
    Image.fromarray(body).save(S.ROOT / 'body.png', optimize=True)
    Image.fromarray(head).save(S.ROOT / 'expressions/default.png', optimize=True)
    print('body', body.shape, 'head', head.shape, 'head scale', K)

def assemble(scale, bg):
    body, head = Image.open(S.ROOT / 'body.png'), Image.open(S.ROOT / 'expressions/default.png')
    top = 240
    c = Image.new('RGBA', (int(1024 * scale), int((1536 + top) * scale)), bg)
    c.alpha_composite(body.resize((int(1024 * scale), int(1536 * scale)), Image.LANCZOS), (0, int(top * scale)))
    h = head.resize((round(head.width * K * scale), round(head.height * K * scale)), Image.LANCZOS)
    c.alpha_composite(h, (round((BX - HX * K) * scale), round((top + BY - HY * K) * scale)))
    return c

if __name__ == '__main__':
    main()
    if '--sheet' in sys.argv:
        assemble(4, (120, 150, 170, 255)).convert('RGB').save(sys.argv[sys.argv.index('--sheet') + 1])
