"""Back walls and terrain materials of STAGE 04 (지하 생명공학 연구소): from an ordinary laboratory to a place that has grown (명세 5, 21-31).

    python3 scripts/build_stage04_rooms.py   -> assets/characters/stage04/bl_<theme>.png, bl_materials.png, biolab_rooms.json

Strips repeat sideways and upwards from the floor; their clear parts show the far halls (build_stage04_backdrop.py)."""
from biolab_pixels import *

R = Random(404)
DIM = [mix(c, '#05090a', .5) for c in F]
W = 512


def shell(H, c=G[2], hi=G[5], w=64, h=64, seed=1, bolts=True):
    """A wall of large panels."""
    im, b = new(W, H, G[0]); q = Random(seed)
    for y in range(H - h, -h, -h):
        for x in range(0, W, w):
            t = q.choice([c, mix(c, G[0], .16), mix(c, hi, .07)]); b.r(t, x + 1, y + 1, w - 2, h - 2); b.r(mix(t, hi, .4), x + 1, y + 1, w - 2, 1); b.r(mix(t, hi, .18), x + 1, y + 1, 1, h - 2)
            if bolts: [b.r(mix(t, hi, .7), x + u, y + v, 1, 1) for u in (5, w - 6) for v in (5, h - 6)]
    return im, b


def dado(im, b, H, top, c, hi, seed, vents=True):
    q = Random(seed); b.r(G[0], 0, top, W, H - top)
    for x in range(0, W, 64):
        t = q.choice([c, mix(c, G[0], .14), mix(c, hi, .07)]); b.r(t, x + 1, top + 2, 62, H - top - 2); b.r(mix(t, hi, .5), x + 1, top + 2, 62, 1)
        if vents and q.random() < .35: [b.r(mix(t, G[0], .6), x + 12, top + 20 + k * 6, 40, 3) for k in range(5)]
    b.r(mix(hi, G[0], .1), 0, top, W, 2); b.r(mix(c, G[0], .5), 0, H - 9, W, 9); b.r(mix(c, hi, .4), 0, H - 9, W, 1)


def tray(b, y, n=4):
    """Cables lying in a tray."""
    b.r(G[0], 0, y, W, n * 3 + 5)
    for i in range(n): b.r((G[4], G[3], '#3a2020', G[5])[i % 4], 0, y + 2 + i * 3, W, 2)
    for x in range(14, W, 46): b.r(G[5], x, y - 3, 3, n * 3 + 9); b.r(G[7], x, y - 3, 1, n * 3 + 9)


def pilaster(b, x, H, c, hi, w=24):
    b.r(G[0], x - 1, 0, w + 2, H); b.r(c, x, 0, w, H); b.r(hi, x, 0, 1, H); b.r(mix(c, G[0], .4), x + w - 5, 0, 5, H); b.r(mix(c, G[0], .3), x + 7, 0, w - 15, H)
    for y in range(H - 40, 0, -64): b.r(G[0], x, y, w, 2); b.r(hi, x, y + 2, w, 1)


def entry():
    """The way down: raw concrete, form ties, an old transport tunnel."""
    H = 256; im, b = new(W, H, G[0]); q = Random(2)
    for x in range(0, W, 128):
        for y in (0, 128): t = q.choice(['#1a2221', '#1d2624', '#182020']); b.r(t, x + 1, y + 1, 126, 126); b.r('#2f3d3a', x + 1, y + 1, 126, 1); [ell(b, '#0d1312', x + u, y + v, 2.4) for u in (22, 104) for v in (24, 102)]; specks(im, q, (x + 4, y + 4, 118, 118), ['#212c2a', '#141b1a', '#25312e'], 60)
    for x in (52, 210, 344, 470): stain(im, q, x, 0, 26, 130, '#0a100f', 150)
    tray(b, 30, 5); pipe(b, (0, 62, W, 62), 11, '#2f403c', '#5e7a70', G[1]); [flange(b, x, 62, 11, False, '#3c504a', '#7f9c90') for x in (96, 300, 460)]
    dado(im, b, H, 196, '#202b29', '#4e675f', 4, False); b.r(G[6], 0, 206, W, 5); b.r(G[1], 0, 212, W, 2)
    stencil(b, 'B4', 150, 112, '#34443f', 9); stencil(b, 'BIO LAB', 330, 126, '#2c3b37', 5)
    b.p('#34443f', 470, 134, 490, 144, 470, 154); b.r('#34443f', 452, 140, 18, 8)
    for x in (0, 256): pilaster(b, x, H, '#263330', '#56706a', 30)
    tube_lamp(im, 70, 84, 44); tube_lamp(im, 326, 84, 44, True); red_lamp(im, 214, 92)
    return im


def shaft():
    im, b = new(256, 128, G[1])
    for x in range(0, 256, 32): b.r(G[2], x + 1, 0, 29, 128); b.r(G[4], x + 1, 0, 1, 128)
    for y in (0, 64): b.r(G[0], 0, y, 256, 3); b.r(G[4], 0, y + 3, 256, 1); rivets(b, 6, y + 8, 250, y + 8, 16, G[5])
    for x in (100, 220): b.r(G[0], x, 0, 7, 128); b.r(G[5], x + 1, 0, 3, 128); b.r(G[7], x + 1, 0, 1, 128)
    stain(im, R, 30, 4, 40, 90, F[1], 120)
    return im


def duct():
    im, b = new(256, 128, G[1])
    for x in range(0, 256, 64): b.r(G[2], x + 1, 0, 62, 128); b.r(G[4], x + 1, 0, 62, 1); b.r(G[4], x + 1, 0, 1, 128); b.p(G[1], x + 10, 20, x + 54, 20, x + 54, 108, x + 10, 108); b.l(G[3], x + 10, 20, x + 54, 20)
    hazard(b, 0, 116, 256, 6, 16, '#3b4c2c', G[0])
    return im


def office():
    """Ordinary: pale panels, a long row of observation windows, cork boards, clocks (명세 22: fairly normal)."""
    H = 256; im, b = shell(H, '#22302d', '#6d8a7e', 64, 64, 5, False); q = Random(9)
    b.r(G[0], 0, 0, W, 26); b.r('#1a2523', 0, 0, W, 24); b.r('#56706a', 0, 23, W, 1); [b.r('#0f1716', x, 4, 40, 14) for x in range(12, W, 64)]
    dado(im, b, H, 172, '#2a3a36', '#7f9c90', 6); b.r('#5d8272', 0, 180, W, 4); b.r('#3f5a50', 0, 186, W, 1)
    pane(im, 36, 66, 190, 86, '#3b4f49', '#8fae9f', mull=2); pane(im, 292, 66, 190, 86, '#3b4f49', '#8fae9f', broken=.42, q=q, mull=1)
    b = Pen(im); stencil(b, 'LAB 02', 62, 214, '#48605a', 4); b.r(G[0], 246, 74, 28, 38); b.r('#5a5440', 247, 75, 26, 36)
    for x, y, c in ((250, 78, G[9]), (261, 80, G[8]), (252, 92, G[8]), (262, 95, '#c8b48a')): b.r(c, x, y, 8, 10); b.r(G[5], x + 1, y + 3, 6, 1); b.r(G[5], x + 1, y + 5, 5, 1); b.r(R_[2], x + 3, y, 1, 1)
    for x in (92, 220, 348, 476): tube_lamp(im, x - 26, 34, 48, x != 348, 34, 150, 40)
    return im


def ward():
    """Rows of iron doors on two levels, each with its slit; a gallery between them."""
    H = 384; im, b = shell(H, '#182220', '#466058', 64, 64, 7); q = Random(6)
    tiles(b, 0, H - 130, W, 130, ['#1d2a27', '#1b2624', '#20302c'], '#0e1514', 16, q=q, miss=.05)
    for lvl, y in enumerate((H - 124, H - 288)):
        for i, x in enumerate(range(28, W, 128)):
            sh = (i + lvl * 2) % 5 == 3; b.r(G[0], x - 5, y - 6, 78, 120); b.r('#34463f', x - 4, y - 5, 76, 119); b.r('#6d8a7e', x - 4, y - 5, 76, 1); b.r(G[0], x, y, 68, 114)
            if sh: b.r('#070505', x + 1, y + 1, 66, 113); [b.r('#1b0b0d', x + 8 + k * 14, y + 20, 5, 94) for k in range(4)]; b.p('#2b3a36', x + 48, y, x + 67, y - 0, x + 67, y + 113, x + 54, y + 113); b.l('#6d8a7e', x + 48, y, x + 54, y + 113)
            else:
                b.r('#2a3935', x + 2, y + 2, 64, 112); b.r('#50685f', x + 2, y + 2, 64, 1); [b.r('#1f2c29', x + 2, y + v, 64, 3) for v in (34, 76)]; [b.r('#6d8a7e', x + u, y + v, 2, 2) for u in (7, 58) for v in (8, 48, 100)]
                b.r(G[0], x + 16, y + 14, 36, 12); b.r('#0d1715', x + 18, y + 16, 32, 8); [b.r('#50685f', x + 18 + u, y + 14, 2, 12) for u in (8, 16, 24)]; b.r(G[0], x + 52, y + 56, 8, 14); b.r('#8a9c8c', x + 53, y + 58, 6, 3); b.r((R_[2], '#4fae5c')[q.random() < .35], x + 54, y + 64, 3, 3)
                if q.random() < .5: [b.l('#4a6058', x + 22 + k * 5, y + 82, x + 14 + k * 5, y + 106) for k in range(4)]
    b.r(G[0], 0, H - 166, W, 12); b.r('#31433d', 0, H - 165, W, 10); b.r('#7f9c90', 0, H - 165, W, 1); hazard(b, 0, H - 161, W, 4, 16, '#4a4a26', G[0])
    b.r('#5d786d', 0, H - 190, W, 2); b.r('#31433d', 0, H - 178, W, 1); [b.r('#31433d', x, H - 190, 2, 25) for x in range(6, W, 32)]
    b.r(G[0], 0, 0, W, 60); tray(b, 12, 5); b.r('#263431', 0, 40, W, 16); b.r('#56706a', 0, 40, W, 1)
    for x in (126, 382): tube_lamp(im, x - 22, 62, 40, x == 382, 30, 200, 50)
    for x in (126, 382): red_lamp(im, x, H - 212 if x == 126 else H - 150, 70, 30)
    stain(im, q, 200, H - 100, 24, 90, F[2], 150); stain(im, q, 420, H - 250, 30, 80, F[1], 130)
    return im


def cell_in():
    im, b = new(256, 128); q = Random(4); tiles(b, 0, 0, 256, 128, ['#18211f', '#151d1c', '#1a2522'], '#0b1110', 16, q=q, miss=.08)
    for x in (20, 150): [b.l('#3a4d46', x + k * 5, 56, x + k * 5 + 1, 68) for k in range(4)]; b.l('#3a4d46', x - 3, 66, x + 19, 58)
    for x in (70, 200): [b.l(F[2], x + k * 6, 74, x + k * 6 - 9, 112) for k in range(4)]
    stain(im, q, 100, 30, 26, 80, F[1], 140)
    return im


def clinic():
    """The implant theatre: white tiles gone green, rails of lamps, a gallery window over it."""
    H = 384; im, b = new(W, H); q = Random(12); tiles(b, 0, 0, W, H, ['#263632', '#2a3b37', '#23322e'], '#141d1b', 16, '#8fae9f', q, .02)
    b.r(G[0], 0, 0, W, 40); b.r('#1a2523', 0, 0, W, 38); b.r('#5d786d', 0, 37, W, 1); tray(b, 10, 5)
    pane(im, 60, 92, 392, 96, '#40554e', '#9cb8aa', mull=5); b = Pen(im)
    b.r(G[0], 0, 214, W, 11); b.r('#3b4f49', 0, 215, W, 9); b.r('#9cb8aa', 0, 215, W, 1); b.r('#5d8272', 0, 226, W, 3)
    dado(im, b, H, 304, '#2f403b', '#8fae9f', 13); b.r('#8a2a2e', 0, 312, W, 3)
    for x in (20, 276):  # tanks of gas, gauges, drawers in the wall
        b.r(G[0], x, 240, 90, 56); b.r('#31433d', x + 1, 241, 88, 54); [b.r(G[0], x + 5 + i % 3 * 28, 246 + i // 3 * 24, 25, 20) or b.r('#43584f', x + 6 + i % 3 * 28, 247 + i // 3 * 24, 23, 18) or b.r('#9cb8aa', x + 14 + i % 3 * 28, 254 + i // 3 * 24, 7, 2) for i in range(6)]
        for k in range(3): ell(b, G[0], x + 126 + k * 26, 262, 10); ell(b, '#cfe0d4', x + 126 + k * 26, 262, 8); b.l(R_[1], x + 126 + k * 26, 262, x + 130 + k * 26, 257); b.r(G[5], x + 125 + k * 26, 272, 3, 32)
    stencil(b, 'AT-IMPLANT', 296, 340, '#4b635b', 4)
    for x in (110, 366): tube_lamp(im, x, 58, 60, True, 36, 250, 60, L[1])
    stain(im, q, 230, 226, 40, 76, F[2], 130); stain(im, q, 470, 226, 20, 90, F[1], 130)
    return im


def lab_under(H, seed): im, b = shell(H, '#131b1a', '#33463f', 64, 64, seed); return im, b


def flesh():
    """Walls that are no longer walls: panels and lamps can still be seen where it has not closed over them."""
    H = 512; im, b = lab_under(H, 3); q = Random(31); tray(b, 120, 4); tray(b, 380, 4)
    for x in (110, 366): b.r(G[0], x - 2, 200, 84, 60); b.r('#0d1614', x, 202, 80, 56); [b.r('#1e2e29', x + 4, 206 + k * 8, 72, 4) for k in range(6)]
    keep = [(150, 230, 74, 58), (406, 230, 74, 58), (256, 410, 66, 46), (20, 60, 60, 40)]; yy, xx = np.mgrid[0:H, 0:W]; m = .55 + noise(W, H, 64, 71) * .5 + noise(W, H, 16, 72) * .16
    for x, y, rx, ry in keep: dx = (xx - x + W / 2) % W - W / 2; m -= np.clip(1.5 - ((dx / rx) ** 2 + ((yy - y) / ry) ** 2), 0, 1.2)
    im.alpha_composite(folds(W, H, 33, [mix(c, '#05090a', .64) for c in F], 128, 6.5, m, None, .06)); b = Pen(im)
    for x, y, a in ((60, 300, 5), (300, 60, 1), (470, 330, 3.6), (200, 470, 4.6), (250, 180, .3), (420, 480, 5.4)): vein(b, q, x, y, a, 130, 4, mix(F[4], G[0], .6), mix(F[5], G[0], .5), '#0a0406')
    red_lamp(im, 150, 214, 80, 40); glow(im, 406, 230, 50, L[1], 40, 5); b.r(L[2], 384, 208, 40, 2)
    return im


def vat():
    """A hall of tanks: columns, gantries, pipes as thick as a man; open to the far rows."""
    H = 576; im, b = new(W, H); q = Random(17)
    for y in (70, 340): b.r(G[0], 0, y, W, 22); b.r('#1d2b28', 0, y + 1, W, 20); b.r('#4e675f', 0, y + 1, W, 1); b.r(G[1], 0, y + 13, W, 7); [b.r('#5d786d', x, y + 6, 1, 1) for x in range(8, W, 18)]
    pipe(b, (0, 40, W, 40), 20, '#22332c', '#4f7a5c', G[1]); pipe(b, (0, 312, W, 312), 14, '#2b2428', '#6b4048', G[1]); [flange(b, x, 40, 20, False, '#2f453c', '#6d9a7c') for x in (70, 330)]
    for x in (170, 426): pipe(b, (x, 40, x, 340), 11, '#22332c', '#4f7a5c', G[1]); b.r(Q[3], x - 1, 180, 2, 60)
    b.r('#5d786d', 0, 316, W, 2); [b.r('#2b3a36', x, 316, 2, 25) for x in range(10, W, 34)]
    dado(im, b, H, 470, '#1b2725', '#56706a', 18); b.r(Q[2], 0, 480, W, 3)
    for x in (0, 256): pilaster(b, x, H, '#22302d', '#5d786d', 34)
    b = Pen(im); stencil(b, 'CULTURE', 300, 520, '#33463f', 5)
    creep(im, q, 380, 60, 150, 60, DIM); creep(im, q, -20, 330, 120, 70, DIM); creep(im, q, 220, 452, 120, 40, DIM)
    for x in (110, 366): tube_lamp(im, x, 98, 44, x == 110, 30, 230, 60, Q[4] if x == 110 else L[1])
    return im


def nerve():
    """The reaction tests: a grid of needles in padded panels, looms of thread-thin cable."""
    H = 256; im, b = new(W, H, G[0]); q = Random(23)
    for x in range(0, W, 64):
        for y in range(0, H, 64):
            b.r('#17211f', x + 1, y + 1, 62, 62); b.r('#2e403b', x + 1, y + 1, 62, 1); b.p('#1c2826', x + 6, y + 10, x + 10, y + 6, x + 54, y + 6, x + 58, y + 10, x + 58, y + 54, x + 54, y + 58, x + 10, y + 58, x + 6, y + 54); b.r('#33463f', x + 10, y + 6, 44, 1)
            for u in range(16, 56, 10):
                for v in range(16, 56, 10): b.r(G[0], x + u, y + v, 3, 3); b.r('#8fae9f' if q.random() < .8 else R_[2], x + u + 1, y + v + 1, 1, 1)
    for k in range(9): y = 20 + k * 3; b.l(('#4a2028', '#2e403b', '#56706a')[k % 3], *[v for x in range(0, W + 1, 32) for v in (x, y + round(5 * sin(x / W * 2 * pi * 2 + k * .4)))])
    creep(im, q, 40, 150, 130, 70, DIM); creep(im, q, 330, -10, 140, 60, DIM)
    b = Pen(im); stencil(b, 'NERVE RESPONSE', 230, 214, '#3f554d', 4); tube_lamp(im, 180, 50, 40, True, 26, 160, 44); red_lamp(im, 470, 70)
    return im


def test():
    """The testing rooms past the grid: closed over, lit from inside."""
    im, b = new(256, 256, G[0]); q = Random(41)
    for x in range(0, 256, 64):
        for y in range(0, 256, 64): b.r('#151d1c', x + 1, y + 1, 62, 62); b.r('#26352f', x + 1, y + 1, 62, 1); [b.r('#4e675f', x + u, y + v, 1, 1) for u in range(16, 56, 10) for v in range(16, 56, 10)]
    yy, xx = np.mgrid[0:256, 0:256]; m = .5 + noise(256, 256, 64, 81) * .5 + noise(256, 256, 16, 82) * .16
    for x, y, rx, ry in ((70, 90, 62, 52), (196, 200, 50, 46)): m -= np.clip(1.5 - (((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2), 0, 1.2)
    im.alpha_composite(folds(256, 256, 83, [mix(mix(c, '#5a1c48', .28), '#04070a', .62) for c in F], 64, 5, m, None, .05)); b = Pen(im)
    for x, y, a in ((20, 200, 5), (150, 40, 2), (230, 120, 3)): vein(b, q, x, y, a, 80, 3, '#5a2440', '#94506a', '#0a0408')
    return im


def vault():
    """Reinforced: slabs as thick as doors, locking bars, what tried to get out still in the steel."""
    H = 384; im, b = new(W, H, G[0]); q = Random(8)
    for x in range(0, W, 128):
        for y in range(0, H, 128):
            t = q.choice(['#1c2423', '#1a2120', '#1f2827']); b.r(t, x + 2, y + 2, 124, 124); b.r('#4a5a57', x + 2, y + 2, 124, 2); b.r('#34413f', x + 2, y + 2, 2, 124); b.r('#0f1514', x + 2, y + 120, 124, 6)
            b.p('#141b1a', x + 18, y + 26, x + 26, y + 18, x + 102, y + 18, x + 110, y + 26, x + 110, y + 102, x + 102, y + 110, x + 26, y + 110, x + 18, y + 102); b.l('#3a4947', x + 18, y + 102, x + 18, y + 26, x + 26, y + 18, x + 102, y + 18)
            for u in (9, 119):
                for v in (10, 64, 116): ell(b, G[0], x + u, y + v, 4); ell(b, '#5f7370', x + u, y + v, 3); b.r('#a6beb8', x + u - 1, y + v - 2, 2, 1)
    for x in (128, 384): b.r(G[0], x - 14, 0, 28, H); b.r('#2a3634', x - 13, 0, 26, H); b.r('#667c78', x - 13, 0, 2, H); [b.r(G[0], x - 13, y, 26, 8) or b.r('#8a2a26', x - 9, y + 2, 18, 4) for y in range(30, H, 96)]
    for x, y in ((190, 140), (40, 260), (440, 60)): [b.l('#0a0e0e', x + k * 11, y, x + k * 11 - 24, y + 54, w=4) or b.l('#8a9c98', x + k * 11 + 2, y, x + k * 11 - 22, y + 54) for k in range(3)]
    hazard(b, 0, H - 26, W, 8, 24, '#5c4d1e', '#0d0f0c'); b.r('#667c78', 0, H - 28, W, 1)
    creep(im, q, 230, 290, 110, 56, DIM); creep(im, q, 440, 200, 100, 60, DIM)
    for x in (64, 320): red_lamp(im, x, 60, 90, 60)
    tube_lamp(im, 230, 12, 44, True, 24, 260, 50); stencil(Pen(im), 'HIGH RISK', 296, 340, '#5a2a28', 4)
    return im


def data():
    """AT energy analysis: racks, dials, glass over the far hall, conduits that still carry a charge."""
    H = 448; im, b = shell(H, '#16201f', '#48605a', 64, 64, 14); q = Random(15)
    pane(im, 150, 70, 212, 120, '#33463f', '#8fae9f', mull=3); b = Pen(im)
    for x in (12, 384):
        for y in (60, 260):
            b.r(G[0], x, y, 112, 130); b.r('#1d2928', x + 2, y + 2, 108, 126)
            for r in range(9): yy = y + 6 + r * 13; b.r('#0b1110', x + 5, yy, 102, 11); b.r('#33463f', x + 5, yy, 102, 1); [b.r(q.choice(['#4fd6c8', '#2a7a74', '#2a7a74', '#8fae9f', R_[2]]), x + 9 + k * 6, yy + 4, 3, 2) for k in range(15) if q.random() < .62]
    for x in (136, 370): b.r(G[0], x - 5, 0, 12, H); b.r(A[0], x - 3, 0, 8, H); b.r(A[1], x - 1, 0, 3, H); [b.r('#3b4f49', x - 7, y, 16, 7) or b.r('#8fae9f', x - 7, y, 16, 1) for y in range(30, H, 70)]
    b.r(G[0], 0, 218, W, 16); b.r('#2a3a36', 0, 219, W, 14); b.r('#7f9c90', 0, 219, W, 1)
    b.r(G[0], 156, 262, 200, 90); b.r('#0a1413', 158, 264, 196, 86); [b.r('#12302c', 158, 264 + k * 14, 196, 1) for k in range(6)]; b.l('#4fd6c8', *[v for i in range(0, 194, 3) for v in (160 + i, 308 - 26 * sin(i * .09) * (1 - i / 260) - (18 if i % 63 == 30 else 0))])
    dado(im, b, H, 392, '#202d2a', '#6d8a7e', 16); stencil(b, 'AT ENERGY', 170, 410, '#46605a', 4)
    for x in (56, 420): tube_lamp(im, x, 24, 44, True, 24, 180, 50)
    creep(im, q, 330, 200, 90, 50, DIM)
    return im


def store():
    im, b = new(256, 128, G[1]); q = Random(3)
    for y in (0, 42, 84):
        b.r(G[0], 0, y + 36, 256, 6); b.r('#4e675f', 0, y + 36, 256, 1); x = 4
        while x < 244: w = q.randrange(12, 26); h = q.randrange(14, 32); c = q.choice(['#263633', '#33463f', '#1f3b3a', '#3a3230']); b.r(G[0], x, y + 36 - h, w, h); b.r(c, x + 1, y + 37 - h, w - 2, h - 1); b.r(mix(c, L[1], .3), x + 1, y + 37 - h, w - 2, 1); b.r(q.choice(['#4fd6c8', G[8], G[8], R_[2]]), x + 4, y + 43 - h, 3, 2); x += w + q.randrange(2, 9)
    for x in (0, 128): b.r(G[0], x, 0, 6, 128); b.r('#4e675f', x + 1, 0, 3, 128)
    return im


def central():
    """The middle of it all: a round of screens, galleries, and the growth hanging down from the roof."""
    H = 384; im, b = shell(H, '#1b2624', '#5d786d', 64, 64, 19); q = Random(55)
    pane(im, 60, 60, 160, 96, '#3b4f49', '#a6beaf', mull=1); pane(im, 300, 60, 160, 96, '#3b4f49', '#a6beaf', broken=.4, q=q, mull=1); b = Pen(im)
    b.r(G[0], 0, 178, W, 14); b.r('#31433d', 0, 179, W, 12); b.r('#8fae9f', 0, 179, W, 1)
    for i, x in enumerate(range(20, W, 82)):
        b.r(G[0], x, 206, 66, 46); b.r('#0a1614', x + 2, 208, 62, 42); c = ('#4fae7c', R_[2], '#4fae7c')[i % 3]
        if i % 3 == 1: b.p(R_[1], x + 33, 214, x + 46, 238, x + 20, 238); b.r(R_[3], x + 32, 222, 2, 8); b.r(R_[3], x + 32, 233, 2, 2)
        else: [b.r(mix(c, '#0a1614', .4 if k % 2 else .1), x + 6, 213 + k * 6, q.randrange(14, 50), 2) for k in range(6)]
        b.r('#4e675f', x + 30, 252, 6, 12)
    dado(im, b, H, 280, '#26342f', '#8fae9f', 20); b.r('#8a2a2e', 0, 290, W, 3); stencil(b, 'CENTRAL', 60, 318, '#46605a', 6)
    for x in (0, 256): pilaster(b, x, H, '#2a3a36', '#7f9c90', 30)
    creep(im, q, 200, -26, 190, 84, DIM); creep(im, q, 440, 150, 110, 60, DIM); creep(im, q, 20, 340, 100, 60, DIM)
    for x in (120, 384): tube_lamp(im, x, 28, 50, x == 120, 30, 240, 60)
    red_lamp(im, 250, 160, 90, 50)
    return im


def final():
    """Clean again, and that is worse: polished dark panels, one line of light, a red one under it."""
    H = 256; im, b = new(W, H, G[0])
    for x in range(0, W, 128): b.r('#1a2322', x + 1, 0, 126, H); b.r('#3b4b48', x + 1, 0, 1, H); b.p('#1f2a28', x + 12, 40, x + 24, 28, x + 104, 28, x + 116, 40, x + 116, 196, x + 104, 208, x + 24, 208, x + 12, 196); b.l('#56706a', x + 12, 40, x + 24, 28, x + 104, 28, x + 116, 40); b.r('#121918', x + 30, 60, 68, 116); b.r('#33433f', x + 30, 60, 68, 1)
    b.r(G[0], 0, 214, W, 42); b.r('#22302d', 0, 216, W, 40); b.r('#7f9c90', 0, 216, W, 1); b.r(R_[0], 0, 226, W, 4); b.r(R_[2], 0, 227, W, 1)
    b.r(G[0], 0, 0, W, 18); b.r('#2a3a36', 0, 0, W, 16); b.r(L[1], 0, 13, W, 2); b.r(L[3], 0, 14, W, 1)
    layer = fade(im, L[1], 16, 130, 34, 0); im.alpha_composite(layer)
    return im


def final_lab():
    """What is on the other side of the last door: the implant frames of the director, waiting."""
    H = 384; im, b = shell(H, '#1c2726', '#5d786d', 64, 64, 29); q = Random(61)
    pane(im, 40, 60, 432, 120, '#31433d', '#8fae9f', mull=5); b = Pen(im)
    b.r(G[0], 0, 200, W, 14); b.r('#31433d', 0, 201, W, 12); b.r('#a6beaf', 0, 201, W, 1)
    for x in (70, 326):  # a frame with arms, hanging over an empty chair
        b.r(G[0], x, 0, 120, 26); b.r('#2f403b', x + 2, 0, 116, 24); b.r('#9cb8aa', x + 2, 23, 116, 1); b.r(G[0], x + 50, 26, 20, 130); b.r('#3b4f49', x + 52, 26, 16, 128); b.r('#9cb8aa', x + 52, 26, 2, 128)
        for s in (-1, 1):
            for k in range(2): ax, ay = x + 60 + s * 10, 70 + k * 50; b.l(G[0], ax, ay, ax + s * 46, ay - 14, ax + s * 38, ay + 46, w=9); b.l('#56706a', ax, ay, ax + s * 46, ay - 14, ax + s * 38, ay + 46, w=6); b.l('#cfe0d4', ax, ay - 2, ax + s * 46, ay - 16); ell(b, '#8fae9f', ax + s * 46, ay - 14, 5); b.l(L[3], ax + s * 38, ay + 46, ax + s * 32, ay + 62, w=2)
        glow(im, x + 60, 250, 60, A[2], 44, 5); b = Pen(im); b.p(G[0], x + 20, 384, x + 26, 300, x + 40, 236, x + 60, 228, x + 72, 300, x + 104, 306, x + 104, 384); b.p('#2f403b', x + 24, 384, x + 30, 302, x + 43, 240, x + 58, 233, x + 69, 304, x + 100, 310, x + 100, 384); b.l('#a6beaf', x + 43, 240, x + 58, 233, x + 69, 304, x + 100, 310); b.r(A[2], x + 48, 250, 4, 40)
    dado(im, b, H, 330, '#24322e', '#8fae9f', 30)
    for x in (30, 230, 440): tube_lamp(im, x, 40, 50, True, 30, 260, 60)
    return im


ROOMS = {'entry': entry, 'shaft': shaft, 'duct': duct, 'office': office, 'ward': ward, 'cellIn': cell_in, 'clinic': clinic, 'flesh': flesh, 'vat': vat, 'nerve': nerve, 'test': test, 'vault': vault, 'data': data, 'store': store, 'central': central, 'final': final, 'finalLab': final_lab}

# ================================================================== terrain materials: 256x256, seamless
M = 256


def plates(w, h, tones, hi, dark, seed, rivet=True):
    im = canvas(M, M); b = Pen(im); q = Random(seed)
    for y in range(0, M, h):
        for x in range(0, M, w):
            t = q.choice(tones); b.r(dark, x, y, w, h); b.r(t, x + 1, y + 1, w - 2, h - 2); b.r(mix(t, hi, .4), x + 1, y + 1, w - 2, 1)
            if rivet: [b.r(mix(t, hi, .8), x + u, y + v, 1, 1) for u in (4, w - 5) for v in (4, h - 5)]
    return im, b, q


def m_concrete():
    im, b, q = plates(128, 64, ['#232d2b', '#26312f', '#202928'], '#6b8078', '#101615', 1, False); specks(im, q, (2, 2, 250, 250), ['#2c3835', '#1a2220', '#303d3a'], 420)
    for x, y in ((64, 32), (192, 96), (64, 160), (192, 224)): ell(b, '#131a19', x, y, 3)
    for x in (20, 150): b.l('#121817', x, 10, x + 18, 34, x + 10, 60, x + 30, 92)
    return im


def m_lab():
    im, b, q = plates(64, 64, ['#2a3835', '#2d3c38', '#273431'], '#8fae9f', '#121918', 2)
    for x, y in ((64, 0), (192, 128)): [b.r('#1a2422', x + 12, y + 18 + k * 6, 40, 3) for k in range(5)]
    return im


def m_cell():
    im = canvas(M, M); b = Pen(im); q = Random(5); tiles(b, 0, 0, M, M, ['#202d2a', '#1d2927', '#243330'], '#0e1514', 16, '#7f9c90', q, .04)
    for y in (0, 128): b.r('#0b1110', 0, y, M, 14); b.r('#33463f', 0, y + 1, M, 12); b.r('#7f9c90', 0, y + 1, M, 1); [b.r('#8fae9f', x, y + 6, 2, 2) for x in range(8, M, 32)]
    return im


def m_clinic():
    im = canvas(M, M); b = Pen(im); q = Random(6); tiles(b, 0, 0, M, M, ['#33463f', '#384c45', '#2f413b'], '#17211f', 32, '#b4cfc0', q)
    for x in (0, 128): b.r('#17211f', x, 0, 6, M); b.r('#4b635b', x + 1, 0, 4, M)
    stain(im, q, 80, 34, 40, 90, F[2], 120)
    return im


def m_flesh():
    q = Random(9); im = folds(M, M, 91, [mix(c, '#0a0608', .34) for c in F], 128, 8.5); b = Pen(im)
    for x, y, a in ((60, 60, .6), (170, 90, 2.2), (90, 180, 5.6), (200, 200, 3.8)): vein(b, q, x, y, a, 42, 3, '#7a2c34', '#c06a60', '#0c0407', 0)
    for x, y in ((40, 120), (150, 40), (220, 150), (110, 226)): ell(b, '#0c0407', x, y, 7, 5); ell(b, '#2b0b12', x, y, 5, 3); b.r('#c06a60', x - 4, y - 5, 6, 1)
    return im


def m_vat():
    im, b, q = plates(64, 32, ['#223029', '#1f2c27', '#25352d'], '#6d9a7c', '#0d1411', 8)
    for y in (64, 192): b.r('#0d1411', 0, y, M, 16); b.r('#1c4224', 0, y + 2, M, 12); b.r('#4c8a44', 0, y + 4, M, 2); [b.r('#2f403a', x, y, 10, 16) or b.r('#7f9c90', x, y, 10, 1) for x in range(12, M, 64)]
    return im


def m_nerve():
    im, b, q = plates(32, 32, ['#1f2b29', '#1c2725', '#22302d'], '#6d8a7e', '#0d1312', 10, False)
    for x in range(0, M, 32):
        for y in range(0, M, 32): b.r('#0d1312', x + 13, y + 13, 6, 6); b.r(q.choice(['#a6beaf', '#a6beaf', '#a6beaf', '#d0544c']), x + 15, y + 15, 2, 2)
    return im


def m_vault():
    im, b, q = plates(128, 64, ['#293331', '#25302e', '#2d3836'], '#8a9f9a', '#0c1110', 11, False)
    for x in range(0, M, 128):
        for y in range(0, M, 64): [ell(b, '#0c1110', x + u, y + v, 4) or ell(b, '#667a76', x + u, y + v, 3) or b.r('#b4c8c2', x + u - 1, y + v - 2, 2, 1) for u in (9, 118) for v in (10, 53)]; b.r('#1a2321', x + 24, y + 18, 80, 28); b.r('#48585300'[:7], x + 24, y + 45, 80, 1)
    for x, y in ((40, 70), (180, 134)): [b.l('#0c1110', x + k * 9, y, x + k * 9 - 18, y + 44, w=3) or b.l('#8a9f9a', x + k * 9 + 1, y, x + k * 9 - 17, y + 44) for k in range(3)]
    return im


def m_data():
    im, b, q = plates(64, 64, ['#1d2927', '#1a2523', '#202d2b'], '#7f9c90', '#0b1110', 12)
    for x in (32, 160): b.r('#0b1110', x, 0, 8, M); b.r(A[0], x + 2, 0, 4, M); b.r(A[1], x + 3, 0, 1, M)
    return im


def m_catwalk():
    im = canvas(M, M); b = Pen(im); b.r('#22302d', 0, 0, M, M)
    for y in range(0, M, 6): b.r('#3b4f49', 0, y, M, 2)
    for x in range(0, M, 12): b.r('#7f9c90', x, 0, 2, M)
    return im


MATS = {'concrete': m_concrete, 'lab': m_lab, 'cell': m_cell, 'clinic': m_clinic, 'flesh': m_flesh, 'vat': m_vat, 'nerve': m_nerve, 'vault': m_vault, 'data': m_data, 'catwalk': m_catwalk}

if __name__ == '__main__':
    out = {'rooms': {n: save(f(), f'bl_{n}.png') for n, f in ROOMS.items()}, 'materials': {n: i for i, n in enumerate(MATS)}}
    cols = 4; big = canvas(M * cols, M * math.ceil(len(MATS) / cols))
    for i, f in enumerate(MATS.values()): big.paste(f(), (M * (i % cols), M * (i // cols)))
    out['mat'] = {**save(big, 'bl_materials.png'), 'cols': cols, 'size': M}
    (OUT / 'biolab_rooms.json').write_text(json.dumps(out, indent=1) + '\n'); print(len(ROOMS), len(MATS))
