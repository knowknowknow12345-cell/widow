/** Logic-side visual effect records. Renderers draw them; nothing here touches the DOM. */
export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number;
  color: string; size: number; gravity: number;
  /** Air bubble (STAGE 02): drawn as a small ring, gone where the water ends (gimmicks/Water). */
  bubble?: boolean;
}
export interface FloatText { x: number; y: number; vy: number; life: number; text: string; color: string }
/** Pose snapshot of the player (no collision, no hurtbox: pure visuals). */
export interface AfterImage { x: number; y: number; facing: number; life: number; maxLife: number; pose: unknown; color: string }
export interface Slash {
  x: number; y: number;
  /** arc start/end in degrees (0 = forward, -90 = up), mirrored by facing */
  from: number; to: number;
  radius: number; width: number;
  life: number; maxLife: number; color: string; facing: number;
  /** follow this entity (player) so the arc stays attached while moving */
  follow?: boolean;
}
export interface Ring { x: number; y: number; r: number; maxR: number; life: number; maxLife: number; color: string }
export interface ThreadGhost {
  ax: number; ay: number; bx: number; by: number; life: number; maxLife: number; snap: boolean;
}

/**
 * Frame-based sprite effect (sword slashes, charge shockwave). Plays frames 1..frames once at
 * `fps` (Tuning.slashFxFps, default 60 = one frame per fixed tick) and is removed after the last.
 * Hitstop freezes it with the rest of gameplay (Effects.update is not called then).
 */
export interface SpriteFx {
  kind: string;
  /** World anchor point (see config/SlashFx: canvas `anchor` goes here). */
  x: number; y: number;
  /** While `followTicks` > 0 the anchor is player feet centre + (ox, oy) each tick (renderer: interpolated). */
  ox: number; oy: number;
  followTicks: number;
  facing: number;
  scale: number;
  flipY: boolean;
  /** Turned about the anchor (degrees, + = the front end down; mirrored with facing). */
  tilt?: number;
  /** Canvas point (fraction) placed on the anchor; default: the kind's SLASH_FX anchor. */
  anchor?: [number, number];
  /** Seconds played; frame index = floor(elapsed * fps). */
  elapsed: number;
  fps: number;
  frames: number;
  /** 'playerSword' slashes replace each other; 'world' ones (shockwave) stay where they started; 'playerSpin' = wire spin slash (ThreadController). */
  group: 'playerSword' | 'world' | 'playerSpin';
  /** Attack instance that spawned it (CombatController.attacksStarted). */
  attackId: number;
  /** One-shot callback when the frame index reaches `onFrame.frame` (0-based); runs once even if frames are skipped. */
  onFrame?: { frame: number; fired: boolean; run: (fx: SpriteFx) => void };
  /** Thrusts and the gun's line: length in world px (the picture ends there). */
  reach?: number;
  /** Skip the advance of the tick it was spawned on (frame 1 is shown first). */
  fresh: boolean;
}
/** Pink cut left on the floor by the charged sword: bright -> dark -> gone (no hitbox, no terrain change). */
export interface GroundMark { x: number; y: number; w: number; life: number; maxLife: number }

/** Particles alive at once: of more than this the oldest go (many shots landing together, 최종보스 명세 27). */
export const PARTICLE_MAX = 640;

export class Effects {
  sprites: SpriteFx[] = [];
  groundMarks: GroundMark[] = [];
  /** Player feet centre, set by GameWorld before update (anchor of following sprite effects). */
  followX = 0;
  followY = 0;
  particles: Particle[] = [];
  texts: FloatText[] = [];
  afterImages: AfterImage[] = [];
  slashes: Slash[] = [];
  rings: Ring[] = [];
  threadGhosts: ThreadGhost[] = [];
  private seed = 7;

  rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  burst(x: number, y: number, count: number, color: string, speed = 120, life = 0.4, gravity = 300, size = 2): void {
    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2;
      const s = speed * (0.3 + this.rand() * 0.7);
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, maxLife: life, color, size, gravity });
    }
  }

  dust(x: number, y: number, dir: number, count = 4): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (this.rand() - 0.5) * 12, y, vx: -dir * (25 + this.rand() * 65), vy: -12 - this.rand() * 40,
        life: 0.32, maxLife: 0.32, color: '#8a8598', size: this.rand() < 0.4 ? 3 : 2, gravity: 50,
      });
    }
  }

  text(x: number, y: number, text: string, color = '#ffffff'): void {
    this.texts.push({ x, y, vy: -50, life: 0.8, text, color });
  }

  slash(x: number, y: number, from: number, to: number, radius: number, facing: number, width = 4, life = 0.14, color = '#ff4fa8', follow = false): void {
    this.slashes.push({ x, y, from, to, radius, width, life, maxLife: life, color, facing, follow });
  }

  /** Short pink cut mark at a hit point. */
  cut(x: number, y: number, angle: number, len = 24): void {
    this.slashes.push({ x, y, from: angle - 4, to: angle + 4, radius: len, width: 2, life: 0.12, maxLife: 0.12, color: '#ffffff', facing: 1 });
  }

  ring(x: number, y: number, maxR: number, life = 0.3, color = '#ff4fa8'): void {
    this.rings.push({ x, y, r: 0, maxR, life, maxLife: life, color });
  }

  threadGhost(ax: number, ay: number, bx: number, by: number, snap = false, life = 0.18): void {
    this.threadGhosts.push({ ax, ay, bx, by, life, maxLife: life, snap });
  }

  /** Spawn a sprite effect; a new 'playerSword' slash ends the previous ones at once (no stacking in combos). */
  sprite(fx: Omit<SpriteFx, 'elapsed' | 'fresh'>): SpriteFx {
    if (fx.group === 'playerSword' || fx.group === 'playerSpin') this.clearSprites(fx.group);
    // spawned by another sprite's frame event during update(): already in step, no skipped tick
    const s: SpriteFx = { ...fx, elapsed: 0, fresh: !this.updating };
    this.sprites.push(s);
    return s;
  }

  clearSprites(group: SpriteFx['group']): void {
    this.sprites = this.sprites.filter((s) => s.group !== group);
  }

  spriteFrame(s: SpriteFx): number {
    return Math.floor(s.elapsed * s.fps + 1e-6);
  }

  groundMark(x: number, y: number, w: number, life: number): void {
    this.groundMarks.push({ x, y, w, life, maxLife: life });
  }

  private updating = false;

  update(dt: number): void {
    this.updating = true;
    const list = this.sprites.slice();
    for (const s of list) {
      if (s.fresh) { s.fresh = false; continue; }
      s.elapsed += dt;
      if (s.followTicks > 0) {
        s.followTicks--;
        s.x = this.followX + s.ox;
        s.y = this.followY + s.oy;
      }
      const f = this.spriteFrame(s);
      if (s.onFrame && !s.onFrame.fired && f >= s.onFrame.frame) { s.onFrame.fired = true; s.onFrame.run(s); }
    }
    this.updating = false;
    this.sprites = this.sprites.filter((s) => this.spriteFrame(s) < s.frames);
    for (const m of this.groundMarks) m.life -= dt;
    this.groundMarks = this.groundMarks.filter((m) => m.life > 0);
    for (const p of this.particles) {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.particles.length > PARTICLE_MAX) this.particles.splice(0, this.particles.length - PARTICLE_MAX);
    for (const t of this.texts) { t.y += t.vy * dt; t.vy *= 0.92; t.life -= dt; }
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const a of this.afterImages) a.life -= dt;
    this.afterImages = this.afterImages.filter((a) => a.life > 0);
    for (const s of this.slashes) s.life -= dt;
    this.slashes = this.slashes.filter((s) => s.life > 0);
    for (const r of this.rings) { r.life -= dt; r.r = r.maxR * (1 - r.life / r.maxLife); }
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const g of this.threadGhosts) g.life -= dt;
    this.threadGhosts = this.threadGhosts.filter((g) => g.life > 0);
    if (this.particles.length > 600) this.particles.splice(0, this.particles.length - 600);
  }

  clear(): void {
    this.particles = []; this.texts = []; this.afterImages = []; this.slashes = []; this.rings = []; this.threadGhosts = [];
    this.sprites = []; this.groundMarks = [];
  }
}
