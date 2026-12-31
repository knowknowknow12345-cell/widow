import { AT_ABILITIES } from '../config/AtAbilities';
import { GAUGE_LIT, type SpecialAt } from '../combat/SpecialAt';
import { drawAttrIcon } from './AttrIcons';

type G = CanvasRenderingContext2D;
/**
 * Special AT under HP and AT: one row for each ability she owns, nothing while she owns none.
 * `slim`: in a boss room that fills the screen (one line, side by side).
 */
export function drawSpecialGauges(g: G, s: SpecialAt, x: number, y: number, slim = false): void {
  s.owned.forEach((id, i) => {
    const a = AT_ABILITIES[id], n = s.amount(id), l = s.lit[id], lit = l ? l.t / GAUGE_LIT : 0, cost = s.cost(id), W = slim ? 84 : 112, H = slim ? 11 : 17;
    const px = slim ? x + i * (W + 3) : x, py = slim ? y : y + i * (H + 2), low = !s.can(id);
    g.fillStyle = 'rgba(10,6,18,0.76)'; g.fillRect(px, py, W, H);
    if (lit) { g.globalAlpha = lit * (l!.gain ? 0.55 : 0.4); g.fillStyle = l!.gain ? '#6fa8ff' : a.colors[1]; g.fillRect(px, py, W, H); g.globalAlpha = 1; }
    drawAttrIcon(g, id, px + 2, slim ? py : py + 3, 1, low);
    g.font = '8px monospace'; g.textBaseline = 'alphabetic';
    const bx = px + 16, by = slim ? py + 7 : py + 11, bw = W - 20, one = bw / (a.max / cost);
    g.textAlign = 'left'; g.fillStyle = low ? '#8a8496' : a.colors[2];
    if (!slim) g.fillText(a.name, bx, py + 8);
    g.textAlign = 'right'; g.fillStyle = low ? '#8a8496' : '#f3eefc';
    if (!slim) g.fillText(`${Math.round(n)}/${a.max}`, px + W - 4, py + 8);
    else { g.font = '7px monospace'; g.fillText(`${Math.round(n)}/${a.max}`, px + W - 4, py + 6); g.textAlign = 'left'; g.fillStyle = a.colors[2]; g.fillText(a.name.slice(0, 7), bx, py + 6); }
    g.fillStyle = a.colors[0]; g.fillRect(bx, by, bw, 3);
    g.fillStyle = low ? '#6d6478' : a.colors[1]; g.fillRect(bx, by, Math.round((bw * n) / a.max), 3);
    g.fillStyle = low ? '#8a8496' : a.colors[2]; g.fillRect(bx, by, Math.round((bw * n) / a.max), 1);
    g.fillStyle = '#0a0612'; for (let k = 1; k * cost < a.max; k++) g.fillRect(Math.round(bx + one * k), by, 1, 3); // one use each
    if (lit) { g.globalAlpha = lit; g.strokeStyle = l!.gain ? '#c8dcff' : a.colors[3]; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, W - 1, H - 1); g.globalAlpha = 1; }
  });
}
