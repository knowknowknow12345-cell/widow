# WIDOW, FORGOTTEN THREAD — Phase 01 웹 액션 프로토타입

브라우저에서 바로 실행되는 2D 하이스피드 액션 테스트 샌드박스입니다.
TypeScript + HTML5 Canvas 2D + Vite로 만들었고, 외부 이미지나 유료 에셋 없이 모든 그래픽을 코드로 그립니다.
핵심 검증 목표는 다음 연계입니다.

> 웹스윙 → 해제 → 관성 → 와이어 대시 → 적 접근 → 공중 검격 → 새 지형 연결 → 이탈

## 실행

```bash
npm install
npm run dev        # 개발 서버 http://localhost:5173 (0.0.0.0 바인딩)
npm run build      # 타입 체크 + 정적 빌드 → dist/
npm run preview    # 빌드 결과 미리보기 http://localhost:4173
npm run test       # Vitest 단위/시뮬레이션 테스트
npm run e2e        # (build 후) 실제 Chromium으로 조작 검증 + screenshots/
```

`dist/`는 `base: './'`로 빌드되므로 아무 정적 호스팅 경로에나 올릴 수 있습니다.

## 조작

| 키 | 동작 | 키 | 동작 |
|---|---|---|---|
| A / D | 이동 | W / S | 위·아래, 스윙 중 실 감기/풀기 |
| Space | 점프 / 벽차기 (S+Space: 발판 하강) | Shift | 대시 |
| 좌클릭 (J) | 검 공격, 유지 시 차지 | 우클릭 (K) | 특수 무기, S+우클릭: 실 폭풍 |
| Q (유지) | 웹스윙 | E | 와이어 대시 (도중 E: 취소) |
| V | 실 도약 (S+V: 낮은 각도) | C | 방어 / 누른 직후 패링 |
| Ctrl (Z) | 잠입 자세 | F | 암살 / 상호작용 |
| R | 실 구속 (MP 20) | T | 실 함정 (MP 10) |
| G | 실 감지 (MP 10) | 1 / 2 / 3 | 채찍 / 창 / 바늘 |
| F1 또는 ` | 디버그 패널 | Esc 또는 P | 일시정지 |
| F2 또는 7 | 초기 위치 복귀 | F3 또는 8 | 적 초기화 |
| F4 또는 9 | 무적 모드 | F5 또는 0 | 무한 마력 |

- 마우스로 조준합니다(실 앵커, 바늘). 레티클 색으로 가능 여부를 알 수 있습니다: 분홍 = 스윙 가능, 연분홍 = 와이어만 가능, 회색 = 불가.
- 브라우저가 F1~F5를 가로챌 수 있어서 모두 대체 키가 있습니다. 디버그 패널 버튼으로도 실행할 수 있습니다.
- 모든 키는 디버그 패널의 **키 설정**에서 바꿀 수 있고, LocalStorage에 저장됩니다.

## 테스트 스테이지

하나로 이어진 맵입니다. 디버그 패널의 구역 버튼으로 바로 이동할 수 있습니다.

| 구역 | 내용 |
|---|---|
| A 기본 이동 | 달리기·점프·대시, 원웨이 발판, 웅크리기 통로, 3/5/7칸 점프 거리 구덩이, 대시 거리 눈금 |
| B 수직 이동 | 벽차기 수직 통로, 좁은 벽 등반 통로, 천장 매달리기·이동 구간 |
| C 웹스윙 | 천장 보 연속 스윙, 길이 조절용 보, NO THREAD 표면, 도약 발판 |
| D 와이어 이동 | 와이어 대시 경로, 기둥, 장애물, 사선 지형 |
| E 전투 | 훈련 표적, 무한 체력 표적, 근접·원거리·공중형 적 |
| F 잠입 | 순찰병, 엘리트, 상자를 밟고 오르는 천장 매복 경로, 낮은 엄폐물, 유인물 |
| G 보스전 | 임시 보스 "중력술사"(예고 → 패턴 → 빈틈, 2페이즈) |

구역에 들어가면 체크포인트가 갱신됩니다. 낙사하면 체크포인트에서 복귀하고, 보스전에서 사망하면 보스전이 재시작됩니다.

## 디버그 패널 (F1 / `)

- **상태:** FPS, HP/MP, 구역, 위치/속도, 이동·전투 상태, 지면/벽/천장 접촉, 공중 대시 잔여, 실 연결 여부와 길이·장력·앵커, 히트스톱
- **기능:** 복귀, 적 초기화, 보스전 재시작, 무적, 무한 마력, 일시정지, 히트박스 표시, 시야 표시
- **구역 이동:** A~G
- **적 경계 상태:** 이름, 경계 단계(색상), HP, 거리
- **조작감 설정:** `TUNING_META`의 모든 값을 슬라이더로 조절합니다. 저장하면 LocalStorage(`wft.tuning.v1`)에 기록되고, 기본값으로 되돌릴 수도 있습니다. 기본값과 다른 값은 노란색으로 표시됩니다.
- **키 설정:** 변경(교체) / +(추가) / 기본값. 다른 동작에 묶여 있던 키는 자동으로 해제됩니다.
- 패널을 클릭한 뒤에도 포커스는 자동으로 캔버스로 돌아가므로 바로 조작을 이어갈 수 있습니다.

## 구조

```
src/
  core/       Game(브라우저 셸), GameWorld(DOM 없는 시뮬레이션), GameLoop(고정 60Hz),
              GameTime(히트스톱/일시정지), InputManager/Actions(입력 추상화), Effects
  physics/    Collision(스윕 AABB, 원웨이), Raycast, RopeConstraint
  player/     Player(상태 데이터), MovementController(이동 상태 머신)
  thread/     ThreadController, WebSwing, WireDash, ThreadJump, ThreadSkills(암살·구속·함정·감지·유인)
  combat/     AttackData(데이터 기반 기술), CombatController, CombatSystem, Hitbox/Hurtbox, Projectile
  enemies/    EnemyDefs, Enemy, EnemyAI(지각·경계 상태), EnemyManager, BossAI
  animation/  Bone, CharacterRig(19관절, IK), Clips(키프레임 데이터), SecondaryMotion, AnimationController
  rendering/  Renderer 및 Stage/Character/Thread/Enemy/Combat/Stealth/Debug 렌더러, Screen(스케일링)
  camera/     Camera(데드존, Look Ahead, 경계, 흔들림 분리)
  stages/     StageData(타입), TestStage(A~G 데이터)
  config/     Tuning(설정값과 메타데이터), Storage
  ui/         DebugPanel(HTML/CSS)
tests/        Vitest (GameWorld를 node에서 직접 구동)
scripts/      e2e.mjs / e2e-extra.mjs (Playwright), pose-gallery.mjs (애니메이션 클립 시트)
```

설계 원칙은 다음과 같습니다.

- 시뮬레이션(`GameWorld` 이하)에는 DOM/Canvas 코드가 없습니다. 렌더러는 상태를 읽기만 합니다.
- 충돌체(AABB)와 시각 포즈(관절 리그)는 완전히 분리되어 있습니다.
- 이동 레이어와 전투 레이어도 분리되어 있습니다. 공격 중에도 스윙이나 와이어가 유지됩니다.
- 수치는 모두 `Tuning`에 모여 있고, 기술은 `AttackData`, 애니메이션은 `Clips`, 스테이지는 `TestStage` 데이터로 정의됩니다.

## 알려진 한계

[DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md)의 "검증 범위와 한계"를 참고하세요.
