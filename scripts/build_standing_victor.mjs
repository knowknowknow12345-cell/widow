// Victor Cross, standing illustration for the dialogue: drawn by code as flat cel-shaded shapes (heavy ink, two tones
// and spotted blacks, like the other two), rasterised with Chromium. No outside picture.
//   node scripts/build_standing_victor.mjs [check.png]
// Writes assets/portraits/victor_cross/{body.png, expressions/*.png, portrait_config.json}.
// Units: px of a 1920x1080 screen. Everything looks to the right; the game mirrors it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const DIR = 'assets/portraits/victor_cross', K = 1.5; // file px per screen px
const BODY = { w: 1240, h: 1090, neck: [604, 434] }, HEAD = { w: 600, h: 620, neck: [292, 520] };
const INK = '#140d14';
const C = {
  skin: '#c47a4e', skinS: '#8c4a35', skinD: '#5c2a26', skinL: '#e8a874',
  hair: '#e8b63f', hairS: '#a86f1f', hairL: '#ffe588',
  coat: '#f1eef5', coatS: '#b3aec6', coatD: '#6f6987', lining: '#4c2c72',
  shirt: '#2a2632', shirtL: '#4a4456', gold: '#efb234', goldS: '#94591a', goldL: '#fff0a2', lens: '#0b080d', glint: '#a884ff',
};
const f = (d, c, extra = '') => `<path d="${d}" fill="${c}" ${extra}/>`;
const l = (d, w = 7, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Filled shape with an ink outline. */
const s = (d, c, w = 9) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke"/>`;

function head(mood) {
  const o = [];
  const face = 'M392 142 C420 160 434 190 437 222 C438 240 428 252 426 268 C428 290 440 304 440 328 C438 362 438 396 440 428 C440 470 428 508 398 520 C364 530 326 530 296 520 C256 502 210 474 178 436 C172 408 172 384 172 356 L150 250 L190 160 Z';
  o.push(s(face, C.skin));
  // shade: under the hair, along the side of the jaw, under cheekbone and lip
  o.push(f('M150 250 L190 160 L392 142 L410 160 C360 176 300 184 262 206 C236 222 226 250 224 290 C224 330 236 356 262 380 C300 412 322 446 330 490 C334 512 330 520 326 526 C312 526 304 524 296 520 C256 502 210 474 178 436 C172 408 172 384 172 356 Z', C.skinS));
  o.push(f('M178 436 C214 446 268 476 304 522 C256 506 208 474 178 436 Z M172 356 C196 372 206 404 240 428 C216 432 190 430 178 424 Z', C.skinD));
  o.push(f('M272 326 C300 352 330 366 346 402 C318 392 288 372 272 326 Z', C.skinD));                                       // hollow of the cheek
  o.push(f('M352 296 C384 286 414 290 428 304 C424 318 404 322 384 318 C368 314 356 308 352 296 Z', C.skinL));               // lit cheekbone
  o.push(f('M350 470 C372 458 404 458 426 450 C426 482 414 504 390 512 C364 514 346 494 350 470 Z', C.skinL));               // chin
  o.push(f('M300 192 C340 180 390 176 424 190 C430 200 432 208 432 214 C396 200 340 202 300 212 Z', C.skinL));
  // nose
  o.push(f('M392 262 C400 296 412 322 424 338 C428 348 418 356 402 356 C392 356 384 350 378 344 C390 340 392 320 386 296 Z', C.skinS));
  o.push(f('M402 262 C408 292 418 316 430 334 C434 344 426 350 416 348 C410 326 400 300 396 266 Z', C.skinL));
  o.push(l('M426 334 C434 346 424 356 410 354 M398 357 C390 359 382 354 379 347', 6));
  // mouth
  if (mood === 'grin') {
    o.push(s('M306 392 C340 402 384 398 418 376 C420 398 408 424 380 430 C350 434 320 420 306 392 Z', '#3a1018', 7));
    o.push(f('M312 396 C344 406 384 402 414 382 C413 396 406 406 396 410 C368 418 334 414 312 396 Z', '#fffaf2'));
    o.push(l('M340 405 L342 414 M364 406 L365 416 M386 400 L388 412', 3, '#9d8f94')); o.push(l('M300 384 C302 392 306 396 312 398 M416 370 C422 374 424 380 422 386', 7));
  } else if (mood === 'whoa') {
    o.push(s('M344 388 C364 380 392 380 404 388 C412 404 408 428 392 434 C372 440 352 432 346 416 C342 404 342 396 344 388 Z', '#3a1018', 7)); o.push(f('M350 390 C366 384 390 384 400 390 L398 398 C382 394 366 394 352 398 Z', '#fffaf2'));
  } else {
    o.push(l('M308 402 C338 408 372 402 402 388 C408 385 412 380 414 374', 8)); o.push(l('M302 394 C303 400 306 403 312 404', 7)); o.push(f('M344 418 C362 420 380 416 392 410 C384 424 360 428 344 418 Z', C.skinS));
  }
  // deep lines beside the mouth, scar-like crease of the jaw
  o.push(f('M362 350 C338 362 318 376 306 394 C314 372 334 354 362 350 Z', INK)); o.push(l('M214 404 C232 426 254 442 280 452', 5)); o.push(l('M378 482 C382 490 384 496 383 502', 4));
  // ear
  o.push(s('M178 268 C158 252 138 262 140 292 C142 326 158 356 178 360 C188 344 188 290 178 268 Z', C.skin, 8)); o.push(f('M172 284 C158 278 152 290 156 306 C160 324 166 338 174 342 C166 322 168 300 172 284 Z', INK)); o.push(f('M150 300 C152 326 164 348 178 356 C168 360 152 340 146 316 Z', C.skinS));
  o.push(`<circle cx="166" cy="360" r="9" fill="${C.gold}" stroke="${INK}" stroke-width="5"/>`);
  // hair, combed straight back
  const hair = 'M404 156 C424 146 426 122 408 102 C378 68 312 50 246 56 C180 62 130 98 112 156 C100 204 106 254 120 296 C126 312 132 324 140 332 C138 322 138 312 140 300 C142 280 150 268 164 262 C178 258 190 262 196 272 C200 246 206 222 226 200 C262 178 330 176 404 156 Z';
  o.push(s(hair, C.hair));
  o.push(f('M112 170 C102 210 108 258 122 296 C128 312 132 322 139 328 C137 318 138 308 140 298 C142 280 152 266 166 262 C180 258 190 262 195 270 C198 246 206 222 226 200 C240 192 256 188 274 184 C230 178 190 190 168 222 C158 200 176 168 214 150 C168 158 140 190 134 240 C120 220 114 196 118 160 Z', C.hairS));
  for (const d of ['M400 150 C340 152 270 150 206 172 C260 140 330 138 404 142 Z', 'M414 122 C344 108 250 110 160 160 C232 96 330 90 408 108 Z', 'M384 86 C314 70 230 76 152 132 C206 70 304 58 378 80 Z', 'M200 182 C170 206 160 232 160 254 C148 226 164 194 200 182 Z', 'M128 196 C120 232 126 268 138 296 C122 270 116 232 128 196 Z']) o.push(f(d, INK));
  for (const d of ['M396 132 C330 122 262 126 200 148 C264 112 340 108 398 122 Z', 'M356 82 C296 70 236 82 188 112 C234 72 300 60 354 76 Z', 'M168 136 C148 154 138 176 134 200 C130 174 144 148 168 136 Z']) o.push(f(d, C.hairL));
  o.push(f('M404 156 C420 150 428 136 420 118 C430 128 438 142 430 156 C426 164 414 164 404 156 Z', INK));
  // brows
  const up = mood === 'whoa' ? -16 : 0;
  o.push(f(`M286 ${222 + up} C312 ${202 + up} 346 ${204 + up} 374 ${220 + up} C346 ${216 + up} 314 ${218 + up} 288 ${232 + up} Z M392 ${218 + up} C408 ${208 + up} 424 ${208 + up} 438 ${216 + up} C424 ${216 + up} 408 ${220 + up} 396 ${228 + up} Z`, C.hairS, `stroke="${INK}" stroke-width="5" stroke-linejoin="round"`));
  // sunglasses
  o.push(f('M178 256 L286 238 L286 254 L180 274 Z', INK));
  o.push(s('M276 234 C312 228 350 230 382 238 C386 262 378 292 356 302 C328 310 298 300 286 280 C278 266 274 250 276 234 Z', C.lens, 9));
  o.push(s('M396 238 C414 232 434 232 450 238 C454 260 448 286 434 294 C418 298 404 286 400 268 C396 256 395 248 396 238 Z', C.lens, 9));
  o.push(l('M382 246 C388 242 394 242 398 246', 9)); o.push(l('M278 237 C312 231 350 233 381 240 M399 240 C414 235 434 235 448 240', 5, C.gold));
  o.push(f('M296 284 L330 240 L352 240 L314 298 Z', C.glint)); o.push(f('M324 300 L360 244 L368 246 L336 303 Z', '#6f52c4')); o.push(f('M408 282 L428 240 L438 240 L418 291 Z', C.glint));
  return o.join('');
}

function body() {
  const o = [];
  // neck: a bull's
  const neck = 'M488 280 C486 336 462 388 396 424 L640 560 L826 430 C776 400 748 352 742 290 Z';
  // lining of the coat behind him
  o.push(s('M200 560 L160 1090 L1110 1090 L1080 560 L640 400 Z', C.lining, 10));
  o.push(f('M200 700 L230 1090 L420 1090 L330 640 Z M1010 640 L930 1090 L1080 1090 L1060 700 Z', '#2c1845'));
  // shirt
  o.push(s('M330 470 C420 430 520 440 620 500 C720 440 820 430 930 480 C980 600 968 760 930 880 C910 960 906 1030 910 1090 L330 1090 C340 1000 330 920 308 840 C284 720 292 580 330 470 Z', C.shirt, 10));
  // neck and bare chest
  o.push(s(neck, C.skin, 10));
  const chest = 'M430 426 C470 462 480 560 520 660 C552 740 600 820 640 880 C690 806 742 710 776 610 C794 550 800 480 806 436 C760 420 700 440 640 440 C560 440 500 420 430 426 Z';
  o.push(s(chest, C.skin, 9)); o.push(f('M440 420 L800 420 L792 470 L470 470 Z', C.skin));
  o.push(f('M456 290 C454 344 444 386 404 424 C500 440 560 474 600 476 C560 440 530 412 516 380 C590 440 690 444 744 402 C766 384 774 360 774 330 L774 284 L456 284 Z', C.skinS));       // shadow of the jaw
  o.push(f('M486 360 C510 410 556 450 612 478 C576 440 548 420 530 390 Z', C.skinD)); o.push(f('M700 356 C704 400 684 440 650 470 C700 446 738 402 740 330 Z', C.skinD));
  o.push(l('M540 420 C570 446 600 462 624 480 M744 410 C724 440 694 462 662 480', 7));
  // collar bones, chest, belly
  o.push(f('M450 470 C510 474 566 486 608 510 C560 500 500 494 456 492 Z M800 470 C750 474 704 486 672 508 C720 500 762 496 796 494 Z', INK));
  o.push(f('M478 520 C486 580 506 640 534 696 C580 706 622 690 636 652 C640 600 640 560 634 520 C620 600 560 650 510 610 C492 590 484 556 478 520 Z', C.skinS));
  o.push(f('M790 540 C780 600 762 650 736 700 C700 706 660 692 648 652 C680 668 740 650 768 600 C780 578 786 560 790 540 Z', C.skinS));
  o.push(f('M656 540 C700 520 750 520 780 536 C776 578 748 612 706 616 C672 616 654 584 656 540 Z', C.skinL)); o.push(f('M512 536 C550 524 590 532 618 552 C614 590 590 612 560 606 C530 600 514 572 512 536 Z', C.skinL));
  o.push(f('M534 696 C576 700 616 690 640 656 C664 692 702 702 738 696 C704 720 662 716 642 694 C616 716 572 716 534 696 Z', INK)); o.push(l('M640 520 C636 570 638 620 641 690', 7));
  o.push(f('M560 740 C600 760 640 760 640 760 C680 760 704 752 722 736 C704 772 670 780 642 778 C608 780 580 768 560 740 Z', C.skinS)); o.push(l('M641 720 C640 770 641 820 642 868 M588 776 C610 790 626 792 638 790 M650 790 C668 790 684 784 696 774', 5));
  o.push(f('M520 660 C552 740 600 820 640 880 C622 800 590 740 560 706 Z', C.skinS));
  // shirt edges and folds
  o.push(s('M430 426 C400 436 384 456 384 480 C430 520 440 600 478 690 C520 780 580 860 636 930 L650 890 C600 820 552 740 520 660 C482 560 470 462 430 426 Z', C.shirtL, 9)); o.push(s('M806 436 C836 446 850 462 850 486 C820 540 816 620 786 700 C750 790 700 860 650 930 L638 884 C690 806 742 710 776 610 C794 550 800 480 806 436 Z', C.shirtL, 9));
  o.push(f('M404 470 C440 520 452 600 490 690 C530 780 580 850 630 910 C560 850 500 770 460 680 C430 600 424 530 404 470 Z', C.shirt)); o.push(f('M838 480 C812 540 806 620 774 700 C744 780 700 850 660 906 C730 840 790 750 814 660 C830 600 830 540 838 480 Z', C.shirt));
  o.push(f('M350 640 C400 700 420 780 430 900 C390 820 360 740 350 640 Z M900 640 C870 720 850 800 844 920 C880 850 906 760 900 640 Z M470 800 C500 860 540 920 600 970 C540 940 490 880 470 800 Z', C.shirtL));
  // chain
  const ch = 'M470 446 C500 560 570 640 646 650 C720 640 776 560 796 450';
  o.push(l(ch, 34)); o.push(l(ch, 22, C.goldS)); o.push(`<path d="${ch}" fill="none" stroke="${C.gold}" stroke-width="20" stroke-dasharray="21 9" stroke-linecap="round"/>`); o.push(`<path d="${ch}" fill="none" stroke="${C.goldL}" stroke-width="6" stroke-dasharray="10 20" stroke-dashoffset="-5" stroke-linecap="round" transform="translate(-2 -4)"/>`);
  o.push(s('M606 640 L688 640 L700 700 L648 760 L594 700 Z', C.gold, 9)); o.push(f('M648 748 L604 698 L614 652 L640 652 Z', C.goldL)); o.push(f('M648 748 L690 698 L680 652 L662 652 Z', C.goldS)); o.push(l('M648 664 L648 728 M626 684 L670 684', 9));
  // the near arm, sleeve rolled up, hand on the hip
  o.push(s('M170 620 C120 700 96 820 120 930 C140 1000 200 1050 260 1090 L420 1090 C360 1000 330 900 330 800 C330 720 300 640 260 600 Z', C.shirt, 10)); o.push(f('M190 660 C150 740 130 830 150 920 C166 960 190 990 220 1010 C180 900 190 780 230 680 Z', C.shirtL)); o.push(f('M300 760 C280 840 290 940 330 1020 C330 940 316 850 300 760 Z', INK));
  // far arm: shoulder, forearm raised, rings on the fist
  o.push(s('M940 560 C1020 600 1080 700 1096 820 C1100 900 1080 970 1040 1010 L920 1010 C930 860 920 700 900 600 Z', C.shirt, 10)); o.push(f('M1000 640 C1040 720 1056 820 1044 920 C1066 860 1068 740 1030 660 Z', C.shirtL));
  // coat over the shoulders
  const near = 'M446 420 C400 408 350 416 300 440 C200 484 110 560 84 660 C64 760 70 900 60 1090 L236 1090 C240 960 250 840 270 760 C292 800 300 850 306 900 C330 960 340 1030 344 1090 L446 1090 C436 960 440 820 426 700 C416 600 420 500 446 420 Z';
  o.push(s(near, C.coat, 11));
  o.push(f('M270 760 C250 840 240 960 236 1086 L150 1086 C160 940 180 820 226 720 C196 740 170 770 150 810 C160 720 200 640 262 590 C300 640 310 700 306 760 C324 800 330 850 340 900 C330 890 316 890 306 896 C300 850 290 800 270 760 Z', C.coatS));
  o.push(f('M426 700 C440 820 436 960 446 1086 L394 1086 C396 960 392 840 372 740 C360 660 380 560 412 480 C410 560 414 640 426 700 Z', C.coatS));
  o.push(f('M262 590 C230 640 214 690 206 740 C220 716 246 700 270 700 C280 720 286 740 290 760 C302 700 290 640 262 590 Z M150 810 C130 880 126 980 128 1086 L156 1086 C150 990 146 890 150 810 Z', INK));
  o.push(f('M300 446 C230 480 150 540 116 620 C150 580 220 530 300 500 C340 486 380 476 420 480 C424 460 432 440 440 426 C396 416 346 424 300 446 Z', '#ffffff'));
  o.push(s('M446 420 C420 470 392 520 384 560 L330 600 L384 640 C392 740 420 860 440 960 C452 860 446 760 440 690 C426 600 430 500 446 420 Z', C.coat, 9)); o.push(f('M440 690 C446 760 452 860 440 960 C424 880 404 780 394 690 C410 700 426 700 440 690 Z', C.coatS));
  const farC = 'M800 424 C860 408 920 420 976 450 C1072 500 1150 580 1170 680 C1186 780 1180 920 1190 1090 L1050 1090 C1060 960 1050 830 1016 740 C1000 800 980 860 970 920 C956 980 950 1040 952 1090 L836 1090 C850 960 846 820 854 700 C858 600 840 500 800 424 Z';
  o.push(s(farC, C.coat, 11));
  o.push(f('M1016 740 C1050 830 1060 960 1050 1086 L1120 1086 C1116 940 1096 800 1050 700 C1030 660 1010 630 980 610 C960 680 966 760 950 840 C960 850 970 880 970 920 C980 860 1000 800 1016 740 Z', C.coatS));
  o.push(f('M854 700 C846 820 850 960 836 1086 L880 1086 C884 960 900 840 910 740 C916 660 890 560 846 480 C858 560 858 640 854 700 Z', C.coatS));
  o.push(f('M980 610 C1004 660 1016 700 1016 740 C1006 772 996 800 988 830 C986 750 986 680 980 610 Z M1120 800 C1140 880 1146 980 1146 1086 L1122 1086 C1124 990 1126 890 1120 800 Z', INK));
  o.push(f('M976 450 C1040 484 1110 540 1140 620 C1100 570 1040 530 970 500 C930 486 880 480 836 484 C830 460 818 440 808 428 C860 416 920 424 976 450 Z', '#ffffff'));
  o.push(s('M800 424 C834 480 860 530 866 570 L920 606 L870 644 C866 740 848 860 830 960 C816 860 818 760 830 690 C842 600 826 500 800 424 Z', C.coat, 9));
  // the fist
  const arm = 'M1000 1090 C1010 1010 1000 930 980 860 L1120 840 C1160 920 1180 1010 1176 1090 Z';
  o.push(s(arm, C.skin, 10)); o.push(f('M1000 1086 C1010 1010 1000 930 984 866 L1030 858 C1050 930 1056 1010 1050 1086 Z', C.skinS));
  o.push(s('M966 822 L1118 796 L1134 856 L980 884 Z', C.gold, 10)); o.push(f('M974 828 L1050 814 L1060 864 L986 878 Z', C.goldS)); o.push(s('M1034 794 C1056 780 1088 782 1100 800 C1112 822 1110 850 1094 866 C1070 876 1046 872 1034 854 C1024 834 1024 812 1034 794 Z', C.goldL, 8)); o.push(`<circle cx="1067" cy="829" r="22" fill="${C.lens}"/>`); o.push(l('M1067 829 L1067 815 M1067 829 L1077 834', 4, '#fff'));
  o.push(s('M934 666 C930 632 960 612 996 610 L1090 600 C1126 600 1146 624 1148 662 L1146 744 C1142 786 1118 808 1080 812 L998 820 C960 820 942 796 940 760 Z', C.skin, 10));
  o.push(f('M940 760 C942 796 960 820 998 820 L1080 812 C1118 808 1142 786 1146 744 L1146 728 C1110 766 1040 780 990 770 C966 764 948 744 938 716 Z', C.skinS));
  o.push(f('M944 654 C950 632 972 622 1000 620 L1088 612 C1112 612 1128 622 1134 640 C1080 634 1000 640 944 672 Z', C.skinL));
  o.push(l('M992 624 C984 660 984 696 992 726 M1040 618 C1034 656 1034 694 1042 724 M1092 614 C1090 650 1092 686 1100 714', 8)); o.push(l('M944 730 C990 726 1020 736 1044 756 C1060 770 1090 770 1108 756', 8)); o.push(s('M944 736 C980 716 1030 724 1052 748 C1062 764 1052 784 1030 788 C1000 792 964 786 948 768 Z', C.skin, 8));
  for (const [x, y, c] of [[964, 690, '#7d5cff'], [1064, 678, '#e94a5e']]) { o.push(s(`M${x - 24} ${y - 12} L${x + 26} ${y - 16} L${x + 28} ${y + 14} L${x - 22} ${y + 18} Z`, C.gold, 7)); o.push(`<rect x="${x - 10}" y="${y - 10}" width="24" height="22" fill="${c}" stroke="${INK}" stroke-width="4"/>`); }
  return o.join('');
}

const MOODS = { neutral: 'smirk', grin: 'grin', whoa: 'whoa' };
const browser = await chromium.launch(), page = await browser.newPage();
mkdirSync(`${DIR}/expressions`, { recursive: true });
async function raster(w, h, inner, file) {
  await page.setViewportSize({ width: Math.round(w * K), height: Math.round(h * K) });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w * K}" height="${h * K}" viewBox="0 0 ${w} ${h}">${inner}</svg>`);
  await page.screenshot({ path: file, omitBackground: true });
}
await raster(BODY.w, BODY.h, body(), `${DIR}/body.png`);
for (const [n, m] of Object.entries(MOODS)) await raster(HEAD.w, HEAD.h, head(m), `${DIR}/expressions/${n}.png`);
writeFileSync(`${DIR}/portrait_config.json`, `{
  "system": "standing",
  "id": "victor_cross",
  "displayName": "빅터",
  "body": { "file": "body.png", "width": ${BODY.w * K}, "height": ${BODY.h * K}, "neck": [${BODY.neck.map((v) => v * K)}] },
  "head": { "width": ${HEAD.w * K}, "height": ${HEAD.h * K}, "neck": [${HEAD.neck.map((v) => v * K)}], "scale": 1 },
  "expressions": { ${Object.keys(MOODS).map((n) => `"${n}": "${n}.png"`).join(', ')} },
  "defaultExpression": "neutral",
  "facing": "right",
  "screen": { "side": "right", "scale": ${(0.86 / K).toFixed(6)}, "x": -40, "hairTop": -22 },
  "breath": { "enabled": true, "amplitude": 2.8, "inhale": 1.5, "hold": 0.2, "exhale": 1.7, "rest": 0.4, "variation": 0.06 },
  "fade": { "enabled": true, "seconds": 0.25 }
}
`);
if (process.argv[2]) { // both parts put together, on the dialogue's screen
  await page.setViewportSize({ width: 1500, height: 834 });
  await page.setContent(`<style>*{margin:0}body{background:#2a2038}</style><svg xmlns="http://www.w3.org/2000/svg" width="1500" height="834" viewBox="0 0 1500 834">${Object.values(MOODS).slice(0, 1).map((m) => `<g transform="translate(-40 -22) scale(.86) translate(0 ${HEAD.neck[1] - BODY.neck[1]})">${body()}<g transform="translate(${BODY.neck[0] - HEAD.neck[0]} ${BODY.neck[1] - HEAD.neck[1]})">${head(m)}</g></g>`).join('')}<g transform="translate(1100 0) scale(.62)">${head('grin')}</g><g transform="translate(1100 420) scale(.62)">${head('whoa')}</g></svg>`);
  await page.screenshot({ path: process.argv[2] });
}
await browser.close();
