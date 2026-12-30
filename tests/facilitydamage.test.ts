import { describe, expect, it } from 'vitest';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { AT_SHOT, SHIELD } from '../src/enemies/AtRobots';

import { ATTACKS, isMelee, wireSpinAttack } from '../src/combat/AttackData';
import type { EnemyKind } from '../src/stages/StageData';
import { makeWorld, run, step } from './helpers';

/** 시설 스테이지 피해량 · 넉백 · 걷기 베기 (사용자 요청 2026-12-30). */
const BLADES = Object.keys(ATTACKS).filter((id) => isMelee(ATTACKS[id].weapon));
const foe = (kind: EnemyKind, x = 300) => { const w = makeWorld([], [{ kind, x, y: 400, facing: -1 }]); return { w, e: w.enemies[0] }; };

describe('시설 스테이지의 피해량', () => {
  it('contact: the flying robot x3, those on the ground x2; every shot 30, the fist of the shield bearer 30', () => {
    expect([ENEMY_DEFS.atFlyer.contactDamage, ENEMY_DEFS.atShield.contactDamage, ENEMY_DEFS.atCrusher.contactDamage]).toEqual([24, 20, 20]);
    expect([AT_SHOT.damage, SHIELD.damage]).toEqual([30, 30]);
    for (const [kind, hurt] of [['atFlyer', 24], ['atShield', 20], ['atCrusher', 20]] as const) {
      const { w, e } = foe(kind); w.flags.aiStop = false; e.cooldown = 999;
      e.box.x = w.player.box.x; e.box.y = w.player.box.y; run(w, 1);
      expect(100 - w.player.hp, kind).toBe(hurt);
    }
  });
  it('the fist takes exactly 30', () => {
    const { w, e } = foe('atShield', 250); let last = 100, blow = 0;
    for (let i = 0; i < 300 && !blow; i++) { run(w, 1); if (w.player.hp < last && e.attack) blow = last - w.player.hp; last = w.player.hp; }
    expect(blow).toBe(30);
  });
});

describe('검의 넉백', () => {
  const blow = (kind: EnemyKind, id: string) => { const { w, e } = foe(kind); e.hp = 9999; e.vel.x = 77; w.combatSys.hitEnemy(e, id === 'wireSpin' ? wireSpinAttack(10) : ATTACKS[id], 1); return e.vel; };
  it('machines never give way to the blade, whichever blow', () => {
    for (const kind of ['atFlyer', 'atShield', 'atCrusher', 'atTurret'] as const) for (const id of [...BLADES, 'wireSpin']) {
      const v = blow(kind, id); expect(Math.abs(v.x) + Math.abs(Math.min(0, v.y)), `${kind} ${id}`).toBe(kind === 'atTurret' ? 77 : 0);
    }
  });
  it('anyone else is pushed by the third cut and by the second thrust, by no other', () => {
    for (const id of [...BLADES, 'wireSpin']) {
      const pushed = id === 'sword3' || id === 'spear2', v = blow('portMelee', id);
      expect(v.x > 77, id).toBe(pushed); if (!pushed) expect(v.x, id).toBe(0);
    }
  });
  it('needles push as before', () => { const v = blow('portMelee', 'needle1'); expect(v.x).toBeGreaterThan(0); });
});

describe('걸으며 베기는 무적이 아니다', () => {
  for (const kind of ['guard', 'portRifle', 'melee', 'atShield', 'atFlyer', 'atCrusher'] as const) {
    it(`${kind}: walking through it with the blade out hurts as much as without`, () => {
      const go = (cut: boolean) => {
        const { w, e } = foe(kind); e.hp = 9999; e.def.robot === 'shield' && (e.shield = 0);
        for (let i = 0; i < 90 && w.player.hp === 100; i++) step(w, ['right'], cut && i % 8 === 0 ? ['attack'] : []);
        return 100 - w.player.hp;
      };
      expect(go(false)).toBeGreaterThan(0); expect(go(true)).toBeGreaterThanOrEqual(go(false) > 0 ? 1 : 0);
    });
  }
  it('a standing cut still makes him harmless while he reels', () => {
    const { w, e } = foe('melee'); e.hp = 9999; w.combatSys.hitEnemy(e, ATTACKS.sword1, 1); expect([e.hitstun > 0, e.hurtsToTouch]).toEqual([true, false]);
    e.hitstun = 0; w.combatSys.hitEnemy(e, ATTACKS.swordWalk, 1); expect([e.hitstun > 0, e.hurtsToTouch]).toEqual([true, true]);
  });
});
