import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import people from '../assets/characters/stage02/people.json';
import { celAt } from '../src/rendering/FacilityPeople';
import { portAngle, portAttackPose, portRole, type PortRole } from '../src/rendering/PortPeople';
import { ENEMY_ATTACKS, enemyHitRects } from '../src/enemies/EnemyAI';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { Enemy } from '../src/enemies/Enemy';
import { SEVER_PARTS, severLayout } from '../src/enemies/Sever';
import { RIFLE } from '../src/enemies/PortAI';
import { buildCheonhangStage } from '../src/stages/CheonhangStage';
import { HARBOR_SOUNDS } from '../src/audio/HarborSounds';
import { ATTR_SOUNDS } from '../src/audio/AttrSounds';
import { BIOLAB_SOUNDS } from '../src/audio/BiolabSounds';
import { FOUNDRY_SOUNDS } from '../src/audio/FoundrySounds';
import { makeWorld, run } from './helpers';

const ROLES = Object.keys(people) as PortRole[];

describe('harbour soldiers: sheets (명세 21)', () => {
  for (const role of ROLES) {
    const s = people[role];
    it(role + ' fits its sheet; clips hold, repeat and stop', () => {
      const file = readFileSync('assets/characters/stage02/' + s.src), width = file.readUInt32BE(16), height = file.readUInt32BE(20);
      expect(width).toBe(s.w * s.cols);
      expect(height % s.h).toBe(0);
      const cels = [...Object.values(s.clips).flatMap((c) => c.frames), ...Object.values(s.parts).map((p) => p.cel)];
      expect(Math.min(...cels)).toBe(0);
      expect(Math.ceil((Math.max(...cels) + 1) / s.cols)).toBe(height / s.h);
      expect(s.anchor[0]).toBe(s.w / 2); // mirrored about the feet
      for (const clip of Object.values(s.clips)) {
        expect(clip.ticks).toHaveLength(clip.frames.length);
        const len = clip.ticks.reduce((a, b) => a + b, 0);
        expect(celAt(clip, 0)).toBe(clip.frames[0]);
        expect(celAt(clip, len)).toBe(clip.loop ? clip.frames[0] : clip.frames.at(-1));
      }
      for (const k of ['idle', 'walk', 'run', 'turn', 'hit', 'knock', 'fall', 'dead']) expect(s.clips).toHaveProperty(k);
    });
  }

  it('every soldier of the stage has a sheet of its own, the divers too', () => {
    const used = new Set(buildCheonhangStage().enemies.filter((e) => !ENEMY_DEFS[e.kind].boss).map((e) => portRole(new Enemy(e))));
    expect([...used].sort()).toEqual([...ROLES].sort());
  });

  it('a blade leaves the six parts of that very soldier', () => {
    for (const role of ROLES) {
      if (role !== 'portDiver') expect(severLayout(ENEMY_DEFS[role])).toBe(role);
      expect(SEVER_PARTS[role].map((p) => p.name).sort()).toEqual(['armB', 'armF', 'head', 'legB', 'legF', 'torso']);
      for (const p of SEVER_PARTS[role]) { expect(p.x1).toBeGreaterThan(p.x0); expect(p.y1).toBeGreaterThan(p.y0); }
    }
  });
});

describe('harbour soldiers: the picture follows the attack (명세 22–25)', () => {
  it('the baton strikes on exactly the ticks that hurt', () => {
    const w = makeWorld(), a = ENEMY_ATTACKS.portBaton;
    for (const dir of [1, -1] as const) {
      const e = new Enemy({ kind: 'portMelee', x: 160, y: 400, facing: dir });
      e.attack = { id: 'portBaton', frame: 0, dir, windup: a.windup, active: a.active, recovery: a.recovery, hitDone: new Set() };
      for (let i = 0; i < a.windup + a.active + a.recovery; i++) {
        e.attack.frame = i;
        const [pose] = portAttackPose('portMelee', e.attack, 0);
        expect(people.portMelee.clips).toHaveProperty(pose);
        expect(pose === 'strike').toBe(enemyHitRects(e, w).length > 0);
      }
    }
  });

  for (const [role, kind] of [['portRifle', 'bullet'], ['portShotgun', 'pellet'], ['portBomber', 'grenade']] as const) {
    it(role + ': raised first, the shot leaves on the first tick of its fire cel, then the reload', () => {
      const w = makeWorld([], [{ kind: role, x: 330, y: 400, facing: -1 }]), e = w.enemyMgr.list[0];
      const seen: string[] = [];
      let before = 0, shots = 0;
      for (let i = 0; i < 400; i++) {
        w.player.hp = 100;
        run(w, 1);
        const n = w.combatSys.projectiles.filter((p) => p.kind === kind).length;
        if (e.attack) {
          const [pose, t] = portAttackPose(role, e.attack, 0), name = pose.split('@')[0];
          expect(people[role].clips).toHaveProperty(pose);
          if (seen.at(-1) !== name) seen.push(name);
          if (n > before) { shots++; expect(name).toBe(role === 'portBomber' ? 'throw' : 'fire'); if (role !== 'portBomber') expect(t).toBe(0); }
        }
        before = n;
        if (shots && !e.attack) break;
      }
      expect(shots).toBe(role === 'portRifle' ? RIFLE.rounds : 1);
      const first = seen.slice(0, seen.indexOf('reload') + 1);
      if (role === 'portBomber') expect(first).toEqual(['ready', 'throw', 'reload']);
      else { expect(first[0]).toBe('raise'); expect(first[1]).toBe('aim'); expect(first).toContain('fire'); expect(first.at(-1)).toBe('reload'); }
    });
  }

  it('guns are drawn at the nearest of their angles, whichever way they face', () => {
    expect(portAngle(100, 0, 1)).toBe(0);
    expect(portAngle(-100, 0, -1)).toBe(0);
    expect(portAngle(-100, -100, -1)).toBe(-40);
    expect(portAngle(10, 200, 1)).toBe(60);
  });
});

describe('STAGE 02 sounds (명세 41)', () => {
  it('every sound any part of the game asks for exists', () => {
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(dir + '/' + f).isDirectory() ? files(dir + '/' + f) : f.endsWith('.ts') ? [dir + '/' + f] : []));
    const known = new Set([...readFileSync('src/audio/Sfx.ts', 'utf8').matchAll(/case '(\w+)'/g)].map((m) => m[1]).concat(Object.keys(HARBOR_SOUNDS), Object.keys(FOUNDRY_SOUNDS), Object.keys(ATTR_SOUNDS), Object.keys(BIOLAB_SOUNDS)));
    const asked = new Set<string>();
    for (const f of files('src')) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/(?:sounds\.push|this\.hear|this\.sound|sfx\.play)\(([^;]*?)\)/g)) for (const q of m[1].matchAll(/'(\w+)'/g)) if (!/^(portThrow|fall|warn)$/.test(q[1])) asked.add(q[1]);
    }
    const stage = buildCheonhangStage();
    for (const z of stage.zones) for (const id of [z.bgm, z.ambience]) if (id) asked.add(id);
    expect([...asked].filter((id) => !known.has(id))).toEqual([]);
    for (const id of ['containerWarn', 'containerHit', 'rifleShot', 'shotgunShot', 'bombThrow', 'bombBlast', 'waterIn', 'waterOut', 'bubble', 'airAlarm', 'drain', 'wireUnlock']) expect(asked).toContain(id);
  });
});
