import port from '../../assets/characters/stage02/people.json';
import robots from '../../assets/characters/stage03/robots.json';
import failures from '../../assets/characters/stage04/failures.json';
import type { GameWorld } from '../core/GameWorld';
import type { AttackData } from '../combat/AttackData';
import type { AABB } from '../physics/Collision';
import { FIXED_DT } from '../core/GameTime';
import { ENEMY_SCALE } from '../config/CharacterScale';
import type { Enemy } from './Enemy';
import type { EnemyDef } from './EnemyDefs';

/**
 * Dismemberment of an enemy killed by a blade (sword attacks and the wire spin slash).
 * The pieces are pure visuals with their own small terrain boxes: they never collide with actors and
 * nothing in combat, AI or zone clearing reads them (the enemy itself stays `down` as before).
 * No DOM here; EnemyRenderer draws the pieces.
 */
/** The harbour soldiers' parts are cels of their own (scripts/build_stage02_people.py), one layout per role. */
type PortLayout = keyof typeof port;
/** The AT machines come apart the same way (scripts/build_stage03_robots.py), whatever destroys them. */
export type RobotLayout = keyof typeof robots;
/** The failed subjects of the laboratory (scripts/build_stage04_failures.py). */
export type FailureLayout = keyof typeof failures;
export type SeverLayout = 'doctor' | 'guard' | 'guardElite' | 'figure' | 'flyer' | PortLayout | RobotLayout | FailureLayout;
export type PartName = 'head' | 'torso' | 'armB' | 'armF' | 'legB' | 'legF';

export interface PartShape {
  name: PartName;
  /** Bounds in the layout's own units: feet centre = (0, 0), facing right. */
  x0: number; y0: number; x1: number; y1: number;
  /** How it comes to rest: tall parts lie on their side, wide ones flat, 'roll' keeps any angle. */
  rest: 'side' | 'flat' | 'roll';
}

export interface SeveredPiece {
  shape: PartShape;
  box: AABB;
  prevX: number; prevY: number; prevAngle: number;
  vx: number; vy: number;
  /** World angle (rad) and its speed (rad/s). */
  angle: number; spin: number;
  grounded: boolean;
}

export interface Severed {
  layout: SeverLayout;
  facing: 1 | -1;
  /** Layout units -> world px. */
  scale: number;
  /** Ticks since the cut (hitstop excluded). */
  ticks: number;
  /** Sparks instead of blood. */
  machine?: boolean;
  /** In drawing order. */
  pieces: SeveredPiece[];
}

const part = (name: PartName, x0: number, y0: number, x1: number, y1: number, rest: PartShape['rest'] = 'side'): PartShape =>
  ({ name, x0, y0, x1, y1, rest });

const SHEETS = { ...port, ...robots, ...failures };
const portParts = (role: PortLayout | RobotLayout | FailureLayout): PartShape[] =>
  (Object.entries(SHEETS[role].parts) as [PartName, { box: number[] }][]).map(([name, { box: [x0, y0, x1, y1] }]) => part(name, x0, y0, x1, y1, name === 'head' ? 'roll' : 'side'));

/** Part bounds. The guard layouts are the opaque bounds of each cut of the 'hit' cel (rendering/SeveredSprites). */
export const SEVER_PARTS: Record<SeverLayout, PartShape[]> = {
  // beheaded only: the body keeps its own collapse animation, without the head (FacilityPeople)
  doctor: [part('head', -20, -88, 5, -65, 'roll')],
  guard: [
    part('armF', 7, -64, 24, -46), part('legF', 3, -31, 21, 0), part('torso', -15, -65, 15, -31),
    part('legB', -16, -31, 3, 0), part('head', -21, -88, 7, -65, 'roll'), part('armB', -32, -65, -9, -31),
  ],
  guardElite: [
    part('armF', 8, -70, 24, -49), part('legF', 3, -37, 23, 0), part('torso', -16, -71, 16, -37),
    part('legB', -18, -37, 3, 0), part('head', -21, -95, 5, -70, 'roll'), part('armB', -33, -75, -7, -36),
  ],
  figure: [
    part('armF', 4, -38, 7, -21), part('legF', 1, -20, 5, 0), part('torso', -5, -38, 5, -19),
    part('legB', -5, -20, -1, 0), part('head', -5, -50, 5, -38, 'roll'), part('armB', -8, -38, -5, -21),
  ],
  flyer: [
    part('armF', 4, -12, 12, -8, 'flat'), part('torso', -7, -10, 7, -4, 'flat'), part('head', -7, -16, 7, -10, 'flat'), part('armB', -12, -12, -4, -8, 'flat'),
  ],
  portMelee: portParts('portMelee'), portRifle: portParts('portRifle'), portShotgun: portParts('portShotgun'), portBomber: portParts('portBomber'), portDiver: portParts('portDiver'),
  atFlyer: portParts('atFlyer'), atShield: portParts('atShield'), atCrusher: portParts('atCrusher'), atTurret: portParts('atTurret'),
  bioWalker: portParts('bioWalker'), bioCrawler: portParts('bioCrawler'), bioShell: portParts('bioShell'), bioSpitter: portParts('bioSpitter'), bioLurker: portParts('bioLurker'),
};

/** Launch of each part: forward (along the blow) and vertical speed px/s, spin rad/s. */
const LAUNCH: Record<PartName, { along: number; up: number; spin: number }> = {
  head: { along: 135, up: -370, spin: 11 },
  torso: { along: 45, up: -170, spin: 4 },
  armB: { along: -95, up: -270, spin: -13 },
  armF: { along: 235, up: -290, spin: 15 },
  legB: { along: -70, up: -130, spin: -5 },
  legF: { along: 200, up: -150, spin: 7 },
};
/** Heavy cuts (charge, dash) throw the parts farther. */
const HEAVY = 1.3;
/** Random spread of every launch value (± fraction). */
const SPREAD = 0.25;
const BOUNCE = 0.32;
const BOUNCE_MIN = 90;
const GROUND_FRICTION = 620;
const MAX_FALL = 600;
/** Blood: airborne parts drip for this many ticks. */
const BLEED_TICKS = 34;
const SPARKS = ['#ffe9a8', '#ff9d3c', '#6b6f7c'];
export const BLOOD = ['#8e1230', '#c81e46', '#5e0c22'];

/** Which cut layout an enemy uses; null = never dismembered (bosses, turrets, training targets, the chief). */
export function severLayout(d: EnemyDef): SeverLayout | null {
  if (d.kind === 'doctor') return 'doctor';
  if (d.kind === 'guardElite') return 'guardElite';
  if (d.guard) return 'guard';
  if (d.port) return d.kind as PortLayout;
  if (d.failure) return d.kind as FailureLayout;
  if (d.robot) return null; // machines break up on any defeat (`breakApart`)
  if (!d.ai || d.boss || d.turret || d.story || d.stationary) return null;
  return d.flying ? 'flyer' : 'figure';
}

/** Blade hits: every sword attack and the wire spin slash. */
export const isBlade = (a: AttackData): boolean => a.weapon === 'sword' || a.id === 'wireSpin';

/** Cuts a freshly defeated enemy apart; the parts start exactly where the body had them. */
export function sever(e: Enemy, w: GameWorld, a: AttackData, dir: number): void {
  const layout = e.spawn.variant === 'diver' ? 'portDiver' : severLayout(e.def);
  if (layout) cut(e, w, layout, a.kind === 'charge' || a.kind === 'dash' ? HEAVY : 1, dir);
}

/** A machine is destroyed: its parts fly off with sparks. */
export function breakApart(e: Enemy, w: GameWorld, dir: number): void { cut(e, w, e.def.kind as RobotLayout, 1, dir); }

function cut(e: Enemy, w: GameWorld, layout: SeverLayout, force: number, dir: number): void {
  const scale = e.sizeScale * (layout === 'figure' ? ENEMY_SCALE * (e.def.elite ? 1.2 : 1) : layout === 'flyer' ? ENEMY_SCALE : 1);
  const vary = (v: number) => v * (1 + (w.fx.rand() * 2 - 1) * SPREAD);
  const pieces = SEVER_PARTS[layout].map((shape): SeveredPiece => {
    const pw = (shape.x1 - shape.x0) * scale, ph = (shape.y1 - shape.y0) * scale;
    // lying long parts rest on their thin side
    const side = Math.max(4, Math.round((shape.rest === 'side' ? pw : Math.min(pw, ph)) - 2));
    const cx = e.cx + e.facing * ((shape.x0 + shape.x1) / 2) * scale;
    const cy = e.feetY + ((shape.y0 + shape.y1) / 2) * scale;
    // start inside the body (free space) and sweep out, so no part begins inside a wall
    const box = { x: e.cx - side / 2, y: Math.min(Math.max(cy - side / 2, e.box.y), e.feetY - side), w: side, h: side };
    w.collision.moveX(box, cx - e.cx);
    w.collision.moveY(box, cy - side / 2 - box.y);
    const l = LAUNCH[shape.name];
    // `along` is written for a blow from behind the back arm; mirrored when the blow comes from the front
    const back = shape.name === 'armB' || shape.name === 'legB';
    const front = shape.name === 'armF' || shape.name === 'legF';
    const lead = e.facing === dir || !(back || front) ? l : LAUNCH[(back ? shape.name.replace('B', 'F') : shape.name.replace('F', 'B')) as PartName];
    return {
      shape, box, prevX: box.x, prevY: box.y, prevAngle: 0,
      vx: dir * vary(lead.along) * force, vy: vary(lead.up) * force,
      angle: 0, spin: dir * vary(lead.spin), grounded: false,
    };
  });
  const machine = !!e.def.robot;
  e.severed = { layout, facing: e.facing, scale, ticks: 0, pieces, machine };
  if (machine) { for (const [color, n] of [['#fff1c2', 16], ['#ffa53d', 18], ['#5a6070', 12]] as const) w.fx.burst(e.cx, e.cy, n, color, 260, 0.55, 420, color === '#fff1c2' ? 1 : 2); w.fx.ring(e.cx, e.cy, 44, 0.25, '#ffc46a'); return; }
  for (const color of BLOOD) w.fx.burst(e.cx, layout === 'doctor' ? e.box.y + e.box.h * 0.25 : e.cy - e.box.h * 0.15, 10, color, 230, 0.42, 520, color === BLOOD[1] ? 2 : 3);
}

/** The beheaded doctor as a continued save finds him: the head already lies on the floor beside the body. */
export function restSevered(e: Enemy, w: GameWorld, dx: number): void {
  const layout = severLayout(e.def);
  if (!layout) return;
  const pieces = SEVER_PARTS[layout].map((shape): SeveredPiece => {
    const side = Math.round((shape.y1 - shape.y0) * e.sizeScale - 2);
    const box = { x: e.cx - side / 2, y: e.feetY - side, w: side, h: side };
    w.collision.moveX(box, dx);
    return { shape, box, prevX: box.x, prevY: box.y, prevAngle: 2, vx: 0, vy: 0, angle: 2, spin: 0, grounded: true };
  });
  e.severed = { layout, facing: e.facing, scale: e.sizeScale, ticks: 1000, pieces };
}

/** Start-of-tick snapshot for render interpolation (also through hitstop). */
export function snapshotSevered(s: Severed): void {
  for (const p of s.pieces) { p.prevX = p.box.x; p.prevY = p.box.y; p.prevAngle = p.angle; }
}

export function updateSevered(s: Severed, w: GameWorld): void {
  const dt = FIXED_DT;
  s.ticks++;
  s.pieces.forEach((p, i) => {
    if (p.box.y > w.stage.killY) return; // fell into a pit
    p.vy = Math.min(p.vy + w.tuning.gravity * dt, MAX_FALL);
    if (p.vx !== 0 && w.collision.moveX(p.box, p.vx * dt).hit) p.vx *= -BOUNCE;
    const hit = w.collision.moveY(p.box, p.vy * dt).hit;
    if (hit) {
      const landed = p.vy > 0;
      if (landed && p.vy > BOUNCE_MIN) {
        if (s.ticks < 90) w.fx.burst(p.box.x + p.box.w / 2, p.box.y + p.box.h, 3, s.machine ? '#ffb45a' : BLOOD[0], 70, 0.3, 500, 2);
        p.vy *= -BOUNCE; p.spin *= 0.5; p.vx *= 0.7;
      } else p.vy = 0;
      p.grounded = landed && p.vy === 0;
    } else p.grounded = false;
    if (p.grounded) {
      const d = GROUND_FRICTION * dt;
      p.vx = Math.abs(p.vx) <= d ? 0 : p.vx - Math.sign(p.vx) * d;
      if (p.shape.rest !== 'roll') { // tip over onto the nearest resting side
        const q = p.shape.rest === 'side' ? Math.PI / 2 : 0;
        const n = Math.round((p.angle - q) / Math.PI) * Math.PI + q;
        p.angle += (n - p.angle) * 0.3;
      } else p.angle += (p.vx / (p.box.w / 2)) * dt;
    } else {
      p.angle += p.spin * dt;
      if (s.ticks < BLEED_TICKS && (s.ticks + i) % 2 === 0) {
        w.fx.particles.push({
          x: p.box.x + p.box.w / 2, y: p.box.y + p.box.h / 2, vx: p.vx * 0.25, vy: p.vy * 0.2,
          life: 0.35, maxLife: 0.35, color: (s.machine ? SPARKS : BLOOD)[(s.ticks + i) % 3], size: 2, gravity: 620,
        });
      }
    }
  });
}
