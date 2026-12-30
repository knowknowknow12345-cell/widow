/**
 * Combat balance data ("무기 간소화 및 전투 시스템 개선"). Frame counts are fixed 60 Hz ticks
 * (independent of the render rate), at Tuning.attackSpeed = 1.
 *
 * Sword recovery: `recovery` = the whole after-delay, counted from the end of the hit window;
 * `stiff` = the movement stiffness at its start (horizontal speed 0, no jump / dash / wire; gravity
 * keeps working in the air). The stiffness is part of the recovery, never added to it. The walking
 * slash and the air attacks have no stiffness (user request: movement never stops), only the recovery. After the
 * stiffness she can move again, but the next attack waits for the whole recovery (the press is kept).
 */
export interface SwordRecovery { stiff: number; recovery: number }

export const SWORD_RECOVERY: Record<string, SwordRecovery> = {
  sword1: { stiff: 4, recovery: 6 },            // 일반 1타
  sword2: { stiff: 4, recovery: 6 },            // 일반 2타
  sword3: { stiff: 8, recovery: 12 },           // 일반 3타
  swordWalk: { stiff: 0, recovery: 8 },         // 이동 중 공격 (경직 없음: 걸음이 멈추지 않음, 요청)
  swordAir: { stiff: 0, recovery: 10 },         // 공중 공격 (벽·천장) (경직 없음, 요청)
  swordDashAttack: { stiff: 6, recovery: 12 },  // 대시 공격
  swordSpin: { stiff: 0, recovery: 12 },        // 공중 회전 베기 (검 공중 공격) (경직 없음, 요청)
  swordCharge: { stiff: 10, recovery: 18 },     // 차지 검 공격
  // 실 창: slower to strike again than the sword; the thrust in the air and on a dash never hold her
  spear1: { stiff: 5, recovery: 10 },           // 1타
  spear2: { stiff: 9, recovery: 16 },           // 2타
  spearWalk: { stiff: 0, recovery: 10 },        // 이동 중 찌르기
  spearAir: { stiff: 0, recovery: 12 },         // 공중 찌르기
  spearDash: { stiff: 0, recovery: 8 },         // 대시 찌르기
  spearCharge: { stiff: 14, recovery: 22 },     // 차지 찌르기
  // 흡수한 AT의 테크닉
  swordPlunge: { stiff: 10, recovery: 16 },     // 내려꽂아 베기 (착지부터)
  spearPlunge: { stiff: 11, recovery: 18 },
  swordRise: { stiff: 9, recovery: 16 },        // 화염 올려베기
  spearRise: { stiff: 10, recovery: 18 },
};

/** Apply the table to an attack's frame data (cancelFrom = end of the stiffness: jump / dash / wire allowed again). */
export function withSwordRecovery<T extends { id: string; startup: number; active: number; recovery: number; cancelFrom: number; stiff?: number; free?: boolean }>(a: T): T {
  const r = SWORD_RECOVERY[a.id];
  if (!r) return a;
  const stiff = Math.min(r.stiff, r.recovery);
  return { ...a, recovery: r.recovery, stiff, cancelFrom: a.free ? 0 : a.startup + a.active + stiff };
}
