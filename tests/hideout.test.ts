import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { buildHideoutStage, H_FLOOR, H_TILE, HIDEOUT } from '../src/stages/HideoutStage';
import { StoryDirector } from '../src/story/StoryDirector';
import { TUTORIAL_STEPS } from '../src/story/Tutorial';
import { newSave, loadSave, writeSave, SAVE_KEY, type SaveData } from '../src/story/SaveData';
import { MemoryStorage } from '../src/config/Storage';
import { DialogueRunner } from '../src/story/Dialogue';
import { newGameUnlocks } from '../src/story/Abilities';
import { playerInsideTerrain } from './helpers';

const T = (t: number) => t * H_TILE;
const FLOOR_Y = T(H_FLOOR);
const tick = (w: GameWorld, held: Action[] = [], pressed: Action[] = []) => w.update(InputState.of({ held: [...held, ...pressed], pressed }));

/** Plain hideout world (no story), new-game unlocks, player at tile x. */
function hideout(tileX: number, feetY = FLOOR_Y): GameWorld {
  const w = new GameWorld(undefined, buildHideoutStage());
  w.abilities = newGameUnlocks();
  w.safeMode = true;
  w.player.placeAt(T(tileX), feetY);
  w.player.vel.set(0, 0);
  for (let i = 0; i < 5; i++) w.update();
  return w;
}

/** Run right, optionally dash before the edge, jump at the edge, optionally air-dash after the apex. Returns landing x/feet. */
function cross(w: GameWorld, edgeTile: number, opt: { dash: boolean; airDash: boolean }) {
  let dashed = false, jumped = false, airDashed = false;
  for (let i = 0; i < 300; i++) {
    const p = w.player;
    const press: Action[] = [];
    if (opt.dash && !dashed && p.cx > T(edgeTile) - 140) { press.push('dash'); dashed = true; }
    else if ((dashed || !opt.dash) && !jumped && p.cx > T(edgeTile) - 10) { press.push('jump'); jumped = true; }
    else if (jumped && opt.airDash && !airDashed && !p.grounded && p.vel.y > -60) { press.push('dash'); airDashed = true; }
    const holdC = (dashed && !jumped) || press.includes('jump') && opt.dash || airDashed;
    tick(w, ['right', ...(jumped ? ['jump' as const] : []), ...(holdC ? ['dash' as const] : [])], press);
    if (jumped && p.grounded && i > 5) break;
    if (w.safeReturns > 0) break;
  }
  return { x: w.player.cx, feet: w.player.feetY, returned: w.safeReturns > 0 };
}

describe('hideout layout (distances measured with the real controller)', () => {
  it('pit 1: a normal jump falls short (safe return), a dash jump clears it', () => {
    const a = cross(hideout(HIDEOUT.pit1.x0 - 8), HIDEOUT.pit1.x0, { dash: false, airDash: false });
    expect(a.returned).toBe(true);
    const b = cross(hideout(HIDEOUT.pit1.x0 - 14), HIDEOUT.pit1.x0, { dash: true, airDash: false });
    expect(b.returned).toBe(false);
    expect(b.feet).toBe(FLOOR_Y);
    expect(b.x).toBeGreaterThan(T(HIDEOUT.pit1.x1));
  });

  it('pit 2: a dash jump alone falls short, dash jump + air dash clears it', () => {
    const a = cross(hideout(HIDEOUT.pit2.x0 - 12), HIDEOUT.pit2.x0, { dash: true, airDash: false });
    expect(a.returned).toBe(true);
    const b = cross(hideout(HIDEOUT.pit2.x0 - 12), HIDEOUT.pit2.x0, { dash: true, airDash: true });
    expect(b.returned).toBe(false);
    expect(b.x).toBeGreaterThan(T(HIDEOUT.pit2.x1));
  });

  it('the jump block is reachable with a jump; the tower is not (only by climbing)', () => {
    const w = hideout(HIDEOUT.jumpBlock.x - 5);
    let onTop = false;
    for (let i = 0; i < 80; i++) {
      tick(w, ['right', 'jump'], i === 0 ? ['jump'] : []);
      if (w.player.grounded && w.player.feetY === FLOOR_Y - T(HIDEOUT.jumpBlock.h)) onTop = true;
    }
    expect(onTop).toBe(true);
    const t = hideout(HIDEOUT.tower.x - 2);
    let minFeet = Infinity;
    for (let i = 0; i < 80; i++) { tick(t, ['jump'], i === 0 ? ['jump'] : []); minFeet = Math.min(minFeet, t.player.feetY); }
    expect(minFeet).toBeGreaterThan(FLOOR_Y - T(HIDEOUT.tower.h));
  });

  it('falling into a pit returns to the last safe ground with no HP loss', () => {
    const w = hideout(HIDEOUT.pit1.x0 - 3);
    const hp = w.player.hp;
    for (let i = 0; i < 200 && w.safeReturns === 0; i++) tick(w, ['right']);
    expect(w.safeReturns).toBe(1);
    expect(w.player.hp).toBe(hp);
    expect(w.player.feetY).toBe(FLOOR_Y);
    expect(w.player.cx).toBeLessThan(T(HIDEOUT.pit1.x0));
    expect(playerInsideTerrain(w)).toBe(false);
  });
});

describe('ability locks (new game)', () => {
  it('V does nothing: no wire, no cooldown', () => {
    const w = hideout(20);
    tick(w, ['up'], ['wire']);
    for (let i = 0; i < 10; i++) tick(w);
    expect(w.thread.phase).toBe('idle');
    expect(w.thread.fired).toBe(0);
    expect(w.thread.cooldown).toBe(0);
  });

  it('holding X never charges the sword or the needle', () => {
    const w = hideout(20);
    for (const weapon of ['sword', 'needle']) {
      expect(w.combat.weapon).toBe(weapon);
      tick(w, ['attack'], ['attack']);
      for (let i = 0; i < 90; i++) { tick(w, ['attack']); expect(w.combat.charging).toBe(false); }
      for (let i = 0; i < 40; i++) tick(w);
      expect(w.combat.attack?.kind ?? 'none').not.toBe('charge');
      tick(w, [], ['nextWeapon']);
      for (let i = 0; i < 4; i++) tick(w);
    }
  });

  it('A/S cycle only sword and needle (the bind bomb is skipped)', () => {
    const w = hideout(20);
    const seen = new Set<string>();
    for (let i = 0; i < 6; i++) { tick(w, [], [i % 2 ? 'prevWeapon' : 'nextWeapon']); tick(w); seen.add(w.combat.weapon); }
    expect([...seen].sort()).toEqual(['needle', 'sword']);
    expect(w.combat.availableWeapons).toEqual(['sword', 'needle']);
  });

  it('everything unlocked (test map) keeps the old behaviour: V fires', () => {
    const w = new GameWorld();
    for (let i = 0; i < 5; i++) w.update();
    tick(w, ['up'], ['wire']);
    expect(w.thread.fired).toBe(1);
  });
});

describe('dialogue runner', () => {
  const line = (text: string) => ({ speakerId: 'widow', speakerName: '위도우', portraitId: 'widow', text });
  it('types, completes on Z, waits for Z, and blocks until the box has closed', () => {
    const d = new DialogueRunner();
    d.play([{ type: 'line', line: line('가나다라마바사아자차카타파하') }]);
    const z = InputState.of({ pressed: ['jump'] }), none = InputState.EMPTY;
    for (let i = 0; i < 20; i++) d.update(none); // enter animation + a few chars
    expect(d.phase).toBe('typing');
    expect(d.view.shown).toBeLessThan(14);
    d.update(z);
    expect(d.view.shown).toBe(14);
    expect(d.phase).toBe('waiting');
    d.update(none);
    d.update(InputState.of({ pressed: ['confirm'] })); // Enter works like Z
    expect(d.blocking).toBe(true);
    for (let i = 0; i < 30; i++) d.update(none);
    expect(d.running).toBe(false);
    expect(d.blocking).toBe(false);
  });

  it('same-speaker lines do not replay the enter animation', () => {
    const d = new DialogueRunner();
    d.play([{ type: 'line', line: line('하나') }, { type: 'line', line: line('둘') }]);
    const z = InputState.of({ pressed: ['jump'] }), none = InputState.EMPTY;
    for (let i = 0; i < 40; i++) d.update(none);
    d.update(z);
    d.update(none);
    expect(d.phase).not.toBe('enter');
    expect(d.view.text).toBe('둘');
  });

  it('the Z that ends the last line does not make the player jump', () => {
    const w = hideout(20);
    const s = newSave(); s.openingSeen = true; s.tutorialStep = 6; // step 7 starts with two lines
    const dir = new StoryDirector(w, s, { save: () => {}, finish: () => {} });
    for (let i = 0; i < 120 && !dir.dialogue.blocking; i++) tick(w);
    expect(dir.dialogue.blocking).toBe(true);
    let jumped = false;
    for (let i = 0; i < 600 && (dir.dialogue.blocking || dir.phase !== 'step'); i++) {
      tick(w, ['jump'], i % 7 === 0 ? ['jump'] : []);
      if (!w.player.grounded) jumped = true;
    }
    expect(dir.phase).toBe('step');
    for (let i = 0; i < 10; i++) { tick(w, ['jump']); if (!w.player.grounded) jumped = true; }
    expect(jumped).toBe(false);
  });
});

/** Press Z until the running dialogue is over. */
function skipDialogue(w: GameWorld, d: StoryDirector, max = 2400): void {
  for (let i = 0; i < max && d.dialogue.blocking; i++) tick(w, [], i % 5 === 0 ? ['jump'] : []);
}

function teleportTo(w: GameWorld, tileX: number, feetY = FLOOR_Y): void {
  w.respawnAt(T(tileX), feetY);
  for (let i = 0; i < 3; i++) tick(w);
}

/** Wait (idle) until the step advanced past `i` (check mark time included). */
function waitStep(w: GameWorld, d: StoryDirector, i: number, held: Action[] = []): void {
  for (let k = 0; k < 120 && d.stepIndex <= i; k++) tick(w, held);
}

describe('tutorial: all 15 steps with real actions, ending, save', () => {
  it('opening → 15 steps → ending → door → title → next stage', () => {
    const storage = new MemoryStorage();
    const saves: SaveData[] = [];
    let finished = '';
    const w = new GameWorld(undefined, buildHideoutStage());
    const d = new StoryDirector(w, newSave(), { save: (s) => { saves.push(s); writeSave(storage, s); }, finish: (n) => { finished = n; } });
    expect(d.phase).toBe('opening');
    expect(d.dialogue.view.fade).toBe(1);
    skipDialogue(w, d);
    expect(d.dialogue.linesShown).toBe(7);
    expect(d.phase).toBe('step');
    expect(d.stepIndex).toBe(0);
    for (let i = 0; i < 60; i++) tick(w);
    expect(w.cameraFocus).toBeNull(); // the cutscene camera has eased back to the player

    // 1 move left / right
    expect(d.stepIndex).toBe(0);
    for (let i = 0; i < 30; i++) tick(w, ['right']);
    for (let i = 0; i < 30; i++) tick(w, ['left']);
    waitStep(w, d, 0);
    expect(d.stepIndex).toBe(1);
    // 2 jump onto the crate stack
    teleportTo(w, HIDEOUT.jumpBlock.x - 5);
    for (let i = 0; i < 80 && d.phase === 'step'; i++) tick(w, ['right', 'jump'], i === 0 ? ['jump'] : []);
    waitStep(w, d, 1);
    expect(d.stepIndex).toBe(2);
    // 3 ground dash
    teleportTo(w, 88);
    tick(w, ['dash'], ['dash']);
    for (let i = 0; i < 10; i++) tick(w, ['dash']);
    waitStep(w, d, 2);
    expect(d.stepIndex).toBe(3);
    // 4 dash jump across pit 1
    teleportTo(w, HIDEOUT.pit1.x0 - 14);
    cross(w, HIDEOUT.pit1.x0, { dash: true, airDash: false });
    waitStep(w, d, 3);
    expect(d.stepIndex).toBe(4);
    // 5 dash jump + air dash across pit 2
    teleportTo(w, HIDEOUT.pit2.x0 - 12);
    cross(w, HIDEOUT.pit2.x0, { dash: true, airDash: true });
    waitStep(w, d, 4);
    expect(d.stepIndex).toBe(5);
    // 6 climb the tower (wall cling + ↑)
    teleportTo(w, HIDEOUT.tower.x - 1.5);
    tick(w, ['right', 'jump'], ['jump']);
    for (let i = 0; i < 400 && d.stepIndex === 5 && d.phase === 'step'; i++) tick(w, ['right', 'up']);
    waitStep(w, d, 5, ['right', 'up']);
    expect(d.stepIndex).toBe(6);
    // 7 (two lines first) sword hit
    skipDialogue(w, d);
    teleportTo(w, 196);
    w.player.facing = 1;
    tick(w, [], ['attack']);
    for (let i = 0; i < 30; i++) tick(w);
    waitStep(w, d, 6);
    expect(d.stepIndex).toBe(7);
    // 8 three-hit combo, all landing
    for (let k = 0; k < 6 && d.stepIndex === 7; k++) {
      for (let i = 0; i < 60; i++) tick(w, [], i % 4 === 0 ? ['attack'] : []);
      for (let i = 0; i < 30; i++) tick(w);
    }
    waitStep(w, d, 7);
    expect(d.stepIndex).toBe(8);
    // 9 walking slash
    teleportTo(w, 192);
    for (let i = 0; i < 90 && d.stepIndex === 8; i++) tick(w, ['right'], i % 20 === 5 ? ['attack'] : []);
    waitStep(w, d, 8);
    expect(d.stepIndex).toBe(9);
    // 10 dash slash
    for (let k = 0; k < 4 && d.stepIndex === 9; k++) {
      teleportTo(w, 204);
      w.player.facing = 1;
      tick(w, ['dash'], ['dash']);
      tick(w, ['dash']); tick(w, ['dash']);
      tick(w, ['dash'], ['attack']);
      for (let i = 0; i < 40; i++) tick(w);
    }
    waitStep(w, d, 9);
    expect(d.stepIndex).toBe(10);
    // 11 air spin on the high dummy
    for (let k = 0; k < 6 && d.stepIndex === 10; k++) {
      teleportTo(w, 230 - (k % 3));
      w.player.facing = 1;
      tick(w, ['jump'], ['jump']);
      for (let i = 0; i < 14; i++) tick(w, ['jump']);
      tick(w, ['jump'], ['attack']);
      for (let i = 0; i < 60; i++) tick(w);
    }
    waitStep(w, d, 10);
    expect(d.stepIndex).toBe(11);
    // 12 (two lines first) switch to the needle
    skipDialogue(w, d);
    tick(w, [], ['nextWeapon']);
    waitStep(w, d, 11);
    expect(d.stepIndex).toBe(12);
    expect(w.combat.weapon).toBe('needle');
    // 13 three needle hits on the far dummy on its low ledge
    teleportTo(w, HIDEOUT.farLedge.x - 14);
    w.player.facing = 1;
    for (let i = 0; i < 400 && d.stepIndex === 12; i++) tick(w, [], i % 30 === 0 ? ['attack'] : []); // from the floor, 14 tiles away
    waitStep(w, d, 12);
    expect(d.stepIndex).toBe(13);
    // 14 dash needle hit
    for (let k = 0; k < 4 && d.stepIndex === 13; k++) {
      teleportTo(w, 268);
      w.player.facing = 1;
      tick(w, ['dash'], ['dash']);
      tick(w, ['dash']);
      tick(w, ['dash'], ['attack']);
      for (let i = 0; i < 60; i++) tick(w);
    }
    waitStep(w, d, 13);
    expect(d.stepIndex).toBe(14);
    // 15 combined: needle dash hit (needle + dash), then a sword hit
    teleportTo(w, 328);
    w.player.facing = 1;
    tick(w, ['dash'], ['dash']); tick(w, ['dash']); tick(w, ['dash'], ['attack']);
    for (let i = 0; i < 60; i++) tick(w);
    tick(w, [], ['prevWeapon']);
    for (let k = 0; k < 4 && d.stepIndex === 14; k++) {
      teleportTo(w, 342);
      w.player.facing = 1;
      tick(w, [], ['attack']);
      for (let i = 0; i < 40; i++) tick(w);
    }
    waitStep(w, d, 14);
    expect(d.stepIndex).toBe(15);
    expect(saves.at(-1)!.tutorialStep).toBe(15);

    // ending talk → objective → door talk → walk out → fade → title
    expect(d.phase).toBe('endingTalk');
    skipDialogue(w, d);
    expect(d.phase).toBe('toDoor');
    expect(d.objective).toBe('출구로 이동');
    expect(loadSave(storage)!.tutorialDone).toBe(true);
    teleportTo(w, HIDEOUT.door - 10);
    for (let i = 0; i < 200 && d.phase === 'toDoor'; i++) tick(w, ['right']);
    expect(d.phase).toBe('doorTalk');
    skipDialogue(w, d);
    for (let i = 0; i < 400 && d.phase !== 'title'; i++) tick(w);
    expect(d.phase).toBe('title');
    for (let i = 0; i < 400 && !finished; i++) tick(w);
    expect(finished).toBe('raid4');
    expect(loadSave(storage)!.stage).toBe('raid4');
    expect(playerInsideTerrain(w)).toBe(false);
    // the abilities were never unlocked by the tutorial
    expect(loadSave(storage)!.abilities).toEqual(newGameUnlocks());
  }, 30000);

  it('a step is not completed by an action done before it started', () => {
    const w = new GameWorld(undefined, buildHideoutStage());
    const s = newSave(); s.openingSeen = true; s.tutorialStep = 7; // combo step
    const d = new StoryDirector(w, s, { save: () => {}, finish: () => {} });
    for (let i = 0; i < 60; i++) tick(w);
    expect(d.phase).toBe('step');
    expect(d.stepIndex).toBe(7);
    // single sword hit does not complete the combo step
    teleportTo(w, 196);
    w.player.facing = 1;
    tick(w, [], ['attack']);
    for (let i = 0; i < 40; i++) tick(w);
    expect(d.stepIndex).toBe(7);
  });

  it('has exactly 15 steps with titles and key caps', () => {
    expect(TUTORIAL_STEPS).toHaveLength(15);
    for (const s of TUTORIAL_STEPS) { expect(s.title.length).toBeGreaterThan(0); expect(s.keys.length).toBeGreaterThan(0); }
  });
});

describe('save data', () => {
  it('round-trips and ignores corrupt data', () => {
    const st = new MemoryStorage();
    expect(loadSave(st)).toBeNull();
    const s = newSave(); s.tutorialStep = 9; s.abilities.wire = true;
    writeSave(st, s);
    expect(loadSave(st)).toEqual(s);
    st.setItem(SAVE_KEY, '{bad json');
    expect(loadSave(st)).toBeNull();
    st.setItem(SAVE_KEY, JSON.stringify({ version: 1, tutorialStep: -3, abilities: { wire: 'yes' } }));
    const l = loadSave(st)!;
    expect(l.tutorialStep).toBe(0);
    expect(l.abilities.wire).toBe(false);
  });

  it('continuing from a saved step skips the opening and starts there', () => {
    const w = new GameWorld(undefined, buildHideoutStage());
    const s = newSave(); s.openingSeen = true; s.tutorialStep = 4;
    const d = new StoryDirector(w, s, { save: () => {}, finish: () => {} });
    for (let i = 0; i < 80; i++) tick(w);
    expect(d.phase).toBe('step');
    expect(d.stepIndex).toBe(4);
    expect(w.zone.id).toBe('dash');
  });
});
