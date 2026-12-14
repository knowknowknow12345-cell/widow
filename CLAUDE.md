# CLAUDE.md — 작업 지침

WIDOW, FORGOTTEN THREAD 웹 2D 하이스피드 액션 프로토타입, 개정 2 (TypeScript + Canvas 2D + Vite). 키보드 전용.

## 절대 규칙
- 이 저장소는 ACTORS 프로젝트와 무관한 신규 프로젝트다. ACTORS 저장소를 수정하거나 그곳에 커밋하지 않는다.
- 원격 저장소가 없으면 임의로 만들지 않는다. 원격이 있을 때만 push한다.
- 구현되지 않은 기능을 완료로 표시하지 않는다. 직접 검증하지 못한 항목은 DEVELOPMENT_LOG.md에 "미검증"으로 남긴다.
- 외부 유료 에셋을 쓰지 않는다. 주인공은 사용자가 준 이미지(`assets/characters/protagonist/source/`, 현재 기준은 전신 레퍼런스 `reference_full_body.webp`)에서 만든 파츠만 쓰고, 그 외 그래픽은 코드로 그린다. 원본 이미지는 절대 덮어쓰지 않는다.
- 확정 조작키(←→↑↓ 이동/방향, Z 점프, X 공격·차지, C 대시, V 와이어, A/S 무기, ESC 일시정지)를 바꾸지 않는다. 마우스를 게임플레이에 쓰지 않는다.
- 미확정 시스템(암살, 잠입)은 테스트 입력으로만 둔다. 라벨에 `[테스트]`를 붙이고, 정식 키와 겹치지 않게 한다. 벽·천장 매달리기는 정식 기능이다("와이어 방향 제한 및 벽·천장 이동" 요구사항).
- 폐기된 시스템(웹스윙, 진자, 로프 길이/장력, 가드, 패링, 방패, 마우스 조준)을 다시 넣지 않는다.
- 이동은 즉각 조작이다(미끄러짐 제거 요구사항, 기존 가속/감속 설정보다 우선한다).
  - 수평 속도는 `방향키 × 속도`로 매 틱 직접 대입한다. 지상과 공중 모두 가속, 감속, 마찰, 관성을 넣지 않는다.
  - 예외는 대시, 공중 대시, 대시 점프(대시 속도 유지), 벽차기 잠금 0.04초, 와이어, 공격 돌진(`player.forceVelX`), 피격 넉백뿐이다. 끝나면 다음 틱에 바로 조작권을 돌려준다.
  - 시각적 관성(포니테일, 잔상)은 허용하지만 좌표와 충돌체에는 영향이 없어야 한다.
  - 관련 테스트: `movement.test.ts`의 "instant control", e2e의 즉시 정지/반전.
- 와이어 쿨타임: 적 `wireCooldown` 1.5초, 지형 `wireTerrainCooldown` 0(없음), 빗나감 `wireMissCooldown`.
- 와이어는 5방향(←, →, ↑, ↖, ↗)만 쏜다. 아래쪽(↓, ↙, ↘)은 금지이고 ↓는 방향 계산에서 뺀다. 방향은 `wireDirection()` 한 곳에서 계산한다(렌더러 조준 표시도 같은 함수를 쓴다).
- 벽·천장 이동은 `SurfaceClimbController`가 맡는다(벽 슬라이드는 없다).
  - 상태: `wallCling`/`wallClimb`/`ceilingCling`/`ceilingMove`/`corner`. 표면에 붙어 있는 동안 중력이 없고, 속도는 매 틱 방향키로 대입한다(미끄러짐·관성 없음).
  - 벽에서는 벽을 등진다(`facing = -clingDir`). 벽 방향 수평 와이어는 바깥쪽으로 바뀐다.
  - 모서리 전환은 `player.corner`의 두 축 경로를 `moveX/moveY`로 따라간다. 목표 위치와 중간 위치가 비어 있는지 먼저 확인하고, 막히면 공중 상태로 돌아간다. 전환 중 무적은 없다.
  - 연결 표면 탐색은 `CollisionWorld.solidAt/spanX/spanY`를 쓴다. 붙은 고체들은 하나의 면으로 합쳐진다. `noThread` 면에는 매달릴 수 없다.
  - 연속 벽차기가 벽 기어오르기보다 빨라야 한다(`surface.test.ts`가 검사). 벽 매달리기는 낙하 중(`vel.y >= 0`)에만 시작해서 상승 중의 벽차기를 끊지 않는다.
  - 포니테일과 재킷은 표면 상태에서 휴지 방향이 월드 아래쪽이다. 거꾸로 그리는 클립(`INVERTED_CLIPS`)은 `anim.facing`(반전된 facing)으로 그려야 하므로, 렌더러는 `player.facing` 대신 `anim.facing`을 쓴다.
  - 관련 테스트: `tests/surface.test.ts`, e2e의 I구역 항목.

## 주인공 스프라이트 리그 (주인공 스프라이트 및 관절 애니메이션 요구사항)
- 데이터가 기준이다: `rig.json`(본·피벗·휴지 각도·파츠 위치·z), `animations.json`(클립), `expressions.json`, `physics.json`. 코드에 위치/각도를 하드코딩하지 않는다.
- 파츠 PNG와 rig.json의 본 피벗·파츠 위치는 `scripts/build_from_reference.py`로만 만든다(전신 레퍼런스 → 원본 픽셀 격자 복원 → 라벨 → 64px 공유 격자 한 번 축소 → 파츠 분리 + 가려진 부분 채움). 파츠별 리사이즈는 금지. 라벨 규칙·얼굴 사각형·채움 폭은 스크립트 상단 상수이고 처리 내용은 `parts/EDITS.md`에 기록된다. z 값은 rig.json의 기존 값을 유지한다.
- `scripts/extract_sprites.py` / `edits_protagonist.py`는 첫 번째 분리형 시트용 구버전이다. 실행하면 현재 파츠를 덮어쓰므로 쓰지 않는다.
- 높이 64px은 `animation.test.ts`가 검사한다. 머리 높이(`headHeight`, `headTop`, `chinY`)는 레퍼런스에서 측정한 값이다(약 2.8등신. 스펙의 4등신과 충돌하며, 파츠별 리사이즈 금지 때문에 레퍼런스 비율을 유지했다 — 사용자 결정 대기). 파츠 위치를 바꾸면 `python3 scripts/compose_rig.py`로 휴지 자세를 확인한다.
- 리그 원점 x는 골반 아래다(몸 회전 피벗). 3/4 정면 그림이라 몸이 넓어 벽 IK에서 먼 쪽 팔다리는 벽까지 닿지 않고 벽 쪽으로 뻗는다(테스트가 이를 허용한다).
- 본 이름: Near/Far(카메라 기준). 왼쪽을 볼 때는 리그 전체를 반전한다. 클립 각도는 휴지 자세 대비 변화량(도).
- 2차 물리(`SpringPhysics`)는 고정 스텝 + 리그 공간 시뮬레이션이다. 충돌체·이동에 절대 영향을 주지 않는다. 바꾸면 `tests/physics.test.ts`(프레임레이트 독립, 반전, NaN, 텔레포트)를 통과시킨다.
- 그리기 순서는 동적이다: 클립의 `order`, 디버그 패널의 파츠 z. 표정은 클립의 `face`와 `FaceController`.
- 와이어/무기 그리기는 손 소켓(`rig.socket`)에서 한다. 와이어 판정 원점은 몸 중심 그대로다.
- 방어·패링·웹스윙·아래 방향 와이어 애니메이션은 만들지 않는다.

## 명령
- `npm run dev` / `npm run build` / `npm run preview`
- `npm run test` — Vitest. 변경 후 항상 실행한다.
- `npm run build && npm run e2e` — 실제 Chromium E2E. 결과 스크린샷은 `screenshots/`(git 제외)에 저장된다.
  - 브라우저에서 동작이 바뀌는 변경을 했다면 실행한다. e2e는 `dist/`를 쓰므로 반드시 build를 먼저 한다.
- `node scripts/pose-gallery.mjs` — 모든 애니메이션 클립의 포즈 시트를 `screenshots/pose-gallery.png`로 만든다(dev 서버 사용).
- `python3 scripts/build_from_reference.py` / `python3 scripts/compose_rig.py` — 파츠·rig 재생성(`screenshots/reference-labels.png`, `reference-parts.png`) / 휴지 자세 확인.

## 아키텍처 규칙
- `GameWorld`와 그 하위(core 로직, physics, player, thread, combat, enemies, animation)에는 DOM API를 쓰지 않는다. 테스트가 node에서 GameWorld를 직접 구동한다.
- 렌더러(`src/rendering`)와 UI(`src/ui`)는 상태를 읽기만 한다. 예외는 디버그 패널의 tuning/flags/timeScale 쓰기와, 시각 전용인 `renderer.anim`(미리보기·파츠·물리 수치) 쓰기다.
- 상태는 레이어별로 따로 둔다: 이동 `player.move`, 공격 `combat.state`, 차지 `combat.charging`, 와이어 `thread.phase`/`cooldown`, 무적 `player.invuln`(피격)/`player.spinInvuln`(회전).
- 게임 로직은 키 코드가 아니라 `Action`만 읽는다(`InputState`). 새 입력을 만들면 `ACTIONS`, `ACTION_LABELS`, `DEFAULT_BINDINGS`에 추가한다. 디버그 패널은 `InputManager.keyHandler`로 별도 입력 컨텍스트를 쓴다.
- 수치는 `src/config/Tuning.ts`에 둔다. 디버그 패널에 노출하려면 `TUNING_META`에 추가하고, min ≤ 기본값 ≤ max를 지킨다(테스트가 검사한다).
- 공격은 `AttackData.ts`, 애니메이션은 `assets/characters/protagonist/animations.json`, 레벨은 `TestStage.ts`에 데이터로 추가한다.
- 충돌체(`player.box`)는 시각 포즈와 독립적이다. 애니메이션이 충돌체를 바꾸지 않는다.
- 위치는 반드시 `CollisionWorld.moveX/moveY`(스윕)를 거쳐 바꾼다. 직접 대입하면 터널링이 생긴다. 예외는 텔레포트나 리스폰 뒤의 `depenetrate`다.
- 히트스톱이나 일시정지는 `GameTime`으로 처리한다. 메인 스레드를 막는 대기를 쓰지 않는다.
- 고정 60Hz 틱 기준 프레임 수와 `FIXED_DT`를 쓴다. 렌더 delta를 로직에 쓰지 않는다.

## 테스트 작성
- `tests/helpers.ts`의 `makeWorld(extraSolids, enemies)`로 평지 테스트 월드(바닥 y=400, 플레이어 x=200)를 만든다. 입력은 `run(w, frames, held, pressedFirst)`, `step(w, held, pressed, released)`, `until(w, cond, max)`로 넣는다.
- 실제 스테이지가 필요하면 `new GameWorld()`를 만들고 `teleport('C')` 등으로 이동한다(벽·천장 구조물은 `teleport('I')`). 스테이지 거리(구덩이 폭, 벽 높이)를 바꾸면 `tests/stage.test.ts`로 경로가 성립하는지 확인한다.
- 무작위 입력 견고성 테스트(enemies, phase7)는 NaN이 없는지, 지형에 겹치지 않는지 검사한다. 물리를 바꾼 뒤에는 반드시 이 테스트를 통과시킨다.

## 커밋
- Phase나 기능 단위로 커밋하고, DEVELOPMENT_LOG.md를 함께 갱신한다.
