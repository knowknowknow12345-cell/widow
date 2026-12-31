import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { InputState } from '../src/core/Actions';
import { MemoryStorage } from '../src/config/Storage';
import { Interlude01Director } from '../src/story/Interlude01Director';
import {
  INTERLUDE01_CAPTIONS, INTERLUDE01_LINES, INTERLUDE01_NAMES,
  INTERLUDE01_ORDER_BAR, INTERLUDE01_ORDER_HALLWAY, INTERLUDE01_ORDER_OFFICE,
} from '../src/story/Interlude01Text';
import {
  RAID_SAVE_KEY, LEGACY_SAVE_KEY, advanceInterlude01, interlude01Done, loadRaidSave, newRaidSave, writeRaidSave,
  type RaidSave,
} from '../src/story/RaidSave';

const Z = InputState.of({ pressed: ['jump'] });

function clearedSave(): RaidSave {
  const s = newRaidSave();
  s.openingSeen = true;
  s.stage01.stageClear = true;
  return s;
}

/** Runs the interlude, pressing Z every `every` ticks. */
function play(save: RaidSave, every = 8, from: 'office' | 'bar' | null = null, maxTicks = 60 * 600) {
  const saves: string[] = [];
  let finished = 0;
  const d = new Interlude01Director(save, { save: (s) => saves.push(s.interlude01), finish: () => { finished++; } }, from);
  const sounds: string[] = [];
  let t = 0;
  for (; t < maxTicks && !d.finished; t++) {
    d.update(t % every === 0 ? Z : InputState.EMPTY);
    sounds.push(...d.sounds.splice(0));
  }
  return { d, saves, finished, sounds, ticks: t };
}

describe('INTERLUDE 01 (막간)', () => {
  it('plays office → hallway → bar with every spec line, in order, then STAGE 02 ready', () => {
    const save = clearedSave();
    const { d, saves, finished, sounds } = play(save);
    expect(d.finished).toBe(true);
    expect(finished).toBe(1);
    expect(d.linesShown).toEqual([...INTERLUDE01_ORDER_OFFICE, ...INTERLUDE01_ORDER_HALLWAY, ...INTERLUDE01_ORDER_BAR]);
    expect(saves).toEqual(['detective', 'informant', 'informant' /* the scanner is hers */, 'complete', 'stage02Ready']);
    expect(save.interlude01).toBe('stage02Ready');
    expect(save.atParts).toMatchObject({ owned: ['scanner'], equipped: [], scannerGiven: true, tutorialDone: false });
    for (const id of ['door', 'footsteps', 'paper', 'barAmbience', 'bgmBar', 'glassSet', 'envelope', 'chairStand', 'cash', 'bgmStop']) expect(sounds).toContain(id);
    // the bar music stops at 'Apocrypha' and comes back
    expect(sounds.lastIndexOf('bgmBar')).toBeGreaterThan(sounds.indexOf('bgmStop'));
  });

  it('the text is the spec wording (speakers, captions, the file label)', () => {
    expect(INTERLUDE01_NAMES).toEqual({ soyul: '한소율', chief: '상관', informant: '정보상', widow: '위도우' });
    expect(INTERLUDE01_CAPTIONS.office).toEqual(['특수 사건 형사팀', '다음 날 오전']);
    expect(INTERLUDE01_CAPTIONS.bar).toEqual(['같은 날 저녁']);
    expect(INTERLUDE01_LINES.o05[1]).toBe("뒷세계에서는 범인을 '위도우'라고 부르는 모양이더군.");
    expect(INTERLUDE01_LINES.o13[1]).toBe('하지만 벌써 네 번째 사건입니다. 이 정도 규모의 사건을 계속 숨기는 건……');
    expect(INTERLUDE01_LINES.h02[1]).toBe('대체 언제부터 형사가 진실을 숨기는 직업이 된 거지……');
    expect(INTERLUDE01_LINES.b17[1]).toBe('그 회사가 아포크라파와 밀수 거래를 했다는 건 확실해. 구체적으로 무엇을 거래했는지는 나도 몰라.');
    expect(Object.keys(INTERLUDE01_LINES)).toHaveLength(18 + 2 + 24 + 8);
    // the scanner (AT 파츠 명세 19): between the payment and the old ending
    expect(INTERLUDE01_ORDER_BAR.slice(22, 30).map((id) => INTERLUDE01_LINES[id].join(': '))).toEqual([
      'informant: 아, 잠깐. 가기 전에 받아둬.', 'widow: ……이건 뭐야?', 'informant: AT 파츠라는 물건이야. AT 에너지 사용자의 능력을 보조하는 장치지.',
      'informant: 종류에 따라 효과도 제각각인데, 이건 주변에 있는 다른 AT 파츠를 감지할 수 있어.', 'widow: 얼마야?', 'informant: 그건 그냥 가져가. 네가 강해져서 나쁠 건 없으니까.',
      'widow: ……별일이네.', 'informant: 나름대로 투자하는 거라고 생각해.']);
    expect(INTERLUDE01_ORDER_BAR.slice(30)).toEqual(['b23', 'b24']);
  });

  it('Widow, 한소율 and 정보상 have a portrait; the superior speaks from the box alone', () => {
    const d = new Interlude01Director(clearedSave(), { save: () => {}, finish: () => {} });
    let widowSeen = false, soyulSeen = false, informantSeen = false, otherWithPortrait = false;
    for (let t = 0; t < 60 * 600 && !d.finished; t++) {
      d.update(t % 8 === 0 ? Z : InputState.EMPTY);
      const v = d.dialogue.view;
      if (v.box > 0 && v.speakerName === '위도우') widowSeen = widowSeen || v.portraitId === 'widow';
      if (v.box > 0 && v.speakerName === '한소율') soyulSeen = soyulSeen || v.portraitId === 'han_soyul';
      if (v.box > 0 && v.speakerName === '정보상') informantSeen = informantSeen || v.portraitId === 'informant';
      if (v.box > 0 && !['위도우', '한소율', '정보상'].includes(v.speakerName) && v.portraitId) otherWithPortrait = true;
    }
    expect(widowSeen && soyulSeen && informantSeen).toBe(true);
    expect(otherWithPortrait).toBe(false);
  });

  it('waits for the player on a line (no input → no progress), mashing never skips a line', () => {
    const d = new Interlude01Director(clearedSave(), { save: () => {}, finish: () => {} });
    for (let t = 0; t < 60 * 60; t++) d.update(InputState.EMPTY);
    expect(d.linesShown).toEqual(['o01']);
    expect(d.dialogue.view.waiting).toBe(true);
    const mash = play(clearedSave(), 1);
    expect(mash.d.linesShown).toEqual([...INTERLUDE01_ORDER_OFFICE, ...INTERLUDE01_ORDER_HALLWAY, ...INTERLUDE01_ORDER_BAR]);
    expect(mash.finished).toBe(1);
  });

  it('pause freezes everything', () => {
    const d = new Interlude01Director(clearedSave(), { save: () => {}, finish: () => {} });
    for (let t = 0; t < 120; t++) d.update(InputState.EMPTY);
    const snap = JSON.stringify([d.time, d.caption, d.dialogue.view, d.actors]);
    d.paused = true;
    for (let t = 0; t < 600; t++) d.update(Z);
    expect(JSON.stringify([d.time, d.caption, d.dialogue.view, d.actors])).toBe(snap);
  });

  it('resumes at the bar from an informant-scene save', () => {
    const s = clearedSave();
    s.interlude01 = 'informant';
    const { d } = play(s);
    expect(d.linesShown).toEqual(INTERLUDE01_ORDER_BAR);
    expect(s.interlude01).toBe('stage02Ready');
  });

  it('the handover and the bar beats move the props', () => {
    const d = new Interlude01Director(clearedSave(), { save: () => {}, finish: () => {} });
    const seen = new Set<string>();
    for (let t = 0; t < 60 * 600 && !d.finished; t++) {
      d.update(t % 8 === 0 ? Z : InputState.EMPTY);
      seen.add(`file:${d.props.file}`); seen.add(`env:${d.props.envelope}`); seen.add(`glass:${d.props.glass}`);
      seen.add(`pose:${d.actors.soyul.pose}`); seen.add(`ipose:${d.actors.informant.pose}`); seen.add(`face:${d.actors.widow.face}`);
      if (d.insert.alpha > 0) seen.add('insert');
    }
    for (const k of ['file:chief', 'file:soyul', 'env:table', 'env:widow', 'glass:table', 'glass:mouth', 'pose:read', 'pose:flustered', 'pose:displeased', 'pose:sigh', 'ipose:laugh', 'ipose:fingerPrice', 'ipose:drink', 'face:focus', 'insert']) expect(seen).toContain(k);
    expect(d.props.money).toBe(true);
    expect(d.props.glassFill).toBe(0);
    expect(d.actors.widow.visible).toBe(false);
  });
});

describe('INTERLUDE 01 save', () => {
  it('old saves load as not entered; garbage is ignored; the state only goes forward', () => {
    const st = new MemoryStorage();
    st.setItem(LEGACY_SAVE_KEY, '{"keep":1}');
    const old = { ...newRaidSave() } as Partial<RaidSave>;
    delete old.interlude01;
    st.setItem(RAID_SAVE_KEY, JSON.stringify(old));
    expect(loadRaidSave(st)!.interlude01).toBe('none');
    st.setItem(RAID_SAVE_KEY, JSON.stringify({ ...newRaidSave(), interlude01: 'nonsense' }));
    expect(loadRaidSave(st)!.interlude01).toBe('none');
    const s = newRaidSave();
    s.interlude01 = 'informant';
    writeRaidSave(st, s);
    expect(loadRaidSave(st)!.interlude01).toBe('informant');
    expect(st.getItem(LEGACY_SAVE_KEY)).toBe('{"keep":1}');
    expect(advanceInterlude01('informant', 'detective')).toBe('informant');
    expect(advanceInterlude01('detective', 'complete')).toBe('complete');
    expect(interlude01Done('complete')).toBe(true);
    expect(interlude01Done('stage02Ready')).toBe(true);
    expect(interlude01Done('informant')).toBe(false);
  });
});

describe('INTERLUDE 01 keeps the undisclosed story out of the game', () => {
  it('no production source mentions the secret settings', () => {
    // 명세 27: the informant's identity, the implant, Apocrypha's aims, the husband, clones, the coup and
    // 한소율's past stay in the developer document only (docs/), never in src/ or assets/ text.
    const banned = ['스파이', '첩자', '임플란트', '이식', '남편', '실종', '클론', '복제', '쿠데타', '정부 전복', '인신매매', '선배', '남동생', '오빠', '각성', '본명', '전직 형사', '형사 시절'];
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|json)$/.test(e.name)) files.push(p);
      }
    };
    walk('src'); // all of it: STAGE 02 tells its part through the place (stage, renderer and papers included)
    expect(files.length).toBeGreaterThan(100);
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      // the one exception (STAGE 02 클리어 후 시나리오 28–32): his role is named as the speaker of the dream, in its text file only; the user's own words of MEMORIES in theirs
      // STAGE 04 명세 3, 6, 41 names the implant room and the study of implants openly: that word only, in its map and its text
      for (const b of banned) if (!(b === '이식' && /^src\/(stages\/Biolab|story\/Stage04)/.test(f)) && !(b === '남편' && (f === 'src/story/Interlude02Text.ts' || f === 'src/story/MemoriesText.ts' || f === 'src/story/MemoryScenes.ts'))) expect(text.includes(b) ? `${f}: ${b}` : '').toBe('');
    }
  });
});
