#!/usr/bin/env python3
"""
Widow's standing illustration (과거·현재 위도우 표정 파츠 시스템): the user's eleven pictures in
assets/portraits/widow_v3/source (never written to) -> one body per era, one fixed head base per era, and for each of
the nine expressions only the parts that change, with their measured places.

    python3 scripts/build_widow_standing.py            # assets + expression_config.json per era
    python3 scripts/check_widow_standing.py [outDir]   # previews and the pixel checks

No face is drawn or generated here. The base is the era's plain picture with its eyes, brows and mouth taken out:
skin and hair are filled from the colours around, and only the hair lines that ran on under them are joined up
(their ends measured in the original). Every other expression is moved onto that base by its beauty mark (upper
face) and jaw (mouth), its tone matched to the base's skin, and what differs from the base inside the part's
outline becomes the part. The brows lie under the bangs; the ends of the lashes stay over the side hair, as drawn.
"""
import json
import shutil
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from standing_parts import crop, like, load, over, part, poly, shifted, smooth, spline, spread, stroke, u8

ROOT = Path(__file__).resolve().parents[1] / 'assets/portraits/widow_v3'
SRC = ROOT / 'source'
BLACK=(16,10,12)
def rest(img, holes, regions, strokes):
    """holes: polygons; regions: [(poly, sample colour, tolerance)] painted in order; strokes over."""
    rgb=img[...,:3]; H=poly(rgb.shape,*holes); H=np.clip(cv2.GaussianBlur(H,(0,0),.8),0,1)
    free=(H<.01).astype(float); out=rgb.copy()
    for p,c,tol in regions:
        m=poly(rgb.shape,p); k=cv2.erode(free*(m>.99)*like(rgb,c,tol),np.ones((3,3)))
        F=spread(rgb,k); out=out*(1-m[...,None])+F*m[...,None]
    # the parts of regions outside the holes stay the original
    for s in strokes: stroke(out,*s)
    r=img.copy(); r[...,:3]=rgb*(1-H[...,None])+out*H[...,None]
    return r,H
def off(c,dx,dy=0): return [(x+dx,y+dy) for x,y in c]
def past(img):
    bangR=[(1076.4,380),(1069.1,390),(1064.1,398),(1061.4,402),(1054.5,412.5),(1046.5,424),(1037,436),(1026.8,448),(1018.5,457),(1007.5,467),(995.5,477.5),(984.5,487.5),(975.3,495.5),(968,501)]
    strand=[(975,258),(976.6,290),(973.1,320),(970.3,340),(966.7,360),(961.2,383),(956.8,400),(948.5,425),(935.3,456),(919,485)]
    bangL=[(757,391.5),(764,389.2),(780,383.8),(800,376),(812,370.7),(830,364),(845,357.8),(860,351.1),(870,345.3),(880,339.6),(900,330),(920,315),(940,297),(960,275),(973,256)]
    band=[(1081.5,400),(1082.5,410),(1083.1,420),(1082.9,430),(1081.3,442),(1078.6,450),(1074.8,458),(1070.6,466),(1062,485),(1053,506),(1043,528),(1039.6,536),(1036.2,545)]
    lil=[(1088.5,400),(1089.4,420),(1088.1,440),(1085.3,455),(1082.9,464),(1078.8,484),(1073.8,504),(1071.2,512),(1067.7,520),(1062.6,530),(1056.4,540)]
    rl=[(1118,440),(1115.2,464),(1112.2,476),(1110.4,482),(1108.3,488),(1106,494),(1103.5,500),(1100.5,506),(1088,530)]
    b,l,g=spline(band),spline(lil),spline(rl); bl,s=spline(bangL),spline(strand); br=spline(bangR)
    holes=[[(696,368),(730,377),(755,385),(762,386),(762,432),(753,434),(738,424),(696,376)],
      [(763,393),*off(bangL[2:5],0,6),(822,374),(850,361),(866,352),(885,348),(925,350),(945,368),(951,386),(941,425),(929,454),(922,462),(905,479),(860,479),(812,475),(790,466),(757,444),(757,393)],[(752,383),(766,382),(790,374),(806,372),(806,384),(780,392),(752,398)],
      [(785,366),(796,361.5),(806,357.5),(838,349),(858,346),(862,358),(845,366),(815,374),(786,369)],
      [(1026,404),(1050,402),(1062,402),(1080,427),(1091,430),(1091,451),(1062,433),(1046,423),(1026,414)],
      [(1046,428),(1036,441),(1030,449),(1015,459),(990,480),(977,496),(980,508),(990,514),(1012,527),(1044,536),(1053,530),(1062,536),(1080,508),(1108,498),(1112,488),(1113,479),(1092,476),(1096,466),(1088,464),(1070,464),(1080,440),(1068,430)],[(872,596),(900,598),(964,613),(966,636),(925,637),(876,618)]]
    regions=[([(690,340),(757,340),(757,470),(690,470)],(241,213,227),16),
      ([(757,330),(757,392),*bl,(900,240)],(241,213,227),18),
      ([(757,392),*bl,*s,(912,560),(1000,560),(985,660),(840,660),(757,500)],(253,210,206),14),
      ([*br[::-1],(1040,340),(985,300),(935,480)],(241,213,227),16),
      ([*br,(965,520),(1000,560),*b[::-1]],(253,210,206),16),
      ([*b,*l[::-1]],(33,27,27),26),
      ([*l,*g[::-1]],(200,170,192),26)]
    strokes=[([(756.8,379),(756.4,390),(755.6,410),(755.5,430),(755.8,440)],[4,3.8,3.8],BLACK),
      (bangL[:10],[3,3.6,4.2,4.4],BLACK),(bangR,[5,4.2,4,3.8,3.8,3.8],BLACK),(rl[2:8],[2.9,2.9,2.6],BLACK),
      ([(742.5,398),(744,412),(747,426)],[1.2,2],(176,142,170),(0,.8))]
    r,_=rest(img,holes,regions,strokes)
    return r,dict(bangR=br,strand=s,bangL=bl,band=b)
def present(img):
    bangR=[(1091.5,600),(1085.2,610),(1079.4,620),(1073.1,630),(1066.4,640),(1059.5,649.5),(1050.5,661),(1041.5,672),(1031.5,682),(1020.5,692),(1008,702),(996.5,711.5),(986.5,720),(979,725)]
    strand=[(992.5,482),(994.3,513),(992,540),(989.3,560),(985.8,580),(981.2,600),(975.6,620),(969.2,640),(961.5,660),(949.3,690),(938,710)]
    bangL=[(781,608.5),(800,605.5),(815,601.5),(830,596.5),(850,588.1),(858,584),(870,577.8),(885,569.9),(900,560.8),(919.4,552),(938.9,537.8),(958.5,520.2),(978,498.6),(990.8,480)]
    band=[(1097.7,620),(1098.7,640),(1098.7,648),(1096.6,662),(1093.3,670),(1086.7,682),(1083.3,688),(1074,707),(1064.5,730),(1055.2,752),(1052.6,760),(1048.9,770)]
    lil=[(1104.3,620),(1104.7,640),(1103.3,660),(1098.2,680),(1095.7,690),(1092.6,705),(1088.8,722),(1083.3,740),(1080.3,748),(1075,760)]
    rl=[(1133.4,665),(1129.9,683),(1126.2,695),(1124.1,701),(1122.1,707),(1119.8,713),(1117.2,719),(1114.3,725),(1111,731)]
    b,l,g=spline(band),spline(lil),spline(rl); bl,s=spline(bangL),spline(strand); br=spline(bangR)
    holes=[[(718,584),(750,596),(777,601),(786,598),(786,648),(777,640),(768,624),(745,614),(718,593)],
      [(786,597),(798,596),(822,594),(826,604),(808,612),(786,612)],[(964,608),(983,608),(973,650),(958,650)],
      [(783,612),(800,610),(818,607),(833,601),(852,593),(866,585),(872,576),(890,577),(920,588),(955,608),(974,622),(972,628),(965,646),(952,674),(945,680),(925,696),(902,699),(870,699),(845,694),(820,689),(800,680),(781,662),(781,640)],
      [(832,570),(841,566),(852,565.5),(868,573),(876,572),(878,580),(866,584),(852,577),(839,573)],
      [(1066,644),(1080,648),(1102,651),(1102,663),(1085,688),(1097,685),(1105,686),(1103,693),(1110,699),(1127,690),(1126,700),(1121,712),(1100,716),(1092,718),(1078,740),(1072,750),(1066,752),(1062,758),(1040,755),(1030,748),(1003,734),(998,724),(994.5,722),(993,711),(1008,700),(1032,679),(1043,669),(1052,657)],[(900,832),(982,832),(986,864),(903,860)]]
    regions=[([(710,560),(782,560),(782,690),(710,690)],(241,214,228),16),
      ([(782,550),*bl,(915,460)],(241,213,227),18),
      ([*bl,*s,(925,790),(1000,780),(1000,880),(860,880),(782,730)],(252,209,205),14),
      ([*br[::-1],(1070,560),(1000,540),(955,700)],(241,213,227),16),
      ([*br,(985,745),(1010,790),*b[::-1]],(252,209,205),16),
      ([*b,*l[::-1]],(22,18,20),26),
      ([*l,*g[::-1]],(194,161,186),26)]
    strokes=[([(782,592),(781.3,600),(779.5,625),(778.5,650),(777.5,660)],[3.2,3.2,3.2],BLACK),
      (strand[5:10],[3.4,3,3],BLACK),(bangL[:9],[2.6,3.4,4.4,4.6,4.8],BLACK),(bangR,[4.6,4,3.9,4,4,4,4],BLACK),(rl[1:8],[3.1,3],BLACK),
      ([(763.5,608),(764.6,620),(767,634)],[1.2,2.2],(166,134,162),(0,.8))]
    r,_=rest(img,holes,regions,strokes)
    return r,dict(bangR=br,strand=s,bangL=bl,band=b)


# ------------------------------------------------------------------ expressions
# Everything below is in px of the era's head base. `move`: base px -> source px for the upper face (the measured
# difference of the beauty marks), `right`: the same for the far eye when the hair there asks for another one,
# `mouth`: by the jaw. `brow`, `low`: lines over / under the eye (y at x) that part it from brow and cheek.
# `lash`: the outline of the lashes that reach over the hair. `inset`: px kept off the far strand's own line.
PAST = {
    'gentle': dict(src='과거 스탠딩 유함', move=(0, 0), mouth=(0, 0),
        browL=[(757, 380), (835, 376), (880, 381), (915, 391), (960, 400)], lowL=[(757, 480), (930, 480)],
        lashL=[(697, 369), (728, 378), (765, 388), (765, 446), (757, 438), (738, 423), (697, 376)],
        browR=[(985, 440), (1040, 436), (1072, 441), (1090, 447)], lowR=[(975, 506), (990, 515), (1012, 528), (1044, 538), (1070, 532)],
        lashR=[(1060, 464), (1082, 473), (1094, 466), (1098, 466), (1091, 480), (1105, 484), (1105, 492), (1094, 494), (1078, 500), (1066, 508), (1056, 520), (1056, 530), (1040, 526)]),
    'surprised': dict(src='과거 스탠딩 놀람', move=(3, 1), mouth=(2, 0), inset=2,
        browL=[(757, 372), (850, 368), (960, 372)], lowL=[(757, 481), (930, 481)],
        lashL=[(697, 369), (729, 379), (765, 385), (765, 424), (756, 418), (737, 406), (699, 380)],
        browR=[(985, 424), (1050, 419), (1090, 423)], lowR=[(975, 506), (990, 515), (1012, 526), (1045, 531), (1070, 526)],
        lashR=[(1060, 455), (1078, 464), (1088, 462), (1099, 457.5), (1100, 461), (1091, 469), (1108, 479), (1108, 484), (1087, 492), (1075, 503), (1061, 517), (1056, 526), (1040, 524)]),
    'playful': dict(src='과거 스탠딩 장난', move=(-1, 2), mouth=(1, 0), top=8, off=[[(758, 430), (772, 431), (776, 438), (758, 441)]],
        browL=[(757, 388), (800, 389), (850, 392), (900, 398), (960, 404)], lowL=[(757, 478), (870, 478), (930, 482)],
        lashL=[(699, 385), (728, 395), (765, 404), (765, 434), (755, 431), (742, 421), (699, 392)],
        browR=[(985, 452), (1045, 450), (1090, 460)], lowR=[(975, 512), (1010, 524), (1035, 529), (1070, 531)],
        lashR=[(1059, 480), (1071, 485), (1090, 482), (1092, 485), (1087, 491), (1106, 494), (1106, 501), (1081, 508), (1067, 515), (1059, 523), (1046, 522)],
        blushL=[(815, 478), (870, 478), (870, 504), (815, 504)], blushR=[(1005, 526), (1040, 531), (1044, 552), (1005, 552)]),
    'confident': dict(src='과거 스탠딩 자신만만', move=(8, 19), mouth=(4, 4), inset=17, insetR=9, reach=None, stretchR=(1037, 1.2),
        browL=[(757, 367), (794, 376), (834, 390), (864, 406), (889, 427), (909, 437), (960, 442)], lowL=[(757, 477), (930, 477)],
        lashL=[(692, 370), (712, 384), (732, 395.3), (740, 400), (749, 403.8), (757, 406), (766, 407.5), (766, 432), (750, 431.5), (739, 429.3), (739, 428.3), (750, 426.3), (757, 424.5), (766, 422.5), (766, 421.5), (757, 417.8), (749, 414.8), (740, 411.5), (720, 403), (692, 376)],
        browR=[(985, 456), (1000, 454), (1030, 449), (1090, 446)], lowR=[(975, 494), (998, 498), (1013, 508), (1030, 522), (1041, 534), (1052, 536)],
        lashR=[(1040, 499), (1044, 482), (1058, 468), (1064, 461), (1068, 464), (1066, 472), (1076, 472), (1072, 481), (1083, 487), (1103, 485), (1103, 489), (1086, 497), (1070, 502), (1060, 503), (1050, 500)],
        eyeR=[(975, 494), (985, 484), (1000, 460), (1040, 452), (1072, 458), (1074, 474), (1062, 504), (1045, 538), (1030, 524), (1010, 507)],
        blushL=[(815, 480), (868, 480), (868, 504), (815, 504)], blushR=[(998, 526), (1020, 526), (1032, 540), (1032, 555), (998, 555)]),
    'laughing': dict(src='과거 스탠딩 웃김', move=(3, -1), right=(6, 0), mouth=(3, 0), glow=7, tone=[(780, 440, 905, 520), (990, 495, 1052, 560)],
        browL=[(757, 392), (850, 390), (960, 396)], lowL=[(757, 449), (782, 453), (800, 447), (830, 442), (862, 450), (883, 466), (900, 486), (930, 488)],
        lashL=[(719, 419), (738, 433), (750, 434.5), (765, 434), (765, 452), (748, 449), (719, 428)],
        browR=[(985, 452), (1090, 452)], lowR=[(975, 512), (985, 503), (1000, 499), (1022, 497), (1040, 505), (1050, 512), (1070, 514)],
        lashR=[(1050, 484), (1062, 487), (1073, 493), (1077, 502), (1098, 506), (1098, 509), (1080, 516), (1068, 514), (1056, 508), (1048, 500)],
        blushL=[(782, 455), (800, 449), (830, 444), (862, 452), (883, 468), (895, 485), (888, 512), (850, 522), (800, 518), (775, 490)],
        blushR=[(985, 505), (1000, 501), (1022, 499), (1040, 507), (1050, 514), (1053, 530), (1045, 556), (1010, 560), (990, 535)],
        tearL=[(738, 456), (750, 449), (784, 449), (780, 456), (764, 470), (748, 474), (739, 468)],
        tearR=[(1051, 508), (1060, 509), (1074, 518), (1080, 530), (1074, 539), (1064, 539), (1056, 531), (1051, 518)]),
    'pout': dict(src='과거 스탠딩 뾰루퉁', move=(5, 7), mouth=(4, 1), inset=3, insetR=1,
        browL=[(757, 388), (800, 393), (817, 398), (851, 406), (878, 414.5), (901, 424), (960, 434)], lowL=[(757, 480), (880, 484), (930, 484)],
        lashL=[(702, 380), (730, 397), (765, 408), (765, 434), (740, 419), (702, 391)],
        browR=[(985, 458), (1030, 458), (1090, 458)], lowR=[(975, 506), (1010, 518), (1035, 529), (1070, 531)],
        lashR=[(1056, 477), (1070, 481), (1074, 484), (1084, 484.5), (1092, 483.5), (1104, 481.5), (1109, 481.5), (1109, 484.5), (1094, 490.5), (1082, 496.5), (1098, 505), (1098, 507.5), (1084, 505), (1070, 500), (1062, 512), (1056, 524), (1044, 526)],
        blushL=[(810, 484), (870, 486), (870, 514), (810, 514)], blushR=[(998, 522), (1035, 532), (1040, 552), (998, 552)]),
}
MOUTH_PAST = [(845, 580), (955, 588), (985, 594), (985, 645), (950, 664), (870, 660), (845, 636)]
PRESENT = {
    'neutral': dict(src='스탠딩 머리(3)', move=(0, 0), mouth=(0, 0),
        browL=[(780, 594), (850, 588), (870, 588), (900, 604), (920, 613), (950, 628), (980, 642)], lowL=[(780, 700), (950, 700)],
        lashL=[(718, 585), (750, 598), (788, 602), (788, 644), (770, 625), (745, 614), (718, 594)],
        browR=[(990, 676), (1052, 663), (1102, 661)], lowR=[(990, 724), (1003, 735), (1030, 748), (1040, 756), (1062, 759), (1080, 750)],
        lashR=[(1072, 691), (1102, 686), (1104, 690), (1094, 698), (1118, 700), (1118, 705), (1092, 718), (1078, 733), (1073, 749), (1060, 753)]),
    'irritated': dict(src='스탠딩 머리 짜증(1)', top=8, move=(1, 0), mouth=(1, 0),
        browL=[(780, 615), (830, 612), (850, 618), (880, 635), (903, 646), (925, 656), (935, 665), (960, 664), (980, 645)], lowL=[(780, 700), (950, 700)],
        lashL=[(721, 601), (750, 611), (788, 618), (788, 648), (765, 637), (740, 623), (721, 610)],
        browR=[(990, 688), (1035, 684), (1060, 679), (1102, 675)], lowR=[(990, 722), (1003, 732), (1030, 745), (1047, 752), (1080, 752)],
        lashR=[(1072, 700), (1099, 696), (1100, 700), (1094, 706), (1118, 704), (1118, 709), (1105, 717), (1090, 721), (1078, 733), (1073, 743), (1060, 745)]),
    # its face is drawn 4 % larger and tilted: a similarity fitted on mark, nose, jaw and the tips of the bangs
    'rage': dict(src='스탠딩 머리 분노(1)', fit=[[1.03974312, -0.01245058, 63.931631], [0.01245058, 1.03974312, 38.9065258]],
        move=(-5, 12), right=(0, 0), mouth=(6, 5), shadow=True, top=5, inset=5,
        off=[[(780, 667), (800, 676), (807, 704), (780, 704)], [(970, 712), (998, 716), (1004, 738), (970, 745)]],
        browL=[(765, 600), (835, 593), (865, 613), (895, 633), (915, 648), (935, 654), (980, 656)], lowL=[(780, 701), (905, 701), (931, 696), (938, 682), (962, 662)],
        lashL=[(717, 624), (750, 634), (788, 642), (788, 666), (750, 649), (717, 632)],
        browR=[(990, 700), (1030, 692), (1063, 691), (1102, 685)], lowR=[(990, 728), (1020, 741), (1045, 753), (1064, 753), (1090, 742)],
        lashR=[(1080, 729), (1097, 732), (1113, 733), (1113, 737), (1097, 737), (1080, 738)]),
}
MOUTH_PRESENT = [(880, 815), (960, 822), (990, 828), (992, 862), (960, 885), (890, 880), (872, 850)]
ORDER = ['face_shadow', 'blush_left', 'blush_right', 'eye_left', 'eye_right', 'eyebrow_left', 'eyebrow_right', 'mouth', 'tear_left', 'tear_right']
SKIN = (253, 210, 206)


def disc(shape, c, r):
    y, x = np.mgrid[:shape[0], :shape[1]]
    return np.clip(r + 0.5 - np.hypot(x - c[0], y - c[1]), 0, 1)


def between(shape, top, bottom, x0, x1):
    """Mask between two lines given as (x, y) lists, from x0 to x1."""
    x = np.arange(shape[1])
    y = np.mgrid[:shape[0], :shape[1]][0]
    a, b = np.interp(x, *zip(*top)), np.interp(x, *zip(*bottom))
    return np.clip(y - a + 0.5, 0, 1) * np.clip(b - y + 0.5, 0, 1) * ((x >= x0) & (x <= x1))


def tone(C, B, skip, flat=False):
    """C with its skin brought to the base's: the ratio of both, measured on plain skin around the parts only."""
    med = np.median(C[..., :3][like(C[..., :3], SKIN, 14) > 0], 0)
    k = cv2.erode(like(C[..., :3], med, 7) * like(B[..., :3], SKIN, 9) * (1 - skip), np.ones((3, 3)))
    if flat:
        return np.clip(C[..., :3] * (np.median(B[..., :3][like(B[..., :3], SKIN, 9) > 0], 0) / med), 0, 255)
    q = spread(B[..., :3] / np.maximum(C[..., :3], 1), k, (14, 40, 120))
    return np.clip(C[..., :3] * q, 0, 255)


def cut(era, base, cv, table, mouth_poly, mark):
    shape = (720, base.shape[1]) if era == 'past' else (920, base.shape[1])   # nothing changes below the jaw
    base = base[:shape[0]]
    B = base[..., :3]
    lock = 762 if era == 'past' else 785
    far = 1000 if era == 'past' else 1020
    out = {}
    for name, e in table.items():
        img = load(SRC / f'{e["src"]}.webp')
        fit = np.vstack([e.get('fit', np.eye(3)[:2]), [0, 0, 1]]).astype(float)

        def at(d):
            t = np.eye(3); t[:2, 2] = d
            return shifted(img, (fit @ t)[:2], shape)
        skip = np.zeros(shape)
        for x0, y0, x1, y1 in e.get('tone', []):
            skip[y0:y1, x0:x1] = 1
        CL, CR, CM = (tone(at(d), base, skip, e.get('shadow')) for d in (e['move'], e.get('right', e['move']), e['mouth']))
        keep = 1 - disc(shape, mark, 8.5)
        i, j = e.get('inset', 0), e.get('insetR', 0)
        strand, bangL, bangR, band = (np.float64(cv[k]) for k in ('strand', 'bangL', 'bangR', 'band'))
        low = strand[-1][1]
        zoneL = poly(shape, [*(bangL + (0.8, e.get('top', 3))), *(strand - (3 + i, 0)), (lock, low + 30), (lock, bangL[0][1] + 3)]) * keep
        zoneL *= np.arange(shape[1])[None] >= lock - 1
        zoneR = poly(shape, [*(bangR + (1.4, 1)), (bangR[-1][0] + 8, bangR[-1][1] + 12), (bangR[-1][0] + 20, low + 75), *(band - (1 + j, 0))[::-1]])
        # just under the bangs and beside the strand the source's own rosy hair shadow is left out (it is in the base)
        rim = poly(shape, [*(bangL + (2, 12)), *(strand - (10, 0)), (lock, low + 30), (lock, bangL[0][1] + 12)])
        rosy = (B[..., 0] - CL[..., 0]) < 40
        if e['src'] != ERAS[era][0]:
            zoneL = np.where((rim < 0.5) & rosy, 0, zoneL)
        for q in e.get('off', []):
            zoneL, zoneR = zoneL * (1 - poly(shape, q)), zoneR * (1 - poly(shape, q))
        P = {}
        ref = B
        if e.get('shadow'):
            P['face_shadow'], ref = shade(shape, B, CL, CR, cv)

        def dark(C, m):
            """Over hair only what is darker than it: lashes, not the source's own hair."""
            return np.where((ref - C).max(-1) > 12, m, 0)
        lL, lR = poly(shape, e['lashL']), poly(shape, e['lashR'])
        eyeL = np.maximum(zoneL * between(shape, e['browL'], e['lowL'], 0, 5000), dark(CL, lL))
        if e.get('reach', 0) is not None:
            eyeL = over_line(CL, eyeL, lock)
        eyeR = zoneR * (poly(shape, e['eyeR']) if 'eyeR' in e else between(shape, e['browR'], e['lowR'], 0, 5000))
        eyeR = np.maximum(eyeR, dark(CR, lR))
        # up to the bangs' line and the dark side hair without a rim of skin
        snug = poly(shape, [*bangR, (bangR[-1][0] + 8, bangR[-1][1] + 12), (bangR[-1][0] + 20, low + 75), *(band + (1, 0))[::-1]])
        for q in e.get('off', []):
            snug = snug * (1 - poly(shape, q))
        if not i > 9:
            eyeR = np.maximum(eyeR, dark(CR, snug * between(shape, e['browR'], e['lowR'], bangR[-1][0] + 12, 5000)))
        P['eye_left'], P['eye_right'] = part(CL, ref, eyeL), part(CR, ref, eyeR)
        up = [(0, 0), (5000, 0)]
        P['eyebrow_left'] = alone(part(CL, ref, zoneL * between(shape, up, e['browL'], 0, 5000)))
        CB, zb = CR, zoneR
        if 'stretchR' in e:
            # the source's brow ends where its own side hair was: drawn out to the base's
            x0, k = e['stretchR']
            CB = cv2.warpAffine(CR, np.float64([[1 / k, 0, x0 - x0 / k], [0, 1, 0]]), shape[::-1], flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP).clip(0, 255)
            zb = poly(shape, [*(bangR + (1.4, 1)), (bangR[-1][0] + 20, low + 75), *(band - (1, 0))[::-1]])
        P['eyebrow_right'] = alone(part(CB, ref, zb * between(shape, up, e['browR'], 0, 5000)), 9)
        P['mouth'] = part(CM, ref, poly(shape, mouth_poly))
        for side, C, zone in (('left', CL, zoneL), ('right', CR, zoneR)):
            s = side[0].upper()
            if 'blush' + s in e:
                m = np.clip(cv2.GaussianBlur(poly(shape, e['blush' + s]), (0, 0), e.get('glow', 2)) * 2 - 1, 0, 1) * zone
                low_t, soft = (2, 6), cv2.GaussianBlur(C, (0, 0), 0.5)
                if 'glow' in e:
                    # a wide flush: its steps of one or two tones are smoothed, the strokes on it stay as they are
                    F = spread(C, like(C, np.median(C[m > 0.9], 0), 12) * (m > 0.5), (5, 12, 30))
                    k = smooth(np.abs(C - F).max(-1), 4, 9)[..., None]
                    low_t, soft = (0.3, 2.5), C * k + F * (1 - k)
                P['blush_' + side] = part(soft, ref, m, *low_t, solid=False)
            if 'tear' + s in e:
                # opaque drop: it lies over lashes, hair and skin alike
                m = poly(shape, e['tear' + s])
                P['tear_' + side] = drop(C, m)
        out[name] = P
    return out


def alone(P, reach=None):
    """A brow without the slivers of the source's own bangs beside it: its piece only, at most `reach` px around its body."""
    from scipy import ndimage as nd
    body = nd.binary_opening(P[..., 3] > 110, np.ones((3, 3)))
    lab, n = nd.label(body)
    body = lab == 1 + np.argmax(nd.sum(body, lab, range(1, n + 1)))
    if reach:
        near = nd.binary_dilation(body, iterations=reach)
    else:
        lab, _ = nd.label(P[..., 3] > 0, np.ones((3, 3)))
        near = np.isin(lab, np.unique(lab[body & (lab > 0)]))
    out = P.copy()
    out[~near] = 0
    return out


def drop(C, m):
    """A tear: cut along its own blue-grey outline."""
    from scipy import ndimage as nd
    b = C[..., 2] - C[..., 0]                      # blue against the warm skin, hair and black lashes
    body = nd.binary_fill_holes(nd.binary_closing((b > 4) & (m > 0.5), iterations=2))
    lab, n = nd.label(body)
    if n:
        body = lab == 1 + np.argmax(nd.sum(body, lab, range(1, n + 1)))
    a = np.clip(cv2.GaussianBlur(body.astype(float), (0, 0), 0.8) * 1.6 - 0.3, 0, 1)
    F = spread(C, body.astype(float), (1.2, 3, 8))
    P = np.dstack([np.where(body[..., None], C, F), a * 255])
    P[P[..., 3] < 1.5] = 0
    return P


def over_line(C, m, lock):
    """
    Where the lashes cross the side hair's outline, the source's own outline lies a pixel or two off the base's.
    There only the lash itself passes: the dark run left and right of the line, joined straight across it.
    """
    x0, x1 = lock - 12, lock + 3
    ends = []
    for x in (x0 - 1, x1 + 1):
        d = np.flatnonzero((C[:, x].mean(-1) < 90) & (m[:, x] > 0.5))
        g = max(np.split(d, np.flatnonzero(np.diff(d) > 1) + 1), key=len)
        ends.append((g[0] - 0.5, g[-1] + 0.5))
    y = np.arange(C.shape[0])
    out = m.copy()
    for x in range(x0, x1 + 1):
        t = (x - x0 + 1) / (x1 - x0 + 2)
        a, b = (ends[0][i] * (1 - t) + ends[1][i] * t for i in (0, 1))
        out[:, x] = np.clip(y - a + 0.5, 0, 1) * np.clip(b - y + 0.5, 0, 1)
    return out


# the skin the rage shadow may lie on, up to the middle of the hair lines around it
LOCK_LINE = [(781.3, 600), (779.5, 625), (778, 650), (777.8, 670), (781, 690), (789, 715), (800.5, 745), (806, 756)]
BRIDGE = [(990, 716), (992.5, 720), (994.4, 731), (998.7, 742.5), (1007.5, 756), (1016, 770), (1021, 800), (1038, 800)]


def shade(shape, B, CL, CR, cv):
    """
    The dark over brow and eyes as how much of the skin's light is left, with brows, lids, lashes and lines taken
    out of it; laid on the base's skin only. Returns the layer and the base with it.
    """
    img = B.copy()
    strand, bangL, bangR, band = (np.float64(cv[k]) for k in ('strand', 'bangL', 'bangR', 'band'))
    left = poly(shape, [*bangL, *strand, (921, 727), (905, 739), (892, 749), (850, 775), *LOCK_LINE[::-1]])
    right = poly(shape, [*bangR[bangR[:, 0] > 990], *BRIDGE, *(band + (2, 0))[::-1], (1097.5, 608), (1095, 594)])
    left *= 1 - smooth(np.mgrid[:shape[0], :shape[1]][0], 733, 750)
    skin = spread(B, like(B, SKIN, 9) * np.maximum(left, right), (6, 20, 60))
    for C, zone in ((CL, left), (CR, right)):
        lum = C.mean(-1)
        plain = (zone > 0.99) & (lum > 78) & (C[..., 1] - C[..., 2] > -7) & (lum < 226)
        plain = cv2.erode(plain.astype(np.uint8), np.ones((3, 3))).astype(float)
        around = spread(lum[..., None], plain, (5, 14, 40))[..., 0]
        plain *= cv2.erode((lum > around - 13).astype(np.uint8), np.ones((5, 5)))
        f = cv2.GaussianBlur(plain, (0, 0), 0.8)[..., None] * plain[..., None]
        light = (C * f + spread(C, plain, (3, 8, 24)) * (1 - f)) / np.maximum(skin, 1)
        light = 1 - (1 - np.minimum(light, 1)) * (1 - smooth(light.mean(-1, keepdims=True), 0.95, 0.985))
        light = np.where(B.mean(-1, keepdims=True) < 60, 1, light)
        lilac = (B[..., 2] - B[..., 1] > 7) & (B[..., 0] - B[..., 2] < 30)      # hair, down to the edge of its line
        light = np.where(lilac[..., None], 1, light)
        img *= 1 - zone[..., None] * (1 - light)
    P = part(img, B, np.maximum(left, right), 1, 4, solid=False)
    return P, over(np.dstack([B, np.full(shape, 255.0)]), P)[..., :3]


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    a = u8(img)
    a[a[..., 3] == 0] = 0
    Image.fromarray(a, 'RGBA').save(path, optimize=True)


ERAS = {
    'past': ('과거 스탠딩 유함', past, PAST, MOUTH_PAST, (796.7, 489.9)),
    'present': ('스탠딩 머리(3)', present, PRESENT, MOUTH_PRESENT, (817.7, 710.1)),
}


def build(era):
    if era == 'body':
        return body()
    src, clean, table, mouth, mark = ERAS[era]
    base, curves = clean(load(SRC / f'{src}.webp'))
    base = np.round(base)
    parts = cut(era, base, curves, table, mouth, mark)
    folder = ROOT / era
    shutil.rmtree(folder / 'expressions', ignore_errors=True)
    head = open_neck(base, era)
    if era == 'past':
        layers(join_lock(head), folder)
    else:
        save(head, folder / 'head_base.png')
    conf = {}
    for name, P in parts.items():
        conf[name] = []
        for z, key in enumerate(ORDER):
            got = crop(P[key]) if key in P else None
            if not got:
                continue
            x, y, im = got
            file = f'{era}/expressions/{name}/{key}.png'
            save(im, ROOT / file)
            conf[name].append({'part': key, 'file': file, 'x': x, 'y': y, 'w': im.shape[1], 'h': im.shape[0], 'z': z, 'visible': True})
    lines = ',\n'.join(f'  "{n}": [\n' + ',\n'.join('    ' + json.dumps(p) for p in v) + '\n  ]' for n, v in conf.items())
    (folder / 'expression_config.json').write_text('{\n' + lines + '\n}\n')
    print(era, {n: len(v) for n, v in conf.items()})


# ------------------------------------------------------------------ neck
# Head and body stay two pictures. The originals close the neck with a line (head) and an open end (body): those two
# are taken away where the neck runs on, along the collar's edge; hair that falls over the cut keeps its outline.
CUT = {
    'past': [[(657.5, 794.5), (668, 798), (700, 808), (727, 816.5), (729, 817), (732, 822), (735.5, 829), (740, 838), (700, 838), (662, 812), (657.5, 801)],
             [(761.5, 827.5), (794, 834.8), (794, 848), (768, 848), (763, 834)]],
    'present': [[(610, 981.7), (622, 985), (680, 1001), (747, 1024.5), (752.5, 1026.5), (755, 1032), (758.5, 1038), (761, 1042), (766, 1052), (700, 1062), (610, 1002)],
                [(780.5, 1037), (828, 1046.5), (840, 1049), (840, 1062), (786.5, 1062), (783.5, 1046)]],
    # (the past head brings its own neck, drawn behind the body: the stump goes away down to the collar's line)
    'body_past': [[(470, 0), (470, 47.6), (481.6, 47.6), (483, 54.6), (485, 55.6), (490, 58), (500, 62.4), (510, 66.4), (520, 70), (530, 73), (540, 74.6), (547, 75.2), (549.5, 69.6), (556, 69), (570, 69), (570, 0)]],
    'body': [[(484, 30), (484, 72), (489.5, 72), (489.5, 64), (548.5, 64), (548.5, 82), (560, 81), (560, 30)]],
}


def open_neck(img, era):
    out = img.copy()
    cut = poly(img.shape, *CUT[era])
    if not era.startswith('body'):
        # the skin ends softly, so that a tone of difference between the two originals shows no seam
        skin = (img[..., 0] - img[..., 2] > 22) & (img[..., 0] > 200)
        near = poly(img.shape, *[np.float64(p) - (0, 3) for p in CUT[era]])
        cut = np.maximum(cut, np.clip(cv2.GaussianBlur(near, (0, 0), 3) * 1.6, 0, 1) * skin)
    out[..., 3] *= 1 - cut
    return out


def join_lock(img):
    """The original's outline of the hair beside the neck steps 12 px aside where its neck was cut off: one curve instead."""
    lilac = np.median(img[822:842, 819:824, :3], (0, 1))
    fill = poly(img.shape, [(817, 799), (820, 801), (818, 851), (804, 852), (796.5, 844), (799.5, 833), (806, 822), (810, 815)])[..., None]
    img[..., :3] += (lilac - img[..., :3]) * fill
    img[..., 3] = np.maximum(img[..., 3], fill[..., 0])
    stroke(img, [(817, 795), (810.4, 815), (802.6, 830), (799, 841), (799.5, 856)], [5, 5.5, 7, 8, 8], (28, 23, 24))
    return img


# ------------------------------------------------------------------ the past head in pieces
# Cut along the strands and their black shade. Pieces are taken in this order, each what is left inside its outline.
# (name, behind the body?, z, polygons)
LOCK = [(648, 540), (652, 590), (660, 640), (664, 660), (671, 680), (679, 700), (690, 723), (702, 750), (708, 749), (712, 760), (719, 780), (727, 800), (734, 820), (740, 840), (746, 860), (751, 890),
        (751, 960), (732, 1003), (697, 1048), (660, 1082), (636, 1056), (632, 1078), (670, 1108), (745, 1078), (794, 980), (796, 920), (781, 890), (772, 860), (766, 840), (760, 820), (754.5, 800),
        (749.5, 780), (745.5, 760), (742, 740), (739, 720), (736, 700), (734, 680), (732, 660), (731, 640), (731, 540)]
LAYERS = [
    ('hair_side_near', False, -6, [LOCK]),
    ('neck', True, -2, [[(622, 580), (660, 574), (728, 648), (780, 684), (847, 719), (838, 730), (833, 740), (826, 760), (818, 784), (814, 795), (810, 806), (804, 816), (797, 828), (793, 842), (740, 850), (655, 802), (596, 782), (606, 700)]]),
    ('hair_back', True, -4, [[(0, 420), (335, 412), (470, 380), (548, 470), (553, 535), (578, 562), (640, 578), (632, 640), (610, 720), (603, 772), (657, 796), (676, 792), (704, 880), (720, 1000), (720, 1246), (0, 1246)]]),
    ('hair_back_far', True, -3, [[(1096, 676), (1092, 740), (1130, 790), (1263, 850), (1263, 1060), (1168, 1024), (1160, 1006), (1098, 938), (1062, 890), (1046, 800), (1037, 780), (1040, 694)]]),
    ('hair_shoulder_far', False, -7, [[(780, 860), (830, 700), (905, 745), (1000, 660), (1040, 590), (1092, 680), (1120, 700), (1263, 850), (1263, 1246), (780, 1246)]]),
    ('hair_side_far', False, -5, [[(1080, 330), (1120, 230), (1263, 400), (1263, 700), (1040, 700), (1000, 600), (1050, 540)]]),
]


def layers(img, folder):
    """
    Every pixel of the head belongs to one piece, so together they are the head again. What lies behind the body goes on
    16 px under its neighbours (their own pixels, nothing drawn): no gap opens at an edge when both are scaled.
    """
    shutil.rmtree(folder / 'layers', ignore_errors=True)
    (folder / 'head_base.png').unlink(missing_ok=True)
    shape, solid = img.shape[:2], img[..., 3] > 0
    left, own = solid.copy(), {}
    for name, _, _, polys in LAYERS:
        own[name] = left & (poly(shape, *polys) > 0.5)
        left &= ~own[name]
    # face and ear: the skin and the lines around it; the rest is the hair of the crown with the fringe
    skin = like(img[..., :3], SKIN, 45) * (img[..., 0] - img[..., 2] > 22) * poly(shape, [(530, 390), (650, 390), (650, 580), (530, 580)], [(715, 240), (1100, 240), (1100, 560), (910, 760), (715, 660)])
    own['face'] = left & (cv2.dilate(np.uint8(skin > 0.5), np.ones((9, 9))) > 0)
    own['hair_front'] = left & ~own['face']
    order = [*LAYERS, ('face', False, -8, 0), ('hair_front', False, -4, 0)]
    conf, whole = [], np.zeros_like(img)
    for name, behind, z, _ in sorted(order, key=lambda l: (not l[1], l[2])):
        m = own[name]
        if behind:
            m = solid & (cv2.dilate(np.uint8(m), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (33, 33))) > 0)
        else:                                                         # and the other way round above the collar
            m = m | solid & (cv2.dilate(np.uint8(m), np.ones((13, 13))) > 0) & (np.arange(shape[0])[:, None] < 640)
        P = np.where(m[..., None], img, 0)
        whole = np.where(m[..., None], img, whole)
        if name == 'hair_back':                                       # one curl's end came out beside the sleeve, cut off from its strand
            P = np.where((poly(shape, [(0, 1135), (150, 1135), (150, 1246), (0, 1246)]) > 0.5)[..., None], 0, P)
        x, y, im = crop(P)
        save(im, folder / f'layers/{name}.png')
        conf.append({'part': name, 'file': f'past/layers/{name}.png', 'x': x, 'y': y, 'w': im.shape[1], 'h': im.shape[0], 'z': z, 'visible': True, **({'behind': True} if behind else {})})
    (folder / 'head_layers.json').write_text('[\n' + ',\n'.join('  ' + json.dumps(c) for c in conf) + '\n]\n')
    print('head in pieces vs the whole head: differing pixels =', int(((np.abs(whole - img).max(-1) > 0) & solid).sum()))


def body():
    save(open_neck(load(SRC / '스탠딩 몸(1).webp'), 'body'), ROOT / 'body/default.png')
    save(open_neck(load(SRC / 'past_body.webp'), 'body_past'), ROOT / 'body/past.png')
    print('bodies')


if __name__ == '__main__':
    with ProcessPoolExecutor(3) as pool:
        list(pool.map(build, ['past', 'present', 'body']))
