import type { InterludeActor, InterludePose } from '../../story/Interlude01Director';

/**
 * TEMPORARY characters of INTERLUDE 01 (막간 명세: 임시 그래픽, 쉽게 교체 가능): 한소율, 상관, 정보상.
 * Drawn in code with crisp 1 px rectangles at the game's 4-head scale (Widow is 96 px). Everything a
 * replacement needs is in `LOOKS` (colours, height) and `handTargets` (pose → hand positions); a real
 * sprite sheet can take over `paintActor` without touching the director.
 */

export interface ActorLook {
  height: number;
  skin: string; skinShade: string;
  hair: string; hairDark: string;
  coat: string; coatDark: string;
  shirt: string;
  pants: string;
  shoes: string;
  tie: string | null;
  eye: string;
  style: 'soyul' | 'chief' | 'informant';
}

export const LOOKS: Record<'soyul' | 'chief' | 'informant', ActorLook> = {
  // 21, brown hair, neat detective suit (navy blazer, white blouse, slacks, ID card)
  soyul: { height: 90, skin: '#f3d2bd', skinShade: '#d9ac94', hair: '#8a5634', hairDark: '#5f3820', coat: '#2f3a5c', coatDark: '#222a45', shirt: '#eef0f4', pants: '#2a3048', shoes: '#1d1d24', tie: null, eye: '#3b2418', style: 'soyul' },
  // the superior: grey hair, dark suit, tie
  chief: { height: 96, skin: '#e2bda2', skinShade: '#c39a80', hair: '#8f9097', hairDark: '#6b6c73', coat: '#30333b', coatDark: '#24262d', shirt: '#dfe3ea', pants: '#2a2c33', shoes: '#151519', tie: '#6b2a30', eye: '#1e1a18', style: 'chief' },
  // the informant: slicked-back dark hair, stubble, charcoal jacket over an open-collar shirt
  informant: { height: 98, skin: '#e6c0a4', skinShade: '#c79c82', hair: '#26221f', hairDark: '#171412', coat: '#3a3532', coatDark: '#2a2624', shirt: '#7d6a58', pants: '#25232a', shoes: '#141214', tie: null, eye: '#1c1714', style: 'informant' },
};

/** Arm lengths (upper, fore) in px. */
const UPPER = 13, FORE = 12;
/** Seat height above the floor (bar booth). */
export const SEAT_H = 20;

type Pt = { x: number; y: number };

/**
 * Hand targets relative to the shoulder (+x = facing direction, +y = down) for [near, far] hands.
 * `wave` is a 0..1 oscillator for walk / gestures.
 */
export function handTargets(id: 'soyul' | 'chief' | 'informant', pose: InterludePose, wave: number, talking: boolean): [Pt, Pt] {
  const sw = Math.sin(wave * Math.PI * 2);
  if (id === 'soyul') {
    switch (pose) {
      case 'walk': return [{ x: sw * 9, y: 23 }, { x: -sw * 9, y: 23 }];
      case 'receive': return [{ x: 20, y: 10 }, { x: 17, y: 12 }];
      case 'read': return [{ x: 13, y: 9 }, { x: 10, y: 10 }];
      case 'flustered': return [{ x: 9, y: 5 }, { x: 6, y: 7 }];
      case 'displeased': return [{ x: 3, y: 23 }, { x: -1, y: 24 }];
      case 'sigh': return [{ x: 2, y: 25 }, { x: -1, y: 25 }];
      default: return [{ x: 3, y: 23 }, { x: -1, y: 24 }];
    }
  }
  if (id === 'chief') {
    if (pose === 'handFile') return [{ x: 23, y: 9 }, { x: -5, y: 21 }];
    if (talking) return [{ x: 11 + sw * 2, y: 13 - Math.abs(sw) * 2 }, { x: -5, y: 21 }];
    return [{ x: -3, y: 22 }, { x: -5, y: 21 }];
  }
  // informant (seated, the table top is ~17 px under the shoulder)
  switch (pose) {
    case 'laugh': return [{ x: 14, y: 13 }, { x: 9, y: 16 }];
    case 'setGlass': return [{ x: 20, y: 16 }, { x: 11, y: 16 }];
    case 'drink': return [{ x: 8, y: -5 }, { x: 11, y: 16 }];
    case 'handEnvelope': return [{ x: 25, y: 16 }, { x: 11, y: 16 }];
    case 'fingerPrice': return [{ x: 13, y: -1 }, { x: 11, y: 16 }];
    case 'leaf': return [{ x: 16 + sw * 3, y: 11 - Math.max(0, sw) * 5 }, { x: 20, y: 14 }];
    case 'gaze': return [{ x: 13 + (talking ? sw * 1.5 : 0), y: 16 }, { x: 18, y: 15 }];
    case 'startle': return [{ x: 23, y: 8 }, { x: 19, y: 3 }];
    case 'walk': return [{ x: sw * 8, y: 23 }, { x: -sw * 8, y: 23 }];
    case 'idle': case 'stand': return [{ x: talking ? 9 + sw * 2 : -2, y: talking ? 14 : 24 }, { x: -4, y: 24 }];
    default: return [{ x: 15 + (talking ? sw * 1.5 : 0), y: 16 }, { x: 11, y: 16 }];
  }
}

/** Two-bone IK in local space: the elbow drops (the lower of the two solutions). */
function solveArm(s: Pt, t: Pt): { e: Pt; h: Pt } {
  const dx = t.x - s.x, dy = t.y - s.y;
  const d = Math.max(1, Math.min(UPPER + FORE - 0.01, Math.hypot(dx, dy)));
  const th = Math.atan2(dy, dx);
  const a = Math.acos(Math.max(-1, Math.min(1, (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d))));
  const e1 = { x: s.x + Math.cos(th + a) * UPPER, y: s.y + Math.sin(th + a) * UPPER };
  const e2 = { x: s.x + Math.cos(th - a) * UPPER, y: s.y + Math.sin(th - a) * UPPER };
  const e = e1.y >= e2.y ? e1 : e2;
  const h = { x: s.x + Math.cos(th) * d, y: s.y + Math.sin(th) * d };
  return { e, h };
}

/** World positions the scene needs (props in hands). */
export interface ActorFrame { nearHand: Pt; farHand: Pt; mouth: Pt; headTop: Pt }

/**
 * Paints one temporary character with its feet at (feetX, floorY). `talking`: the mouth moves.
 * Returns hand / mouth positions so props (file, glass, envelope) can be drawn in the hands.
 */
export function paintActor(g: CanvasRenderingContext2D, a: InterludeActor, floorY: number, time: number, talking: boolean): ActorFrame {
  const id = a.id as 'soyul' | 'chief' | 'informant';
  const L = LOOKS[id];
  const f = a.facing;
  const ox = Math.round(a.x);
  const H = L.height;
  const headH = 22, headW = 20;
  const torso = Math.round(H * 0.27);
  const legs = H - headH - 2 - torso;
  const seated = a.pose === 'sit' || a.pose === 'laugh' || a.pose === 'drink' || a.pose === 'setGlass' || a.pose === 'handEnvelope' || a.pose === 'fingerPrice' || a.pose === 'leaf' || a.pose === 'gaze';
  // body origin: hip height above the floor
  const hipY = floorY - (seated ? a.seatH ?? SEAT_H : legs);
  const walking = a.pose === 'walk';
  const phase = walking ? (a.walkT * 1.9) % 1 : 0;
  const bob = walking ? Math.round(Math.abs(Math.sin(phase * Math.PI * 2)) * 1) : 0;
  const breathe = Math.round(Math.sin(time * 2.1 + ox) * 0.6 + 0.4);
  const slump = a.pose === 'sigh' ? 2 : a.pose === 'displeased' ? 1 : 0;
  const shoulderY = hipY - torso - bob + slump;
  const headLower = (a.pose === 'read' || a.pose === 'leaf' ? 2 : 0) + (a.pose === 'sigh' ? 2 : 0);
  const headLean = a.pose === 'read' || a.pose === 'leaf' ? 1 : a.pose === 'startle' || a.pose === 'gaze' ? 2 : a.pose === 'laugh' ? -1 : 0;
  const headTopY = shoulderY - 2 - headH + headLower - breathe * 0;
  const headX = headLean;

  // local → world
  const X = (lx: number) => ox + f * lx;
  const rect = (lx: number, ly: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    const x = f > 0 ? ox + lx : ox - lx - w;
    g.fillRect(Math.round(x), Math.round(ly), Math.round(w), Math.round(h));
  };
  const seg = (p: Pt, q: Pt, w: number, c: string) => {
    g.fillStyle = c;
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y)));
    for (let i = 0; i <= n; i++) {
      const lx = p.x + (q.x - p.x) * (i / n), ly = p.y + (q.y - p.y) * (i / n);
      const x = f > 0 ? ox + lx - w / 2 : ox - lx - w / 2;
      g.fillRect(Math.round(x), Math.round(ly - w / 2), w, w);
    }
  };

  // ---- legs
  if (!seated) {
    const hip = (side: number): Pt => ({ x: side * 3, y: hipY });
    const swing = walking ? Math.sin(phase * Math.PI * 2) * 0.42 : 0;
    const leg = (side: number, ang: number, c: string) => {
      const h = hip(side);
      const knee = { x: h.x + Math.sin(ang) * legs * 0.5, y: h.y + Math.cos(ang) * legs * 0.5 };
      const bend = walking ? Math.max(0, -ang) * 0.6 : 0;
      const foot = { x: knee.x + Math.sin(ang - bend) * legs * 0.5, y: Math.min(floorY - 2, knee.y + Math.cos(ang - bend) * legs * 0.5) };
      seg(h, knee, 6, c);
      seg(knee, foot, 5, c);
      rect(foot.x - 2, floorY - 3, 7, 3, L.shoes);
    };
    leg(-1, -swing, L.coatDark === L.pants ? L.pants : shade(L.pants));
    leg(1, swing, L.pants);
  } else {
    // seated: thighs forward on the bench (mostly under the table)
    seg({ x: 0, y: hipY }, { x: 16, y: hipY }, 7, L.pants);
    seg({ x: 16, y: hipY }, { x: 17, y: floorY - 3 }, 6, L.pants);
    rect(15, floorY - 3, 8, 3, L.shoes);
  }

  const sh = { near: { x: 4, y: shoulderY + 3 }, far: { x: -4, y: shoulderY + 3 } };
  const [tn, tf] = handTargets(id, a.pose, walking ? phase : (time * 0.9) % 1, talking);
  const farArm = solveArm(sh.far, { x: sh.far.x + tf.x, y: sh.far.y + tf.y });
  const nearArm = solveArm(sh.near, { x: sh.near.x + tn.x, y: sh.near.y + tn.y });

  // ---- far arm (behind the body)
  seg(sh.far, farArm.e, 5, L.coatDark);
  seg(farArm.e, farArm.h, 4, L.coatDark);
  rect(farArm.h.x - 1.5, farArm.h.y - 1, 4, 4, L.skinShade);

  // ---- torso
  const tw = id === 'soyul' ? 15 : 18;
  rect(-tw / 2, shoulderY, tw, torso + 2, L.coat);
  rect(-tw / 2, shoulderY, 2, torso + 2, L.coatDark); // back edge
  // shirt / collar opening at the front
  rect(1, shoulderY, 4, id === 'informant' ? 8 : 10, L.shirt);
  if (L.tie) { rect(2, shoulderY + 1, 2, 9, L.tie); }
  if (id === 'informant') rect(2, shoulderY, 2, 2, L.skin); // open collar
  // jacket front edge + hem
  rect(5, shoulderY + 2, 1, torso, L.coatDark);
  rect(-tw / 2, hipY - 1, tw, 3, L.coatDark);
  if (id === 'soyul') {
    // detective ID card on a lanyard
    rect(0, shoulderY + 1, 1, 9, '#c9a646');
    rect(-1, shoulderY + 10, 4, 5, '#e8e2cc');
    rect(0, shoulderY + 11, 2, 2, '#4d6ea8');
  }

  // ---- head
  const hx = headX, hy = headTopY;
  rect(hx - 1, hy + headH - 1, 5, 4, L.skinShade); // neck
  // hair behind the head (soyul: shoulder-length; others short)
  if (id === 'soyul') rect(hx - headW / 2 - 1, hy + 2, 12, headH + 4, L.hairDark);
  rect(hx - headW / 2, hy + 1, headW, headH - 2, L.skin);
  rect(hx - headW / 2 + 1, hy, headW - 2, 1, L.skin);
  rect(hx - headW / 2 + 1, hy + headH - 1, headW - 3, 1, L.skin);
  // ear (back side)
  rect(hx - 3, hy + 10, 3, 4, L.skinShade);
  // hair
  if (id === 'soyul') {
    rect(hx - headW / 2 - 1, hy - 2, headW + 2, 7, L.hair);
    rect(hx - headW / 2 - 1, hy + 2, 7, 14, L.hair); // back of the head
    rect(hx + 1, hy + 4, 8, 3, L.hair); // side-swept bangs
    rect(hx + 6, hy + 5, 4, 3, L.hair);
    rect(hx - headW / 2 - 1, hy + 16, 6, 9, L.hair); // shoulder length
    rect(hx - 1, hy + 2, 3, 2, '#e9c86a'); // hairpin
    rect(hx - headW / 2, hy - 2, headW, 1, L.hairDark);
  } else if (id === 'chief') {
    rect(hx - headW / 2, hy - 1, headW - 2, 5, L.hair);
    rect(hx - headW / 2, hy + 2, 6, 9, L.hair);
    rect(hx - headW / 2, hy - 1, headW - 2, 1, L.hairDark);
  } else {
    rect(hx - headW / 2 - 1, hy - 2, headW, 6, L.hair); // slicked back
    rect(hx - headW / 2 - 1, hy + 2, 7, 9, L.hair);
    rect(hx - headW / 2 + 2, hy - 2, headW - 6, 1, '#4a4440'); // shine
  }

  // ---- face (toward the facing side)
  const eyeY = hy + 11;
  const closed = a.pose === 'sigh' || a.pose === 'laugh';
  const look = a.pose === 'read' || a.pose === 'leaf' ? 1 : 0; // eyes down at the file
  const eye = (lx: number) => {
    if (closed) {
      if (a.pose === 'laugh') { rect(lx, eyeY, 1, 1, L.eye); rect(lx + 1, eyeY - 1, 1, 1, L.eye); rect(lx + 2, eyeY, 1, 1, L.eye); }
      else rect(lx, eyeY + 1, 3, 1, L.eye);
      return;
    }
    const big = id === 'soyul';
    const blink = Math.sin(time * 1.3 + ox * 0.1) > 0.985;
    if (blink) { rect(lx, eyeY + 1, big ? 3 : 2, 1, L.eye); return; }
    rect(lx, eyeY + look, big ? 3 : 2, big ? 4 : 2, L.eye);
    if (big) rect(lx + 1, eyeY + look, 1, 1, '#ffffff');
    if (a.pose === 'flustered' || a.pose === 'startle') rect(lx, eyeY - 1, big ? 3 : 2, 1, '#ffffff'); // wide eyes
  };
  eye(hx + 2);
  eye(hx + 7);
  // brows
  const browY = eyeY - 3 + (a.pose === 'flustered' || a.pose === 'startle' ? -2 : 0);
  const browC = id === 'chief' ? L.hairDark : L.hairDark;
  if (a.pose === 'displeased') { rect(hx + 2, browY + 1, 2, 1, browC); rect(hx + 4, browY + 2, 1, 1, browC); rect(hx + 7, browY + 2, 1, 1, browC); rect(hx + 8, browY + 1, 2, 1, browC); }
  else if (id !== 'soyul' || a.pose === 'flustered') { rect(hx + 2, browY, 3, 1, browC); rect(hx + 7, browY, 3, 1, browC); }
  // nose
  rect(hx + 9, hy + 14, 1, 2, L.skinShade);
  // mouth
  const mx = hx + 5, my = hy + 17;
  const open = talking && Math.floor(time * 9) % 2 === 0;
  if (a.pose === 'laugh') { rect(mx, my - 1, 4, 3, '#6a2a2a'); rect(mx, my - 1, 4, 1, '#ffffff'); }
  else if (a.pose === 'drink') rect(mx, my, 2, 1, L.skinShade);
  else if (a.pose === 'sigh') rect(mx + 1, my, 2, 2, '#7a3a3a');
  else if (open) rect(mx, my - 1, 3, 2, '#7a3a3a');
  else if (a.pose === 'displeased') rect(mx, my, 4, 1, '#8a4a44');
  else rect(mx, my, 3, 1, id === 'soyul' ? '#c0605a' : '#8a5a50');
  if (id === 'soyul') { rect(hx + 1, hy + 15, 2, 1, '#f0a8a0'); rect(hx + 9, hy + 15, 1, 1, '#f0a8a0'); } // blush
  if (id === 'informant') { for (const [sx, sy] of [[3, 18], [5, 19], [7, 19], [9, 18], [4, 20], [8, 20]]) rect(hx + sx, hy + sy, 1, 1, '#a08068'); } // stubble
  if (a.pose === 'flustered') { rect(hx - 8, hy + 6, 2, 3, '#9fd6ff'); rect(hx - 7, hy + 5, 1, 1, '#9fd6ff'); } // sweat drop

  // ---- near arm (in front)
  seg(sh.near, nearArm.e, 5, L.coat);
  seg(nearArm.e, nearArm.h, 4, L.coat);
  rect(nearArm.h.x - 1.5, nearArm.h.y - 1, 4, 4, L.skin);
  if (id === 'informant' && a.pose === 'fingerPrice') {
    // fingers held up (no number is ever shown)
    rect(nearArm.h.x - 1, nearArm.h.y - 5, 1, 4, L.skin);
    rect(nearArm.h.x + 1, nearArm.h.y - 6, 1, 5, L.skin);
    rect(nearArm.h.x + 3, nearArm.h.y - 5, 1, 4, L.skin);
  }

  const w = (p: Pt): Pt => ({ x: X(p.x), y: p.y });
  return { nearHand: w(nearArm.h), farHand: w(farArm.h), mouth: { x: X(mx + 1), y: my }, headTop: { x: X(hx), y: hy } };
}

function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 18), gg = Math.max(0, ((n >> 8) & 255) - 18), b = Math.max(0, (n & 255) - 18);
  return `rgb(${r},${gg},${b})`;
}
