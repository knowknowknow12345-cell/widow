import type { GameWorld, WorldEvent } from '../core/GameWorld';
import { H_FLOOR, H_TILE, HIDEOUT } from '../stages/HideoutStage';
import type { DialogueLine } from './Dialogue';

/**
 * The 15 tutorial steps (오프닝·튜토리얼 명세 9–10). Data only: each step has a
 * title, key caps, an optional hint, optional lines before it starts, a goal
 * position (screen-edge arrow) and a completion check that looks at what the
 * player really did (state + hit events), never at a single key press.
 */
export interface TutorialStep {
  id: string;
  title: string;
  keys: string[];
  hint?: string;
  /** Lines played (blocking) before the step starts. */
  before?: DialogueLine[];
  /** Goal x in px (an arrow points there while it is off screen). */
  goalX?: number;
  /** Progress text such as "2 / 3" (optional). */
  progress?: (t: TutorialTracker) => string;
  check: (t: TutorialTracker) => boolean;
}

const T = (t: number) => t * H_TILE;
const FLOOR_Y = T(H_FLOOR);

export const WIDOW = { speakerId: 'widow', speakerName: '위도우', portraitId: 'widow' } as const;
export const say = (text: string, extra: Partial<DialogueLine> = {}): DialogueLine => ({ ...WIDOW, expressionId: 'neutral', text, ...extra });

const DASH_IDS = new Set(['swordDashAttack', 'needleDashAttack']);
const AIR_IDS = new Set(['swordSpin', 'swordAir', 'needleAir']);

/** Per-step counters, reset when a step starts. Reads the world; never writes it. */
export class TutorialTracker {
  movedRight = 0;
  movedLeft = 0;
  private lastX = 0;
  private wasGrounded = true;
  private takeoffX = 0;
  private airDashed = false;
  private dashJumped = false;
  /** Last landing: horizontal distance of the airborne segment and what was used. */
  landing: { dx: number; dashJump: boolean; airDash: boolean } | null = null;
  wallUsed = false;
  minFeet = Infinity;
  groundDash = false;
  comboStage = 0;
  comboDone = false;
  hits: WorldEvent[] = [];
  farNeedleHits = 0;
  combined = { sword: false, needle: false, mobile: false };

  constructor(readonly w: GameWorld) { this.reset(); }

  reset(): void {
    const p = this.w.player;
    this.movedRight = this.movedLeft = 0;
    this.lastX = p.cx;
    this.wasGrounded = p.grounded;
    this.takeoffX = p.cx;
    this.airDashed = this.dashJumped = false;
    this.landing = null;
    this.wallUsed = false;
    this.minFeet = p.feetY;
    this.groundDash = false;
    this.comboStage = 0;
    this.comboDone = false;
    this.hits = [];
    this.farNeedleHits = 0;
    this.combined = { sword: false, needle: false, mobile: false };
  }

  /** Once per tick, after gameplay, with the events of that tick. */
  observe(events: readonly WorldEvent[]): void {
    const p = this.w.player;
    const dx = p.cx - this.lastX;
    if (Math.abs(dx) < 40) { if (dx > 0) this.movedRight += dx; else this.movedLeft -= dx; } // no teleports
    this.lastX = p.cx;
    if (p.move === 'dash' && p.grounded) this.groundDash = true;
    if (p.move === 'wallCling' || p.move === 'wallClimb') this.wallUsed = true;
    this.minFeet = Math.min(this.minFeet, p.feetY);
    // airborne segments (landing distance for the dash jump / air dash steps)
    this.landing = null;
    if (this.wasGrounded && !p.grounded) { this.takeoffX = p.cx; this.airDashed = false; this.dashJumped = p.dashJump; }
    if (!p.grounded) {
      if (p.move === 'airDash') this.airDashed = true;
      if (p.dashJump) this.dashJumped = true;
      if (p.move === 'wallCling' || p.move === 'wallClimb') this.takeoffX = p.cx; // wall contact restarts the segment
    }
    if (!this.wasGrounded && p.grounded) this.landing = { dx: Math.abs(p.cx - this.takeoffX), dashJump: this.dashJumped, airDash: this.airDashed };
    this.wasGrounded = p.grounded;
    for (const e of events) {
      if (e.type === 'safeReturn') { this.wasGrounded = true; this.lastX = p.cx; continue; }
      if (e.type !== 'hit') continue;
      this.hits.push(e);
      if (e.weapon === 'sword') {
        // 3-hit combo: sword1 → sword2 → sword3 must each land (another sword move restarts it)
        if (e.attackId === 'sword1') this.comboStage = 1;
        else if (e.attackId === 'sword2') this.comboStage = this.comboStage >= 1 ? 2 : 0;
        else if (e.attackId === 'sword3') { if (this.comboStage >= 2) this.comboDone = true; else this.comboStage = 0; }
        else this.comboStage = 0;
        this.combined.sword = true;
      }
      if (e.weapon === 'needle') {
        this.combined.needle = true;
        if (e.enemyKind === 'trainingDummyFar') this.farNeedleHits++;
      }
      if (DASH_IDS.has(e.attackId) || AIR_IDS.has(e.attackId)) this.combined.mobile = true;
    }
  }

  hit(pred: (e: Extract<WorldEvent, { type: 'hit' }>) => boolean): boolean {
    return this.hits.some((e) => e.type === 'hit' && pred(e));
  }
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'move', title: '좌우로 움직이기', keys: ['←', '→'],
    progress: (t) => `${Math.min(100, Math.round(Math.min(t.movedLeft, t.movedRight) / 0.96))}%`,
    check: (t) => t.movedRight >= 96 && t.movedLeft >= 96,
  },
  {
    id: 'jump', title: '점프해서 높은 곳에 올라서기', keys: ['Z'], goalX: T(HIDEOUT.jumpBlock.x + 3),
    hint: '길게 누르면 더 높이 뛴다',
    check: (t) => t.w.player.grounded && t.w.player.feetY <= FLOOR_Y - T(2),
  },
  {
    id: 'dash', title: '지상 대시', keys: ['C'],
    hint: 'C를 누르고 있는 시간에 따라 대시 거리가 달라집니다.',
    check: (t) => t.groundDash,
  },
  {
    id: 'dashJump', title: '대시 점프로 틈 건너기', keys: ['C', 'Z'], goalX: T(HIDEOUT.pit1.x0),
    hint: '대시 중에 Z — 일반 점프로는 닿지 않는다',
    check: (t) => !!t.landing && t.landing.dashJump && t.landing.dx >= T(13) && t.w.player.feetY <= FLOOR_Y,
  },
  {
    id: 'airDash', title: '공중 대시로 넓은 틈 건너기', keys: ['Z', 'C'], goalX: T(HIDEOUT.pit2.x0),
    hint: '대시 점프 후 공중에서 C',
    check: (t) => !!t.landing && t.landing.airDash && t.landing.dx >= T(18) && t.w.player.feetY <= FLOOR_Y,
  },
  {
    id: 'wall', title: '벽을 타고 컨테이너 위로', keys: ['→', '↑'], goalX: T(HIDEOUT.tower.x),
    hint: '공중에서 벽 쪽 방향키로 매달리고 ↑로 오른다 · Z 벽차기',
    check: (t) => t.wallUsed && t.minFeet <= FLOOR_Y - T(12),
  },
  {
    id: 'sword', title: '검으로 허수아비 베기', keys: ['X'], goalX: T(200),
    before: [say('좋아. 움직임에는 문제없고.'), say('이번에는 검부터 확인해 볼까.')],
    check: (t) => t.hit((e) => e.weapon === 'sword'),
  },
  {
    id: 'combo', title: '3연격을 모두 맞히기', keys: ['X', 'X', 'X'], goalX: T(200),
    hint: '제자리에서 X를 연속으로',
    progress: (t) => `${t.comboDone ? 3 : t.comboStage} / 3`,
    check: (t) => t.comboDone,
  },
  {
    id: 'walkSlash', title: '움직이면서 베기', keys: ['←/→', 'X'], goalX: T(212),
    hint: '방향키를 누른 채 X',
    check: (t) => t.hit((e) => e.attackId === 'swordWalk'),
  },
  {
    id: 'dashSlash', title: '대시 베기', keys: ['C', 'X'], goalX: T(212),
    hint: '대시 중에 X',
    check: (t) => t.hit((e) => e.attackId === 'swordDashAttack'),
  },
  {
    id: 'spin', title: '공중 회전 베기로 높은 허수아비 베기', keys: ['Z', 'X'], goalX: T(232),
    hint: '점프해서 공중에서 X',
    check: (t) => t.hit((e) => e.attackId === 'swordSpin' && e.enemyKind === 'trainingDummyHigh'),
  },
  {
    id: 'switch', title: '바늘로 바꾸기', keys: ['A', 'S'],
    before: [say('검만 가지고는 거리가 좀 아쉽지.'), say('멀리 있는 녀석한테는 이쪽이 편하고.')],
    check: (t) => t.w.combat.weapon === 'needle',
  },
  {
    id: 'needleFar', title: '바늘로 먼 허수아비 맞히기', keys: ['X'], goalX: T(HIDEOUT.farLedge.x),
    hint: '선반 위 표적을 멀리서',
    progress: (t) => `${Math.min(3, t.farNeedleHits)} / 3`,
    check: (t) => t.farNeedleHits >= 3,
  },
  {
    id: 'needleDash', title: '대시 중 바늘 맞히기', keys: ['C', 'X'], goalX: T(276),
    hint: '바늘을 든 채 대시 중에 X',
    check: (t) => t.hit((e) => e.attackId === 'needleDashAttack'),
  },
  {
    id: 'combined', title: '종합 — 검 · 바늘 · 대시나 공중 공격', keys: ['X', 'A/S', 'C', 'Z'], goalX: T(340),
    hint: '순서는 자유. 세 가지를 모두 맞힌다',
    progress: (t) => `${t.combined.sword ? '■' : '□'}검 ${t.combined.needle ? '■' : '□'}바늘 ${t.combined.mobile ? '■' : '□'}대시·공중`,
    check: (t) => t.combined.sword && t.combined.needle && t.combined.mobile,
  },
];
