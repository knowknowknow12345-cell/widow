"""Victor Cross's combat sprite: split the supplied full figure into 19 articulated parts.

    python3 scripts/build_victor_parts.py       (then scripts/build_victor.py poses them)

Same cutter as Han Soyul's and 정보상's (`build_han_soyul.py`): every visible pixel of the original is owned by exactly
one part, only what another part hides is filled in with the original's own colours, the result is put together again
and compared. Coordinates are px of source/original.webp (1122 x 1402). He faces right with his chest to the viewer,
so his RIGHT arm and leg are the ones on the left of the picture (`_r`, near), his left ones are `_l` (far).
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import build_han_soyul as B

B.ROOT = Path(__file__).resolve().parents[1] / 'assets/characters/victor'
B.RIG = json.loads((B.ROOT / 'rig/rig_config.json').read_text())
B.LAYERS = B.RIG['layers']
B.INDEX = {layer[0]: i + 1 for i, layer in enumerate(B.LAYERS)}
B.JOINT = {j[0]: j[2:4] for j in B.RIG['joints']}

# Later cuts win.
CUTS = [
    ('torso', 0,0, 1121,0, 1121,626, 0,626),
    ('pelvis', 510,622, 700,622, 712,790, 480,790),
    ('coat_back', 340,850, 780,850, 780,985, 340,985),
    # legs
    ('foot_l', 560,1240, 860,1240, 860,1401, 560,1401),
    ('foot_r', 290,1240, 470,1240, 470,1401, 290,1401),
    ('shin_l', 540,1036, 730,1036, 724,1262, 700,1254, 672,1262, 640,1272, 612,1286, 600,1296, 566,1296),
    ('shin_r', 320,1036, 512,1036, 480,1160, 470,1262, 456,1292, 438,1276, 415,1266, 380,1264, 362,1274, 350,1292, 325,1292),
    ('thigh_l', 613,772, 640,782, 716,760, 712,850, 716,1040, 560,1040, 570,985, 586,962, 586,940, 580,905, 571,886, 590,850),
    ('thigh_r', 478,775, 560,786, 613,770, 590,850, 566,888, 552,918, 536,962, 520,972, 512,1000, 505,1040, 345,1040, 372,1000, 392,962, 406,942, 404,862, 470,866),
    # the open coat below the waist
    ('coat_tail_r', 396,622, 536,622, 530,702, 514,706, 498,790, 484,866, 402,866, 396,862, 374,882, 366,910, 366,962, 320,962, 330,870, 344,780),
    ('coat_tail_l', 679,622, 712,622, 728,680, 742,790, 764,850, 764,906, 740,906, 736,890, 716,872, 704,790, 692,756, 690,704, 679,696),
    # far arm (his left): the sleeve comes out from behind the lapel
    ('hand_l', 766,758, 790,764, 830,770, 890,762, 890,930, 766,930),
    ('forearm_l', 726,676, 740,652, 752,634, 788,610, 838,610, 856,640, 850,704, 884,716, 884,768, 846,772, 826,762, 800,760, 786,768, 776,762, 782,722),
    ('upper_arm_l', 776,340, 812,392, 812,470, 836,520, 850,555, 876,590, 872,650, 852,650, 836,620, 816,614, 790,614, 764,628, 748,646, 736,676, 712,646, 714,610, 716,560, 730,528, 748,496, 762,466, 774,446, 778,400, 770,352),
    # near arm (his right)
    ('hand_r', 226,776, 256,768, 290,756, 336,748, 384,772, 388,866, 372,868, 368,880, 378,900, 364,918, 330,930, 226,905),
    ('coat_tail_r', 344,828, 351,830, 354,846, 362,864, 372,870, 368,884, 358,880, 352,864, 345,856),
    ('forearm_r', 208,668, 226,634, 240,614, 282,604, 326,608, 340,628, 348,660, 334,704, 336,752, 300,752, 270,762, 238,776, 226,770, 230,700),
    ('upper_arm_r', 236,346, 270,350, 300,342, 340,340, 368,354, 386,376, 398,412, 404,440, 406,470, 404,520, 388,545, 380,566, 382,590, 370,606, 368,650, 346,662, 338,626, 322,608, 268,606, 240,612, 226,632, 216,664, 180,650, 180,340),
    # head and neck
    ('neck', 474,236, 500,214, 530,232, 548,252, 604,280, 622,286, 612,332, 596,336, 580,333, 543,331, 539,300, 506,282, 476,264),
    ('head', 400,0, 710,0, 710,210, 668,286, 624,284, 604,279, 566,262, 544,248, 534,232, 520,236, 504,216, 484,234, 468,234, 466,200, 400,200),
]

def cut_layers(a):
    m = np.zeros(a.shape[:2], np.uint8)
    for name, *p in CUTS:
        m[B.polygon(*p)] = B.INDEX[name]
    # what a polygon cannot follow: the coat seen between the fingers of the near hand, the lining behind the legs
    r, g, b = (a[:, :, i].astype(int) for i in range(3))
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    cloth = ((np.minimum(np.minimum(r, g), b) > 170) & (r - b < 40)) | ((abs(r - 150) < 34) & (abs(g - 122) < 30) & (abs(b - 138) < 34))
    m[(m == B.INDEX['hand_r']) & cloth & (xx > 334)] = B.INDEX['coat_tail_r']
    purple = (b - g > 38) & (r - g > 14) & (yy > 850) & (yy < 965)
    m[purple & np.isin(m, [B.INDEX[n] for n in ('thigh_l', 'thigh_r', 'coat_tail_r', 'coat_tail_l')])] = B.INDEX['coat_back']
    visible = a[:, :, 3] >= 128
    keep = np.zeros_like(visible)  # slivers a straight cut leaves behind go to the neighbour they touch
    for name, i in B.INDEX.items():
        lab, n = B.nd.label((m == i) & visible, np.ones((3, 3)))
        if not n: raise ValueError('No visible pixels: ' + name)
        size = np.bincount(lab.ravel())[1:]
        keep |= np.isin(lab, np.where(size >= min(400, size.max()))[0] + 1)
    y, x = B.nd.distance_transform_edt(~keep, return_distances=False, return_indices=True)
    m = m[y, x]
    m[a[:, :, 3] == 0] = 0
    return m

B.cut_layers = cut_layers
B.PALETTE = {
    'ink': (612, 23), 'coat': (320, 420), 'coatShade': (290, 430), 'lining': (565, 940), 'trousers': (590, 1060), 'trouserInk': (640, 860),
    'shirt': (470, 290), 'skin': (560, 150), 'skinShade': (585, 290), 'hair': (520, 65), 'boot': (610, 1330), 'belt': (570, 645),
}
B.PADS = {
    # the inside of the coat goes on behind him, from the waist to the hem
    'coat_back': [('lining', 430,560, 700,560, 730,760, 745,900, 730,945, 585,962, 480,962, 370,945, 390,800)],
    'coat_tail_r': [('coat', 410,560, 520,560, 530,640, 410,640), ('coatShade', 340,770, 400,770, 380,900, 340,940)],
    'coat_tail_l': [('coat', 684,560, 706,560, 716,640, 684,640)],
    # his side under the near arm, and the coat going on under the tails
    'torso': [('coatShade', 300,330, 420,330, 420,600, 400,590, 384,540, 340,470, 296,410), ('coat', 700,340, 790,350, 790,430, 730,560, 700,560),
              ('coat', 405,560, 530,560, 530,690, 470,700, 412,680), ('trouserInk', 530,560, 684,560, 684,660, 530,660), ('coat', 684,560, 712,560, 720,680, 690,690)],
    'pelvis': [('trouserInk', 470,600, 700,600, 706,790, 640,830, 600,800, 560,830, 485,795)],
    'neck': [('skin', 490,200, 580,200, 610,270, 610,370, 550,370, 520,300)],
    'head': [('hair', 480,190, 510,190, 510,230, 484,230)],
    # the sleeve under the far lapel
    'upper_arm_l': [('coatShade', 712,392, 800,380, 806,470, 790,560, 712,640), ('coat', 740,385, 800,380, 806,470, 770,520)],
    'thigh_r': [('trousers', 418,850, 428,790, 455,745, 500,722, 560,720, 580,800, 540,890, 412,890)],
    'thigh_l': [('trousers', 590,720, 700,720, 712,880, 600,880)],
}
B.JOINS = {
    'hand_r': [('RightHand', 40, 'skin')], 'hand_l': [('LeftHand', 36, 'skin')],
    'forearm_r': [('RightForearm', 54, 'skinShade')], 'forearm_l': [('LeftForearm', 48, 'skinShade')],
    'upper_arm_l': [('LeftUpperArm', 58, 'coat')],
    'thigh_r': [('RightThigh', 62, 'trousers')], 'thigh_l': [('LeftThigh', 58, 'trousers')],
    'shin_r': [('RightShin', 66, 'trousers')], 'shin_l': [('LeftShin', 62, 'trousers')],
    'foot_r': [('RightFoot', 44, 'boot')], 'foot_l': [('LeftFoot', 48, 'boot')],
}

# The combat head keeps its own drawing; while he shouts or clenches his teeth it wears the mouth of one of the supplied
# expressions (turned round, because those look left): name -> (picture, outline of the mouth in it)
MOUTHS = {
    'grit': ('head_serious', (330,735, 380,700, 520,680, 585,668, 575,720, 500,752, 350,760)),
    'grin': ('head_lecherous', (330,705, 400,722, 520,690, 600,630, 590,700, 520,760, 400,772, 345,740)),
    'talk': ('head_exhausted', (355,715, 420,690, 530,715, 540,765, 400,795, 365,780)),
    'surprise': ('head_surprised', (345,785, 400,755, 470,800, 470,850, 420,880, 365,870)),
}


def mouths():
    portraits = B.ROOT.parents[1] / 'portraits/victor_cross/source'
    head = Image.open(B.ROOT / 'parts/head.png').convert('RGBA')
    left, top = next(p['bounds'][:2] for p in json.loads((B.ROOT / 'rig/parts.json').read_text())['parts'] if p['name'] == 'head')
    skin = head.getpixel((B.PALETTE['skin'][0] - left, B.PALETTE['skin'][1] - top))
    for name, (file, outline) in MOUTHS.items():
        src = Image.open(portraits / f'{file}.webp').convert('RGBA')
        mask = Image.new('L', src.size); ImageDraw.Draw(mask).polygon(outline, 255)
        src.putalpha(mask)
        m = src.crop(mask.getbbox()).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        k = 78 / m.width if name in ('grit', 'grin') else 54 / m.width
        m = m.resize((round(m.width * k), round(m.height * k)), Image.Resampling.NEAREST)
        out = head.copy()
        ImageDraw.Draw(out).polygon([(x - left, y - top) for x, y in ((586, 214), (618, 220), (646, 222), (646, 240), (590, 236))], skin)
        right = 650 if name in ('grit', 'grin') else 646
        out.alpha_composite(m, (right - m.width - left, 232 - m.height // 2 - top))
        out.save(B.ROOT / f'parts/head_{name}.png')


if __name__ == '__main__':
    B.main()
    mouths()
