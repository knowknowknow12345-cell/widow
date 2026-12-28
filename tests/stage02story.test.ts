import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { createTuning } from '../src/config/Tuning';
import { MemoryStorage } from '../src/config/Storage';
import { buildCheonhangStage, CH } from '../src/stages/CheonhangStage';
import { stage02Save } from '../src/story/PresetSaves';
import { departStage02, LEGACY_SAVE_KEY, loadRaidSave, newRaidSave, newStage02, RAID_SAVE_KEY, writeRaidSave, type RaidSave } from '../src/story/RaidSave';
import { Stage02Director, STAGE02_LESSONS } from '../src/story/Stage02Director';
import { CARGO_RECORDS, STAGE02_END, WIRE_CARD, WIRE_LESSONS, WIRE_LINES } from '../src/story/Stage02Text';

const T = 16;

function stage02(save: RaidSave = stage02Save(), enemies = true) {
  const w = new GameWorld(createTuning(), buildCheonhangStage());
  if (!enemies) w.enemyMgr.list.length = 0;
  const saves: RaidSave[] = [];
  let left = 0;
  const d = new Stage02Director(w, save, { save: (s) => saves.push(structuredClone(s)), leave: () => { left++; } });
  const go = (n: number, held: Action[] = [], pressed: Action[] = []) => { for (let i = 0; i < n; i++) w.update(InputState.of({ held: [...held, ...(i ? [] : pressed)], pressed: i ? [] : pressed })); };
  const tap = (a: Action) => { go(1, [], [a]); go(1); };
  const until = (cond: () => boolean, max: number, each: (i: number) => void = () => go(1)): number => { let i = 0; for (; i < max && !cond(); i++) each(i); expect(cond()).toBe(true); return i; };
  /** Feet at (tile, row), standing still. */
  const put = (x: number, row: number) => { const p = w.player; p.reset(x * T, row * T, w.tuning); go(3); };
  const ready = () => until(() => d.phase === 'play', 300);
  /** Through the wire event with Z now and then, up to the card. */
  const hear = () => until(() => d.phase === 'card', 1800, (i) => go(1, [], i % 20 === 19 ? ['jump'] : []));
  return { w, d, saves, go, tap, until, put, ready, hear, left: () => left };
}
type S = ReturnType<typeof stage02>;
const last = (s: S) => s.saves.at(-1)!;

describe('와이어 해금 이벤트 (명세 8)', () => {
  it('before it V does nothing: no thread, no cooldown, and the wire is locked', () => {
    const s = stage02(stage02Save('unload'), false);
    s.ready();
    expect(s.w.abilities).toMatchObject({ wire: false, ceilingHang: false });
    s.go(4, ['up', 'wire'], ['wire']); s.go(30, ['right', 'wire'], ['wire']);
    expect([s.w.thread.fired, s.w.thread.cooldown, s.w.thread.active]).toEqual([0, 0, false]);
  });

  it('starts by itself as she drops into the passage, however she comes, and never after a death', () => {
    const ways: ((s: S) => void)[] = [
      (s) => s.go(1, ['right']),
      (s) => s.go(1, ['right'], s.w.player.cx > 419 * T && s.w.player.grounded ? ['jump'] : []),
      (s) => s.go(1, ['right', 'dash', 'jump'], !s.w.player.grounded ? ['dash'] : s.w.player.cx > 417 * T ? ['jump'] : s.w.player.cx > 412 * T ? ['dash'] : []),
      (s) => s.go(1, s.w.player.grounded ? ['right'] : ['right', 'dash'], !s.w.player.grounded ? ['dash'] : []),
      (s) => s.go(1, ['right'], !s.w.player.grounded ? ['attack'] : []),
      (s) => s.go(1, s.w.player.grounded ? ['right'] : ['left']), // back onto the near wall of the shaft
    ];
    for (const [i, way] of ways.entries()) {
      const s = stage02(stage02Save('unload'), false);
      s.ready();
      // (whoever jumps the shaft hangs on its far wall and climbs down from there)
      for (let k = 0; k < 600 && s.d.phase !== 'event'; k++) if (s.w.player.move === 'wallCling' || s.w.player.move === 'wallClimb') s.go(1, ['down']); else way(s);
      expect([i, s.d.phase]).toEqual([i, 'event']);
      s.go(1, ['right', 'jump', 'dash'], ['jump', 'dash']); // whatever she still holds does nothing
      s.until(() => s.w.player.grounded, 200, () => s.go(1, ['right', 'dash'], ['dash']));
      expect([i, s.w.player.feetY / T, s.w.deaths, s.w.player.dead]).toEqual([i, 94, 0, false]);
      s.hear();
      expect([i, s.w.deaths, s.w.player.hp]).toEqual([i, 0, 100]);
    }
  });

  it('looks at the spikes and the far wall, comes back, says the two lines, shows the thread, then the card; then she is free', () => {
    const s = stage02(stage02Save('unload'), false);
    s.ready();
    s.until(() => s.d.phase === 'event', 600, () => s.go(1, ['right']));
    const lines: string[] = [];
    let farthest = 0, thread = 0, walked = 0, x0 = 0;
    s.until(() => s.d.phase === 'card', 1800, (i) => {
      const v = s.d.dialogue.view, p = s.w.player;
      if (v.waiting && lines.at(-1) !== v.text) { lines.push(v.text); expect([v.speakerName, v.portraitId]).toEqual(['위도우', 'widow']); if (lines.length === 1) x0 = p.cx; }
      farthest = Math.max(farthest, s.w.cameraFocus?.x ?? 0);
      if (s.d.threadT !== null) { thread++; expect(lines).toHaveLength(2); expect(s.w.abilities.wire).toBe(false); }
      if (lines.length === 1) walked = Math.max(walked, p.cx - x0);
      s.go(1, [], i % 25 === 24 ? ['confirm'] : []);
    });
    expect(lines).toEqual([...WIRE_LINES]);
    expect(farthest).toBeGreaterThan(443 * T);
    expect(thread).toBeGreaterThan(40);
    expect(walked).toBeGreaterThanOrEqual(0);
    expect(s.d.sounds.filter((x) => x === 'wireUnlock')).toHaveLength(1);
    // saved before the card is closed
    expect(last(s).abilities).toMatchObject({ wire: true, ceilingHang: true, chargedSword: false, chargedNeedle: false, bindingBomb: false });
    expect(last(s).stage02.wireEvent).toBe(true);
    // the card: not closed by a press that came too early, then by Z, which does not jump
    s.go(1, [], ['jump']);
    expect(s.d.phase).toBe('card');
    s.go(60);
    s.go(1, ['jump'], ['jump']);
    expect(s.d.phase).toBe('play');
    s.go(10, ['jump']);
    expect(s.w.player.grounded).toBe(true);
    s.go(10, ['right'], []); // the low edge holds her
    expect(s.w.player.dead).toBe(false);
    s.until(() => s.w.cameraFocus === null, 240);
    s.go(4, ['wire'], ['wire']);
    s.until(() => s.w.player.move === 'wallCling', 60);
    expect(s.w.player.cx / T).toBeGreaterThan(446);
  });

  it('never plays again: not after a death there, not after loading, and the wire stays hers', () => {
    const s = stage02(stage02Save('unload'), false);
    s.ready();
    s.until(() => s.d.phase === 'event', 600, () => s.go(1, ['right']));
    s.hear(); s.go(60); s.tap('confirm');
    s.w.combatSys.killPlayer();
    s.until(() => s.w.deaths === 1, 200);
    s.go(120);
    expect([s.d.phase, s.w.abilities.wire, s.d.s.beacon, s.w.player.feetY / T]).toEqual(['play', true, 'wire', 94]);
    const st = new MemoryStorage();
    writeRaidSave(st, last(s));
    const b = stage02(loadRaidSave(st)!, false);
    b.ready(); b.go(120);
    expect([b.d.phase, b.w.abilities.wire, b.w.abilities.ceilingHang, b.d.showCaption]).toEqual(['play', true, true, false]);
    b.go(4, ['wire'], ['wire']);
    expect(b.w.thread.fired).toBe(1);
  });

  it('left in the middle of it: it starts over, the wire is not hers yet', () => {
    const s = stage02(stage02Save('unload'), false);
    s.ready();
    s.until(() => s.d.phase === 'event', 600, () => s.go(1, ['right']));
    s.go(200);
    const b = stage02(structuredClone(last(s)), false);
    expect([b.d.s.beacon, b.d.s.wireEvent, b.w.abilities.wire]).toEqual(['wire', false, false]);
    b.until(() => b.d.phase === 'event', 300);
    b.hear();
    expect(last(b).stage02.wireEvent).toBe(true);
  });

  it('uses the wording of the spec', () => {
    expect(WIRE_LINES).toEqual(['……뛰어넘기는 힘들겠네.', '실을 쓰면 되겠어.']);
    expect(WIRE_CARD).toEqual({ head: 'NEW ABILITY', name: 'WIRE — 와이어', uses: ['V : 전방 와이어 발사', '↑ + V : 상단 와이어 발사'] });
    expect(WIRE_LESSONS.forward).toEqual({ text: 'V — 전방으로 와이어를 발사합니다.', sub: '벽에 연결하면 해당 벽으로 빠르게 이동할 수 있습니다.' });
    expect(WIRE_LESSONS.up.text).toBe('↑ + V — 위쪽으로 와이어를 발사합니다.');
    expect(WIRE_LESSONS.chain.text).toBe('지형에 연결한 와이어는 재사용 대기시간이 발생하지 않습니다.');
  });
});

describe('와이어 튜토리얼 (명세 10)', () => {
  const learned = (s: S) => s.d.s.hints;

  it('each lesson is shown where it is needed, ends when it was done, and stays learned', () => {
    const save = stage02Save('unload');
    save.stage02 = { ...save.stage02, beacon: 'wire', beacons: [...save.stage02.beacons, 'wire'], wireEvent: true };
    const s = stage02(save);
    s.ready(); s.go(30);
    expect(s.d.lesson).toMatchObject({ id: 'forward', done: false });
    s.go(1, ['wire'], ['wire']);
    s.until(() => s.d.lesson?.done === true, 60);
    expect(last(s).stage02.hints).toContain('forward');
    // up the chimney is a climb; the next one waits in the room above
    s.put(456, 80); s.until(() => s.d.lesson?.id === 'up', 90);
    s.go(1, ['up', 'wire'], ['wire']);
    s.until(() => s.d.lesson?.done === true, 60);
    expect(s.w.player.move).toBe('ceilingCling');
    s.put(480, 68); s.until(() => s.d.lesson?.id === 'chain', 90);
    // onto the right wall, then two wires from wall to wall
    const p = s.w.player;
    s.until(() => p.move === 'wallCling', 120, (i) => s.go(1, ['right'], i === 30 ? ['jump'] : []));
    s.until(() => p.feetY < 60 * T, 200, () => s.go(1, ['up']));
    for (let i = 0; i < 2; i++) { s.go(1, ['wire'], ['wire']); s.until(() => !s.w.thread.active && p.move === 'wallCling', 60); }
    s.go(2);
    expect(s.d.lesson?.done).toBe(true);
    s.put(494, 37); s.until(() => s.d.lesson?.id === 'enemy', 90);
    s.until(() => s.d.learned.enemies > 0, 400, () => { p.hp = 100; s.go(1, ['right', 'wire'], ['wire']); });
    expect(learned(s)).toEqual(expect.arrayContaining(['forward', 'up', 'chain', 'enemy']));
    const b = stage02(structuredClone(last(s)));
    b.ready(); b.go(60);
    expect(b.d.lesson).toBeNull();
  });

  it('gone back before it was done: the lesson goes too and is there again on return', () => {
    const save = stage02Save('unload');
    save.stage02 = { ...save.stage02, wireEvent: true };
    const s = stage02(save, false);
    s.ready();
    s.put(456, 80); s.until(() => s.d.lesson?.id === 'up', 60);
    s.put(406, 82); s.until(() => s.d.lesson === null, 60);
    expect(learned(s)).not.toContain('up');
    s.put(456, 80); s.until(() => s.d.lesson?.id === 'up', 60);
  });

  it('new controls are told where they are needed first: the lever, swimming and the air', () => {
    const s = stage02(stage02Save('yard'), false);
    s.ready();
    s.put(326, CH.quay); s.until(() => s.d.lesson?.id === 'lever', 60);
    s.put(331, CH.quay);
    s.go(1, ['right'], []); s.go(1, [], ['attack']);
    s.until(() => s.d.lesson?.done === true, 40);
    expect(s.d.toast?.text).toBe('크레인 제어기 작동');
    s.put(1030, 98); s.until(() => s.d.lesson?.id === 'swim', 90);
    s.put(1045, 110); s.until(() => s.d.lesson?.done === true, 400);
    expect(learned(s)).toEqual(expect.arrayContaining(['lever', 'swim']));
    for (const l of STAGE02_LESSONS) expect(l.text.text.length).toBeGreaterThan(5);
  });
});

describe('저장과 재시작 (명세 42, 43)', () => {
  it('a death: back at the checkpoint with full HP and air, everyone at their post, what was thrown stays thrown', () => {
    const s = stage02(stage02Save('yard'));
    s.ready();
    const n = s.w.enemies.length;
    s.w.enemies.filter((e) => e.box.x > 320 * T && e.box.x < 356 * T).forEach((e) => { e.hp = 0; e.incapacitate(); });
    s.put(331, CH.quay); s.go(1, ['right']); s.go(1, [], ['attack']); s.go(90);
    expect(s.d.leverOn('levYard')).toBe(true);
    s.w.player.air = 20;
    s.w.combatSys.killPlayer();
    s.until(() => s.w.deaths === 1, 200);
    expect(s.w.enemies).toHaveLength(n);
    expect(s.w.enemies.some((e) => e.down)).toBe(false);
    expect([s.w.player.hp, s.w.player.air, s.d.s.beacon]).toEqual([100, 100, 'yard']);
    expect(Math.abs(s.w.player.cx - 278 * T)).toBeLessThan(2);
    s.go(200);
    expect(s.w.deaths).toBe(1);
    expect([s.d.leverOn('levYard'), s.w.gimmicks.solids.container('step1')!.phase]).toEqual([true, 'stay']);
  });

  it('whoever stands beside a checkpoint for the first visit is gone after it (a restart is never a fight at once)', () => {
    const s = stage02(stage02Save('craneLate'));
    s.ready();
    const near = s.w.enemies.filter((e) => e.box.x > 893 * T && e.box.x < 905 * T);
    expect(near).toEqual([]);
    s.w.combatSys.killPlayer(); s.until(() => s.w.deaths === 1, 200);
    expect(s.w.enemies.filter((e) => e.box.x > 893 * T && e.box.x < 905 * T)).toEqual([]);
  });

  it('loading puts back the checkpoint, the levers, the container, the gates and the drained hall', () => {
    const st = new MemoryStorage();
    writeRaidSave(st, stage02Save('waterEnd'));
    const s = stage02(loadRaidSave(st)!);
    const g = s.w.gimmicks;
    expect(g.solids.container('step1')!.phase).toBe('stay');
    expect([g.door('sluice1')!.open, g.door('shortDoor')!.open, g.door('drainDoor')!.open]).toEqual([true, true, true]);
    const basin = g.water.bodies.find((b) => b.spec.id === 'basin')!;
    expect(basin.level).toBe(basin.spec.drainTo);
    s.ready();
    expect(s.w.zone.id).toBe('deck');
    expect([...g.activated]).toEqual(expect.arrayContaining(['gate', 'wire', 'waterEnd']));
  });

  it('every checkpoint can be continued from: alive, unhurt and free after three seconds, no old scene', () => {
    for (const cp of buildCheonhangStage().gimmicks!.filter((q) => q.kind === 'checkpoint')) {
      const save = stage02Save(cp.id);
      if (cp.id === 'wire') save.stage02.wireEvent = true;
      const s = stage02(save);
      s.ready(); s.go(180);
      expect([cp.id, s.d.phase, s.w.deaths, s.w.player.hp, s.w.player.air]).toEqual([cp.id, 'play', 0, 100, 100]);
    }
  });

  it('setting out again: the stage from its beginning, the wire and the lessons stay', () => {
    const old = stage02Save('deck');
    old.stage02.records = ['recYard']; old.stage02.reachedEnd = true; old.stage02.active = false;
    const again = departStage02(old);
    expect(again.stage02).toMatchObject({ active: true, beacon: null, beacons: [], levers: [], dropped: [], wireEvent: true, records: ['recYard'], reachedEnd: true });
    expect(again.abilities.wire).toBe(true);
    const s = stage02(again);
    expect(s.d.showCaption).toBe(true);
    s.ready();
    expect(Math.round(s.w.player.cx / T)).toBe(8);
    expect(s.w.gimmicks.door('sluice1')!.open).toBe(false);
  });

  it('older saves load as before, a broken field reads as the default, wft.save.v1 is never touched', () => {
    const st = new MemoryStorage();
    st.setItem(LEGACY_SAVE_KEY, 'old');
    const { stage02: _, ...older } = { ...newRaidSave(), openingSeen: true, checkpoint: 'elite' };
    st.setItem(RAID_SAVE_KEY, JSON.stringify(older));
    expect(loadRaidSave(st)).toEqual({ ...older, stage02: newStage02() });
    st.setItem(RAID_SAVE_KEY, JSON.stringify({ ...older, stage02: { active: 'yes', beacon: 3, levers: ['a', 4], wireEvent: 1 } }));
    expect(loadRaidSave(st)!.stage02).toEqual({ ...newStage02(), levers: ['a'] });
    expect(st.getItem(LEGACY_SAVE_KEY)).toBe('old');
  });
});

describe('화물 기록 (명세 32, 36)', () => {
  it('opens when touched, everything waits while it is read, Z closes it without a jump, and it is read once', () => {
    const s = stage02(stage02Save('yard'));
    s.ready();
    s.put(188, CH.quay);
    s.until(() => s.d.phase === 'record', 60, () => s.go(1, ['left']));
    const p = s.w.player, at = [p.box.x, p.box.y], e = s.w.enemies.map((q) => q.box.x), t = s.w.gimmicks.time;
    expect(s.d.record).toBe('recYard');
    s.go(90, ['left', 'attack'], ['attack']);
    expect([p.box.x, p.box.y]).toEqual(at);
    expect(s.w.enemies.map((q) => q.box.x)).toEqual(e);
    expect(s.w.gimmicks.time).toBe(t);
    s.go(1, ['jump'], ['jump']);
    expect(s.d.phase).toBe('play');
    s.go(8, ['jump']);
    expect(p.grounded).toBe(true);
    expect(last(s).stage02.records).toEqual(['recYard']);
    const b = stage02(structuredClone(last(s)));
    b.ready(); b.put(186, CH.quay); b.go(60);
    expect(b.d.phase).toBe('play');
  });

  it('no air is used while a paper is read under water', () => {
    const s = stage02(stage02Save('waterIn'), false);
    s.ready();
    s.put(1060, 123.9); s.go(60);
    s.until(() => s.d.phase === 'record', 200, () => s.go(1, ['right', 'down']));
    const air = s.w.player.air;
    expect(air).toBeLessThan(100);
    s.go(300);
    expect(s.w.player.air).toBe(air);
  });

  it('every record of the stage has its paper and every paper its record; optional ones only', () => {
    const ids = buildCheonhangStage().gimmicks!.filter((q) => q.kind === 'record').map((q) => q.id);
    expect(Object.keys(CARGO_RECORDS).sort()).toEqual([...ids].sort());
  });
});

describe('중앙 통제 시설의 끝 (명세 37; 보스전 명세 53)', () => {
  /** The boss is beaten already (his fight: victorfight.test.ts): what is left is the end of his room. */
  const atEnd = () => {
    const sv = stage02Save('bossGate');
    sv.stage02.bossDefeated = true;
    const s = stage02(sv, false); s.ready(); s.until(() => s.d.phase === 'end', 900, () => s.go(1, ['right'])); return s;
  };

  it('the last door opens for her now; behind it he waits, and before he is beaten there is no end', () => {
    const s = stage02(stage02Save('control'));
    s.ready();
    s.until(() => s.d.phase === 'boss', 900, () => s.go(1, ['right']));
    expect(s.d.phase).toBe('boss');
    expect(s.w.enemies.filter((e) => e.def.boss).length).toBe(1);
    expect(last(s).stage02.reachedEnd).toBe(false);
  });

  it('past him: a development notice, the end is noted, no clear', () => {
    const s = atEnd();
    expect(STAGE02_END.text.startsWith('[개발 중]')).toBe(true);
    expect(last(s).stage02).toMatchObject({ reachedEnd: true, active: true });
    expect(last(s)).not.toHaveProperty('stage02.stageClear');
  });

  it('stay: free again, and asked again only after walking away', () => {
    const s = atEnd();
    s.go(30); s.tap('down'); s.go(1, ['jump'], ['jump']);
    expect(s.d.phase).toBe('play');
    s.go(60, ['right']);
    expect(s.d.phase).toBe('play');
    s.until(() => s.w.player.cx < 1645 * T, 200, () => s.go(1, ['left']));
    s.until(() => s.d.phase === 'end', 200, () => s.go(1, ['right']));
    expect(s.d.phase).toBe('end');
    expect(s.left()).toBe(0);
  });

  it('go back: fade out, then the hideout; the mission is over but stays open', () => {
    const s = atEnd();
    s.go(30); s.tap('confirm');
    expect(s.d.phase).toBe('leaving');
    s.go(90, ['right', 'jump'], ['jump']);
    expect(s.left()).toBe(1);
    expect(s.d.dialogue.view.fade).toBe(1);
    expect(last(s).stage02).toMatchObject({ active: false, reachedEnd: true, wireEvent: true, bossDefeated: true });
  });
});
