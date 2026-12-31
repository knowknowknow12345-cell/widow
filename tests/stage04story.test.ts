import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { BL, buildBiolabStage } from '../src/stages/BiolabStage';
import { SECTIONS, routesSave, stage04Save } from '../src/story/PresetSaves';
import { loadRaidSave, RAID_SAVE_KEY, type RaidSave } from '../src/story/RaidSave';
import { firstClears, routeTally, ROUTES, secondRestDue } from '../src/story/Routes';
import { Stage04Director } from '../src/story/Stage04Director';
import { CONTROL_LINES, LAB_NAMES, LAB_RECORDS, STAGE04_TITLE } from '../src/story/Stage04Text';

const T = 16;
const SPEC = readFileSync(new URL('./fixtures/stage04-lines.txt', import.meta.url), 'utf8').trim().split('\n');
const reload = (s: RaidSave): RaidSave => loadRaidSave({ getItem: (k: string) => (k === RAID_SAVE_KEY ? JSON.stringify(s) : null) } as never)!;
function stage(save = stage04Save(), foes = false) {
  const w = new GameWorld(undefined, buildBiolabStage()), saves: RaidSave[] = [], sounds: string[] = [];
  let left = 0;
  const d = new Stage04Director(w, save, { save: (s) => saves.push(structuredClone(s)), leave: () => { left++; } });
  if (!foes) w.enemyMgr.list.length = 0;
  const said: string[] = []; let was = '';
  const go = (n: number, held: Action[] = [], pressed: Action[] = []) => {
    for (let i = 0; i < n; i++) {
      w.update(InputState.of({ held: [...held, ...(i ? [] : pressed)], pressed: i ? [] : pressed }));
      sounds.push(...d.sounds.splice(0));
      const v = d.dialogue.view, l = v.text ? `${v.speakerName}: ${v.text}` : '';
      if (l && l !== was) said.push(l); if (l) was = l;
    }
  };
  const hear = (cond: () => boolean, max = 9000) => { let i = 0; for (; i < max && !cond(); i++) go(1, [], d.dialogue.view.waiting ? ['jump'] : []); expect(cond()).toBe(true); };
  const put = (x: number, row: number) => { w.player.reset(x * T, (row + BL.drop) * T, w.tuning); };
  return { w, d, save, saves, said, sounds, go, hear, put, left: () => left };
}

describe('STAGE 04: the opening (명세 4)', () => {
  it('the text is the one of the specification, word for word', () => {
    expect(CONTROL_LINES.map(([who, t]) => `${LAB_NAMES[who]}: ${t}`)).toEqual(SPEC.filter((l) => !l.startsWith('*')));
    expect(STAGE04_TITLE.name).toBe(ROUTES.stage04.name);
  });
  it('control room, the doors one after another, the cries, the way in, the title, control', () => {
    const s = stage(), o = s.d.opening!;
    expect([s.d.phase, o.place]).toEqual(['opening', 'control']);
    s.go(120); expect(s.sounds).toContain('labAlarm');
    s.hear(() => s.said.length === 5); expect(o.look).toBe(1); // she has turned to the screens before she gives the order
    s.hear(() => o.locks !== null); expect(s.said).toEqual(SPEC.filter((l) => !l.startsWith('*'))); // the researchers do it, on her word
    s.hear(() => o.place === 'cells'); expect(o.doors.every((k) => k === 0)).toBe(true);
    s.hear(() => o.doors[0] >= 1); expect(o.doors[4]).toBe(0);
    s.hear(() => o.doors.every((k) => k >= 1)); expect(s.sounds.filter((q) => q === 'cellOpen')).toHaveLength(5); expect(s.sounds).not.toContain('failureCry');
    s.hear(() => s.d.phase === 'title'); expect(s.sounds).toContain('failureCry'); expect(s.d.opening).toBeNull();
    s.go(100); expect(s.d.captionAlpha).toBe(1); expect(s.w.player.cx).toBeCloseTo(8 * T, -1);
    s.hear(() => s.d.phase === 'play'); const x = s.w.player.cx; s.go(30, ['right']); expect(s.w.player.cx).toBeGreaterThan(x + 100);
  });
  it('nothing in the stage moves while it runs, and keys do nothing', () => {
    const s = stage(stage04Save(), true), x = s.w.player.cx, foes = s.w.enemies.map((e) => e.cx); s.go(200, ['right', 'attack'], ['attack']);
    expect([s.w.player.cx, s.w.combat.state]).toEqual([x, 'none']); expect(s.w.enemies.map((e) => e.cx)).toEqual(foes);
  });
  it('is seen once; holding C leaves it out, a press of C does not', () => {
    const s = stage(); s.go(30); s.go(2, ['dash'], ['dash']); s.go(10); expect(s.d.phase).toBe('opening');
    s.go(70, ['dash']); expect(s.d.phase).toBe('title'); s.hear(() => s.d.phase === 'play');
    const again = stage(reload(s.save)); again.hear(() => again.d.phase === 'play', 400); expect(again.said).toEqual([]); expect(again.d.showCaption).toBe(true);
  });
});

describe('연구 기록 (명세 41)', () => {
  const at = (id: string) => { const s = stage(stage04Save('implant')); s.hear(() => s.d.phase === 'play'); const r = s.w.gimmicks.records.find((q) => q.id === id)!; s.w.player.reset(r.x, r.y, s.w.tuning); s.go(3); return s; };
  it('six, each with its text; walking over one opens nothing, ↑ does, Z closes it, as often as she likes', () => {
    expect(Object.keys(LAB_RECORDS).sort()).toEqual(buildBiolabStage().gimmicks!.flatMap((g) => (g.kind === 'record' ? [g.id] : [])).sort());
    for (const id of Object.keys(LAB_RECORDS)) {
      const s = at(id); expect([s.d.phase, s.d.atRecord?.id], id).toEqual(['play', id]);
      for (let i = 0; i < 2; i++) { s.go(1, [], ['up']); expect([s.d.phase, s.d.record]).toEqual(['record', id]); s.go(30); s.go(1, [], ['jump']); expect(s.d.phase).toBe('play'); s.go(2); expect(s.w.player.grounded).toBe(true); }
      expect(reload(s.save).routes.stages.stage04.hints).toEqual([id]);
    }
  });
  it('says nothing that is not to be told yet (명세 4, 41)', () => {
    const all = JSON.stringify([LAB_RECORDS, CONTROL_LINES, ROUTES.stage04]);
    for (const b of ['남편', '복제', '클론', '정부', '쿠데타', '본부', '적합자', '정보상']) expect(all).not.toContain(b);
  });
});

describe('저장과 끝 (명세 31, 44, 47)', () => {
  it('starts at every checkpoint; a part is hers at once, not worn, and never lies there again', () => {
    const s = stage(stage04Save('phantomGate')); s.hear(() => s.d.phase === 'play');
    expect(routeTally(s.save.atParts, 'stage04')).toEqual({ parts: [0, 3], cores: [0, 1] });
    const it0 = s.w.gimmicks.atItems.find((q) => q.item === 'phantom')!; s.w.player.reset(it0.x, it0.y, s.w.tuning); s.go(2);
    expect([s.d.phase, s.d.acquired]).toEqual(['acquire', 'phantom']); s.go(110); s.go(1, [], ['jump']); expect(s.d.phase).toBe('play');
    const back = reload(s.save); expect(routeTally(back.atParts, 'stage04').parts).toEqual([1, 3]); expect(back.atParts.equipped).not.toContain('phantom');
    const n = stage(back); n.go(60); expect(n.w.gimmicks.atItems.find((q) => q.item === 'phantom')!.taken).toBe(true); expect(n.w.gimmicks.bio.gate('gatePhantom')!.open).toBe(true);
    for (const sec of SECTIONS.filter((q) => q.id.startsWith('s4') && q.id !== 's4start')) { const q = stage(sec.save()); q.hear(() => q.d.phase === 'play', 200); expect(q.w.player.dead, sec.id).toBe(false); }
  });
  it('dies: back at the checkpoint with what she found, the stage as it was', () => {
    const s = stage(stage04Save('tissue'), true); s.hear(() => s.d.phase === 'play'); s.w.combatSys.hurtPlayer(999, 0);
    s.go(130); expect(s.w.player.dead).toBe(false); expect(Math.round(s.w.player.cx / T)).toBe(466);
  });
  it('the last door: a note, no clear; she can stay or go home', () => {
    const s = stage(stage04Save('finalLab')); s.hear(() => s.d.phase === 'play');
    for (let i = 0; i < 400 && s.d.phase === 'play'; i++) s.go(1, ['right']);
    expect(s.d.phase).toBe('end'); expect(s.w.player.cx).toBeLessThan(BL.door * T);
    const p = s.save.routes; expect([p.stages.stage04.reachedEnd, p.stages.stage04.clear, firstClears(p), secondRestDue(p)]).toEqual([true, false, 0, false]);
    s.go(40); s.go(1, [], ['down']); s.go(1, [], ['jump']); expect([s.d.phase, s.left()]).toEqual(['play', 0]);
    s.go(60, ['right']); expect(s.d.phase).toBe('play'); expect(s.w.player.box.x + s.w.player.box.w).toBeLessThanOrEqual(BL.door * T + 1); // shut
    s.go(120, ['left']); s.go(240, ['right']); expect(s.d.phase).toBe('end'); s.go(40); s.go(1, [], ['confirm']); expect(s.left()).toBe(1);
  });
  it('a save from before this stage loads and can set out for it', () => {
    const raw = JSON.parse(JSON.stringify(routesSave())); delete raw.routes.stages.stage04; const s = parse(raw); expect(s.routes.stages.stage04.entered).toBe(false);
    const q = stage(Object.assign(s, {})); expect(q.d.phase).toBe('opening');
  });
});
const parse = (raw: unknown): RaidSave => loadRaidSave({ getItem: (k: string) => (k === RAID_SAVE_KEY ? JSON.stringify(raw) : null) } as never)!;
