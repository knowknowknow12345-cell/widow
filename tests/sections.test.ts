import { currentPlace } from '../src/story/Memories';
import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { createTuning } from '../src/config/Tuning';
import { MemoryStorage } from '../src/config/Storage';
import { buildCheonhangStage } from '../src/stages/CheonhangStage';
import { buildLabStage } from '../src/stages/LabStage';
import { newGameUnlocks } from '../src/story/Abilities';
import { missionList } from '../src/story/Missions';
import { canRestoreOwn, RAID_SAVE_BACKUP_KEY, restoreOwn, SECTIONS, useSection } from '../src/story/PresetSaves';
import { RaidDirector } from '../src/story/RaidDirector';
import { Stage02Director } from '../src/story/Stage02Director';
import { LEGACY_SAVE_KEY, loadRaidSave, newRaidSave, RAID_SAVE_KEY, writeRaidSave } from '../src/story/RaidSave';

const sec = (id: string) => SECTIONS.find((s) => s.id === id)!;

describe('section saves (구간 선택)', () => {
  it('every raid section starts in control, alive, in its own zone, with nothing extra unlocked', () => {
    // the warehouse beacon stands 2 tiles before the zone line
    const zones: Record<string, string> = { lab: 'lab', office: 'office', production: 'production', warehouse: 'production', power: 'power', postBoss: 'hangar', dataroom: 'hangar' };
    for (const s of SECTIONS.filter((q) => q.group !== 'STAGE 02' && q.group !== 'INTERLUDE 02' && q.group !== 'MEMORIES' && q.group !== 'MISSION SELECT' && q.group !== 'STAGE 03' && q.group !== 'STAGE 04')) { // (these have tests of their own: below, STAGE 04 in stage04story)
      const save = s.save();
      expect(Object.values(save.abilities).some(Boolean), s.id).toBe(false);
      if (save.stage01.stageClear) continue;
      const w = new GameWorld(createTuning(), buildLabStage());
      const d = new RaidDirector(w, save, { save: () => {}, finish: () => {} });
      for (let i = 0; i < 180; i++) w.update(InputState.EMPTY);
      expect([s.id, d.phase, d.cutscene, w.player.dead]).toEqual([s.id, 'play', false, false]);
      if (zones[s.id]) expect(w.zone.id, s.id).toBe(zones[s.id]);
      const x = w.player.cx;
      for (let i = 0; i < 20; i++) w.update(InputState.of({ held: ['right'] }));
      expect(w.player.cx, s.id).toBeGreaterThan(x + 20);
    }
  });

  it('MEMORIES sections: each stands at its step, with only what the places behind it gave', () => {
    expect(SECTIONS.filter((q) => q.group === 'MEMORIES').map((q) => { const s = q.save(); return [q.id, s.memories.state, currentPlace(s.memories), s.abilities.chargedSword, s.weapons.melee.length, s.weapons.ranged.length, s.abilities.bindingBomb, s.abilities.chargedNeedle]; })).toEqual([
      ['memSelect', 'select', null, false, 1, 1, false, false],
      ['memRange', 'visit', 'shooting_range', false, 1, 1, false, false],
      ['memPier', 'visit', 'breakwater', false, 1, 1, false, false],
      ['memPeak', 'visit', 'mountain_observatory', false, 1, 1, false, false],
      ['memSecond', 'select', null, false, 1, 2, false, false],
      ['memFight', 'done', null, true, 2, 2, false, false],
      ['memDone', 'done', null, false, 1, 2, false, false],
    ]);
  });

  it('every STAGE 02 section starts in control at its checkpoint; the wire is hers only past the closed passage, nothing else is', () => {
    const list = SECTIONS.filter((q) => q.group === 'STAGE 02');
    expect(list.length).toBeGreaterThan(10);
    const order = buildCheonhangStage().gimmicks!.filter((g) => g.kind === 'checkpoint').map((g) => g.id);
    for (const s of list) {
      const save = s.save(), at = save.stage02.beacon;
      const past = at !== null && order.indexOf(at) > order.indexOf('wire');
      expect([s.id, save.abilities]).toEqual([s.id, { ...newGameUnlocks(), wire: past, ceilingHang: past }]);
      expect([s.id, save.stage02.active, save.stage02.wireEvent]).toEqual([s.id, true, past]);
      const w = new GameWorld(createTuning(), buildCheonhangStage());
      const d = new Stage02Director(w, save, { save: () => {}, cleared: () => {} });
      // the start of the stage opens with its scene (AT 파츠 명세 47); every checkpoint starts at once
      if (at === null) for (let i = 0; i < 5400 && d.phase !== 'play'; i++) w.update(InputState.of({ held: [], pressed: i % 20 === 19 ? ['jump'] : [] }));
      else for (let i = 0; i < 180; i++) w.update(InputState.EMPTY);
      expect([s.id, d.phase, w.deaths, w.player.dead, w.player.hp]).toEqual([s.id, 'play', 0, false, 100]);
      if (at === null) { expect(w.zone.id).toBe('entrance'); continue; }
      const cp = buildCheonhangStage().gimmicks!.find((g) => g.kind === 'checkpoint' && g.id === at) as { x: number } | undefined;
      expect(Math.abs(w.player.cx - cp!.x), s.id).toBeLessThan(4);
    }
  });

  it('only what lies behind is done; the later sections are the interlude scenes and the hideout', () => {
    expect(sec('office').save().stage01).toMatchObject({ beacons: ['office'], clearedZones: [], bossDefeated: false });
    const pre = sec('preBoss').save().stage01;
    expect(pre.bossDefeated).toBe(false);
    expect(pre.clearedZones).toEqual(sec('postBoss').save().stage01.clearedZones);
    expect(['detective', 'informant', 'base'].map((id) => sec(id).save().interlude01)).toEqual(['none', 'informant', 'stage02Ready']);
    const b = sec('base').save();
    expect(b.stage01.stageClear).toBe(true);
    expect(b.hideout.entered).toBe(false);
    expect(missionList(b).map((m) => m.status)).toEqual(['done', 'available']);
  });

  it('INTERLUDE 02 and the rest period: STAGE 02 is over in all of them, each at its own scene', () => {
    const list = SECTIONS.filter((q) => q.group === 'INTERLUDE 02').map((q) => q.save());
    expect(list.map((s) => [s.interlude02, s.resting])).toEqual([['none', false], ['fainted', false], ['dreamt', false], ['complete', true]]);
    for (const s of list) { expect(s.abilities).toEqual({ ...newGameUnlocks(), wire: true, ceilingHang: true }); expect(s.stage02).toMatchObject({ stageClear: true, active: false, victorExecuted: true, clerkDead: true, filesSecured: true }); expect(missionList(s).map((m) => m.status)).toEqual(['done', 'done']); }
  });

  it('the own progress is backed up once, survives several sections, and can be put back', () => {
    const st = new MemoryStorage();
    st.setItem(LEGACY_SAVE_KEY, 'old');
    useSection(st, sec('base')); // no progress yet: nothing to keep
    expect(canRestoreOwn(st)).toBe(false);
    writeRaidSave(st, { ...newRaidSave(), openingSeen: true, checkpoint: 'elite' });
    const own = st.getItem(RAID_SAVE_KEY);
    for (const id of ['base', 'postBoss', 'lab']) useSection(st, sec(id));
    expect(st.getItem(RAID_SAVE_BACKUP_KEY)).toBe(own);
    expect(loadRaidSave(st)!.section).toBe('lab');
    restoreOwn(st);
    expect(st.getItem(RAID_SAVE_KEY)).toBe(own);
    expect(canRestoreOwn(st)).toBe(false);
    expect(st.getItem(LEGACY_SAVE_KEY)).toBe('old');
  });
});
