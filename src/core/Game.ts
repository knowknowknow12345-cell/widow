import { buildMemoryStage } from '../stages/MemoryStages';
import { currentPlace } from '../story/Memories';
import { MemoriesMenu } from '../story/MemoriesMenu';
import { PLACE_IDS, PLACE_INFO } from '../story/MemoriesText';
import { MemoryDirector } from '../story/MemoryDirector';
import { MemoriesRenderer } from '../rendering/MemoriesRenderer';
import { MissionSelectMenu } from '../story/MissionSelectMenu';
import { MissionSelectRenderer } from '../rendering/MissionSelectRenderer';
import { PauseMenu } from '../story/PauseMenu';
import { STANDINGS } from '../config/Standings';
import { standingTest } from '../story/Speakers';
import { GameLoop } from './GameLoop';
import { GameWorld } from './GameWorld';
import { InputManager } from './InputManager';
import { DEFAULT_BINDINGS, cloneBindings, InputState } from './Actions';
import { Renderer } from '../rendering/Renderer';
import { Screen } from '../rendering/Screen';
import { MenuRenderer, type MenuItem } from '../rendering/MenuRenderer';
import { createTuning, loadTuning } from '../config/Tuning';
import { getBrowserStorage } from '../config/Storage';
import { DebugPanel } from '../ui/DebugPanel';
import { buildHideoutStage } from '../stages/HideoutStage';
import { buildHideoutBaseStage } from '../stages/HideoutBaseStage';
import { HideoutDirector } from '../story/HideoutDirector';
import { StoryDirector } from '../story/StoryDirector';
import { newSave, type SaveData } from '../story/SaveData';
import { buildLabStage } from '../stages/LabStage';
import { buildCheonhangStage } from '../stages/CheonhangStage';
import { ROUTE_STAGES, routePoints } from '../stages/RouteStages';
import { activeRoute, leaveRoute, ROUTES, type RouteId } from '../story/Routes';
import { RaidDirector } from '../story/RaidDirector';
import { Stage02Director } from '../story/Stage02Director';
import { Stage03Director } from '../story/Stage03Director';
import { Stage04Director } from '../story/Stage04Director';
import { departStage02, hasLegacySave, loadRaidSave, newRaidSave, writeRaidSave, type RaidSave } from '../story/RaidSave';
import { baseSave, canRestoreOwn, restoreOwn, SECTIONS, afterStage02Save, stage02Save, memoriesSave, routesSave, stage03Save, stage04Save, useSection } from '../story/PresetSaves';
import { Sfx } from '../audio/Sfx';
import { Interlude01Director } from '../story/Interlude01Director';
import { InterludeRenderer } from '../rendering/interlude/InterludeRenderer';
import { Interlude02Director, type Scene02 } from '../story/Interlude02Director';
import { Interlude02Renderer } from '../rendering/interlude/Interlude02Renderer';
import { interlude01Done, interlude02Done } from '../story/RaidSave';

export type GameMode = 'menu' | 'play' | 'transition' | 'interlude' | 'memories' | 'routes';

/**
 * Dev entry only (`?stage=raid4&from=<zone>&s1=...`, never saved): STAGE 01 progress for screenshots and
 * e2e. Comma list of `beacon=<id>`, `bossDefeated`, `chiefDead`, `terminals=t1+t2`, `investigationDone`.
 */
function devStage01(save: RaidSave, spec: string | null): RaidSave {
  if (!spec) return save;
  const s1 = { ...save.stage01 };
  for (const part of spec.split(',')) {
    const [k, v] = part.split('=');
    if (k === 'beacon' && v) { s1.beacon = v; s1.beacons = [...s1.beacons, v]; }
    else if (k === 'terminals' && v) s1.terminals = v.split('+');
    else if (k === 'bossDefeated' || k === 'chiefDead' || k === 'investigationDone') s1[k] = true;
  }
  return { ...save, stage01: s1 };
}

/**
 * Browser shell: wires loop, input, screen, renderer and UI around GameWorld.
 *
 * Boot: the main menu (새 게임 / 이어하기 / 개발용 테스트 맵 / 개발용 은신처). Since the opening rework
 * a new game starts at the 4th organisation's raid (lab opening → field tutorial), saved under
 * `wft.save.v2`. `?stage=test` boots straight into the development test map with every ability
 * (automated scripts use it); `?stage=raid4` starts the raid without the menu and without saving
 * (`&from=<zone>` skips the opening; dev / e2e); `?stage=hideout` opens the old hideout tutorial
 * (development only, never saves); `?stage=base` the home base (never saves); `?stage=stage02[&from=<checkpoint>]`
 * STAGE 02 from its beginning or from one of its checkpoints (never saves).
 */
export class Game {
  world!: GameWorld;
  readonly input: InputManager;
  readonly screen: Screen;
  readonly loop: GameLoop;
  readonly storage = getBrowserStorage();
  readonly sfx = new Sfx();
  private renderer: Renderer | null = null;
  debug: DebugPanel | null = null;
  story: StoryDirector | null = null;
  raid: RaidDirector | null = null;
  /** The hideout as home base (after INTERLUDE 01). */
  base: HideoutDirector | null = null;
  stage02: Stage02Director | null = null;
  /** Out on a selectable stage. */
  route: Stage03Director | Stage04Director | null = null;
  /** MEMORIES: the choice of the place (its own mode, no world) and the place she is in. */
  memories: MemoriesMenu | null = null;
  private memoriesR: MemoriesRenderer | null = null;
  memory: MemoryDirector | null = null;
  /** MISSION SELECT: the four selectable stages (its own mode, no world). */
  routes: MissionSelectMenu | null = null;
  private routesR: MissionSelectRenderer | null = null;
  /** Missions that can be started from the base's case board, by id. */
  private readonly missions: Record<string, (save: RaidSave, persist: boolean) => void> = {
    stage02: (save, persist) => this.startStage02(departStage02(save), persist),
  };
  /** INTERLUDE 01 (after STAGE 01 clear); runs in its own mode, no world. */
  interlude: Interlude01Director | null = null;
  private interludeR: InterludeRenderer | null = null;
  /** INTERLUDE 02 (after STAGE 02 clear), in the same mode. */
  interlude02: Interlude02Director | null = null;
  private interlude02R: Interlude02Renderer | null = null;
  mode: GameMode = 'menu';
  private menuR = new MenuRenderer();
  menuIndex = 0;
  /** main menu or the section list (구간 선택) */
  menuPage: 'main' | 'sections' = 'main';
  /** Next-stage placeholder text (the 4th raid stage is not built yet). */
  transitionStage = '';
  private ctx: CanvasRenderingContext2D;
  /** What ESC opened (null: not paused). */
  pauseMenu: PauseMenu | null = null;
  /** Paused automatically when the tab is hidden; separate from the user pause. */
  private autoPaused = false;

  constructor(private canvas: HTMLCanvasElement, container: HTMLElement) {
    this.screen = new Screen(canvas, container);
    this.input = new InputManager(
      canvas,
      cloneBindings(DEFAULT_BINDINGS), // official keys are fixed by the spec: no rebinding
      () => this.isFocused(),
    );
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.loop = new GameLoop(() => this.tick(), (a) => { this.render(a); this.drawFault(); });
    this.loop.onFault = (e, where) => this.fault(e, where);
    document.addEventListener('visibilitychange', () => { this.autoPaused = document.hidden; });
    window.addEventListener('blur', () => this.input.clear());
    window.addEventListener('keydown', () => this.sfx.unlock(), { capture: true });

    const q = new URLSearchParams(location.search);
    const stage = q.get('stage');
    if (stage === 'test') { this.startTest(); if (q.get('look') === 'past') this.world.player.look = 'past'; } // `&look=past`: her past look on every move
    else if (stage === 'hideout') this.startHideout(newSave());
    else if (stage === 'raid4') {
      this.startRaid(devStage01(newRaidSave(), q.get('s1')), false, q.get('from'));
      // temporary check of a standing illustration over the real stage (needs `from`: the opening is skipped)
      const talk = q.get('talk');
      if (talk && Object.hasOwn(STANDINGS, talk) && q.get('from')) this.raid!.dialogue.play([{ type: 'fade', to: 0, seconds: 0.7 }, ...standingTest(talk, q.get('say')).map((line) => ({ type: 'line' as const, line }))]);
    }
    else if (stage === 'base') {
      // dev entry (never saved): the home base after INTERLUDE 01
      this.startBase(baseSave(), false);
    }
    else if (stage === 'stage02') this.startStage02(stage02Save(q.get('from')), false);
    else if (stage === 'memories') {
      // dev entry (never saved): the choice of the places, `&rest=2` the second period, or `&place=shooting_range|breakwater|mountain_observatory`
      const at = PLACE_IDS.find((p) => p === q.get('place'));
      if (at) this.startMemory(memoriesSave([], at), false);
      else this.startMemories(memoriesSave(q.get('rest') === '2' ? ['shooting_range'] : [], null), false);
    }
    // dev entry (never saved): STAGE 03, `&from=<checkpoint>`, `&open` with the last gate open
    else if (stage === 'stage03') this.startRoute('stage03', stage03Save(q.get('from')), false);
    // dev entry (never saved): STAGE 04, `&from=<checkpoint>`, `&parts=phantom,carapace` worn
    else if (stage === 'stage04') this.startRoute('stage04', stage04Save(q.get('from'), q.get('parts')?.split(',')), false);
    // dev entry (never saved): MISSION SELECT, `&first` with its long opening
    else if (stage === 'missions') this.startMissionSelect(routesSave(q.has('first')), false);
    else if (stage === 'interlude01') {
      // dev entry (never saved): a cleared STAGE 01; `&scene=bar` starts at the bar
      const s = newRaidSave();
      s.openingSeen = true; s.stage01.stageClear = true;
      this.startInterlude(s, false, q.get('scene') === 'bar' ? 'bar' : null);
    }
    else if (stage === 'interlude02') {
      // dev entry (never saved): `&scene=bar|dream|ward`
      const at = q.get('scene');
      this.startInterlude02(afterStage02Save(at === 'dream' ? 'fainted' : at === 'ward' ? 'dreamt' : 'none'), false);
    }
  }

  get menuItems(): MenuItem[] {
    if (this.menuPage === 'sections') {
      return [
        ...SECTIONS.map((s) => ({ id: `section:${s.id}`, label: s.label, enabled: true, note: s.note, group: s.group })),
        ...(canRestoreOwn(this.storage) ? [{ id: 'restore', label: '원래 진행으로 되돌리기', enabled: true, note: '구간 선택 전의 저장', group: '' }] : []),
      ];
    }
    const save = loadRaidSave(this.storage);
    const legacy = !save && hasLegacySave(this.storage);
    return [
      { id: 'new', label: '새 게임', enabled: true },
      { id: 'continue', label: '이어하기', enabled: !!save, note: save ? this.continueNote(save) + (save.section ? ' (구간 선택)' : '') : legacy ? '이전 버전 저장은 이어할 수 없음 (보관됨)' : '저장 없음' },
      { id: 'sections', label: '구간 선택', enabled: true, note: '구간별 저장으로 시작 (원래 진행은 백업)' },
      { id: 'test', label: '개발용 테스트 맵', enabled: true, note: '모든 능력 해금 · 저장 안 함' },
      { id: 'hideout', label: '개발용 은신처', enabled: true, note: '이전 튜토리얼 · 저장 안 함' },
    ];
  }

  private continueNote(save: RaidSave): string {
    if (!save.stage01.stageClear) return `네 번째 습격 · ${this.zoneName(save.checkpoint)}`;
    if (save.stage02.active) return `STAGE 02 밤의 항구 · ${buildCheonhangStage().zones.find((z) => z.id === save.stage02.zone)?.name ?? '항만 진입로'}`;
    const out = activeRoute(save.routes);
    if (out) return `${ROUTES[out].code} ${ROUTES[out].name} · ${ROUTE_STAGES[out]?.().zones.find((z) => z.id === save.routes.stages[out].zone)?.name ?? ''}`;
    const place = currentPlace(save.memories);
    if (place) return `MEMORIES · ${PLACE_INFO[place].name}`;
    if (save.routes.contacted) return 'MISSION SELECT · 아지트';
    if (save.memories.state === 'done') return 'MEMORIES 완료 · 아지트';
    if (save.stage02.stageClear) return interlude02Done(save.interlude02) ? 'INTERLUDE 02 완료 · 휴식 기간' : 'STAGE 02 클리어 · INTERLUDE 02';
    if (interlude01Done(save.interlude01)) return 'INTERLUDE 01 완료 · 아지트';
    return 'STAGE 01 클리어 · INTERLUDE 01';
  }

  private zoneName(id: string): string {
    return buildLabStage().zones.find((z) => z.id === id)?.name ?? '상층 연구실';
  }

  /** Creates the world, renderer and debug panel; what an earlier stage on this page left is let go. */
  private createWorld(world: GameWorld): void {
    world.drops.reseed(Date.now()); // real play: other dice every time (tests keep the fixed ones)
    if (this.debug) {
      if (this.debug.visible) this.debug.toggle(); // gives the keyboard back
      this.debug.root.remove();
    }
    if (world.director !== this.raid) this.raid = null;
    if (world.director !== this.story) this.story = null;
    if (world.director !== this.base) this.base = null;
    if (world.director !== this.stage02) this.stage02 = null;
    if (world.director !== this.route) this.route = null;
    if (world.director !== this.memory) this.memory = null;
    this.world = world;
    this.pauseMenu = null;
    this.renderer = new Renderer(this.ctx, world, this.screen.ui?.getContext('2d') ?? null);
    this.debug = new DebugPanel(document.getElementById('app')!, world, this.input, this.loop, this.storage, this.canvas, this.renderer);
    this.mode = 'play';
  }

  /** Development sandbox (A–I zones), everything unlocked, no story, no save. */
  startTest(): void {
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    this.createWorld(new GameWorld(tuning));
    this.saveLoadout = () => { /* never saved */ };
  }

  /**
   * The real game: the 4th organisation's raid (lab opening → field tutorial), or continue from the
   * v2 save. `persist` false = dev / e2e entry that never writes the save. `from` = skip the opening
   * and start at that zone (dev).
   */
  startRaid(save: RaidSave, persist = true, from: string | null = null): void {
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    const world = new GameWorld(tuning, buildLabStage());
    if (from) save = { ...save, openingSeen: true, checkpoint: from };
    this.raid = new RaidDirector(world, save, {
      save: (d) => { if (persist) writeRaidSave(this.storage, d); },
      // STAGE 01 clear → INTERLUDE 01 (once) → home base
      finish: (next) => {
        const r = this.raid;
        if (next === 'stage02' && r && r.save.stage01.stageClear) this.afterStage01(r.save, persist);
        else this.goToStage(next);
      },
    });
    this.createWorld(world);
    this.saveLoadout = () => { if (persist) writeRaidSave(this.storage, save); };
  }

  /**
   * INTERLUDE 01 (막간): only after STAGE 01 clear. Its own mode (no world, no gameplay input): the dialogue
   * keys advance, ESC pauses. Ends at the home base. `persist` false = dev entry, never saved.
   */
  startInterlude(save: RaidSave, persist = true, from: 'office' | 'bar' | null = null): void {
    this.sfx.stopAll();
    this.interlude02 = null;
    this.interlude = new Interlude01Director(save, {
      save: (d) => { if (persist) writeRaidSave(this.storage, d); },
      finish: () => this.startBase(save, persist),
    }, from);
    this.interludeR ??= new InterludeRenderer();
    this.mode = 'interlude';
  }

  /** Where a cleared STAGE 01 goes on: the interlude until it was seen, then the home base. */
  private afterStage01(save: RaidSave, persist = true): void {
    if (interlude01Done(save.interlude01)) this.startBase(save, persist);
    else this.startInterlude(save, persist);
  }

  /** The hideout as home base (아지트 복원): safe room, free play, the case board leads to the next mission. */
  startBase(save: RaidSave, persist = true): void {
    this.sfx.stopAll();
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    const world = new GameWorld(tuning, buildHideoutBaseStage());
    this.base = new HideoutDirector(world, save, {
      save: (d) => { if (persist) writeRaidSave(this.storage, d); },
      canDepart: (id) => Object.hasOwn(this.missions, id),
      rest: () => this.startMemories(save, persist),
      routes: () => this.startMissionSelect(save, persist),
      outing: (s) => (s.memories.state === 'select' ? () => this.startMemories(save, persist) : null),
      depart: (id) => { this.sfx.stopAll(); this.missions[id](save, persist); },
    });
    this.createWorld(world);
    this.saveLoadout = () => { if (persist) writeRaidSave(this.storage, save); };
  }

  /** STAGE 02 (천항그룹 : 밤의 항구), from its beginning or from the checkpoint in the save. Leaving goes back to the hideout. */
  startStage02(save: RaidSave, persist = true): void {
    this.sfx.stopAll();
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    const world = new GameWorld(tuning, buildCheonhangStage());
    this.stage02 = new Stage02Director(world, save, {
      save: (d) => { if (persist) writeRaidSave(this.storage, d); },
      cleared: () => this.afterStage02(save, persist),
    });
    this.createWorld(world);
    this.saveLoadout = () => { if (persist) writeRaidSave(this.storage, save); };
  }

  /** What follows STAGE 02: INTERLUDE 02 until it was seen, then the hideout. */
  private afterStage02(save: RaidSave, persist = true): void {
    if (currentPlace(save.memories)) this.startMemory(save, persist);
    else if (interlude02Done(save.interlude02)) this.startBase(save, persist); // the rest period: `save.resting`
    else this.startInterlude02(save, persist);
  }

  /** INTERLUDE 02 (지쳐버린 실): the bar, the dream, the hospital. `persist` false = dev entry, never saved. */
  startInterlude02(save: RaidSave, persist = true, from: Scene02 | null = null): void {
    this.sfx.stopAll();
    this.interlude = null;
    this.interlude02 = new Interlude02Director(save, {
      save: (d) => { if (persist) writeRaidSave(this.storage, d); },
      finish: () => this.startBase(save, persist),
    }, from);
    this.interlude02R ??= new Interlude02Renderer();
    this.mode = 'interlude';
  }

  /** MISSION SELECT: which of the four routes. ESC goes back to the hideout (its case board leads here again). */
  startMissionSelect(save: RaidSave, persist = true): void {
    this.sfx.stopAll();
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    this.routes = new MissionSelectMenu(save, tuning, {
      save: (d) => { if (persist) writeRaidSave(this.storage, d); },
      points: (id) => routePoints(id),
      go: (id) => this.startRoute(id, save, persist),
      back: () => this.startBase(save, persist),
    });
    this.routesR ??= new MissionSelectRenderer();
    this.mode = 'routes';
  }

  /** Out on a selectable stage, from its beginning or from the checkpoint in the save. */
  startRoute(id: RouteId, save: RaidSave, persist = true): void {
    const build = ROUTE_STAGES[id];
    if (!build || (id !== 'stage03' && id !== 'stage04')) { this.startMissionSelect(save, persist); return; } // not made yet: never entered
    this.sfx.stopAll();
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    const world = new GameWorld(tuning, build()), write = (): void => { if (persist) writeRaidSave(this.storage, save); };
    const home = (): void => { leaveRoute(save, id); write(); this.startBase(save, persist); };
    this.route = id === 'stage04' ? new Stage04Director(world, save, { save: write, leave: home })
      : new Stage03Director(world, save, { save: write, cleared: () => { leaveRoute(save, id); write(); this.startMissionSelect(save, persist); } });
    this.createWorld(world);
    this.saveLoadout = write;
    this.leaveMission = home;
  }

  /** MEMORIES: which place to visit. ESC goes back to the hideout (its right-hand door leads here again). */
  startMemories(save: RaidSave, persist = true): void {
    this.sfx.stopAll();
    this.memories = new MemoriesMenu(save, {
      save: (d) => { if (persist) writeRaidSave(this.storage, d); },
      go: () => this.startMemory(save, persist),
      back: () => this.startBase(save, persist),
    });
    this.memoriesR ??= new MemoriesRenderer();
    this.mode = 'memories';
  }

  /** The place she chose; the period is used up: the hideout, and the main story goes on. */
  startMemory(save: RaidSave, persist = true): void {
    const id = currentPlace(save.memories);
    this.sfx.stopAll();
    if (!id) { this.startBase(save, persist); return; }
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    const world = new GameWorld(tuning, buildMemoryStage(id));
    this.memory = new MemoryDirector(world, save, id, {
      save: (d) => { if (persist) writeRaidSave(this.storage, d); },
      leave: () => this.startMemory(save, persist),
    });
    this.createWorld(world);
    this.saveLoadout = () => { if (persist) writeRaidSave(this.storage, save); };
  }

  /** The old hideout opening + tutorial: development only since the opening rework, never saved. */
  startHideout(save: SaveData): void {
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    const world = new GameWorld(tuning, buildHideoutStage());
    this.story = new StoryDirector(world, save, {
      save: () => { /* dev only: the hideout no longer writes the real save */ },
      finish: (next) => this.goToStage(next),
    });
    this.createWorld(world);
    this.saveLoadout = () => { /* never saved */ };
  }

  /** Next stage. The 4th raid stage does not exist yet: a placeholder transition screen, no crash (명세 13). */
  goToStage(id: string): void {
    this.transitionStage = id;
    this.mode = 'transition';
    this.sfx.stopAll();
  }

  private openMenu(page: 'main' | 'sections'): void {
    this.menuIndex = page === 'main' ? 2 : 0; // back on "구간 선택"
    this.menuPage = page;
  }

  /** Out on STAGE 02: there. A cleared STAGE 01 goes on with the interlude (or, once it was seen, at the home base). */
  private resumeSave(s: RaidSave): void {
    const out = activeRoute(s.routes);
    if (out) this.startRoute(out, s);
    else if (s.stage02.active) this.startStage02(s);
    else if (s.stage02.stageClear) this.afterStage02(s);
    else if (s.stage01.stageClear) this.afterStage01(s);
    else this.startRaid(s);
  }

  private menuChoose(id: string): void {
    this.sfx.play('confirm');
    // a new game replaces only the v2 save; the hideout-era save (wft.save.v1) is never touched
    if (id === 'new') { const s = newRaidSave(); writeRaidSave(this.storage, s); this.startRaid(s); }
    else if (id === 'sections') this.openMenu('sections');
    else if (id.startsWith('section:')) {
      const sec = SECTIONS.find((x) => `section:${x.id}` === id);
      if (sec) this.resumeSave(useSection(this.storage, sec));
    } else if (id === 'restore') { restoreOwn(this.storage); this.openMenu('main'); this.menuIndex = 1; }
    else if (id === 'continue') {
      const s = loadRaidSave(this.storage);
      if (s) this.resumeSave(s);
    } else if (id === 'test') this.startTest();
    else if (id === 'hideout') this.startHideout(newSave());
  }

  isFocused(): boolean {
    const a = document.activeElement;
    if (a === this.canvas || a === document.body || a === null) return true;
    // Buttons in the debug panel never keep keyboard focus from the game.
    return a instanceof HTMLButtonElement || (a instanceof HTMLElement && a.tagName === 'SUMMARY');
  }

  private tick(): void {
    const input = this.input.snapshot();
    if (this.mode === 'menu') { this.menuTick(input); return; }
    if (this.mode === 'transition') {
      this.menuR.tick(); // animation time per 60Hz tick, not per drawn frame
      if (input.pressed('jump') || input.pressed('confirm')) location.href = location.pathname; // back to the menu
      return;
    }
    if (this.mode === 'interlude') { this.interludeTick(input); return; }
    if (this.mode === 'memories') {
      const m = this.memories!;
      if (!this.autoPaused) m.update(input);
      while (m.sounds.length) this.sfx.play(m.sounds.shift()!);
      return;
    }
    if (this.mode === 'routes') {
      const m = this.routes!;
      if (!this.autoPaused) m.update(input);
      while (m.sounds.length) this.sfx.play(m.sounds.shift()!);
      return;
    }
    const w = this.world;
    if (input.pressed('debugPanel')) this.debug?.toggle();
    if (w.time.paused) this.pauseMenu ??= this.openPause(); // also when the debug panel stopped it
    if (this.pauseMenu) {
      const m = this.pauseMenu, open = !this.debug?.visible && !m.update(input) ? false : true;
      while (m.sounds.length) this.sfx.play(m.sounds.shift()!);
      if (!open || !w.time.paused) { this.pauseMenu = null; w.time.paused = false; return; } // the closing Z goes no further
    } else if (input.pressed('pause') && !this.base?.ownsEscape && !this.memory?.ownsEscape) { w.time.paused = true; this.pauseMenu = this.openPause(); }
    if (w.time.paused && w.debugSteps > 0 && !this.autoPaused) {
      w.debugSteps--; // debug: one tick while paused
      w.update(input);
      return;
    }
    if (this.autoPaused || w.time.paused) {
      w.handleSystemInput(input);
      return;
    }
    w.update(input);
    if (this.story) while (this.story.sounds.length) this.sfx.play(this.story.sounds.shift()!);
    if (this.raid) while (this.raid.sounds.length) this.sfx.play(this.raid.sounds.shift()!);
    if (this.base) while (this.base.sounds.length) this.sfx.play(this.base.sounds.shift()!);
    if (this.route) while (this.route.sounds.length) this.sfx.play(this.route.sounds.shift()!);
    if (this.stage02) while (this.stage02.sounds.length) this.sfx.play(this.stage02.sounds.shift()!);
    if (this.memory) while (this.memory.sounds.length) this.sfx.play(this.memory.sounds.shift()!);
    this.sfx.underwater(w.player.submerged);
    for (const id of new Set(w.sounds)) this.sfx.play(id); // gimmicks (one of each id per tick)
    w.sounds.length = 0;
  }

  private openPause(): PauseMenu {
    return new PauseMenu(this.world, () => this.saveLoadout(), this.route ? this.leaveMission : null);
  }

  /** Back to the hideout from a selectable stage. */
  private leaveMission: () => void = () => { /* set by startRoute */ };

  /** The loadout is the running save's own object: writing that save keeps the change. */
  private saveLoadout: () => void = () => { /* test map: nothing is saved */ };

  private interludeTick(input: InputState): void {
    const d = this.interlude02 ?? this.interlude;
    if (!d) return;
    if (input.pressed('pause')) d.paused = !d.paused;
    if (this.autoPaused) return;
    d.update(d.paused ? InputState.EMPTY : input);
    while (d.sounds.length) this.sfx.play(d.sounds.shift()!);
  }

  private menuTick(input: InputState): void {
    const items = this.menuItems;
    const move = (d: number) => {
      let i = this.menuIndex;
      for (let k = 0; k < items.length; k++) { i = (i + d + items.length) % items.length; if (items[i].enabled) break; }
      if (i !== this.menuIndex) this.sfx.play('menu');
      this.menuIndex = i;
    };
    if (input.pressed('down')) move(1);
    if (input.pressed('up')) move(-1);
    if (!items[this.menuIndex]?.enabled) move(1);
    if (this.menuPage === 'sections' && input.pressed('pause')) { this.sfx.play('menu'); this.openMenu('main'); return; }
    if (input.pressed('jump') || input.pressed('confirm')) this.menuChoose(items[this.menuIndex].id);
    this.menuR.tick();
  }

  private render(alpha: number): void {
    if (this.mode !== 'play') this.clearUi();
    if (this.mode === 'menu') { if (this.menuPage === 'sections') this.menuR.drawSections(this.ctx, this.menuItems, this.menuIndex); else this.menuR.draw(this.ctx, this.menuItems, this.menuIndex); return; }
    if (this.mode === 'transition') { this.menuR.drawTransition(this.ctx, this.transitionStage); return; }
    if (this.mode === 'interlude' && this.interlude02) { this.interlude02R!.draw(this.ctx, this.interlude02, this.screen.ui?.getContext('2d') ?? null); return; }
    if (this.mode === 'interlude') { this.interludeR!.draw(this.ctx, this.interlude!, this.screen.ui?.getContext('2d') ?? null); return; }
    if (this.mode === 'memories') { this.memoriesR!.draw(this.ctx, this.memories!); return; }
    if (this.mode === 'routes') { this.routesR!.draw(this.ctx, this.routes!, this.screen.ui?.getContext('2d') ?? null); return; }
    this.loop.timeScale = this.world.timeScale;
    // no ticks run while paused: draw the last tick as is, or interpolation would keep swinging
    this.renderer!.render(this.autoPaused || this.world.time.paused ? 1 : alpha, this.pauseMenu);
    this.debug?.update(performance.now());
  }

  /** The last error and when: named on the screen so that it can be reported. */
  private faulted = { text: '', at: -1e9 };
  private known = new Set<string>();

  /** Something threw. The canvases are given back their plain state; the loop goes on by itself. */
  private fault(e: unknown, where: 'tick' | 'draw'): void {
    const text = `${where}: ${e instanceof Error ? e.message : String(e)}`;
    if (!this.known.has(text)) { this.known.add(text); console.error(e); } // once each, not sixty times a second
    this.faulted = { text, at: performance.now() };
    if (where !== 'draw') return;
    for (const g of [this.ctx, this.screen.ui?.getContext('2d')]) {
      if (!g) continue;
      for (let i = 0; i < 40; i++) g.restore();
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.textAlign = 'left';
    }
    this.drawFault();
  }

  private drawFault(): void {
    if (performance.now() - this.faulted.at > 12_000) return;
    const g = this.ctx;
    g.save();
    g.fillStyle = 'rgba(10,4,14,0.85)'; g.fillRect(0, 344, 640, 16);
    g.fillStyle = '#ff9ab0'; g.font = '11px Galmuri11, monospace'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText(`오류 (${this.route?.phase ?? this.mode}) ${this.faulted.text}`.slice(0, 110), 6, 352);
    g.restore();
  }

  /** The hi-res overlay holds nothing outside play (menu / transition draw on the pixel canvas). */
  private clearUi(): void {
    const u = this.screen.ui;
    if (!u) return;
    const g = u.getContext('2d');
    g?.clearRect(0, 0, u.width, u.height);
  }

  start(): void {
    this.canvas.focus();
    this.loop.start();
  }
}
