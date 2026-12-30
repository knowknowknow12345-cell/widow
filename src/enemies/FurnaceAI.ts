import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import type { FurnaceRoom } from '../gimmicks/FurnaceRoom';
import { overlaps, type AABB } from '../physics/Collision';
import type { Enemy } from './Enemy';
import { FURNACE as D, type FurnacePattern } from './FurnaceData';
import { hammerHead, hammerRect } from './FurnaceRig';

/**
 * FURNACE (STAGE 03 최종보스 명세 13–18). What she does and when; lava, blades, scrap and the room are moved by gimmicks/FurnaceRoom,
 * and what a sword does to her by HumanoidBoss (her attacks never wait for it).
 *
 * idle → choose → run to where the pattern begins → prepare → active → recover → idle. One pattern at a time, never the same
 * twice running, all of them before one comes again. Half her HP: the running pattern ends first, then the change of phase.
 */
export type FurnaceMode = 'scene' | 'idle' | 'move' | FurnacePattern | 'shift' | 'beaten';
export type FurnaceStep = 'prepare' | 'active' | 'recover';
/** States of 명세 13.2. */
export type FurnaceAction = 'IDLE' | 'CHOOSE' | 'MOVE' | 'TELL' | 'ATTACK' | 'END' | 'RECOVER' | 'PHASE_CHANGE' | 'DEAD';

export interface FurnaceState {
  mode: FurnaceMode;
  step: FurnaceStep;
  /** Seconds in this mode / step. */
  t: number;
  clip: string;
  clipT: number;
  dir: 1 | -1;
  locked: boolean;
  /** Seconds without body contact, and until a blow of the running attack can hit again. */
  grace: number;
  again: number;
  bag: FurnacePattern[];
  last: FurnacePattern | '';
  next: FurnacePattern | '';
  /** Where she runs before a pattern (middle of her box). */
  goal: number;
  gap: number;
  /** Slams or legs done; ticks until the next shot. */
  count: number;
  wait: number;
  /** Blades: the rows still to come (0 = lowest), and where she hangs for the next one (her soles over the floor). */
  rows: number[];
  row: number;
  from: number;
  /** Speed of the spin (0..1), and the turn of the hammer (radians, clockwise). */
  k: number;
  turn: number;
  used: Partial<Record<FurnacePattern, number>>;
  /** Down, and a scene says how she looks. */
  scripted: boolean;
}

const STATE = new WeakMap<Enemy, FurnaceState>();
const fresh = (): FurnaceState => ({
  mode: 'scene', step: 'prepare', t: 0, clip: 'stand', clipT: 0, dir: -1, locked: false, grace: 0, again: 0, bag: [], last: '', next: '',
  goal: 0, gap: D.firstGap, count: 0, wait: 0, rows: [], row: 0, from: 0, k: 0, turn: 0, used: {}, scripted: false,
});

export function furnaceState(e: Enemy): FurnaceState {
  let s = STATE.get(e);
  if (!s) STATE.set(e, (s = fresh()));
  return s;
}
export function furnaceClip(s: FurnaceState, clip: string): void { if (s.clip !== clip) { s.clip = clip; s.clipT = 0; } }

/** Before the fight: a scene moves her and nothing touches her. */
export function resetFurnace(e: Enemy): void {
  STATE.delete(e);
  furnaceState(e);
  e.immune = true;
  e.noContact = true;
  e.hurtbox.active = false;
  e.alert = 'calm';
}

export function startFurnace(e: Enemy): void {
  Object.assign(furnaceState(e), fresh(), { mode: 'idle', clip: 'idle' });
  e.immune = false;
  e.noContact = false;
  e.hurtbox.active = true;
  e.alert = 'combat';
  e.phase = 0;
}

/** Beaten on an earlier visit: on her knee where the fight ended, or lying there. */
export function layFurnace(e: Enemy, room: FurnaceRoom): void {
  Object.assign(furnaceState(e), { mode: 'beaten', clip: room.dead ? 'dead' : 'kneel', clipT: 0, scripted: true });
  e.hp = 0;
  e.incapacitate();
  e.noContact = true;
  e.vel.set(0, 0);
  e.facing = -1;
  e.box.x = e.prevX = room.cx + 70 - e.box.w / 2;
  e.box.y = e.prevY = room.floor - e.box.h;
}

export function furnaceAction(e: Enemy): FurnaceAction {
  const s = furnaceState(e);
  if (e.down) return 'DEAD';
  if (s.mode === 'shift') return 'PHASE_CHANGE';
  if (s.mode === 'move') return 'MOVE';
  if (s.mode === 'idle') return s.t + FIXED_DT >= s.gap ? 'CHOOSE' : 'IDLE';
  if (s.mode === 'scene' || s.mode === 'beaten') return 'IDLE';
  return s.step === 'prepare' ? 'TELL' : s.step === 'active' ? 'ATTACK' : s.t < 0.3 ? 'END' : 'RECOVER';
}

/** Runs also when she is down (FurnaceRoom). */
export function tickFurnaceClip(e: Enemy, dt: number): void {
  const s = furnaceState(e);
  s.clipT += dt;
  if (!e.down) return;
  s.mode = 'beaten';
  if (s.scripted) return;
  if (s.clip !== 'defeat' && s.clip !== 'kneel') furnaceClip(s, 'defeat');
  else if (s.clip === 'defeat' && s.clipT > 0.9) furnaceClip(s, 'kneel');
}

const toward = (e: Enemy, x: number): 1 | -1 => (x >= e.cx ? 1 : -1);
function go(s: FurnaceState, mode: FurnaceMode, clip: string): void { s.mode = mode; s.step = 'prepare'; s.t = 0; s.locked = false; s.count = 0; s.again = 0; furnaceClip(s, clip); }
function step(s: FurnaceState, st: FurnaceStep, clip?: string): void { s.step = st; s.t = 0; if (clip) furnaceClip(s, clip); }
/** Value of the phase she is in. */
const by = (e: Enemy, v: readonly [number, number]): number => v[e.phase ? 1 : 0];

export function updateFurnace(e: Enemy, w: GameWorld): void {
  const room = w.gimmicks.furnace, s = furnaceState(e), p = w.player;
  if (!room || s.mode === 'scene') return;
  s.t += FIXED_DT;
  if (s.grace > 0) s.grace -= FIXED_DT;
  if (s.again > 0) s.again -= FIXED_DT;
  if (w.thread.phase === 'spin') s.grace = Math.max(s.grace, D.wireGrace);
  if (p.dead) { // it is over for now: she does not go on
    e.vel.set(0, 0);
    e.noContact = true;
    e.floating = false;
    if (s.mode !== 'idle') go(s, 'idle', 'laugh');
    furnaceClip(s, 'laugh');
    return;
  }
  // half her HP: whatever she is doing ends first (명세 17.1); she takes nothing more until then
  if (e.phase === 0 && s.mode !== 'shift' && e.hp <= e.def.humanoid!.phaseHp && (s.mode === 'idle' || s.mode === 'move' || (s.step === 'recover' && s.t > 0.45))) startShift(e, s, w, room);
  switch (s.mode) {
    case 'idle': idle(e, s, w, room); break;
    case 'move': move(e, s, w); break;
    case 'charge': charge(e, s, w, room); break;
    case 'barrage': barrage(e, s, w, room); break;
    case 'spin': spin(e, s, w, room); break;
    case 'clock': clock(e, s, w, room); break;
    case 'shift':
      e.vel.x = 0;
      if (!room.onShift && s.t >= D.shift.alone) room.overheat();
      break;
  }
  e.floating = (s.mode === 'barrage' && (s.step === 'active' || (s.step === 'prepare' && s.from > 0))) || (s.mode === 'clock' && (s.step !== 'recover' || s.t < D.clock.land));
  e.noContact = s.mode === 'shift' || s.mode === 'move' || s.grace > 0 || (s.step === 'active' && (s.mode === 'charge' || s.mode === 'spin'));
}

/** She has been hit by the running attack: nothing of it again for a while. */
function blow(e: Enemy, s: FurnaceState, w: GameWorld, r: AABB, damage: number, knockbackX = 220, knockbackY = -240): boolean {
  if (s.again > 0 || !overlaps(r, w.player.box)) return false;
  if (w.combatSys.hurtPlayer(damage, e.cx, { attacker: e, knockbackX, knockbackY }) !== 'hit') return false;
  s.again = D.again;
  s.grace = Math.max(s.grace, D.grace);
  w.sounds.push('furnaceHit');
  return true;
}

// ------------------------------------------------------------------ between two patterns

function rest(e: Enemy, s: FurnaceState): void { e.vel.set(0, 0); s.gap = by(e, D.gap); s.k = 0; go(s, 'idle', 'idle'); }

function choose(e: Enemy, s: FurnaceState, room: FurnaceRoom): FurnacePattern {
  if (!s.bag.length) {
    s.bag = e.phase ? ['charge', 'barrage', 'spin', 'clock'] : ['charge', 'barrage', 'spin'];
    for (let i = s.bag.length - 1; i > 0; i--) { const j = Math.floor(room.rand() * (i + 1)); [s.bag[i], s.bag[j]] = [s.bag[j], s.bag[i]]; }
    if (s.bag[0] === s.last) s.bag.push(s.bag.shift()!); // never twice in a row
  }
  return (s.last = s.bag.shift()!);
}

function idle(e: Enemy, s: FurnaceState, w: GameWorld, room: FurnaceRoom): void {
  const p = w.player;
  e.vel.x = 0;
  e.facing = toward(e, p.cx);
  furnaceClip(s, 'idle');
  if (s.t < s.gap) return;
  const k = (s.next = choose(e, s, room)), half = e.box.w / 2;
  s.goal = e.cx;
  if (k === 'charge') { // towards her, with room for a run-up: she backs off for it, never through her
    const d = toward(e, p.cx);
    s.goal = d > 0 ? Math.min(e.cx, room.x1 - D.charge.tip - D.charge.room) : Math.max(e.cx, room.x0 + D.charge.tip + D.charge.room);
  } else if (k === 'barrage') s.goal = p.cx >= e.cx ? room.x0 + D.end : room.x1 - D.end; // the end on her own side of Widow
  else if (k === 'clock') s.goal = room.cx;
  else s.goal = Math.max(room.x0 + D.spin.margin, Math.min(room.x1 - D.spin.margin, e.cx));
  s.goal = Math.max(room.x0 + half + 2, Math.min(room.x1 - half - 2, s.goal));
  if (Math.abs(s.goal - e.cx) > 4) go(s, 'move', 'run'); else begin(e, s, w);
}

function move(e: Enemy, s: FurnaceState, w: GameWorld): void {
  const dx = s.goal - e.cx, v = D.run * (e.phase ? 1.1 : 1);
  if (Math.abs(dx) < 2 || s.t > 2.6) { e.vel.x = 0; begin(e, s, w); return; }
  e.facing = dx > 0 ? 1 : -1;
  e.vel.x = e.facing * Math.min(v, Math.abs(dx) / FIXED_DT);
  if (Math.floor(s.t * 14) % 4 === 0 && Math.floor((s.t - FIXED_DT) * 14) % 4 !== 0) w.sounds.push('furnaceStep');
}

function begin(e: Enemy, s: FurnaceState, w: GameWorld): void {
  const k = s.next as FurnacePattern;
  s.used[k] = (s.used[k] ?? 0) + 1;
  s.turn = 0;
  if (k === 'charge') { go(s, k, 'chargePrep'); w.sounds.push('furnaceVent'); }
  else if (k === 'barrage') { go(s, k, 'raise'); e.facing = s.dir = e.cx < w.gimmicks.furnace!.cx ? 1 : -1; w.sounds.push('furnaceVent'); }
  else if (k === 'spin') { go(s, k, 'spinPrep'); w.sounds.push('furnaceVent', 'furnaceLaugh'); }
  else { go(s, k, 'clockPrep'); e.facing = 1; s.dir = w.gimmicks.furnace!.rand() < 0.5 ? -1 : 1; s.turn = -Math.PI / 2; w.sounds.push('furnaceVent'); }
}

// ------------------------------------------------------------------ 01 폭발 돌진

/** Body and hammer in one: from her back to the face of the hammer, as high as she is. */
export function chargeBox(e: Enemy, s: FurnaceState): AABB {
  const C = D.charge.body, w = C.back + D.charge.tip;
  return { x: s.dir > 0 ? e.cx - C.back : e.cx - D.charge.tip, y: e.feetY - C.low, w, h: C.low - 4 };
}

function charge(e: Enemy, s: FurnaceState, w: GameWorld, room: FurnaceRoom): void {
  const C = D.charge;
  if (s.step === 'prepare') {
    e.vel.x = 0;
    if (s.t < C.prepare) { e.facing = s.dir = toward(e, w.player.cx); return; }
    if (!s.locked) { s.locked = true; furnaceClip(s, 'chargeHold'); w.sounds.push('furnaceLock'); }
    if (s.t >= C.prepare + by(e, C.lock)) { step(s, 'active', 'charge'); w.sounds.push('furnaceCharge'); }
    return;
  }
  if (s.step === 'active') {
    const v = by(e, C.speed), left = s.dir > 0 ? room.x1 - C.tip - e.cx : e.cx - C.tip - room.x0;
    e.vel.x = s.dir * Math.min(v, Math.max(0, left) / FIXED_DT);
    blow(e, s, w, chargeBox(e, s), D.damage.charge, 260, -260);
    if (Math.floor(s.t * 30) % 2 === 0) w.fx.dust(e.cx - s.dir * 24, e.feetY, -s.dir, 1);
    if (left > 0.5 && s.t < 1.6) return;
    e.vel.x = 0;
    room.burst(s.dir, e.feetY - 45, by(e, C.shots));
    step(s, 'recover', 'crash');
    s.count = 0;
    return;
  }
  e.vel.x = 0;
  const stuck = by(e, C.stuck);
  if (s.t < stuck) { if (s.clip === 'crash' && s.clipT > 0.17) furnaceClip(s, 'stuck'); return; }
  if (s.t < stuck + C.pull) { if (s.clip !== 'pull') { furnaceClip(s, 'pull'); w.sounds.push('furnacePull'); } return; }
  furnaceClip(s, 'chuckle');
  if (s.t >= stuck + C.pull + by(e, C.recover)) rest(e, s);
}

// ------------------------------------------------------------------ 02 용암 검기

/** The next height: each of the four once, in any order, then the one Widow is at. */
function nextRow(s: FurnaceState, w: GameWorld, room: FurnaceRoom): number {
  if (s.rows.length) return s.rows.shift()!;
  const up = room.floor - w.player.cy, R = D.barrage.rows;
  return R.reduce((a, v, i) => (Math.abs(v - up) < Math.abs(R[a] - up) ? i : a), 0);
}
/** Straight to a height over the floor in what is left of `time`. */
function climb(e: Enemy, room: FurnaceRoom, up: number, left: number): void {
  const d = room.floor - up - e.feetY;
  e.vel.y = left > FIXED_DT ? d / left : d / FIXED_DT;
}
/** Down and up in turn: which way swing `n` goes, on the floor or off it. */
const cutClip = (s: FurnaceState, kind: 'cut' | 'hold', n = s.count): string => {
  const down = n % 2 === 0, air = s.row > 0 ? 'Air' : '';
  return kind === 'cut' ? (down ? 'cutDown' : 'cutUp') + air : down ? (air ? 'raiseAir' : 'raiseHold') : 'cutLow' + air;
};

function barrage(e: Enemy, s: FurnaceState, w: GameWorld, room: FurnaceRoom): void {
  const B = D.barrage, dt = FIXED_DT, up = (row: number): number => B.rows[row] - B.head;
  if (s.step === 'prepare') {
    e.vel.x = 0;
    if (s.clip === 'raise' && s.clipT > 0.36) furnaceClip(s, 'raiseHold');
    if (!s.rows.length) { // four heights, none next to where she was before it twice the same
      s.rows = [0, 1, 2, 3];
      for (let i = 3; i > 0; i--) { const j = Math.floor(room.rand() * (i + 1)); [s.rows[i], s.rows[j]] = [s.rows[j], s.rows[i]]; }
      s.row = s.rows.shift()!;
      s.from = 0;
    }
    if (s.t >= by(e, B.raise) - B.rise) { s.from = 1; e.floating = true; climb(e, room, up(s.row), by(e, B.raise) - s.t); if (s.row > 0) furnaceClip(s, 'raiseAir'); }
    if (s.t >= by(e, B.raise)) { step(s, 'active', cutClip(s, 'cut')); s.count = 0; w.sounds.push('furnaceSwing'); }
    return;
  }
  if (s.step === 'active') {
    const before = s.t - dt, every = by(e, B.every), last = s.count + 1 >= by(e, B.count);
    if (s.t >= B.launch && before < B.launch) { room.slash(hammerHead(e, s).x, room.floor - B.rows[s.row], s.dir, by(e, B.blade.speed), s.count); s.again = 0; }
    // the hammer itself only while it is swung; whom it hits, the blade of the same swing passes by
    if (s.t >= B.launch && s.t < B.launch + B.strike && blow(e, s, w, hammerRect(e, s), D.damage.hammer, 240, -260)) room.spare();
    if (s.t < B.launch + B.hold) { e.vel.set(0, 0); return; }
    if (last) { // down to the floor again
      climb(e, room, 0, Math.max(dt, B.launch + B.hold + 0.26 - s.t));
      if (s.t >= B.launch + B.hold + 0.26) { e.vel.set(0, 0); s.row = 0; step(s, 'recover', 'rest'); w.sounds.push('furnaceLaugh'); }
      return;
    }
    if (before < B.launch + B.hold) { // the next one: to which side, how high
      s.row = nextRow(s, w, room);
      const d = toward(e, w.player.cx);
      if (d !== s.dir && Math.abs(w.player.cx - e.cx) > 16) e.facing = s.dir = d;
      // room for the hammer before her: from a wall she comes away
      s.goal = s.dir > 0 ? Math.min(e.cx, room.x1 - B.room) : Math.max(e.cx, room.x0 + B.room);
      furnaceClip(s, cutClip(s, 'hold', s.count + 1));
    }
    const left = B.launch + B.hold + B.rise - s.t;
    climb(e, room, up(s.row), Math.max(dt, left));
    e.vel.x = Math.max(-420, Math.min(420, (s.goal - e.cx) / Math.max(dt, left)));
    if (s.t >= every) { s.count++; s.t = 0; s.clip = cutClip(s, 'cut'); s.clipT = 0; w.sounds.push('furnaceSwing'); }
    return;
  }
  e.vel.x = 0;
  if (s.t > 0.55) furnaceClip(s, 'chuckle');
  if (s.t >= by(e, B.recover)) rest(e, s);
}

// ------------------------------------------------------------------ 03 회전 분쇄

/** The flat ring of the hammer and her body in the middle of it. Far under whoever hangs from the ceiling. */
export function spinBoxes(e: Enemy, k = 1): AABB[] {
  const S = D.spin, r = S.reach * (0.6 + 0.4 * Math.min(1, k * 2));
  return [{ x: e.cx - r, y: e.feetY - S.y - S.half, w: r * 2, h: S.half * 2 }, { x: e.cx - 18, y: e.feetY - 94, w: 36, h: 92 }];
}

function spin(e: Enemy, s: FurnaceState, w: GameWorld, room: FurnaceRoom): void {
  const S = D.spin;
  if (s.step === 'prepare') {
    e.vel.x = 0;
    if (s.t < 0.3) e.facing = s.dir = toward(e, w.player.cx);
    if (s.clip === 'spinPrep' && s.clipT > 0.34) furnaceClip(s, 'spinHold');
    if (s.t >= by(e, S.prepare)) { step(s, 'active', 'spin'); s.k = 0; s.turn = 0; s.count = 0; s.wait = 0; w.sounds.push('furnaceWhirl'); }
    return;
  }
  if (s.step === 'active') {
    const last = s.count >= by(e, S.legs), dt = FIXED_DT;
    s.k = last ? Math.max(0, s.k - dt / S.down) : Math.min(1, s.k + dt / S.up);
    s.turn += dt * Math.PI * 2 * S.rate * (0.35 + 0.65 * s.k);
    if (s.wait > 0) { s.wait -= dt; e.vel.x = 0; } else {
      const v = by(e, S.speed) * (0.25 + 0.75 * s.k), left = s.dir > 0 ? room.x1 - S.margin - e.cx : e.cx - S.margin - room.x0;
      e.vel.x = s.dir * Math.min(v, Math.max(0, left) / dt);
      if (left <= 0.5) { // at the wall: round, and back
        e.vel.x = 0;
        s.count++;
        s.dir = s.dir > 0 ? -1 : 1;
        s.wait = S.turn;
        room.crash(-s.dir as 1 | -1, e.feetY - S.y);
      }
    }
    for (const r of spinBoxes(e, s.k)) if (blow(e, s, w, r, D.damage.spin, 240, -280)) break;
    if (Math.floor(s.t * 5) !== Math.floor((s.t - dt) * 5)) w.sounds.push('furnaceWhirl');
    if (Math.floor(s.t / 1.3) !== Math.floor((s.t - dt) / 1.3)) w.sounds.push('furnaceLaugh');
    if (last && s.k <= 0.05) { e.vel.x = 0; e.facing = s.dir; step(s, 'recover', 'stagger'); w.sounds.push('furnaceLaugh'); }
    return;
  }
  e.vel.x = 0;
  if (s.t > 1.15) furnaceClip(s, 'chuckle');
  if (s.t >= by(e, S.recover)) rest(e, s);
}

// ------------------------------------------------------------------ 04 나선 화염

/** Share of the full turning speed at `t` seconds, and how long the whole turning takes. */
export const clockTime = (): number => D.clock.turn * D.clock.turns + (D.clock.up + D.clock.down) / 2;
export function clockRate(t: number): number {
  const C = D.clock, T = clockTime();
  return Math.max(0.12, Math.min(1, t / C.up, (T - t) / C.down));
}
/** Middle of her body: what she turns about. */
export const clockCentre = (e: Enemy): { x: number; y: number } => ({ x: e.cx, y: e.feetY - D.clock.body });

function clock(e: Enemy, s: FurnaceState, w: GameWorld, room: FurnaceRoom): void {
  const C = D.clock, up = (room.floor - room.ceil) / 2 - C.body, dt = FIXED_DT;
  e.vel.set(0, 0);
  e.facing = 1; // the way it goes round is in `turn`, not in a mirror
  if (s.step === 'prepare') {
    const crouch = 0.12;
    if (s.t >= crouch) { climb(e, room, up, Math.max(dt, crouch + C.rise - s.t)); if (s.t - dt < crouch) w.sounds.push('furnaceSwing'); }
    if (s.clip === 'clockPrep' && s.clipT > 0.3) { furnaceClip(s, 'clockHold'); w.sounds.push('furnaceGather'); }
    if (s.clip !== 'clockPrep' && s.t > C.prepare - 0.22) { // a short swing back before it starts
      s.clip = 'clock';
      s.turn = -Math.PI / 2 - s.dir * 0.42 * Math.sin((Math.min(1, (s.t - C.prepare + 0.22) / 0.22) * Math.PI));
    }
    if (s.t >= C.prepare) { step(s, 'active', 'clock'); s.turn = -Math.PI / 2; s.wait = 0; s.count = 0; w.sounds.push('furnaceWhirl', 'furnaceLaugh'); }
    return;
  }
  if (s.step === 'active') {
    const r = clockRate(s.t), speed = ((Math.PI * 2) / C.turn) * r;
    s.turn += s.dir * speed * dt;
    // by time, not by pictures. Turning slower she fires slower: the shots are as far apart as at full speed
    s.wait += dt * r;
    while (s.wait >= C.every) {
      s.wait -= C.every;
      s.count++;
      if (s.count % (C.burst + C.rest) >= C.burst) continue; // the hole in the spiral
      const late = Math.min(dt, s.wait / r); // it left this much before the end of the tick
      room.shoot(e, s.turn - s.dir * speed * late, late);
      if (s.count % (C.burst + C.rest) === 0 || s.count === 1) w.sounds.push('furnaceGun');
    }
    blow(e, s, w, hammerRect(e, s), D.damage.charge);
    if (Math.floor(s.t * 2) !== Math.floor((s.t - dt) * 2)) w.sounds.push('furnaceWhirl');
    if (s.t >= clockTime()) { step(s, 'recover', 'clockEnd'); w.sounds.push('furnaceSteam'); }
    return;
  }
  if (s.t < C.land) { climb(e, room, 0, C.land - s.t); if (s.t + dt >= C.land) { w.sounds.push('furnaceStep'); w.fx.dust(e.cx, room.floor, 0, 8); } return; }
  furnaceClip(s, 'exhaust');
  if (Math.floor(s.t * 20) % 3 === 0) room.steam(e);
  if (s.t >= C.land + C.recover) rest(e, s);
}

// ------------------------------------------------------------------ change of phase

function startShift(e: Enemy, s: FurnaceState, w: GameWorld, room: FurnaceRoom): void {
  e.immune = true;
  e.vel.set(0, 0);
  e.guard?.reset();
  e.facing = toward(e, w.player.cx);
  go(s, 'shift', 'rest');
  room.beginShift();
}

/** After it (FurnaceRoom.overheat). */
export function overheatFurnace(e: Enemy): void {
  const s = furnaceState(e);
  e.phase = 1;
  e.immune = false;
  s.bag = [];
  s.gap = D.shift.after;
  go(s, 'idle', 'idle');
}

/** Hit areas of her running attack (debug view, tests). */
export function furnaceHitRects(e: Enemy): AABB[] {
  const s = furnaceState(e);
  if (e.down || s.step !== 'active') return [];
  if (s.mode === 'charge') return [chargeBox(e, s)];
  if (s.mode === 'spin') return spinBoxes(e, s.k);
  if (s.mode === 'clock' || (s.mode === 'barrage' && s.t >= D.barrage.launch && s.t < D.barrage.launch + D.barrage.strike)) return [hammerRect(e, s)];
  return [];
}
