import { Stage04Director } from '../story/Stage04Director';
import { drawSpecialGauges } from './SpecialGauge';
import { drawAbsorbThread, drawFieldRing, drawFieldScreen, drawHeld, drawResidue, drawTechnique, warpAround } from './TechniqueRenderer';
import { MemoryDirector } from '../story/MemoryDirector';
import { MemoryRenderer, drawMemoryWorld } from './MemoryRenderer';
import type { GameWorld } from '../core/GameWorld';
import { StageRenderer } from './StageRenderer';
import { PAL } from './Palette';
import { VIEW_H, VIEW_W, snapView } from '../camera/Camera';
import { ThreadRenderer } from './ThreadRenderer';
import { CharacterRig } from '../animation/CharacterRig';
import { ATTACKS, WEAPON_LABELS, WEAPON_MOVES } from '../combat/AttackData';
import { ACTION_LABELS } from '../core/Actions';
import { AnimationController, type AnimInput } from '../animation/AnimationController';
import { WIRE_ORIGIN_UP, wireDirection } from '../thread/ThreadController';
import { MotionInspector } from './MotionInspector';
import { SURFACE_STATES, isCeilingMove, isWallMove } from '../player/PlayerState';
import { CharacterRenderer } from './CharacterRenderer';
import { EnemyRenderer } from './EnemyRenderer';
import { CombatRenderer, preloadSlashFx } from './CombatRenderer';
import { ThreadSwordRenderer } from './ThreadSwordRenderer';
import { drawPauseMenu } from './PauseRenderer';
import { preloadWeaponIcons } from './WeaponIcons';
import type { PauseMenu } from '../story/PauseMenu';
import { preloadHeldWeapons } from './HeldWeapons';
import { drawStraightFx, preloadStraightFx } from './StraightFx';
import { DebugRenderer } from './DebugRenderer';
import { StealthRenderer } from './StealthRenderer';
import { SCANNER } from '../config/AtParts';
import { drawDrops } from './DropRenderer';
import { AT_ITEM } from '../gimmicks/GimmickData';
import { ACQUIRE } from '../story/AcquireText';
import { drawAbsorb, drawPartIcon } from './PartIcons';
import { HideoutRenderer } from './HideoutRenderer';
import { HideoutDirector } from '../story/HideoutDirector';
import { drawCallWorld } from './CallRenderer';
import { drawBasePrompt } from './HideoutUiRenderer';
import { StoryRenderer } from './StoryRenderer';
import { StoryDirector } from '../story/StoryDirector';
import { RaidDirector } from '../story/RaidDirector';
import { LabRenderer } from './LabRenderer';
import { CheonhangRenderer } from './CheonhangRenderer';
import { GimmickRenderer } from './GimmickRenderer';
import { Stage01UiRenderer } from './Stage01UiRenderer';
import { AirGauge } from './AirGauge';
import { Stage02Director } from '../story/Stage02Director';
import { Stage03Director } from '../story/Stage03Director';
import { isRouteDirector, type RouteDirector } from '../story/RouteDirectors';
import { GUARD_LIT } from '../combat/CombatSystem';
import { drawLabOpening } from './biolab/OpeningRooms';
import { drawCarapace, drawPhantom } from './DefencePartsFx';
import { BiolabRenderer } from './BiolabRenderer';
import { FoundryRenderer } from './FoundryRenderer';
import { drawHandThread, drawStage02World } from './Stage02UiRenderer';

/** Draws a GameWorld onto the 640x360 internal canvas. Reads state only. */
export class Renderer {
  private stageR: MemoryRenderer | StageRenderer | HideoutRenderer | LabRenderer | CheonhangRenderer | FoundryRenderer | BiolabRenderer;
  readonly storyR: StoryRenderer;
  private threadR: ThreadRenderer;
  readonly anim = new AnimationController();
  /** 조립 검증 모드 result text: differing px / original px (read-only for the debug panel). */
  assemblyDiff(): string {
    const a = this.charR.assembly;
    return a.diff < 0 ? '-' : `${a.diff}px / ${a.total}px`;
  }
  private charR = new CharacterRenderer();
  private lastTime = 0;
  private enemyR: EnemyRenderer;
  private combatR: CombatRenderer;
  private swordR: ThreadSwordRenderer;
  private debugR: DebugRenderer;
  /** 모션 검수 overlays (debug panel: 캐릭터 애니메이션 · 모션 검수) */
  readonly inspector: MotionInspector;
  private stealthR: StealthRenderer;
  private gimmickR: GimmickRenderer;
  private s1Ui: Stage01UiRenderer;
  private air = new AirGauge();
  private frame = 0;
  /** Bottom-line key guide (toggled from the debug panel). */
  showKeyGuide = true;
  /** Supplied by the combat layer (Phase 5). */
  upperProvider: (() => AnimInput['upper']) | null = null;

  /**
   * @param ui hi-res overlay (Screen.ui): the standing illustration and the story UI are drawn there.
   */
  constructor(private g: CanvasRenderingContext2D, private world: GameWorld, private ui: CanvasRenderingContext2D | null = null) {
    g.imageSmoothingEnabled = false;
    this.stageR = world.director instanceof MemoryDirector ? new MemoryRenderer(world) : world.stage.id === 'hideout' || world.stage.id === 'hideoutBase' ? new HideoutRenderer(world.stage)
      : world.stage.id === 'lab' ? new LabRenderer(world.stage, world)
      : world.stage.id === 'foundry' ? new FoundryRenderer(world.stage, world) : world.stage.id === 'biolab' ? new BiolabRenderer(world.stage, world)
      : world.stage.id === 'cheonhang' ? new CheonhangRenderer(world.stage, world) : new StageRenderer(world.stage);
    this.storyR = new StoryRenderer(world);
    this.s1Ui = new Stage01UiRenderer(world);
    this.threadR = new ThreadRenderer(world);
    this.enemyR = new EnemyRenderer(world);
    this.combatR = new CombatRenderer(world);
    preloadSlashFx();
    this.swordR = new ThreadSwordRenderer(world);
    preloadHeldWeapons();
    preloadStraightFx();
    preloadWeaponIcons();
    this.debugR = new DebugRenderer(world);
    this.inspector = new MotionInspector(world);
    this.stealthR = new StealthRenderer(world);
    this.gimmickR = new GimmickRenderer(world);
    this.upperProvider = () => world.player.scriptUpper ?? world.combat.upperAnim();
  }

  /** @param pause what ESC opened; drawn over everything */
  render(alpha: number, pause: PauseMenu | null = null): void {
    const g = this.g, w = this.world, cam = w.camera;
    g.imageSmoothingEnabled = false;
    g.setTransform(1, 0, 0, 1, 0, 0);
    // camera and player are both interpolated between ticks and snapped together (snapView):
    // a camera that only moved per tick, or separate rounding, made the scene shimmer on
    // displays whose frames do not line up with the 60Hz ticks
    const raw = this.playerPos(alpha);
    const camAt = cam.viewAt(alpha);
    const view = snapView(camAt.x, camAt.y, raw.x, raw.y);
    const cx = view.cx, cy = view.cy;
    this.enemyR.alpha = alpha;
    const harbor = this.stageR instanceof CheonhangRenderer || this.stageR instanceof FoundryRenderer || this.stageR instanceof BiolabRenderer ? this.stageR : null;
    if (harbor) harbor.alpha = alpha;
    g.fillStyle = '#0a070b'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); // a backdrop that has not arrived leaves no smear
    this.stageR.drawBackground(g, cx, cy);
    g.save();
    if (cam.zoom !== 1) g.scale(cam.zoom, cam.zoom);
    g.translate(-cx, -cy);
    this.stageR.drawMarkers(g, cx, cam.viewW);
    this.stageR.drawTerrain(g, cx, cy, cam.viewW, cam.viewH);
    this.gimmickR.draw(g, performance.now() / 1000);
    // blink/shimmer counter in 60Hz units of real time (a per-drawn-frame count ran 2x+ fast on high-refresh screens)
    this.frame = Math.floor(performance.now() * 0.06);
    const pos = { x: view.px, y: view.py };
    const p = w.player;
    const feetY = pos.y + p.box.h / 2;
    this.updateAnimation(raw); // springs get the smooth position; drawing uses the snapped one
    this.combatR.drawGroundMarks(g);
    this.enemyR.draw(g, this.frame);
    drawDrops(g, w.drops, alpha, performance.now() / 1000);
    this.drawAfterImages();
    // wire spin: the jointed rig (and its weapon) is replaced by the spinning body image
    const spinTicks = w.thread.phase === 'spin' ? w.thread.phaseFrames : w.combat.spinAttackFrames;
    const hidden = (w.director instanceof RaidDirector || w.director instanceof Stage02Director) && w.director.hidePlayer;
    if (hidden) {
      // opening: Widow is outside, not on stage yet
    } else if (spinTicks !== null) {
      const t = (spinTicks + (w.time.hitstopFrames > 0 ? 0 : alpha)) / 60;
      this.combatR.drawSpinBody(g, pos.x, pos.y, p.facing, t);
    } else {
      // thread sword: its own sprite on the far hand, under or over the body per key (swordRenderLayer)
      this.swordR.update(this.anim, alpha);
      const hand = this.combatR.handWorld(this.anim, pos.x, feetY, this.anim.facing);
      this.swordR.draw(g, this.anim, hand, 'back', this.frame);
      this.drawPlayer(pos);
      if (p.phasing()) drawPhantom(g, this.charR, pos.x, feetY, performance.now() / 1000);
      this.drawSurfaceThreads(pos);
      this.swordR.draw(g, this.anim, hand, 'front', this.frame);
      this.combatR.drawWeapon(g, this.anim, pos.x, feetY, this.frame);
    }
    if (!hidden && p.move !== 'dead' && w.parts.has('carapace')) drawCarapace(g, pos.x, feetY, p.facing, p.guardLit / GUARD_LIT, performance.now() / 1000, p.box.h);
    if (spinTicks !== null) this.swordR.update(this.anim, alpha); // hidden in the spin (no sword drawn)
    this.threadR.draw(g, (n) => this.anim.socketWorld(n, pos.x, feetY, this.anim.facing), pos);
    harbor?.drawFront(g, cx, cy, cam.viewW, cam.viewH);
    if (this.stageR instanceof MemoryRenderer) this.stageR.drawFront(g);
    if (w.director instanceof MemoryDirector) drawMemoryWorld(g, w.director, performance.now() / 1000, pos.x, pos.y);
    this.stealthR.drawWorld(g, this.frame, this.anim.socketWorld('handR', pos.x, feetY, this.anim.facing));
    this.combatR.drawProjectiles(g, this.frame);
    this.combatR.drawBlasts(g);
    this.combatR.drawSlashes(g);
    this.combatR.drawSpriteFx(g, pos.x, feetY);
    drawStraightFx(g, w, pos.x, feetY);
    this.swordR.drawMotes(g);
    const clock = performance.now() / 1000, absorbing = w.director instanceof Stage02Director || isRouteDirector(w.director) ? w.director.absorbing : null;
    drawTechnique(g, w, pos.x, feetY, this.swordR.blade, clock);
    drawHeld(g, w, clock);
    drawFieldRing(g, w, clock);
    if (absorbing && absorbing.t !== null) {
      drawResidue(g, absorbing.id, absorbing.x, absorbing.y, absorbing.up, 1 - absorbing.drain, absorbing.t);
      drawAbsorbThread(g, absorbing, this.anim.socketWorld('handR', pos.x, feetY, this.anim.facing), absorbing.t, this.anim.facing);
    }
    this.drawParticles();
    this.combatR.drawTexts(g);
    if (w.director instanceof RaidDirector) this.s1Ui.drawWorld(g, w.director.s1, performance.now() / 1000);
    if (w.director instanceof HideoutDirector) drawBasePrompt(g, w.director, performance.now() / 1000);
    if ((w.director instanceof HideoutDirector || w.director instanceof Stage03Director) && w.director.call) drawCallWorld(g, w.director.call, Math.round(pos.x), feetY - 96, this.anim.socketWorld('handL', pos.x, feetY, this.anim.facing), this.anim.facing);
    if (w.director instanceof Stage02Director) drawStage02World(g, w.director, performance.now() / 1000);
    if (w.director instanceof Stage02Director) drawHandThread(g, w.director, this.anim.socketWorld('handR', pos.x, feetY, this.anim.facing));
    if ((w.director instanceof Stage02Director || isRouteDirector(w.director)) && w.director.acquired && w.director.phaseTime < ACQUIRE.absorb) {
      const it = w.gimmicks.atItems.find((q) => q.item === (w.director as Stage02Director | RouteDirector).acquired);
      if (it) drawAbsorb(g, it.item, it.x, it.y - AT_ITEM.lift, pos.x, pos.y, w.director.phaseTime / ACQUIRE.absorb);
    }
    this.debugR.draw(g);
    if (w.flags.showSlashFx) this.combatR.drawSpriteFxDebug(g, pos.x, feetY);
    this.drawWireHint();
    if (w.flags.showBones) this.drawBones(pos.x, feetY);
    this.inspector.draw(g, this.anim, pos.x, feetY);
    g.restore();
    if (!(this.stageR instanceof StageRenderer)) this.stageR.drawOverlay(g, cx, cy);
    if (absorbing && absorbing.t !== null && absorbing.drain < 1) warpAround(g, absorbing.x - cx, absorbing.y - cy, 54, 2 * absorbing.up * (1 - absorbing.drain), clock);
    drawFieldScreen(g, w, clock);
    if (w.director instanceof Stage04Director && w.director.phase === 'opening' && w.director.opening) drawLabOpening(g, w.director.opening, (c, x, y, s) => this.charR.blit(c, x, y, 1, s));
    const dir = w.director instanceof StoryDirector ? w.director : null;
    const raid = w.director instanceof RaidDirector ? w.director : null;
    const base = w.director instanceof HideoutDirector ? w.director : null;
    const s2 = w.director instanceof Stage02Director || isRouteDirector(w.director) ? w.director : null;
    // cutscenes and dialogue: the HUD steps aside (명세 7 render order: world → overlay → portrait → box)
    const mem = w.director instanceof MemoryDirector ? w.director : null;
    const hudOff = mem ? true : dir ? dir.dialogue.blocking || dir.dialogue.view.fade > 0 || dir.phase === 'walkOut'
      : raid ? raid.cutscene || raid.dialogue.view.fade > 0 : base ? base.phase === 'enter' || base.phase === 'talk' || base.phase === 'call' || base.phase === 'leaving' || base.phase === 'customize' || base.phase === 'acquire' || base.phase === 'ability' || base.missionScreen
      : s2?.cutscene ?? false;
    if (!hudOff) this.drawHud();
    if (this.ui) {
      const u = this.ui;
      u.setTransform(1, 0, 0, 1, 0, 0);
      u.clearRect(0, 0, u.canvas.width, u.canvas.height);
    }
    if (raid) this.s1Ui.drawScreen(g, raid.s1, performance.now() / 1000); // toast, boss bar, document terminal
    if (dir || raid || base || s2 || mem) this.storyR.draw(g, (dir ?? raid ?? base ?? s2 ?? mem)!, performance.now(), this.ui);
    if (raid) this.s1Ui.drawClear(g, raid.s1, performance.now() / 1000);
    if (pause) drawPauseMenu(g, this.ui, pause);
    if (this.anim.display.assemblyCheck) this.charR.drawAssemblyPanel(g, 4, 58, this.anim.display.compareScale, this.anim.display.overlayAlpha);
  }

  private playerPos(alpha: number): { x: number; y: number } {
    const p = this.world.player;
    return {
      x: p.prevX + (p.box.x - p.prevX) * alpha + p.box.w / 2,
      y: p.prevY + (p.box.y - p.prevY) * alpha + p.box.h / 2,
    };
  }

  /** Where a wire fired now would go (forward or straight up; never diagonal or down). */
  private drawWireHint(): void {
    const w = this.world, p = w.player, th = w.thread;
    if (!w.abilities.wire || th.active || p.move === 'dead') return;
    if (w.director instanceof MemoryDirector || (w.director instanceof Stage02Director || isRouteDirector(w.director)) && w.director.cutscene) return;
    const dir = wireDirection(w.lastInput, p);
    const origin = { x: p.cx, y: p.cy - WIRE_ORIGIN_UP };
    const res = th.findTarget(origin, dir, w.tuning.wireRange);
    const g = this.g;
    const ready = th.cooldown <= 0;
    g.fillStyle = !ready ? 'rgba(160,160,160,0.35)' : res.target ? (res.target.kind === 'enemy' ? '#ff9ad0' : PAL.threadBright) : 'rgba(200,200,200,0.4)';
    // short direction tick next to the body
    for (let i = 0; i < 3; i++) g.fillRect(Math.round(origin.x + dir.x * (16 + i * 5)), Math.round(origin.y + dir.y * (16 + i * 5)), 1, 1);
    if (res.target && ready) {
      const e = res.end;
      const x = Math.round(e.x), y = Math.round(e.y);
      g.fillRect(x - 4, y, 3, 1); g.fillRect(x + 2, y, 3, 1);
      g.fillRect(x, y - 4, 1, 3); g.fillRect(x, y + 2, 1, 3);
    }
  }

  /** Debug: skeleton lines and joints. */
  private drawBones(fx: number, fy: number): void {
    const g = this.g, f = this.anim.facing;
    g.strokeStyle = '#40ff90'; g.fillStyle = '#ffffff'; g.lineWidth = 1;
    for (const b of this.anim.rig.drawOrder()) {
      const a = CharacterRig.toWorld({ x: b.worldX, y: b.worldY }, fx, fy, f);
      const e = CharacterRig.toWorld(b.pointAt(b.length), fx, fy, f);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(e.x, e.y); g.stroke();
      g.fillRect(Math.round(a.x) - 1, Math.round(a.y) - 1, 2, 2);
    }
  }

  private drawAfterImages(): void {
    const g = this.g;
    g.globalCompositeOperation = 'lighter';
    for (const a of this.world.fx.afterImages) {
      if (!a.pose) a.pose = this.charR.snapshot(); // capture the silhouette at spawn time
      g.globalAlpha = Math.max(0, a.life / a.maxLife) * 0.5;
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
    this.anim.setLook(p.look);
    this.anim.update(dt, {
      move: p.move, facing: p.facing, feetX: pos.x, feetY: pos.y + p.box.h / 2, vx: p.vel.x, vy: p.vel.y,
      runSpeed: w.tuning.runSpeed, landFrames: p.landFrames, crouching: p.crouching,
      moveFrames: p.moveFrames, dashJump: p.dashJump, skidFrames: p.skidFrames, turnFrames: p.turnFrames,
      wallKickFrames: p.wallKickFrames, wireArriveFrames: p.wireArriveFrames, ceilingDropFrames: p.ceilingDropFrames, dashEndFrames: p.dashEndFrames, hurtHeavy: p.hurtHeavy, grounded: p.grounded,
      anchor: w.thread.anchorPoint, threadSocket: w.thread.socket,
      corner: p.corner ? { kind: p.corner.kind, t: w.movement.surface.cornerProgress } : null,
      wireFrom: p.wireFrom,
      wireDir: w.thread.dir,
      upper: this.upperProvider ? this.upperProvider() : null,
      walk: p.scriptSlowWalk,
    });
  }

  /**
   * Short pink threads from the hands and feet to the wall / ceiling while the
   * heroine moves on a surface (visual only).
   */
  private drawSurfaceThreads(pos: { x: number; y: number }): void {
    const p = this.world.player, n = p.surfaceNormal;
    if (!SURFACE_STATES.has(p.move) || (n.x === 0 && n.y === 0)) return;
    const g = this.g, feetY = pos.y + p.box.h / 2, f = this.anim.facing;
    const left = pos.x - p.box.w / 2, right = pos.x + p.box.w / 2, top = pos.y - p.box.h / 2;
    const moving = p.move === 'wallClimb' || p.move === 'ceilingMove' || p.move === 'ceilingDash' || p.move === 'corner';
    for (const [bone, len] of [['HandNear', 4], ['HandFar', 4], ['FootNear', 5], ['FootFar', 5]] as const) {
      const pt = CharacterRig.toWorld(this.anim.rig.bone(bone).pointAt(len), pos.x, feetY, f);
      const tx = n.x < -0.3 ? right : n.x > 0.3 ? left : pt.x;
      const ty = n.y > 0.3 ? top : pt.y;
      const d = Math.hypot(tx - pt.x, ty - pt.y);
      if (d > 16) continue;
      g.globalAlpha = (moving ? 0.55 : 0.35) + 0.3 * Math.abs(Math.sin((this.frame + len * 7) * 0.4));
      g.strokeStyle = PAL.threadBright;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(Math.round(pt.x) + 0.5, Math.round(pt.y) + 0.5);
      g.lineTo(Math.round(tx) + 0.5, Math.round(ty) + 0.5);
      g.stroke();
      g.fillStyle = PAL.threadBright;
      g.fillRect(Math.round(tx) - (n.x !== 0 ? 0 : 1), Math.round(ty) - (n.y !== 0 ? 0 : 1), n.x !== 0 ? 1 : 3, n.y !== 0 ? 1 : 3);
    }
    g.globalAlpha = 1;
  }

  private drawPlayer(pos: { x: number; y: number }): void {
    const p = this.world.player;
    const feetY = pos.y + p.box.h / 2;
    const flash = p.hurtFrames > 0 && p.hurtFrames % 4 < 2;
    this.charR.paint(this.anim, pos.x, feetY, this.anim.facing, { flash });
    const dir = this.world.director, staged = (dir instanceof Stage02Director || isRouteDirector(dir)) && dir.cutscene; // unhurtable in a scene: that is not shown
    const blink = !staged && p.spinInvuln <= 0 && p.invuln > 0 && p.invulnerable && !flash && Math.floor(p.invuln / 3) % 2 === 0;
    const sc = this.anim.display.scale;
    this.charR.blit(this.g, pos.x, feetY, blink ? 0.45 : 1, sc);
    if (this.anim.display.showReference) this.charR.drawReference(this.g, pos.x, feetY, sc);
  }

  private drawBossBar(g: CanvasRenderingContext2D): void {
    const boss = this.world.enemies.find((e) => e.def.boss);
    if (!boss || boss.def.humanoid || boss.down || !this.world.inBossArena()) return;
    const w = 300, x = (VIEW_W - w) / 2, y = VIEW_H - 18;
    g.fillStyle = 'rgba(10,6,18,0.8)'; g.fillRect(x - 4, y - 12, w + 8, 20);
    g.fillStyle = '#2a1840'; g.fillRect(x, y, w, 5);
    g.fillStyle = boss.stagger > 0 ? '#ffe27a' : '#9a6aff';
    g.fillRect(x, y, Math.round(w * Math.max(0, boss.hp) / boss.def.hp), 5);
    g.fillStyle = PAL.ui; g.textAlign = 'left'; g.font = '8px monospace';
    g.fillText(boss.def.name, x, y - 3);
  }

  /**
   * The boss room of STAGE 02 fills the whole screen: there the HUD lies in the strip of floor under it, left and
   * right of his bar, and covers nothing of the fight.
   */
  private drawStripHud(): void {
    const g = this.g, w = this.world, p = w.player, t = w.tuning, th = w.thread, c = w.combat, y = VIEW_H - 16;
    const box = (x: number, wd: number): void => { g.fillStyle = 'rgba(10,6,18,0.9)'; g.fillRect(x, y, wd, 16); g.fillStyle = '#3a2440'; g.fillRect(x, y, wd, 1); };
    g.font = '8px monospace'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    box(1, 98);
    g.fillStyle = '#3a1020'; g.fillRect(5, y + 3, 90, 4);
    g.fillStyle = '#ff5a7a'; g.fillRect(5, y + 3, Math.round((90 * Math.max(0, p.hp)) / t.maxHp), 4);
    g.fillStyle = PAL.ui; g.fillText(`HP ${Math.ceil(p.hp)}`, 5, y + 14);
    g.textAlign = 'right'; g.fillStyle = PAL.thread; g.fillText(WEAPON_LABELS[c.weapon], 95, y + 14);
    this.drawGunCooldown(5, y + 8, 90);
    drawSpecialGauges(g, w.special, 4, 3, true);
    box(541, 98);
    g.textAlign = 'left';
    if (w.abilities.wire) {
      const k = th.cooldownTotal > 0 ? Math.max(0, th.cooldown) / th.cooldownTotal : 0;
      g.fillStyle = '#20103a'; g.fillRect(545, y + 3, 48, 4);
      g.fillStyle = k > 0 ? '#7a6a90' : PAL.threadBright; g.fillRect(545, y + 3, Math.round(48 * (1 - k)), 4);
      g.fillStyle = th.readyFlash > 0 && th.readyFlash % 6 < 3 ? '#ffffff' : k > 0 ? '#9a8ab0' : PAL.thread;
      g.fillText(k > 0 ? `V ${th.cooldown.toFixed(1)}s` : 'V 와이어', 545, y + 14);
    }
    const n = Math.max(1, t.airDashCount);
    for (let i = 0; i < n; i++) { g.fillStyle = w.flags.infiniteAirDash || i < p.airDashesLeft ? '#80e0ff' : '#303048'; g.fillRect(600 + i * 8, y + 3, 6, 4); }
    g.fillStyle = PAL.ui; g.fillText('공중대시', 600, y + 14);
  }

  /** The weapon in hand cannot fire yet: how far it is. */
  private drawGunCooldown(x: number, y: number, w: number): void {
    const c = this.world.combat, total = (ATTACKS[WEAPON_MOVES[c.weapon].ground].cooldown ?? 0) * 60, left = c.cooldownLeft();
    if (left <= 0 || total <= 0) return;
    this.g.fillStyle = '#20103a'; this.g.fillRect(x, y, w, 2);
    this.g.fillStyle = PAL.thread; this.g.fillRect(x, y, Math.round(w * (1 - left / total)), 2);
  }

  private drawHud(): void {
    const arena = this.world.gimmicks.arena;
    if (arena && arena.stage !== 'open' && arena.contains(this.world.player.cx, this.world.player.cy)) { this.drawStripHud(); return; }
    const g = this.g, w = this.world, p = w.player, t = w.tuning, th = w.thread, c = w.combat;
    g.font = '8px monospace';
    // HP / MP
    g.fillStyle = 'rgba(10,6,18,0.72)'; g.fillRect(6, 6, 112, 27);
    g.fillStyle = '#3a1020'; g.fillRect(10, 10, 100, 6);
    g.fillStyle = '#ff5a7a'; g.fillRect(10, 10, Math.round(100 * Math.max(0, p.hp) / t.maxHp), 6);
    if (p.healed) { // a recovery item: the bar fills from where it was, the new part glows green
      const k = 1 - (1 - Math.min(1, p.healed.t / 0.45)) ** 3, a = 100 * p.healed.from / t.maxHp, b = 100 * Math.max(0, p.hp) / t.maxHp, e = a + (b - a) * k;
      if (b > a) { g.fillStyle = '#3a1020'; g.fillRect(10 + Math.round(e), 10, Math.round(b) - Math.round(e), 6); g.fillStyle = p.healed.t < 0.7 ? '#6dff8e' : '#b6ffc6'; g.fillRect(10 + Math.round(a), 10, Math.round(e - a), 6); g.fillStyle = '#f0fff2'; g.fillRect(10 + Math.round(e) - 1, 9, 2, 8); }
      g.strokeStyle = `rgba(109,255,142,${(1 - p.healed.t).toFixed(2)})`; g.strokeRect(8.5, 8.5, 103, 9);
    }
    g.fillStyle = '#20103a'; g.fillRect(10, 19, 100, 4);
    g.fillStyle = t.mpEnabled ? PAL.thread : 'rgba(255,79,168,0.35)';
    g.fillRect(10, 19, Math.round(100 * Math.max(0, p.mp) / t.maxMp), 4);
    g.textAlign = 'left'; g.fillStyle = PAL.ui;
    g.fillText(`HP ${Math.ceil(p.hp)}`, 10, 31);
    // weapons: prev / current / next
    g.fillStyle = 'rgba(10,6,18,0.72)'; g.fillRect(6, 36, 112, 22);
    g.textAlign = 'center';
    g.fillStyle = 'rgba(233,227,245,0.45)';
    g.fillText(`A ${WEAPON_LABELS[c.prevWeapon]}`, 26, 50);
    g.fillText(`${WEAPON_LABELS[c.nextWeapon]} S`, 98, 50);
    g.fillStyle = PAL.thread; g.font = '10px monospace';
    g.fillText(WEAPON_LABELS[c.weapon], 62, 50);
    g.font = '8px monospace';
    // charge bar
    if (c.charging) {
      const k = c.chargeRatio;
      g.fillStyle = '#20103a'; g.fillRect(10, 54, 100, 2);
      g.fillStyle = k >= 1 ? (this.frame % 6 < 3 ? '#ffffff' : PAL.threadBright) : PAL.threadDark;
      g.fillRect(10, 54, Math.round(100 * k), 2);
    }
    else this.drawGunCooldown(10, 54, 100);
    drawSpecialGauges(g, w.special, 6, 61);
    // wire cooldown (hidden while the wire is locked)
    const wx = 130, wy = 8;
    if (w.abilities.wire) {
    g.fillStyle = 'rgba(10,6,18,0.72)'; g.fillRect(wx - 4, wy - 2, 56, 22);
    g.textAlign = 'left';
    const cdK = th.cooldownTotal > 0 ? Math.max(0, th.cooldown) / th.cooldownTotal : 0;
    g.fillStyle = '#20103a'; g.fillRect(wx, wy + 12, 48, 4);
    g.fillStyle = cdK > 0 ? '#7a6a90' : PAL.threadBright;
    g.fillRect(wx, wy + 12, Math.round(48 * (1 - cdK)), 4);
    g.fillStyle = th.readyFlash > 0 && th.readyFlash % 6 < 3 ? '#ffffff' : cdK > 0 ? '#9a8ab0' : PAL.thread;
    g.fillText(cdK > 0 ? `V ${th.cooldown.toFixed(1)}s` : 'V 와이어', wx, wy + 8);
    if (th.readyFlash > 0) { g.strokeStyle = '#ffffff'; g.strokeRect(wx - 3.5, wy - 1.5, 54, 20); }
    }
    // air dash pips
    const ax = w.abilities.wire ? 192 : 130;
    g.fillStyle = 'rgba(10,6,18,0.72)'; g.fillRect(ax - 4, wy - 2, 50, 22);
    g.fillStyle = PAL.ui; g.fillText('공중대시', ax, wy + 8);
    const total = Math.max(1, t.airDashCount);
    for (let i = 0; i < total; i++) {
      const on = w.flags.infiniteAirDash || i < p.airDashesLeft;
      g.fillStyle = on ? '#80e0ff' : '#303048';
      g.fillRect(ax + i * 8, wy + 12, 6, 4);
    }
    // scanner: blinks with its ping, dark while nothing is near
    if (w.parts.has('scanner')) {
      const sx = 126, near = w.scanner.distance !== null, on = w.scanner.sincePing < SCANNER.blink;
      g.fillStyle = 'rgba(10,6,18,0.72)'; g.fillRect(sx, 32, 26, 26);
      const core = near && w.scanner.core; // a core answers in its own colour, with a small crystal in the corner
      if (on) { g.fillStyle = core ? 'rgba(255,90,180,0.5)' : 'rgba(79,214,232,0.45)'; g.fillRect(sx, 32, 26, 26); }
      drawPartIcon(g, 'scanner', sx + 13, 45, 0.6, on ? 1 : near ? 0.7 : 0.35);
      if (core) for (let i = -3; i <= 3; i++) { g.fillStyle = on ? '#ffffff' : '#ff5ab4'; g.fillRect(sx + 21 - (3 - Math.abs(i)), 37 + i, (3 - Math.abs(i)) * 2 + 1, 1); }
      if (on) { g.strokeStyle = core ? '#ffd0ec' : '#c8fbff'; g.lineWidth = 1; g.strokeRect(sx + 0.5, 32.5, 25, 25); }
    }
    this.air.draw(g, w, performance.now() / 1000);
    // zone + flags
    g.textAlign = 'right'; g.fillStyle = PAL.ui;
    g.fillText(w.zone.name, VIEW_W - 6, 12);
    const flags = [w.flags.god ? '무적' : '', w.flags.infiniteHp ? '무한HP' : '', w.flags.noWireCooldown ? '쿨0' : '',
      w.flags.infiniteAirDash ? '무한대시' : '', w.flags.aiStop ? 'AI정지' : '', w.timeScale !== 1 ? `x${w.timeScale.toFixed(2)}` : '']
      .filter(Boolean).join(' ');
    if (flags) { g.fillStyle = '#ffe27a'; g.fillText(flags, VIEW_W - 6, 24); }
    // key guide
    const story = w.director instanceof StoryDirector || w.director instanceof RaidDirector || w.director instanceof HideoutDirector || w.director instanceof Stage02Director || isRouteDirector(w.director);
    const bossBar = (w.director instanceof RaidDirector && !!w.director.s1.bossBar) || (w.director instanceof Stage02Director && !!w.director.bossBar);
    if (bossBar) {
      // the STAGE 01 boss bar takes the bottom line: no key guide under it
    } else if (this.showKeyGuide && story) {
      // only what is unlocked; no test / debug keys in normal play
      g.textAlign = 'left'; g.fillStyle = 'rgba(233,227,245,0.5)';
      const m = w.player.move, v = w.abilities.wire;
      g.fillText(isWallMove(m) ? `벽: ↑ 오르기  ↓ 내려가기  Z 벽차기  X 공격(멈췄을 때)${v ? '  V 와이어  ↑+V 위로 와이어' : ''}`
        : isCeilingMove(m) ? '천장: ←→ 이동  ↓/Z 내려오기  X 공격  C 대시  V 와이어'
        : w.player.swimming ? `물속: ←→↑↓ 헤엄  C 돌진  X 공격${v ? '  V 와이어' : ''}  A/S 무기  ESC 일시정지`
        : `←→ 이동  Z 점프  X 공격  C 대시${v ? '  V 와이어  ↑+V 위로 와이어' : ''}  A/S 무기  ESC 일시정지`, 6, VIEW_H - 5);
    } else if (this.showKeyGuide) {
      g.textAlign = 'left'; g.fillStyle = 'rgba(233,227,245,0.55)';
      const m = w.player.move;
      const guide = isWallMove(m) ? '벽: ↑ 오르기  ↓ 내려가기  벽 반대 방향 떨어지기  Z 벽차기  X 공격(멈췄을 때)  V 와이어(↑·앞)'
        : isCeilingMove(m) ? '천장: ←→ 이동  ↓/Z 떨어지기  X 공격  C 대시  V 와이어  (끝에서 모서리를 돌아 벽으로)'
        : '←→↑↓ 이동/방향  Z 점프  X 공격(홀드 차지)  C 대시  V 와이어  A/S 무기  ESC 일시정지  ·  점프 중 천장 ↑ / 벽 방향 → 매달리기';
      g.fillText(guide, 6, VIEW_H - 5);
      g.fillStyle = 'rgba(255,226,122,0.45)';
      g.fillText(`[테스트] ${ACTION_LABELS.testSneak.replace('[테스트] ', '')} D · ${ACTION_LABELS.testAssassinate.replace('[테스트] ', '')} F · ↓ 웅크리기 · F1 디버그`, 6, VIEW_H - 15);
    }
    this.drawBossBar(g);
  }
}
