import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { createTuning } from '../src/config/Tuning';
import { MemoryStorage } from '../src/config/Storage';
import { buildLabStage } from '../src/stages/LabStage';
import { missionList } from '../src/story/Missions';
import { canRestoreOwn, RAID_SAVE_BACKUP_KEY, restoreOwn, SECTIONS, useSection } from '../src/story/PresetSaves';
import { RaidDirector } from '../src/story/RaidDirector';
import { LEGACY_SAVE_KEY, loadRaidSave, newRaidSave, RAID_SAVE_KEY, writeRaidSave } from '../src/story/RaidSave';

const sec = (id: string) => SECTIONS.find((s) => s.id === id)!;

describe('section saves (구간 선택)', () => {
  it('every raid section starts in control, alive, in its own zone, with nothing extra unlocked', () => {
    // the warehouse beacon stands 2 tiles before the zone line
    const zones: Record<string, string> = { lab: 'lab', office: 'office', production: 'production', warehouse: 'production', power: 'power', postBoss: 'hangar', dataroom: 'hangar' };
    for (const s of SECTIONS) {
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
