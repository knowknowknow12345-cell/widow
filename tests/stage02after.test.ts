import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { absorb } from '../src/config/AtAbilities';
import type { Action } from '../src/core/Actions';
import { MemoryStorage } from '../src/config/Storage';
import { stage02Save } from '../src/story/PresetSaves';
import { departStage02, loadRaidSave, RAID_SAVE_KEY, writeRaidSave, type RaidSave, type Stage02Progress } from '../src/story/RaidSave';
import { TRADE_FILES } from '../src/story/Stage02AfterText';
import { Arena } from './victorstage';

/** Every spoken line of the scenario, in order, copied out of the user's document. */
const SPEC = readFileSync('tests/fixtures/after-stage02-lines.txt', 'utf8').trim().split('\n');
const ABSORB = readFileSync('tests/fixtures/absorb-lines.txt', 'utf8').split('[entrance]')[0].trim().split('\n').slice(1);
const upTo = SPEC.findIndex((l) => l.startsWith('정보상:'));

const saved = (o: Partial<Stage02Progress>): RaidSave => { const s = stage02Save('bossGate'); Object.assign(s.stage02, { bossIntroSeen: true, bossDefeated: true }, o); if (o.victorExecuted) s.absorb = absorb(s.absorb, 'gravity'); return s; };
const DEAD = { victorExecuted: true };
const PC = { ...DEAD, clerkQuestioned: true, clerkDead: true };

/** Goes on with Z now and then, keys held, until `cond`; every line begun is kept as "이름: 대사". */
function play(a: Arena, cond: () => boolean, max = 6000, held: Action[] = [], said: string[] = []): string[] {
  for (let i = 0; i < max && !cond(); i++) {
    const v = a.d.dialogue.view;
    const line = `${v.speakerName}: ${v.text}`;
    if (v.text && v.shown > 0 && said.at(-1) !== line) said.push(line); // (his last one is cut off: it never waits)
    if (v.waiting) a.go(1, held, ['jump']);
    a.go(1, held);
  }
  expect(cond()).toBe(true);
  return said;
}
const skip = (a: Arena) => { a.go(10); a.go(70, ['dash']); a.go(2); };
/** The card of the technique, closed; then she is free. */
const closeCard = (a: Arena) => { expect(a.until(() => a.d.phase === 'absorbCard', 200)).toBe(true); a.go(150); a.go(1, [], ['jump']); a.go(1); expect(a.d.phase).toBe('play'); };
/** At the computer. */
const atPc = (a: Arena) => { expect(a.until(() => a.d.phase === 'play', 300)).toBe(true); expect(a.until(() => a.d.atPc, 1500, ['right'])).toBe(true); a.go(5); };
const openFile = (a: Arena) => { expect(a.until(() => a.d.terminal?.step === 'list', 300)).toBe(true); a.go(30); a.go(1, [], ['jump']); a.go(40); expect(a.d.terminal!.step).toBe('file'); a.go(1, [], ['jump']); a.go(1); };

describe('빅터 격파 후 → 사무실 → 거래 기록 → STAGE 02 CLEAR', () => {
  it('from the last blow to the clear screen: every line of the document, in order, and one flag after the other', () => {
    const a = new Arena().fight(1);
    a.second();
    a.w.combatSys.defeat(a.e);
    const said = play(a, () => a.d.phase === 'finale', 200);
    const head = () => a.d.office.dead;
    play(a, () => a.d.phase === 'absorb', 3000, [], said);
    expect(said).toEqual(SPEC.slice(0, 3));
    expect(a.saves.at(-1)!.absorb.owned).toEqual([]);
    expect(play(a, () => a.d.phase === 'absorbCard', 6000)).toEqual(ABSORB);
    expect(a.saves.at(-1)!.absorb).toMatchObject({ opened: true, owned: ['gravity'], gauge: { gravity: 100 }, notice: ['gravity'] });
    closeCard(a);
    expect(a.saves.at(-1)!.absorb.notice).toEqual([]);
    expect(a.saves.at(-1)!.stage02).toMatchObject({ bossDefeated: true, victorExecuted: true, clerkDead: false });
    expect(head()).toBe(false);
    play(a, () => a.d.phase === 'office', 900, ['right'], said);
    play(a, () => a.d.phase === 'play', 9000, [], said);
    expect(head()).toBe(true);
    expect(a.saves.at(-1)!.stage02).toMatchObject({ clerkQuestioned: true, clerkDead: true, files: [], filesSecured: false, stageClear: false });
    atPc(a);
    a.go(1, [], ['jump']);
    expect(a.d.phase).toBe('terminal');
    for (let i = 0; i < 5; i++) { expect(a.d.s.filesSecured).toBe(false); openFile(a); expect(a.saves.at(-1)!.stage02.files).toHaveLength(i + 1); }
    play(a, () => a.d.phase === 'clear', 1200, [], said);
    expect(said).toEqual(SPEC.slice(0, upTo));
    expect(a.saves.at(-1)!.stage02).toMatchObject({ files: TRADE_FILES.map((f) => f.id), filesSecured: true, stageClear: true, active: false });
    expect(a.left).toBe(0);
    a.go(200); a.go(1, [], ['jump']); a.go(30);
    expect(a.left).toBe(1); // once
    expect(a.w.deaths).toBe(0);
  });

  it('player keys do nothing in the scenes, and nothing can hurt her', () => {
    const a = new Arena(saved({}));
    expect(a.until(() => a.d.phase === 'finale', 900, ['right'])).toBe(true);
    const x: number[] = [];
    a.go(60);
    for (let i = 0; i < 40; i++) { a.go(3, ['left', 'attack', 'wire'], i % 2 ? ['attack'] : ['wire']); x.push(a.p.cx); }
    expect(a.w.thread.active).toBe(false);
    expect(a.w.combat.state).not.toBe('attack');
    expect(a.p.hp).toBe(100);
  });

  it('C held leaves out a scene with everything it leads to; a short press does not', () => {
    const a = new Arena(saved({}));
    expect(a.until(() => a.d.phase === 'finale', 900, ['right'])).toBe(true);
    a.go(10); a.go(20, ['dash']); a.go(5);
    expect(a.d.phase).toBe('finale');
    skip(a);
    expect(a.until(() => a.d.phase === 'absorb', 120)).toBe(true);
    skip(a); // what is left out is hers all the same
    closeCard(a);
    expect(a.saves.at(-1)!.absorb.owned).toEqual(['gravity']);
    expect(a.saves.at(-1)!.stage02.victorExecuted).toBe(true);
    expect(a.until(() => a.d.phase === 'office', 900, ['right'])).toBe(true);
    skip(a);
    expect(a.until(() => a.d.phase === 'play', 120)).toBe(true);
    expect(a.saves.at(-1)!.stage02).toMatchObject({ clerkQuestioned: true, clerkDead: true, files: [], filesSecured: false, stageClear: false });
    expect(a.d.office.dead).toBe(true);
    // controls are hers
    const x = a.p.cx; a.go(20, ['left']); expect(a.p.cx).toBeLessThan(x - 20);
  });

  it('the files are never read for her: she can step away, and goes on where she was', () => {
    const a = new Arena(saved(PC));
    atPc(a);
    a.go(1, [], ['jump']);
    openFile(a); openFile(a);
    expect(a.until(() => a.d.terminal?.step === 'list', 300)).toBe(true);
    a.go(80, ['dash']); // C does not skip here
    expect(a.d.phase).toBe('terminal');
    while (a.d.terminal!.index !== TRADE_FILES.length) a.go(1, [], ['down']), a.go(1);
    a.go(1, [], ['jump']); a.go(2);
    expect(a.d.phase).toBe('play');
    expect(a.d.s).toMatchObject({ filesSecured: false, stageClear: false });
    const b = new Arena(a.saves.at(-1)!); // loaded again
    atPc(b);
    b.go(1, [], ['jump']);
    expect(b.until(() => b.d.terminal?.step === 'list', 300)).toBe(true);
    expect(b.d.terminal!.index).toBe(2);
    for (let i = 0; i < 3; i++) openFile(b);
    play(b, () => b.d.phase === 'clear', 1200);
  });

  it('a save from before there was a scenario: Victor stays beaten, the scene comes once, everything she has is kept', () => {
    const st = new MemoryStorage();
    const old = stage02Save('bossGate');
    Object.assign(old.stage02, { bossIntroSeen: true, bossDefeated: true, reachedEnd: true });
    old.atParts.owned = ['scanner', 'reverse']; old.atParts.equipped = ['reverse'];
    writeRaidSave(st, old);
    const raw = JSON.parse(st.getItem(RAID_SAVE_KEY)!);
    for (const k of ['victorExecuted', 'clerkQuestioned', 'clerkDead', 'files', 'filesSecured', 'stageClear']) delete raw.stage02[k];
    delete raw.interlude02; delete raw.resting;
    st.setItem(RAID_SAVE_KEY, JSON.stringify(raw));
    for (const s of [loadRaidSave(st)!, departStage02(loadRaidSave(st)!)]) {
      expect(s).toMatchObject({ interlude02: 'none', resting: false });
      expect(s.atParts).toMatchObject({ owned: ['scanner', 'reverse'], equipped: ['reverse'] });
      expect(s.abilities.wire).toBe(true);
      const a = new Arena(s);
      expect(a.until(() => a.d.phase === 'finale', 1200, ['right'])).toBe(true);
      expect(a.room.stage).toBe('calm');
      skip(a);
      expect(a.until(() => a.d.phase === 'absorb', 120)).toBe(true);
      const back = new Arena(a.saves.at(-1)!); // left in the middle of it: it waits for her
      expect(back.until(() => back.d.phase === 'absorb', 1500, ['right'])).toBe(true);
      skip(a);
      closeCard(a);
      const again = new Arena(a.saves.at(-1)!);
      expect(again.until(() => again.d.phase === 'office', 1500, ['right'])).toBe(true); // not the finale once more
    }
  });

  it('records secured but the clear screen never seen: it shows at once', () => {
    const a = new Arena(saved({ ...PC, files: TRADE_FILES.map((f) => f.id), filesSecured: true }));
    expect(a.d.phase).toBe('clear');
    expect(a.saves.at(-1)!.stage02.stageClear).toBe(true);
  });

  it('five files with the contents asked for, and no reason given for the end of the deliveries', () => {
    expect(TRADE_FILES.map((f) => f.title)).toEqual(['화물 운송 기록', '실험체 공급 명단', '거래 대금 내역', '최종 거래 통보', '과거 운송 경로']);
    const spec = TRADE_FILES[3].body.join('\n');
    for (const l of ['발신: 아포크라파', '수신: 천항그룹', '실험체 공급 계약을 금일부로 종료한다.']) expect(spec).toContain(l);
  });
});
