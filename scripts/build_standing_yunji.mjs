// 장윤지, standing illustration for the dialogue (STAGE 04 명세 3): flat cel shading, heavy ink, big masses of hair; black,
// white and muted green. Drawn by code as SVG, rasterised with Chromium. No outside picture.
//   node scripts/build_standing_yunji.mjs [check.png]
// Writes assets/portraits/jang_yunji/{body.png, expressions/<mood>.png, portrait_config.json}. To put an official picture in her
// place, replace those files (same names, or edit the config): no code knows how she looks. Units: px of a 1920x1080 screen.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const DIR = 'assets/portraits/jang_yunji', K = 1.5;
const BODY = { w: 900, h: 1120, neck: [452, 262] }, HEAD = { w: 760, h: 860, neck: [404, 640] };
const INK = '#0b0d10';
const C = {
  skin: '#eceae6', skinS: '#b9bdc2', skinD: '#8b9198', bag: '#a99fae', lip: '#b08a90',
  hair: '#17191f', hairS: '#0c0d11', hairM: '#2a3034', hairL: '#4b5a56', hairH: '#8fa69a',
  coat: '#f2f4f1', coatS: '#b4c2ba', coatD: '#75877e', top: '#1b1f22', topS: '#0f1214', topL: '#3a4442', green: '#5e8a72', greenS: '#37584a', metal: '#aab6b0',
};
const n1 = (v) => +v.toFixed(1);
const f = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`;
const l = (d, w = 5, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const s = (d, c, w = 6) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${w * 1.6}" stroke-linejoin="round" paint-order="stroke"/>`;

/** A lock of hair through the points of its spine, `w` wide at the root, thickest a third of the way, to a sharp end. */
function lock(p, w, belly = 1.1) {
  const at = (t) => { // Catmull-Rom through p
    const n = p.length - 1, u = Math.min(n - 1e-6, t * n), i = Math.floor(u), k = u - i, q = (j) => p[Math.max(0, Math.min(n, j))], [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
    return [0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * k + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * k * k + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * k * k * k));
  };
  const L = [], R = [], N = 22;
  for (let i = 0; i <= N; i++) {
    const t = i / N, [x, y] = at(t), [x2, y2] = at(Math.min(1, t + 0.01)), [x1, y1] = at(Math.max(0, t - 0.01)), m = Math.hypot(x2 - x1, y2 - y1) || 1;
    const h = (w / 2) * (t < 0.3 ? 0.8 + (belly - 0.8) * (t / 0.3) : belly * (1 - ((t - 0.3) / 0.7) ** 1.7));
    L.push([x - ((y2 - y1) / m) * h, y + ((x2 - x1) / m) * h]); R.push([x + ((y2 - y1) / m) * h, y - ((x2 - x1) / m) * h]);
  }
  return `M${[...L, ...R.reverse()].map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}Z`;
}
/** The same spine, shifted and shortened: a shine or a shadow inside the lock. */
const inner = (p, dx, dy, from, to) => { const n = p.length - 1; const q = []; for (let i = 0; i <= 5; i++) { const u = (from + ((to - from) * i) / 5) * n, j = Math.min(n - 1, Math.floor(u)), k = u - j; q.push([p[j][0] + (p[j + 1][0] - p[j][0]) * k + dx, p[j][1] + (p[j + 1][1] - p[j][1]) * k + dy]); } return q; };

// ---------------------------------------------------------------- the head: hair behind, face, fringe
const BACK = [ // over the shoulders and down the front, uneven ends: [spine, width]
  [[[250, 250], [196, 380], [186, 520], [150, 640], [172, 770]], 92], [[[286, 230], [238, 380], [226, 540], [232, 690], [196, 846]], 96],
  [[[566, 240], [614, 380], [606, 520], [648, 650], [624, 790]], 96], [[[540, 230], [566, 390], [570, 560], [548, 700], [588, 850]], 104], [[[596, 330], [640, 430], [636, 520], [688, 600], [690, 668]], 50], [[[222, 330], [172, 420], [168, 500], [112, 580], [118, 640]], 46],
];
/** Both ends sharp: light and shadow on hair. */
function shard(p, w) { const n = p.length - 1, L = [], R = [], N = 18, q = (j) => p[Math.max(0, Math.min(n, j))]; for (let i = 0; i <= N; i++) { const u = Math.min(n - 1e-6, (i / N) * n), j = Math.floor(u), k = u - j, a = q(j), b = q(j + 1), x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, h = (w / 2) * Math.sin(Math.PI * (i / N) ** 0.7); L.push([x - h, y]); R.push([x + h, y]); } return `M${[...L, ...R.reverse()].map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}Z`; }
function headBack() {
  const o = [];
  for (const [p, w] of BACK) o.push(s(lock(p, w), C.hair, 6));
  for (const [p, w] of BACK) { o.push(f(shard(inner(p, w * .2, 0, .25, .96), w * .42), C.hairS)); o.push(f(shard(inner(p, -w * .16, 0, .3, .9), w * .2), C.hairM)); o.push(f(shard(inner(p, -w * .2, 0, .42, .66), w * .1), C.hairL)); }
  o.push(s('M214 400 C196 180 290 84 416 84 C548 84 628 190 604 400 C598 470 590 520 572 560 L250 560 C230 520 220 470 214 400 Z', C.hairS, 5));
  return o.join('');
}
function skull() {
  const o = [];
  // neck
  o.push(s('M352 540 C356 580 350 620 336 664 L470 676 C462 620 464 570 476 520 Z', C.skin, 6)); o.push(f('M352 548 C392 584 440 572 474 532 L466 600 C430 632 384 628 352 600 Z', C.skinS));
  // face, turned to the left
  o.push(s('M252 270 C240 320 236 350 240 388 C242 410 236 424 238 440 C244 482 262 520 290 552 C308 574 326 586 346 586 C376 582 424 552 462 508 C484 478 494 440 496 400 L500 260 Z', C.skin, 6.5));
  // the shadow the hair throws, and the far side of the jaw
  o.push(f('M250 276 L498 268 L494 420 C484 400 478 376 474 352 C450 366 430 352 412 338 C390 362 366 360 348 340 C326 362 300 360 284 344 C272 356 256 358 240 352 C240 330 244 300 250 276 Z', C.skinS));
  o.push(f('M494 396 C492 440 482 478 462 508 C424 552 376 582 346 586 C400 556 446 506 462 440 C470 420 482 404 494 396 Z', C.skinS));
  // ear, mostly under the hair
  o.push(s('M478 386 C498 372 514 386 510 412 C506 440 492 462 476 466 Z', C.skin, 5)); o.push(f('M484 398 C496 392 502 402 498 418 C494 434 488 444 482 448 Z', C.skinS));
  return o.join('');
}
/** `lid` 0 open … 1 shut · `brow` [far, near] tilt · `gaze` dx, dy · `mouth` */
const MOODS = {
  neutral: { lid: .36, gaze: [0, 0], brow: [0, 0], by: 0, mouth: 'flat' },
  cold: { lid: .46, gaze: [-2, 1], brow: [9, 9], by: 7, mouth: 'firm' },
  weary: { lid: .62, gaze: [3, 7], brow: [-7, -8], by: 2, mouth: 'sigh' },
  bitter: { lid: .5, gaze: [-3, 0], brow: [8, -5], by: 3, mouth: 'smirk' },
};
function eye(cx, cy, w, h, m, far) {
  const top = cy - h * (1 - m.lid * .86), bot = cy + h * .58, L = cx - w / 2, R = cx + w / 2, o = [], id = `e${far ? 1 : 0}${n1(m.lid * 100)}`;
  const shape = far ? `M${L + 2} ${cy + 6} C${L + 2} ${top + 6} ${cx - w * .16} ${top} ${cx + w * .1} ${top} C${R - 6} ${top + 1} ${R} ${cy - 6} ${R} ${cy + 4} C${R - 6} ${bot - 2} ${cx} ${bot + 2} ${cx - w * .16} ${bot} C${L + 8} ${bot - 3} ${L + 3} ${cy + 14} ${L + 2} ${cy + 6} Z`
    : `M${L} ${cy + 5} C${L + 6} ${top + 5} ${cx - w * .2} ${top} ${cx + w * .04} ${top} C${R - w * .16} ${top + 2} ${R - 2} ${cy - 8} ${R + 2} ${cy + 2} C${R - 8} ${bot - 6} ${cx + w * .2} ${bot + 1} ${cx - w * .04} ${bot} C${L + w * .16} ${bot - 1} ${L + 5} ${cy + 14} ${L} ${cy + 5} Z`;
  // the tired skin under it
  o.push(f(`M${L + 1} ${bot + 2} C${cx - w * .2} ${bot + 11} ${cx + w * .22} ${bot + 11} ${R - 2} ${bot - 4} C${R - 6} ${bot + 14} ${cx + w * .1} ${bot + 25} ${cx - w * .1} ${bot + 22} C${L + 12} ${bot + 19} ${L + 4} ${bot + 11} ${L + 1} ${bot + 2} Z`, C.bag, 'opacity=".62"'));
  o.push(l(`M${L + w * .18} ${bot + 19} C${cx} ${bot + 25} ${cx + w * .2} ${bot + 21} ${R - w * .14} ${bot + 10}`, 2.6, C.skinD));
  o.push(`<clipPath id="${id}"><path d="${shape}"/></clipPath>`, f(shape, '#c3cbcc'));
  const ix = cx + (far ? -1 : -5) + m.gaze[0], iy = cy - 3 + m.gaze[1], rx = w * (far ? .3 : .27), ry = h * .84;
  o.push(`<g clip-path="url(#${id})"><ellipse cx="${ix}" cy="${iy}" rx="${n1(rx)}" ry="${n1(ry)}" fill="#ffffff" stroke="#4a5456" stroke-width="4.4"/>`, // white in white, held only by its ring
    `<path d="M${ix - rx} ${iy - 3} A${n1(rx)} ${n1(ry)} 0 0 1 ${ix + rx} ${iy - 3} Z" fill="#ccd6d5"/>`,
    `<ellipse cx="${ix}" cy="${iy + 1}" rx="${n1(rx * .42)}" ry="${n1(ry * .44)}" fill="#ffffff" stroke="#93a3a1" stroke-width="3"/>`,
    f(`M${L - 4} ${top - 4} L${R + 4} ${top - 4} L${R + 4} ${top + 9} C${cx + w * .2} ${top + 6} ${cx - w * .2} ${top + 6} ${L - 4} ${top + 15} Z`, '#6d777b', 'opacity=".8"'), '</g>');
  // the heavy upper lid, lashes to the outside; a short lower line
  if (far) o.push(f(`M${L - 7} ${cy + 1} C${L - 2} ${top} ${cx - w * .18} ${top - 9} ${cx + w * .1} ${top - 8} C${R - 2} ${top - 6} ${R + 3} ${cy - 8} ${R + 1} ${cy + 6} C${R - 5} ${top + 7} ${cx + w * .1} ${top + 2} ${cx - w * .08} ${top + 3} C${L + 8} ${top + 5} ${L + 4} ${cy} ${L + 2} ${cy + 10} Z`, INK));
  else o.push(f(`M${L - 3} ${cy + 7} C${L + 2} ${top - 1} ${cx - w * .22} ${top - 9} ${cx + w * .04} ${top - 9} C${R - w * .1} ${top - 8} ${R + 4} ${cy - 13} ${R + 16} ${cy - 7} L${R + 5} ${cy - 1} L${R + 13} ${cy + 8} L${R - 1} ${cy + 8} C${R - 10} ${top + 8} ${cx + w * .16} ${top + 3} ${cx} ${top + 3} C${L + w * .14} ${top + 4} ${L + 8} ${cy - 2} ${L - 3} ${cy + 7} Z`, INK));
  o.push(l(far ? `M${cx - w * .2} ${bot + 1} C${cx} ${bot + 3} ${cx + w * .2} ${bot} ${R - 4} ${cy + 12}` : `M${cx - w * .1} ${bot + 1} C${cx + w * .16} ${bot + 2} ${R - 14} ${bot - 6} ${R - 1} ${cy + 9}`, 3.6));
  o.push(l(far ? `M${L + 2} ${top - 13} C${cx - 4} ${top - 21} ${cx + w * .3} ${top - 18} ${R} ${top - 10}` : `M${L + 8} ${top - 13} C${cx - w * .1} ${top - 22} ${cx + w * .26} ${top - 19} ${R - 2} ${top - 5}`, 2.8, C.skinD));
  return o.join('');
}
function face(m) {
  const o = [], FAR = [277, 424], NEAR = [399, 420];
  o.push(eye(...FAR, 58, 30, m, true), eye(...NEAR, 80, 32, m, false));
  // brows: thin, inner ends towards the nose
  const [a, b] = m.brow, y = 364 + m.by;
  o.push(f(`M250 ${y + 2 - a * .4} C264 ${y - 8 - a * .3} 284 ${y - 6 + a * .5} 306 ${y + 4 + a} L304 ${y + 11 + a} C284 ${y + 2 + a * .5} 266 ${y + 1} 250 ${y + 2 - a * .4} Z`, INK));
  o.push(f(`M352 ${y + 5 + b} C378 ${y - 9 + b * .4} 414 ${y - 12 - b * .5} 446 ${y + 2 - b} C416 ${y - 4 - b * .4} 384 ${y} 354 ${y + 13 + b} Z`, INK));
  // nose
  o.push(l('M314 462 C308 474 302 482 299 488 C303 493 309 494 316 493', 3.6, C.skinD)); o.push(f('M318 436 C320 456 324 474 330 488 C322 492 316 490 311 488 C317 470 319 454 318 436 Z', C.skinS));
  // mouth
  const M = {
    flat: l('M302 530 C314 528 330 529 346 527', 4.4) + l('M314 541 C322 543 330 543 336 541', 3, C.lip),
    firm: l('M300 532 C312 526 332 526 350 532', 4.8) + l('M314 542 C322 544 330 544 338 542', 3, C.lip),
    sigh: s('M306 530 C318 525 332 526 342 530 C334 538 316 539 306 530 Z', '#4a2a34', 2.6) + l('M316 545 C322 547 328 547 334 545', 3, C.lip),
    smirk: l('M300 533 C314 536 336 533 354 520 C357 518 358 514 357 511', 4.8) + f('M306 534 C322 538 338 533 350 525 C344 537 326 543 306 534 Z', '#5a3440') + l('M316 547 C324 549 332 548 338 545', 3, C.lip),
  };
  o.push(M[m.mouth]);
  if (m.mouth === 'sigh') o.push(l('M352 520 C355 524 355 530 353 534', 2.6, C.skinD));
  return o.join('');
}
const FRINGE = [ // left to right, over the brows and between the eyes: nobody has cut it for a long while
  [[[356, 130], [258, 190], [214, 310], [208, 440], [226, 590]], 66], [[[372, 122], [286, 180], [240, 280], [236, 370], [252, 446]], 70], [[[390, 118], [320, 190], [290, 290], [272, 350], [262, 404]], 66],
  [[[404, 116], [356, 200], [330, 300], [334, 370], [316, 436]], 68], [[[416, 116], [394, 210], [372, 300], [352, 350], [348, 398]], 54], [[[426, 116], [436, 210], [424, 310], [434, 360], [420, 400]], 66], [[[436, 118], [478, 210], [470, 310], [486, 370], [470, 424]], 66],
  [[[450, 122], [528, 200], [532, 320], [506, 450], [522, 600]], 78], [[[470, 126], [566, 210], [582, 350], [556, 500], [584, 660]], 82],
];
function fringe() {
  const o = [];
  // ends that stand off the outline
  for (const [p, w] of [[[[330, 100], [280, 98], [232, 122], [196, 172]], 26], [[[520, 104], [574, 120], [614, 158], [642, 214]], 26], [[[570, 220], [622, 300], [640, 360], [672, 402]], 28], [[[250, 220], [198, 310], [186, 372], [158, 414]], 26], [[[430, 92], [470, 74], [512, 78], [548, 96]], 20]]) o.push(s(lock(p, w), C.hair, 4));
  for (const i of [0, 8, 1, 7]) o.push(s(lock(...FRINGE[i]), C.hair, 5));
  o.push(f('M216 330 C200 180 300 86 418 86 C544 86 626 190 602 350 C584 290 560 236 520 206 L330 196 C274 220 236 270 216 330 Z', C.hair));
  for (const i of [2, 6, 3, 5, 4]) o.push(s(lock(...FRINGE[i]), C.hair, 5));
  o.push(f('M236 262 C252 158 330 92 418 92 C514 92 584 170 596 272 C556 214 498 176 418 176 C342 176 272 206 236 262 Z', C.hair));
  for (const [p, w] of FRINGE) { o.push(f(shard(inner(p, w * .2, 6, .3, .98), w * .34), C.hairS)); o.push(f(shard(inner(p, -w * .12, 0, .22, .84), w * .22), C.hairM)); o.push(f(shard(inner(p, -w * .15, 0, .3, .58), w * .13), C.hairL)); o.push(f(shard(inner(p, -w * .15, 0, .36, .48), w * .06), C.hairH)); }
  // the crown: partings running out from one point, a little off the middle
  for (const [x, y, w, c] of [[258, 232, 13, 'hairS'], [296, 186, 11, 'hairM'], [338, 178, 12, 'hairS'], [470, 176, 12, 'hairM'], [520, 190, 13, 'hairS'], [566, 226, 13, 'hairM'], [594, 280, 12, 'hairS'], [232, 290, 12, 'hairM']]) o.push(f(shard([[404, 94], [404 + (x - 404) * .62, 94 + (y - 94) * .3], [x, y]], w), C[c]));
  return o.join('');
}
const head = (m) => headBack() + skull() + face(MOODS[m]) + fringe();

// ---------------------------------------------------------------- the body: dark knit, open white coat, hands in the pockets
function body() {
  const o = [];
  // the long hair down her back, behind everything
  o.push(s('M330 90 C296 220 276 330 268 430 L300 540 L330 470 L372 560 L420 480 L470 560 L520 480 L566 560 L592 470 L640 520 C640 400 610 220 566 90 Z', C.hairS, 6));
  // skirt and what is under the coat
  o.push(s('M318 640 L590 640 C612 760 622 900 616 1120 L300 1120 C292 940 298 780 318 640 Z', C.top, 6));
  o.push(f('M480 650 C520 780 540 940 540 1120 L616 1120 C622 900 612 760 590 640 Z', C.topS)); o.push(l('M392 700 C384 820 380 960 384 1120', 4, C.topL));
  o.push(s('M330 352 C362 330 398 318 414 290 L494 292 C508 322 552 336 586 356 C606 440 596 540 584 660 L322 660 C312 540 314 440 330 352 Z', C.top, 6));
  o.push(f('M470 330 C500 420 506 540 498 660 L584 660 C596 540 606 440 586 356 Z', C.topS));
  o.push(f('M350 470 C370 510 420 520 452 494 C440 530 380 540 350 512 Z', C.topS)); o.push(l('M352 420 C356 452 372 480 398 488 M470 412 C478 444 470 476 446 490', 4, C.topL)); // folds of the knit
  // high collar
  o.push(s('M396 258 C420 272 470 272 500 254 L510 316 C480 340 426 342 394 322 Z', C.top, 6)); o.push(f('M456 268 C474 266 488 262 500 254 L510 316 C494 328 474 334 456 336 Z', C.topS)); o.push(l('M404 300 C430 312 474 312 504 294', 4, C.topL));
  // belt
  o.push(s('M318 636 C400 656 510 656 590 636 L594 668 C510 688 400 688 314 668 Z', C.topL, 5)); o.push(s('M408 644 L450 646 L450 684 L406 682 Z', C.metal, 4)); o.push(f('M416 654 L442 655 L442 674 L416 673 Z', C.topS));
  // the lanyard and the card
  o.push(l('M398 316 C392 400 396 480 404 540 M506 306 C494 400 440 480 416 540', 7, C.greenS)); o.push(l('M398 316 C392 400 396 480 404 540 M506 306 C494 400 440 480 416 540', 3, C.green));
  o.push(s('M380 540 L440 544 L436 628 L376 624 Z', C.coat, 5)); o.push(f('M386 550 L432 553 L431 566 L385 563 Z', C.green)); o.push(f('M388 574 L408 575 L406 602 L386 601 Z', C.hairM)); o.push(l('M414 582 L430 583 M413 592 L429 593 M388 612 L427 614', 3.4, C.coatD));
  // coat, far side (left of the picture): the front panel hangs open
  o.push(s('M394 300 C362 324 322 338 292 356 C268 372 262 420 264 500 C262 620 262 700 250 800 C240 910 236 1020 240 1120 L352 1120 C350 940 344 780 340 640 C338 520 356 420 402 340 Z', C.coat, 7));
  o.push(f('M264 560 C266 640 262 720 252 800 C242 910 238 1020 240 1120 L288 1120 C282 980 286 860 300 740 C288 690 272 630 264 560 Z', C.coatS));
  // sleeve: down to the elbow, in again to the pocket
  o.push(s('M304 350 C264 358 236 388 222 440 C206 500 190 560 186 612 C186 640 196 662 214 684 C232 712 252 742 276 764 L322 716 C306 690 288 660 276 632 C280 580 292 520 304 466 C312 420 314 380 304 350 Z', C.coat, 7));
  o.push(f('M222 440 C206 500 190 560 186 612 C186 640 196 662 214 684 C232 712 252 742 276 764 L292 748 C262 716 232 680 222 640 C214 600 216 520 222 440 Z', C.coatS)); o.push(l('M276 632 C262 626 248 626 236 632 M280 600 C266 590 250 590 238 596', 4, C.coatD)); o.push(l('M262 500 C256 540 252 566 244 584', 4, C.coatD));
  o.push(s('M262 742 C286 736 316 722 336 706 L340 826 C314 838 284 840 258 834 Z', C.coat, 5.5)); o.push(f('M262 742 C268 760 268 800 262 834 L258 834 Z M300 838 C316 836 330 832 340 826 L336 760 C326 790 314 816 300 838 Z', C.coatS)); o.push(l('M262 742 C286 736 316 722 336 706', 7)); o.push(l('M270 754 C292 748 314 738 332 724', 3, C.coatD));
  // lapel
  o.push(s('M394 300 C364 330 330 356 304 366 L330 430 L306 446 L344 640 C346 520 366 420 404 344 Z', C.coat, 5.5)); o.push(f('M394 316 C376 376 350 440 344 620 L334 560 C334 470 356 390 394 316 Z', C.coatS));
  // coat, near side
  o.push(s('M502 290 C536 320 588 330 622 350 C648 366 654 430 648 520 C648 640 656 740 672 830 C688 930 698 1030 700 1120 L560 1120 C556 980 566 820 574 660 C574 540 556 420 500 332 Z', C.coat, 7));
  o.push(f('M574 660 C566 820 556 980 560 1120 L600 1120 C602 980 614 840 634 730 C612 712 590 690 574 660 Z', C.coatS)); o.push(f('M650 700 C658 780 680 850 690 960 C696 1020 700 1070 700 1120 L654 1120 C656 960 654 820 650 700 Z', C.coatD));
  o.push(s('M610 346 C654 356 684 390 698 444 C714 504 730 566 734 620 C734 648 722 670 704 692 C686 718 664 746 640 768 L592 722 C610 696 628 664 640 636 C638 584 626 524 614 468 C606 420 602 378 610 346 Z', C.coat, 7));
  o.push(f('M698 444 C714 504 730 566 734 620 C734 648 722 670 704 692 C686 718 664 746 640 768 L622 750 C654 720 686 684 696 642 C704 600 702 520 698 444 Z', C.coatS)); o.push(l('M640 636 C654 628 670 628 684 636 M636 604 C652 594 668 594 682 602', 4, C.coatD)); o.push(l('M656 500 C662 540 668 566 676 586', 4, C.coatD));
  o.push(s('M654 746 C630 740 602 726 582 710 L580 830 C606 842 638 844 664 838 Z', C.coat, 5.5)); o.push(f('M654 746 C650 780 652 812 664 838 L628 842 C640 812 648 780 654 746 Z', C.coatS)); o.push(l('M654 746 C630 740 602 726 582 710', 7)); o.push(l('M646 758 C626 752 606 742 588 728', 3, C.coatD));
  o.push(s('M502 290 C530 326 570 350 604 362 L582 430 L610 444 L574 660 C572 540 552 424 498 340 Z', C.coat, 5.5)); o.push(f('M508 330 C544 400 566 500 576 610 L584 580 C580 480 552 392 508 330 Z', C.coatS));
  // pens and a badge of the laboratory on the breast
  o.push(s('M590 500 L632 496 L634 548 L592 552 Z', C.coat, 4.4)); o.push(s('M600 474 L609 473 L611 510 L602 511 Z', C.green, 3.4)); o.push(s('M616 476 L623 475 L625 508 L618 509 Z', C.topS, 3.4));
  // an old stain, a loose thread: the coat has been worn too long
  o.push(f('M592 900 C608 892 622 902 616 916 C606 926 590 916 592 900 Z M612 930 C618 928 622 934 618 938 C612 940 608 934 612 930 Z', C.coatD, 'opacity=".5"'));
  
  return o.join('');
}

const browser = await chromium.launch(), page = await browser.newPage();
mkdirSync(`${DIR}/expressions`, { recursive: true });
async function raster(w, h, inner, file) {
  await page.setViewportSize({ width: w * K, height: h * K });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w * K}" height="${h * K}" viewBox="0 0 ${w} ${h}">${inner}</svg>`);
  await page.screenshot({ path: file, omitBackground: true });
}
await raster(BODY.w, BODY.h, body(), `${DIR}/body.png`);
for (const m of Object.keys(MOODS)) await raster(HEAD.w, HEAD.h, head(m), `${DIR}/expressions/${m}.png`);
const HS = 0.7;
writeFileSync(`${DIR}/portrait_config.json`, `{
  "system": "standing",
  "id": "jang_yunji",
  "displayName": "장윤지",
  "body": { "file": "body.png", "width": ${BODY.w * K}, "height": ${BODY.h * K}, "neck": [${BODY.neck.map((v) => v * K)}] },
  "head": { "width": ${HEAD.w * K}, "height": ${HEAD.h * K}, "neck": [${HEAD.neck.map((v) => v * K)}], "scale": ${HS} },
  "expressions": { ${Object.keys(MOODS).map((m) => `"${m}": "${m}.png"`).join(', ')} },
  "defaultExpression": "neutral",
  "facing": "left",
  "screen": { "side": "right", "scale": 0.72, "x": 1010, "hairTop": 40 },
  "breath": { "enabled": true, "amplitude": 2.4, "inhale": 1.6, "hold": 0.2, "exhale": 1.9, "rest": 0.5, "variation": 0.06 },
  "fade": { "enabled": true, "seconds": 0.25 }
}
`);
if (process.argv[2]) {
  const fig = (m) => `${body()}<g transform="translate(${BODY.neck[0] - HEAD.neck[0] * HS} ${BODY.neck[1] - HEAD.neck[1] * HS}) scale(${HS})">${head(m)}</g>`;
  await page.setViewportSize({ width: 1800, height: 1000 });
  await page.setContent(`<style>*{margin:0}body{background:#4b625a}</style><svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1000" viewBox="0 0 1800 1000"><g transform="translate(0 210) scale(.7)">${fig('neutral')}</g>${Object.keys(MOODS).map((m, i) => `<g transform="translate(${600 + (i % 2) * 600} ${(i >> 1) * 500 - 60}) scale(.86)"><svg width="700" height="640" viewBox="60 0 700 640">${head(m)}</svg></g>`).join('')}</svg>`);
  await page.screenshot({ path: process.argv[2] });
}
await browser.close();
