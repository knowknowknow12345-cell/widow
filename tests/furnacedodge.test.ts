import { describe, expect, it } from 'vitest';
import type { Action } from '../src/core/Actions';
import { FURNACE as D } from '../src/enemies/FurnaceData';
import { climb } from './furnacebot';
import { Forge } from './furnacestage';

/**
 * 공격 패턴 수정 §2.4, §10: the wall is no shelter, but whoever moves gets through, without any part. Here with nothing but up and down
 * on the wall; jumps, dashes and the wire (tests/furnacebot) come on top of that.
 */
function onTheWall(f: Forge, k: 'barrage' | 'clock', side: 1 | -1, up: number): { lost: number[]; free: number } {
  const x = side > 0 ? f.room.x1 - 10 : f.room.x0 + 10;
  f.p.hp = 1000;
  const hold: Action = side > 0 ? 'right' : 'left';
  f.put(x - f.room.x0, f.room.floor - up); f.go(2, [hold]);
  expect(f.p.move).toBe('wallCling');
  const lost: number[] = []; let hp = f.p.hp, free = 0;
  for (let i = 0; i < 1500 && !(f.s.mode !== k || (f.s.step === 'recover' && !f.room.blades.length && !f.w.combatSys.projectiles.length)); i++) {
    f.go(1, f.p.move === 'wallCling' || f.p.move === 'wallClimb' ? climb(f.w, x) : [hold]);
    if (f.p.hp < hp) lost.push(hp - f.p.hp); hp = f.p.hp; free++;
  }
  return { lost, free };
}

describe('the wall is no shelter, but nobody has to be hit there', () => {
  it('용암 검기: up and down between the blades, both phases, whatever the order', () => {
    for (const phase of [0, 1]) for (let k = 0; k < 5; k++) {
      const f = new Forge().fight(k * 131 + 7); if (phase) f.second(); f.w.flags.god = true; f.put(312); f.call('barrage'); f.w.flags.god = false;
      const r = onTheWall(f, 'barrage', f.s.dir, 60 + k * 30); expect(r.lost, `phase ${phase} round ${k}`).toEqual([]); expect(r.free).toBeGreaterThan(150);
    }
  });
  it('나선 화염: through the holes, on either wall, whichever way it turns', () => {
    for (const side of [1, -1] as const) for (const way of [1, -1] as const) for (const up of [20, 120, 230]) {
      const f = new Forge().fight(3).second(); f.w.flags.god = true; f.put(312); f.call('clock'); f.w.flags.god = false; f.s.dir = way;
      const r = onTheWall(f, 'clock', side, up); expect(r.lost, `side ${side} way ${way} from ${up}`).toEqual([]); expect(r.free).toBeGreaterThan(300);
    }
  });
  it('나선 화염: whoever keeps still is hit, on both walls at every height, on the floor and under the ceiling', () => {
    const still: [number, number][] = []; for (const x of [10, 614]) for (let up = 0; up <= 250; up += 25) still.push([x, up]); for (let x = 40; x < 620; x += 64) still.push([x, 0]);
    for (const [x, up] of still) {
      const f = new Forge().fight(x + up).second(); f.w.flags.god = true; f.put(40); f.call('clock'); f.until(() => f.s.step === 'active'); f.w.flags.god = false; f.p.hp = 1000;
      f.put(x, f.room.floor - up); const grip: Action[] = up ? [x < 300 ? 'left' : 'right'] : []; f.go(2, grip);
      const l = f.losses(() => f.s.step === 'recover' && !f.w.combatSys.projectiles.length, 900); expect(l.length, `x ${x} up ${up}`).toBeGreaterThan(0); expect(!up && Math.abs(x - 312) < 120 ? [D.damage.shot, D.damage.charge] : [D.damage.shot]).toContain(l[0]); // under her: the hammer itself
    }
  });
});
