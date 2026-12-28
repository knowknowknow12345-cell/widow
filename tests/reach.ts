import { DEFAULT_TUNING, type Tuning } from '../src/config/Tuning';
import { InputState, type Action } from '../src/core/Actions';
import { buildDashAttack } from '../src/combat/AttackData';
import { FIXED_DT } from '../src/core/GameTime';
import { SPIKE_INSET, type GimmickSpec, type Rect, type SpikesSpec } from '../src/gimmicks/GimmickData';
import { spikeHitRect } from '../src/gimmicks/Spikes';
import { CollisionWorld, overlaps, type Solid } from '../src/physics/Collision';
import { MovementController } from '../src/player/MovementController';
import { Player } from '../src/player/Player';
import { isCeilingMove, isWallMove } from '../src/player/PlayerState';

/**
 * State-space search with the real movement controller: everything the heroine can reach in a piece of a
 * stage WITHOUT the wire (STAGE 02 명세 48: a wire-mandatory place must not be passable by jumps, dashes,
 * air dashes, dash attacks, wall kicks or climbing). It expands every sensible input every few ticks and
 * remembers which states (place, speed, mode) it has seen, so it finds combinations nobody would think of.
 *
 * The dash attack is part of it: X during an air dash rushes on at dash speed without losing height
 * (combat layer), the longest level move without the wire. Its frames are replayed here (`rush`).
 */
export interface ReachStage { solids: Solid[]; spikes: SpikesSpec[]; currents?: { rect: Rect; vx: number; vy: number }[]; water?: { rect: Rect; level: number }[] }
export interface ReachResult {
  ok: boolean;
  /** Expanded states. */
  nodes: number;
  /** Farthest body centre to the right / left and highest / lowest feet among living states. */
  right: number; left: number; top: number; bottom: number;
  /** Inputs that lead there (ticks per entry), when `ok`. */
  path: { held: Action[]; pressed: Action[]; n: number }[];
  /** The search hit `maxNodes` before it was done: not a proof. */
  cut: boolean;
}

interface Node { s: Snap; from: number; act: Act | null }
interface Act { held: Action[]; pressed: Action[] }

type Snap = ReturnType<typeof snap>;

function snap(p: Player, rush: number, rushDir: number) {
  return {
    x: p.box.x, y: p.box.y, h: p.box.h, vx: p.vel.x, vy: p.vel.y, facing: p.facing, move: p.move, moveFrames: p.moveFrames,
    grounded: p.grounded, was: p.wasGrounded, wallDir: p.wallDir, wallNear: p.wallNear, ceil: p.ceilingTouch, crouch: p.crouching,
    ad: p.airDashesLeft, coyote: p.coyote, jb: p.jumpBuffer, db: p.dashBuffer, df: p.dashFrames, adj: p.airDashFromDashJump, dau: p.dashAttackUsed,
    dd: p.dashDir, dj: p.dashJump, lock: p.wallJumpLock, armed: p.wallJumpArmed, jca: p.jumpCutArmed, drop: p.dropThrough,
    fvx: p.forceVelX, hover: p.rushHover, cling: p.clingDir, corner: p.corner ? { ...p.corner, from: { ...p.corner.from }, target: { ...p.corner.target } } : null,
    al: p.actionLock, swim: p.swimming, sub: p.submerged, surf: p.waterSurface, wexit: p.waterExit, wdw: p.waterDashWait, sm: p.speedMul,
    nx: p.surfaceNormal.x, ny: p.surfaceNormal.y, rush, rushDir,
  };
}

function restore(p: Player, s: Snap): void {
  p.box.x = s.x; p.box.y = s.y; p.box.h = s.h; p.vel.set(s.vx, s.vy); p.facing = s.facing; p.move = s.move; p.moveFrames = s.moveFrames;
  p.grounded = s.grounded; p.wasGrounded = s.was; p.wallDir = s.wallDir; p.wallNear = s.wallNear; p.ceilingTouch = s.ceil; p.crouching = s.crouch;
  p.airDashesLeft = s.ad; p.coyote = s.coyote; p.jumpBuffer = s.jb; p.dashBuffer = s.db; p.dashFrames = s.df; p.airDashFromDashJump = s.adj; p.dashAttackUsed = s.dau;
  p.dashDir = s.dd; p.dashJump = s.dj; p.wallJumpLock = s.lock; p.wallJumpArmed = s.armed; p.jumpCutArmed = s.jca; p.dropThrough = s.drop;
  p.forceVelX = s.fvx; p.rushHover = s.hover; p.clingDir = s.cling; p.corner = s.corner ? { ...s.corner, from: { ...s.corner.from }, target: { ...s.corner.target } } : null;
  p.actionLock = s.al; p.swimming = s.swim; p.submerged = s.sub; p.waterSurface = s.surf; p.waterExit = s.wexit; p.waterDashWait = s.wdw; p.speedMul = s.sm;
  p.surfaceNormal.set(s.nx, s.ny); p.extVel.set(0, 0); p.extForce.set(0, 0);
}

/** Only what lies near the area (the collision queries get cheap). */
export function cropStage(solids: Solid[], gimmicks: GimmickSpec[], area: Rect): ReachStage {
  const inArea = (r: Rect): boolean => overlaps(r, area);
  return {
    solids: solids.filter(inArea).map((s) => ({ ...s })),
    spikes: gimmicks.filter((g): g is SpikesSpec => g.kind === 'spikes' && inArea(g.rect)),
    currents: gimmicks.flatMap((g) => (g.kind === 'current' && inArea(g.rect) ? [{ rect: g.rect, vx: g.vx, vy: g.vy }] : [])),
    water: gimmicks.flatMap((g) => (g.kind === 'water' ? g.rects.filter(inArea).map((rect) => ({ rect, level: g.level })) : [])),
  };
}

export interface ReachOptions {
  /** Ceiling hanging unlocked (it comes with the wire). */
  ceiling?: boolean;
  /** AT part REVERSE worn: a running dash can be turned (default on: the most she can do). */
  reverse?: boolean;
  /** Ticks per input. */
  step?: number;
  maxNodes?: number;
  /** She stays inside this area (leaving it ends a branch). */
  area: Rect;
  /** Wire allowed? Never here: this search is the proof that it is needed. */
  tuning?: Tuning;
  /** Coarser / finer memory of seen places (px). */
  cell?: number;
}

const inside = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

export function reach(stage: ReachStage, starts: { x: number; feet: number }[], goal: (p: Player) => boolean, o: ReachOptions): ReachResult {
  const t = o.tuning ?? DEFAULT_TUNING, N = o.step ?? 3, cell = o.cell ?? 6, maxNodes = o.maxNodes ?? 3_000_000;
  const p = new Player(), world = new CollisionWorld(stage.solids);
  const mv = new MovementController(p, world, t);
  mv.flags = { infiniteAirDash: false, ceilingCling: !!o.ceiling };
  const turns = o.reverse ?? true;
  mv.canTurnDash = () => turns;
  const hits = stage.spikes.map((s) => spikeHitRect(s));
  const water = stage.water ?? [], currents = stage.currents ?? [];
  const surfaceAt = (x: number, y: number): number | null => { for (const w of water) if (y >= w.level && inside(w.rect, x, y)) return Math.max(w.level, w.rect.y); return null; };
  // the dash attack of the needle: the longest rush without a stiff end
  const atkAir = buildDashAttack('needle', t, t.airDashSpeed, true), atkGround = buildDashAttack('needle', t, t.dashSpeed, false);
  const rushFrames = atkAir.startup + atkAir.active, rushTotal = rushFrames + atkAir.recovery;
  let rush = 0, rushDir = 1, rushSpeed = t.airDashSpeed;

  const res: ReachResult = { ok: false, nodes: 0, right: -Infinity, left: Infinity, top: Infinity, bottom: -Infinity, path: [], cut: false };
  const nodes: Node[] = [];
  const seen = new Set<string>();

  const updateWater = (): void => {
    if (!water.length) return;
    const s = surfaceAt(p.cx, p.cy);
    p.waterSurface = s; p.swimming = s !== null; p.submerged = surfaceAt(p.cx, p.box.y + 14) !== null;
  };

  /** One tick; false = dead or outside. */
  const tick = (held: Action[], pressed: Action[]): boolean => {
    const px = p.box.x, py = p.box.y;
    const stuck = isWallMove(p.move) || isCeilingMove(p.move) || p.move === 'corner';
    if (currents.length && !stuck && p.swimming) for (const c of currents) if (inside(c.rect, p.cx, p.cy)) { if (c.vx) world.moveX(p.box, c.vx * FIXED_DT); if (c.vy) world.moveY(p.box, c.vy * FIXED_DT); }
    updateWater();
    mv.update(InputState.of({ held, pressed }));
    // combat layer, dash attack only (CombatController.start / stepAttack / applyRush)
    if (rush > 0) {
      rush++;
      if (rush <= rushFrames) { p.forceVelX = rushDir * rushSpeed; p.vel.x = p.forceVelX; p.rushHover = !p.grounded; if (!p.grounded) p.vel.y = 0; }
      else p.forceVelX = null;
      p.actionLock = rush < rushTotal;
      if (rush >= rushTotal) { rush = 0; p.actionLock = false; }
    }
    if (rush === 0 && pressed.includes('attack') && (p.move === 'dash' || p.move === 'airDash' || p.move === 'ceilingDash') && !p.dashAttackUsed) {
      rushDir = p.dashDir;
      rushSpeed = p.move !== 'dash' ? (p.swimming ? t.waterDashSpeed : t.airDashSpeed) : (atkGround.lunge ?? t.dashSpeed);
      p.dashAttackUsed = true;
      mv.endDashForAttack();
      rush = 1;
      p.forceVelX = rushDir * rushSpeed; p.vel.x = p.forceVelX; p.rushHover = !p.grounded;
      if (!p.grounded) p.vel.y = 0;
      p.actionLock = true;
    }
    updateWater();
    // spikes along the path of the tick
    const dx = p.box.x - px, dy = p.box.y - py, k = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
    for (let i = 1; i <= k; i++) {
      const b = { x: px + (dx * i) / k, y: py + (dy * i) / k, w: p.box.w, h: p.box.h };
      for (const h of hits) if (overlaps(h, b)) return false;
    }
    return inside(o.area, p.cx, p.cy);
  };

  const key = (): string => {
    const b = p.box;
    return `${Math.round(b.x / cell)},${Math.round(b.y / cell)},${Math.round(p.vel.y / 90)},${Math.round(p.vel.x / 150)},${p.move},${p.airDashesLeft}${p.dashJump ? 1 : 0}${p.jumpCutArmed ? 1 : 0}${p.wallJumpArmed ? 1 : 0}${p.dashAttackUsed ? 1 : 0}${p.coyote > 0 ? 1 : 0},${p.dashFrames >> 2},${rush >> 2},${p.waterDashWait >> 3},${p.facing},${p.corner ? p.corner.frame >> 1 : 0}`;
  };

  const push = (from: number, act: Act | null): boolean => {
    const k = key();
    if (seen.has(k)) return false;
    seen.add(k);
    nodes.push({ s: snap(p, rush, rushDir), from, act });
    res.right = Math.max(res.right, p.cx); res.left = Math.min(res.left, p.cx);
    res.top = Math.min(res.top, p.feetY); res.bottom = Math.max(res.bottom, p.feetY);
    return true;
  };

  const DIRS: Action[][] = [['right'], ['left'], []];
  /** Inputs worth trying in the current state. */
  const actions = (): Act[] => {
    const out: Act[] = [];
    const add = (held: Action[], pressed: Action[] = []): void => { out.push({ held: [...held, ...pressed], pressed }); };
    if (rush > 0) { for (const d of DIRS) add(d); return out; }
    if (p.move === 'corner') { add([]); return out; }
    if (isWallMove(p.move)) {
      add(['up']); add(['down']);
      const away: Action = p.clingDir > 0 ? 'left' : 'right';
      for (const d of [[away], [p.clingDir > 0 ? 'right' : 'left'], []] as Action[][]) { add(d, ['jump']); add([...d, 'dash'], ['jump']); }
      return out;
    }
    if (p.move === 'ceilingDash') {
      for (const d of [['right'], ['left'], []] as Action[][]) { add([...d, 'dash']); add(d); }
      add([], ['down']);
      if (!p.dashAttackUsed) add([p.dashDir > 0 ? 'right' : 'left', 'dash'], ['attack']);
      return out;
    }
    if (isCeilingMove(p.move)) { add(['left']); add(['right']); add([], ['down']); add(['left'], ['dash']); add(['right'], ['dash']); return out; }
    if (p.move === 'dash' || p.move === 'airDash') {
      const d: Action[] = [p.dashDir > 0 ? 'right' : 'left'];
      add([...d, 'dash']); add(d); add([]); add(p.dashDir > 0 ? ['left'] : ['right']);
      const back: Action = p.dashDir > 0 ? 'left' : 'right';
      if (turns) { add([back, 'dash']); if (p.move === 'dash') add([back, 'dash'], ['jump']); if (!p.dashAttackUsed) add([back, 'dash'], ['attack']); }
      if (p.move === 'dash') { add([...d, 'dash'], ['jump']); add([...d], ['jump']); }
      else if (p.wallNear !== 0) { add([...d], ['jump']); add([...d, 'dash'], ['jump']); }
      if (!p.dashAttackUsed) add([...d, 'dash'], ['attack']);
      return out;
    }
    if (p.swimming && p.waterExit <= 0) {
      for (const d of DIRS) { add(d); add([...d, 'jump']); add([...d, 'down']); add([...d, 'jump'], ['jump']); if (p.waterDashWait <= 0 && d.length) add(d, ['dash']); }
      if (o.ceiling) add(['up', 'jump']);
      return out;
    }
    const canJump = p.grounded || p.coyote > 0;
    for (const d of DIRS) {
      add(d); // Z let go
      if (!canJump) add([...d, 'jump']); // Z still held (full height)
      if (canJump) add(d, ['jump']);
      if (p.grounded || p.airDashesLeft > 0) if (d.length) add(d, ['dash']);
      if (!p.grounded && p.wallNear !== 0 && p.wallJumpArmed) { add(d, ['jump']); add([...d, 'dash'], ['jump']); }
      if (!p.grounded && o.ceiling) add([...d, 'up', 'jump']);
    }
    if (p.grounded) add(['down'], ['jump']); // through a one-way floor
    return out;
  };

  for (const s of starts) {
    p.reset(s.x, s.feet, t); rush = 0;
    for (let i = 0; i < 4; i++) tick([], []);
    push(-1, null);
  }

  for (let i = 0; i < nodes.length; i++) {
    if (nodes.length > maxNodes) { res.cut = true; break; }
    restore(p, nodes[i].s); rush = nodes[i].s.rush; rushDir = nodes[i].s.rushDir;
    const acts = actions();
    for (const a of acts) {
      restore(p, nodes[i].s); rush = nodes[i].s.rush; rushDir = nodes[i].s.rushDir;
      let alive = true;
      for (let n = 0; n < N && alive; n++) alive = tick(a.held, n === 0 ? a.pressed : []);
      if (!alive) continue;
      const fresh = push(i, a);
      if (fresh && goal(p)) {
        res.ok = true;
        for (let k = nodes.length - 1; k >= 0 && nodes[k].act; k = nodes[k].from) res.path.unshift({ ...nodes[k].act!, n: N });
        res.nodes = nodes.length;
        return res;
      }
    }
  }
  res.nodes = nodes.length;
  return res;
}

/** px that a wire-mandatory level passage must be longer than what the search reached (the search is not perfect). */
export const REACH_MARGIN = 8;
export { SPIKE_INSET };
