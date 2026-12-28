import { describe, expect, it } from 'vitest';
import type { GameWorld } from '../src/core/GameWorld';
import { makeWorld, run, step, until } from './helpers';

/** No invulnerability during a sword attack, except the spin at the end of a wire (사용자 요청). */
const START: Record<string, (w: GameWorld) => void> = {
  'standing cut': (w) => step(w, [], ['attack']),
  'walking cut': (w) => step(w, ['right'], ['attack']),
  'air spin': (w) => { step(w, ['jump'], ['jump']); run(w, 8, ['jump']); step(w, ['jump'], ['attack']); },
  'dash cut': (w) => { step(w, ['right'], ['dash']); run(w, 2, ['right', 'dash']); step(w, ['right', 'dash'], ['attack']); },
  'charged cut': (w) => { step(w, [], ['attack']); run(w, w.combat.chargeMax + 40, ['attack']); step(w, [], [], ['attack']); run(w, 1); },
  'wall cut': (w) => { step(w, ['right', 'jump'], ['jump']); until(w, () => w.player.move === 'wallCling', 80, ['right', 'jump']); step(w, [], ['attack']); },
};

describe('sword attacks give no invulnerability', () => {
  for (const [name, go] of Object.entries(START)) {
    it(`${name}: the time left from an earlier hit does not protect her on any tick of it`, () => {
      const w = makeWorld(name === 'wall cut' ? [{ x: 226, y: 0, w: 20, h: 400 }] : []);
      go(w);
      expect(w.combat.state).toBe('attack');
      expect(w.combat.attack!.weapon).toBe('sword');
      w.player.invuln = 600;
      let ticks = 0;
      while (w.combat.state === 'attack' && ticks < 200) { expect(w.player.invulnerable, `tick ${ticks}`).toBe(false); run(w, 1); ticks++; }
      expect(ticks).toBeGreaterThan(5);
      expect(w.player.invulnerable).toBe(true); // what is left of it holds again afterwards
      go(w);
      w.player.hp = 100;
      expect(w.combatSys.hurtPlayer(20, w.player.cx + 30)).toBe('hit');
      expect(w.player.hp).toBe(80);
      expect(w.player.invulnerable).toBe(true); // hit: the usual time, she no longer cuts
    });
  }

  it('without a sword attack the time after a hit is as it was, also with the needle', () => {
    const w = makeWorld();
    w.combatSys.hurtPlayer(20, w.player.cx + 30);
    run(w, 20);
    expect(w.combatSys.hurtPlayer(20, w.player.cx + 30)).toBe('ignored');
    step(w, [], ['nextWeapon']);
    step(w, [], ['attack']);
    expect(w.combat.state).toBe('attack');
    expect(w.combatSys.hurtPlayer(20, w.player.cx + 30)).toBe('ignored');
  });

  it('the spin at the end of a wire keeps its own', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 420, y: 400 }]);
    w.flags.aiStop = true;
    step(w, ['right', 'wire'], ['wire']);
    expect(until(w, () => w.thread.phase === 'spin', 60)).toBeGreaterThan(0);
    expect(w.player.invulnerable).toBe(true);
    expect(w.combatSys.hurtPlayer(20, w.player.cx + 30)).toBe('ignored');
  });
});
