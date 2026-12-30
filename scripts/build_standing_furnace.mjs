// FURNACE, standing illustration for the dialogue: drawn by code as flat cel-shaded shapes (heavy ink, two tones and
// spotted blacks, hair in big clumps), rasterised with Chromium. No outside picture.
//   node scripts/build_standing_furnace.mjs [check.png]
// Writes assets/portraits/furnace/{body/default.png, body/hammer.png, default/head_base.png, default/expressions/{<mood>/face,shared/fringe}.png,
// default/expression_config.json, portrait_config.json}. One head base, only eyes, brows and mouth change: the face never moves.
// Units: px of a 1920x1080 screen. Everything looks to the right; the game mirrors it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const DIR = 'assets/portraits/furnace', K = 1.5; // file px per screen px
const BODY = { w: 1240, h: 1130, neck: [624, 486] }, HEAD = { w: 960, h: 800, neck: [468, 690] };
const FACE = { x: 300, y: 330, w: 330, h: 300 };                                                       // the part that changes
const INK = '#1a0a0c';
const C = {
  skin: '#f0b184', skinS: '#c47550', skinD: '#7e3a30', skinL: '#ffd6ae', scar: '#c4584a', scarL: '#f08a70', soot: '#6a3a32',
  hair: '#e23a1c', hairS: '#9c1518', hairD: '#560c14', hairL: '#ff7a22', hairH: '#ffc046',
  top: '#2a2530', topS: '#17131b', topL: '#4c4454', suit: '#b45a28', suitS: '#7a3518', suitD: '#431b10', suitL: '#e08a42',
  glove: '#4c4446', gloveS: '#2a2427', gloveL: '#7e7270', iron: '#4a3f42', ironS: '#2a2226', ironL: '#7d6e6c', ironH: '#b09c92',
  hot: '#ff8a1e', hotL: '#ffe07a', hotS: '#d63a10', gold: '#ffbe2a', teeth: '#fffaf0', mouth: '#5c0f1c', tongue: '#d8495a', lens: '#3c1a10',
};
const f = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`;
const l = (d, w = 7, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const s = (d, c, w = 9) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${w * 1.6}" stroke-linejoin="round" paint-order="stroke"/>`;
const n1 = (v) => +v.toFixed(1);

/** A flame-shaped lock: from (x,y) `len` long towards `a` degrees, `w` wide at the root, bent by `b`. */
function lock(x, y, a, len, w, b = 0.18) {
  const r = (a * Math.PI) / 180, c = Math.cos(r), q = Math.sin(r), p = (u, v) => `${n1(x + c * u * len - q * v)} ${n1(y + q * u * len + c * v)}`, k = b * len;
  return `M${p(-0.08, -w / 2)} C${p(0.3, -w * 0.62 - k * 0.4)} ${p(0.62, -w * 0.4 - k)} ${p(1, 0)} C${p(0.66, -k * 0.62 + w * 0.02)} ${p(0.4, w * 0.5 - k * 0.2)} ${p(-0.08, w / 2)} Z`;
}

function headBase() {
  const o = [];
  // hair behind, from the nape round over the crown to the front
  const cx = 420, cy = 330;
  const back = [[128, 330, 150, .2], [146, 400, 160, .22], [164, 390, 160, .2], [182, 400, 165, .18], [201, 380, 160, .18], [220, 385, 160, .16], [239, 350, 155, .15], [258, 345, 150, .12], [277, 300, 140, .08], [297, 300, 130, -.1], [317, 285, 120, -.14]];
  const at = (a, r) => [cx + Math.cos((a * Math.PI) / 180) * r, cy + Math.sin((a * Math.PI) / 180) * r];
  for (const [a, n, w, b] of back) o.push(s(lock(...at(a, 40), a, n, w, b), C.hairS, 10));
  o.push(`<ellipse cx="${cx}" cy="${cy}" rx="190" ry="180" fill="${C.hairS}"/>`);
  for (const [a, n, w, b] of back) if (a > 175) o.push(f(lock(...at(a + 2, 60), a + 1, n - 34, w * .74, b), C.hair));
  for (const [a, n, w, b] of back) if (a > 195) { o.push(f(lock(...at(a + 3, 150), a + 2, n - 130, w * .34, b), C.hairL)); o.push(f(lock(...at(a + 3, 230), a + 2, n - 206, w * .16, b), C.hairH)); }
  for (const [a, n, w] of back) if (a < 200) { o.push(f(lock(...at(a - 5, 90), a - 2, n - 120, w * .3, .2), C.hairD)); o.push(f(lock(...at(a + 5, 170), a + 2, n - 170, w * .2, .2), C.hair)); }
  // ear
  o.push(s('M330 398 C304 380 284 394 288 428 C292 462 312 492 334 494 Z', C.skin, 8)); o.push(f('M320 410 C304 404 300 420 304 436 C308 452 314 464 322 468 C318 446 318 428 320 410 Z', C.skinD));
  o.push(`<circle cx="314" cy="500" r="11" fill="${C.gold}" stroke="${INK}" stroke-width="6"/>`);
  // face
  o.push(s('M330 300 L590 268 C604 312 612 344 610 372 C608 390 602 402 602 414 C606 430 612 444 610 462 C606 510 582 552 548 584 C530 602 508 612 490 610 C462 606 424 580 390 552 C356 524 336 486 330 440 Z', C.skin, 10));
  o.push(f('M330 300 L590 268 C600 300 606 326 608 346 C560 350 520 362 470 366 C420 372 380 392 362 424 C352 452 366 492 398 524 C436 558 476 586 500 609 C470 610 424 580 390 552 C356 524 336 486 330 440 Z', C.skinS));
  o.push(f('M424 508 C440 528 462 540 480 560 C452 552 432 534 424 508 Z', C.skinS));
  o.push(f('M556 452 C574 446 594 450 604 458 C602 474 584 480 568 474 C560 470 556 462 556 452 Z', C.skinL));
  o.push(f('M368 552 C400 566 440 584 470 604 C430 596 392 572 368 552 Z', C.skinD));
  // nose, soot, an old burn on the cheek
  o.push(f('M536 424 C540 444 548 460 556 472 C552 482 540 486 528 482 C534 466 536 446 536 424 Z', C.skinS)); o.push(l('M556 470 C558 480 548 487 537 485', 6)); 
  o.push(f('M566 494 L592 484 L586 496 L596 500 L570 506 Z', C.soot, 'opacity=".55"')); o.push(f('M378 486 C392 478 408 482 420 494 C410 492 402 498 408 508 C394 500 384 498 378 486 Z', C.scar)); o.push(l('M388 488 L408 496', 4, C.scarL));
  return o.join('');
}

/** Drawn over the expression: the fringe, the band and the goggles (the expression stays under the hair). */
function fringe() {
  const o = [];
  const fr = [[330, 300, 98, 330, 88, -.12], [392, 292, 110, 98, 78, .12], [462, 288, 86, 122, 76, .14], [530, 280, 96, 84, 74, .1], [584, 270, 70, 128, 58, -.1]];
  for (const [x, y, a, n, w, b] of fr) o.push(s(lock(x, y, a, n, w, b), C.hair, 8));
  o.push(f('M286 330 C300 250 360 190 440 170 C520 156 590 190 612 260 L600 300 L300 344 Z', C.hair));
  for (const [x, y, a, n, w, b] of fr) { o.push(f(lock(x - 8, y + 6, a + 3, n * .72, w * .34, b), C.hairS)); o.push(f(lock(x + 12, y, a - 2, n * .84, w * .26, b), C.hairL)); }
  // crown tufts before the goggles
  for (const [x, y, a, n, w, b] of [[350, 220, 236, 210, 100, .16], [430, 180, 262, 220, 100, .12], [520, 180, 292, 190, 90, -.1]]) { o.push(s(lock(x, y, a, n, w, b), C.hair, 8)); o.push(f(lock(x + 10, y - 20, a + 3, n * .8, w * .4, b), C.hairL)); o.push(f(lock(x + 14, y - 70, a + 4, n * .56, w * .18, b), C.hairH)); }
  o.push(f('M300 330 C310 262 360 210 440 190 C520 176 580 200 604 250 L598 290 L306 336 Z', C.hair));
  // band and goggles
  o.push(s('M284 330 C360 300 520 262 612 254 L618 288 C520 298 372 334 292 366 Z', C.topS, 8)); o.push(l('M296 344 C372 314 520 278 610 270', 6, C.topL));
  for (const [x, y, r, q] of [[424, 266, 74, .94], [560, 240, 62, .82]]) {
    const e = (k, c, w = 0) => `<ellipse cx="${x}" cy="${y}" rx="${n1(r * k * q)}" ry="${n1(r * k)}" transform="rotate(-10 ${x} ${y})" fill="${c}" ${w ? `stroke="${INK}" stroke-width="${w}"` : ''}/>`;
    o.push(e(1, C.iron, 11), e(.93, C.ironL), e(.86, C.iron), e(.72, C.lens, 8));
    o.push(f(`M${x - r * .5} ${y + r * .34} C${x - r * .2} ${y + r * .1} ${x + r * .3} ${y - r * .1} ${x + r * .5} ${y - r * .36} C${x + r * .56} ${y + r * .1} ${x + r * .3} ${y + r * .58} ${x - r * .1} ${y + r * .6} C${x - r * .3} ${y + r * .58} ${x - r * .44} ${y + r * .5} ${x - r * .5} ${y + r * .34} Z`, C.hotS));
    o.push(f(`M${x - r * .4} ${y - r * .02} L${x + r * .06} ${y - r * .54} L${x + r * .28} ${y - r * .5} L${x - r * .34} ${y + r * .2} Z`, C.hotL)); o.push(f(`M${x - r * .24} ${y + r * .32} L${x + r * .42} ${y - r * .4} L${x + r * .5} ${y - r * .3} L${x - r * .12} ${y + r * .4} Z`, C.hot));
    for (const a of [30, 150, 210, 330]) o.push(`<circle cx="${n1(x + Math.cos(a / 57.3) * r * .8 * q)}" cy="${n1(y + Math.sin(a / 57.3) * r * .8)}" r="5" fill="${C.ironH}"/>`);
  }
  o.push(s('M486 256 L506 250 L510 270 L490 276 Z', C.ironL, 6));
  return o.join('');
}

/** Eyes, brows, mouth. Same places for every mood. */
function face(mood) {
  const o = [];
  const M = {
    grin: { open: 1, iris: 1, brow: 14, lift: 0, mouth: 'grin' }, laugh: { shut: 1, brow: -4, lift: -12, mouth: 'laugh' }, taunt: { open: .62, iris: 1, brow: 6, lift: -4, one: 1, mouth: 'smirk' },
    excited: { open: 1.28, iris: .74, brow: 8, lift: -14, mouth: 'laugh' }, angry: { open: .84, iris: .86, brow: 24, lift: 10, mouth: 'grit' }, flustered: { open: 1.24, iris: .66, brow: -14, lift: -12, mouth: 'oh' },
    tired: { open: .56, iris: 1, brow: -10, lift: 2, mouth: 'pant', sweat: 1 }, last: { open: .5, iris: 1, brow: -12, lift: -2, mouth: 'soft', blood: 1 },
  }[mood];
  for (const [x, w, far] of [[420, 50, 0], [554, 38, 1]]) {
    const y = 420, up = 31 * (M.open ?? 1) * (far ? .95 : 1), dn = 17 * Math.min(1.1, M.open ?? 1);
    if (M.shut) { o.push(l(`M${x - w} ${y + 10} C${x - w * .5} ${y - 20} ${x + w * .4} ${y - 22} ${x + w * .95} ${y + 6}`, 12)); o.push(l(`M${x - w - 12} ${y + 2} L${x - w + 4} ${y + 6}`, 9)); o.push(l(`M${x - w * .4} ${y + 18} C${x} ${y + 10} ${x + w * .3} ${y + 12} ${x + w * .6} ${y + 18}`, 4, C.skinD)); }
    else {
      const white = `M${x - w} ${y - 8} C${x - w * .6} ${n1(y - up)} ${x + w * .3} ${n1(y - up * 1.1)} ${x + w * .92} ${n1(y - up * .2 + 2)} C${x + w * .74} ${n1(y + dn * .9)} ${x - w * .1} ${n1(y + dn * 1.3)} ${x - w * .5} ${n1(y + dn * .7)} C${x - w * .74} ${n1(y + dn * .3)} ${x - w * .9} ${y} ${x - w} ${y - 8} Z`;
      const id = `${mood}${far}`, r = (far ? 23 : 25) * M.iris, ix = x + (far ? 6 : 12), iy = y - 3;
      o.push(`<clipPath id="${id}"><path d="${white}"/></clipPath>`, f(white, '#fff8ea'), `<g clip-path="url(#${id})"><path d="M${x - 70} ${y - 60} H${x + 70} V${n1(y - up * .5)} H${x - 70} Z" fill="#d9a88c"/><ellipse cx="${ix}" cy="${iy}" rx="${n1(r * .86)}" ry="${n1(r)}" fill="${C.gold}" stroke="#8a3208" stroke-width="6"/><path d="M${n1(ix - r * .6)} ${n1(iy - r * .1)} C${n1(ix - r * .4)} ${n1(iy + r * .9)} ${n1(ix + r * .4)} ${n1(iy + r * .9)} ${n1(ix + r * .6)} ${n1(iy - r * .1)} C${n1(ix + r * .2)} ${n1(iy + r * .4)} ${n1(ix - r * .2)} ${n1(iy + r * .4)} ${n1(ix - r * .6)} ${n1(iy - r * .1)} Z" fill="#fff3a8"/><path d="M${ix} ${n1(iy - r * .7)} C${n1(ix + r * .42)} ${n1(iy - r * .1)} ${n1(ix + r * .24)} ${n1(iy + r * .5)} ${ix} ${n1(iy + r * .6)} C${n1(ix - r * .24)} ${n1(iy + r * .5)} ${n1(ix - r * .36)} ${n1(iy)} ${ix} ${n1(iy - r * .7)} Z" fill="${INK}"/><circle cx="${n1(ix - r * .34)}" cy="${n1(iy - r * .42)}" r="${n1(r * .2)}" fill="#fff"/></g>`);
      // heavy lashes with a sharp outer corner
      o.push(f(`M${x - w - 20} ${y - 22} L${x - w + 6} ${y - 14} C${x - w * .5} ${n1(y - up - 10)} ${x + w * .3} ${n1(y - up * 1.1 - 12)} ${x + w + 3} ${n1(y - up * .2 + 2)} C${x + w * .3} ${n1(y - up * 1.1 + 5)} ${x - w * .5} ${n1(y - up + 8)} ${x - w + 4} ${y - 2} Z`, INK));
      o.push(l(`M${x - w * .5} ${n1(y + dn * .7 + 1)} C${x - w * .1} ${n1(y + dn * 1.3 + 1)} ${x + w * .4} ${n1(y + dn * 1.1 + 1)} ${x + w * .74} ${n1(y + dn * .6)}`, 5));
      if (mood === 'tired' || mood === 'last') o.push(l(`M${x - w * .5} ${y + 30} C${x} ${y + 38} ${x + w * .4} ${y + 34} ${x + w * .6} ${y + 28}`, 4, C.skinD));
    }
    // brow: thick, inner end near the nose
    const b = M.brow, by = 366 + M.lift + (M.one && far ? -14 : 0), inn = x + w + (far ? -w * 2 - 2 : 0), out = far ? x + w + 6 : x - w - 10;
    o.push(f(`M${out} ${by - 4} C${(out * 2 + inn) / 3} ${by - 22} ${(out + inn * 2) / 3} ${by - 16 + b * .6} ${inn} ${by + b} L${inn + (far ? 2 : -2)} ${by + b + 13} C${(out + inn * 2) / 3} ${by + 2 + b * .6} ${(out * 2 + inn) / 3} ${by - 4} ${out} ${by - 4} Z`, C.hairS, `stroke="${INK}" stroke-width="5" stroke-linejoin="round"`));
  }
  if (mood === 'angry') { o.push(l('M492 392 L500 412 M512 392 L508 410', 5, C.skinD)); }
  const teeth = (d) => f(d, C.teeth);
  if (M.mouth === 'laugh') {
    o.push(s('M424 506 C470 520 540 516 588 488 C592 520 572 566 528 580 C480 586 438 552 424 506 Z', C.mouth, 6)); o.push(f('M466 560 C486 536 530 534 552 556 C544 572 530 578 518 578 C498 578 480 572 466 560 Z', C.tongue));
    o.push(teeth('M430 510 C474 522 540 518 584 494 C584 504 580 514 574 522 C532 536 476 536 440 526 C434 520 432 516 430 510 Z')); o.push(teeth('M456 530 L464 546 L472 533 Z M556 526 L554 542 L544 530 Z')); o.push(l('M462 520 L463 530 M490 523 L491 533 M518 522 L519 532 M546 515 L548 525', 3, '#b8988c')); o.push(l('M414 500 C418 506 422 510 428 510 M582 484 C590 484 596 488 598 494', 7));
  } else if (M.mouth === 'grin' || M.mouth === 'grit') {
    const up = M.mouth === 'grin';
    const d = up ? 'M422 504 C466 528 540 524 592 486 C592 516 574 546 532 556 C488 564 444 544 422 504 Z' : 'M438 530 C470 514 540 508 580 516 C586 530 582 546 570 556 C530 566 480 570 450 562 C440 554 436 542 438 530 Z';
    o.push(s(d, C.teeth, 7)); o.push(up ? l('M432 520 C476 544 540 540 586 506', 5) : l('M442 542 C480 540 540 536 580 534', 5));
    o.push(up ? l('M458 518 L464 548 M486 524 L489 556 M514 524 L517 556 M542 517 L546 548 M566 505 L571 532', 3.5, '#8a6a62') : l('M464 522 L466 562 M492 517 L494 564 M520 514 L522 562 M548 514 L550 558', 3.5, '#8a6a62'));
    o.push(teeth(up ? 'M444 519 L452 540 L462 524 Z' : 'M452 526 L458 548 L468 524 Z')); if (up) o.push(l('M412 496 C416 504 420 507 427 508 M586 482 C594 482 600 486 602 492', 7));
  } else if (M.mouth === 'smirk') {
    o.push(s('M462 530 C500 536 556 522 594 484 C596 516 572 546 530 548 C500 550 476 544 462 530 Z', C.teeth, 7)); o.push(l('M476 537 C520 542 562 526 590 500', 4.5)); o.push(l('M500 534 L502 548 M528 530 L532 547 M556 519 L562 536', 3.5, '#8a6a62')); o.push(l('M452 528 L464 531 M588 480 C596 478 602 482 604 488', 7)); o.push(f('M500 566 C520 570 540 568 552 562 C540 578 512 580 500 566 Z', C.skinS));
  } else if (M.mouth === 'oh') { o.push(s('M488 518 C510 508 546 508 560 516 C568 536 562 562 540 568 C516 572 494 560 488 542 C486 532 486 524 488 518 Z', C.mouth, 6)); o.push(teeth('M494 520 C514 512 542 512 556 519 L554 528 C536 522 514 523 496 529 Z')); }
  else if (M.mouth === 'pant') { o.push(s('M462 522 C494 532 540 528 570 512 C574 536 560 560 528 566 C496 568 470 548 462 522 Z', C.mouth, 6)); o.push(teeth('M468 526 C500 535 538 531 567 517 C566 524 564 529 561 534 C530 543 496 543 474 537 Z')); o.push(l('M452 518 L464 523 M568 508 L576 508', 6)); }
  else { o.push(l('M446 516 C480 542 540 538 580 500', 9)); o.push(l('M438 512 C442 518 446 520 450 520 M574 496 C582 495 588 499 590 505', 6)); o.push(teeth('M484 531 C510 537 536 530 556 518 C546 536 512 546 484 531 Z')); o.push(f('M494 562 C514 566 534 564 546 558 C534 572 506 574 494 562 Z', C.skinS)); }
  if (M.sweat || mood === 'flustered') o.push(s('M590 392 C602 412 604 424 594 430 C584 432 580 422 584 410 Z', '#e8f6ff', 4));
  if (M.sweat) o.push(s('M372 440 C384 460 386 472 376 478 C366 478 364 468 366 458 Z', '#e8f6ff', 4));
  if (M.blood) { o.push(f('M572 508 C576 530 570 552 564 578 C558 586 554 580 556 570 C560 550 562 530 560 514 Z', '#a3121c')); o.push(f('M398 336 C392 372 384 396 378 440 C374 466 366 470 366 452 C368 420 378 380 384 340 Z', '#a3121c')); }
  return o.join('');
}

/** A gloved fist seen from the side of the knuckles. */
function fist(x, y, a, k = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${s('M-62 -40 C-40 -66 40 -70 62 -42 C76 -14 74 32 54 52 C20 66 -34 64 -58 46 C-76 22 -76 -16 -62 -40 Z', C.glove, 9)}${f('M-60 20 C-20 36 40 34 66 6 C66 30 62 44 52 50 C20 62 -32 62 -56 44 C-62 36 -64 28 -60 20 Z', C.gloveS)}${f('M-52 -36 C-30 -54 34 -58 54 -38 C30 -44 -24 -42 -52 -22 Z', C.gloveL)}${l('M-26 -52 C-30 -26 -28 -4 -20 16 M8 -56 C4 -28 6 -6 14 14 M40 -50 C38 -30 40 -10 46 6', 7)}${s('M-60 14 C-36 -4 2 0 20 18 C24 34 12 48 -8 48 C-32 48 -54 40 -60 14 Z', C.glove, 7)}</g>`;
}

function hammer() {
  // along its own axis: the head at 0,0, the handle running to +x
  const o = [];
  o.push(s('M100 -24 L760 -20 L760 20 L100 24 Z', C.iron, 10)); o.push(f('M100 -18 L756 -14 L756 -4 L100 -6 Z', C.ironH)); o.push(f('M100 8 L756 8 L756 16 L100 20 Z', C.ironS));
  for (let x = 330; x < 640; x += 34) o.push(l(`M${x} -17 L${x + 16} 17`, 9));
  o.push(`<circle cx="766" cy="0" r="36" fill="${C.ironL}" stroke="${INK}" stroke-width="12"/><circle cx="766" cy="0" r="15" fill="${C.hot}" stroke="${INK}" stroke-width="7"/>`);
  o.push(s('M70 -52 L150 -36 L150 36 L70 52 Z', C.ironL, 9)); o.push(l('M116 -36 L116 36', 13, C.hot));
  o.push(s('M-104 -176 L88 -176 L104 -160 L104 160 L88 176 L-104 176 L-120 160 L-120 -160 Z', C.ironS, 12));
  o.push(f('M-108 -164 L-20 -164 L-20 164 L-108 164 Z', C.iron)); o.push(f('M-108 -110 L-84 -110 L-84 110 L-108 110 Z', C.ironL)); o.push(f('M-60 120 C-20 100 40 128 96 104 L96 60 C60 92 10 80 -60 92 Z', '#14090b'));
  for (const k of [-1, 1]) { o.push(s(`M-132 ${k * 122} L114 ${k * 122} L114 ${k * 182} L-132 ${k * 182} Z`, C.iron, 11)); o.push(f(k < 0 ? 'M-126 -178 L108 -178 L108 -162 L-126 -162 Z' : 'M-126 126 L108 126 L108 140 L-126 140 Z', C.ironH)); for (const x of [-104, -40, 24, 86]) o.push(`<circle cx="${x}" cy="${k * 150}" r="10" fill="${C.ironS}" stroke="${INK}" stroke-width="4"/>`); }
  o.push(s('M-46 -84 L72 -84 L72 84 L-46 84 Z', C.hotS, 12)); o.push(f('M-40 -40 C-10 -78 20 -40 66 -78 L66 78 C30 50 0 84 -40 60 Z', C.hot)); o.push(f('M-20 -14 C4 -48 24 -10 50 -36 C44 0 58 24 40 48 C18 30 -4 52 -20 30 Z', C.hotL)); o.push(l('M-6 -84 L-6 84 M34 -84 L34 84', 13));
  for (const y of [-92, -46, 0, 46, 92]) { o.push(l(`M-120 ${y} L-88 ${y}`, 26)); o.push(l(`M-122 ${y} L-92 ${y}`, 13, C.hot)); o.push(l(`M-122 ${y} L-112 ${y}`, 8, C.hotL)); }
  // flames out of the vents
  for (const [y, n] of [[-92, 70], [-46, 104], [0, 84], [46, 112], [92, 66]]) { o.push(s(lock(-124, y, 184 + y * .06, n, 34, .2), C.hotS, 5)); o.push(f(lock(-124, y, 184 + y * .06, n * .7, 20, .2), C.hot)); o.push(f(lock(-122, y, 184, n * .4, 10, .2), C.hotL)); }
  return o.join('');
}

function body(withHammer) {
  const o = [];
  if (withHammer) o.push(`<g transform="translate(212 330) rotate(36)">${hammer()}</g>`);
  // far arm (right on the picture), thumb in the belt / open towards us
  const farUp = 'M806 498 C858 506 896 548 904 610 C912 676 900 734 880 780 L792 772 C790 716 782 650 768 600 Z';
  o.push(s(farUp, C.skin, 10)); o.push(f('M790 560 C800 640 806 710 806 772 L860 778 C842 700 836 620 846 560 C850 536 836 512 812 502 Z', C.skinS)); o.push(f('M866 548 C890 580 896 640 886 700 C878 660 866 600 858 556 Z', C.skinL));
  o.push(f('M800 520 C826 516 852 530 868 552 C850 552 846 570 856 588 C834 580 816 590 812 612 C800 584 794 552 800 520 Z', C.scar)); o.push(l('M816 534 L842 548 M822 566 L836 562', 5, C.scarL));
  o.push(s('M790 762 L884 772 C902 830 902 890 884 948 L800 960 C780 900 776 820 790 762 Z', C.skin, 10)); o.push(f('M794 770 C784 830 788 900 806 952 L838 948 C822 890 820 830 832 774 Z', C.skinS));
  // tank top, chest
  o.push(s('M452 520 C520 496 720 494 794 520 C812 580 812 656 790 718 C764 780 746 820 756 890 L796 1000 L444 1000 L492 890 C500 826 482 776 454 722 C432 660 430 580 452 520 Z', C.top, 10));
  o.push(f('M452 540 C432 600 436 664 456 722 C484 776 502 826 494 890 L448 996 L560 996 C540 900 556 820 536 750 C500 690 480 620 480 530 Z', C.topS));
  o.push(f('M672 632 C716 612 772 622 798 648 C792 696 764 734 718 738 C680 734 662 690 672 632 Z', C.topL)); o.push(f('M548 634 C586 620 626 632 646 658 C640 704 612 732 582 728 C552 718 540 680 548 634 Z', '#393340'));
  o.push(f('M462 706 C516 762 604 764 654 722 C694 762 756 756 798 700 C782 784 700 788 656 754 C606 792 502 782 462 706 Z', INK)); o.push(l('M656 640 C652 670 652 700 653 730', 6)); 
  o.push(f('M696 786 C700 850 704 920 724 990 L776 990 C748 920 738 850 756 782 C738 792 716 792 696 786 Z', C.topL)); o.push(l('M600 800 C610 850 604 900 612 960 M676 806 C680 850 690 880 690 930', 5, C.topS));
  // neck, collar bones, shoulders
  const neck = 'M566 350 C568 420 556 456 510 484 C460 504 404 508 372 540 L470 600 C500 560 520 548 560 560 C600 640 680 640 716 556 C744 540 780 548 800 590 L850 530 C820 504 770 500 726 482 C692 464 682 430 684 350 Z';
  o.push(s(neck, C.skin, 9)); o.push(f('M566 350 L684 350 C684 390 682 420 690 446 C666 480 620 504 588 500 C574 484 564 466 564 440 Z', C.skinS)); o.push(f('M510 484 C552 460 566 430 566 390 C576 444 596 484 636 510 C600 508 566 494 510 484 Z', C.skinD));
  o.push(l('M640 512 C610 500 570 500 520 508 M664 512 C694 500 730 500 772 510', 7)); o.push(l('M598 440 C616 476 632 494 648 508 M690 440 C684 470 674 490 662 506', 5, C.skinD)); o.push(f('M676 520 C710 510 750 514 780 526 C750 540 700 540 676 520 Z', C.skinL));
  o.push(f('M560 560 C600 640 680 640 716 556 L716 582 C690 660 590 664 552 572 Z', INK));
  // straps
  o.push(s('M494 494 C480 540 470 600 474 650 L556 660 C566 610 560 560 548 512 C532 500 512 494 494 494 Z', C.top, 8)); o.push(s('M734 500 C722 540 716 600 724 650 L786 650 C794 600 788 548 772 506 C758 500 744 498 734 500 Z', C.top, 8)); o.push(f('M480 520 C470 570 468 620 470 656 L510 660 C500 610 500 560 508 512 Z', C.topS)); o.push(f('M738 512 C728 560 726 610 732 648 L752 650 C748 600 748 560 754 510 Z', C.topL));
  // overalls tied round the waist
  o.push(s('M440 960 C520 990 700 994 800 956 L824 1130 L410 1130 Z', C.suit, 10)); o.push(f('M440 964 L410 1130 L560 1130 C540 1080 540 1030 556 992 C510 988 470 978 440 964 Z', C.suitS));
  o.push(s('M430 940 C520 976 710 978 806 932 C820 954 822 980 812 1002 C716 1040 510 1042 426 1008 C416 984 418 960 430 940 Z', C.suitL, 10)); o.push(f('M424 974 C520 1012 716 1010 816 968 L812 1002 C716 1040 510 1042 426 1008 Z', C.suit)); o.push(l('M470 966 C500 984 520 988 548 988 M760 962 C740 978 720 984 700 984', 6, C.suitD));
  o.push(s('M640 1000 C616 1040 604 1090 606 1130 L684 1130 C690 1090 688 1044 676 1004 Z', C.suitL, 9)); o.push(s('M694 1000 C716 1040 740 1080 748 1130 L820 1130 C806 1076 772 1030 732 992 Z', C.suit, 9)); o.push(l('M606 1106 L684 1112 M744 1108 L812 1106', 9, C.hot)); o.push(l('M640 1030 C634 1060 634 1080 636 1096 M734 1030 C748 1056 758 1074 764 1092', 6, C.suitD));
  o.push(s('M640 958 C676 944 712 946 738 962 C746 984 742 1008 726 1020 C696 1030 662 1028 644 1014 C634 996 634 976 640 958 Z', C.suitL, 9)); o.push(f('M646 996 C676 1008 712 1004 738 988 C736 1004 732 1014 724 1018 C696 1028 664 1026 648 1012 Z', C.suitS)); o.push(l('M664 966 C676 980 680 996 678 1012 M708 962 C702 980 704 996 710 1010', 6, C.suitD));
  // far hand: thumb hooked into the belt
  o.push(s('M786 912 C822 896 870 896 900 908 L906 952 C870 966 820 968 786 956 Z', C.gloveL, 9)); o.push(l('M792 936 C830 944 870 942 902 932', 10, C.hot)); o.push(fist(838, 998, 8, .84));
  if (withHammer) o.push(`<clipPath id="grip"><rect x="330" y="-60" width="600" height="120"/></clipPath><g transform="translate(212 330) rotate(36)"><g clip-path="url(#grip)">${hammer()}</g></g>`);
  // near arm
  const nearUp = withHammer ? 'M470 504 C410 480 346 494 312 546 C282 600 286 680 316 744 C334 786 370 806 410 800 C446 780 470 720 480 650 C486 600 488 540 470 504 Z' : 'M470 504 C410 480 346 494 312 546 C276 616 256 700 254 780 C262 820 312 838 356 822 C400 770 456 700 478 636 C486 596 488 540 470 504 Z';
  const fore = withHammer ? 'M320 716 C340 790 400 822 470 800 C530 776 580 720 612 660 L560 596 C520 640 470 676 420 684 C380 690 340 690 320 716 Z' : 'M254 772 C252 846 300 906 372 950 L440 890 C420 850 388 812 366 776 C330 750 280 748 254 772 Z';
  if (withHammer) { o.push(s(fore, C.skin, 10)); o.push(f('M330 740 C350 796 404 816 470 796 C530 772 578 718 608 662 L590 640 C550 700 490 744 430 756 C390 762 350 756 330 740 Z', C.skinS)); o.push(f('M440 690 C490 676 530 646 562 606 L574 622 C540 664 494 694 446 704 Z', C.skinL)); }
  else { o.push(s(fore, C.skin, 10)); o.push(f('M256 790 C258 850 304 904 372 946 L398 922 C350 890 306 846 292 790 C280 776 262 776 256 790 Z', C.skinS)); }
  o.push(s(nearUp, C.skin, 10));
  o.push(withHammer ? f('M314 740 C286 680 286 604 312 550 C318 540 326 530 336 524 C318 590 326 670 362 724 C390 756 420 762 442 750 C432 780 420 796 408 798 C370 804 334 784 314 740 Z', C.skinS) : f('M256 780 C258 700 278 616 314 548 C324 534 336 522 350 514 C322 590 300 680 304 760 C314 790 340 796 366 790 L354 820 C312 836 264 818 256 780 Z', C.skinS));
  o.push(f('M404 512 C436 506 462 520 468 546 C466 590 452 626 432 650 C420 610 400 580 380 560 C376 538 386 520 404 512 Z', C.skinL)); o.push(l(withHammer ? 'M470 560 C466 620 448 680 424 720' : 'M466 580 C456 630 430 676 400 716', 6, C.skinD));
  // the old burn, from the shoulder down
  o.push(f('M330 536 C364 508 408 508 432 528 C410 532 404 548 416 566 C394 560 380 576 390 598 C368 594 358 614 368 640 C350 632 340 648 344 672 C326 640 318 576 330 536 Z', C.scar)); o.push(l('M350 548 L386 532 M352 580 L376 566 M344 612 L356 600', 6, C.scarL)); o.push(f('M388 690 L420 676 L412 692 L428 700 L392 710 Z', C.soot, 'opacity=".5"'));
  if (withHammer) {
    o.push(s('M538 566 C566 580 612 632 622 668 L560 724 C528 706 490 654 484 622 Z', C.gloveL, 9)); o.push(l('M500 610 C520 640 548 676 574 706', 11, C.hot)); o.push(fist(610, 618, -48, .92));
  } else { o.push(s('M382 850 C410 862 442 900 450 928 L396 984 C366 968 336 934 326 908 Z', C.gloveL, 9)); o.push(l('M342 900 C360 926 384 950 406 968', 11, C.hot)); o.push(fist(446, 968, 34, .92)); }
  return o.join('');
}

const MOODS = ['grin', 'laugh', 'taunt', 'excited', 'angry', 'flustered', 'tired', 'last'];
const browser = await chromium.launch(), page = await browser.newPage();
mkdirSync(`${DIR}/body`, { recursive: true }); mkdirSync(`${DIR}/default`, { recursive: true });
async function raster(x, y, w, h, inner, file) {
  await page.setViewportSize({ width: Math.round(w * K), height: Math.round(h * K) });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w * K}" height="${h * K}" viewBox="${x} ${y} ${w} ${h}">${inner}</svg>`);
  await page.screenshot({ path: file, omitBackground: true });
}
await raster(0, 0, BODY.w, BODY.h, body(false), `${DIR}/body/default.png`);
await raster(0, 0, BODY.w, BODY.h, body(true), `${DIR}/body/hammer.png`);
await raster(0, 0, HEAD.w, HEAD.h, headBase(), `${DIR}/default/head_base.png`);
await raster(0, 0, HEAD.w, HEAD.h, fringe(), `${DIR}/default/expressions/shared/fringe.png`);
for (const m of MOODS) await raster(FACE.x, FACE.y, FACE.w, FACE.h, face(m), `${DIR}/default/expressions/${m}/face.png`);
const part = (p, file, r, z) => ({ part: p, file: `default/${file}.png`, x: r.x * K, y: r.y * K, w: r.w * K, h: r.h * K, z, visible: true }), all = { x: 0, y: 0, w: HEAD.w, h: HEAD.h };
writeFileSync(`${DIR}/default/expression_config.json`, `{\n${MOODS.map((m) => `  "${m}": ${JSON.stringify([part('face', `expressions/${m}/face`, FACE, 1), part('fringe', 'expressions/shared/fringe', all, 2)])}`).join(',\n')}\n}\n`);
const bodyOf = (n) => `{ "file": "body/${n}.png", "width": ${BODY.w * K}, "height": ${BODY.h * K}, "neck": [${BODY.neck.map((v) => v * K)}] }`;
writeFileSync(`${DIR}/portrait_config.json`, `{
  "system": "standing",
  "id": "furnace",
  "displayName": "FURNACE",
  "bodies": {
    "default": ${bodyOf('default')},
    "hammer": ${bodyOf('hammer')}
  },
  "defaultBody": "default",
  "eras": {
    "default": { "base": "default/head_base.png", "width": ${HEAD.w * K}, "height": ${HEAD.h * K}, "neck": [${HEAD.neck.map((v) => v * K)}], "scale": 0.96, "defaultExpression": "grin" }
  },
  "defaultEra": "default",
  "facing": "right",
  "screen": { "side": "right", "scale": ${(0.9 / K).toFixed(6)}, "x": -60, "hairTop": -40 },
  "breath": { "enabled": true, "amplitude": 2.8, "inhale": 1.2, "hold": 0.15, "exhale": 1.3, "rest": 0.3, "variation": 0.08 },
  "fade": { "enabled": true, "seconds": 0.25 }
}
`);
if (process.argv[2]) {
  const HS = 0.96, fig = (b, m) => `${body(b)}<g transform="translate(${BODY.neck[0] - HEAD.neck[0] * HS} ${BODY.neck[1] - HEAD.neck[1] * HS}) scale(${HS})">${headBase()}${face(m)}${fringe()}</g>`;
  await page.setViewportSize({ width: 1800, height: 1500 });
  await page.setContent(`<style>*{margin:0}body{background:#4a3a48}</style><svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1500" viewBox="0 0 1800 1500"><g transform="translate(0 0) scale(.7)">${fig(false, 'grin')}</g><g transform="translate(860 0) scale(.7)">${fig(true, 'laugh')}</g>${MOODS.map((m, i) => `<g transform="translate(${(i % 4) * 440 + 10} ${810 + Math.floor(i / 4) * 340}) scale(.46)">${headBase()}${face(m).replaceAll(`"${m}`, `"x${m}`).replaceAll(`#${m}`, `#x${m}`)}${fringe()}</g>`).join('')}</svg>`);
  await page.screenshot({ path: process.argv[2] });
}
await browser.close();
