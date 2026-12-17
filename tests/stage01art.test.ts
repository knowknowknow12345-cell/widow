import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import people from '../assets/characters/stage01/people.json';
import defence from '../assets/characters/stage01/defence.json';
import rooms from '../assets/characters/stage01/rooms.json';
import { attackPose, celAt } from '../src/rendering/FacilityPeople';
import { ENEMY_ATTACKS, enemyHitRects } from '../src/enemies/EnemyAI';
import { Enemy } from '../src/enemies/Enemy';
import { makeWorld } from './helpers';
import { ZONE_DROP } from '../src/gimmicks/GimmickData';

describe('Seungsa native sprite and state contracts', () => {
  for (const s of [...Object.values(people), defence, rooms]) {
    it(s.src + ' fits its manifest without a partial last row', () => {
      const file = readFileSync('assets/characters/stage01/' + s.src);
      const width = file.readUInt32BE(16),
        height = file.readUInt32BE(20);
      expect(file.subarray(1, 4).toString()).toBe('PNG');
      expect(width).toBe(s.w * s.cols);
      expect(height % s.h).toBe(0);
      const indices =
        'clips' in s
          ? Object.values(s.clips).flatMap((c) => c.frames)
          : Object.values('parts' in s ? s.parts : s.rooms);
      expect(Math.min(...indices)).toBe(0);
      expect(Math.ceil((Math.max(...indices) + 1) / s.cols)).toBe(height / s.h);
    });
  }
  for (const actor of Object.values(people)) {
    it(actor.src + ' uses a foot pivot and valid holds, repeats and stops', () => {
      expect(actor.anchor[0]).toBe(actor.w / 2);
      expect(actor.mirror).toBe('feet');
      for (const clip of Object.values(actor.clips)) {
        let t = 0;
        expect(clip.ticks).toHaveLength(clip.frames.length);
        for (const [i, n] of clip.ticks.entries()) {
          expect(n).toBeGreaterThan(0);
          expect(celAt(clip, t)).toBe(clip.frames[i]);
          t += n;
          expect(celAt(clip, t - 1)).toBe(clip.frames[i]);
        }
        expect(celAt(clip, t)).toBe(clip.loop ? clip.frames[0] : clip.frames.at(-1));
      }
    });
  }
  for (const [kind, id] of [
    ['guard', 'guardSwing'],
    ['guardElite', 'guardEliteSwing'],
    ['guardRanged', 'guardShoot'],
  ] as const) {
    it(kind + ' honours the live attack, landing and facing clocks', () => {
      const w = makeWorld();
      const a = ENEMY_ATTACKS[id];
      const gun = kind === 'guardRanged';
      const clips = people[kind].clips;
      expect(clips.land.ticks.reduce((a, b) => a + b, 0)).toBe(ZONE_DROP.ready * 60);
      for (const dir of [1, -1] as const) {
        const e = new Enemy({ kind, x: 160, y: 400, facing: dir });
        const box = { ...e.box };
        e.attack = {
          id,
          frame: 0,
          dir,
          windup: a.windup,
          active: a.active,
          recovery: a.recovery,
          hitDone: new Set(),
        };
        for (let i = 0; i < a.windup + a.active + a.recovery; i++) {
          e.attack.frame = i;
          const [pose, t] = attackPose(e.attack, gun);
          const hit = enemyHitRects(e, w);
          expect(clips).toHaveProperty(pose);
          expect(pose === 'strike').toBe(hit.length > 0);
          expect(pose === 'fire' && t === 0).toBe(gun && i === a.windup);
          expect(pose === 'wind' || pose === 'aim').toBe(i < a.windup);
          if (hit.length) expect(Math.sign(hit[0].x + hit[0].w / 2 - e.cx)).toBe(dir);
        }
        expect(e.box).toEqual(box);
      }
    });
  }
});
