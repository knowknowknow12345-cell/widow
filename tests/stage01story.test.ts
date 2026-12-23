import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { MemoryStorage } from '../src/config/Storage';
import { atBossState, AT } from '../src/enemies/AtBossAI';
import { buildLabStage, L_TILE } from '../src/stages/LabStage';
import { S1 } from '../src/stages/SeungsaStage';
import { CHIEF_LIFT } from '../src/story/Stage01Director';
import { RaidDirector } from '../src/story/RaidDirector';
import { loadRaidSave, newRaidSave, writeRaidSave, type RaidSave } from '../src/story/RaidSave';
import { postBossSave } from '../src/story/PresetSaves';
import { BROADCAST_LINES, ENDING_LINES, INTERROGATION, TERMINALS, WIDOW_BOSS_LINE } from '../src/story/Stage01Text';

const T = (t: number) => t * L_TILE;

interface Run { w: GameWorld; d: RaidDirector; storage: MemoryStorage; lines: string[]; finished: string[] }

/** A continue at a STAGE 01 point (opening seen). `patch` edits the STAGE 01 progress first. */
function resume(checkpoint: string, patch: Partial<RaidSave['stage01']> = {}, storage = new MemoryStorage()): Run {
  const save = newRaidSave();
  save.openingSeen = true;
  save.checkpoint = checkpoint;
  save.stage01 = { ...save.stage01, ...patch };
  const w = new GameWorld(undefined, buildLabStage());
  const finished: string[] = [];
  const d = new RaidDirector(w, save, { save: (s) => writeRaidSave(storage, s), finish: (n) => finished.push(n) });
  const run: Run = { w, d, storage, lines: [], finished };
  return run;
}

/** One tick; every fully shown line is recorded once and confirmed. */
function step(r: Run, held: Action[] = [], pressed: Action[] = [], i = 0): void {
  const v = r.d.dialogue.view;
  const confirm = v.waiting && i % 10 === 0;
  if (v.box > 0 && v.text && v.shown >= v.text.length && r.lines[r.lines.length - 1] !== v.text) r.lines.push(v.text);
  r.w.update(InputState.of({ held: [...held, ...pressed], pressed: confirm ? [...pressed, 'confirm'] : pressed }));
}

function until(r: Run, cond: () => boolean, max: number, held: Action[] = []): number {
  for (let i = 0; i < max; i++) { if (cond()) return i; step(r, held, [], i); }
  return -1;
}

const boss = (r: Run) => r.d.s1.bossEnemy!;
const chief = (r: Run) => r.d.s1.chiefEnemy!;

/** Walk right until x (control only). */
function walkTo(r: Run, x: number, max = 60 * 20): void {
  until(r, () => r.w.player.cx >= x || r.d.cutscene, max, ['right']);
}

describe('STAGE 01 story: boss', () => {
  it('intro: doors close, boot, the three broadcast lines then Widow\'s line, the bar, control returns', () => {
    const r = resume('research', { beacon: 'preBoss', beacons: ['preBoss'] });
    r.w.flags.god = true;
    expect(Math.abs(r.w.player.cx - T(1156))).toBeLessThan(20); // placed at the beacon
    walkTo(r, T(1173));
    expect(r.d.s1.boss).toBe('intro');
    expect(r.w.gimmicks.door('hangarL')!.open).toBe(false);
    expect(until(r, () => r.d.s1.boss === 'fight' && !r.d.cutscene, 60 * 30)).toBeGreaterThanOrEqual(0);
    expect(r.lines).toEqual([...BROADCAST_LINES, WIDOW_BOSS_LINE]);
    expect(r.d.s1.bossBar?.name).toBe('AT 구동 방어 시스템');
    expect(boss(r).hurtbox.active).toBe(true);
  });

  it('fight: every pattern shows up, phase 2 at half HP adds the overload; floor never all live; never pinned', () => {
    const r = resume('research', { beacon: 'preBoss', beacons: ['preBoss'] });
    r.w.flags.god = true;
    walkTo(r, T(1173));
    until(r, () => r.d.s1.boss === 'fight' && !r.d.cutscene, 60 * 30);
    const b = boss(r), s = atBossState(b);
    const seen = new Set<string>();
    const arena = s.x1 - s.x0;
    let pinned = 0;
    for (let i = 0; i < 60 * 70; i++) {
      seen.add(s.mode);
      if (i === 60 * 25) b.hp = Math.floor(b.def.hp * 0.45); // into phase 2
      if (s.zoneState === 'on') {
        const live = s.zones.reduce((a, z) => a + z.w, 0);
        expect(live).toBeLessThan(arena * 0.75); // the floor never goes live everywhere
      }
      // run back and forth to bait every pattern
      const p = r.w.player;
      const held: Action[] = [Math.floor(i / 90) % 2 ? 'left' : 'right'];
      if (p.box.x <= s.x0 + 2 || p.box.x + p.box.w >= s.x1 - 2) { if (Math.abs(b.cx - p.cx) < b.box.w / 2 + 12) pinned++; }
      step(r, held, i % 50 === 0 ? ['jump'] : [], i);
    }
    for (const m of ['slam', 'charge', 'shots', 'floor', 'phaseShift', 'overload']) expect(seen, m).toContain(m);
    expect(s.phase2).toBe(true);
    expect(r.d.s1.bossBar!.phase).toBe(2);
    expect(pinned).toBeLessThan(60); // charge stops short of the wall (AT.charge.margin)
    expect(AT.charge.margin).toBeGreaterThan(r.w.player.box.w);
  });

  it('a death in the fight: back before the hangar, the robot dormant again, a shorter intro next time', () => {
    const r = resume('research', { beacon: 'preBoss', beacons: ['preBoss'] });
    walkTo(r, T(1173));
    until(r, () => r.d.s1.boss === 'fight' && !r.d.cutscene, 60 * 30);
    expect(r.w.combatSys.killPlayer()).toBe(true);
    const deaths = r.w.deaths;
    expect(until(r, () => r.w.deaths > deaths, 60 * 4)).toBeGreaterThan(0);
    step(r);
    expect(r.d.s1.boss).toBe('idle');
    expect(r.d.s1.bossBar).toBeNull();
    expect(atBossState(boss(r)).mode).toBe('dormant');
    expect(boss(r).hp).toBe(boss(r).def.hp);
    expect(r.w.player.cx).toBeLessThan(T(1160));
    expect(r.w.gimmicks.door('hangarL')!.open).toBe(true);
    const before = r.lines.length;
    walkTo(r, T(1173));
    expect(until(r, () => r.d.s1.boss === 'fight' && !r.d.cutscene, 60 * 20)).toBeGreaterThanOrEqual(0);
    expect(r.lines.length).toBe(before); // the retry skips the lines
  });

  it('defeat: attacks stop, projectiles go, the door opens, saved; a continue keeps the wreck', () => {
    const r = resume('research', { beacon: 'preBoss', beacons: ['preBoss'] });
    r.w.flags.god = true;
    walkTo(r, T(1173));
    until(r, () => r.d.s1.boss === 'fight' && !r.d.cutscene, 60 * 30);
    for (let i = 0; i < 120; i++) step(r, [], [], i);
    const b = boss(r);
    b.hp = 0; b.incapacitate();
    step(r);
    expect(r.d.s1.boss).toBe('defeat');
    expect(r.w.combatSys.projectiles.filter((p) => p.team === 'enemy' && !p.dead).length).toBe(0);
    expect(until(r, () => r.d.s1.boss === 'done' && !r.d.cutscene, 60 * 10)).toBeGreaterThanOrEqual(0);
    expect(r.w.gimmicks.door('hangarR')!.open).toBe(true);
    const saved = loadRaidSave(r.storage)!;
    expect(saved.stage01.bossDefeated).toBe(true);
    expect(saved.stage01.beacon).toBe('postBoss');
    expect(saved.abilities).toEqual(newRaidSave().abilities); // nothing unlocked (명세 36)
    const again = resume(saved.checkpoint, saved.stage01);
    for (let i = 0; i < 60; i++) step(again, [], [], i);
    expect(again.d.s1.boss).toBe('done');
    expect(boss(again).down).toBe(true);
    expect(again.w.player.cx).toBeGreaterThan(T(1200)); // postBoss beacon
    walkTo(again, T(1214), 60 * 5);
    expect(again.d.s1.boss).toBe('done'); // no second fight
  });
});

describe('STAGE 01 preset save: right after the boss (사용자 요청)', () => {
  it('starts at the hangar checkpoint with the boss beaten, no opening, no hints; the interrogation and data room follow', () => {
    const preset = postBossSave();
    const storage = new MemoryStorage();
    writeRaidSave(storage, preset);
    expect(loadRaidSave(storage)).toEqual(preset); // survives the real loader unchanged
    expect(preset.abilities).toEqual(newRaidSave().abilities); // STAGE 01 unlocks nothing
    expect(preset.stage01.beacons).toEqual(['office', 'production', 'warehouse', 'power', 'preBoss', 'postBoss']);
    expect(preset.stage01.clearedZones.sort()).toEqual(['officeRoom', 'warehouseArena']);
    expect(preset.stage01.chiefDead).toBe(false);

    const w = new GameWorld(undefined, buildLabStage());
    const d = new RaidDirector(w, loadRaidSave(storage)!, { save: (x) => writeRaidSave(storage, x), finish: () => {} });
    const r: Run = { w, d, storage, lines: [], finished: [] };
    for (let i = 0; i < 60; i++) step(r, [], [], i);
    expect(d.cutscene).toBe(false);
    expect(w.zone.id).toBe('hangar');
    expect(w.player.cx).toBeGreaterThan(T(1200)); // the postBoss beacon
    expect(d.s1.boss).toBe('done');
    expect(boss(r).down).toBe(true);
    expect(w.gimmicks.door('hangarR')!.open).toBe(true);
    expect(d.hintView).toBeNull();
    expect(chief(r).down).toBe(false);
    walkTo(r, T(S1.executive.x0 + 4));
    expect(d.s1.interrogated).toBe(true);
    expect(until(r, () => !d.cutscene, 60 * 40)).toBeGreaterThanOrEqual(0);
    expect(w.zone.id).toBe('dataroom');
    expect(loadRaidSave(storage)!.stage01.chiefDead).toBe(true);
  });
});

describe('STAGE 01 story: chief, data room, ending', () => {
  const afterBoss = { beacon: 'postBoss', beacons: ['preBoss', 'postBoss'], bossDefeated: true };

  it('interrogation: exact lines, the chief falls, the data door opens, control returns in the data room', () => {
    const r = resume('hangar', afterBoss);
    walkTo(r, T(S1.executive.x0 + 4));
    expect(r.d.s1.interrogated).toBe(true);
    expect(until(r, () => !r.d.cutscene, 60 * 40)).toBeGreaterThanOrEqual(0);
    expect(r.lines).toEqual([INTERROGATION.widow, INTERROGATION.chief1, INTERROGATION.chief2]);
    expect(chief(r).down).toBe(true);
    expect(chief(r).scriptPose).toBe('dead');
    expect(r.w.gimmicks.door('dataDoor')!.open).toBe(true);
    expect(r.w.zone.id).toBe('dataroom');
    expect(r.w.player.scriptSpeedMul).toBe(1);
    expect(loadRaidSave(r.storage)!.stage01.chiefDead).toBe(true);
    // a continue never plays it again
    const again = resume('dataroom', loadRaidSave(r.storage)!.stage01);
    for (let i = 0; i < 120; i++) step(again, [], [], i);
    expect(again.d.cutscene).toBe(false);
    expect(chief(again).down).toBe(true);
  });

  it('interrogation: slow walk to the chief, the grab is Widow\'s own near arm on his collar (IK), released before the fall', () => {
    const r = resume('hangar', afterBoss);
    walkTo(r, T(S1.executive.x0 + 4));
    expect(r.d.s1.interrogated).toBe(true);
    let slowWalk = 0, normalWalk = 0, grabbed = 0, snapped = 0, maxReachErr = 0, heldWhileFallen = 0;
    const floor = chief(r).feetY;
    const p = r.w.player;
    until(r, () => {
      const c = chief(r), u = p.scriptUpper;
      if (p.scriptSpeedMul < 1 && Math.abs(p.vel.x) > 1) {
        // to the chief: the slow walk clip; after the kill, to the data room: the normal movement clip
        if (c.scriptPose === 'dead') { expect(p.scriptSlowWalk).toBe(false); normalWalk++; } else { expect(p.scriptSlowWalk).toBe(true); slowWalk++; }
      }
      if (c.scriptPose === 'grabbed' || c.scriptPose === 'snap') {
        expect(u, c.scriptPose).not.toBeNull();
        expect(u!.ikArm).toBe('near');
        // the hand target sits on the chief's collar: in front of his body, at about his neck
        maxReachErr = Math.max(maxReachErr, Math.abs(u!.ik!.x - (c.cx + c.facing * 9)), Math.abs(u!.ik!.y - (c.feetY - 66 - c.scriptLift)));
        if (u!.clip === 'grabCollar') grabbed++;
        if (u!.clip === 'grabSnap') { snapped++; expect(c.scriptLift).toBeGreaterThan(CHIEF_LIFT - 1); expect(c.feetY).toBeCloseTo(floor, 2); }
      }
      if ((c.scriptPose === 'fall' || c.scriptPose === 'dead') && u) heldWhileFallen++;
      return !r.d.cutscene;
    }, 60 * 40);
    expect(slowWalk).toBeGreaterThan(30);
    expect(normalWalk).toBeGreaterThan(30);
    expect(p.scriptSlowWalk).toBe(false);
    expect(grabbed).toBeGreaterThan(30);
    expect(snapped).toBeGreaterThan(5);
    expect(maxReachErr).toBeLessThanOrEqual(3);
    expect(heldWhileFallen).toBe(0);
    expect(chief(r).scriptLift).toBe(0); // back on the floor
    expect(p.scriptUpper).toBeNull();
  });

  it('terminals (any order) → ending lines → STAGE CLEAR → next-stage placeholder; saved once each', () => {
    const r = resume('dataroom', { ...afterBoss, chiefDead: true, beacon: 'postBoss' });
    for (let i = 0; i < 60; i++) step(r, [], [], i);
    const order = ['term3', 'term1', 'term4', 'term2'];
    for (const id of order) {
      const x = r.d.point(id).x;
      until(r, () => Math.abs(r.w.player.cx - x) < 6, 60 * 10, [r.w.player.cx < x ? 'right' : 'left']);
      until(r, () => r.w.player.grounded && Math.abs(r.w.player.vel.x) < 1, 30);
      expect(r.d.s1.prompt, id).not.toBeNull();
      step(r, [], ['confirm']);
      expect(r.d.s1.doc).not.toBeNull();
      const x0 = r.w.player.cx;
      for (let i = 0; i < 60 * 8 && !r.d.s1.doc!.closable; i++) step(r, ['left'], [], 1); // movement is locked
      expect(r.w.player.cx).toBe(x0);
      if (id === 'term4') expect(r.d.s1.doc!.searched).toBe(5);
      step(r, [], ['confirm']);
      if (id !== 'term2') expect(r.d.s1.doc).toBeNull();
      step(r, [], [], 1);
      expect(r.w.player.vel.y, 'the close press does not leak into a jump').toBe(0);
    }
    expect(r.d.s1.endingStarted).toBe(true);
    // no walk back out (user request): she stays where she is until the clear screen
    const endX = r.w.player.cx;
    expect(until(r, () => { expect(Math.abs(r.w.player.cx - endX)).toBeLessThan(1); return !!r.d.s1.clear; }, 60 * 40)).toBeGreaterThanOrEqual(0);
    expect(r.lines.slice(-2)).toEqual([...ENDING_LINES]);
    const save = loadRaidSave(r.storage)!.stage01;
    expect(save.terminals.sort()).toEqual(TERMINALS.map((t) => t.id).sort());
    expect(save.investigationDone).toBe(true);
    expect(save.stageClear).toBe(true);
    for (let i = 0; i < 60 * 3; i++) step(r, [], i === 170 ? ['confirm'] : [], 1);
    expect(r.finished).toEqual(['stage02']);
  });

  it('quitting during the ending: the continue plays the ending again and still reaches the clear screen', () => {
    const r = resume('dataroom', { ...afterBoss, chiefDead: true, terminals: ['t1', 't2', 't3', 't4'], investigationDone: true });
    expect(until(r, () => !!r.d.s1.clear, 60 * 40)).toBeGreaterThanOrEqual(0);
    expect(r.lines).toEqual([...ENDING_LINES]);
  });

  it('old saves (no stage01 field) load with defaults', () => {
    const storage = new MemoryStorage();
    const s = newRaidSave() as Partial<RaidSave>;
    delete s.stage01;
    storage.setItem('wft.save.v2', JSON.stringify({ ...s, openingSeen: true }));
    const loaded = loadRaidSave(storage)!;
    expect(loaded.stage01.bossDefeated).toBe(false);
    expect(loaded.stage01.beacons).toEqual([]);
  });
});
