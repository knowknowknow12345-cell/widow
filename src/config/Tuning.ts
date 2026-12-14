import type { KeyValueStorage } from './Storage';

/**
 * Every gameplay number lives here so it can be tweaked from the debug panel
 * and persisted. Units: pixels, seconds, frames (fixed 60Hz) where noted.
 */
export const DEFAULT_TUNING = {
  // --- Movement ---
  runSpeed: 150,
  groundAccel: 2000,
  groundDecel: 2400,
  airAccel: 1400,
  airDecel: 500,
  gravity: 1150,
  maxFallSpeed: 540,
  jumpHeight: 74,
  jumpCut: 0.42,
  coyoteFrames: 6,
  jumpBufferFrames: 7,
  dashSpeed: 330,
  dashFrames: 18,
  airDashFrames: 14,
  airDashCount: 1,
  wallSlideSpeed: 70,
  wallFastSlideSpeed: 240,
  wallClimbSpeed: 95,
  wallJumpSpeedX: 210,
  wallJumpLockFrames: 9,
  ceilingMoveSpeed: 95,
  crouchSpeed: 60,
  sneakSpeed: 72,
  // --- Thread ---
  swingAccel: 560,
  swingMinLength: 28,
  swingMaxLength: 260,
  swingReelSpeed: 130,
  swingReleaseBoost: 1.05,
  swingDamping: 0.02,
  /** Pumping only adds speed below this; hard safety cap at 1.6x. */
  swingMaxSpeed: 560,
  swingResetsAirDash: 1,
  wireSpeed: 640,
  wireRange: 380,
  wireExitSpeedRatio: 0.55,
  wireResetsAirDash: 1,
  threadJumpPower: 530,
  threadJumpCharges: 1,
  threadJumpCooldown: 0.8,
  // --- Combat / stats ---
  maxHp: 100,
  maxMp: 100,
  mpRegen: 4,
  mpOnHit: 3,
  attackSpeed: 1,
  damageMultiplier: 1,
  hitstopScale: 1,
  shakeScale: 1,
  invulnFrames: 60,
  parryWindowFrames: 9,
  bindDuration: 3,
  bindCost: 20,
  chargeCost: 15,
  detectCost: 10,
  trapCost: 10,
  // --- Camera ---
  cameraLookAhead: 64,
  cameraSmoothing: 9,
  cameraDeadzoneX: 20,
  cameraDeadzoneY: 28,
};

export type TuningKey = keyof typeof DEFAULT_TUNING;
export type Tuning = { [K in TuningKey]: number };

export interface TuningMeta {
  key: TuningKey;
  label: string;
  group: 'Movement' | 'Thread' | 'Combat' | 'Camera';
  min: number;
  max: number;
  step: number;
  bool?: boolean;
}

const m = (key: TuningKey, label: string, group: TuningMeta['group'], min: number, max: number, step: number, bool = false): TuningMeta =>
  ({ key, label, group, min, max, step, bool });

/** Metadata used by the debug panel to build sliders. */
export const TUNING_META: TuningMeta[] = [
  m('runSpeed', '이동 속도', 'Movement', 40, 400, 1),
  m('groundAccel', '가속도', 'Movement', 200, 6000, 10),
  m('groundDecel', '감속도', 'Movement', 200, 6000, 10),
  m('gravity', '중력', 'Movement', 200, 3000, 10),
  m('maxFallSpeed', '최대 낙하 속도', 'Movement', 100, 1200, 10),
  m('jumpHeight', '점프 높이(px)', 'Movement', 16, 200, 1),
  m('jumpCut', '점프 컷 비율', 'Movement', 0.1, 1, 0.01),
  m('airAccel', '공중 제어력', 'Movement', 0, 5000, 10),
  m('airDecel', '공중 감속', 'Movement', 0, 3000, 10),
  m('coyoteFrames', '코요테 타임(f)', 'Movement', 0, 20, 1),
  m('jumpBufferFrames', '점프 버퍼(f)', 'Movement', 0, 20, 1),
  m('dashSpeed', '대시 속도', 'Movement', 100, 800, 5),
  m('dashFrames', '대시 지속(f)', 'Movement', 4, 60, 1),
  m('airDashFrames', '공중 대시 지속(f)', 'Movement', 4, 60, 1),
  m('airDashCount', '공중 대시 횟수', 'Movement', 0, 5, 1),
  m('wallSlideSpeed', '벽 슬라이드 속도', 'Movement', 0, 300, 1),
  m('wallClimbSpeed', '벽 등반 속도', 'Movement', 0, 300, 1),
  m('wallJumpSpeedX', '벽차기 수평 속도', 'Movement', 50, 500, 5),
  m('ceilingMoveSpeed', '천장 이동 속도', 'Movement', 0, 300, 1),
  m('swingAccel', '웹스윙 가속도', 'Thread', 0, 2000, 10),
  m('swingMinLength', '실 최소 길이', 'Thread', 8, 200, 1),
  m('swingMaxLength', '실 최대 길이', 'Thread', 50, 600, 5),
  m('swingReelSpeed', '실 길이 조절 속도', 'Thread', 0, 500, 5),
  m('swingReleaseBoost', '해제 속도 배율', 'Thread', 0.5, 2, 0.01),
  m('swingDamping', '스윙 감쇠', 'Thread', 0, 1, 0.01),
  m('swingMaxSpeed', '스윙 펌핑 최대 속도', 'Thread', 150, 1200, 10),
  m('swingResetsAirDash', '스윙 시 공중대시 회복', 'Thread', 0, 1, 1, true),
  m('wireSpeed', '와이어 이동 속도', 'Thread', 100, 1500, 10),
  m('wireRange', '와이어 최대 사거리', 'Thread', 50, 800, 5),
  m('wireExitSpeedRatio', '와이어 도착 관성', 'Thread', 0, 1, 0.01),
  m('wireResetsAirDash', '와이어 시 공중대시 회복', 'Thread', 0, 1, 1, true),
  m('threadJumpPower', '실 도약 위력', 'Thread', 100, 1200, 5),
  m('threadJumpCharges', '실 도약 횟수', 'Thread', 0, 5, 1),
  m('threadJumpCooldown', '실 도약 대기(s)', 'Thread', 0, 5, 0.05),
  m('maxHp', '최대 HP', 'Combat', 1, 999, 1),
  m('maxMp', '최대 MP', 'Combat', 1, 999, 1),
  m('mpRegen', 'MP 자연 회복/s', 'Combat', 0, 50, 0.5),
  m('mpOnHit', '적중 시 MP 회복', 'Combat', 0, 30, 1),
  m('attackSpeed', '공격 속도', 'Combat', 0.25, 3, 0.05),
  m('damageMultiplier', '피해량 배율', 'Combat', 0, 10, 0.1),
  m('hitstopScale', '히트스톱 배율', 'Combat', 0, 3, 0.05),
  m('shakeScale', '카메라 흔들림 강도', 'Combat', 0, 3, 0.05),
  m('invulnFrames', '피격 무적(f)', 'Combat', 0, 180, 1),
  m('parryWindowFrames', '패링 판정(f)', 'Combat', 0, 30, 1),
  m('bindDuration', '실 구속 지속(s)', 'Combat', 0.2, 10, 0.1),
  m('bindCost', '실 구속 MP', 'Combat', 0, 100, 1),
  m('chargeCost', '차지 공격 MP', 'Combat', 0, 100, 1),
  m('cameraLookAhead', 'Look Ahead', 'Camera', 0, 200, 1),
  m('cameraSmoothing', '카메라 추적 속도', 'Camera', 1, 30, 0.5),
  m('cameraDeadzoneX', '데드존 X', 'Camera', 0, 120, 1),
  m('cameraDeadzoneY', '데드존 Y', 'Camera', 0, 120, 1),
];

export const TUNING_STORAGE_KEY = 'wft.tuning.v1';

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
export const jumpVelocity = (t: Tuning): number => Math.sqrt(2 * t.gravity * t.jumpHeight);
