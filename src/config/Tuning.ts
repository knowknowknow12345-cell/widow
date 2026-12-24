import { SPIN_ATTACK_DURATION, SPIN_EFFECT_FPS, SPIN_EFFECT_SIZE_MULTIPLIER, SPIN_HIT_END_FRAME, SPIN_HIT_START_FRAME, SPIN_ROTATIONS_PER_SECOND } from './SpinFx';
import type { KeyValueStorage } from './Storage';

/**
 * Every gameplay number lives here so it can be tweaked from the debug panel
 * and persisted. Units: pixels, seconds, frames (fixed 60Hz) where noted.
 */
export const DEFAULT_TUNING = {
  // --- Movement (spec 8.3 temporary values) ---
  // Horizontal control is instant (revision "미끄러짐 제거"): there are no
  // ground/air acceleration, deceleration or friction values any more.
  runSpeed: 280,
  gravity: 2400,
  maxFallSpeed: 900,
  jumpHeight: 140,
  /** Upward speed multiplier when Z is released early (variable jump height). */
  jumpCut: 0.4,
  coyoteTime: 0.08,
  jumpBuffer: 0.10,
  crouchSpeed: 110,
  sneakSpeed: 120,
  // --- Dash ---
  dashSpeed: 620,
  /** Ground dash MAXIMUM length (s): the dash lasts while C is held, up to this (the old fixed length). */
  dashDuration: 0.32,
  airDashSpeed: 650,
  /** Air dash maximum length (s): same hold-C input as the ground dash. */
  airDashDuration: 0.18,
  airDashCount: 1,
  airDashResetOnWall: 1,
  airDashResetOnWire: 1,
  /** Horizontal speed of a dash jump (px/s). Lower than the ground dash so it stays controllable. */
  dashJumpSpeed: 450,
  // --- Wall / ceiling surfaces (SurfaceClimbController) ---
  /** Climbing up a wall (px/s). Repeated wall kicks are faster on purpose. */
  wallClimbUpSpeed: 180,
  wallClimbDownSpeed: 220,
  ceilingMoveSpeed: 240,
  /** Corner transition between connected surfaces (s). */
  cornerTime: 0.08,
  // --- Wall jump ---
  wallJumpHeight: 160,
  wallJumpSpeedX: 240,
  /** Input restriction right after a wall jump (spec 10.3: about 0.04s). */
  wallJumpLock: 0.04,
  // --- Afterimages ---
  afterImageInterval: 0.035,
  afterImageLife: 0.2,
  afterImageMax: 8,
  // --- Wire (spec 11.7 temporary values) ---
  wireRange: 420,
  wireSpeed: 1100,
  /** Cooldown after a wire that caught an ENEMY (s). */
  wireCooldown: 1.5,
  /** Cooldown after a wire that caught TERRAIN (s): none by default (surface requirement). */
  wireTerrainCooldown: 0,
  wireMissCooldown: 0.5,
  /** Extra radius around enemy hurtboxes when testing the wire ray (aim tolerance). */
  wireAimTolerance: 14,
  /** Giving up the enemy chase after travelling this far. */
  wireMaxTrackDist: 640,
  /** Fraction of the VERTICAL wire speed kept when a wire move is cancelled (horizontal always stops). */
  wireExitSpeed: 0.45,
  spinDamage: 25,
  /** Spin slash length = its 10 effect frames at 60 fps (spec: SPIN_ATTACK_DURATION 10/60; was 0.25). */
  spinDuration: SPIN_ATTACK_DURATION,
  spinInvuln: 0.25,
  /** Spin hit radius (wire spin and air spin): ~95% of the spin slash's 72 px radius (was 62). */
  spinRadius: 68,
  spinRotationsPerSecond: SPIN_ROTATIONS_PER_SECOND,
  spinFxFps: SPIN_EFFECT_FPS,
  spinFxSizeMul: SPIN_EFFECT_SIZE_MULTIPLIER,
  spinHitStartFrame: SPIN_HIT_START_FRAME,
  spinHitEndFrame: SPIN_HIT_END_FRAME,
  // --- Combat / stats ---
  maxHp: 100,
  maxMp: 100,
  /** MP limits are disabled by default (spec 16.2); costs are still data driven. */
  mpEnabled: 0,
  mpRegen: 6,
  attackSpeed: 1,
  chargeTime: 0.8,
  damageMultiplier: 1,
  hitstopScale: 1,
  shakeScale: 1,
  invulnTime: 1,
  /** Bind time (s) of the bomb's blast (spec "무기 간소화": 2 s; was 2.5). */
  bindDuration: 2,
  heavyHurtDamage: 20,
  // --- Dash attack (X during a ground / air dash; "대시 어택 추가") ---
  /** Damage multiplier over the weapon's basic (first ground) attack. */
  /** Bind bomb throw (parabola): launch speed (px/s), angle above the horizontal (deg), gravity (px/s²). */
  bindBombSpeed: 330,
  bindBombAngle: 38,
  bindBombGravity: 900,
  /** Live projectile limits (needles shared by basic / moving / air / dash shots; charged needle volleys; bombs incl. blast and bind). */
  needleMax: 3,
  needleChargeMax: 1,
  bindBombMax: 2,
  /** Bomb blast: radius in 64px-figure units (scaled with the body like other hit shapes: x1.5 = 96 px), damage per enemy (the bomb's own damage was 0). */
  bombExplosionRadius: 64,
  bombDamage: 0,
  dashAttackDamageMul: 1.5,
  /** Hit range multiplier over the basic attack (hitboxes, slash arc, projectile radius / reach). */
  dashAttackRangeMul: 1.3,
  /** Switch from the dash pose to the hit (s): the hit starts after this. */
  dashAttackStartup: 0.033,
  /** Active (hitting + forward rush) time (s). */
  dashAttackDuration: 0.2,
  /** Delay after the attack before control returns (s). */
  dashAttackRecovery: 0.08,
  // --- Sword slash sprite effects (검격 이펙트; per-sheet placement in config/SlashFx.ts) ---
  /** Playback rate of the 10-frame slash sheets (frames/s): 60 = 10 ticks = 0.167 s. */
  slashFxFps: 60,
  /** Debug: size multiplier and offset (px, x mirrored by facing) applied to every sword slash. */
  slashFxScale: 1,
  slashFxOffsetX: 0,
  slashFxOffsetY: 0,
  /** Charged sword slash = slash_03 x this (its lower end sits on the shockwave point). */
  chargeSlashFxScale: 0.85,
  /** Thread sword sprite ("실 검 스프라이트 적용"): pommel-to-point length as a share of the 96 px standing height (SWORD_LENGTH_RATIO). Visual only. */
  swordLengthRatio: 0.8,
  /** Sword forming (hilt -> point) at an attack's start and unravelling (point -> hilt) at the end of its recovery, ms. Visual only: frames and recovery do not change. */
  swordFormMs: 40,
  swordDissolveMs: 65,
  /** Pink mark left on the floor by the charged sword (s). */
  groundMarkLife: 0.5,
  // --- Water (STAGE 02 명세 27–29). Used only while `player.swimming`; the land values are untouched. ---
  /** Horizontal speed in open water / walking on the bottom (px/s). */
  waterSwimSpeed: 165,
  waterWalkSpeed: 140,
  /** Z held: rising speed and how fast it is reached (px/s, px/s²). */
  waterRiseSpeed: 190,
  waterRiseAccel: 1500,
  /** Sinking speed without a key / with ↓ held, and the pull toward it (reduced gravity). */
  waterSinkSpeed: 90,
  waterDiveSpeed: 220,
  waterGravity: 500,
  /** Slows whatever is faster than the water allows (plunges, kicks off a wall) (px/s²). */
  waterDrag: 2600,
  /** C under water: a short burst (px/s, s) and the pause before the next one (s). */
  waterDashSpeed: 360,
  waterDashDuration: 0.2,
  waterDashCooldown: 0.5,
  /** Z at the surface: jump out of the water (height in px, like a normal jump). */
  waterJumpHeight: 140,
  /** Floating at the surface: the head is this far out (px). */
  waterFloat: 22,
  /** Climbing / ceiling moves under water (share of the land speed). */
  waterSurfaceMul: 0.5,
  /** Air gauge: maximum, loss per second under water (100 / 5 = 20 s), recovery per second in the air. */
  airMax: 100,
  airDrain: 5,
  airRefill: 90,
  /** Out of air: damage per hit and seconds between hits (ignores the hurt invulnerability). */
  drownDamage: 20,
  drownInterval: 1,
  // --- Camera ---
  cameraLookAhead: 72,
  cameraSmoothing: 10,
  cameraDeadzoneX: 16,
  cameraDeadzoneY: 24,
  /** Manual zoom (1 = native 640x360). Never changed automatically. */
  /** Debug: enemy body size multiplier, applied on enemy reset (HP/damage unchanged). */
  enemySizeScale: 1,
  /** Debug: player attack hitbox multiplier (damage unchanged). */
  attackRangeScale: 1,
  cameraZoom: 1,
  /** Vertical framing offset of the focus point (negative = player lower on screen). */
  cameraFramingY: -20,
};

export type TuningKey = keyof typeof DEFAULT_TUNING;
export type Tuning = { [K in TuningKey]: number };

export type TuningGroup = 'Movement' | 'Dash' | 'Wall' | 'Surface' | 'Wire' | 'Water' | 'Combat' | 'Effects' | 'Camera' | 'Scale';

export interface TuningMeta {
  key: TuningKey;
  label: string;
  group: TuningGroup;
  min: number;
  max: number;
  step: number;
  bool?: boolean;
}

const m = (key: TuningKey, label: string, group: TuningGroup, min: number, max: number, step: number, bool = false): TuningMeta =>
  ({ key, label, group, min, max, step, bool });

export const GROUP_LABELS: Record<TuningGroup, string> = {
  Movement: '이동', Dash: '대시', Wall: '벽차기', Surface: '벽·천장', Wire: '와이어', Water: '수중', Combat: '전투', Effects: '연출', Camera: '카메라', Scale: '크기·판정',
};

/** Metadata used by the debug panel to build sliders. */
export const TUNING_META: TuningMeta[] = [
  m('runSpeed', '달리기 속도', 'Movement', 60, 600, 5),
  m('gravity', '중력', 'Movement', 400, 6000, 50),
  m('maxFallSpeed', '최대 낙하 속도', 'Movement', 200, 2000, 10),
  m('jumpHeight', '일반 점프 높이', 'Movement', 32, 320, 2),
  m('jumpCut', '점프 컷 비율', 'Movement', 0.1, 1, 0.05),
  m('coyoteTime', '코요테 타임(s)', 'Movement', 0, 0.3, 0.01),
  m('jumpBuffer', '점프 입력 버퍼(s)', 'Movement', 0, 0.3, 0.01),
  m('dashSpeed', '지상 대시 속도', 'Dash', 200, 1400, 10),
  m('dashDuration', '지상 대시 최대 시간(s)', 'Dash', 0.05, 1, 0.01),
  m('airDashSpeed', '공중 대시 속도', 'Dash', 200, 1400, 10),
  m('airDashDuration', '공중 대시 최대 시간(s)', 'Dash', 0.05, 0.6, 0.01),
  m('airDashCount', '공중 대시 횟수', 'Dash', 0, 5, 1),
  m('airDashResetOnWall', '벽 접촉 시 공중 대시 회복', 'Dash', 0, 1, 1, true),
  m('airDashResetOnWire', '와이어 시 공중 대시 회복', 'Dash', 0, 1, 1, true),
  m('dashJumpSpeed', '대시 점프 수평 속도', 'Dash', 280, 900, 10),
  m('wallJumpHeight', '벽차기 높이', 'Wall', 32, 320, 2),
  m('wallJumpSpeedX', '벽차기 수평 속도', 'Wall', 0, 800, 10),
  m('wallJumpLock', '벽차기 입력 제한(s)', 'Wall', 0, 0.3, 0.01),
  m('wallClimbUpSpeed', '벽 기어오르기 속도', 'Surface', 20, 800, 5),
  m('wallClimbDownSpeed', '벽 기어내려가기 속도', 'Surface', 20, 800, 5),
  m('ceilingMoveSpeed', '천장 이동 속도', 'Surface', 20, 800, 5),
  m('cornerTime', '모서리 전환 시간(s)', 'Surface', 0.01, 0.5, 0.01),
  m('wireSpeed', '와이어 이동 속도', 'Wire', 300, 2500, 10),
  m('wireRange', '와이어 최대 사거리', 'Wire', 100, 900, 10),
  m('wireCooldown', '적 와이어 쿨타임(s)', 'Wire', 0, 5, 0.05),
  m('wireTerrainCooldown', '지형 와이어 쿨타임(s)', 'Wire', 0, 5, 0.05),
  m('wireMissCooldown', '빗나감 쿨타임(s)', 'Wire', 0, 5, 0.05),
  m('wireAimTolerance', '적 조준 허용 범위', 'Wire', 0, 48, 1),
  m('wireExitSpeed', '와이어 중단 시 수직 속도 유지', 'Wire', 0, 1, 0.05),
  m('spinDamage', '회전 베기 피해량', 'Wire', 0, 200, 1),
  m('spinDuration', '회전 베기 지속(s)', 'Wire', 0.05, 1, 0.01),
  m('spinInvuln', '회전 베기 무적(s)', 'Wire', 0, 1, 0.01),
  m('spinRadius', '회전 베기 반경', 'Wire', 10, 120, 1),
  m('spinRotationsPerSecond', '회전 베기 초당 회전 수', 'Wire', 1, 30, 0.5),
  m('spinFxFps', '회전 검격 재생 FPS', 'Wire', 10, 120, 1),
  m('spinFxSizeMul', '회전 검격 최대 지름(캐릭터 키 배수)', 'Wire', 0.5, 3, 0.05),
  m('spinHitStartFrame', '회전 베기 판정 시작 프레임', 'Wire', 1, 10, 1),
  m('spinHitEndFrame', '회전 베기 판정 끝 프레임', 'Wire', 1, 10, 1),
  m('waterSwimSpeed', '수중 이동 속도', 'Water', 40, 500, 5),
  m('waterWalkSpeed', '물 바닥 걷기 속도', 'Water', 40, 500, 5),
  m('waterRiseSpeed', '수중 상승 속도 (Z)', 'Water', 40, 600, 5),
  m('waterRiseAccel', '수중 상승 가속', 'Water', 200, 6000, 50),
  m('waterSinkSpeed', '수중 자연 하강 속도', 'Water', 0, 400, 5),
  m('waterDiveSpeed', '수중 빠른 하강 속도 (↓)', 'Water', 40, 600, 5),
  m('waterGravity', '수중 중력', 'Water', 50, 3000, 10),
  m('waterDrag', '물의 저항', 'Water', 200, 8000, 50),
  m('waterDashSpeed', '수중 대시 속도', 'Water', 80, 900, 10),
  m('waterDashDuration', '수중 대시 최대 시간(s)', 'Water', 0.05, 0.6, 0.01),
  m('waterDashCooldown', '수중 대시 간격(s)', 'Water', 0, 3, 0.05),
  m('waterJumpHeight', '수면 탈출 점프 높이', 'Water', 32, 320, 2),
  m('waterFloat', '수면에 떠 있을 때 머리 높이', 'Water', 8, 40, 1),
  m('waterSurfaceMul', '수중 벽·천장 이동 배율', 'Water', 0.1, 1, 0.05),
  m('airMax', '공기 최대치', 'Water', 10, 300, 5),
  m('airDrain', '공기 초당 감소', 'Water', 0, 50, 0.5),
  m('airRefill', '공기 초당 회복', 'Water', 5, 500, 5),
  m('drownDamage', '익사 피해(1회)', 'Water', 0, 100, 1),
  m('drownInterval', '익사 피해 간격(s)', 'Water', 0.2, 5, 0.1),
  m('attackSpeed', '공격 속도', 'Combat', 0.25, 3, 0.05),
  m('chargeTime', '차지 시간(s)', 'Combat', 0.1, 3, 0.05),
  m('damageMultiplier', '피해량 배율', 'Combat', 0, 5, 0.1),
  m('hitstopScale', '히트스톱 배율', 'Combat', 0, 3, 0.1),
  m('bindDuration', '실 구속 시간(s)', 'Combat', 0.2, 8, 0.1),
  m('invulnTime', '피격 무적(s)', 'Combat', 0, 3, 0.05),
  m('heavyHurtDamage', '강한 피격 연출 기준 피해', 'Combat', 1, 100, 1),
  m('mpEnabled', '마력 제한 사용', 'Combat', 0, 1, 1, true),
  m('bindBombSpeed', '실 구속 폭탄 투척 속도(px/s)', 'Combat', 60, 900, 10),
  m('bindBombAngle', '실 구속 폭탄 투척 각도(°)', 'Combat', 0, 80, 1),
  m('bindBombGravity', '실 구속 폭탄 중력(px/s²)', 'Combat', 0, 3000, 10),
  m('needleMax', '실 바늘 최대 동시 개수', 'Combat', 1, 10, 1),
  m('needleChargeMax', '차지 실 바늘 최대 발사 그룹', 'Combat', 1, 5, 1),
  m('bindBombMax', '실 구속 폭탄 최대 동시 개수', 'Combat', 1, 6, 1),
  m('bombExplosionRadius', '폭탄 폭발 반경(기준 64 = 실제 96px)', 'Combat', 16, 160, 2),
  m('bombDamage', '폭탄 폭발 피해량', 'Combat', 0, 100, 1),
  m('dashAttackDamageMul', '대시 어택 피해 배율(기본 공격 대비)', 'Combat', 0, 5, 0.05),
  m('dashAttackRangeMul', '대시 어택 범위 배율(기본 공격 대비)', 'Combat', 0.5, 3, 0.05),
  m('dashAttackStartup', '대시 어택 전환 시간(s)', 'Combat', 0, 0.2, 0.005),
  m('dashAttackDuration', '대시 어택 지속 시간(s)', 'Combat', 0.03, 1, 0.01),
  m('dashAttackRecovery', '대시 어택 후 딜레이(s)', 'Combat', 0, 0.5, 0.01),
  m('afterImageInterval', '잔상 생성 간격(s)', 'Effects', 0.01, 0.2, 0.005),
  m('afterImageLife', '잔상 지속 시간(s)', 'Effects', 0.05, 1, 0.01),
  m('afterImageMax', '최대 잔상 개수', 'Effects', 0, 20, 1),
  m('shakeScale', '카메라 흔들림 강도', 'Effects', 0, 3, 0.1),
  m('slashFxFps', '검격 재생 FPS', 'Effects', 5, 120, 1),
  m('slashFxScale', '검격 크기 배율', 'Effects', 0.5, 2, 0.05),
  m('slashFxOffsetX', '검격 X 오프셋', 'Effects', -60, 60, 1),
  m('slashFxOffsetY', '검격 Y 오프셋', 'Effects', -60, 60, 1),
  m('chargeSlashFxScale', '차지 검격 크기(3타 대비)', 'Effects', 0.5, 1.6, 0.05),
  m('swordLengthRatio', '실 검 길이(캐릭터 키 배수)', 'Effects', 0.4, 1.2, 0.05),
  m('swordFormMs', '실 검 생성 시간(ms)', 'Effects', 0, 120, 5),
  m('swordDissolveMs', '실 검 소멸 시간(ms)', 'Effects', 0, 160, 5),
  m('groundMarkLife', '지면 검격 자국 지속(s)', 'Effects', 0.2, 1.5, 0.05),
  m('cameraLookAhead', 'Look Ahead', 'Camera', 0, 200, 2),
  m('cameraSmoothing', '카메라 추적 속도', 'Camera', 1, 30, 0.5),
  m('cameraDeadzoneX', '데드존 X', 'Camera', 0, 120, 1),
  m('cameraDeadzoneY', '데드존 Y', 'Camera', 0, 120, 1),
  m('cameraZoom', '카메라 줌 (수동)', 'Camera', 0.5, 2, 0.05),
  m('cameraFramingY', '세로 프레이밍', 'Camera', -120, 60, 1),
  m('enemySizeScale', '적 크기 배율 (적 초기화 시 적용)', 'Scale', 0.5, 1.5, 0.05),
  m('attackRangeScale', '공격 판정 범위 배율', 'Scale', 0.5, 1.5, 0.05),
];

export const TUNING_STORAGE_KEY = 'wft.tuning.v4';

export function createTuning(): Tuning {
  return { ...DEFAULT_TUNING };
}

export function resetTuning(t: Tuning): void {
  Object.assign(t, DEFAULT_TUNING);
}

export function saveTuning(t: Tuning, storage: KeyValueStorage): void {
  storage.setItem(TUNING_STORAGE_KEY, JSON.stringify(t));
}

/** Loads saved values over the defaults; unknown keys and non-numbers are ignored. */
export function loadTuning(t: Tuning, storage: KeyValueStorage): boolean {
  const raw = storage.getItem(TUNING_STORAGE_KEY);
  if (!raw) return false;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    for (const key of Object.keys(DEFAULT_TUNING) as TuningKey[]) {
      const v = data[key];
      if (typeof v === 'number' && Number.isFinite(v)) t[key] = v;
    }
    return true;
  } catch {
    return false;
  }
}

/** Jump take-off speed derived from desired height: v = sqrt(2gh). */
/**
 * Launch speed that reaches `height` px with the fixed 60Hz semi-implicit
 * integration (gravity is applied before the move each tick, which loses about
 * v0·dt/2 of height compared with the continuous formula).
 */
export function launchVelocity(gravity: number, height: number): number {
  const half = (gravity * (1 / 60)) / 2;
  return half + Math.sqrt(half * half + 2 * gravity * height);
}
export const jumpVelocity = (t: Tuning): number => launchVelocity(t.gravity, t.jumpHeight);
export const wallJumpVelocity = (t: Tuning): number => launchVelocity(t.gravity, t.wallJumpHeight);
/** Seconds -> whole fixed 60Hz frames (at least 1 when > 0). */
export const frames = (sec: number): number => (sec <= 0 ? 0 : Math.max(1, Math.round(sec * 60)));
