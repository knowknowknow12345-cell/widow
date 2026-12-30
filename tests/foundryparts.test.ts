import { describe, expect, it } from 'vitest';
import { acquire, newAtParts, parseAtParts, PARTS, togglePart, type PartId } from '../src/config/AtParts';
import { acquireCard } from '../src/story/AcquireText';
import type { GameWorld } from '../src/core/GameWorld';
import { gimmickWorld, run, step } from './helpers';

/** The three parts and the core of STAGE 03 (명세 13, 14). */
const wear = (w: GameWorld, ...p: PartId[]) => { w.parts = new Set(p); return w; };
const mid = (w: GameWorld) => { w.player.box.x = 1000; w.player.prevX = 1000; return w; };

describe('IMPACT ABSORBER', () => {
  const hit = (parts: PartId[], air: boolean) => {
    const w = wear(mid(gimmickWorld([])), ...parts), p = w.player; if (air) { p.box.y -= 60; run(w, 1); }
    const x = p.box.x; w.combatSys.hurtPlayer(20, p.cx + 30, {}); const move = p.move, inv = p.invuln, hf = p.hurtFrames; run(w, 40);
    return { dx: Math.abs(p.box.x - x), hp: p.hp, move, inv, hf };
  };
  it('a blow moves her 0 px, on the ground and in the air; damage, stiffness, invulnerability and pose are the same', () => {
    for (const air of [false, true]) { const a = hit([], air), b = hit(['absorber'], air); expect(a.dx).toBeGreaterThan(20); expect(b).toEqual({ ...a, dx: 0 }); }
  });
  it('belts still carry her, blades still kill her', () => {
    const w = wear(gimmickWorld([{ kind: 'conveyor', id: 'c', x: 100, y: 400, w: 600, speed: 90 }]), 'absorber'); const x = w.player.box.x; run(w, 60); expect(w.player.box.x - x).toBeCloseTo(90, 0);
    const s = wear(gimmickWorld([{ kind: 'saw', id: 's', x: 210, y: 390, r: 30 }]), 'absorber'); run(s, 5); expect(s.player.dead).toBe(true);
  });
});

describe('ACCELERATION MODULE', () => {
  const dash = (parts: PartId[], air: boolean, hold = 60) => {
    const w = wear(mid(gimmickWorld([])), ...parts), p = w.player; if (air) { p.box.y -= 200; run(w, 1); }
    const x = p.box.x; let t = 0, top = 0; step(w, ['dash'], ['dash']);
    while ((p.move === 'dash' || p.move === 'airDash') && t < 60) { top = Math.max(top, Math.abs(p.vel.x)); t++; step(w, t < hold ? ['dash'] : []); }
    run(w, 5); return { d: p.box.x - x, t, top };
  };
  it('ground dash: 15 % faster, the same time, so 15 % farther', () => { const a = dash([], false), b = dash(['accelerator'], false); expect(b.top / a.top).toBeCloseTo(1.15, 5); expect(b.t).toBe(a.t); expect(b.d / a.d).toBeCloseTo(1.15, 3); });
  it('air dash: 15 % faster, shorter, and measured exactly as far as before', () => { const a = dash([], true), b = dash(['accelerator'], true); expect(b.top / a.top).toBeCloseTo(1.15, 5); expect(b.t).toBeLessThan(a.t); expect(a.d).toBeGreaterThan(115); expect(Math.abs(b.d - a.d)).toBeLessThan(0.01); });
  it('on a ceiling the same', () => {
    const go = (parts: PartId[]) => { const w = wear(gimmickWorld([], [{ x: 0, y: 200, w: 1900, h: 20 }]), ...parts), p = w.player; p.box.x = 800; p.box.y = 224; step(w, ['up', 'wire'], ['wire']); for (let i = 0; i < 40 && p.move !== 'ceilingCling'; i++) step(w, ['up']); expect(p.move).toBe('ceilingCling'); const x = p.box.x; step(w, ['right', 'dash'], ['dash']); for (let i = 0; i < 40 && (i < 2 || p.move === 'ceilingDash'); i++) step(w, ['dash']); return p.box.x - x; };
    expect(go([])).toBeGreaterThan(100); expect(Math.abs(go(['accelerator']) - go([]))).toBeLessThan(0.01);
  });
  it('C still decides the length; one air dash as before; walking, dash jump and wire unchanged; taken off, all is as it was', () => {
    expect(dash(['accelerator'], true, 4).d).toBeLessThan(dash(['accelerator'], true).d - 50);
    const run1 = (parts: PartId[], held: ('right' | 'dash' | 'jump')[], pressed: ('dash' | 'jump')[]) => { const w = wear(mid(gimmickWorld([])), ...parts); step(w, held, pressed); run(w, 1, held); step(w, held, held.includes('jump') ? ['jump'] : []); const v = w.player.vel.x; run(w, 8, held); return [v, w.player.vel.x]; };
    expect(run1(['accelerator'], ['right'], [])).toEqual(run1([], ['right'], []));
    const j = (parts: PartId[]) => { const w = wear(mid(gimmickWorld([])), ...parts); step(w, ['right', 'dash'], ['dash']); step(w, ['right', 'dash', 'jump'], ['jump']); run(w, 10, ['right', 'jump']); return [w.player.vel.x, w.player.dashJump, w.player.airDashesLeft]; };
    expect(j(['accelerator'])).toEqual(j([]));
    const w = wear(mid(gimmickWorld([])), 'accelerator'); w.parts = new Set(); step(w, ['dash'], ['dash']); step(w, ['dash']); expect(w.player.vel.x).toBe(w.tuning.dashSpeed);
  });
});

describe('owning them', () => {
  it('the descriptions are the user’s; nothing is put on by itself; the costs hold her to her capacity', () => {
    expect(`${PARTS.absorber.origin} ${PARTS.absorber.effect}`).toBe('산업용 로봇에 사용되던 충격 흡수 장치를 개량한 AT 파츠. 피격 시 발생하는 넉백을 무효화한다.');
    expect(`${PARTS.accelerator.origin} ${PARTS.accelerator.effect}`).toBe('고속 폐기물 운반 로봇에 사용되던 가속 장치. 지상 및 공중 대시 속도를 증가시킨다. 공중 대시의 최대 이동 거리는 증가하지 않는다.');
    expect(`${PARTS.recycler.origin} ${PARTS.recycler.effect}`).toBe('폐기된 AT 장비에 남아 있는 에너지를 회수하기 위해 제작된 재순환 회로. 적을 처치했을 때 HP 및 특수 AT 회복 아이템이 드롭될 확률이 증가한다.');
    const s = newAtParts(); for (const id of ['absorber', 'accelerator', 'recycler'] as const) expect(acquire(s, id)).toBe(true);
    expect(s.equipped).toEqual([]); expect([togglePart(s, 'absorber'), togglePart(s, 'accelerator'), togglePart(s, 'recycler')]).toEqual(['on', 'on', 'full']);
  });
  it('the core: +1 for good, once, kept through a save', () => {
    const s = newAtParts(); expect(acquire(s, 'core_foundry')).toBe(true); expect(acquire(s, 'core_foundry')).toBe(false); expect(s.capacity).toBe(7);
    expect(parseAtParts(JSON.parse(JSON.stringify(s))).capacity).toBe(7); expect(acquireCard('core_foundry', 7)).toMatchObject({ code: 'AT CAPACITY INCREASED', name: '최대 AT 증가', text: '6 → 7' });
  });
  it('the scanner tells a core from a part', () => {
    const go = (item: 'absorber' | 'core_foundry') => { const w = wear(gimmickWorld([{ kind: 'atItem', id: 'i', item, x: 400, y: 400 }]), 'scanner'); const s: string[] = []; for (let i = 0; i < 90; i++) { run(w, 1); s.push(...w.sounds.splice(0)); } return [w.scanner.core, s.includes('scanPing'), s.includes('scanPingCore')]; };
    expect(go('absorber')).toEqual([false, true, false]); expect(go('core_foundry')).toEqual([true, false, true]);
  });
});
