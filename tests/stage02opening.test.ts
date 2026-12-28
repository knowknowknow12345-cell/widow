import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { MemoryStorage } from '../src/config/Storage';
import { createTuning } from '../src/config/Tuning';
import { buildCheonhangStage } from '../src/stages/CheonhangStage';
import { stage02Save } from '../src/story/PresetSaves';
import { departStage02, newRaidSave, loadRaidSave, writeRaidSave, type RaidSave } from '../src/story/RaidSave';
import { Stage02Director } from '../src/story/Stage02Director';
import { OPENING } from '../src/story/Stage02Opening';
import { OPENING_LINES, STAGE02_TITLE } from '../src/story/Stage02Text';

const T = 16;
function start(save: RaidSave = stage02Save('')) {
  const w = new GameWorld(createTuning(), buildCheonhangStage()), saves: RaidSave[] = [];
  const d = new Stage02Director(w, save, { save: (s) => saves.push(structuredClone(s)), cleared: () => {} });
  const lines: string[] = [];
  let n = 0;
  const step = (held: Action[] = [], pressed: Action[] = []): void => {
    w.update(InputState.of({ held, pressed }));
    const v = d.dialogue.view, id = `${v.speakerName}: ${v.text}`;
    if (v.waiting && lines.at(-1) !== id) lines.push(id);
    n++;
  };
  /** Z now and then until `cond`. */
  const until = (cond: () => boolean, max = 5400, each?: () => void): void => { let i = 0; for (; i < max && !cond(); i++) { step([], i % 20 === 19 ? ['jump'] : []); each?.(); } expect(cond()).toBe(true); };
  return { w, d, o: d.opening!, saves, lines, step, until, ticks: () => n };
}

describe('STAGE 02 opening (AT 파츠 명세 47–56)', () => {
  it('says exactly the lines of the script, in order, and nobody else speaks', () => {
    const s = start(), said: string[] = [];
    s.until(() => s.d.phase === 'title', 5400, () => { const v = s.d.dialogue.view; if (v.text && v.shown) { const id = `${v.speakerName}|${v.text.slice(0, v.shown)}`; const p = said.at(-1); if (p && id.startsWith(p)) said[said.length - 1] = id; else if (p !== id) said.push(id); } });
    const c = OPENING_LINES.clerk.map((t) => `밀수 담당 직원|${t}`);
    expect(said).toEqual([...c.slice(0, 6), c[6].slice(0, -2), `전투원|${OPENING_LINES.guard}`, ...c.slice(7)]); // the seventh is cut short by the bang
    expect(OPENING_LINES.clerk).toEqual(['……뭐요?', '실험체는 이제 안 받겠다고?', '아니, 갑자기 거래를 끊으시면 저희는 어떡합니까?', '지금까지 넘긴 실험체들에 대한 비용도 아직 전부 정산되지 않았습니다.', '오늘까지 지급하기로 한 금액은 어떻게 하실 겁니까?', '그쪽에서 먼저 요구한 물량 아닙니까!', '이제 와서 필요 없어졌다고 하면……!', '뭐, 뭐야……?!', '침입자다! 전투원 전부 불러!', '당장 이쪽으로 오라고!!']);
    expect(STAGE02_TITLE).toEqual({ code: 'STAGE 02', name: '밤의 항구', place: '천항그룹' });
  });

  it('bang, cuts, broken container; she comes out of it, on the ground, never inside anything', () => {
    const s = start(), seen: string[] = [];
    expect(s.d.hidePlayer).toBe(true);
    let thudAt = 0, cutAt = 0;
    s.until(() => s.d.phase === 'title', 5400, () => {
      if (seen.at(-1) !== s.o.box) seen.push(s.o.box);
      if (s.o.thud !== null && !thudAt) thudAt = s.ticks();
      if (s.o.box === 'cut' && !cutAt) cutAt = s.ticks();
      expect(s.d.hidePlayer).toBe(s.o.box !== 'broken');
      expect(s.w.collision.overlapsSolid(s.w.player.box)).toBe(false);
      expect(s.w.thread.active || s.w.combat.charging).toBe(false);
      expect(s.w.combatSys.blasts.length).toBe(0);
    });
    expect(seen).toEqual(['whole', 'cut', 'broken']);
    expect(cutAt - thudAt).toBeGreaterThan(60); // they look, it is quiet for a moment
    expect(s.w.player.cx).toBeGreaterThan((OPENING.box.x + 8) * T);
  });

  it('she cuts all three down with real attacks, quickly, unhurt; nobody shoots', () => {
    const s = start(), attacks = new Set<string>();
    let first = 0, last = 0;
    s.until(() => s.d.phase === 'title', 5400, () => {
      const a = s.w.combat.attack;
      if (a) attacks.add(a.id);
      const down = s.o.guards.filter((e) => e.down).length;
      if (down && !first) first = s.ticks();
      if (down === 3 && !last) { last = s.ticks(); expect(s.o.guards.every((e) => e.severed)).toBe(true); }
      expect([s.w.player.hp, s.w.deaths]).toEqual([100, 0]);
      expect([...s.o.guards, ...s.o.backup].some((e) => e.attack)).toBe(false);
      expect(s.w.combatSys.projectiles.length).toBe(0);
    });
    expect(last).toBeGreaterThan(0);
    expect(last - first).toBeLessThan(180);
    expect(attacks.size).toBeGreaterThanOrEqual(3); // dash cut, quick cuts, the last one
  });

  it('the clerk backs away, drops the telephone, and runs faster than a soldier off the screen', () => {
    const s = start(), back = { max: 0 };
    let gone = false, alarm = false;
    s.until(() => s.d.phase === 'title', 5400, () => {
      const c = s.o.clerk;
      if (c?.pose === 'shout') back.max = Math.max(back.max, (c.x - c.prevX) * 60);
      if (!c && !gone) { gone = true; expect(s.o.alarmT).toBeNull(); }
      if (s.o.alarmT !== null) alarm = true;
    });
    expect([gone, alarm, s.o.phone !== null]).toEqual([true, true, true]);
    expect(back.max).toBeGreaterThan(Math.max(...s.o.backup.map((e) => e.def.speed)));
  });

  it('the reinforcements start out of sight, run in, keep their distance and do nothing before she is in control', () => {
    const s = start();
    expect(s.o.backup.map((e) => e.def.kind)).toEqual(['portMelee', 'portMelee', 'portRifle']);
    const right = () => s.w.camera.x + s.w.camera.viewW;
    s.until(() => s.o.alarmT !== null, 5400, () => { if (s.d.phase === 'opening' && s.ticks() > 5) for (const e of s.o.backup) expect(e.box.x).toBeGreaterThan(right()); });
    let px = s.o.backup.map((e) => e.cx);
    s.until(() => s.d.phase === 'play', 5400, () => { s.o.backup.forEach((e, i) => { expect(Math.abs(e.cx - px[i])).toBeLessThan(8); expect(e.attack).toBeNull(); expect(s.w.collision.overlapsSolid(e.box)).toBe(false); }); px = s.o.backup.map((e) => e.cx); });
    for (const e of s.o.backup) { expect([Math.abs(e.cx - e.spawn.x) < 4, e.dropping, e.alert]).toEqual([true, false, 'combat']); expect(e.cx - s.w.player.cx).toBeGreaterThan(200); }
    let attacked = false;
    for (let i = 0; i < 400 && !attacked; i++) { s.step(); attacked = s.o.backup.some((e) => e.attack); }
    expect(attacked).toBe(true); // now they fight
  });

  it('keys do nothing during the scene; title, then music, HUD and controls', () => {
    const s = start();
    s.until(() => s.o.box === 'broken' && s.w.player.grounded && s.d.dialogue.view.speakerName === '전투원');
    const x = s.w.player.cx;
    for (let i = 0; i < 15; i++) s.step(['left', 'dash', 'attack'], ['dash', 'attack']);
    expect(s.w.player.cx).toBeCloseTo(x, 3);
    s.until(() => s.d.phase === 'title');
    expect(s.d.sounds.some((q) => q.startsWith('bgm'))).toBe(false);
    expect([s.d.cutscene, s.d.showCaption]).toEqual([true, true]);
    let shown = 0;
    s.until(() => s.d.phase === 'play', 600, () => { shown = Math.max(shown, s.d.captionAlpha); });
    expect(shown).toBe(1);
    s.step();
    expect([s.d.cutscene, s.w.cameraFocus, s.w.player.invulnerable]).toEqual([false, null, false]);
    expect(s.d.sounds).toContain('bgmHarbor');
    for (let i = 0; i < 30; i++) s.step(['right']);
    expect(s.w.player.cx).toBeGreaterThan(x + 60);
  });

  it('is saved as seen; a death or a later visit does not bring it back, nor the three guards', () => {
    const s = start();
    expect(s.saves.every((q) => !q.stage02.openingSeen)).toBe(true);
    s.until(() => s.d.phase === 'play');
    const saved = s.saves.at(-1)!;
    expect(saved.stage02.openingSeen).toBe(true);
    s.w.combatSys.killPlayer();
    for (let i = 0; i < 400; i++) s.step();
    expect([s.d.phase, s.w.deaths, s.w.player.dead]).toEqual(['play', 1, false]);
    expect(s.o.guards.some((e) => s.w.enemies.includes(e) && !e.down)).toBe(false);
    expect(s.o.backup.every((e) => s.w.enemies.includes(e) && !e.down && !e.dropping)).toBe(true);
    const store = new MemoryStorage();
    writeRaidSave(store, saved);
    const again = start(loadRaidSave(store)!);
    expect([again.d.opening, again.d.gateBroken]).toEqual([null, true]);
    again.until(() => again.d.phase === 'play', 200);
    expect(start(stage02Save('yard')).d.opening).toBeNull();
  });

  it('setting out from the hideout starts with it', () => {
    const save = departStage02(newRaidSave());
    expect(start(save).d.phase).toBe('opening');
  });
});
