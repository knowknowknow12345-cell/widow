import { describe, expect, it } from 'vitest';
import { createTuning } from '../src/config/Tuning';
import { InputState } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { buildHideoutBaseStage } from '../src/stages/HideoutBaseStage';
import { ROUTE_STAGES } from '../src/stages/RouteStages';
import { HideoutDirector } from '../src/story/HideoutDirector';
import { openNextPeriod, openPlaces } from '../src/story/Memories';
import { MissionSelectMenu } from '../src/story/MissionSelectMenu';
import { memoriesSave, routesSave } from '../src/story/PresetSaves';
import { loadRaidSave, newRaidSave, RAID_SAVE_KEY, type RaidSave } from '../src/story/RaidSave';
import { activeRoute, clearRoute, contactDue, departRoute, firstClears, leaveRoute, ROUTE_IDS, ROUTES, routeTally, secondRestDue } from '../src/story/Routes';
import { CONTACT_LINES } from '../src/story/RoutesText';
import { specLines } from './speclines';

const press = (...k: string[]): InputState => InputState.of({ held: k as never, pressed: k as never });
const parseRaidSave = (raw: string): RaidSave | null => loadRaidSave({ getItem: (k: string) => (k === RAID_SAVE_KEY ? raw : null) } as never);
const reload = (s: RaidSave): RaidSave => parseRaidSave(JSON.stringify(s))!;
function base(s: RaidSave) {
  const w = new GameWorld(undefined, buildHideoutBaseStage()); let routes = 0, rest = 0, saves = 0;
  const d = new HideoutDirector(w, s, { save: () => { saves++; }, canDepart: () => false, depart: () => undefined, rest: () => { rest++; }, routes: () => { routes++; } });
  const said: string[] = [];
  let was = '';
  const tick = (input?: InputState) => {
    w.update(input ?? (d.dialogue.view.waiting ? press('jump') : InputState.EMPTY));
    const v = d.dialogue.view, l = v.text ? `${v.speakerName}: ${v.text}` : '';
    if (l && l !== was && d.phase === 'call') said.push(l);
    if (l) was = l;
  };
  const till = (f: () => boolean, input?: () => InputState | undefined) => { let i = 0; for (; i < 9000 && !f(); i++) tick(input?.()); return i < 9000; };
  return { w, d, tick, till, said, routes: () => routes, rest: () => rest, saves: () => saves };
}

describe('정보상의 연락 (명세 2)', () => {
  it('back from the first rest: it buzzes, twenty lines word for word, four routes, MISSION SELECT', () => {
    const s = memoriesSave(['shooting_range']), a = base(s);
    expect(contactDue(s)).toBe(true);
    expect(a.till(() => a.d.phase === 'call')).toBe(true);
    expect(a.till(() => a.d.call!.state === 'ring' && a.d.call!.t > 0.2)).toBe(true);
    // the controls are gone, whatever she presses
    const x = a.w.player.cx, y = a.w.player.box.y;
    for (let i = 0; i < 40; i++) a.tick(press('right', 'dash', 'attack'));
    expect([a.w.player.cx, a.w.player.box.y, a.w.combat.state]).toEqual([x, y, 'none']);
    a.till(() => a.d.call!.raised >= 1); expect(a.w.player.scriptUpper).toMatchObject({ clip: 'phoneCall', t: 1 });
    a.till(() => a.said.length === 11); expect(a.d.call!.routes.length).toBe(0); // nothing before 「지금 보내줄게」
    expect(a.till(() => a.routes() > 0)).toBe(true);
    expect(a.d.call!.routes.length).toBe(4);
    expect(a.said).toEqual(specLines('2.3'));
    expect(CONTACT_LINES.length).toBe(20);
    expect([s.routes.contacted, a.w.player.scriptUpper, a.routes(), a.rest()]).toEqual([true, null, 1, 0]);
  });
  it('once: neither the next visit nor a reload brings it back', () => {
    const s = memoriesSave(['shooting_range']), a = base(s); a.till(() => a.routes() > 0);
    const b = base(reload(s)); expect(b.till(() => b.d.phase === 'free')).toBe(true); expect([b.said.length, b.routes()]).toEqual([0, 0]);
    expect(b.d.routeRow).toBe(true);
  });
  it('never before a rest was completed', () => {
    for (const s of [newRaidSave(), memoriesSave([], null)]) expect(contactDue(s)).toBe(false);
  });
});

describe('MISSION SELECT (명세 3·4)', () => {
  const open = (s: RaidSave, points = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]) => {
    const log: string[] = [], m = new MissionSelectMenu(s, createTuning(), { save: () => log.push('save'), points: () => points, go: (id) => log.push(`go:${id}`), back: () => log.push('back') });
    const wait = (n: number) => { for (let i = 0; i < n; i++) m.update(InputState.EMPTY); };
    const tap = (...ks: string[]) => { for (const k of ks) { m.update(press(k)); m.update(InputState.EMPTY); } };
    wait(200);
    return { m, log, wait, tap };
  };
  it('four stages with the names of the spec; only what has a map can be entered', () => {
    expect(ROUTE_IDS.map((id) => [ROUTES[id].code, ROUTES[id].name, ROUTES[id].kind, ROUTES[id].built])).toEqual([
      ['STAGE 03', '중공업 제련 시설', '물자', true], ['STAGE 04', '지하 생명공학 연구소', '연구', false], ['STAGE 05', '불법 지하 카지노', '자금', false], ['STAGE 06', '화물철도 차량기지', '인력', false]]);
    for (const id of ROUTE_IDS) expect(!!ROUTE_STAGES[id], id).toBe(ROUTES[id].built);
    const s = routesSave(); for (const id of ROUTE_IDS) expect(routeTally(s.atParts, id)).toEqual({ parts: [0, 3], cores: [0, 1] });
  });
  it('the arrows walk the 2x2 board and stop at its edges; the button under it is reached from below', () => {
    const { m, tap } = open(routesSave());
    const at = (...k: string[]) => { tap(...k); return m.onEquip ? 'equip' : m.id; };
    expect([at('left'), at('up'), at('right'), at('right'), at('down'), at('left'), at('down'), at('up'), at('up')]).toEqual(['stage03', 'stage03', 'stage04', 'stage04', 'stage06', 'stage05', 'equip', 'stage05', 'stage03']);
  });
  it('a stage that is not built can be looked at, refuses, and changes nothing', () => {
    for (const [keys, id] of [[['right'], 'stage04'], [['down'], 'stage05'], [['right', 'down'], 'stage06']] as const) {
      const s = routesSave(), { m, log, tap, wait } = open(s);
      tap(...keys, 'jump'); expect([m.page, m.id]).toEqual(['detail', id]);
      tap('jump'); expect(m.refused).not.toBeNull(); wait(200);
      expect([m.refused, m.departing, log.some((l) => l.startsWith('go')), activeRoute(s.routes), s.routes.stages[id].entered]).toEqual([null, null, false, null, false]);
      expect([departRoute(s, id), clearRoute(s, id), firstClears(s.routes)]).toEqual([false, false, 0]);
      tap('pause', 'pause'); expect(log.at(-1)).toBe('back'); expect(s.routes.selected).toBe(id);
    }
  });
  it('sets out for STAGE 03 from the beginning, or from a checkpoint she has touched', () => {
    const s = routesSave(), a = open(s);
    a.tap('jump'); expect(a.m.rows).toEqual(['depart', 'equip', 'back']); a.tap('jump'); a.wait(100);
    expect([a.log.at(-1), activeRoute(reload(s).routes), s.routes.stages.stage03.beacon]).toEqual(['go:stage03', 'stage03', null]);
    leaveRoute(s, 'stage03'); s.routes.stages.stage03.beacons = ['b']; s.routes.stages.stage03.beacon = 'b';
    const b = open(s); b.tap('jump'); expect(b.m.starts.map((q) => q.id)).toEqual([null, 'b']); expect(b.m.from).toBe(1);
    b.tap('jump'); b.wait(100); expect(s.routes.stages.stage03.beacon).toBe('b');
  });
  it('weapons and AT parts are changed before setting out, by the rules they have', () => {
    const s = routesSave(), { m, log, tap } = open(s);
    s.atParts.owned = ['scanner', 'deflector', 'refresh', 'release']; s.atParts.equipped = ['scanner'];
    tap('down', 'down', 'jump'); expect(m.page).toBe('equip');
    const list = m.equip!.weapons, ranged = (): string => s.weapons.equipped.ranged;
    for (let i = 0; i < 6 && ranged() !== 'gun'; i++) { tap('jump'); if (ranged() !== 'gun') tap('down'); }
    expect(ranged()).toBe('gun'); expect(list.page).toBe('weapons');
    tap('right'); expect(m.equip!.tab).toBe('parts');
    for (let i = 0; i < 4; i++) { tap('down', 'jump'); }
    expect(s.atParts.equipped.length).toBeGreaterThan(1); expect(log).toContain('save');
    tap('pause'); expect(m.page).toBe('cards');
  });
});

describe('두 번째 MEMORIES (명세 3.3)', () => {
  it('opens only when two different stages were cleared for the first time', () => {
    const s = routesSave();
    expect(clearRoute(s, 'stage03')).toBe(true); expect(clearRoute(s, 'stage03')).toBe(false); // the same stage twice counts once
    expect([firstClears(s.routes), secondRestDue(s.routes)]).toEqual([1, false]);
    const a = base(s); a.till(() => a.d.phase === 'free'); expect(a.rest()).toBe(0);
    s.routes.cleared.push('stage04'); // (as it will be once that stage exists)
    expect(secondRestDue(s.routes)).toBe(true);
    const been = [...s.memories.finished], b = base(s); expect(b.till(() => b.rest() > 0)).toBe(true);
    expect([s.routes.secondRest, s.memories.opened, secondRestDue(s.routes)]).toEqual([true, 2, false]);
    for (const id of been) expect(openPlaces(s.memories)).not.toContain(id);
    s.resting = false; expect(openNextPeriod(s)).toBe(false);
  });
});

describe('저장 (명세 18)', () => {
  it('a save from before the routes keeps everything and reads the new fields as their defaults', () => {
    const old = memoriesSave(['breakwater']), raw = JSON.parse(JSON.stringify(old)); delete raw.routes;
    const s = parseRaidSave(JSON.stringify(raw))!;
    expect(s.routes).toEqual(newRaidSave().routes);
    const { routes: _a, ...x } = s, { routes: _b, ...y } = old; expect(x).toEqual(y);
    expect(contactDue(s)).toBe(true); // she was back already: he calls the next time she is home
  });
  it('every field survives; broken values fall back; a stage without a map is never active or cleared', () => {
    const s = routesSave(); departRoute(s, 'stage03');
    Object.assign(s.routes.stages.stage03, { beacon: 'x', beacons: ['x'], levers: ['l'], seen: ['call'], hints: ['h'], midBoss: true, reachedEnd: true, zone: 'z' }); clearRoute(s, 'stage03');
    expect(reload(s).routes).toEqual(s.routes);
    const raw = JSON.parse(JSON.stringify(s)); raw.routes.stages.stage04 = { active: true, clear: true, entered: true }; raw.routes.cleared = ['stage04', 'stage04', 7]; raw.routes.selected = 'nowhere'; raw.routes.stages.stage05 = 'x';
    const r = parseRaidSave(JSON.stringify(raw))!.routes;
    expect([r.cleared, r.selected, r.stages.stage04.active, r.stages.stage04.clear]).toEqual([[], 'stage03', false, false]);
  });
});
