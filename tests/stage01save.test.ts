import { describe, expect, it } from 'vitest';
import { MemoryStorage } from '../src/config/Storage';
import { LEGACY_SAVE_KEY, RAID_SAVE_KEY, loadRaidSave, newRaidSave, writeRaidSave } from '../src/story/RaidSave';

describe('STAGE 01 save (migration)', () => {
  it('a pre-STAGE 01 v2 save loads with default STAGE 01 progress and keeps everything else', () => {
    const st = new MemoryStorage();
    const old = { version: 2, stage: 'raid4', abilities: {}, openingSeen: true, checkpoint: 'interior', hintsDone: ['move', 'jump'] };
    st.setItem(RAID_SAVE_KEY, JSON.stringify(old));
    const s = loadRaidSave(st)!;
    expect(s.openingSeen).toBe(true);
    expect(s.checkpoint).toBe('interior');
    expect(s.hintsDone).toEqual(['move', 'jump']);
    expect(s.stage01.bossDefeated).toBe(false);
    expect(s.stage01.terminals).toEqual([]);
    expect(s.stage01.beacon).toBeNull();
  });

  it('round-trips STAGE 01 progress', () => {
    const st = new MemoryStorage();
    const s = newRaidSave();
    s.stage01 = { ...s.stage01, beacon: 'power', beacons: ['production', 'power'], clearedZones: ['office'], bossDefeated: true, chiefDead: true, terminals: ['t1', 't3'], tutorialDone: true, zone: 'dataroom' };
    writeRaidSave(st, s);
    const r = loadRaidSave(st)!;
    expect(r.stage01).toEqual(s.stage01);
  });

  it('garbage STAGE 01 fields fall back to defaults; the legacy save is never touched', () => {
    const st = new MemoryStorage();
    st.setItem(LEGACY_SAVE_KEY, '{"keep":1}');
    st.setItem(RAID_SAVE_KEY, JSON.stringify({ ...newRaidSave(), stage01: { bossDefeated: 'yes', terminals: [1, 't2'], beacon: 5 } }));
    const r = loadRaidSave(st)!;
    expect(r.stage01.bossDefeated).toBe(false);
    expect(r.stage01.terminals).toEqual(['t2']);
    expect(r.stage01.beacon).toBeNull();
    writeRaidSave(st, r);
    expect(st.getItem(LEGACY_SAVE_KEY)).toBe('{"keep":1}');
  });
});
