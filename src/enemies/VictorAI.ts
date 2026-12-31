import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import type { BossRoom } from '../gimmicks/BossRoom';
import { overlaps, type AABB } from '../physics/Collision';
import type { Enemy } from './Enemy';
import { VICTOR as V } from './VictorData';

/**
 * Victor Cross (STAGE 02 보스전). What he does and when; the things he throws, the waves and the spikes are
 * moved by gimmicks/BossRoom, and what a sword does to him by HumanoidBoss (his attacks never wait for it).
 *
 * Phase 1: idle → a few steps → one of three patterns (each prepare → active → recover), all three in changing
 * order before one comes again. Change of phase. Phase 2: hover → debris → at once air dash → recover → hover.
 */
export type VictorMode = 'scene' | 'idle' | 'move' | 'crates' | 'charge' | 'grab' | 'plunge' | 'shift' | 'hover' | 'debris' | 'airDash' | 'beaten';
export type VictorStep = 'prepare' | 'active' | 'recover';
/** States of the fight and of his behaviour (명세 27, 54). */
export type FightPhase = 'INTRO_CUTSCENE' | 'PHASE_1' | 'PHASE_TRANSITION' | 'PHASE_2' | 'DEFEATED';
export type VictorAction = 'IDLE' | 'MOVE' | 'ATTACK_PREPARE' | 'ATTACK_ACTIVE' | 'ATTACK_RECOVERY' | 'PHASE_TRANSITION' | 'DEFEATED';
type Pattern = 'crates' | 'charge' | 'plunge';

export interface VictorState {
  mode: VictorMode;
  step: VictorStep;
  /** Seconds in this mode / step. */
  t: number;
  /** Animation clip (victor.json) and the seconds it has run. */
  clip: string;
  clipT: number;
  /** Direction of a charge, and whether it is fixed. */
  dir: 1 | -1;
  locked: boolean;
  /** Air dash: unit direction and where it ends (his box centre). */
  aim: { x: number; y: number };
  to: { x: number; y: number };
  from: { x: number; y: number };
  /** Seconds without body contact. */
  grace: number;
  /** This attack has hit her. */
  hit: boolean;
  bag: Pattern[];
  last: Pattern | '';
  gap: number;
  /** Debris: next piece, seconds until its turn. */
  next: number;
  /** Where he floats to. */
  goal: { x: number; y: number };
  used: Record<string, number>;
  /** Down, and a scene says how he looks. */
  scripted: boolean;
}

const STATE = new WeakMap<Enemy, VictorState>();
const fresh = (): VictorState => ({
  mode: 'scene', step: 'prepare', t: 0, clip: 'smoke', clipT: 0, dir: -1, locked: false, aim: { x: 1, y: 0 }, to: { x: 0, y: 0 }, from: { x: 0, y: 0 },
  grace: 0, hit: false, bag: [], last: '', gap: V.firstGap, next: 0, goal: { x: 0, y: 0 }, used: {}, scripted: false,
});

export function victorState(e: Enemy): VictorState {
  let s = STATE.get(e);
  if (!s) STATE.set(e, (s = fresh()));
  return s;
}

export function setClip(s: VictorState, clip: string): void { if (s.clip !== clip) { s.clip = clip; s.clipT = 0; } }

/** Before the fight: he waits, smoking; nothing touches him (a cutscene moves him). */
export function resetVictor(e: Enemy): void {
  STATE.delete(e);
  victorState(e);
  e.immune = true;
  e.noContact = true;
  e.hurtbox.active = false;
  e.alert = 'combat';
}

export function startVictor(e: Enemy): void {
  const s = victorState(e);
  Object.assign(s, { ...fresh(), mode: 'idle', clip: 'idle' });
  e.immune = false;
  e.noContact = false;
  e.floating = false;
  e.hurtbox.active = true;
  e.alert = 'combat';
  e.phase = 0;
}

/** Beaten on an earlier visit (or before she died elsewhere): he sits where the fight ended, or lies there dead. */
export function layDown(e: Enemy, room: BossRoom): void {
  const s = victorState(e);
  Object.assign(s, { mode: 'beaten', clip: room.executed ? 'dead' : 'defeated', clipT: 0, scripted: room.executed });
  e.hp = 0;
  e.incapacitate();
  e.floating = false;
  e.noContact = true;
  e.vel.set(0, 0);
  e.box.x = e.prevX = room.cx + 60 - e.box.w / 2;
  e.box.y = e.prevY = room.floor - e.box.h;
  if (room.executed) e.facing = -1;
}

export function fightPhase(e: Enemy): FightPhase {
  const s = victorState(e);
  return e.down ? 'DEFEATED' : s.mode === 'scene' ? 'INTRO_CUTSCENE' : s.mode === 'shift' ? 'PHASE_TRANSITION' : e.phase === 0 ? 'PHASE_1' : 'PHASE_2';
}
export function victorAction(e: Enemy): VictorAction {
  const s = victorState(e);
  if (e.down) return 'DEFEATED';
  if (s.mode === 'shift') return 'PHASE_TRANSITION';
  if (s.mode === 'move') return 'MOVE';
  if (s.mode === 'idle' || s.mode === 'hover' || s.mode === 'scene') return 'IDLE';
  return s.step === 'prepare' ? 'ATTACK_PREPARE' : s.step === 'active' ? 'ATTACK_ACTIVE' : 'ATTACK_RECOVERY';
}

/** Runs also when he is down (BossRoom). */
export function tickVictorClip(e: Enemy, dt: number): void {
  const s = victorState(e);
  s.clipT += dt;
  if (!e.down) return;
  s.mode = 'beaten';
  if (s.scripted || s.clip === 'defeated') return;
  if (!e.grounded) setClip(s, 'hit');
  else if (s.clip !== 'defeat') setClip(s, 'defeat');
  else if (s.clipT > 1.1) setClip(s, 'defeated');
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const toward = (e: Enemy, x: number): 1 | -1 => (x >= e.cx ? 1 : -1);

function go(s: VictorState, mode: VictorMode, clip?: string): void {
  s.mode = mode; s.step = 'prepare'; s.t = 0; s.hit = false; s.locked = false;
  s.used[mode] = (s.used[mode] ?? 0) + 1;
  if (clip) setClip(s, clip);
}
function step(s: VictorState, st: VictorStep, clip?: string): void { s.step = st; s.t = 0; if (clip) setClip(s, clip); }

export function updateVictor(e: Enemy, w: GameWorld): void {
  const room = w.gimmicks.bossRoom, s = victorState(e), p = w.player;
  if (!room || s.mode === 'scene') return;
  s.t += FIXED_DT;
  if (s.grace > 0) s.grace -= FIXED_DT;
  if (w.thread.phase === 'spin') s.grace = Math.max(s.grace, V.wireGrace);
  if (e.phase === 0 && s.mode !== 'shift' && e.hp <= e.def.humanoid!.phaseHp) startShift(e, s, w, room);
  if (p.dead) { // it is over for now: he does not go on
    if (s.mode === 'grab') s.mode = 'idle';
    e.vel.set(0, 0);
    e.noContact = true;
    setClip(s, e.phase === 0 && e.grounded ? 'stand' : 'float');
    return;
  }
  if (e.phase === 0 && s.mode !== 'shift') phase1(e, s, w, room);
  else if (s.mode === 'shift') shift(e, s, w, room);
  else phase2(e, s, w, room);
  const striking = s.step === 'active' && (s.mode === 'charge' || s.mode === 'plunge' || s.mode === 'airDash');
  // over her head, still looking for the place: whoever stands on a platform is not touched by that
  const above = s.mode === 'plunge' && s.step === 'prepare' && e.floating;
  e.noContact = striking || above || s.mode === 'grab' || s.mode === 'shift' || s.grace > 0;
  e.contactKnock = e.phase === 1 ? room.airKnock() : null;
}

// ------------------------------------------------------------------ phase 1

function nextPattern(s: VictorState, room: BossRoom): Pattern {
  if (!s.bag.length) {
    s.bag = ['crates', 'charge', 'plunge'];
    for (let i = 2; i > 0; i--) { const j = Math.floor(room.rand() * (i + 1)); [s.bag[i], s.bag[j]] = [s.bag[j], s.bag[i]]; }
    if (s.bag[0] === s.last) s.bag.push(s.bag.shift()!); // never twice in a row
  }
  return (s.last = s.bag.shift()!);
}

function rest(e: Enemy, s: VictorState, gap: number): void { e.vel.set(0, 0); e.floating = false; e.dropThrough = false; s.gap = gap; go(s, 'idle', 'idle'); }

function phase1(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom): void {
  const p = w.player, dx = p.cx - e.cx;
  switch (s.mode) {
    case 'idle':
      e.vel.x = 0;
      e.facing = toward(e, p.cx);
      setClip(s, 'idle');
      if (s.t < s.gap) return;
      if (Math.abs(dx) > V.walk.near) { go(s, 'move', 'walk'); return; }
      begin(e, s, w, room);
      return;
    case 'move':
      e.facing = toward(e, p.cx);
      e.vel.x = e.facing * V.walk.speed;
      if (s.t >= V.walk.max || Math.abs(dx) <= V.walk.near) { e.vel.x = 0; begin(e, s, w, room); }
      return;
    case 'crates': crates(e, s, w, room); return;
    case 'charge': charge(e, s, w, room); return;
    case 'grab': grab(e, s, w, room); return;
    case 'plunge': plunge(e, s, w, room); return;
  }
}

function begin(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom): void {
  const k = nextPattern(s, room);
  if (k === 'crates') { go(s, 'crates', 'lift'); room.liftCrates(); }
  else if (k === 'charge') { go(s, 'charge', 'chargePrep'); w.sounds.push('gravityCharge'); }
  else { go(s, 'plunge', 'coil'); w.sounds.push('gravityCharge'); }
}

/** 컨테이너 낙하 */
function crates(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom): void {
  const K = V.crates, before = s.t - FIXED_DT;
  e.vel.x = 0;
  if (s.step === 'prepare') {
    e.facing = toward(e, w.player.cx);
    if (s.t >= 0.4) setClip(s, 'liftHold');
    if (s.t >= K.rise && before < K.rise) room.aimCrates();
    if (s.t >= K.rise + K.warn - 0.1) step(s, 'active', 'drop');
  } else if (s.step === 'active') { if (!room.cratesBusy) step(s, 'recover', 'recover'); } else if (s.t >= K.recover) rest(e, s, V.gap);
}

/** What his charge can take hold of. */
export function chargeRect(e: Enemy, dir: number): AABB {
  const C = V.charge;
  return { x: dir > 0 ? e.box.x + 6 : e.box.x - C.reach, y: e.feetY - C.low, w: e.box.w - 6 + C.reach, h: C.low - 6 };
}

/** 중력 강타 */
function charge(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom): void {
  const C = V.charge, p = w.player;
  if (s.step === 'prepare') {
    e.vel.x = 0;
    if (s.t < C.prepare) { e.facing = s.dir = toward(e, p.cx); return; }
    if (!s.locked) { s.locked = true; setClip(s, 'chargeHold'); w.sounds.push('chargeLock'); w.fx.ring(e.cx, e.cy, 60, 0.3, '#b48cff'); }
    if (s.t >= C.prepare + C.lock) { step(s, 'active', 'charge'); w.sounds.push('charge'); }
    return;
  }
  if (s.step === 'active') {
    e.vel.x = s.dir * C.speed;
    if (Math.floor(s.t * 30) % 2 === 0) w.fx.dust(e.cx - s.dir * 20, e.feetY, s.dir, 2);
    if (!p.invulnerable && p.move !== 'locked' && !w.flags.god && overlaps(chargeRect(e, s.dir), p.box)) { seize(e, s, w); return; }
    const ahead = s.dir > 0 ? room.x1 - (e.box.x + e.box.w) : e.box.x - room.x0;
    if (ahead <= C.margin + 1 || s.t > 1.5) { e.vel.x = 0; w.fx.dust(e.cx + s.dir * 20, e.feetY, -s.dir, 6); step(s, 'recover', 'recover'); }
    else if (ahead - C.margin < C.speed * FIXED_DT) e.vel.x = (s.dir * (ahead - C.margin)) / FIXED_DT;
    return;
  }
  e.vel.x = 0;
  if (s.t >= C.recover) rest(e, s, V.gap);
}

function seize(e: Enemy, s: VictorState, w: GameWorld): void {
  const p = w.player;
  e.vel.set(0, 0);
  w.thread.abort('hurt');
  w.combat.cancel();
  w.movement.standUp();
  w.movement.surface.leave();
  p.dashJump = false;
  s.from = { x: p.box.x, y: p.box.y };
  go(s, 'grab', 'grab');
  s.step = 'active';
  w.sounds.push('grabHit');
  w.camera.shake(2 * w.tuning.shakeScale, 8);
  hold(p);
}

/** In his hand: her ordinary hurt pose, no control of her own (a count that is not one of the white flashes). */
function hold(p: GameWorld['player']): void {
  p.setMove('hurt');
  p.hurtFrames = 7;
  p.vel.set(0, 0);
  p.extVel.set(0, 0);
}

/** She is lifted, slammed down (50, once) and free again the moment she lands. */
function grab(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom): void {
  const C = V.charge, p = w.player, d = s.dir;
  e.vel.x = 0;
  if (s.step === 'recover') { if (s.t >= C.hold) setClip(s, 'recover'); if (s.t >= C.hold + C.afterGrab) rest(e, s, V.gap); return; }
  const up = C.grab + C.lift, down = up + C.slam, w2 = p.box.w / 2;
  // his hand, for her box: at the chest, over his head, on the floor in front of him
  const chest = { x: e.cx + d * 36 - w2, y: e.feetY - 100 }, high = { x: e.cx + d * 40 - w2, y: e.feetY - 146 }, low = { x: e.cx + d * 44 - w2, y: room.floor - p.box.h };
  const mix = (a: { x: number; y: number }, b: { x: number; y: number }, k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  let at: { x: number; y: number };
  if (s.t < C.grab) at = mix(s.from, chest, Math.min(1, s.t / (C.grab * 0.6)));
  else if (s.t < up) { setClip(s, 'holdUp'); const k = Math.min(1, (s.t - C.grab) / (C.lift * 0.6)); at = mix(chest, high, k * k * (3 - 2 * k)); }
  else { if (s.clip !== 'slam') { setClip(s, 'slam'); w.sounds.push('chargeSwing'); } const k = Math.min(1, (s.t - up) / C.slam); at = mix(high, low, k * k); }
  hold(p);
  w.collision.moveX(p.box, clamp(at.x, room.x0, room.x1 - p.box.w) - p.box.x);
  w.collision.moveY(p.box, Math.min(at.y, room.floor - p.box.h) - p.box.y, true);
  if (s.t < down) return;
  p.hurtFrames = 1;
  w.combatSys.hurtPlayer(V.damage.slam, e.cx, { attacker: e, flow: 'all', knockbackX: 200, knockbackY: -220 });
  s.grace = V.grace;
  w.sounds.push('floorSlam');
  w.camera.shake(5 * w.tuning.shakeScale, 16);
  room.cracks.push({ x: p.cx, t: 0 });
  for (const q of [-1, 1]) w.fx.dust(p.cx + q * 10, room.floor, q, 8);
  w.fx.burst(p.cx, room.floor - 4, 14, '#b48cff', 240, 0.4, 200, 2);
  s.step = 'recover';
  s.t = 0;
  setClip(s, 'slamHold');
}

/** 중력 낙하 */
function plunge(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom): void {
  const P = V.plunge, p = w.player, high = room.ceil + 12;
  if (s.step === 'prepare') {
    e.vel.x = 0;
    if (s.t < P.prepare) { e.facing = toward(e, p.cx); return; }
    e.floating = e.dropThrough = true;
    if (e.box.y > high + 0.5 && s.clip !== 'hover') { // his weight is gone
      if (s.clip !== 'rise') { setClip(s, 'rise'); w.sounds.push('gravityLeap'); w.fx.ring(e.cx, e.feetY, 70, 0.4, '#b48cff'); }
      e.vel.y = -Math.min(P.rise, (e.box.y - high) / FIXED_DT);
      s.next = s.t;
      return;
    }
    setClip(s, 'hover');
    e.vel.y = 0;
    const h = s.t - s.next, half = e.box.w / 2 + 2;
    if (h < P.hover) { // he looks for her
      e.facing = toward(e, p.cx);
      e.vel.x = clamp((clamp(p.cx, room.x0 + half, room.x1 - half) - e.cx) / FIXED_DT, -P.follow, P.follow);
      return;
    }
    e.vel.x = 0;
    if (!room.mark) { room.mark = { x: e.cx, w: e.box.w }; w.sounds.push('plungeWarn'); }
    if (h >= P.hover + P.warn) { step(s, 'active', 'dive'); w.sounds.push('plunge'); }
    return;
  }
  if (s.step === 'active') {
    e.vel.set(0, P.speed);
    for (const q of room.platforms) if (!q.broken && e.feetY > q.spec.y && e.box.x + e.box.w > q.spec.x && e.box.x < q.spec.x + q.spec.w) room.breakPlatform(q);
    // the whole way of this tick and the next: nothing slips past him
    const path = { x: e.box.x + 2, y: e.prevY + 6, w: e.box.w - 4, h: Math.min(room.floor, e.feetY + P.speed * FIXED_DT) - e.prevY - 6 };
    if (!p.dead && !p.sceneSafe && overlaps(path, p.box) && w.combatSys.killPlayer()) {
      w.sounds.push('crushDeath');
      w.fx.burst(p.cx, p.cy, 24, '#ff4fa8', 220, 0.6, 300, 2);
    }
    if (e.feetY < room.floor - 0.5) return;
    e.vel.set(0, 0);
    e.floating = e.dropThrough = false;
    room.mark = null;
    room.wave(e.cx);
    w.sounds.push('floorSlam');
    w.camera.shake(6 * w.tuning.shakeScale, 18);
    w.fx.ring(e.cx, room.floor - 6, 90, 0.35, '#b48cff');
    w.fx.burst(e.cx, room.floor - 4, 22, '#8ea6bd', 280, 0.6, 620, 3);
    for (const q of [-1, 1]) w.fx.dust(e.cx + q * 22, room.floor, q, 10);
    step(s, 'recover', 'pound');
    return;
  }
  e.vel.x = 0;
  if (s.t >= 0.55) setClip(s, 'recover');
  if (s.t >= P.recover) rest(e, s, V.gap);
}

// ------------------------------------------------------------------ change of phase

function startShift(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom): void {
  if (s.mode === 'grab') w.player.hurtFrames = 1;
  e.immune = true;
  e.vel.set(0, 0);
  e.floating = false;
  e.guard?.reset();
  go(s, 'shift', 'stagger');
  s.from = { x: e.cx, y: e.feetY };
  room.beginShift();
  w.sounds.push('phaseShift');
}

function shift(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom): void {
  const S = V.shift, before = s.t - FIXED_DT, at = (t: number): boolean => s.t >= t && before < t;
  const reach = (x: number, y: number, to: number): void => { // his feet, there by `to`
    const left = Math.max(FIXED_DT, to - s.t + FIXED_DT);
    e.vel.set((x - e.cx) / left, (y - e.feetY) / left);
  };
  e.floating = e.dropThrough = s.t >= S.burst;
  if (s.t < S.burst) { e.vel.set(0, 0); return; }
  if (at(S.burst)) {
    setClip(s, 'burst');
    w.sounds.push('gravityBurst');
    w.camera.shake(5 * w.tuning.shakeScale, 26);
    for (let i = 0; i < 3; i++) w.fx.ring(e.cx, e.cy, 90 + i * 80, 0.45 + i * 0.12, i % 2 ? '#7a4fd8' : '#b48cff');
    w.fx.burst(e.cx, e.cy, 34, '#b48cff', 320, 0.7, 0, 2);
  }
  if (s.t < S.leap) { e.vel.set(0, 0); return; }
  if (s.t < S.ceiling) { setClip(s, 'rise'); reach(room.cx, room.ceil + e.box.h + 6, S.ceiling); return; }
  if (at(S.ceiling)) {
    setClip(s, 'ceiling');
    room.smashCeiling();
    w.sounds.push('steelCrash');
    w.camera.shake(6 * w.tuning.shakeScale, 18);
  }
  if (s.t < S.dive) { e.vel.set(0, 0); return; }
  if (s.t < S.floor) { setClip(s, 'dive'); reach(room.cx, room.floor, S.floor); return; }
  if (at(S.floor)) {
    setClip(s, 'pound');
    room.smashFloor();
    w.sounds.push('steelCrash', 'floorSlam');
    w.camera.shake(8 * w.tuning.shakeScale, 26);
    w.fx.ring(room.cx, room.floor - 6, 200, 0.5, '#b48cff');
  }
  if (s.t < S.floatUp) { e.vel.set(0, 0); return; }
  setClip(s, 'float');
  e.facing = toward(e, w.player.cx);
  reach(room.cx, room.cy + e.box.h / 2, S.end - 0.1);
  if (room.stage !== 'wreck') { if (s.t > S.end) e.vel.set(0, 0); return; }
  e.phase = 1;
  e.immune = false;
  e.dropThrough = true;
  s.gap = 0.5;
  s.goal = { x: room.cx, y: room.cy };
  go(s, 'hover', 'float');
}

// ------------------------------------------------------------------ phase 2

/** His middle never leaves this range while he floats: a sword reaches him everywhere in it. */
export function airRange(e: Enemy, room: BossRoom, margin: number = V.air.edge): { x0: number; x1: number; y0: number; y1: number } {
  const { y0, y1 } = room.free, h = e.box.h / 2, w = e.box.w / 2;
  return { x0: room.x0 + w + margin, x1: room.x1 - w - margin, y0: y0 + h + 14, y1: y1 - h - 14 };
}

function floatTo(e: Enemy, room: BossRoom, x: number, y: number, speed: number, bob = 0): void {
  const r = airRange(e, room), dx = clamp(x, r.x0, r.x1) - e.cx, dy = clamp(y + bob, r.y0, r.y1) - e.cy, d = Math.hypot(dx, dy), v = Math.min(speed, d * 3.2);
  if (d < 0.5) e.vel.set(0, 0); else e.vel.set((dx / d) * v, (dy / d) * v);
}

/** Some way off her, on the side with more room, at another height each time. */
function choosePlace(s: VictorState, w: GameWorld, room: BossRoom): void {
  const p = w.player, side = p.cx > room.cx ? -1 : 1, { y0, y1 } = room.free;
  s.goal = { x: room.cx + side * (30 + room.rand() * V.air.spread), y: y0 + (y1 - y0) * (0.3 + room.rand() * 0.4) };
}

/** For the volley: well away from her, and where the whole ring around him has room. */
function volleyPlace(s: VictorState, w: GameWorld, room: BossRoom): void {
  const side = w.player.cx > room.cx ? -1 : 1, { y0, y1 } = room.free;
  s.goal = { x: room.cx + side * (120 + room.rand() * 70), y: y0 + (y1 - y0) * (0.4 + room.rand() * 0.2) };
}

function phase2(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom): void {
  const p = w.player, bob = Math.sin(s.clipT * 2.4) * 5;
  e.floating = e.dropThrough = true;
  switch (s.mode) {
    case 'hover':
      e.facing = toward(e, p.cx);
      setClip(s, 'float');
      floatTo(e, room, s.goal.x, s.goal.y, V.air.speed, bob);
      if (s.t < s.gap) return;
      go(s, 'debris', 'command');
      room.gather();
      s.next = 0;
      volleyPlace(s, w, room);
      return;
    case 'debris': debris(e, s, w, room, bob); return;
    case 'airDash': airDash(e, s, w, room); return;
    default: choosePlace(s, w, room); s.gap = 0.4; go(s, 'hover', 'float');
  }
}

/** 중력 파편 난사 */
function debris(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom, bob: number): void {
  const D = V.debris;
  e.facing = toward(e, w.player.cx);
  // to his place while they gather; there he stays until the last one is off
  floatTo(e, room, s.goal.x, s.goal.y, D.glide, s.step === 'prepare' ? 0 : bob * 0.5);
  if (s.step === 'prepare') { if (s.t >= D.gather + 0.15) { step(s, 'active'); s.next = 0; } return; }
  if (s.next < room.chunks.length) {
    if (s.t >= s.next * D.every) { room.aimChunk(room.chunks[s.next]); s.next++; setClip(s, 'command'); }
    return void shootPose(s, room);
  }
  shootPose(s, room);
  // the last one has struck: at once the dash (in this wide room a piece flies for over a second; never both at once)
  if (room.chunks.every((c) => c.state === 'scrap')) { go(s, 'airDash', 'airPrep'); w.sounds.push('gravityCharge'); }
}

function shootPose(s: VictorState, room: BossRoom): void {
  if (room.chunks.some((c) => c.state === 'fly' && c.t < 0.05)) { s.clip = 'shoot'; s.clipT = 0; }
}

/** Body of an air dash (he lies in the air: longer than his box, and lower). */
export function airDashRect(e: Enemy): AABB { return { x: e.box.x - 5, y: e.box.y + 22, w: e.box.w + 10, h: e.box.h - 48 }; }

/** 중력 공중 돌진 */
function airDash(e: Enemy, s: VictorState, w: GameWorld, room: BossRoom): void {
  const A = V.airDash, p = w.player;
  if (s.step === 'prepare') {
    e.vel.set(0, 0);
    if (s.t < A.prepare) { e.facing = toward(e, p.cx); return; }
    if (!s.locked) {
      // at her, as far as he himself can get between the spikes: nowhere on a wall is out of his way
      const r = airRange(e, room, A.margin), ax = p.cx - e.cx, ay = clamp(p.cy, r.y0, r.y1) - e.cy, d = Math.hypot(ax, ay) || 1;
      s.locked = true;
      s.aim = { x: ax / d, y: ay / d };
      if (d < 12) s.aim = { x: e.facing, y: 0 };
      const tx = s.aim.x > 1e-4 ? (r.x1 - e.cx) / s.aim.x : s.aim.x < -1e-4 ? (r.x0 - e.cx) / s.aim.x : Infinity;
      const ty = s.aim.y > 1e-4 ? (r.y1 - e.cy) / s.aim.y : s.aim.y < -1e-4 ? (r.y0 - e.cy) / s.aim.y : Infinity;
      const run = Math.max(0, Math.min(tx, ty, 900)); // straight, up to a wall or to where the spikes are near
      s.from = { x: e.cx, y: e.cy };
      s.to = { x: e.cx + s.aim.x * run, y: e.cy + s.aim.y * run };
      e.facing = s.to.x >= e.cx ? 1 : -1;
      setClip(s, 'airPrepHold');
      w.sounds.push('chargeLock');
    }
    if (s.t >= A.prepare + A.lock) { step(s, 'active', 'airDash'); w.sounds.push('airCharge'); }
    return;
  }
  if (s.step === 'active') {
    const dx = s.to.x - e.cx, dy = s.to.y - e.cy, d = Math.hypot(dx, dy), v = Math.min(A.speed, d / FIXED_DT);
    if (!s.hit && overlaps(airDashRect(e), p.box) && w.combatSys.hurtPlayer(V.damage.airDash, e.cx - s.aim.x * 30, { attacker: e, ...room.airKnock(), knockbackX: 210 }) !== 'ignored') { s.hit = true; s.grace = V.grace; }
    if (d < 1 || s.t > 1) {
      e.vel.set(0, 0);
      w.sounds.push('floorSlam');
      w.camera.shake(3 * w.tuning.shakeScale, 12);
      w.fx.ring(e.cx, e.cy, 54, 0.3, '#b48cff');
      const r = airRange(e, room, A.away), { y0, y1 } = room.free;
      s.goal = { x: clamp(e.cx, r.x0, r.x1), y: clamp(e.cy, y0 + (y1 - y0) * 0.35, y0 + (y1 - y0) * 0.62) };
      step(s, 'recover', 'airRecover');
      s.grace = Math.max(s.grace, 0.35);
      return;
    }
    e.vel.set((dx / d) * v, (dy / d) * v);
    return;
  }
  floatTo(e, room, s.goal.x, s.goal.y, A.back);
  if (s.t >= A.recover) { choosePlace(s, w, room); s.gap = V.air.settle; go(s, 'hover', 'float'); }
}

/** Hit areas of his running attack (debug view). */
export function victorHitRects(e: Enemy): AABB[] {
  const s = victorState(e);
  if (s.step !== 'active') return [];
  if (s.mode === 'charge') return [chargeRect(e, s.dir)];
  if (s.mode === 'airDash') return [airDashRect(e)];
  if (s.mode === 'plunge') return [{ x: e.box.x + 2, y: e.box.y + 6, w: e.box.w - 4, h: e.box.h - 6 }];
  return [];
}
