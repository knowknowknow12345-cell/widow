import { describe, expect, it } from 'vitest';
import { acquire, togglePart } from '../src/config/AtParts';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { createTuning } from '../src/config/Tuning';
import { MemoryStorage } from '../src/config/Storage';
import { BASE, BASE_SPOTS, buildHideoutBaseStage } from '../src/stages/HideoutBaseStage';
import { buildHideoutStage, H_FLOOR, H_TILE, HIDEOUT } from '../src/stages/HideoutStage';
import { BASE_TEXT, HideoutDirector, type HideoutCallbacks } from '../src/story/HideoutDirector';
import { missionList, MISSIONS } from '../src/story/Missions';
import { LEGACY_SAVE_KEY, loadRaidSave, newHideout, newRaidSave, RAID_SAVE_KEY, writeRaidSave, type RaidSave } from '../src/story/RaidSave';

const END = HIDEOUT.livingEnd * H_TILE, WALL = BASE.wall * H_TILE, FLOOR = H_FLOOR * H_TILE;
/** Just back from the interlude: first arrival. */
const saved = (): RaidSave => { const s = newRaidSave(); return { ...s, openingSeen: true, checkpoint: 'hangar', stage01: { ...s.stage01, stageClear: true }, interlude01: 'stage02Ready' }; };
/** The same with the scanner from the bar, still in her pocket. */
const given = (): RaidSave => { const s = saved(); acquire(s.atParts, 'scanner'); return s; };
/** The scanner is on, the first visit to the sofa is over. */
const fitted = (): RaidSave => { const s = given(); togglePart(s.atParts, 'scanner'); s.atParts.tutorialDone = true; return s; };
const visited = (): RaidSave => ({ ...fitted(), hideout: { entered: true, arrivalSeen: true, readySeen: true, missionTutorialDone: true, departReady: null } });

function base(over: Partial<HideoutCallbacks> = {}, save = visited()) {
  const w = new GameWorld(createTuning(), buildHideoutBaseStage());
  const saves: RaidSave[] = [], left: string[] = [];
  const d = new HideoutDirector(w, save, { save: (s) => saves.push(structuredClone(s)), canDepart: () => false, depart: (m) => left.push(m), ...over });
  const go = (n: number, held: Action[] = [], pressed: Action[] = []) => { for (let i = 0; i < n; i++) w.update(InputState.of({ held: [...held, ...(i ? [] : pressed)], pressed: i ? [] : pressed })); };
  const tap = (a: Action) => { go(1, [], [a]); go(1); };
  return { w, d, saves, left, go, tap };
}
type B = ReturnType<typeof base>;
const enter = (b: B) => { for (let i = 0; i < 300 && b.d.phase === 'enter'; i++) b.go(1); };
/** Finishes Widow's line with Z. */
const hear = (b: B) => { for (let i = 0; i < 600 && b.d.phase === 'talk'; i++) b.go(1, [], i % 20 === 19 ? ['jump'] : []); };
const walkTo = (b: B, id: 'board' | 'sofa' | 'exit') => {
  const s = BASE_SPOTS.find((q) => q.id === id)!;
  for (let i = 0; i < 600 && Math.abs(b.w.player.cx - s.x) > 6; i++) b.go(1, [b.w.player.cx < s.x ? 'right' : 'left']);
  b.go(2);
  expect(b.d.spot?.id).toBe(id);
};
const openBoard = (b: B) => { enter(b); walkTo(b, 'board'); b.tap('jump'); expect(b.d.phase).toBe('missions'); };

describe('home base stage (아지트 복원)', () => {
  const src = buildHideoutStage(), st = buildHideoutBaseStage();

  it('keeps every prop of the original living area where it was, plus only the original door', () => {
    const original = src.props!.filter((p) => p.x < END);
    expect(original.length).toBe(10);
    expect(st.props!.slice(0, -1)).toEqual(original);
    expect(st.props!.at(-1)).toMatchObject({ kind: 'door', x: BASE.door * H_TILE, y: FLOOR });
    const shelf = src.solids.find((s) => s.oneWay)!;
    expect(st.solids).toContainEqual(shelf);
  });

  it('has nothing of the training ground: no dummies, terrain, triggers, zones or gimmicks', () => {
    expect(st.enemies).toEqual([]);
    expect(st.gimmicks ?? []).toEqual([]);
    expect(st.interactables).toEqual([]);
    expect(st.zones.map((z) => z.id)).toEqual(['living']);
    expect(st.points!.map((p) => p.id)).toEqual(['spawn']);
    expect(st.solids).toHaveLength(5); // left wall, roof, floor, shelf, right wall
    for (const s of st.solids) expect(s.x + s.w).toBeLessThanOrEqual(st.width);
    expect(st.width).toBe(WALL + 2 * H_TILE);
  });

  it('is closed: running, dashing, climbing and jumping at random never leaves the room or shows outside it', () => {
    const b = base();
    enter(b);
    let seed = 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let min = 1e9, max = 0;
    for (let k = 0; k < 500; k++) {
      const held: Action[] = [];
      if (rnd() < 0.85) held.push(Math.floor(k / 12) % 2 ? 'left' : 'right');
      if (rnd() < 0.4) held.push('up');
      const pressed: Action[] = rnd() < 0.4 ? ['jump'] : rnd() < 0.4 ? ['dash'] : rnd() < 0.3 ? ['attack'] : [];
      if (b.d.missionScreen || b.d.menu) b.tap('pause'); // a random Z near a spot used it
      hear(b);
      b.go(12, held, pressed);
      const p = b.w.player.box, c = b.w.camera;
      min = Math.min(min, p.x); max = Math.max(max, p.x + p.w);
      expect(p.x).toBeGreaterThanOrEqual(2 * H_TILE - 0.01);
      expect(p.x + p.w).toBeLessThanOrEqual(WALL + 0.01);
      expect(p.y + p.h).toBeLessThanOrEqual(FLOOR + 0.01);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x + c.viewW).toBeLessThanOrEqual(st.width + 0.01);
    }
    expect(min).toBeLessThan(2 * H_TILE + 1); // both ends really were reached
    expect(max).toBeGreaterThan(WALL - 1);
    expect(b.w.player.hp).toBe(100);
    expect(b.w.deaths).toBe(0);
  });
});

describe('home base play', () => {
  it('a later visit fades in without lines, then gives control; abilities stay as saved', () => {
    const s = visited();
    s.abilities.wire = true;
    const b = base({}, s);
    const x0 = b.w.player.cx;
    b.go(20, ['right']);
    expect(b.w.player.cx).toBe(x0);
    enter(b);
    expect(b.d.phase).toBe('free');
    expect(b.d.dialogue.view.box).toBe(0);
    b.go(30, ['right']);
    expect(b.w.player.cx).toBeGreaterThan(x0 + 40);
    expect(b.w.abilities).toEqual({ ...newRaidSave().abilities, wire: true });
    expect(Object.values(base().w.abilities).some(Boolean)).toBe(false);
  });

  it('first arrival: the line, the sofa, the lesson, the scanner on, ready to go, then the board', () => {
    const b = base({}, given());
    enter(b);
    expect(b.d.phase).toBe('talk');
    const x0 = b.w.player.cx;
    b.go(90, ['right']);
    expect(b.w.player.cx).toBe(x0);
    expect(b.d.dialogue.view).toMatchObject({ speakerName: '위도우', text: '아까 받은 물건이나 장착해 볼까.' });
    expect(b.d.objective).toBeNull();
    hear(b);
    expect([b.d.phase, b.d.guideSpot, b.w.player.grounded]).toEqual(['free', 'sofa', true]);
    b.go(60);
    expect(b.w.player.cx).toBe(x0); // no automatic walk
    expect(b.d.objective).toBe('소파로 이동하여 AT 파츠를 장착하세요.');
    walkTo(b, 'sofa');
    expect(b.d.objective).toBe('Z — 커스터마이징');
    const at = { x: b.w.player.box.x, y: b.w.player.box.y };
    b.tap('jump');
    expect(b.d.phase).toBe('customize');
    expect(b.w.parts.size).toBe(0);
    b.go(30, ['right', 'jump'], ['dash', 'attack']);
    const said: string[] = [];
    for (let i = 0; i < 4; i++) { said.push(b.d.menu!.lessonText!); b.tap('jump'); }
    said.push(b.d.menu!.lessonText!);
    expect(said).toEqual([
      'AT 파츠는 기존 능력에 새로운 효과를 부여하는 특수한 장치입니다.', '각 AT 파츠는 일정량의 AT 용량을 사용합니다.', '최대 AT 용량을 초과하여 파츠를 장착할 수 없습니다.',
      'AT 파츠는 아지트의 커스터마이징 화면에서 장착하거나 해제할 수 있습니다.', '정보상에게 받은 스캐너를 장착해 보세요.']);
    expect([b.d.menu!.used, b.d.save.atParts.capacity]).toEqual([0, 6]);
    b.tap('jump');
    expect([b.d.menu!.used, b.d.menu!.lessonText]).toEqual([1, '스캐너 장착 완료.']);
    expect(b.saves.at(-1)!.atParts).toMatchObject({ equipped: ['scanner'], tutorialDone: true });
    expect([...b.w.parts]).toEqual(['scanner']);
    b.tap('jump');
    expect(b.d.menu!.lessonText).toBe('스테이지를 탐색하여 새로운 AT 파츠를 발견할 수 있습니다.');
    expect(b.d.menu!.guideOut).toBe(true);
    b.tap('pause');
    expect({ x: b.w.player.box.x, y: b.w.player.box.y }).toEqual(at);
    expect(b.d.phase).toBe('talk');
    b.go(90);
    expect(b.d.dialogue.view.text).toBe('그럼... 준비도 마쳤으니 슬슬 가볼까.');
    hear(b);
    expect(b.d.objective).toBe('사건 게시판으로 이동하세요.');
    walkTo(b, 'board');
    expect(b.d.objective).toBe('Z — 임무 확인');
    expect(b.saves.at(-1)!.hideout).toMatchObject({ arrivalSeen: true, readySeen: true, missionTutorialDone: false });
    b.tap('jump');
    expect(b.saves.at(-1)!.hideout.missionTutorialDone).toBe(true);
    b.tap('pause');
    expect(b.d.phase).toBe('free');
    expect(b.d.objective).toBeNull();
    // next start: neither lines nor guides
    const c = base({}, structuredClone(b.saves.at(-1)!));
    enter(c);
    expect(c.d.phase).toBe('free');
    expect(c.d.guiding).toBe(false);
    expect(JSON.stringify(BASE_TEXT)).not.toContain('습격해볼까');
  });

  it('left in between: the guide of that moment comes back, a line already heard does not', () => {
    const s = given();
    s.hideout = { ...s.hideout, entered: true, arrivalSeen: true };
    const b = base({}, s);
    enter(b);
    expect([b.d.phase, b.d.guideSpot]).toEqual(['free', 'sofa']);
    walkTo(b, 'sofa'); b.tap('jump'); b.tap('pause'); // out of the lesson before the part is on
    expect([b.d.phase, b.d.guideSpot]).toEqual(['free', 'sofa']);
    const f = fitted();
    f.hideout = { ...f.hideout, entered: true, arrivalSeen: true }; // the part is on, the line after it was not heard
    const c = base({}, f);
    enter(c);
    expect(c.d.phase).toBe('talk');
    hear(c);
    expect(c.d.guideSpot).toBe('board');
  });

  it('a save from before the parts gets the scanner once, with the lesson, whatever it had done already', () => {
    const s = visited();
    s.atParts = { owned: [], equipped: [], cores: [], capacity: 6, scannerGiven: false, tutorialDone: false };
    s.hideout.readySeen = false;
    const b = base({}, s);
    enter(b);
    expect([b.d.phase, b.d.acquired?.id]).toEqual(['acquire', 'scanner']);
    expect(b.saves.at(-1)!.atParts).toMatchObject({ owned: ['scanner'], equipped: [], scannerGiven: true });
    b.go(120); b.tap('jump');
    expect(b.d.phase).toBe('talk');
    hear(b);
    expect(b.d.guideSpot).toBe('sofa');
    const c = base({}, structuredClone(b.saves.at(-1)!));
    enter(c);
    expect(c.d.phase).toBe('free'); // not handed out twice
    expect(c.d.save.atParts.owned).toEqual(['scanner']);
  });

  it('customising: only at the sofa and on the ground; over the capacity nothing changes; ESC only closes', () => {
    const s = visited();
    for (const id of ['deflector', 'gill', 'release'] as const) acquire(s.atParts, id);
    const b = base({}, s);
    enter(b);
    b.tap('pause');
    expect(b.d.menu).toBeNull();
    walkTo(b, 'sofa');
    b.go(1, [], ['confirm']);
    expect(b.d.menu).toBeNull();
    b.go(120, ['jump'], ['jump']);
    expect([b.d.phase, b.d.ownsEscape, b.w.player.grounded]).toEqual(['customize', true, true]);
    const m = b.d.menu!;
    expect([m.list, m.lesson]).toEqual([['scanner', 'deflector', 'release', 'gill'], null]);
    b.tap('down'); b.tap('jump'); // deflector: 4
    b.tap('down'); b.tap('jump'); // release: 6
    expect(m.used).toBe(6);
    b.tap('down'); b.tap('jump');
    expect([m.refused !== null, m.used, s.atParts.equipped.includes('gill')]).toEqual([true, 6, false]);
    b.tap('up'); b.tap('up'); b.tap('jump');
    expect(m.used).toBe(3);
    b.tap('down'); b.tap('down'); b.tap('jump');
    expect(m.used).toBe(6);
    expect(b.saves.at(-1)!.atParts.equipped).toEqual(['scanner', 'release', 'gill']);
    b.tap('pause');
    expect([b.d.phase, b.d.menu, b.d.ownsEscape]).toEqual(['free', null, false]);
    expect([...b.w.parts]).toEqual(['scanner', 'release', 'gill']);
  });

  it('Z: jumps away from the spots, uses the board in reach without jumping, holding it does nothing more', () => {
    const b = base();
    enter(b);
    b.go(3, ['jump'], ['jump']);
    expect(b.w.player.grounded).toBe(false);
    b.go(120);
    walkTo(b, 'board');
    const at = { x: b.w.player.box.x, y: b.w.player.box.y };
    b.go(120, ['jump'], ['jump']);
    expect(b.d.phase).toBe('missions');
    b.go(30, ['right', 'dash', 'attack'], ['dash', 'attack', 'nextWeapon']);
    b.tap('pause');
    expect(b.d.phase).toBe('free');
    b.go(30, ['jump']);
    expect(b.d.phase).toBe('free');
    expect({ x: b.w.player.box.x, y: b.w.player.box.y }).toEqual(at);
    // in the air over the board Z does not open it; Enter is no interaction key
    b.go(1, [], ['confirm']);
    expect(b.d.phase).toBe('free');
    walkTo(b, 'exit');
    for (let i = 0; i < 300 && Math.abs(b.w.player.cx - BASE_SPOTS[0].x) > 70; i++) b.go(1, ['left']);
    b.go(1, ['left', 'jump'], ['jump']);
    b.go(6, ['left', 'jump']);
    expect(Math.abs(b.w.player.cx - BASE_SPOTS[0].x)).toBeLessThan(BASE_SPOTS[0].half);
    b.go(1, ['jump'], ['jump']);
    expect(b.d.phase).toBe('free');
    expect(b.d.spot).toBeNull();
  });

  it('mission screen: STAGE 01 closed, STAGE 02 new; only STAGE 02 asks; cancel and ESC go back one step', () => {
    const b = base();
    openBoard(b);
    expect(b.d.missions.map((e) => [e.mission.code, e.mission.name, e.status])).toEqual([['STAGE 01', '승사전자', 'done'], ['STAGE 02', '밤의 항구', 'available']]);
    expect(b.d.selected).toBe(1);
    b.tap('up');
    b.tap('jump');
    expect([b.d.selected, b.d.phase]).toEqual([0, 'missions']);
    b.tap('down'); b.tap('jump');
    expect(b.d.phase).toBe('ask');
    b.tap('down'); b.tap('jump');
    expect(b.d.phase).toBe('missions');
    b.tap('jump'); b.tap('pause');
    expect(b.d.phase).toBe('missions');
    expect(b.d.ownsEscape).toBe(true);
    b.tap('pause');
    expect(b.d.ownsEscape).toBe(false);
  });

  it('STAGE 02 not built: notice, back to the mission screen, no departure', () => {
    const b = base();
    openBoard(b);
    b.tap('jump'); b.tap('jump');
    expect(b.d.phase).toBe('notice');
    b.go(200);
    expect(b.left).toEqual([]);
    b.tap('jump');
    expect(b.d.phase).toBe('missions');
    expect(b.d.dialogue.view.fade).toBe(0);
    expect(b.d.save.hideout.departReady).toBeNull();
  });

  it('a built mission is started once, after the fade', () => {
    const b = base({ canDepart: (m) => m === 'stage02' });
    openBoard(b);
    b.tap('jump'); b.tap('jump');
    expect(b.left).toEqual([]);
    b.go(200, [], ['jump']);
    expect(b.left).toEqual(['stage02']);
    expect(b.d.dialogue.view.fade).toBe(1);
    expect(b.saves.at(-1)!.hideout.departReady).toBe('stage02');
  });

  it('right door: Widow stays in and says so; it never starts a mission; a later outing plugs in', () => {
    const b = base({ canDepart: () => true });
    enter(b); walkTo(b, 'exit');
    const x = b.w.player.cx;
    b.go(1, [], ['jump']);
    expect(b.d.phase).toBe('talk');
    b.go(40, ['left']);
    expect(b.d.dialogue.view).toMatchObject({ speakerName: '위도우', text: '지금은 나갈 필요 없다.' });
    hear(b);
    expect([b.d.phase, b.w.player.cx, b.w.player.grounded]).toEqual(['free', x, true]);
    expect(b.left).toEqual([]);
    let out = 0;
    const c = base({ outing: () => () => { out++; } });
    enter(c); walkTo(c, 'exit'); c.tap('jump'); c.go(120);
    expect(out).toBe(1);
  });
});

describe('mission data', () => {
  it('follows the save and says only what Widow knows', () => {
    expect(missionList(newRaidSave())).toEqual([]);
    expect(missionList({ ...saved(), interlude01: 'informant' }).map((e) => e.mission.id)).toEqual(['stage01']);
    const m = MISSIONS[1];
    // the company got its name with the STAGE 02 spec (명세 45); until then the target was only "항구의 밀수 회사"
    expect([m.code, m.target, m.name, m.place, m.goal]).toEqual(['STAGE 02', '천항그룹', '밤의 항구', '천항그룹 항만 물류 시설', '아포크라파와의 거래 기록 및 관련 단서 확보']);
    expect([m.ask, BASE_TEXT.notReady]).toEqual(['밤의 항구로 출발하시겠습니까?', '해당 임무는 아직 준비 중입니다.']);
    expect(MISSIONS).toHaveLength(2);
    const all = JSON.stringify(MISSIONS);
    for (const word of ['인신매매', '실험체', '남편', '복제', '군단', '스파이']) expect(all).not.toContain(word);
  });
});

describe('home base save', () => {
  it('round trips, keeps the raid progress, loads saves without the field, never touches v1', () => {
    const st = new MemoryStorage();
    st.setItem(LEGACY_SAVE_KEY, 'old');
    const b = base();
    writeRaidSave(st, b.saves.at(-1)!);
    const back = loadRaidSave(st)!;
    expect(back).toEqual({ ...visited(), hideout: b.d.save.hideout });
    const { hideout: _, ...older } = visited();
    st.setItem(RAID_SAVE_KEY, JSON.stringify(older));
    expect(loadRaidSave(st)!.hideout).toEqual(newHideout());
    st.setItem(RAID_SAVE_KEY, JSON.stringify({ ...older, hideout: 'x' }));
    expect(loadRaidSave(st)!.hideout).toEqual(newHideout());
    // saves written by the first version of the base: visited, but the board is still new
    st.setItem(RAID_SAVE_KEY, JSON.stringify({ ...older, hideout: { entered: true, departReady: 'stage02' } }));
    expect(loadRaidSave(st)!.hideout).toEqual({ entered: true, arrivalSeen: false, readySeen: false, missionTutorialDone: false, departReady: 'stage02' });
    expect(st.getItem(LEGACY_SAVE_KEY)).toBe('old');
  });
});
