"""Thread sword sprite from the user's image (실 검 스프라이트 적용).

    python3 scripts/build_thread_sword.py

Source (never overwritten): assets/weapons/thread_sword/source/thread_sword_source.png
  (transparent background, hilt left / point right, drawn at ~17 px per art pixel).
Outputs:
  assets/weapons/thread_sword.png   cropped, scaled once to the in-game length (box filter on
                                    premultiplied colour, then hard alpha: 1 sprite px = 1 game px
                                    like the character parts)
  assets/weapons/thread_sword.json  size, grip pivot, point, pommel (sprite px)
  screenshots/thread-sword-sheet.png  source crop | sprite x8 with the pivot marked
The in-game size is set at run time from Tuning.swordLengthRatio x STAND_HEIGHT (96); the PNG is
built at the default 0.8 so the default draws at exactly 1:1.
"""
import json, os
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets/weapons/thread_sword/source/thread_sword_source.png')
OUT = os.path.join(ROOT, 'assets/weapons/thread_sword.png')
META = os.path.join(ROOT, 'assets/weapons/thread_sword.json')
SHEET = os.path.join(ROOT, 'screenshots/thread-sword-sheet.png')
STAND_HEIGHT = 96
LENGTH_RATIO = 0.8          # SWORD_LENGTH_RATIO default (Tuning.swordLengthRatio)
PALETTE_SIZE = 7          # source colours kept (outline plum .. white core)
ALPHA_CUT = 0.42            # coverage that becomes an opaque pixel (keeps the 1-px sparkles)
# Grip: the twisted handle between the pommel ball and the guard (source px). The pivot is the
# middle of the part the hand closes on, not the image centre.
GRIP_X0, GRIP_X1 = 585, 660


def palette(crop, k=PALETTE_SIZE, iters=25):
    """k-means colours of the source's opaque pixels (deterministic seeds by luminance)."""
    px = crop[crop[..., 3] > 0.9][:, :3] * 255
    lum = px @ [0.299, 0.587, 0.114]
    order = np.argsort(lum)
    c = px[order[np.linspace(0, len(px) - 1, k).astype(int)]].copy()
    for _ in range(iters):
        idx = ((px[:, None, :] - c[None]) ** 2).sum(2).argmin(1)
        for j in range(k):
            if (idx == j).any():
                c[j] = px[idx == j].mean(0)
    return np.round(c)


def main():
    src = Image.open(SRC).convert('RGBA')
    a = np.array(src)
    ys, xs = np.nonzero(a[..., 3] > 10)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    crop = a[y0:y1, x0:x1].astype(np.float64) / 255.0
    sw, sh = x1 - x0, y1 - y0
    length = round(LENGTH_RATIO * STAND_HEIGHT)
    k = length / sw
    tw, th = length, max(1, round(sh * k))
    # premultiplied box downscale
    pm = crop.copy(); pm[..., :3] *= pm[..., 3:4]
    # per channel in 'F' mode (PIL can't box-resize float multichannel)
    chans = [np.array(Image.fromarray(pm[..., i].astype(np.float32), 'F').resize((tw, th), Image.BOX)) for i in range(4)]
    alpha = chans[3]
    out = np.zeros((th, tw, 4), np.uint8)
    on = alpha >= ALPHA_CUT
    for i in range(3):
        c = np.where(alpha > 1e-6, chans[i] / np.maximum(alpha, 1e-6), 0)
        out[..., i] = np.clip(np.round(c * 255), 0, 255).astype(np.uint8)
    # snap to the source's own colours (the box filter blends outline and glow into mud)
    pal = palette(crop)
    flat = out[..., :3].reshape(-1, 3).astype(np.float64)
    idx = ((flat[:, None, :] - pal[None, :, :]) ** 2).sum(2).argmin(1)
    out[..., :3] = pal[idx].reshape(th, tw, 3).astype(np.uint8)
    out[..., 3] = np.where(on, 255, 0)
    out[~on, :3] = 0
    Image.fromarray(out).save(OUT)
    # axis row of the blade: alpha-weighted mean y of the source columns along the blade
    blade = crop[:, 700 - x0:1450 - x0, 3]
    axis_y = float((blade * np.arange(sh)[:, None]).sum() / blade.sum())
    piv = [float(round(((GRIP_X0 + GRIP_X1) / 2 - x0) * k, 2)), float(round(axis_y * k, 2))]
    meta = {
        'source': 'assets/weapons/thread_sword/source/thread_sword_source.png',
        'sourceCrop': [int(x0), int(y0), int(sw), int(sh)],
        'w': tw, 'h': th, 'length': tw,
        'builtLengthRatio': LENGTH_RATIO, 'standHeight': STAND_HEIGHT,
        'pivot': piv,                       # grip centre: attached to the hand socket
        'tip': [tw, round(axis_y * k, 2)],   # point (blade axis)
        'pommel': [0, round(axis_y * k, 2)],
    }
    with open(META, 'w') as f:
        json.dump(meta, f, indent=2)
    # review sheet
    os.makedirs(os.path.dirname(SHEET), exist_ok=True)
    big = Image.fromarray(out).resize((tw * 8, th * 8), Image.NEAREST)
    srcv = Image.fromarray((crop * 255).astype(np.uint8)).resize((tw * 8, round(sh * tw * 8 / sw)), Image.LANCZOS)
    sheet = Image.new('RGBA', (tw * 8 + 16, srcv.height + big.height + 24), (24, 20, 32, 255))
    sheet.alpha_composite(srcv, (8, 8))
    sheet.alpha_composite(big, (8, srcv.height + 16))
    d = ImageDraw.Draw(sheet)
    px, py = 8 + piv[0] * 8, srcv.height + 16 + piv[1] * 8
    d.line([(px - 10, py), (px + 10, py)], fill=(80, 255, 120, 255)); d.line([(px, py - 10), (px, py + 10)], fill=(80, 255, 120, 255))
    sheet.save(SHEET)
    print(f'sprite {tw}x{th} (scale {k:.4f}), pivot {piv}, opaque px {int(on.sum())}')


if __name__ == '__main__':
    main()
