import type { GameWorld } from '../core/GameWorld';
import { StageRenderer } from './StageRenderer';
import { PAL } from './Palette';
import { VIEW_H, VIEW_W } from '../camera/Camera';
import { ThreadRenderer } from './ThreadRenderer';
import type { SocketName } from '../thread/ThreadTypes';
import { AnimationController, type AnimInput } from '../animation/AnimationController';
import { CharacterRenderer } from './CharacterRenderer';
import { EnemyRenderer } from './EnemyRenderer';
import { CombatRenderer } from './CombatRenderer';
import { DebugRenderer } from './DebugRenderer';
import { StealthRenderer } from './StealthRenderer';

/** Draws a GameWorld onto the 640x360 internal canvas. Reads state only. */
export class Renderer {
  private stageR: StageRenderer;
  private threadR: ThreadRenderer;
  readonly anim = new AnimationController();
  private charR = new CharacterRenderer();
  private lastTime = 0;
  private enemyR: EnemyRenderer;
  private combatR: CombatRenderer;
  private debugR: DebugRenderer;
  private stealthR: StealthRenderer;
  private frame = 0;
  /** Supplied by the combat layer (Phase 5). */
  upperProvider: (() => AnimInput['upper']) | null = null;

  constructor(private g: CanvasRenderingContext2D, private world: GameWorld) {
    g.imageSmoothingEnabled = false;
    this.stageR = new StageRenderer(world.stage);
    this.threadR = new ThreadRenderer(world);
    this.enemyR = new EnemyRenderer(world);
    this.combatR = new CombatRenderer(world);
    this.debugR = new DebugRenderer(world);
    this.stealthR = new StealthRenderer(world);
    this.upperProvider = () => world.combat.upperAnim();
  }

  render(alpha: number): void {
    const g = this.g, w = this.world, cam = w.camera;
    g.imageSmoothingEnabled = false;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const cx = cam.renderX(), cy = cam.renderY();
    this.stageR.drawBackground(g, cx, cy);
    g.save();
    g.translate(-cx, -cy);
    this.stageR.drawMarkers(g);
    this.stageR.drawTerrain(g, cx, cy);
    this.frame++;
    const pos = this.playerPos(alpha);
    const p = w.player;
    const feetY = pos.y + p.box.h / 2;
    this.updateAnimation(pos);
    this.enemyR.draw(g, this.frame);
    this.drawAfterImages();
    this.drawPlayer(pos);
    this.combatR.drawWeapon(g, this.anim, pos.x, feetY, this.frame);
    this.threadR.draw(g, (n) => this.anim.socketWorld(n, pos.x, feetY, p.facing), pos);
    this.stealthR.drawWorld(g, this.frame, this.anim.socketWorld('handR', pos.x, feetY, p.facing));
    this.combatR.drawProjectiles(g, this.frame);
    this.combatR.drawSlashes(g);
    this.drawParticles();
    this.combatR.drawTexts(g);
    this.debugR.draw(g);
    this.drawReticle();
    g.restore();
    this.stealthR.drawHud(g);
    this.drawHud();
  }

  private playerPos(alpha: number): { x: number; y: number } {
    const p = this.world.player;
    return {
      x: p.prevX + (p.box.x - p.prevX) * alpha + p.box.w / 2,
      y: p.prevY + (p.box.y - p.prevY) * alpha + p.box.h / 2,
    };
  }

  /** Crosshair at the mouse: pink = swing+wire reachable, pale = wire only, grey = no anchor. */
  private drawReticle(): void {
    const g = this.g, w = this.world;
    const aim = w.aim;
    const res = w.thread.findAnchor(w.tuning.wireRange);
    let color = 'rgba(200,200,200,0.5)';
    if (res.anchor) {
      const d = Math.hypot(res.anchor.x - w.player.cx, res.anchor.y - (w.player.cy - 6));
      color = d <= w.tuning.swingMaxLength ? PAL.thread : PAL.threadBright;
      g.fillStyle = color;
      g.fillRect(Math.round(res.anchor.x) - 1, Math.round(res.anchor.y) - 1, 2, 2);
    }
    const x = Math.round(aim.x), y = Math.round(aim.y);
    g.fillStyle = color;
    g.fillRect(x - 5, y, 3, 1); g.fillRect(x + 3, y, 3, 1);
    g.fillRect(x, y - 5, 1, 3); g.fillRect(x, y + 3, 1, 3);
  }

  private drawAfterImages(): void {
    const g = this.g;
    g.globalCompositeOperation = 'lighter';
    for (const a of this.world.fx.afterImages) {
      if (!a.pose) a.pose = this.charR.snapshot(); // capture the silhouette at spawn time
      g.globalAlpha = Math.max(0, a.life / 0.15) * 0.45;
      g.drawImage(a.pose as HTMLCanvasElement, Math.round(a.x) - CharacterRenderer.OX, Math.round(a.y) - CharacterRenderer.OY);
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  private drawParticles(): void {
    const g = this.g, fx = this.world.fx;
    for (const p of fx.particles) {
      g.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife * 1.5));
      g.fillStyle = p.color;
      g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    for (const r of fx.rings) {
      g.globalAlpha = r.life / r.maxLife;
      g.strokeStyle = r.color;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(Math.round(r.x), Math.round(r.y), r.r, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  private updateAnimation(pos: { x: number; y: number }): void {
    const now = performance.now() / 1000;
    let dt = this.lastTime ? Math.min(1 / 30, now - this.lastTime) : 1 / 60;
    this.lastTime = now;
    const w = this.world, p = w.player;
    if (w.time.paused || w.time.hitstopFrames > 0) dt = 0; // freeze poses during hitstop
    const a = w.thread.anchor;
    this.anim.update(dt, {
      move: p.move, facing: p.facing, feetX: pos.x, feetY: pos.y + p.box.h / 2, vx: p.vel.x, vy: p.vel.y,
      runSpeed: w.tuning.runSpeed, landFrames: p.landFrames, crouching: p.crouching,
      anchor: a ? { x: a.x, y: a.y } : null, threadSocket: w.thread.socket,
      upper: this.upperProvider ? this.upperProvider() : null,
    });
  }

  private drawPlayer(pos: { x: number; y: number }): void {
    const p = this.world.player;
    const feetY = pos.y + p.box.h / 2;
    const flash = p.hurtFrames > 0 && p.hurtFrames % 4 < 2;
    this.charR.paint(this.anim, pos.x, feetY, p.facing, { flash });
    const blink = p.invuln > 0 && !flash && Math.floor(p.invuln / 3) % 2 === 0;
    this.charR.blit(this.g, pos.x, feetY, blink ? 0.45 : 1);
  }

  private drawBossBar(g: CanvasRenderingContext2D): void {
    const boss = this.world.enemies.find((e) => e.def.boss);
    if (!boss || boss.down || !this.world.inBossArena()) return;
    const w = 300, x = (VIEW_W - w) / 2, y = VIEW_H - 18;
    g.fillStyle = 'rgba(10,6,18,0.8)'; g.fillRect(x - 4, y - 12, w + 8, 20);
    g.fillStyle = '#2a1840'; g.fillRect(x, y, w, 5);
    g.fillStyle = boss.stagger > 0 ? '#ffe27a' : '#9a6aff';
    g.fillRect(x, y, Math.round(w * Math.max(0, boss.hp) / boss.def.hp), 5);
    g.fillStyle = PAL.ui; g.textAlign = 'left'; g.font = '8px monospace';
    g.fillText(boss.def.name, x, y - 3);
  }

  private drawHud(): void {
    const g = this.g, p = this.world.player, t = this.world.tuning;
    g.fillStyle = 'rgba(10,6,18,0.7)';
    g.fillRect(6, 6, 108, 22);
    g.fillStyle = '#3a1020'; g.fillRect(10, 10, 100, 6);
    g.fillStyle = '#ff5a7a'; g.fillRect(10, 10, Math.round(100 * Math.max(0, p.hp) / t.maxHp), 6);
    g.fillStyle = '#20103a'; g.fillRect(10, 19, 100, 5);
    g.fillStyle = PAL.thread; g.fillRect(10, 19, Math.round(100 * Math.max(0, p.mp) / t.maxMp), 5);
    g.font = '8px monospace';
    g.textAlign = 'right';
    g.fillStyle = PAL.ui;
    g.fillText(this.world.zone.name, VIEW_W - 6, 12);
    // weapon
    const c = this.world.combat;
    g.textAlign = 'left';
    const names = { whip: '1 채찍', spear: '2 창', needle: '3 바늘' } as const;
    let x = 10;
    for (const k of ['whip', 'spear', 'needle'] as const) {
      g.fillStyle = c.weapon === k ? PAL.thread : 'rgba(233,227,245,0.4)';
      g.fillText(names[k], x, 38);
      x += 38;
    }
    const flags = [this.world.flags.god ? '무적' : '', this.world.flags.infiniteMp ? '무한MP' : ''].filter(Boolean).join(' ');
    if (flags) { g.fillStyle = '#ffe27a'; g.fillText(flags, 120, 14); }
    this.drawBossBar(g);
    if (this.world.time.paused) {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(0, 0, VIEW_W, VIEW_H);
      g.textAlign = 'center';
      g.fillStyle = '#fff';
      g.font = '16px monospace';
      g.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    }
  }
}
