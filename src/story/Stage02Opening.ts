import { InputState, type Action } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import { Enemy } from '../enemies/Enemy';
import type { SequenceStep } from './Dialogue';
import { lineFromData } from './Speakers';
import { OPENING_LINES as L, OPENING_NAMES as N } from './Stage02Text';

const T = (t: number): number => t * 16;
/** Places of the scene (tiles) on the free ground in front of the main gate. The container is a picture: it never blocks anybody. */
export const OPENING = {
  floor: 96, box: { x: 8, w: 16, h: 8 }, clerk: 29.5, clerkBack: 39, burst: 17, stop: 21.5,
  /** Where the three guards stand, and where they go when it bangs. */
  guards: [{ kind: 'portMelee', x: 26.6, to: 27.6, hp: 12 }, { kind: 'portRifle', x: 33.4, to: 30.8, hp: 30 }, { kind: 'portShotgun', x: 36.6, to: 34.2, hp: 55 }],
  camera: 29.5,
  /** The reinforcements start on the tarpaulined load behind the right edge of the picture. */
  backup: [54, 56.5, 59], backupRow: 92,
} as const;
/** px/s: the clerk backing away / running for it; guards; reinforcements. */
const SPEED = { back: 125, flee: 165, guard: 70, backup: 190 } as const;

export type ClerkPose = 'listen' | 'talk' | 'shock' | 'back' | 'gape' | 'turn' | 'run' | 'shout'
  // in his office, afterwards
  | 'pack' | 'packTalk' | 'lookBack' | 'startle' | 'speak' | 'afraid' | 'retreat' | 'flinch' | 'point' | 'pointTalk' | 'plead' | 'fear' | 'dead';
export interface Clerk { x: number; prevX: number; facing: 1 | -1; pose: ClerkPose; /** Ticks in this pose. */ t: number }

/**
 * The opening of STAGE 02 (AT 파츠 명세 47–56): a telephone call, the container beside it is cut open, three
 * guards go down, the clerk runs and calls for more. DOM-free; the guards are real enemies hit by real
 * attacks. Only she, the guards and the clerk move: whoever fights afterwards waits (`dropping`) until she is
 * in control. It ends the same way every time: box broken, guards down for good, clerk gone.
 */
export class Stage02Opening {
  hidePlayer = true;
  clerk: Clerk | null = { x: T(OPENING.clerk), prevX: T(OPENING.clerk), facing: 1, pose: 'listen', t: 0 };
  /** Telephone he let go of: seconds since. */
  phone: { x: number; t: number } | null = null;
  /** whole → cut (the pink cuts run across it) → broken (its pieces fall and stay). */
  box: 'whole' | 'cut' | 'broken' = 'whole';
  /** Seconds in this state of the container. */
  boxT = 0;
  /** Seconds since it banged from the inside (null: not yet). */
  thud: number | null = null;
  readonly guards: Enemy[] = [];
  readonly backup: Enemy[];
  private clerkTo: number | null = null;
  private guardsMove = false;
  private backupRuns = false;
  private fight: (() => InputState | null) | null = null;

  constructor(private w: GameWorld, readonly sounds: string[]) {
    const floor = T(OPENING.floor);
    for (const g of OPENING.guards) {
      const e = new Enemy({ kind: g.kind, x: T(g.x), y: floor, facing: g.x < OPENING.clerk ? -1 : 1 });
      e.hp = g.hp;
      e.dropping = true;
      this.guards.push(e);
      w.enemyMgr.list.push(e);
    }
    this.backup = w.enemyMgr.list.filter((e) => e.spawn.post === 'opening');
    this.backup.forEach((e, i) => { e.dropping = true; e.box.x = e.prevX = T(OPENING.backup[i]) - e.box.w / 2; e.box.y = e.prevY = T(OPENING.backupRow) - e.box.h; });
    w.player.reset(T(OPENING.burst), floor, w.tuning);
    w.player.facing = 1;
  }

  /** Where the camera looks for tile x. */
  private at(x: number): { x: number; y: number } { return { x: T(x), y: T(OPENING.floor) - 44 }; }
  get view(): { x: number; y: number } { return this.at(OPENING.camera); }

  private pose(p: ClerkPose, facing?: 1 | -1): void { const c = this.clerk; if (c) { if (c.pose !== p) c.t = 0; c.pose = p; if (facing) c.facing = facing; } }

  steps(): SequenceStep[] {
    const w = this.w, p = w.player;
    const run = (f: () => void) => ({ type: 'event' as const, run: f });
    const wait = (seconds: number) => ({ type: 'wait' as const, seconds });
    const say = (speaker: string, text: string, o: { pose?: ClerkPose; cutAt?: number; autoAdvance?: number } = {}) => ({
      type: 'line' as const, line: { ...lineFromData({ speaker, text }), cutAt: o.cutAt, autoAdvance: o.autoAdvance, onStart: () => { if (o.pose) this.pose(o.pose); }, onComplete: () => { if (o.pose === 'talk') this.pose('listen'); } },
    });
    const clerk = (i: number, o: Parameters<typeof say>[2] = { pose: 'talk' }) => say(N.clerk, L.clerk[i], o);
    return [
      { type: 'fade', to: 0, seconds: 1.8 }, wait(1.1),
      // 1. the call: he listens, is taken aback, protests
      clerk(0), clerk(1), { type: 'close' }, wait(1.1),
      clerk(2), clerk(3), clerk(4), { type: 'close' }, wait(1.2),
      clerk(5), clerk(6, { pose: 'talk', cutAt: 2 }),
      // 2. a bang from inside the container; everybody looks; quiet; it is cut open
      run(() => this.bang()), { type: 'close' }, wait(0.45),
      run(() => { this.guardsMove = true; this.clerkTo = T(OPENING.clerkBack); this.pose('back'); }), wait(1.5),
      { type: 'camera', target: this.at(26) }, wait(0.35),
      run(() => { this.box = 'cut'; this.boxT = 0; this.sounds.push('threadCut'); }), wait(0.34),
      run(() => this.burst()),
      { type: 'until', cond: () => !this.fight && p.grounded, timeout: 3 },
      run(() => { this.guards[0].facing = this.guards[1].facing = this.guards[2].facing = -1; }), wait(0.3),
      // 3. "Intruder!": the three of them
      { type: 'camera', target: this.at(29) },
      run(() => { this.guards[1].scriptPose = 'aim@0'; }), // one of them raises his weapon
      say(N.guard, L.guard, { autoAdvance: 0.25 }),
      run(() => this.startFight()), { type: 'close' },
      { type: 'until', cond: () => !this.fight, timeout: 9 },
      run(() => this.finishGuards()), wait(0.5),
      // 4. the clerk
      run(() => { this.dropPhone(); this.pose('gape', -1); p.facing = 1; }), wait(0.45),
      clerk(7, {}), { type: 'close' }, wait(0.15),
      run(() => { this.pose('turn', 1); }), wait(0.12),
      run(() => { this.clerkTo = T(54); this.pose('shout', 1); }),
      clerk(8, { autoAdvance: 0.45 }), clerk(9, { autoAdvance: 0.5 }), { type: 'close' },
      { type: 'until', cond: () => this.clerk === null, timeout: 6 }, wait(0.35),
      run(() => { this.alarmT = 0; this.sounds.push('harborAlarm'); }), wait(1),
      // 5. more of them come over the load on the right and take up their places, out of reach
      run(() => { this.backupRuns = true; }), { type: 'camera', target: this.at(32) },
      { type: 'until', cond: () => this.backup.every((e) => Math.abs(e.cx - e.spawn.x) < 3 && e.grounded), timeout: 6 },
      run(() => { this.backupRuns = false; for (const e of this.backup) { e.vel.x = 0; e.facing = -1; if (e.def.kind === 'portRifle') e.scriptPose = 'aim@0'; } }), wait(0.35),
      { type: 'camera', target: null, seconds: 0.5 },
    ];
  }

  /** Seconds since the alarm went off (null: quiet). It runs on into the first fight. */
  alarmT: number | null = null;

  update(): void {
    const dt = FIXED_DT, w = this.w;
    this.boxT += dt;
    if (this.thud !== null) this.thud += dt;
    if (this.alarmT !== null) this.alarmT += dt;
    if (this.phone) this.phone.t += dt;
    w.player.sceneSafe = !this.over; // nothing in the scene can hurt her
    const c = this.clerk;
    if (c) {
      c.t++;
      c.prevX = c.x;
      if (this.clerkTo !== null) {
        const v = (this.clerkTo > T(45) ? SPEED.flee : SPEED.back) * dt, d = this.clerkTo - c.x;
        if (Math.abs(d) <= v) { this.clerkTo = null; if (c.pose === 'back') this.pose('shock'); } else c.x += Math.sign(d) * v;
        if (c.x > w.camera.x + w.camera.viewW + 40) { this.clerk = null; this.clerkTo = null; }
      }
    }
    if (this.guardsMove) this.guards.forEach((e, i) => this.walk(e, T(OPENING.guards[i].to), SPEED.guard));
    if (this.backupRuns) for (const e of this.backup) this.walk(e, e.spawn.x, SPEED.backup);
  }

  private walk(e: Enemy, x: number, speed: number): void {
    if (e.down || e.hitstun > 0) return;
    const d = x - e.cx;
    e.vel.x = Math.abs(d) < 3 ? 0 : Math.sign(d) * speed;
    if (e.vel.x === 0) { if (e.grounded) e.facing = -1; } else { e.facing = d > 0 ? 1 : -1; e.alert = speed > 100 ? 'combat' : 'calm'; }
  }

  /** Her moves in the scene. */
  input(): InputState {
    if (!this.fight) return InputState.EMPTY;
    const i = this.fight();
    if (!i) this.fight = null;
    return i ?? InputState.EMPTY;
  }

  // ------------------------------------------------------------------ beats

  private bang(): void {
    const w = this.w, b = OPENING.box, x = T(b.x + b.w), y = T(OPENING.floor);
    this.thud = 0;
    this.sounds.push('steelBlow');
    w.camera.shake(2.2 * w.tuning.shakeScale, 9);
    for (let k = 0; k < 14; k++) w.fx.dust(T(b.x) + k * 18, y - (k % 3 ? 0 : T(b.h)), k % 2 ? 1 : -1, 2);
    w.fx.burst(x - 4, y - 70, 10, '#ffd9a0', 90, 0.35, 420, 1);
    this.pose('shock', -1);
    for (const e of this.guards) e.facing = -1;
  }

  private burst(): void {
    const w = this.w, b = OPENING.box, x0 = T(b.x), y = T(OPENING.floor), fx = w.fx;
    this.box = 'broken';
    this.boxT = 0;
    this.sounds.push('steelCut', 'steelFall');
    w.camera.shake(4 * w.tuning.shakeScale, 16);
    for (let k = 0; k < 9; k++) {
      const x = x0 + 110 + k * 17, h = y - 24 - (k % 4) * 26;
      fx.burst(x, h, 7, k % 2 ? '#c3d3dd' : '#7fa9b4', 230, 0.7, 620, 2);
      fx.burst(x, h, 3, '#ff8cc6', 170, 0.4, 60, 1);
      fx.dust(x, y, k % 2 ? 1 : -1, 5);
    }
    fx.burst(x0 + 190, y - 60, 16, '#ffb95e', 260, 0.4, 500, 1);
    for (const [a, c, d, e] of [[80, 118, 262, 30], [104, 8, 236, 112], [70, 70, 290, 64]]) fx.threadGhost(x0 + a, y - 128 + c, x0 + d, y - 128 + e, true, 0.32);
    // out of it at a dash, and she stops in front of them
    this.hidePlayer = false;
    let t = 0;
    this.fight = () => {
      const p = w.player;
      if (++t > 90 || p.cx >= T(OPENING.stop)) return null;
      return InputState.of({ held: ['right', 'dash'], pressed: t === 1 ? ['dash'] : [] });
    };
  }

  /** Dash cut, quick cuts, the finishing one: keys as a player would press them, on enemies that are really hit. */
  private startFight(): void {
    const w = this.w;
    let t = 0, since = 99, dashed = 0;
    this.guardsMove = false;
    this.fight = () => {
      const p = w.player, e = this.guards.find((q) => !q.down);
      since++;
      if (++t > 480) return null;
      if (!e) return w.combat.state === 'none' && p.grounded ? null : InputState.EMPTY;
      const dx = e.cx - p.cx, dir: Action = dx > 0 ? 'right' : 'left';
      if (e === this.guards[0] && dashed < 40) {
        if (!dashed++) return InputState.of({ held: [dir, 'dash'], pressed: ['dash'] });
        if (Math.abs(dx) < 78 && since > 30) { since = 0; return InputState.of({ held: [dir, 'dash'], pressed: ['attack'] }); }
        return InputState.of({ held: [dir, 'dash'], pressed: [] });
      }
      if (Math.abs(dx) > 82) return w.combat.state === 'none' ? InputState.of({ held: [dir], pressed: [] }) : InputState.EMPTY; // up to the next one
      if (since > 7) { since = 0; return InputState.of({ held: [], pressed: ['attack'] }); }
      return InputState.EMPTY;
    };
  }

  /** Whatever happened: the three are down. */
  private finishGuards(): void {
    this.fight = null;
    for (const e of this.guards) if (!e.down) { e.hp = 0; e.incapacitate(); }
  }

  private dropPhone(): void {
    if (this.clerk) this.phone = { x: this.clerk.x + 8, t: 0 };
    this.sounds.push('phoneBreak');
  }

  private over = false;

  /** The scene is over: the reinforcements are free to fight. */
  end(): void {
    this.over = true;
    this.finishGuards();
    this.hidePlayer = false;
    this.clerk = null;
    for (const e of this.backup) { e.dropping = false; e.scriptPose = null; e.alert = 'combat'; e.awareness = 1.5; e.cooldown = Math.max(e.cooldown, 50); }
    this.w.player.invuln = 0;
    this.w.player.sceneSafe = false;
  }

  /** Every tick after it: a reset of the enemies (she died) must not bring the three back. */
  after(): void {
    if (this.alarmT !== null && (this.alarmT += FIXED_DT) > ALARM_SECONDS) this.alarmT = null;
    const list = this.w.enemyMgr.list;
    for (const e of this.guards) if (!e.down) { const i = list.indexOf(e); if (i >= 0) list.splice(i, 1); }
  }
}

export const ALARM_SECONDS = 16;
