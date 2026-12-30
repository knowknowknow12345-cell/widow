import type { FoundryPropKind } from './FoundryStage';
import type { Prop } from './StageData';

/**
 * Scenery of STAGE 03 in tiles (x centre, floor row or lower edge), area by area (명세 7.2, 8). Pictures only:
 * nothing here collides or hurts. What is written on things is the name of the place or a safety notice.
 */
export function foundryProps(): Prop[] {
  const T = (t: number): number => Math.round(t * 16), out: Prop[] = [];
  const P = (kind: FoundryPropKind, x: number, row: number, text?: string, w?: number): void => { out.push({ kind, x: T(x), y: T(row), ...(w === undefined ? {} : { w: T(w) }), ...(text === undefined ? {} : { text }) }); };
  const many = (kind: FoundryPropKind, row: number, xs: number[], text?: string): void => { for (const x of xs) P(kind, x, row, text); };
  const G = 60, U = 44;

  // 01 폐기물 야적장 — the fence and the gate, mountains of scrap, dead machines, boxes, the crane over it all
  P('fsFence', 14, G, undefined, 22); P('fsGate', 31, G, '폐기물 야적장'); P('fsFence', 70, G, undefined, 0.01);
  P('fsSign', 22, G, '출입 금지|관계자 외'); many('fsLamp', G, [27, 66, 90, 155, 194]);
  P('fsHeap', 48, 57, 'A'); P('fsHeap', 60, G, 'B'); P('fsHeap', 35, G, 'C'); P('fsHeap', 110, G, 'A'); P('fsHeap', 100, 55, 'B');
  P('fsWreck', 56.6, G, 'A'); P('fsWreck', 65, G, 'B'); P('fsWreck', 45, 54, 'C'); P('fsAtJunk', 61, G, 'A');
  P('fsBox', 9, G, '288,2,1'); P('fsBox', 90, G, '256,1,0');
  P('fsWreck', 74.5, 72, 'B'); P('fsAtJunk', 81, 72, 'B'); P('fsSteam', 72, 72);
  P('fsCrane', 84.2, G); P('fsWreck', 104, 50, 'A'); P('fsAtJunk', 99, 50, 'B'); P('fsHeap', 88, G, 'D');
  P('fsWreck', 115, G, 'Big'); P('fsWreck', 122, 52, 'C'); P('fsAtJunk', 130, 52, 'A'); P('fsWreck', 146, 44, 'B'); P('fsHeap', 139, 44, 'D');
  P('fsWreck', 164, 28, 'A'); P('fsWarn', 175, 27.6); P('fsWreck', 182, 44, 'C'); P('fsHeap', 192, G, 'B'); P('fsWreck', 196.5, G, 'A'); P('fsSign', 189.6, G, '분류 구역|진입 통제');
  P('fsHeap', 155, G, 'B');

  // 02 폐기물 분류 구역 — belts one behind the other, sorting machines, arms, cogs
  many('fsBeltBg', 49, [222], '1'); out[out.length - 1].w = T(30); P('fsBeltBg', 262, 50.4, '-1', 30); P('fsBeltBg', 352, 49, '1', 40);
  P('fsSorter', 226, G); P('fsSorter', 250.5, G); P('fsArm', 214, G); P('fsArm', 266.6, G, 'left'); P('fsGear', 205, 47); P('fsGear', 208.2, 49.4, 'small');
  many('fsWarn', 43, [204, 248, 303, 344, 377]); P('fsWreck', 241, G, 'C'); P('fsAtJunk', 254, 53, 'A'); P('fsSorter', 283, G); P('fsShredder', 296, G);
  P('fsArm', 290, 51); P('fsHeap', 316, 55, 'D'); P('fsHeap', 328, 50, 'C'); P('fsWreck', 324, 50, 'A'); P('fsWreck', 312.6, 72, 'C'); P('fsAtJunk', 302.6, 72, 'B'); P('fsHeap', 318, 72, 'D');
  P('fsSorter', 345.4, G); P('fsArm', 333, G); P('fsArm', 369.5, G, 'left'); P('fsGear', 361, 45.4); P('fsGear', 364.4, 47.2, 'small'); P('fsWreck', 357, 53, 'B'); P('fsVent', 374, 50);  P('fsExit', 376.4, G);
  many('fsSparks', 41, [230, 306, 366]); P('fsStairs', 336, G, 'left');

  // 03 압축 및 분쇄 시설 — presses behind the presses, shredders, the pit
  P('fsPressBg', 392, G); P('fsPressBg', 428.5, G); P('fsPressBg', 442.6, G); P('fsShredder', 435, G); P('fsWarn', 396, 47); P('fsWarn', 407.2, 47); P('fsWarn', 416.2, 47); P('fsWarn', 425.4, 47); P('fsHeap', 390, G, 'D'); P('fsAtJunk', 429, G, 'A');
  P('fsPressBg', 456, U); P('fsWarn', 460, 29); P('fsWarn', 484, 29); P('fsShredder', 492, U); P('fsPressBg', 501.6, U); P('fsPipes', 488, 34); P('fsSteam', 486, U); P('fsHeap', 508.6, U, 'D'); P('fsWarn', 509, 28.4); P('fsWarn', 524.8, 30);
  // the shut maintenance room over it: a dead machine, rollers of a belt, scrap, a toolbox, the drive that was taken apart
  P('fsWreck', 489.6, 30, 'C'); P('fsRoller', 490.4, 23.2, undefined, 4); P('fsHeap', 499, 30, 'D'); P('fsToolbox', 498.6, 30); P('fsBooster', 501.6, 30); P('fsDimLamp', 494.6, 22);
  P('fsGear', 470, 36); P('fsGear', 473.4, 38.2, 'small'); P('fsBeltBg', 472, 47, '-1', 19);

  // 04 폐기물 처리 구역 (중간보스) — the way in; along the line only lamps, belts and presses behind the grilles
  P('fsVent', 536, 38); P('fsSign', 545, U, '폐기물 처리|접근 금지'); P('fsWarn', 541, 33);
  for (let x = 566; x < 1770; x += 48) P('fsWarn', x, 28.6);
  for (let x = 590; x < 1760; x += 96) P('fsBeltBg', x, 36.4, '-1', 24);
  for (let x = 638; x < 1740; x += 192) P('fsShredder', x, 38);
  P('fsExit', 1782, U, '비상구'); P('fsPipes', 1793, 40); P('fsWarn', 1781, 33);

  // 05 용광로 및 제련 시설 — furnaces, pours into the channels, ladles on their rails
  P('fsFurnace', 1820.5, U); P('fsFurnace', 1863, U); P('fsFurnace', 1906.5, U); P('fsPour', 1804, 48, undefined, 22); P('fsPour', 1833.6, 48, undefined, 24); P('fsPour', 1874, 48, undefined, 22); P('fsPour', 1889, 48, undefined, 24);
  P('fsLadle', 1832, 25, undefined, 26); P('fsLadle', 1905, 26, undefined, 24); P('fsPour', 1927.4, 58, undefined, 30); P('fsPour', 1945.4, 58, undefined, 32);
  many('fsSteam', U, [1815, 1858, 1868.6, 1897]); P('fsWreck', 1903, U, 'C'); P('fsAtJunk', 1908.6, 66, 'A'); P('fsWarn', 1826, 40); P('fsWarn', 1869, 40); P('fsSteam', 1905, 66);

  // 06 AT 병기 재조립 구역 — vessels, the line of unfinished machines, arms, the assembly device
  P('fsFurnace', 1954, 30); many('fsVessel', 30, [1968, 1979.5, 1987.6]); P('fsAssembler', 1994, 30); P('fsAssembler', 2025, 30); P('fsHanging', 2010, 23.6, undefined, 34); P('fsArm', 2002.4, 30, 'torch'); P('fsArm', 2012, 30, 'left'); P('fsArm', 2017.6, 30, 'torch'); P('fsBeltBg', 2010, 26.4, '1', 14);
  many('fsConduit', 30, [1974.8, 1998.4, 2031.6]); for (const p of out) if (p.kind === 'fsConduit') p.w = T(16);
  P('fsConduit', 2039, 62, undefined, 46); P('fsConduit', 2048.6, 62, undefined, 46); P('fsVessel', 2043.6, 62); P('fsWarn', 2044, 32);
  P('fsVessel', 2058.4, 62); P('fsAssembler', 2067.4, 62); P('fsArm', 2061.4, 62, 'torch'); P('fsArm', 2074.4, 62, 'left'); P('fsHanging', 2086, 54, undefined, 22); P('fsVessel', 2087.4, 62); P('fsArm', 2079.6, 62, 'torch'); P('fsAtJunk', 2091, 62, 'B'); P('fsVessel', 2096.4, 62);
  P('fsConduit', 2112.4, 62, undefined, 42); P('fsWarn', 2107, 24); P('fsAtJunk', 2077, 20, 'A');
  P('fsHanging', 2127, 30.4, undefined, 24); P('fsVessel', 2117.6, 36); P('fsAssembler', 2129.4, 36); P('fsArm', 2122.4, 36, 'torch'); P('fsVessel', 2139, 36);

  // 07 최종보스 전실 — nothing but the gate
  P('fsWarn', 2148, 22); P('fsWarn', 2172, 22); P('fsVessel', 2160, 36); P('fsVessel', 2166, 36); P('fsConduit', 2176, 36, undefined, 18); P('fsVent', 2155, 26); P('fsAtJunk', 2170, 36, 'A');
  return out.filter((p) => (p.w ?? 99) > 1);
}
