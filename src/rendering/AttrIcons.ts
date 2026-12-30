import { AT_ABILITIES, type AttrId } from '../config/AtAbilities';

type G = CanvasRenderingContext2D;
/** 11×11 pictures of the attributes: 1 dark · 2 main · 3 bright · 4 core of `AT_ABILITIES[id].colors`. */
const MAPS: Record<AttrId, readonly string[]> = {
  gravity: ['...12221...', '..1.....1..', '.2..434..2.', '.2..434..2.', '2...434...2', '2.3.434.3.2', '2.33444332.', '.2.34443.2.', '.2..343..2.', '..1..3..1..', '...12221...'],
  flame: ['.....2.....', '....22.....', '....232..2.', '..2.2332.2.', '.22.233222.', '.2323443322', '22334443332', '22344444332', '.2344444321', '.123444321.', '...12221...'],
};
export function drawAttrIcon(g: G, id: AttrId, x: number, y: number, k = 1, dim = false): void {
  const c = AT_ABILITIES[id].colors;
  MAPS[id].forEach((r, j) => { for (let i = 0; i < 11; i++) { const v = r[i]; if (v && v !== '.') { g.fillStyle = dim ? '#5a5566' : c[Number(v) - 1]; g.fillRect(Math.round(x + i * k), Math.round(y + j * k), Math.ceil(k), Math.ceil(k)); } } });
}
