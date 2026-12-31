import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import { overlaps, type AABB } from '../physics/Collision';
import type { Enemy } from './Enemy';

/**
 * AT 구동 방어 시스템 (STAGE 01 명세 26–33): the hangar boss. Logic only (AtBossRenderer draws it from
 * this state; the hitbox is the enemy box, never the sprite).
 *
 * Life: dormant (hanging in the storage rig, cannot be hit) → boot (cutscene: lights, sensors) → drop
 * (detaches, lands) → ready (waits for the director) → fight → (HP 0) the director runs the
 * destruction. Patterns, each telegraphed and followed by an opening:
 *  A slam      arm raised (telegraph), short warning, slam in front, opening.
 *  B charge    crouch + sensor blink, low dash to the arena edge (jump / air dash / platform clears the
 *              low body), stops at a margin from the wall (never pins her), opening.
 *  C shots     aim line on her, a few energy bolts (existing projectile system), opening.
 *  D floor     core glows, floor segments warn, then electrify (never the whole floor; platforms and
 *              walls are always safe), opening.
 *  E overload  phase 2 only: core flickers, the radius is drawn, shockwave, long stun.
 * Phase 2 (HP < 50%): a short shift (sparks, armour damage), slightly shorter gaps and wind-ups, E added.
 */
export type AtMode = 'dormant' | 'boot' | 'drop' | 'ready' | 'idle' | 'move' | 'slam' | 'charge' | 'shots' | 'floor' | 'overload' | 'phaseShift';

export interface FloorZone { x: number; w: number }

export interface AtBossState {
  mode: AtMode;
  /** Seconds in the current mode. */
  t: number;
  /** Step inside a pattern: 'wind' (telegraph) → 'act' → 'open' (counter chance). */
  step: 'wind' | 'act' | 'open';
  phase2: boolean;
  /** Arena (px). */
  x0: number; x1: number; floorY: number;
  /** C: shots fired; aim point (telegraph line). */
  shots: number;
  aim: { x: number; y: number };
  /** D: electrified floor segments. */
  zones: FloorZone[];
  /** D: 'warn' | 'on' (renderer + damage). */
  zoneState: 'none' | 'warn' | 'on';
  /** E: shockwave radius / burst progress 0..1. */
  overloadR: number;
  burst: number;
  /** B: dash direction and whether it already hit her. */
  dir: 1 | -1;
  hit: boolean;
  last: string;
  history: string[];
  /** Seconds of the idle gap left. */
  gap: number;
  /** Boot progress 0..1 (renderer lights). */
  boot: number;
  /** Rig hang offset (px above the floor) while dormant / dropping. */
  hang: number;
  /** Patterns used (tests / balance). */
  used: Record<string, number>;
}

/** Every AT boss pattern hit (slam, charge, shots, floor, overload): 50 (STAGE 01 2차 플레이 피드백;
 * was 16 / 14 / 8 / 12 / 18). Body contact is the spawn's `contactDamage` (40). */
export const AT_PATTERN_DAMAGE = 50;
/** AT boss body contact (STAGE 01 2차 플레이 피드백; was 10). */
export const AT_CONTACT_DAMAGE = 40;

export const AT = {
  hp: 900,
  standH: 176,
  crouchH: 84,
  /** Pattern timings [phase 1, phase 2] in seconds. */
  gap: [1.25, 0.85],
  slam: { wind: [0.85, 0.7], act: 0.14, open: [1.15, 0.95], reach: 190, h: 70, damage: AT_PATTERN_DAMAGE },
  charge: { wind: [0.95, 0.8], speed: 520, open: [1.25, 1.0], margin: 60, damage: AT_PATTERN_DAMAGE },
  shots: { aim: [0.75, 0.6], count: [3, 4], every: [0.42, 0.34], speed: 270, damage: AT_PATTERN_DAMAGE, open: [0.85, 0.7] },
  floor: { glow: [0.9, 0.75], warn: [1.0, 0.85], on: 0.9, segs: 6, count: [2, 3], damage: AT_PATTERN_DAMAGE, open: [0.6, 0.5] },
  overload: { wind: 1.35, radius: 175, burst: 0.28, stun: 2.6, damage: AT_PATTERN_DAMAGE },
  shift: 1.3,
  hang: 96,
} as const;

const STATE = new WeakMap<Enemy, AtBossState>();

export function atBossState(e: Enemy): AtBossState {
  let s = STATE.get(e);
  if (!s) {
    s = {
      mode: 'dormant', t: 0, step: 'wind', phase2: false, x0: 0, x1: 0, floorY: e.feetY, shots: 0, aim: { x: 0, y: 0 },
      zones: [], zoneState: 'none', overloadR: 0, burst: 0, dir: -1, hit: false, last: '', history: [], gap: 0, boot: 0, hang: AT.hang, used: {},
    };
    STATE.set(e, s);
  }
  return s;
}

/** Arena bounds (px) from the director. */
export function setAtArena(e: Enemy, x0: number, x1: number): void {
  const s = atBossState(e);
  s.x0 = x0; s.x1 = x1; s.floorY = e.feetY;
}

/** Back to dormant (respawn before the fight, or a new world). */
export function resetAtBoss(e: Enemy): void {
  STATE.delete(e);
  const s = atBossState(e);
  e.hurtbox.active = false;
  e.noContact = true;
  void s;
}

function setMode(s: AtBossState, m: AtMode): void { s.mode = m; s.t = 0; s.step = 'wind'; }

/** Cutscene: the director starts the boot. */
export function bootAtBoss(e: Enemy): void { const s = atBossState(e); if (s.mode === 'dormant') setMode(s, 'boot'); }
/** Cutscene over: the fight starts. */
export function startAtFight(e: Enemy): void {
  const s = atBossState(e);
  e.hurtbox.active = true;
  e.noContact = false;
  setMode(s, 'idle');
  s.gap = 0.6;
}

const P = (s: AtBossState, v: readonly [number, number] | readonly number[]): number => (s.phase2 ? v[1] : v[0]);

function setHeight(e: Enemy, h: number): void {
  const feet = e.feetY;
  e.box.h = h;
  e.box.y = feet - h;
}

/** Core position (px): the shots and the overload start here. */
export function atCore(e: Enemy): { x: number; y: number } {
  return { x: e.cx + e.facing * 6, y: e.box.y + Math.min(62, e.box.h * 0.4) };
}

/** Damaging rects of the current pattern (debug renderer, tests). */
export function atBossHitRects(e: Enemy): AABB[] {
  const s = atBossState(e);
  if (s.mode === 'slam' && s.step === 'act') {
    const f = e.facing;
    const x = f > 0 ? e.cx + 30 : e.cx - 30 - AT.slam.reach;
    return [{ x, y: s.floorY - AT.slam.h, w: AT.slam.reach, h: AT.slam.h }];
  }
  if (s.mode === 'charge' && s.step === 'act') return [{ ...e.box }];
  return [];
}

function pick(e: Enemy, w: GameWorld, s: AtBossState): AtMode {
  const p = w.player;
  const dist = Math.abs(p.cx - e.cx);
  const opts: [AtMode, number][] = [
    ['slam', dist < 260 ? 3 : 0.3],
    ['charge', dist > 200 ? 2 : 1],
    ['shots', dist > 160 ? 2 : 1],
    ['floor', 1.6],
  ];
  if (s.phase2) {
    // the phase-2 signature: first after the shift, then never more than 5 patterns apart
    if (!s.used.overload || !s.history.slice(-5).includes('overload')) return 'overload';
    opts.push(['overload', s.history.slice(-3).includes('overload') ? 0 : 1.6]);
  }
  for (const o of opts) {
    if (o[0] === s.last) o[1] *= 0.15; // rarely the same twice
  }
  const total = opts.reduce((a, o) => a + o[1], 0);
  let r = Math.random() * total;
  for (const [m, wgt] of opts) { if ((r -= wgt) <= 0) return m; }
  return 'shots';
}

function begin(e: Enemy, w: GameWorld, s: AtBossState, m: AtMode): void {
  setMode(s, m);
  s.last = m;
  s.history.push(m);
  if (s.history.length > 8) s.history.shift();
  s.used[m] = (s.used[m] ?? 0) + 1;
  s.hit = false;
  s.shots = 0;
  const p = w.player;
  e.facing = p.cx >= e.cx ? 1 : -1;
  if (m === 'slam') w.sounds.push('bossWindup');
  if (m === 'charge') { s.dir = e.facing; w.sounds.push('bossWindup'); }
  if (m === 'shots') { s.aim = { x: p.cx, y: p.cy }; w.sounds.push('turretAim'); }
  if (m === 'floor') { s.zones = []; s.zoneState = 'none'; w.sounds.push('bossCharge'); }
  if (m === 'overload') { s.overloadR = AT.overload.radius; s.burst = 0; w.sounds.push('bossOverload'); }
}

/** Floor segments for D: always includes hers (she has to move), never all of them. */
function chooseZones(w: GameWorld, s: AtBossState): FloorZone[] {
  const n = AT.floor.segs, segW = (s.x1 - s.x0) / n;
  const mine = Math.max(0, Math.min(n - 1, Math.floor((w.player.cx - s.x0) / segW)));
  const want = P(s, AT.floor.count);
  const picked = new Set<number>([mine]);
  let guard = 0;
  while (picked.size < want && guard++ < 50) {
    const k = Math.floor(Math.random() * n);
    // keep at least one safe segment next to hers so a step away always works
    if (Math.abs(k - mine) === 1 && [...picked].some((j) => Math.abs(j - mine) === 1)) continue;
    picked.add(k);
  }
  return [...picked].sort((a, b) => a - b).map((k) => ({ x: s.x0 + k * segW + 2, w: segW - 4 }));
}

export function updateAtBoss(e: Enemy, w: GameWorld): void {
  const s = atBossState(e);
  const dt = FIXED_DT, p = w.player;
  s.t += dt;
  e.vel.x = 0;
  switch (s.mode) {
    case 'dormant':
      e.hurtbox.active = false; e.noContact = true; e.floating = true; e.vel.y = 0;
      return;
    case 'boot':
      e.hurtbox.active = false; e.noContact = true; e.floating = true; e.vel.y = 0;
      s.boot = Math.min(1, s.t / 1.6);
      if (s.t >= 1.9) { setMode(s, 'drop'); e.floating = false; }
      return;
    case 'drop':
      e.floating = false;
      s.hang = Math.max(0, s.hang - 600 * dt);
      if (s.hang <= 0 && s.t > 0.25) { setMode(s, 'ready'); w.sounds.push('bossArm'); w.camera.shake(4 * w.tuning.shakeScale, 16); }
      return;
    case 'ready':
      e.facing = p.cx >= e.cx ? 1 : -1;
      return;
    default:
      break;
  }
  // phase 2 (HP < 50 %): a short shift, then the same patterns a little faster plus the overload
  if (!s.phase2 && e.hp <= e.def.hp / 2 && s.mode !== 'charge' && s.mode !== 'overload') {
    s.phase2 = true;
    s.zones = []; s.zoneState = 'none';
    setHeight(e, AT.standH);
    setMode(s, 'phaseShift');
    w.sounds.push('bossOverload');
    w.camera.shake(3 * w.tuning.shakeScale, 20);
    w.events.push({ type: 'bossPhase', phase: 2 });
  }
  switch (s.mode) {
    case 'phaseShift':
      if (s.t >= AT.shift) { setMode(s, 'idle'); s.gap = 0.5; }
      break;
    case 'idle': {
      e.facing = p.cx >= e.cx ? 1 : -1;
      s.gap -= dt;
      if (s.gap > 0) break;
      const m = pick(e, w, s);
      // slam needs her close: walk in first
      if (m === 'slam' && Math.abs(p.cx - e.cx) > 230) { setMode(s, 'move'); break; }
      begin(e, w, s, m);
      break;
    }
    case 'move': {
      e.facing = p.cx >= e.cx ? 1 : -1;
      const want = p.cx - e.facing * 150;
      if (Math.abs(want - e.cx) > 8) e.vel.x = Math.sign(want - e.cx) * 110;
      if (Math.abs(want - e.cx) <= 8 || s.t > 1.1) begin(e, w, s, Math.abs(p.cx - e.cx) < 260 ? 'slam' : 'shots');
      break;
    }
    case 'slam': {
      if (s.step === 'wind' && s.t >= P(s, AT.slam.wind)) { s.step = 'act'; s.t = 0; }
      else if (s.step === 'act') {
        if (!s.hit) for (const r of atBossHitRects(e)) {
          if (overlaps(r, p.box)) { s.hit = true; w.combatSys.hurtPlayer(AT.slam.damage, e.cx, { attacker: e, knockbackX: 260, knockbackY: -260 }); }
        }
        if (s.t >= AT.slam.act) {
          s.step = 'open'; s.t = 0;
          w.sounds.push('bossArm');
          w.camera.shake(4 * w.tuning.shakeScale, 12);
          const x = e.cx + e.facing * (30 + AT.slam.reach * 0.6);
          w.fx.burst(x, s.floorY - 4, 18, '#9fb0c0', 200, 0.45, 500, 2);
        }
      } else if (s.step === 'open' && s.t >= P(s, AT.slam.open)) { setMode(s, 'idle'); s.gap = P(s, AT.gap); }
      break;
    }
    case 'charge': {
      if (s.step === 'wind') {
        setHeight(e, AT.crouchH);
        if (s.t >= P(s, AT.charge.wind)) { s.step = 'act'; s.t = 0; w.sounds.push('bossCharge'); }
      } else if (s.step === 'act') {
        const stopX = s.dir > 0 ? s.x1 - AT.charge.margin - e.box.w / 2 : s.x0 + AT.charge.margin + e.box.w / 2;
        const left = (stopX - e.cx) * s.dir;
        if (!s.hit && overlaps(e.box, p.box)) {
          s.hit = true;
          w.combatSys.hurtPlayer(AT.charge.damage, e.cx, { attacker: e, knockbackX: 220, knockbackY: -420 });
        }
        if (left <= 0 || s.t > 3) {
          s.step = 'open'; s.t = 0;
          w.camera.shake(3 * w.tuning.shakeScale, 10);
          w.sounds.push('bossArm');
        } else e.vel.x = s.dir * Math.min(AT.charge.speed, left / dt);
      } else {
        if (s.t > 0.25) setHeight(e, AT.standH);
        if (s.t >= P(s, AT.charge.open)) { setHeight(e, AT.standH); setMode(s, 'idle'); s.gap = P(s, AT.gap); }
      }
      break;
    }
    case 'shots': {
      const c = atCore(e);
      if (s.step === 'wind') {
        // the aim line follows her during the telegraph
        s.aim = { x: p.cx, y: p.cy };
        e.facing = p.cx >= e.cx ? 1 : -1;
        if (s.t >= P(s, AT.shots.aim)) { s.step = 'act'; s.t = P(s, AT.shots.every); }
      } else if (s.step === 'act') {
        // keep tracking between shots (each shot goes where the line points at that moment)
        s.aim.x += (p.cx - s.aim.x) * 0.08; s.aim.y += (p.cy - s.aim.y) * 0.08;
        if (s.t >= P(s, AT.shots.every)) {
          s.t = 0;
          const dx = s.aim.x - c.x, dy = s.aim.y - c.y, l = Math.hypot(dx, dy) || 1;
          w.combatSys.spawnEnemyProjectile(e, 'energy', c.x, c.y, (dx / l) * AT.shots.speed, (dy / l) * AT.shots.speed, AT.shots.damage, 6, 3);
          w.sounds.push('bossShot');
          if (++s.shots >= P(s, AT.shots.count)) { s.step = 'open'; s.t = 0; }
        }
      } else if (s.t >= P(s, AT.shots.open)) { setMode(s, 'idle'); s.gap = P(s, AT.gap); }
      break;
    }
    case 'floor': {
      const glow = P(s, AT.floor.glow), warn = P(s, AT.floor.warn);
      if (s.step === 'wind') {
        if (s.t >= glow && s.zoneState === 'none') { s.zones = chooseZones(w, s); s.zoneState = 'warn'; w.sounds.push('electricWarn'); }
        if (s.t >= glow + warn) { s.step = 'act'; s.t = 0; s.zoneState = 'on'; w.sounds.push('electric'); }
      } else if (s.step === 'act') {
        if (!p.dead && p.grounded && Math.abs(p.feetY - s.floorY) < 2) {
          for (const z of s.zones) {
            if (p.box.x + p.box.w > z.x && p.box.x < z.x + z.w) {
              const dir = p.cx < z.x + z.w / 2 ? -1 : 1;
              w.combatSys.hurtPlayer(AT.floor.damage, p.cx - dir * 10, { flow: 'all', knockbackX: 160, knockbackY: -320 });
            }
          }
        }
        if (s.t >= AT.floor.on) { s.step = 'open'; s.t = 0; s.zoneState = 'none'; s.zones = []; }
      } else if (s.t >= P(s, AT.floor.open)) { setMode(s, 'idle'); s.gap = P(s, AT.gap); }
      break;
    }
    case 'overload': {
      const o = AT.overload;
      if (s.step === 'wind') {
        if (s.t >= o.wind) { s.step = 'act'; s.t = 0; s.burst = 0; w.sounds.push('bossShock'); w.camera.shake(5 * w.tuning.shakeScale, 18); }
      } else if (s.step === 'act') {
        s.burst = Math.min(1, s.t / o.burst);
        const c = atCore(e);
        if (!s.hit && Math.hypot(p.cx - c.x, p.cy - c.y) < o.radius * s.burst + 10) {
          s.hit = true;
          w.combatSys.hurtPlayer(o.damage, c.x, { attacker: e, flow: 'all', knockbackX: 300, knockbackY: -300 });
        }
        if (s.t >= o.burst) { s.step = 'open'; s.t = 0; }
      } else if (s.t >= o.stun) { setMode(s, 'idle'); s.gap = P(s, AT.gap); }
      break;
    }
    default:
      break;
  }
}

/** Everything the boss has going stops (defeat): patterns, floor electricity, height. */
export function haltAtBoss(e: Enemy): void {
  const s = atBossState(e);
  s.zones = []; s.zoneState = 'none'; s.burst = 0;
  setHeight(e, AT.standH);
  setMode(s, 'idle');
  s.gap = 999;
}
