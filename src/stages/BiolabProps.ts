import type { BiolabPropKind } from './BiolabStage';
import type { Prop } from './StageData';

/**
 * What stands, hangs and grows in STAGE 04 (명세 5, 21-31), in tiles of the map as it is written in BiolabStage (row =
 * the floor something stands on, or the ceiling it hangs from). Pictures only: rendering/biolab/BiolabScenery.
 */
export function biolabProps(): Prop[] {
  const out: Prop[] = [], T = 16;
  const p = (kind: BiolabPropKind, x: number, row: number, text?: string, w?: number): void => { out.push({ kind, x: Math.round(x * T), y: Math.round(row * T), ...(text !== undefined ? { text } : {}), ...(w ? { w: w * T } : {}) }); };
  const lamps = (row: number, len: number, ...xs: number[]): void => xs.forEach((x, i) => p('blLamp', x, row, i % 3 === 2 ? 'bad' : undefined, len));
  const grow = (kind: 'floor' | 'ceil' | 'left' | 'right', ...at: [number, number][]): void => at.forEach(([x, y], i) => p('blFlesh', x, y, kind + (i % (kind === 'left' || kind === 'right' ? 2 : 3))));

  // 01 진입로: a guarded way in, and what is left of the guards' post
  p('blSign', 13, 28.5, '지하 연구동 B4'); lamps(27, 12, 10, 24, 38); p('blAlarm', 33, 30); p('blAlarm', 58, 30); p('blAlarm', 73, 30);
  p('blPipes', 49, 33); p('blFan', 28, 32); p('blGate', 34, 40); p('blBooth', 61, 35.6 + 4.4); p('blBigDoor', 72, 40); p('blBigDoor', 41, 40); p('blPapers', 50, 47); p('blGlass', 62, 40); p('blGlass', 76, 40); p('blPapers', 27, 40);
  p('blSign', 67, 29, '출입 통제'); p('blScanner', 20, 40);
  p('blSign', 100, 54.5, '일반 연구 구역'); lamps(53, 12, 94, 106); p('blAlarm', 90.5, 57); p('blCabinet', 104, 66, '1'); p('blTag', 92, 66); p('blClaw', 108, 62.5);

  // 02 일반 연구 구역: nearly as it was
  lamps(50, 14, 118, 131, 144, 176, 190); p('blDesk', 118, 66, '0'); p('blColumn', 122, 66, '0'); p('blShelf', 134, 66, '0'); p('blShelf', 139.5, 66, '1'); p('blCabinet', 124, 66, '0'); p('blPapers', 130, 66); p('blMonitors', 148, 60); p('blDesk', 150, 66, '1'); p('blColumn', 153, 66, '1');
  p('blGlass', 143, 66); p('blAnalyzer', 162, 60); p('blPapers', 158, 60, '1'); p('blDesk', 173.5, 66, '2'); p('blShelf', 180, 66, '0'); p('blServer', 185, 66); p('blServer', 189, 66); p('blGown', 193, 63, '0'); p('blPapers', 176, 58); p('blDesk', 181.5, 58, '0'); p('blSign', 121, 51.5, '연구원 사무실'); p('blSign', 187, 51.5, '실험체 수용 시설');
  p('blAlarm', 170, 52); p('blClaw', 156.5, 64); p('blGlass', 191, 66);

  // 03 실험체 수용 시설
  p('blSign', 205, 47, '수용 구역 A'); p('blSign', 252, 47, '수용 구역 B'); lamps(45, 16, 212, 240, 262, 290); p('blAlarm', 225, 48); p('blAlarm', 278, 48); p('blCell', 211, 66); p('blBed', 205, 66, '1'); p('blTag', 209, 66); p('blTag', 239, 66); p('blTag', 292, 66); p('blCell', 250, 66); p('blCell', 264, 66);
  p('blTank', 243, 66, '2'); p('blTank', 238, 66, '1'); p('blBed', 256, 66, '2'); p('blIv', 260.5, 66); p('blGown', 246.6, 63, '1'); p('blGown', 268, 63, '2'); p('blPapers', 258, 66); p('blClaw', 215, 62); p('blClaw', 253, 54); p('blBed', 228, 57, '0'); p('blPapers', 280, 57, '1'); p('blBed', 277, 57, '2'); p('blGown', 291.5, 63, '0'); p('blGlass', 243, 66);
  p('blFlesh', 232, 57, 'floor1'); grow('ceil', [221, 45], [273, 45]);

  // 04 인공 AT 이식실
  p('blSign', 307, 45, '인공 AT 이식실'); p('blBed', 306, 66, '0'); p('blIv', 310, 66); p('blPower', 330, 66); p('blImplant', 336, 58 + 8, '0'); p('blPower', 350.5, 66); p('blImplant', 357, 66, '1'); p('blWindow', 357, 52.2); p('blMonitors', 331, 57.8); p('blBed', 347, 66, '1'); p('blIv', 364.5, 66); lamps(42, 18, 305, 331, 350, 366); p('blCabinet', 370, 66, '1'); p('blPapers', 341, 66, '1'); p('blPapers', 362, 66); p('blAlarm', 334, 45); p('blTag', 313, 66);
  grow('ceil', [369, 42]); grow('right', [372, 46]);

  // 05 변이 조직 확산 구역: nothing of the laboratory is left but what sticks out of it
  grow('floor', [378, 66], [386, 66], [394, 66], [404, 66], [410, 66]); grow('ceil', [376, 55], [386, 55], [395, 55], [406, 55]); p('blPod', 388, 66); p('blPod', 403, 66); p('blPod', 405, 66); p('blBed', 384, 66, '2'); p('blTank', 408.5, 66, '3'); p('blAlarm', 378, 57.5);
  grow('left', [412, 27], [412, 38], [412, 57]); grow('right', [424, 46], [424, 56]); p('blVein', 418, 30, undefined, 10); p('blVein', 417, 48, undefined, 9); p('blVein', 419, 62, undefined, 8);
  grow('ceil', [427, 24], [433, 24], [444, 24], [452, 22]); grow('floor', [432, 45], [440, 45], [446, 45], [453, 34], [460, 34]); p('blPod', 436, 45); p('blPod', 438.5, 45); p('blPod', 443, 45); p('blVein', 440, 32, undefined, 16); p('blTank', 451, 30, '3'); p('blGown', 455, 33, '2');

  // 06 생체 배양 시설
  p('blSign', 482, 24, '생체 배양 시설'); [[480, '3'], [507, '1'], [538, '2'], [546, '0'], [554, '3']].forEach(([x, k]) => p('blBigTank', x as number, 58, k as string)); p('blBigTank', 491.5, 50, '1'); p('blBigTank', 499.5, 50, '2'); p('blTank', 522, 44, '1'); p('blTank', 526, 44, '0'); p('blTank', 513, 58, '2'); p('blTank', 516.8, 58, '1');
  grow('ceil', [488, 22], [503, 22], [525, 22], [534, 22], [550, 22]); grow('floor', [484, 58], [503, 58], [541, 58], [553, 58]); p('blPod', 510, 58); p('blPod', 544, 58); p('blPod', 556, 58); p('blPipes', 494, 54); p('blPipes', 525, 50); p('blGlass', 498, 50); p('blGlass', 538, 58); p('blGlass', 513, 58); lamps(22, 18, 496, 512, 543); p('blPapers', 530, 44, '1'); p('blAlarm', 519, 26);

  // 07 신경 반응 실험 구역
  p('blSign', 566, 46.5, '신경 반응 실험 구역'); p('blMonitors', 573.6, 53.6); p('blServer', 579, 58); p('blPower', 588, 58); p('blAnalyzer', 617, 58); p('blAlarm', 607, 47.5); lamps(45, 10, 577, 612); grow('ceil', [570.5, 45], [588, 45]); grow('floor', [596, 58], [608, 58]); p('blClaw', 583, 51); p('blPapers', 581, 58, '1');
  p('blSign', 581, 29, '신경 반응 시험실'); p('blMonitors', 572, 36); p('blServer', 565, 36); lamps(28, 6, 576);
  grow('floor', [587, 36], [593, 36], [604, 36], [614, 36], [626, 36], [633, 36]); grow('ceil', [592, 28], [599, 28], [609, 28], [620, 28], [626, 28]); grow('left', [636, -8], [636, 4]); grow('right', [647, -6], [647, 26]); p('blVein', 641, 20, undefined, 9); p('blVein', 641, 0, undefined, 9); p('blVein', 612, 32, undefined, 12);
  grow('floor', [606, 16], [617, 16], [626, 16], [593, 5], [570, 5]); grow('ceil', [606, -10], [614, -10], [628, -10], [586, -4], [578, -4], [566, -4]); p('blPod', 604, 16); p('blPod', 609, 16); p('blPod', 623, 16); p('blVein', 619, 10, undefined, 20); p('blPower', 565, 5); p('blPod', 579, 5);

  // 08 고위험 격리 시설
  p('blSign', 630, 46, '고위험 격리 시설'); p('blAlarm', 645, 52); p('blAlarm', 664, 52); p('blAlarm', 694, 52); p('blCell', 650, 72); p('blClaw', 655.5, 67); p('blClaw', 662, 66); p('blCell', 666.5, 72); p('blTag', 660, 72); p('blBed', 670.5, 72, '1'); p('blPapers', 653, 72, '1'); p('blGlass', 691, 72); p('blCell', 694, 72); lamps(49, 20, 652, 684); grow('ceil', [660, 49], [678, 49], [704, 49]); grow('floor', [663, 72], [701, 72]); grow('left', [641, 58]);
  p('blSign', 632, 66.5, '고위험 실험체 격리실'); p('blCell', 635, 72); p('blAlarm', 624, 67); p('blGown', 614, 69, '2'); grow('left', [606, 66]);
  p('blCell', 638, 98); p('blCell', 651, 98); p('blCell', 664, 98); p('blAlarm', 640, 85); p('blAlarm', 662, 85); p('blClaw', 645, 93); p('blTag', 656, 98); grow('ceil', [650, 82]); p('blBed', 625, 98, '2'); p('blGown', 629, 95, '0');
  p('blCell', 690, 98); p('blCell', 709, 98); p('blClaw', 700, 92); p('blClaw', 717, 94); p('blAlarm', 706, 83); p('blTank', 698, 98, '2'); grow('ceil', [690, 80], [706, 80], [720, 80]); grow('floor', [696, 98], [716, 98]); p('blGlass', 698, 98);
  grow('right', [734, 84], [734, 112]); grow('left', [726, 101]); p('blPod', 730, 132); grow('floor', [721, 132], [708, 132], [697, 132]); grow('ceil', [704, 116], [723, 116]); p('blPod', 708, 132); p('blCell', 714, 132); p('blAlarm', 720, 119); p('blVein', 708, 121, undefined, 18);
  p('blCell', 650, 132); p('blCell', 663, 132); p('blCell', 676, 132); p('blAlarm', 646, 118); p('blAlarm', 680, 118); p('blClaw', 657, 127); p('blClaw', 670, 126); p('blTag', 660, 132); p('blTag', 673, 132); grow('ceil', [663, 114]); grow('floor', [646, 132], [681, 132]);
  p('blStore', 632, 132, '1'); p('blServer', 636, 132); p('blCabinet', 617, 132, '1'); lamps(124, 7, 627); p('blPapers', 624, 132, '1');

  // 09 AT 에너지 분석실
  p('blSign', 722, 46, 'AT 에너지 분석실'); p('blServer', 721, 72); p('blServer', 724.6, 72); p('blAnalyzer', 744, 72); p('blPower', 733, 64); p('blMonitors', 751, 72); p('blMonitors', 751, 60); p('blPower', 758, 72); p('blStore', 763, 72, '1'); p('blStore', 768.6, 72, '1'); p('blAnalyzer', 772.5, 72); p('blDesk', 747.5, 60, '0'); lamps(44, 18, 720, 748, 764); p('blAlarm', 727, 48); grow('ceil', [733, 44], [752, 44]); grow('floor', [739, 72], [755, 72]); p('blPapers', 731, 64); p('blPapers', 761, 72, '1'); p('blServer', 780.5, 64); p('blAnalyzer', 786, 64); p('blAlarm', 797, 58); lamps(56, 9, 795); p('blCabinet', 799, 72, '0');
  p('blStore', 779, 52, '1'); p('blStore', 784, 52, '0'); p('blStore', 792, 52, '1');
  grow('ceil', [797, 88], [811, 86], [824, 86], [806, 76], [813, 76]); grow('floor', [790, 96], [796, 96], [809, 106], [818, 106], [826, 106], [795, 106], [803, 83], [814, 83], [823, 83]); p('blPod', 813, 106); p('blPod', 822, 106); p('blPod', 791, 106); p('blPod', 810, 83); p('blVein', 818, 92, undefined, 18); p('blVein', 814, 80, undefined, 14); grow('right', [838, 78], [830, 87]);

  // 10 중앙 연구 구역
  p('blSign', 818, 50, '중앙 연구 구역'); lamps(48, 20, 820, 846, 866); p('blAlarm', 830, 51); p('blAlarm', 861, 51); p('blServer', 822, 72); p('blMonitors', 834, 64); p('blMonitors', 857, 64); p('blAnalyzer', 845.5, 72); p('blBigTank', 830, 72, '3'); p('blBigTank', 861, 72, '1'); p('blDesk', 837, 72, '1'); p('blDesk', 867, 72, '2'); p('blCabinet', 875, 72, '1'); p('blPapers', 840, 72, '1'); p('blPapers', 852, 72); p('blGlass', 832, 72); p('blTag', 855, 72); grow('ceil', [826, 48], [841, 48], [862, 48], [874, 48]); grow('floor', [827, 72], [857, 72]); grow('left', [812, 64]); grow('right', [878, 53]);

  // 11 최종 연구실 진입로, and what can be seen of the last room
  p('blSign', 889, 60.3, '최종 연구실'); p('blWindow', 912, 69.6); p('blAlarm', 926, 61.4); p('blAlarm', 894, 62);
  p('blImplant', 942, 72, '1'); p('blBigTank', 952, 72, '1'); p('blPower', 948, 72); p('blImplant', 964, 72, '0'); p('blBigTank', 975, 72, '3'); lamps(49, 20, 938, 956, 972);
  return out;
}
