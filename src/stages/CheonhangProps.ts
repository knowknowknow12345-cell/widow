import type { Prop } from './StageData';
import type { CheonhangPropKind } from './CheonhangStage';

/**
 * Scenery of STAGE 02 in tiles (x centre, floor row or lower edge), area by area (명세 4–7, 32–37). Pictures
 * only: nothing here collides or hurts. Things that tell of the people who were kept here (blankets, dishes,
 * tallies on the wall) stay things: no sign or paper says it, and none hints at who bought them.
 */
export function cheonhangProps(): Prop[] {
  const T = (t: number): number => Math.round(t * 16);
  const out: Prop[] = [];
  const P = (kind: CheonhangPropKind, x: number, row: number, o: { w?: number; text?: string } = {}): void => { out.push({ kind, x: T(x), y: T(row), ...(o.w === undefined ? {} : { w: T(o.w) }), ...(o.text === undefined ? {} : { text: o.text }) }); };
  const lamps = (row: number, xs: number[], text?: string): void => { for (const x of xs) P('wallLamp', x, row, { text }); };
  const G = 96, D = 82, K = 88;

  // 01 항만 진입로 — the main gate, the guard booth, the road to the warehouses
  P('fence', 7.5, G, { w: 11 });
  P('warnBoard', 11.2, G, { text: '출입|금지' });
  P('gate', 28, G);
  P('booth', 47.5, G); P('barrierArm', 42.6, G);
  P('flag', 53, G - 4); P('flag', 56.5, G - 4);
  P('fence', 66, G, { w: 40 });
  P('lampPost', 63.5, G); P('lampPost', 94.5, G); P('lampPost', 132, G);
  P('warehouse', 104, G);
  P('cctv', 91.5, G - 9.2); P('palletGoods', 109, G);
  P('cableReel', 96.8, G);

  // 02 컨테이너 야적장
  P('floodLight', 140.5, G);
  P('hollow', 189, G, { w: 18, text: 'teal' }); P('hollow', 213, G, { w: 18, text: 'rust' });
  P('blanket', 194.5, G); P('bucket', 182, G); P('shoes', 191.6, G);          // someone was in this one
  P('crateStack', 208.5, G);
  P('ladder', 200.8, G, { w: 30 });
  P('floodLight', 223.8, G);
  P('warnBoard', 229.4, G, { text: '추락|주의' });
  P('crateStack', 243, G); P('arrowSign', 240, G);
  P('cableReel', 271.8, G);

  // 03 화물 하역 시설 — the legs of the gantry stand where no container comes down
  P('palletGoods', 275, G); P('forklift', 281.3, G);
  for (const x of [297, 313, 329]) P('gantry', x, G);
  P('warnBoard', 281, G - 0, { text: '낙하물|주의' });
  P('floodLight', 341.8, D + 14);
  P('bollard', 347.6, D); P('crateStack', 354, D); P('lampPost', 357, D);
  P('gantry', 378, D + 7); P('gantry', 394.5, D + 7);
  P('fence', 404, D, { w: 13 }); P('lampPost', 399.8, D); P('warnBoard', 408.6, D, { text: '폐쇄|구역' });

  // 04 폐쇄된 하역 통로
  P('shutterFrame', 412, D - 8);
  lamps(68, [418]); P('crateStack', 416.6, D);
  P('redLamp', 423.4, 86.5); P('cable', 447.6, 66, { w: 3 }); P('ladder', 447.7, 80, { w: 0.1 });
  lamps(63, [449, 463]); P('warnBoard', 460.6, 80, { text: '고압|주의' }); P('palletGoods', 452, 80);
  P('gauge', 480.5, 66.4); P('pipeRun', 471.5, 68, { w: 38 }); P('redLamp', 483, 60); P('hook', 477.5, 45, { w: 12 });
  P('forklift', 473.6, 68, { text: 'flip' });
  P('lampPost', 492.6, 37); P('bollard', 496.6, 37); P('bollard', 517.4, 37);

  // 05 대형 크레인 구역
  P('warnBoard', 531, 37, { text: '크레인|작업 중' });
  P('redLamp', 562.4, 40); P('floodLight', 563.6, 40); P('redLamp', 535.5, 41.8);
  P('chLogo', 596.6, 30, { w: 5 }); P('floodLight', 594.8, 40); P('arrowSign', 599.4, 40);
  P('cableReel', 657.6, 40); P('floodLight', 672.4, 40);
  P('redLamp', 675.5, 45); P('redLamp', 699.8, 57); P('redLamp', 675, 69);
  P('cable', 705.6, 82, { w: 3 }); P('steam', 706.2, 82);
  P('palletGoods', 730, 70); P('redLamp', 738.6, 58);
  P('floodLight', 749, 64); P('hook', 757.6, 58, { w: 9 }); P('redLamp', 763.4, 68);
  P('gantry', 797.6, 77); P('floodLight', 803, 44); P('warnBoard', 806.4, 44, { text: '낙하물|주의' });
  P('arrowSign', 831, 44); P('cableReel', 854.6, 44); P('redLamp', 853.2, 41);
  P('crateStack', 894.6, 44); P('floodLight', 904.6, 44);
  P('cableReel', 961, 44); P('floodLight', 965.4, 44); P('forklift', 983.4, 44); P('warnBoard', 974.8, 44, { text: '낙하물|주의' });
  P('chLogo', 1000.6, 32, { w: 5 }); P('ladder', 1002.8, 44, { w: 8 });
  P('ladder', 1006, 98, { w: 54 }); P('crateStack', 1008.6, 98); P('floodLight', 1023, 98); P('steam', 1016, 98);

  // 06 침수된 항만 시설 — once a warehouse on the quay, now under the sea up to its windows
  lamps(85, [1034, 1052, 1070], 'cool'); P('buoyRing', 1036.4, 94); P('warnBoard', 1028.6, 98, { text: '침수|위험' });
  P('drip', 1046, 86, { w: 16 }); P('drip', 1063, 86, { w: 16 });
  for (const x of [1041, 1044.4, 1070, 1073]) P('seaweed', x, 124);
  P('hollow', 1059, 124, { w: 18, text: 'teal' }); P('blanket', 1057, 124); P('bucket', 1061, 124);
  lamps(93, [1088, 1106], 'warm'); P('gauge', 1093, 97); P('drip', 1112.6, 85, { w: 17 });
  lamps(114, [1079, 1094], 'cool'); P('portWindow', 1086, 118.4);
  P('wreck', 1113, 138); for (const x of [1100, 1103, 1123.6, 1127]) P('seaweed', x, 138);
  P('pipeRun', 1128, 126, { w: 22 }); P('redLamp', 1128.4, 126.6);
  P('scrawl', 1073.4, 132.6, { text: '3' });
  lamps(113, [1207, 1215], 'warm'); P('buoyRing', 1212.6, 118.6); P('stairsProp', 1218.6, 140); P('seaweed', 1204, 140); P('seaweed', 1211.6, 140);
  P('redLamp', 1231, 132); P('seaweed', 1244.8, 136); P('seaweed', 1256, 136); P('gauge', 1241, 131);
  lamps(97, [1249, 1255], 'cool'); P('portWindow', 1252, 114);
  lamps(86, [1270, 1286], 'cool'); P('gauge', 1289.4, 96); P('ladder', 1266, 124, { w: 26 }); P('chLogo', 1279, 97, { w: 6, text: '#24505a' });
  P('steam', 1296, 124); P('drip', 1283, 85, { w: 17 });
  lamps(114, [1306, 1317], 'warm'); P('gauge', 1310.4, 120.5); P('drip', 1303.4, 113, { w: 11 });
  P('ladder', 1321, 124, { w: 28 });

  // 07 화물선 갑판
  P('bollard', 1324, G); P('bollard', 1330.6, G); P('lampPost', 1332.4, G); P('buoyRing', 1328, 93.2);
  P('railing', 1363, K, { w: 18 }); P('shipCrane', 1364.6, K); P('derrick', 1352, K, { w: 24 }); P('flag', 1356.8, K);
  P('railing', 1455, K, { w: 18 }); P('shipVent', 1449, K); P('floodLight', 1459.4, K); P('bollard', 1478, K);
  P('railing', 1381, K - 8, { w: 12 }); P('hook', 1448, K - 20, { w: 26 });
  P('stairsProp', 1471, K); P('railing', 1475, K, { w: 10 });

  // 08 화물선 내부 — hold, engine room, flooded bilge
  P('crateStack', 1481.6, 102); P('ladder', 1486, 102, { w: 14 }); P('hatchFrame', 1431, 102); P('palletGoods', 1467, 102); P('crateStack', 1452.6, 102);
  P('crateStack', 1420, 102); P('palletGoods', 1399.6, 102); P('gauge', 1378, 99.5); P('cable', 1373.4, 102, { w: 8 });
  P('redLamp', 1428, 97); P('redLamp', 1366, 106);
  P('ladder', 1357, 124, { w: 32 }); P('boiler', 1378, 124); P('steam', 1379.4, 115); P('gauge', 1371, 120); P('steam', 1403.6, 124); P('pipeRun', 1418.4, 124, { w: 22 });
  P('boiler', 1424, 113); P('fan', 1402.6, 114); P('redLamp', 1424.8, 110); P('redLamp', 1451.6, 111);
  P('gauge', 1456.6, 110.5); P('cable', 1464.5, 125, { w: 12 }); P('ladder', 1464.4, 138, { w: 25 }); P('drip', 1465, 114, { w: 11 });
  P('hatchFrame', 1477, 113); P('buoyRing', 1473.6, 111);
  P('redLamp', 1431.4, 131.5); P('gauge', 1435.4, 135); P('pipeRun', 1460, 138, { w: 25 }); P('seaweed', 1450, 138);

  // 09 비밀 수용 시설 — empty, but not for long
  lamps(108.5, [1490, 1513, 1537, 1558], 'cool');
  // inside the cells (their middles are at 8n + 4)
  P('scrawl', 1492, 124, { w: 1, text: '0' }); P('cot', 1500, 124, { text: 'cell' }); P('scrawl', 1508, 124, { w: 1, text: '1' });
  P('cellOpen', 1516, 124); P('cot', 1524, 124, { text: 'cell' }); P('cellOpen', 1532, 124); P('scrawl', 1548, 124, { w: 1, text: '2' }); P('cot', 1540, 124, { text: 'cell' });
  P('blanket', 1508.6, 124, { text: 'cell' }); P('bucket', 1493.4, 124, { text: 'cell' }); P('bucket', 1549.6, 124, { text: 'cell' });
  // left in the corridor
  P('dishes', 1505.4, 124); P('shoes', 1497.6, 124); P('blanket', 1519.6, 124); P('bucket', 1512, 124); P('drip', 1507.4, 109, { w: 15 });
  P('manifest', 1524, 119.4); P('cargoPc', 1536, 124); P('stoppedLog', 1536, 116);
  P('dishes', 1552.4, 124); P('drip', 1555.6, 109, { w: 15 }); P('shoes', 1557.4, 124); P('cable', 1562.6, 124, { w: 16 });
  P('redLamp', 1571, 120); P('gauge', 1566, 116); P('cable', 1570.8, 100, { w: 16 });

  // 10 중앙 통제 시설
  P('server', 1575, 100); P('chLogo', 1589, 87.4, { w: 9, text: '#5f9fb4' });
  P('ctrlDesk', 1588.6, 100); P('mapScreen', 1603, 93); P('ctrlDesk', 1603, 100); P('cargoPc', 1613.2, 100);
  P('server', 1618.6, 100); P('server', 1622.2, 100); P('redLamp', 1626.4, 91); P('fan', 1579.6, 88);
  P('server', 1633.4, 100); P('ctrlScreen', 1642, 93); P('ctrlDesk', 1642, 100); P('mapScreen', 1656, 93); P('ctrlDesk', 1656, 100); P('server', 1666, 100); P('server', 1669.6, 100); P('chLogo', 1649, 87.4, { w: 6, text: '#5f9fb4' });
  return out;
}
