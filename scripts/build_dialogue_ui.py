"""Dialogue UI pieces from the user's mock-up (오프닝 및 튜토리얼 7장).

    python3 scripts/build_dialogue_ui.py

Source: assets/portraits/widow/source/original.webp (never overwritten), scaled once to the art grid
(293 px, same as the portrait). Outputs in assets/ui/dialogue/:
  dialogue_frame.png      the box (double border, chamfered corners, rose / vine ornaments) with the
                          mock-up's text and arrow removed and the top border under the name plate rebuilt
  dialogue_nameplate.png  the hexagonal name plate with its baked-in name removed
  dialogue_next.png       the small down triangle
  dialogue_ui.json        sizes and 9-slice / 3-slice margins (the game stretches only 1-px middle bands,
                          so ornaments are never distorted)
Review sheet: screenshots/dialogue-ui-sheet.png
"""
import json, os
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/portraits/widow/source/original.webp')
OUT = os.path.join(ROOT, 'assets/ui/dialogue')
N = 293
FRAME = (3, 218, 290, 282)          # x0, y0, x1, y1 (exclusive) on the art grid
TEXT = (18, 226, 168, 248)          # mock-up line of dialogue
ARROW = (266, 264, 280, 276)        # mock-up next arrow
CLEAN_X = (170, 240)                # interior columns without text: row colours come from here
PLATE = (16, 205, 82, 227)
PLATE_POLY = [(16.5, 216), (22, 207.5), (75.5, 207.5), (81.5, 216), (75.5, 225.5), (22, 225.5)]
PLATE_TEXT = (25, 209, 74, 224)
PLATE_CLEAN_X = (25, 31)
CHAMFER = 4
SLICE = {'left': 40, 'right': 46, 'top': 34, 'bottom': 30}
PLATE_SLICE = {'left': 10, 'right': 10}


def lum(a):
    return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114


def main():
    os.makedirs(OUT, exist_ok=True)
    nat = np.array(Image.open(SRC).convert('RGB').resize((N, N), Image.BOX)).astype(np.int32)
    L = lum(nat)
    clean = nat.copy()
    # 1. text + arrow out of the box: each row takes the median colour of its clean interior span
    for (x0, y0, x1, y1) in (TEXT, ARROW):
        for y in range(y0, y1):
            row = np.median(nat[y, CLEAN_X[0]:CLEAN_X[1]], axis=0)
            clean[y, x0:x1] = row
    # 2. top border hidden by the mock-up plate: copy rows from a clean column
    for x in range(PLATE[0], PLATE[2]):
        clean[FRAME[1]:226, x] = nat[FRAME[1]:226, 150]
    x0, y0, x1, y1 = FRAME
    box = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
    box[..., :3] = clean[y0:y1, x0:x1]
    box[..., 3] = 255
    h, w = box.shape[:2]
    for yy in range(h):
        for xx in range(w):
            if min(xx, w - 1 - xx) + min(yy, h - 1 - yy) < CHAMFER:
                box[yy, xx] = 0
    Image.fromarray(box).save(os.path.join(OUT, 'dialogue_frame.png'))
    # 3. name plate: hexagon mask, name removed (rows take the colour of the plate's clean left span)
    px0, py0, px1, py1 = PLATE
    pm = Image.new('L', (N, N), 0)
    ImageDraw.Draw(pm).polygon(PLATE_POLY, fill=255)
    pmask = np.array(pm)[py0:py1, px0:px1] > 0
    plate = nat[py0:py1, px0:px1].copy()
    tx0, ty0, tx1, ty1 = PLATE_TEXT
    for y in range(ty0, ty1):
        row = np.median(nat[y, PLATE_CLEAN_X[0]:PLATE_CLEAN_X[1]], axis=0)
        plate[y - py0, tx0 - px0:tx1 - px0] = row
    pimg = np.zeros((py1 - py0, px1 - px0, 4), np.uint8)
    pimg[..., :3] = plate
    pimg[..., 3] = np.where(pmask, 255, 0)
    Image.fromarray(pimg).save(os.path.join(OUT, 'dialogue_nameplate.png'))
    # 4. next arrow: the bright pixels of the mock-up's triangle
    ax0, ay0, ax1, ay1 = ARROW
    a = nat[ay0:ay1, ax0:ax1]
    on = lum(a) > 120
    ys, xs = np.nonzero(on)
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    on = on[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    arrow = np.zeros(a.shape[:2] + (4,), np.uint8)
    arrow[..., :3] = a
    arrow[..., 3] = np.where(on, 255, 0)
    Image.fromarray(arrow).save(os.path.join(OUT, 'dialogue_next.png'))
    # interior colours for text layout
    inner = np.median(clean[240:260, 100:200].reshape(-1, 3), axis=0)
    plate_inner = np.median(plate[6:14, 10:14].reshape(-1, 3), axis=0)
    meta = {
        'source': 'assets/portraits/widow/source/original.webp',
        'frame': {'file': 'dialogue_frame.png', 'w': w, 'h': h, 'slice': SLICE},
        'nameplate': {'file': 'dialogue_nameplate.png', 'w': px1 - px0, 'h': py1 - py0, 'slice': PLATE_SLICE,
                      'overlapFrame': FRAME[1] - py0 + 1},
        'next': {'file': 'dialogue_next.png', 'w': int(arrow.shape[1]), 'h': int(arrow.shape[0])},
        'colors': {'inner': '#%02x%02x%02x' % tuple(int(c) for c in inner),
                   'plateInner': '#%02x%02x%02x' % tuple(int(c) for c in plate_inner),
                   'text': '#f3e6cf', 'name': '#f0d9de'},
        # where the mock-up put things, relative to the frame's top-left (art px)
        'layout': {'textX': TEXT[0] - x0 + 4, 'textY': TEXT[1] - y0 + 3, 'nextX': ARROW[0] - x0 + 2, 'nextY': ARROW[1] - y0 + 2,
                   'plateX': px0 - x0, 'plateY': py0 - y0},
    }
    with open(os.path.join(OUT, 'dialogue_ui.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    # review sheet: mock-up crop | rebuilt pieces
    shots = os.path.join(ROOT, 'screenshots'); os.makedirs(shots, exist_ok=True)
    before = nat[200:N, 0:N].astype(np.uint8)
    after = np.zeros_like(before); after[:] = (30, 34, 52)
    def paste(dst, img, x, y):
        al = img[..., 3] > 0
        dst[y:y + img.shape[0], x:x + img.shape[1]][al] = img[..., :3][al]
    paste(after, box, x0, y0 - 200)
    paste(after, pimg, px0, py0 - 200)
    paste(after, arrow, ARROW[0] + 2, ARROW[1] + 2 - 200)
    sheet = np.concatenate([before, after], axis=0)
    Image.fromarray(sheet).resize((sheet.shape[1] * 3, sheet.shape[0] * 3), Image.NEAREST).save(os.path.join(shots, 'dialogue-ui-sheet.png'))
    print('frame', w, h, 'plate', px1 - px0, py1 - py0, 'arrow', arrow.shape[1], arrow.shape[0], meta['colors'])


if __name__ == '__main__':
    main()
