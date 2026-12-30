import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { buildFoundryStage, FS } from '../src/stages/FoundryStage';
import { togglePart } from '../src/config/AtParts';
import { SECTIONS, stage03Save } from '../src/story/PresetSaves';
import { loadRaidSave, RAID_SAVE_KEY, type RaidSave } from '../src/story/RaidSave';
import { routeTally } from '../src/story/Routes';
import { Stage03Director } from '../src/story/Stage03Director';
import { ENTRY_LINES, ESCAPED_LINES, SCRAP_LINES } from '../src/story/Stage03Text';
import { Bot03, drive } from './bot03';
import { specLines } from './speclines';

const T = 16;
const reload = (s: RaidSave): RaidSave => loadRaidSave({ getItem: (k: string) => (k === RAID_SAVE_KEY ? JSON.stringify(s) : null) } as never)!;
function stage(save = stage03Save(), foes = false) {
  const w = new GameWorld(undefined, buildFoundryStage()), saves: RaidSave[] = [];
  if (!foes) w.enemyMgr.list.length = 0;
  const d = new Stage03Director(w, save, { save: (s) => saves.push(structuredClone(s)) });
  const said: string[] = []; let was = '';
  const go = (n: number, held: Action[] = [], pressed: Action[] = []) => {
    for (let i = 0; i < n; i++) {
      w.update(InputState.of({ held: [...held, ...(i ? [] : pressed)], pressed: i ? [] : pressed }));
      const v = d.dialogue.view, l = v.text ? `${v.speakerName}: ${v.text}` : '';
      if (l && l !== was) said.push(l); if (l) was = l;
    }
  };
  /** Z whenever a line waits for it. */
  const hear = (cond: () => boolean, max = 6000, held: Action[] = []) => { let i = 0; for (; i < max && !cond(); i++) go(1, held, d.dialogue.view.waiting ? ['jump'] : []); expect(cond()).toBe(true); };
  const put = (x: number, row: number) => { w.player.reset(x * T, row * T, w.tuning); };
  return { w, d, save, saves, said, go, hear, put, scrap: w.gimmicks.scrap! };
}

describe('STAGE 03: outside (명세 6)', () => {
  it('the call word for word, the title, then she is free; once', () => {
    const s = stage(); s.hear(() => s.d.phase === 'title'); expect(s.said).toEqual(specLines('6. 스테이지 진입 대화')); expect(s.said.length).toBe(ENTRY_LINES.length);
    expect(s.d.captionAlpha).toBe(0); s.go(90); expect(s.d.captionAlpha).toBeGreaterThan(0.9);
    s.hear(() => s.d.phase === 'play'); const x = s.w.player.cx; s.go(30, ['right']); expect(s.w.player.cx).toBeGreaterThan(x + 100);
    const again = stage(reload(s.save)); again.hear(() => again.d.phase === 'play', 400); expect(again.said).toEqual([]);
  });
  it('keys do nothing while he talks', () => { const s = stage(); s.go(60); const x = s.w.player.cx; s.go(1, ['right', 'attack'], ['attack']); s.go(40, ['left']); expect(s.d.phase).toBe('call'); expect(s.w.combat.state).toBe('none'); expect(s.w.player.cx).toBeGreaterThanOrEqual(x - 1); });
});

describe('SCRAP CRUSHER: the scenes (명세 10.3, 10.8, 10.9)', () => {
  const upTo = () => { const s = stage(stage03Save('crusher')); s.hear(() => s.d.phase === 'play'); s.hear(() => s.d.phase === 'scrap', 900, ['right']); return s; };
  it('the door shuts, the belt starts after its line, the lines word for word, the warning, control', () => {
    const s = upTo(); expect(s.w.gimmicks.doors.get('scrapIn')!.open).toBe(false); expect(s.scrap.belt).toBe(0);
    s.hear(() => s.scrap.belt > 0); expect(s.said.length).toBe(2);
    s.hear(() => s.d.phase === 'warning'); expect(s.said).toEqual(specLines('10.3. 시작 연출').filter((l) => l.includes(': '))); expect(s.said.length).toBe(SCRAP_LINES.length); expect(s.w.player.dead).toBe(false);
    s.go(200); expect([s.d.phase, s.scrap.state, s.w.player.dead]).toEqual(['play', 'run', false]);
    expect(s.w.player.box.x - s.scrap.front).toBeGreaterThan(120);
  });
  it('the warning over, she has her whole speed: just running already gains on the belt', () => {
    const s = upTo(); s.hear(() => s.scrap.state === 'run'); expect(s.w.player.scriptSpeedMul).toBe(1); expect(s.w.player.scriptSlowWalk).toBe(false);
    const x = s.w.player.cx; s.go(60, ['right']); expect(s.w.player.cx - x).toBeGreaterThan(150); expect(s.scrap.progress).toBeGreaterThan(0.005);
  });
  it('caught: back at the checkpoint before it; the second time without the talk', () => {
    const s = upTo(); s.hear(() => s.scrap.state === 'run'); s.hear(() => s.w.player.dead, 1500); const n = s.said.length;
    s.hear(() => !s.w.player.dead); expect([s.scrap.state, Math.round(s.w.player.cx / T)]).toEqual(['idle', 540]);
    s.hear(() => s.d.phase === 'warning', 900, ['right']); expect([s.said.length, s.d.again]).toEqual([n, true]); expect(s.d.warningSeconds).toBeLessThan(1.5);
    s.go(100); expect(s.scrap.state).toBe('run'); expect(reload(s.saves.at(-1)!).routes.stages.stage03.midBoss).toBe(false);
  });
  it('through: the lines, the card, kept for good; the line stands still ever after', () => {
    const s = upTo(); s.hear(() => s.scrap.state === 'run'); const b = new Bot03(s.w), r = drive(s.w, b, b.escape()); expect(r.error).toBeNull(); s.go(1);
    expect(s.d.phase).toBe('escaped'); const kept = reload(s.saves.at(-1)!).routes.stages.stage03; expect([kept.midBoss, kept.beacon, kept.clear]).toEqual([true, 'furnace', false]);
    s.said.length = 0; s.hear(() => s.d.phase === 'scrapClear'); expect(s.said).toEqual(specLines('10.9. 클리어 연출').filter((l) => l.includes(': '))); expect(s.said.length).toBe(ESCAPED_LINES.length);
    s.hear(() => s.d.phase === 'play', 400); expect(s.w.player.sceneSafe).toBe(false);
    const again = stage(reload(s.saves.at(-1)!)); again.hear(() => again.d.phase === 'play'); expect(again.scrap.state).toBe('done'); again.put(FS.run.start + 6, FS.upper); again.go(120); expect([again.scrap.state, again.w.player.dead, again.w.player.cx / T]).toEqual(['done', false, FS.run.start + 6]);
  });
});

describe('what she finds (명세 13–16, 18)', () => {
  it('a part: the card once, hers for good, not put on by itself; the counter; not there twice', () => {
    const s = stage(stage03Save('press')); s.hear(() => s.d.phase === 'play'); const it0 = s.w.gimmicks.atItems.find((i) => i.item === 'absorber')!;
    expect(routeTally(s.save.atParts, 'stage03')).toEqual({ parts: [0, 3], cores: [0, 1] });
    s.put(it0.x / T, it0.y / T); s.go(20); expect([s.d.phase, s.d.acquired]).toEqual(['acquire', 'absorber']); s.go(200); s.go(2, [], ['jump']); expect(s.d.phase).toBe('play');
    const kept = reload(s.saves.at(-1)!); expect(kept.atParts.owned).toContain('absorber'); expect(kept.atParts.equipped).not.toContain('absorber'); expect(routeTally(kept.atParts, 'stage03')).toEqual({ parts: [1, 3], cores: [0, 1] });
    const again = stage(kept); expect(again.w.gimmicks.atItems.find((i) => i.item === 'absorber')!.taken).toBe(true);
    expect(togglePart(kept.atParts, 'absorber')).toBe('on'); expect(stage(reload(kept)).w.parts.has('absorber')).toBe(true);
  });
  it('the core: one more, for good, once', () => {
    const s = stage(stage03Save('assemblyLow')); s.hear(() => s.d.phase === 'play'); const c = s.w.gimmicks.atItems.find((i) => i.item === 'core_foundry')!, was = s.save.atParts.capacity;
    s.put(c.x / T, c.y / T); s.go(20); s.go(260); s.go(2, [], ['jump']); const kept = reload(s.saves.at(-1)!); expect(kept.atParts.capacity).toBe(was + 1);
    const again = stage(kept); again.hear(() => again.d.phase === 'play'); again.put(c.x / T, c.y / T); again.go(60); expect([again.d.phase, again.save.atParts.capacity]).toEqual(['play', was + 1]);
  });
});

describe('the last gate (명세 8 AREA 07, 최종보스 없음)', () => {
  it('she can get there; it stays shut; nothing is cleared, no story moves on', () => {
    const s = stage(stage03Save('finalGate'), true); s.hear(() => s.d.phase === 'play'); const before = structuredClone(s.save.routes);
    const x0 = s.w.player.cx; let note = ''; for (let i = 0; i < 200; i++) { s.go(1, ['right']); note ||= s.d.toast?.text ?? ''; } expect(s.w.player.cx).toBeGreaterThan(x0); expect(s.w.player.cx).toBeLessThan(FS.gate * T);
    const r = s.save.routes; expect([r.stages.stage03.reachedEnd, r.stages.stage03.clear, r.cleared, r.secondRest]).toEqual([true, false, before.cleared, before.secondRest]);
    expect(note).toBe('최종 구역은 아직 준비 중입니다.');
  });
  it('for development it can stand open', () => { const w = new GameWorld(undefined, buildFoundryStage()); new Stage03Director(w, stage03Save('finalGate'), { save: () => undefined }, true); expect(w.gimmicks.doors.get('bossGate')!.open).toBe(true); });
});

describe('구간 선택: STAGE 03', () => {
  it('every section starts in control at its checkpoint with its own past', () => {
    const list = SECTIONS.filter((q) => q.group === 'STAGE 03'); expect(list.length).toBe(9);
    for (const q of list) {
      const s = stage(reload(q.save()), true), at = s.save.routes.stages.stage03.beacon;
      if (at) s.go(150); else s.hear(() => s.d.phase === 'play');
      expect([q.id, s.d.phase, s.w.deaths, s.w.player.dead, s.w.player.hp]).toEqual([q.id, 'play', 0, false, 100]);
      if (at) expect(Math.abs(s.w.player.cx - s.w.gimmicks.checkpoints.find((c) => c.id === at)!.x)).toBeLessThan(4);
      expect(s.w.abilities.wire).toBe(true); expect(s.scrap.state).toBe(s.save.routes.stages.stage03.midBoss ? 'done' : 'idle');
    }
  });
});
