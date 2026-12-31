import { STANDING_SETTINGS } from '../config/Standings';
import { StoryDirector } from '../story/StoryDirector';
import { RaidDirector } from '../story/RaidDirector';
import { Stage02Director } from '../story/Stage02Director';
import { Stage03Director } from '../story/Stage03Director';
import { Stage04Director } from '../story/Stage04Director';
import { RIG_DATA } from '../animation/CharacterRig';
import MANIFEST from '../../assets/characters/protagonist/parts/manifest.json';
import type { InputManager } from '../core/InputManager';
import type { GameWorld, WorldFlags } from '../core/GameWorld';
import type { GameLoop } from '../core/GameLoop';
import type { KeyValueStorage } from '../config/Storage';
import { DEFAULT_TUNING, GROUP_LABELS, TUNING_META, resetTuning, saveTuning, type TuningMeta } from '../config/Tuning';
import { ALERT_LABEL } from '../enemies/Enemy';
import { WEAPON_LABELS } from '../combat/AttackData';
import type { Renderer } from '../rendering/Renderer';
import { CLIPS, keyIndexAt } from '../animation/Clips';
import { POSE_CHANNELS, PoseEditor } from '../animation/PoseEditor';
import { refPoseFor } from '../rendering/MotionInspector';
import { defaultPhysics } from '../animation/SpringPhysics';
import { applySettings, exportSettings, importSettings, loadSettings, saveSettings } from '../animation/CharacterSettings';

/** One selectable row of the panel. */
type Item =
  | { kind: 'button'; label: string; run: () => void; el?: HTMLElement }
  | { kind: 'flag'; label: string; get: () => boolean; set: (v: boolean) => void; el?: HTMLElement }
  | { kind: 'num'; label: string; get: () => number; set: (v: number) => void; min: number; max: number; step: number; def: number; el?: HTMLElement }
  | { kind: 'choice'; label: string; options: () => string[]; get: () => number; set: (i: number) => void; el?: HTMLElement };

/**
 * Debug panel (HTML, outside the canvas). Fully keyboard operated:
 *   ↑/↓ select · ←/→ change (Shift ×10) · Z/Enter activate or reset value
 *   PageUp/PageDown jump section · Tab switch panel ↔ game input · F1/`/Esc close.
 * While the panel has the keyboard, the game receives no input at all (separate
 * input context via InputManager.keyHandler). Tuning changes are saved to
 * LocalStorage automatically.
 */
export class DebugPanel {
  readonly root: HTMLElement;
  private stats: HTMLElement;
  private enemyList: HTMLElement;
  private ctxLabel: HTMLElement;
  private items: Item[] = [];
  private sectionStarts: number[] = [];
  selected = 0;
  /** true = panel owns the keyboard; false = game keeps playing with the panel open. */
  panelFocus = true;
  private lastStatsUpdate = 0;
  visible = false;
  private saveTimer = 0;
  private animInfo: HTMLElement;
  /** part selected in the 캐릭터 애니메이션 part editor */
  partIndex = 0;
  /** 모션 검수 · 개별 관절 조정: key / channel being edited */
  poseKey = 0;
  poseChannel = 4;
  readonly poseEditor: PoseEditor;

  constructor(
    host: HTMLElement,
    private world: GameWorld,
    private input: InputManager,
    private loop: GameLoop,
    private storage: KeyValueStorage,
    private canvas: HTMLCanvasElement,
    private renderer?: Renderer,
  ) {
    this.root = el('aside', 'debug-panel');
    this.root.id = 'debug-panel';
    this.root.hidden = true;
    host.appendChild(this.root);

    const head = el('div', 'dp-head');
    this.ctxLabel = el('span', 'dp-ctx');
    head.append(el('strong', '', 'DEBUG'), this.ctxLabel);
    this.root.appendChild(head);
    this.root.appendChild(el('div', 'dp-hint', '↑↓ 선택 · ←→ 변경(Shift ×10) · Z/Enter 실행·기본값 · PgUp/PgDn 구역 · Tab 패널↔게임 · F1/`/Esc 닫기'));

    this.stats = el('pre', 'dp-stats');
    this.root.appendChild(section('상태', this.stats));
    this.enemyList = el('div', 'dp-enemies');
    this.root.appendChild(section('적 경계 상태', this.enemyList));

    this.animInfo = el('pre', 'dp-stats');
    this.root.appendChild(section('캐릭터 애니메이션 · 상태', this.animInfo));

    this.poseEditor = new PoseEditor(this.storage);
    this.poseEditor.load();
    if (this.renderer) loadSettings(this.renderer.anim, this.storage);
    this.buildItems();
    this.root.addEventListener('pointerup', () => setTimeout(() => this.canvas.focus({ preventScroll: true }), 0));
    this.highlight();
  }

  // ------------------------------------------------------------ items

  private buildItems(): void {
    const w = this.world, f = w.flags;
    const flag = (label: string, key: keyof WorldFlags): Item => ({ kind: 'flag', label, get: () => f[key], set: (v) => { f[key] = v; } });
    const groups: { title: string; items: Item[] }[] = [];
    groups.push({
      title: '테스트 기능',
      items: [
        flag('무적', 'god'),
        flag('무한 체력', 'infiniteHp'),
        flag('와이어 쿨타임 제거', 'noWireCooldown'),
        flag('무한 공중 대시', 'infiniteAirDash'),
        flag('적 AI 정지', 'aiStop'),
        { kind: 'button', label: '적 초기화', run: () => w.resetEnemies() },
        { kind: 'button', label: '플레이어 초기화 (체크포인트)', run: () => w.respawn() },
        { kind: 'button', label: '보스전 재시작', run: () => w.restartBoss() },
        flag('충돌 범위 표시', 'showColliders'),
        flag('공격 판정 표시', 'showHitboxes'),
        flag('본(뼈대) 표시', 'showBones'),
        flag('적 시야 표시', 'showVision'),
        flag('검격 이펙트 기준점·프레임 표시', 'showSlashFx'),
        { kind: 'num', label: '게임 속도', get: () => w.timeScale, set: (v) => { w.timeScale = v; }, min: 0.1, max: 2, step: 0.05, def: 1 },
        { kind: 'flag', label: '키 안내 표시', get: () => this.renderer?.showKeyGuide ?? true, set: (v) => { if (this.renderer) this.renderer.showKeyGuide = v; } },
        { kind: 'flag', label: '일시정지', get: () => w.time.paused, set: (v) => { w.time.paused = v; } },
        { kind: 'button', label: '1틱 진행 (일시정지 중, 검격 프레임 확인)', run: () => { w.time.paused = true; w.debugSteps++; } },
      ],
    });
    const story = w.director instanceof StoryDirector ? w.director : null;
    if (story) {
      // developer-only: never saved, not reachable from normal play (명세 8)
      groups.push({
        title: '튜토리얼 (개발용)',
        items: [
          { kind: 'button', label: '모든 능력 해금 (이번 실행만, 저장 안 함)', run: () => { story.devUnlockAll(); this.flash('모두 해금 (저장 안 함)'); } },
          { kind: 'button', label: '다음 단계로 건너뛰기', run: () => story.devSkipTo(story.stepIndex + 1) },
          { kind: 'button', label: '이전 단계로', run: () => story.devSkipTo(story.stepIndex - 1) },
          { kind: 'button', label: '튜토리얼 끝으로 (엔딩)', run: () => story.devSkipTo(15) },
          { kind: 'num', label: '초상화 배율', get: () => this.renderer?.storyR.portraitScale ?? 1, set: (v) => { if (this.renderer) this.renderer.storyR.portraitScale = v; }, min: 0.7, max: 1.3, step: 0.05, def: 1 },
        ],
      });
    }
    const s2 = w.director instanceof Stage02Director ? w.director : null;
    if (s2) {
      groups.push({
        title: '개발용 · STAGE 02 밤의 항구',
        items: [
          { kind: 'button', label: '모든 능력 해금 (이번 실행만, 저장 안 함)', run: () => { s2.devUnlockAll(); this.flash('모두 해금 (저장 안 함)'); } },
          ...w.gimmicks.checkpoints.map((c): Item => ({ kind: 'button', label: `체크포인트 · ${c.label}`, run: () => s2.devGoTo(c.id) })),
        ],
      });
    }
    const s3 = w.director instanceof Stage03Director ? w.director : null;
    if (s3) {
      groups.push({
        title: '개발용 · STAGE 03 중공업 제련 시설',
        items: [
          ...w.gimmicks.checkpoints.map((c): Item => ({ kind: 'button', label: `체크포인트 · ${c.label}`, run: () => s3.devGoTo(c.id) })),
          { kind: 'button', label: '마지막 격벽 열기 (개발용, 최종보스 없음)', run: () => { w.gimmicks.setDoor('bossGate', true); this.flash('격벽 개방 (저장 안 함)'); } },
        ],
      });
    }
    const s4 = w.director instanceof Stage04Director ? w.director : null;
    if (s4) groups.push({ title: '개발용 · STAGE 04 지하 생명공학 연구소', items: w.gimmicks.checkpoints.map((c): Item => ({ kind: 'button', label: `체크포인트 · ${c.label}`, run: () => s4.devGoTo(c.id) })) });
    const raid = w.director instanceof RaidDirector ? w.director : null;
    if (raid) {
      // developer-only: never saved (명세 20: unlock timing is not decided)
      groups.push({
        title: '네 번째 습격 (개발용)',
        items: [
          { kind: 'button', label: '오프닝 건너뛰기', run: () => raid.devSkipOpening() },
          { kind: 'button', label: '모든 능력 해금 (이번 실행만, 저장 안 함)', run: () => { raid.devUnlockAll(); this.flash('모두 해금 (저장 안 함)'); } },
          { kind: 'flag', label: '스탠딩 호흡 애니메이션', get: () => STANDING_SETTINGS.breathe, set: (v) => { STANDING_SETTINGS.breathe = v; } },
          { kind: 'flag', label: '스탠딩 페이드', get: () => STANDING_SETTINGS.fade, set: (v) => { STANDING_SETTINGS.fade = v; } },
          { kind: 'num', label: '스탠딩 일러스트 배율', get: () => this.renderer?.storyR.portraitScale ?? 1, set: (v) => { if (this.renderer) this.renderer.storyR.portraitScale = v; }, min: 0.7, max: 1.3, step: 0.05, def: 1 },
        ],
      });
    }
    groups.push({
      title: '구역 이동',
      items: w.stage.zones.map((z): Item => ({ kind: 'button', label: z.name, run: () => (raid ? raid.devTeleport(z.id) : w.teleport(z.id)) })),
    });
    let cur: { title: string; items: Item[] } | null = null;
    for (const meta of TUNING_META) {
      const title = `조작감 · ${GROUP_LABELS[meta.group]}`;
      if (!cur || cur.title !== title) { cur = { title, items: [] }; groups.push(cur); }
      cur.items.push(this.tuningItem(meta));
    }
    if (this.renderer) groups.push(...this.characterGroups());
    groups.push({
      title: '설정 저장',
      items: [
        { kind: 'button', label: '지금 저장 (LocalStorage)', run: () => { saveTuning(w.tuning, this.storage); this.flash('설정 저장됨'); } },
        { kind: 'button', label: '모든 수치 기본값 복원', run: () => { resetTuning(w.tuning); saveTuning(w.tuning, this.storage); this.flash('기본값으로 복원'); } },
      ],
    });

    for (const g of groups) {
      const list = el('div', 'dp-list');
      this.sectionStarts.push(this.items.length);
      for (const it of g.items) {
        const row = el('div', `dp-row dp-${it.kind}`);
        row.dataset.label = it.label;
        row.append(el('span', 'dp-name', it.label), el('span', 'dp-val'));
        const idx = this.items.length;
        row.addEventListener('click', () => { this.selected = idx; this.activate(); this.highlight(); });
        it.el = row;
        list.appendChild(row);
        this.items.push(it);
      }
      this.root.appendChild(section(g.title, list));
    }
  }

  /** 캐릭터 애니메이션 sections: preview, parts, physics, save / export / import. */
  private characterGroups(): { title: string; items: Item[] }[] {
    const anim = this.renderer!.anim;
    const pv = anim.preview;
    const clipNames = ['(게임 상태)', ...Object.keys(CLIPS)];
    const save = () => { clearTimeout(this.charTimer); this.charTimer = window.setTimeout(() => saveSettings(anim, this.storage), 250); };
    const part = () => anim.rig.parts[this.partIndex];
    const D = 180 / Math.PI;
    const num = (label: string, get: () => number, set: (v: number) => void, min: number, max: number, step: number, def: number): Item =>
      ({ kind: 'num', label, get, set: (v) => { set(v); save(); }, min, max, step, def });
    const flagI = (label: string, get: () => boolean, set: (v: boolean) => void): Item => ({ kind: 'flag', label, get, set: (v) => { set(v); save(); } });
    const P = () => anim.physics.params;
    const def = defaultPhysics();
    /** clip edited by the pose editor: the previewed clip (a key pose is chosen on it) */
    const editClip = (): string | null => (pv.clip && CLIPS[pv.clip] ? pv.clip : null);
    const pony: Item[] = [];
    def.ponytail.joints.forEach((j, i) => {
      const n = ['뿌리', '중간', '끝'][i];
      pony.push(num(`포니테일 ${n} 강성`, () => P().ponytail.joints[i].stiffness, (v) => { P().ponytail.joints[i].stiffness = v; }, 1, 400, 1, j.stiffness));
      pony.push(num(`포니테일 ${n} 감쇠`, () => P().ponytail.joints[i].damping, (v) => { P().ponytail.joints[i].damping = v; }, 0, 60, 0.5, j.damping));
      pony.push(num(`포니테일 ${n} 최대 회전(°)`, () => P().ponytail.joints[i].maxAngle, (v) => { P().ponytail.joints[i].maxAngle = v; }, 0, 120, 1, j.maxAngle));
    });
    pony.push(num('포니테일 중력', () => P().ponytail.gravity, (v) => { P().ponytail.gravity = v; }, 0, 3000, 10, def.ponytail.gravity));
    pony.push(num('포니테일 관성', () => P().ponytail.inertia, (v) => { P().ponytail.inertia = v; }, 0, 3, 0.05, def.ponytail.inertia));
    pony.push(num('포니테일 공기 저항', () => P().ponytail.drag, (v) => { P().ponytail.drag = v; }, 0, 5, 0.05, def.ponytail.drag));
    const b = () => P().bust;
    const bust: Item[] = [
      flagI('가슴 흔들림 사용', () => b().enabled, (v) => { b().enabled = v; }),
      num('가슴 강성', () => b().stiffness, (v) => { b().stiffness = v; }, 1, 400, 1, def.bust.stiffness),
      num('가슴 감쇠', () => b().damping, (v) => { b().damping = v; }, 0, 60, 0.5, def.bust.damping),
      num('가슴 수평 강도', () => b().strengthX, (v) => { b().strengthX = v; }, 0, 30, 0.5, def.bust.strengthX),
      num('가슴 수직 강도', () => b().strengthY, (v) => { b().strengthY = v; }, 0, 10, 0.1, def.bust.strengthY),
      num('가슴 회전 강도', () => b().rotationStrength, (v) => { b().rotationStrength = v; }, 0, 3, 0.05, def.bust.rotationStrength),
      num('가슴 착지 반동', () => b().landingRebound, (v) => { b().landingRebound = v; }, 0, 5, 0.05, def.bust.landingRebound),
      num('가슴 최대 수평 이동(px)', () => b().maxX, (v) => { b().maxX = v; }, 0, 4, 0.1, def.bust.maxX),
      num('가슴 최대 수직 이동(px)', () => b().maxY, (v) => { b().maxY = v; }, 0, 6, 0.1, def.bust.maxY),
      num('가슴 최대 회전(°)', () => b().maxRotation, (v) => { b().maxRotation = v; }, 0, 15, 0.5, def.bust.maxRotation),
      num('가슴 호흡 크기(px)', () => b().breathing, (v) => { b().breathing = v; }, 0, 2, 0.05, def.bust.breathing),
    ];
    const jk = () => P().jacket;
    const jacket: Item[] = [
      num('재킷 꼬리 강성', () => jk().joints[0].stiffness, (v) => { jk().joints.forEach((j) => { j.stiffness = v; }); }, 1, 400, 1, def.jacket.joints[0].stiffness),
      num('재킷 꼬리 감쇠', () => jk().joints[0].damping, (v) => { jk().joints.forEach((j) => { j.damping = v; }); }, 0, 60, 0.5, def.jacket.joints[0].damping),
      num('재킷 꼬리 뒤쪽 최대(°)', () => jk().joints[0].maxAngle, (v) => { jk().joints.forEach((j) => { j.maxAngle = v; }); }, 0, 90, 1, def.jacket.joints[0].maxAngle),
      num('재킷 꼬리 앞쪽 최대(°)', () => -(jk().joints[0].minAngle ?? 0), (v) => { jk().joints.forEach((j) => { j.minAngle = -v; }); }, 0, 90, 1, -(def.jacket.joints[0].minAngle ?? 0)),
      num('재킷 중력', () => jk().gravity, (v) => { jk().gravity = v; }, 0, 3000, 10, def.jacket.gravity),
      num('재킷 관성', () => jk().inertia, (v) => { jk().inertia = v; }, 0, 3, 0.05, def.jacket.inertia),
    ];
    return [
      {
        title: '캐릭터 애니메이션 · 재생',
        items: [
          { kind: 'flag', label: '관절·관절선·피벗 표시', get: () => this.world.flags.showBones, set: (v) => { this.world.flags.showBones = v; } },
          { kind: 'choice', label: '애니메이션 선택', options: () => clipNames, get: () => Math.max(0, clipNames.indexOf(pv.clip ?? '(게임 상태)')), set: (i) => { pv.clip = i === 0 ? null : clipNames[i]; pv.time = 0; } },
          { kind: 'flag', label: '재생 / 일시정지', get: () => pv.playing, set: (v) => { pv.playing = v; } },
          { kind: 'flag', label: '반복 재생', get: () => pv.loop, set: (v) => { pv.loop = v; } },
          { kind: 'num', label: '재생 속도', get: () => pv.speed, set: (v) => { pv.speed = v; }, min: 0.05, max: 3, step: 0.05, def: 1 },
          { kind: 'button', label: '프레임 이동 ▶ (1/60s)', run: () => this.stepPreview(1) },
          { kind: 'button', label: '프레임 이동 ◀ (1/60s)', run: () => this.stepPreview(-1) },
          { kind: 'num', label: '클립 시간 (0~1)', get: () => pv.time, set: (v) => { pv.time = v; pv.playing = false; }, min: 0, max: 1, step: 0.01, def: 0 },
          { kind: 'flag', label: '좌우 반전 테스트', get: () => pv.flip, set: (v) => { pv.flip = v; } },
          { kind: 'flag', label: '원본 이미지와 나란히 비교', get: () => anim.display.showReference, set: (v) => { anim.display.showReference = v; } },
          { kind: 'flag', label: '조립 검증 모드 (기본 자세 · 애니메이션/물리 정지)', get: () => anim.display.assemblyCheck, set: (v) => { anim.display.assemblyCheck = v; } },
          { kind: 'num', label: '조립 검증 겹치기 불투명도', get: () => anim.display.overlayAlpha, set: (v) => { anim.display.overlayAlpha = v; }, min: 0, max: 1, step: 0.05, def: 0.5 },
          { kind: 'num', label: '조립 검증 비교 배율', get: () => anim.display.compareScale, set: (v) => { anim.display.compareScale = v; }, min: 1, max: 3, step: 1, def: 2 },
          { kind: 'flag', label: '보조 물리 사용 (포니테일·가슴·재킷)', get: () => anim.display.secondaryPhysics, set: (v) => { anim.display.secondaryPhysics = v; } },
          { kind: 'num', label: '전체 표시 스케일 (시각 전용)', get: () => anim.display.scale, set: (v) => { anim.display.scale = v; }, min: 0.5, max: 2, step: 0.05, def: 1 },
          { kind: 'button', label: '포즈 초기화', run: () => { pv.clip = null; pv.time = 0; pv.playing = true; pv.flip = false; applySettings(anim, { parts: {}, physics: anim.physics.params }); save(); this.flash('포즈 초기화'); } },
        ],
      },
      {
        title: '캐릭터 애니메이션 · 모션 검수',
        items: [
          { kind: 'flag', label: '파츠 경계 표시', get: () => anim.display.partBounds, set: (v) => { anim.display.partBounds = v; } },
          { kind: 'flag', label: '무기 부착 지점 · 투사체 생성 위치 표시', get: () => anim.display.sockets, set: (v) => { anim.display.sockets = v; } },
          { kind: 'flag', label: '공격 판정 미리보기 (공격 클립)', get: () => anim.display.attackPreview, set: (v) => { anim.display.attackPreview = v; } },
          { kind: 'flag', label: '피격 판정 표시 (충돌 범위)', get: () => this.world.flags.showColliders, set: (v) => { this.world.flags.showColliders = v; } },
          { kind: 'flag', label: '레퍼런스 포즈 나란히 비교', get: () => anim.display.refPose, set: (v) => { anim.display.refPose = v; } },
          { kind: 'choice', label: '키 선택 (미리보기 클립)', options: () => editClip() ? CLIPS[editClip()!].keys.map((k, i) => `${i + 1}: t=${k.t}`) : ['(클립 선택 필요)'],
            get: () => this.poseKey, set: (i) => { this.poseKey = i; const c = editClip(); if (c) { pv.time = CLIPS[c].keys[i]?.t ?? 0; pv.playing = false; } } },
          { kind: 'choice', label: '관절 선택', options: () => [...POSE_CHANNELS], get: () => this.poseChannel, set: (i) => { this.poseChannel = i; } },
          { kind: 'num', label: '관절 값 (각도° / root px)', get: () => (editClip() ? this.poseEditor.get(editClip()!, this.poseKey, POSE_CHANNELS[this.poseChannel]) : 0),
            set: (v) => { const c = editClip(); if (c) this.poseEditor.set(c, this.poseKey, POSE_CHANNELS[this.poseChannel], v); }, min: -360, max: 360, step: 1, def: 0 },
          { kind: 'button', label: '이전 키 값을 이 키로 복사', run: () => { const c = editClip(); if (c) this.poseEditor.copyKey(c, this.poseKey - 1, this.poseKey); } },
          { kind: 'button', label: '이 클립 편집 되돌리기', run: () => { const c = editClip(); if (c) { this.poseEditor.revert(c); this.flash('클립 되돌림'); } } },
          { kind: 'button', label: '편집한 포즈 JSON 내보내기 (파일 + 클립보드)', run: () => this.exportPoses() },
          { kind: 'button', label: '포즈 JSON 가져오기 (파일)', run: () => this.importPoseFile() },
          { kind: 'button', label: '포즈 JSON 가져오기 (붙여넣기)', run: () => { const t = window.prompt('포즈 JSON 붙여넣기'); if (t) this.importPoseText(t); } },
        ],
      },
      {
        title: '캐릭터 애니메이션 · 파츠',
        items: [
          { kind: 'choice', label: '파츠 선택', options: () => anim.rig.parts.map((p) => `${p.name} (${p.bone.name})`), get: () => this.partIndex, set: (i) => { this.partIndex = i; } },
          num('파츠 X 오프셋', () => part().offsetX, (v) => { part().offsetX = v; anim.partOverrides.add(part().name); }, -16, 16, 0.5, 0),
          num('파츠 Y 오프셋', () => part().offsetY, (v) => { part().offsetY = v; anim.partOverrides.add(part().name); }, -16, 16, 0.5, 0),
          num('파츠 회전(°)', () => part().rotation * D, (v) => { part().rotation = v / D; anim.partOverrides.add(part().name); }, -180, 180, 1, 0),
          num('파츠 크기', () => part().scale, (v) => { part().scale = v; anim.partOverrides.add(part().name); }, 0.25, 3, 0.05, 1),
          num('파츠 그리기 순서(z)', () => part().z, (v) => { part().zOverride = v; anim.partOverrides.add(part().name); }, -10, 200, 1, part().def.z),
          flagI('파츠 표시', () => part().visible, (v) => { part().visible = v; anim.partOverrides.add(part().name); }),
        ],
      },
      { title: '캐릭터 애니메이션 · 포니테일 물리', items: pony },
      { title: '캐릭터 애니메이션 · 가슴 물리', items: bust },
      { title: '캐릭터 애니메이션 · 재킷 물리', items: jacket },
      {
        title: '캐릭터 애니메이션 · 저장',
        items: [
          { kind: 'button', label: '캐릭터 설정 저장 (LocalStorage)', run: () => { saveSettings(anim, this.storage); this.flash('캐릭터 설정 저장됨'); } },
          { kind: 'button', label: '캐릭터 설정 기본값', run: () => { applySettings(anim, {}); saveSettings(anim, this.storage); this.flash('캐릭터 기본값'); } },
          { kind: 'button', label: 'JSON 내보내기 (파일 + 클립보드)', run: () => this.exportCharacter() },
          { kind: 'button', label: 'JSON 가져오기 (파일)', run: () => this.importCharacterFile() },
          { kind: 'button', label: 'JSON 가져오기 (붙여넣기)', run: () => this.importCharacterPrompt() },
        ],
      },
    ];
  }

  private charTimer = 0;

  /** Selected part: image size, rest top-left, pivot (bone joint), rotation / scale / offset, z (rig space px). */
  private partInfo(anim: Renderer['anim']): string {
    const p = anim.rig.parts[this.partIndex];
    if (!p) return '파츠       -';
    const b = p.bone.restWorld;
    const m = (MANIFEST.parts as Record<string, { w: number; h: number }>)[p.image];
    return `파츠       ${p.name} ${m ? `${m.w}x${m.h}` : ''} 위치(${p.def.x},${p.def.y}) 피벗 ${p.bone.name}(${Math.round(b.e)},${Math.round(b.f)}) `
      + `오프셋(${p.offsetX},${p.offsetY}) 회전 ${Math.round(p.rotation * 180 / Math.PI)}° 크기 ${p.scale} z ${p.z}${p.visible ? '' : ' (숨김)'}`;
  }

  /** 모션 검수: clip / key / reference pose name and the joint angles of the pose on screen. */
  private poseInfo(anim: Renderer['anim']): string {
    const cur = this.renderer!.inspector.current(anim);
    const c = CLIPS[cur.clip];
    if (!c) return '포즈       -';
    const k = keyIndexAt(c, cur.u);
    const ref = refPoseFor(cur.clip, cur.u, c.loop);
    const D = 180 / Math.PI;
    const ang = (['Pelvis', 'Spine', 'Head', 'UpperArmNear', 'ForearmNear', 'UpperArmFar', 'ForearmFar', 'ThighNear', 'ShinNear', 'ThighFar', 'ShinFar'] as const)
      .map((n) => `${n} ${Math.round(anim.rig.bone(n).angle * D)}`).join(' ');
    const edit = pvEditInfo(this, anim);
    return `포즈       ${cur.clip} 키 ${k + 1}/${c.keys.length} t=${cur.u.toFixed(3)} 기준 포즈 ${ref ? `${ref.id} (${ref.label})` : '-'}${edit}\n관절 각도  ${ang}  body ${Math.round(anim.rig.bodyRotation * D)} root(${anim.rig.rootOffsetX.toFixed(1)},${anim.rig.rootOffsetY.toFixed(1)})`;
  }

  stepPreview(frames: number): void {
    const anim = this.renderer?.anim;
    if (!anim) return;
    const pv = anim.preview;
    if (!pv.clip) { pv.clip = anim.baseClip; pv.time = 0; }
    pv.playing = false;
    const c = CLIPS[pv.clip];
    pv.time = Math.min(1, Math.max(0, pv.time + frames / 60 / c.duration));
  }

  private exportCharacter(): void {
    const text = exportSettings(this.renderer!.anim);
    this.lastExport = text;
    try { void navigator.clipboard?.writeText(text); } catch { /* clipboard blocked */ }
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = 'protagonist-character-settings.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch { /* download blocked */ }
    this.flash('JSON 내보냄');
  }

  private exportPoses(): void {
    const text = this.poseEditor.export();
    this.lastPoseExport = text;
    try { void navigator.clipboard?.writeText(text); } catch { /* clipboard blocked */ }
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = 'protagonist-pose-edits.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch { /* download blocked */ }
    this.flash(`포즈 JSON 내보냄 (${this.poseEditor.edited.size}개 클립)`);
  }

  /** Last exported pose JSON (tests / automation). */
  lastPoseExport = '';

  private importPoseFile(): void {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'application/json,.json';
    inp.onchange = () => { const f = inp.files?.[0]; if (f) void f.text().then((t) => this.importPoseText(t)); };
    inp.click();
  }

  importPoseText(text: string): boolean {
    try { const n = this.poseEditor.import(text); this.flash(`포즈 ${n}개 클립 가져옴`); return true; }
    catch { this.flash('포즈 JSON 오류'); return false; }
  }

  /** Last exported JSON (tests / automation). */
  lastExport = '';

  private importCharacterFile(): void {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'application/json,.json';
    inp.onchange = () => {
      const f = inp.files?.[0];
      if (f) void f.text().then((t) => this.importCharacterText(t));
    };
    inp.click();
  }

  private importCharacterPrompt(): void {
    const t = window.prompt('캐릭터 설정 JSON 붙여넣기');
    if (t) this.importCharacterText(t);
  }

  importCharacterText(text: string): boolean {
    try {
      importSettings(this.renderer!.anim, text);
      saveSettings(this.renderer!.anim, this.storage);
      this.flash('JSON 가져옴');
      return true;
    } catch {
      this.flash('JSON 오류');
      return false;
    }
  }

  private tuningItem(meta: TuningMeta): Item {
    const t = this.world.tuning;
    if (meta.bool) {
      return { kind: 'flag', label: meta.label, get: () => t[meta.key] !== 0, set: (v) => { t[meta.key] = v ? 1 : 0; this.scheduleSave(); } };
    }
    return {
      kind: 'num', label: meta.label, min: meta.min, max: meta.max, step: meta.step, def: DEFAULT_TUNING[meta.key],
      get: () => t[meta.key], set: (v) => { t[meta.key] = v; this.scheduleSave(); },
    };
  }

  private scheduleSave(): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => saveTuning(this.world.tuning, this.storage), 250);
  }

  // ------------------------------------------------------------ keyboard

  toggle(force?: boolean): void {
    this.visible = force ?? !this.visible;
    this.root.hidden = !this.visible;
    document.body.classList.toggle('debug-open', this.visible);
    this.panelFocus = true;
    this.input.clear(); // never leave game keys held across a context switch
    this.input.keyHandler = this.visible ? this.onKey : null;
    window.dispatchEvent(new Event('resize'));
    this.canvas.focus({ preventScroll: true });
    this.highlight();
  }

  /** Panel input context. Returns true when the key is consumed (game must not see it). */
  onKey = (code: string, e: KeyboardEvent): boolean => {
    if (code === 'F1' || code === 'Backquote') { e.preventDefault(); if (!e.repeat) this.toggle(false); return true; }
    if (code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) { this.panelFocus = !this.panelFocus; this.input.clear(); this.highlight(); }
      return true;
    }
    if (!this.panelFocus) return false; // game context: keys go to the game
    e.preventDefault();
    const big = e.shiftKey ? 10 : 1;
    switch (code) {
      case 'Escape': if (!e.repeat) this.toggle(false); break;
      case 'ArrowUp': this.move(-1); break;
      case 'ArrowDown': this.move(1); break;
      case 'PageUp': this.jumpSection(-1); break;
      case 'PageDown': this.jumpSection(1); break;
      case 'ArrowLeft': this.adjust(-big); break;
      case 'ArrowRight': this.adjust(big); break;
      case 'KeyZ': case 'Enter': case 'Space': if (!e.repeat) this.activate(); break;
      default: break;
    }
    this.highlight();
    return true;
  };

  move(d: number): void {
    const n = this.items.length;
    this.selected = (this.selected + d + n) % n;
  }

  jumpSection(d: number): void {
    const s = this.sectionStarts;
    let i = s.findIndex((start, k) => this.selected >= start && (k === s.length - 1 || this.selected < s[k + 1]));
    i = (i + d + s.length) % s.length;
    this.selected = s[i];
  }

  adjust(steps: number): void {
    const it = this.items[this.selected];
    if (it.kind === 'num') {
      const v = clamp(round(it.get() + it.step * steps, it.step), it.min, it.max);
      it.set(v);
    } else if (it.kind === 'flag') {
      it.set(steps > 0);
    } else if (it.kind === 'choice') {
      const n = it.options().length;
      it.set(((it.get() + Math.sign(steps) * Math.min(Math.abs(steps), 5)) % n + n) % n);
    }
  }

  activate(): void {
    const it = this.items[this.selected];
    if (it.kind === 'button') it.run();
    else if (it.kind === 'flag') it.set(!it.get());
    else if (it.kind === 'choice') it.set((it.get() + 1) % it.options().length);
    else it.set(it.def); // Z on a value restores its default
  }

  /** Select by label (tests / automation). */
  select(label: string): boolean {
    const i = this.items.findIndex((it) => it.label === label);
    if (i >= 0) { this.selected = i; this.highlight(); }
    return i >= 0;
  }

  private highlight(): void {
    this.ctxLabel.textContent = this.panelFocus ? '[패널 입력]' : '[게임 입력 — Tab 으로 패널]';
    this.root.classList.toggle('game-ctx', !this.panelFocus);
    this.items.forEach((it, i) => it.el?.classList.toggle('sel', i === this.selected));
    this.root.dataset.selected = this.items[this.selected]?.label ?? '';
    this.items[this.selected]?.el?.scrollIntoView?.({ block: 'nearest' });
    this.refreshValues();
  }

  private refreshValues(): void {
    for (const it of this.items) {
      const out = it.el?.querySelector('.dp-val') as HTMLElement | null;
      if (!out) continue;
      if (it.kind === 'num') {
        const v = it.get();
        out.textContent = fmt(v, it.step);
        out.classList.toggle('changed', Math.abs(v - it.def) > 1e-9);
      } else if (it.kind === 'flag') {
        out.textContent = it.get() ? 'ON' : 'OFF';
        it.el!.classList.toggle('on', it.get());
      } else if (it.kind === 'choice') {
        out.textContent = `◀ ${it.options()[it.get()] ?? '-'} ▶`;
      } else out.textContent = '▶';
    }
  }

  private flashTimer = 0;
  private flash(msg: string): void {
    this.world.fx.text(this.world.player.cx, this.world.player.box.y - 14, msg, '#ffd6ec');
    this.root.dataset.flash = msg;
    clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => { delete this.root.dataset.flash; }, 1500);
  }

  // ------------------------------------------------------------- update

  /** Called every rendered frame; text refresh is throttled. */
  update(now: number): void {
    if (!this.visible) return;
    if (now - this.lastStatsUpdate < 100) return;
    this.lastStatsUpdate = now;
    this.refreshValues();
    this.stats.textContent = debugStatsText(this.world, this.loop.fps);
    const anim = this.renderer?.anim;
    if (anim) {
      const ph = anim.physics;
      this.animInfo.textContent = [
        `크기       직립 ${RIG_DATA.height}px  머리 ${RIG_DATA.headHeight}px (${(RIG_DATA.height / RIG_DATA.headHeight).toFixed(1)}등신)  표시 ×${anim.display.scale}`,
        `클립       ${anim.keyInfo}${anim.preview.clip ? '  [미리보기]' : ''}`,
        `표정       ${anim.face.expression}${anim.face.eyesClosed ? ' (눈 감음)' : ''}  깜빡임 ${anim.face.blinks}회`,
        `포니테일   ${ph.ponytail.theta.map((t) => (t * 180 / Math.PI).toFixed(1) + '°').join(' / ')}  매달림 ${ph.ponytail.hang.toFixed(2)}`,
        `가슴       x ${ph.bust.ox.toFixed(2)} y ${ph.bust.oy.toFixed(2)}px  회전 ${(ph.bust.rot * 180 / Math.PI).toFixed(1)}°`,
        `재킷 꼬리  ${ph.jacket.theta.map((t) => (t * 180 / Math.PI).toFixed(1) + '°').join(' / ')}`,
        this.poseInfo(anim),
        this.partInfo(anim),
        anim.display.assemblyCheck ? `조립 검증   불일치 ${this.renderer!.assemblyDiff()}` : '조립 검증   꺼짐',
      ].join('\n');
    }
    const lines: string[] = [];
    for (const e of this.world.enemies) {
      if (!e.def.ai && e.def.kind !== 'boss') continue;
      const d = Math.round(Math.abs(e.cx - this.world.player.cx) / 16);
      lines.push(`<div class="dp-enemy a-${e.alert}"><span>${e.def.name}</span><span>${ALERT_LABEL[e.alert]}</span><span>${Math.max(0, Math.ceil(e.hp))}</span><span>${d}칸</span></div>`);
    }
    this.enemyList.innerHTML = lines.join('');
  }
}

function pvEditInfo(p: DebugPanel, anim: { preview: { clip: string | null } }): string {
  return anim.preview.clip ? `  편집 키 ${p.poseKey + 1} · ${POSE_CHANNELS[p.poseChannel]}${p.poseEditor.edited.size ? ` (편집된 클립 ${p.poseEditor.edited.size})` : ''}` : '';
}

/** Plain-text status block (exported for tests). */
export function debugStatsText(w: GameWorld, fps: number): string {
  const p = w.player, t = w.tuning, th = w.thread, c = w.combat;
  const yes = (b: boolean) => (b ? 'O' : '-');
  const tgt = th.target;
  const tgtText = !tgt ? '-' : tgt.kind === 'terrain' ? `지형 ${tgt.anchor.x.toFixed(0)},${tgt.anchor.y.toFixed(0)}` : `적 ${tgt.enemy.def.name}`;
  const atk = c.attack ? `${c.attack.id} f${c.frame}/${c.attack.startup + c.attack.active + c.attack.recovery}` : '-';
  return [
    `FPS        ${fps.toFixed(1)}   틱 60Hz 고정  속도 x${w.timeScale.toFixed(2)}${w.time.paused ? '  [일시정지]' : ''}`,
    `HP / MP    ${Math.ceil(p.hp)} / ${Math.floor(p.mp)}${t.mpEnabled ? '' : ' (MP 제한 꺼짐)'}`,
    `구역       ${w.zone.id} — ${w.zone.name}`,
    `위치       ${p.cx.toFixed(1)}, ${p.box.y.toFixed(1)}`,
    `속도       ${p.vel.x.toFixed(1)}, ${p.vel.y.toFixed(1)}  (|v| ${Math.hypot(p.vel.x, p.vel.y).toFixed(0)})`,
    `이동 상태  ${p.move}${p.dashJump ? ' +대시점프' : ''}`,
    `공격 상태  ${c.state}  ${atk}`,
    `무기       ${WEAPON_LABELS[c.prevWeapon]} < [${WEAPON_LABELS[c.weapon]}] > ${WEAPON_LABELS[c.nextWeapon]}`,
    `차지       ${c.charging ? `${(c.chargeFrames / 60).toFixed(2)}s / ${t.chargeTime.toFixed(2)}s${c.charged ? ' 완료' : ''}` : '-'}`,
    `지면 ${yes(p.grounded)}  벽 ${p.wallDir === 0 ? '-' : p.wallDir < 0 ? '좌' : '우'}  벽점프범위 ${p.wallNear === 0 ? '-' : p.wallNear < 0 ? '좌' : '우'}  천장 ${yes(p.ceilingTouch)}`,
    `표면       ${w.movement.surface.state(th.phase)}  법선 ${p.surfaceNormal.x.toFixed(2)},${p.surfaceNormal.y.toFixed(2)}  접선 ${p.surfaceTangent.x.toFixed(2)},${p.surfaceTangent.y.toFixed(2)}${p.corner ? `  모서리 ${p.corner.kind} ${p.corner.frame}/${p.corner.total}f` : ''}`,
    `공중 대시  ${w.flags.infiniteAirDash ? '∞' : `${p.airDashesLeft} / ${t.airDashCount}`}`,
    `와이어     ${th.phase}  방향 ${th.dir.x.toFixed(2)},${th.dir.y.toFixed(2)}  대상 ${tgtText}`,
    `와이어 쿨  ${Math.max(0, th.cooldown).toFixed(2)}s${th.ready ? ' 준비' : ''}  최근 ${th.lastResult ?? '-'} / 중단 ${th.lastAbort ?? '-'}`,
    `회전 무적  ${p.spinInvuln}f   피격 무적 ${p.invuln}f   히트스톱 ${w.time.hitstopFrames}f`,
    `검격       ${slashFxText(w)}`,
    `무적 ${w.flags.god ? 'ON' : 'OFF'}  무한HP ${w.flags.infiniteHp ? 'ON' : 'OFF'}  AI정지 ${w.flags.aiStop ? 'ON' : 'OFF'}  사망 ${w.deaths}`,
  ].join('\n');
}

function slashFxText(w: GameWorld): string {
  const list = w.fx.sprites;
  const cur = list.length ? list[list.length - 1] : null;
  const imp = w.combat.lastImpact;
  return `${cur ? `${cur.kind} ${w.fx.spriteFrame(cur) + 1}/${cur.frames}` : '-'}  활성 ${list.length}  자국 ${w.fx.groundMarks.length}  ${w.tuning.slashFxFps}fps` +
    `  충격파 ${imp ? `${imp.x.toFixed(0)},${imp.y.toFixed(0)}` : '-'}`;
}

function el(tag: string, cls = '', text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function section(title: string, body: HTMLElement): HTMLElement {
  const d = document.createElement('div');
  d.className = 'dp-section';
  d.append(el('div', 'dp-title', title), body);
  return d;
}

function clamp(v: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, v)); }
function round(v: number, step: number): number { return Math.round(v / step) * step; }

function fmt(v: number, step: number): string {
  const dec = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3;
  return v.toFixed(dec);
}
