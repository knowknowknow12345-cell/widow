import { GRENADE_BLAST_FRAMES, type EnemyBlast } from '../combat/CombatSystem';
import type { Projectile } from '../combat/Projectile';
import { GRENADE } from '../enemies/PortAI';

/** Shots of the harbour soldiers (STAGE 02 명세 22–24, 40): bright against the night, the danger area as large as the damage. */
type G = CanvasRenderingContext2D;

/** Filled pixel disc. */
function disc(g: G, x: number, y: number, r: number, c: string): void {
  g.fillStyle = c;
  const cx = Math.round(x), cy = Math.round(y);
  for (let j = -Math.floor(r); j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j)); g.fillRect(cx - w, cy + j, w * 2 + 1, 1); }
}
/** Dashed ring; `turn` moves the dashes along it. */
function ring(g: G, x: number, y: number, r: number, c: string, s: number, turn = 0, gap = 0): void {
  g.fillStyle = c;
  const n = Math.max(20, Math.round((r * Math.PI * 2) / Math.max(2, s)));
  for (let i = 0; i < n; i++) { if (gap && (i + Math.floor(turn)) % gap >= gap / 2) continue; const a = (i / n) * Math.PI * 2; g.fillRect(Math.round(x + Math.cos(a) * r - s / 2), Math.round(y + Math.sin(a) * r - s / 2), s, s); }
}

export function drawPellet(g: G, pr: Projectile): void {
  const l = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / l, uy = pr.vy / l;
  for (let i = 1; i <= 4; i++) { g.fillStyle = i < 3 ? '#ffb95e' : 'rgba(240,120,44,0.55)'; g.fillRect(Math.round(pr.x - ux * i * 3) - 1, Math.round(pr.y - uy * i * 3) - 1, 2, 2); }
  g.fillStyle = '#7a2c12'; g.fillRect(Math.round(pr.x) - 3, Math.round(pr.y) - 3, 6, 6);
  g.fillStyle = '#ffdf9a'; g.fillRect(Math.round(pr.x) - 2, Math.round(pr.y) - 2, 4, 4); g.fillStyle = '#ffffff'; g.fillRect(Math.round(pr.x) - 1, Math.round(pr.y) - 1, 2, 2);
}

/** Where it will come down while it flies, then the blinking area it is about to fill, faster and faster. */
export function drawGrenade(g: G, pr: Projectile, t: number): void {
  const lies = pr.fuse !== undefined, at = lies ? { x: pr.x, y: pr.y } : pr.mark, r = GRENADE.radius;
  if (at) {
    const k = lies ? 1 - pr.fuse! / GRENADE.fuse : 0, on = lies ? Math.floor(Math.pow(k, 1.6) * 12) % 2 === 0 : Math.floor(t * 6) % 2 === 0, y = at.y - 4;
    disc(g, at.x, y, r, lies ? (on ? 'rgba(255,70,50,0.26)' : 'rgba(255,70,50,0.12)') : 'rgba(255,90,60,0.08)');
    ring(g, at.x, y, r, lies ? (on ? '#ffd0a8' : '#ff5a44') : 'rgba(255,110,80,0.8)', 2, t * 14, 10);
    if (lies) ring(g, at.x, y, r * Math.max(0.12, 1 - k), 'rgba(255,190,120,0.75)', 1);
    else { g.fillStyle = '#ff8a5c'; g.fillRect(Math.round(at.x) - 5, Math.round(at.y), 11, 1); g.fillRect(Math.round(at.x), Math.round(at.y) - 5, 1, 6); }
  }
  if (!lies) for (let i = 1; i <= 5; i++) { g.fillStyle = `rgba(255,186,110,${0.55 - i * 0.09})`; g.fillRect(Math.round(pr.x - (pr.vx * i) / 75) - 1, Math.round(pr.y - (pr.vy * i) / 75) - 1, 2, 2); }
  const x = Math.round(pr.x), y = Math.round(pr.y) - (lies ? 3 : 0), blink = lies ? Math.floor(t * 14) % 2 === 0 : Math.floor(t * 8) % 2 === 0;
  g.save();
  g.translate(x, y); if (!lies) g.rotate(Math.round((t * 13) / (Math.PI / 4)) * (Math.PI / 4)); else g.rotate(Math.PI / 2);
  g.fillStyle = '#0b0d12'; g.fillRect(-5, -7, 10, 14); g.fillStyle = '#6d8456'; g.fillRect(-4, -5, 8, 11); g.fillStyle = '#b9d199'; g.fillRect(-4, -5, 2, 11);
  g.fillStyle = '#f2b92c'; g.fillRect(-4, -1, 8, 2); g.fillStyle = '#c3d3dd'; g.fillRect(-2, -7, 4, 2);
  g.restore();
  if (blink) { disc(g, x, y, 7, 'rgba(255,60,44,0.35)'); g.fillStyle = '#ff4a3c'; g.fillRect(x - 2, y - 2, 4, 4); g.fillStyle = '#ffe0d0'; g.fillRect(x - 1, y - 1, 2, 2); }
}

/** Fireball of uneven lobes inside a ring as wide as the damage; then smoke. */
export function drawEnemyBlasts(g: G, list: EnemyBlast[]): void {
  for (const b of list) {
    const f = b.frame, k = f / GRENADE_BLAST_FRAMES, open = 1 - Math.pow(1 - Math.min(1, (f + 2) / 6), 2), R = b.radius * open;
    const fade = Math.max(0, 1 - Math.max(0, f - 5) / (GRENADE_BLAST_FRAMES - 5));
    const ball = (r: number, c: string, turn: number) => {
      disc(g, b.x, b.y, r * 0.62, c);
      for (let i = 0; i < 9; i++) { const a = i * 0.698 + b.id + turn, d = r * (0.52 + ((i * 5) % 4) * 0.06); disc(g, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, r * (0.26 + ((i * 7) % 3) * 0.05), c); }
    };
    g.save();
    if (f >= 4) for (let i = 0; i < 15; i++) { // smoke rises out of it
      const a = i * 2.4 + b.id, d = b.radius * (0.2 + ((i * 7) % 10) / 12) * (0.6 + k * 0.6), r = (6 + ((i * 5) % 6)) * (1 - k * 0.7);
      if (r < 1.5) continue;
      g.globalAlpha = Math.min(0.75, fade);
      disc(g, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d * 0.7 - (k - 0.2) * 34, r, i % 3 ? '#3a404e' : '#6a5852');
    }
    if (f < 10) {
      g.globalAlpha = f < 6 ? 1 : 1 - (f - 5) / 5;
      ball(R * 0.98, '#b8361a', 0); ball(R * (0.8 - f * 0.03), '#ff8a2c', 0.4); ball(R * Math.max(0.12, 0.6 - f * 0.07), f < 3 ? '#ffffff' : '#ffe7a0', 0.9);
    }
    g.globalAlpha = fade;
    ring(g, b.x, b.y, R, f < 5 ? '#fff0c0' : '#ff9a50', 2, 0, f < 5 ? 0 : 8);
    for (let i = 0; i < 10; i++) { const a = i * 0.63 + b.id * 0.7, d = R * (0.9 + ((i * 3) % 4) * 0.12), l = Math.max(0, 9 - f); g.fillStyle = '#ffd890'; for (let j = 0; j < l; j += 2) g.fillRect(Math.round(b.x + Math.cos(a) * (d - j)), Math.round(b.y + Math.sin(a) * (d - j)), 2, 2); }
    g.restore();
  }
}
