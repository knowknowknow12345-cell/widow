# AGENTS.md — 코딩 에이전트(Codex 등)용 작업 지침

WIDOW, FORGOTTEN THREAD는 브라우저에서 실행되는 키보드 전용 2D 하이스피드 액션 프로토타입이다.
TypeScript + Canvas 2D(내부 해상도 640×360, 정수 배율) + Vite로 만든다.

이 파일은 Claude Code용 `CLAUDE.md`와 같은 규칙을 다른 에이전트에게 전한다.
- 시스템별 세부 규칙(리그, 검격 이펙트, 회전 베기, 오프닝 등)은 `CLAUDE.md`가 기준이다. 해당 시스템을 고치기 전에 `CLAUDE.md`의 그 절을 읽는다.
- 두 파일이 서로 다르면 `CLAUDE.md`를 따르고, 이 파일을 맞춰 고친다.
- `CLAUDE.md`는 지우거나 덮어쓰지 않는다.

## 저장소

- GitHub: https://github.com/knowknowknow12345-cell/widow, 기본 브랜치 `master`.
- 사용자가 달리 요청하지 않는 한 Widow 작업은 검증 후 최신 `master`에 병합하고 `origin/master`에 푸시한 뒤 반영을 확인한다.
- **ACTORS 프로젝트와 무관한 신규 게임이다.** ACTORS 저장소를 수정하거나 그곳에 커밋하지 않는다.
- 강제 푸시(`--force`)를 쓰지 않는다. API 키, 비밀번호, 토큰을 커밋하지 않는다.

## 명령

```bash
npm install
npm run dev          # 개발 서버 http://localhost:5173
npm run build        # tsc 타입 체크 + vite 빌드 → dist/
npm run test         # Vitest. 변경 후 항상 실행한다
npm run build && npm run e2e   # 실제 Chromium(Playwright) 키보드 E2E, 일곱 부분이 동시에 돈다. dist/를 쓰므로 build가 먼저다
npx tsc --noEmit     # 타입 체크만
```

- e2e와 `scripts/*-shots.mjs`는 Playwright와 Chromium이 필요하다.
- 화면 확인 스크립트(`node scripts/<name>-shots.mjs [outDir]`)는 `dist/`를 쓴다. 결과는 `screenshots/`에 저장되고 git에서 제외된다.
- 파이썬 스크립트(`scripts/build_*.py`)는 사용자가 준 원본 이미지에서 파츠와 프레임을 다시 만든다. 필요할 때만 실행한다. Pillow, numpy, scipy가 필요하다.

## 폴더 구조

```
src/
  core/       Game(브라우저 셸), GameWorld(DOM 없는 시뮬레이션), GameLoop(고정 60Hz), GameTime, InputManager/Actions, Effects
  physics/    CollisionWorld(스윕 AABB), Raycast
  player/     Player, MovementController, SurfaceClimbController(벽·천장)
  thread/     ThreadController(와이어), ThreadSkills
  combat/     AttackData(공격 데이터), CombatController, CombatSystem, Hitbox, Projectile
  enemies/    EnemyDefs, Enemy, EnemyAI, EnemyManager, BossAI, AtBossAI(STAGE 01), PortAI(STAGE 02), Sever(절단)
  gimmicks/   데이터로 배치하는 장치(문, 함정, 가시, 컨테이너, 제어기, 물)
  animation/  리그·클립·2차 물리·표정 (데이터: assets/characters/protagonist/*.json)
  rendering/  렌더러(상태를 읽기만 함), Screen, StoryRenderer(대화창·힌트·스탠딩 일러스트)
  story/      Dialogue, RaidDirector(새 게임: 네 번째 습격), RaidSave(wft.save.v2), Abilities, StoryDirector(이전 은신처)
  stages/     TestStage(A~I, ?stage=test), LabStage(연구 시설, 새 게임), SeungsaStage(STAGE 01), HideoutBaseStage(아지트), CheonhangStage(STAGE 02), HideoutStage(?stage=hideout)
  config/     Tuning(모든 조정 수치 + 메타), CharacterScale, CombatBalance, SlashFx, SpinFx
  audio/      Sfx (WebAudio 합성, 사운드 파일 없음)
  ui/         DebugPanel (F1 또는 `)
tests/        Vitest. GameWorld를 node에서 직접 구동한다
assets/       사용자가 준 원본(source/)과 그 원본에서 만든 파츠·프레임·글꼴(Galmuri11, SIL OFL)
scripts/      e2e, 화면 확인, 에셋 생성 스크립트
docs/         진행 문서 (RAID4_OPENING_PROGRESS.md = 오프닝·튜토리얼, STAGE01_SEUNGSA_PROGRESS.md = STAGE 01, INTERLUDE01_PROGRESS.md = 막간, HIDEOUT_BASE_PROGRESS.md = 아지트, STAGE02_CHEONHANG_PROGRESS.md = STAGE 02, INTERLUDE02_PROGRESS.md = STAGE 02 이후와 INTERLUDE 02)
docs/dev/     개발자 전용 비공개 스토리 설정 (STORY_SETTINGS_DEV.md, 게임에 넣지 않는다)
```

## 절대 규칙

- **조작키는 확정이다. 바꾸지 않는다.**
  - ←→↑↓ 이동·방향, Z 점프, X 공격·차지, C 대시, V 와이어, A/S 무기 순환, ESC 일시정지.
  - Enter는 대화와 메뉴에만 쓴다. 예외: STAGE 01 데이터 보관실 단말 조사(명세가 허용한 임시 조사 키).
  - 마우스를 게임플레이에 쓰지 않는다.
- **폐기된 시스템을 다시 넣지 않는다:** 웹스윙, 진자, 로프 길이·장력, 가드, 방어, 패링, 방패, 마우스 조준, 채찍, 아래 방향·대각선 와이어(와이어는 ←, →, ↑ 세 방향뿐이다).
- 무기는 근거리 한 칸(실 검/실 창), 원거리 한 칸(실 바늘/실 총), 보조 구속 폭탄이다(MEMORIES 명세, 이전의 "창은 다시 넣지 않는다"는 이 명세로 폐기됐다. 채찍은 여전히 넣지 않는다). A/S는 장착한 칸만 돈다. 장착은 ESC → WEAPONS에서 하고 전투·공격 중에는 거부한다. 데이터는 `src/config/Weapons.ts`, 수치와 확인 방법은 `docs/MEMORIES_PROGRESS.md`다. 쿨타임은 무기별로 흐르고 어떤 조작으로도 초기화되지 않는다. 차지 근거리 공격은 `abilities.chargedSword` 하나로 실 검과 실 창에 공통이고 지상에서만 모이고 나간다(공중 차지 베기는 명세 12.3으로 없앴다). 실 총과 폭탄은 차지가 없다. 벽·천장·와이어 중 차지 공격 없음. 차지를 모으는 동안 실 검은 전용 자세가 없다(이동 자세 유지, 차지는 이펙트·HUD로만 표시). 창·총 클립은 `scripts/author_anim_v12.py`(v5를 다시 돌리면 이것도 다시 돌린다), 그림은 `scripts/build_thread_weapons.py`로만 만든다.
- 미확정 시스템(암살, 잠입)은 `[테스트]` 입력으로만 둔다. 정식 기능으로 확정하지 않는다.
- 피해량, 차지 시간, 이동 속도, 점프 높이, 와이어 사거리는 요청 없이 바꾸지 않는다.
  - 검 공격 중 무적 없음(사용자 요청): 검 공격 자체에는 무적이 없고, 앞서 맞아서 남은 피격 무적(`player.invuln`)도 검 공격이 이어지는 동안(`player.swordOpen`, `CombatController`가 매 틱 설정)은 보호하지 않는다. 공격이 끝나면 남은 시간은 다시 유효하다. 예외는 와이어 회전 베기(`spinInvuln`)뿐이다. 바늘·폭탄은 이전 그대로다. 무적 여부는 `player.invulnerable`로만 판단한다. 컷신 보호는 `player.sceneSafe`다. 테스트: `tests/swordopen.test.ts`.
  - 검 대시 어택의 모션(사용자 요청)은 크게 내려베기다: 머리 위에서 시작해 판정 시작 뒤 약 5틱 만에 앞쪽 바닥까지 내려오고, 두 발은 바닥에 붙은 채 앞무릎은 굽고 뒷무릎은 펴지며 상체가 내려간다. 클립 `dashAtkSword`는 `python3 scripts/author_anim_v10.py`로 만든다(v5를 다시 돌리면 이것도 다시 돌린다). 검격(`slash_dash`)은 `SWORD_ATTACK_FX`의 `tilt`로 칼 궤적에 맞춰 기울인다. 판정·피해·프레임은 그대로다. 화면 확인: `npm run build && node scripts/dash-cut-shots.mjs [out.png] [left] [air] [nofx]`.
  - 천장 대시(사용자 요청): 천장에서 C는 `ceilingDash`다. 공중 대시와 속도·최대 시간·횟수가 같고 천장에 붙은 채로 달린다. C를 떼거나 시간이 다 되거나 벽에 닿으면 매달린 상태로 돌아가고 공중 대시가 회복된다. 천장이 끝나면 남은 시간은 공중 대시로 이어진다. ↓/Z는 떨어지고, X는 대시 어택(천장을 떠남)이다. 클립 `ceilingDash`는 `dash`를 180° 뒤집은 것이라 `dash`를 바꾸면 `python3 scripts/author_anim_v9.py`를 다시 돌린다. 테스트: `tests/ceilingdash.test.ts`.
  - STAGE 01 1차 플레이 피드백(사용자 요청): 승사전자 일반 적 피해 ×2(스폰별 `damageMul`, 튜토리얼·AT 보스 제외), 환경 함정 40(작동 1회당 한 번), 최대 체력 100 그대로. 전투 구역 적은 천장 해치로 등장한다(`ZONE_DROP`, `EnemySpawn.wave`). 자세한 내용은 CLAUDE.md "피해량"·"STAGE 01" 절.
  - STAGE 01 2차 플레이 피드백(사용자 요청): 일반 적 접촉 20·탄 30, AT 보스 접촉 40·패턴 50, 프레스는 고체(넘을 수 없음, 닿아도 피해 없음, 깔리면 즉사, 주기 2.05초), 창고 구덩이 바닥 상시 전기(40), 봉쇄 구역 2차 웨이브 4명 + 천장 투입 통로. 3차: 프레스 구간 천장을 빔 높이까지 내려 위로 넘어가는 길 차단.
  - STAGE 01 심문(사용자 요청): 최고 책임자에게 가는 걸음만 느린 걷기 클립 `walkSlow`(`player.scriptSlowWalk`), 데이터 보관실로 가는 걸음은 평소 이동 모션, 엔딩에 걸어 나가는 장면 없음, 멱살은 위도우의 가까운 팔 IK(`player.scriptUpper`, `grabCollar`/`grabSnap`). 클립 값의 출처는 `scripts/author_anim_v7.py`.
  - 메인 메뉴 "구간 선택"(사용자 요청)은 구간별 저장 모음이다: `src/story/PresetSaves.ts`의 `SECTIONS`(연구 시설, STAGE 01 체크포인트들, 보스 처치 후, 막간 두 장면, 아지트, STAGE 02 체크포인트들, INTERLUDE 02 세 장면과 휴식 기간). 고르면 v2에 쓰고 시작한다. 새 구간은 `SECTIONS`에 한 항목을 더한다(체크포인트·봉쇄 구역 id는 스테이지 데이터에서 읽음). 구간 저장에는 `RaidSave.section`이 붙고, 플레이어 자신의 진행만 `wft.save.v2.backup`에 남긴다(구간 저장이 백업을 덮지 않는다). "원래 진행으로 되돌리기"가 백업을 v2로 돌려놓는다. `wft.save.v1`은 건드리지 않는다. 튜토리얼 적 피해는 그대로(사용자 확인).
  - 크기 때문에 일괄 1.5배 하지 않는다.
  - 캐릭터 크기 때문에 카메라를 자동으로 축소하지 않는다.
- **에셋 규칙**
  - 외부 이미지나 유료 에셋을 쓰지 않는다.
  - 주인공, 스탠딩 일러스트, 검, 검격 이펙트는 사용자가 준 원본에서 스크립트로 만든다.
  - 그 밖의 그래픽은 코드로 그린다.
  - **원본 이미지(`assets/**/source/`)는 절대 덮어쓰지 않는다.**
  - 스탠딩 일러스트를 픽셀화하거나 다시 그리지 않는다.
  - 표정을 새로 그려 넣지 않는다. 위도우의 표정은 사용자가 준 9종뿐이다(`docs/WIDOW_STANDING_PROGRESS.md`).
- 저장 키 `wft.save.v1`(이전 은신처 저장)은 지우거나 덮어쓰지 않는다. 현재 저장은 `wft.save.v2`다.
- 네 번째 조직은 STAGE 01 명세로 승사전자(陞巳電子)로 정해졌다(전기세 절감용 AT 에너지 발전 연구, 위도우가 찾는 것과 무관). 고정 문장은 `src/story/Stage01Text.ts`에만 있고 고치지 않는다.
- 지어내지 않는다: 아포크라파의 설명·정체, 위도우의 과거(이름, 형사 시절, 남편, 반지, 아기 침대, 각성, 목적. INTERLUDE 02 꿈의 명세 원문만 예외), 선택형 스테이지의 기업명과 미확정 정보, AT 에너지의 색·물리 성질. 기준 문서는 `docs/STAGE01_SEUNGSA_PROGRESS.md`다.
- INTERLUDE 01(STAGE 01 클리어 뒤 막간): 고정 문장은 `src/story/Interlude01Text.ts`에만 있고 고치지 않는다. 그림은 `src/rendering/interlude/`(한소율·정보상은 사용자가 준 그림의 관절 리그: `docs/HAN_SOYUL_RIG.md`, `docs/INFORMANT_RIG.md`. 상관·사무실·복도는 임시 그림, 정식 디자인 아님). 저장 `RaidSave.interlude01`. 기준 문서 `docs/INTERLUDE01_PROGRESS.md`.
- **비공개 스토리 설정**은 `docs/dev/STORY_SETTINGS_DEV.md`에만 둔다. 게임 대사·데이터·디버그 UI·공개 빌드에 넣지 않는다(`tests/interlude01.test.ts`가 검사). 그 문서에 '미정'인 것은 정하지 않는다.
- 구현하지 않은 기능을 완료로 적지 않는다. 직접 검증하지 못한 항목은 `DEVELOPMENT_LOG.md`에 "미검증"으로 남긴다.

## GitHub Pages 배포 및 검증 필수 규칙 (사용자 지시, 모든 개발 작업에 적용)

- GitHub Pages와 Vercel 양쪽의 배포 호환성을 유지한다.
- 신규 이미지, 음원, JSON 등의 리소스를 추가할 때 프로덕션 빌드에 정상적으로 포함되는지 확인한다.
- 절대 경로 사용으로 인한 `/widow/` 하위 경로 문제를 방지한다.
- 개발 서버뿐만 아니라 `npm run build` 이후 프로덕션 환경에서도 테스트한다.
- 변경된 장면을 실제 브라우저에서 실행하고 시각적으로 검증한다.
- 단위 테스트 통과만으로 작업 완료를 판단하지 않는다.
- 검증 완료 후 커밋 및 푸시하고 `master`에 병합한다.
- GitHub Actions 배포 완료 후 실제 공개 사이트에서도 변경된 기능을 검증한다.
- 오류가 발견되면 원인을 수정하고 재검증한다.

확인 방법:
1. 푸시 전: `npm run test`, `npm run build`, `E2E_BASE=/widow/ npm run e2e`, `node scripts/pages-check.mjs`(`dist/`를 `/widow/` 아래에서 실행).
2. 배포 후: 해당 커밋의 "Deploy to GitHub Pages" 실행과 Vercel 상태가 성공인지 보고, `node scripts/pages-check.mjs https://knowknowknow12345-cell.github.io/widow/ [outDir] ['?stage=…' …]`에 변경한 장면의 주소를 넣어 찍힌 화면을 직접 본다.
3. 공개 사이트에서 확인하지 못한 항목은 "미검증"으로 보고한다.

## 아키텍처 규칙

- `GameWorld`와 그 하위(core 로직, physics, player, thread, combat, enemies, animation, story)는 DOM API를 쓰지 않는다. 테스트가 node에서 구동한다.
- 렌더러(`src/rendering`)와 UI(`src/ui`)는 상태를 읽기만 한다. 예외는 디버그 패널의 tuning·flags 쓰기와 시각 전용 `renderer.anim`이다.
- 게임 로직은 키 코드가 아니라 `Action`(`InputState`)만 읽는다.
  - 새 입력은 `ACTIONS`, `ACTION_LABELS`, `DEFAULT_BINDINGS`에 추가한다.
- 위치는 반드시 `CollisionWorld.moveX/moveY`(스윕)로 바꾼다. 직접 대입하면 터널링이 생긴다.
  - 예외는 텔레포트·리스폰 뒤의 `depenetrate`다.
- **로직은 고정 60Hz 틱**(`FIXED_DT`, 프레임 수)으로 돈다.
  - 렌더 delta를 로직에 쓰지 않는다.
  - 히트스톱과 일시정지는 `GameTime`으로 처리한다.
- **렌더 보간과 흔들림**
  - 렌더는 `prevX/prevY`와 `alpha`로 보간한다. 픽셀 맞춤은 `snapView` 한 곳에서만 한다.
  - 카메라를 따로 반올림하면 60Hz가 아닌 화면에서 흔들림(멀미)이 생긴다(`tests/renderjitter.test.ts`).
- **이동은 즉각 조작이다.**
  - 수평 속도는 `방향키 × 속도`를 매 틱 대입한다. 가속, 감속, 관성을 넣지 않는다.
  - 예외(대시, 와이어, 넉백 등)는 `CLAUDE.md`에 있다.
- 충돌체(`player.box`, 20×80)는 시각 포즈와 독립적이다. 애니메이션이 충돌체를 바꾸지 않는다.
- **데이터 위치**
  - 수치: `src/config/Tuning.ts`. 디버그 패널에 노출하려면 `TUNING_META`에 넣고 min ≤ 기본값 ≤ max를 지킨다.
  - 공격: `AttackData.ts`
  - 애니메이션: `animations.json`
  - 레벨: `TestStage.ts`, `LabStage.ts`, `SeungsaStage.ts`, `CheonhangStage.ts`
- 새 게임의 능력 잠금은 `world.abilities`다. 잠긴 기능의 코드를 지우지 말고 입구에서 막는다.

## 멱살 연출
- 최고 책임자는 멱살을 잡힌 동안 바닥에서 `CHIEF_LIFT`(9px)만큼 들린다(`Enemy.scriptLift`, 그림 전용, 충돌체는 그대로). 위도우의 손 IK도 같이 올라간다.

## 아지트 — 메인 스토리 거점 (기존 아지트 복원)
- 기준 문서는 `docs/HIDEOUT_BASE_PROGRESS.md`다. 바꾸면 같이 고친다.
- 맵은 `src/stages/HideoutBaseStage.ts`(`hideoutBase`)다. 최초 튜토리얼 은신처(`HideoutStage`)의 생활 공간(0~46칸) 데이터를 그대로 읽고, 오른쪽 훈련장(구덩이·탑·상자·더미·트리거)은 가져오지 않는다. 가구와 배경을 새로 그리거나 옮기지 않는다. 원래 데이터를 고치면 두 맵이 같이 바뀐다.
- 진행은 `HideoutDirector`(DOM 없음): 암전 → 페이드 인 + `HIDEOUT` 자막 → (첫 방문만) 위도우 독백과 게시판 안내 → 자유 행동. 안전 구역이다: 적·함정 없음, 능력 해금 없음. 대사, NPC, 상점, 강화, 가구를 임의로 추가하지 않는다. 고정 문장은 `BASE_TEXT`와 `Missions.ts`에만 있고 고치지 않는다.
- 두 지점(`BASE_SPOTS`)의 역할을 섞지 않는다: **사건 게시판**(`board`) = 메인 전투 임무 화면, **오른쪽 출입구**(`exit`) = 나중의 일상 탐색(지금은 독백만, `HideoutCallbacks.outing`이 연결점). 출입구로 임무에 출발하지 않는다. 새 기능은 지점을 더하고 `HideoutDirector.use`에 처리를 넣는다.
- 임무 데이터는 `src/story/Missions.ts`다. 상태(잠김·신규·완료)는 저장에서 계산하고 따로 저장하지 않는다. 출발은 `Game.missions`에 id로 등록한다(`stage02` → `Game.startStage02`). 등록되지 않은 임무는 "아직 준비 중" 안내 뒤 임무 화면으로 돌아온다. STAGE 02의 정보는 명세 45의 값이다. 게임 시작 전의 세 조직과 비공개 설정을 넣지 않는다. 화면은 `MissionRenderer`.
- 상호작용 키는 Z다(아지트 한정). 우선순위: 대화·메뉴 → 지점 상호작용(지상, 범위 안, 새로 누름) → 점프. 쓴 Z는 `InputState.EMPTY`로 막혀 점프로 새지 않는다. 임무 화면의 ESC는 한 단계 닫기이고 일시정지가 아니다(`ownsEscape`).
- 막간을 마친 저장은 아지트에서 이어진다(`Game.afterStage01`). 예외: STAGE 02에 출격 중(`stage02.active`)이면 그 스테이지의 마지막 체크포인트에서 이어진다. `RaidSave.hideout`은 진입 여부(`entered`), 독백 들음(`arrivalSeen`), 임무 화면 튜토리얼 완료(`missionTutorialDone`), 출발한 임무(`departReady`)이고, 없는 값은 기본값으로 읽는다.
- 개발용 진입 `?stage=base`(저장 안 함). 이전 튜토리얼 은신처는 `?stage=hideout`에 그대로 있다(기존 테스트가 쓴다). 화면 확인: `npm run build && node scripts/base-shots.mjs [outDir]`. 테스트: `tests/hideoutbase.test.ts`.

## STAGE 02 — 천항그룹 : 밤의 항구 (STAGE 02 구현)
- 기준 문서는 `docs/STAGE02_CHEONHANG_PROGRESS.md`, 자세한 규칙은 CLAUDE.md의 같은 절이다. 고치기 전에 둘 다 읽는다.
- 보스는 빅터 크로스(VICTOR CROSS)다(보스전 명세). STAGE 02 뒤의 이야기는 사용자 명세로 정해졌다: 빅터와 밀수업자의 죽음, 천항그룹 거래 기록 확보, STAGE 02 클리어, INTERLUDE 02, 휴식 기간. 기준 문서는 `docs/INTERLUDE02_PROGRESS.md`다. 그다음은 MEMORIES와 선택형 스테이지 명세를 따른다(아래 두 절). 그 밖의 이야기는 만들지 않는다(사용자가 따로 지시). 천항그룹 회장·대장, 의뢰인, 거래가 끊긴 이유를 지어내지 않는다.
  - 데이터 `src/enemies/VictorData.ts`(수치), 두뇌 `VictorAI.ts`, 방·저중력·가시·전환·초기화 `src/gimmicks/BossRoom.ts`, 장면 `src/story/Stage02Boss.ts`, 그림 `src/rendering/cheonhang/VictorSprite.ts`·`BossRoomArt.ts`. 대사는 명세 원문(`Stage02Text.ts`의 `BOSS_LINES`)이고 고치지 않는다.
  - 피해량은 명세 값이다(접촉 30, 소형 컨테이너 40, 내려치기 50, 낙하 직격 즉사, 충격파 40, 파편 30, 공중 돌진 40, 가시 즉사). 난이도는 준비·경고·속도·간격·개수·회복 시간으로만 맞춘다.
  - 인간형 보스 표준은 `HumanoidBoss.ts`다: 검 연격이 끝나면 0.8초 검격 무적, 바늘은 항상 들어가고 무적을 만들지 않는다. 무적은 AI를 멈추지 않는다. AT 보스에는 쓰지 않는다.
  - 저중력(`player`의 방 안 상태)은 2페이즈에만 켜지고 격파·사망·재시작·이탈 때 반드시 꺼진다. 대시·와이어·벽 이동 수치는 그대로다.
  - 방은 화면 크기다(안쪽 624 × 336, 보스전 개선 명세): 카메라는 고정(`CameraFrame.fixed`), HUD는 바닥 띠(`drawStripHud`)에 있다. 카메라 배율·캐릭터 크기·이동 속도·와이어 사거리로 맞추지 않는다. 와이어가 맞은편 벽에 닿지 않아서 2페이즈 가운데에 와이어 전용 케이블(`ThreadController.posts`)이 있다. 테스트: `tests/victorarena.test.ts`. 체력은 600, 전환은 300이다.
  - 방의 움직이는 고체 번호는 960000번대다. 다른 기믹과 번호가 겹치면 와이어 연결점이 엉뚱한 물체를 따라간다.
  - 파츠 없이 깰 수 있어야 한다(`tests/victorparts.test.ts`의 키 입력 전용 자동 플레이어 `victorbot.ts`). 확인: `npm run build && node scripts/victor-play.mjs [outDir] [최대 판 수]`(실제 브라우저·실제 키로 컷신부터 격파까지), `node scripts/victor-shots.mjs [outDir] [scene,p1,shift,p2,defeat] [배율]`. 테스트: `tests/victor*.test.ts`. 개발용 진입 `?stage=stage02&from=bossGate`.
- 새 스토리 대사는 사용자 승인 없이 쓰지 않는다. 고정 문장은 `src/story/Stage02Text.ts`에만 있다.
- 천항그룹의 비공개 설정은 말·문서·표지판·주석으로 드러내지 않는다. 시설과 물건의 흔적만 보여 준다.
- 맵 `src/stages/CheonhangStage.ts`, 소품 `CheonhangProps.ts`, 기믹 `src/gimmicks/`(가시, 컨테이너, 제어기, 물), 적 `src/enemies/PortAI.ts`, 진행 `src/story/Stage02Director.ts`, 저장 `RaidSave.stage02`, 그림 `src/rendering/cheonhang/`, 소리 `src/audio/HarborSounds.ts`.
- 예고 그림 = 실제 판정. 화면 밖 공격·낙하 금지. 가시와 압사는 즉사, 환경 함정 40, 최대 체력 100.
- 지형을 바꾸면 `tests/stage02map`, `stage02route`(자동 플레이어), `stage02gates-a~d`(와이어 없이 가는 길이 없는지 탐색)를 모두 돌린다.
- 시트는 `scripts/build_stage02_*.py`로만 만든다. 확인: `node scripts/stage02-shots.mjs`, `node scripts/stage02-play.mjs`(브라우저 전체 플레이), 개발용 진입 `?stage=stage02[&from=<체크포인트>]`.

## STAGE 02 이후 · INTERLUDE 02 (STAGE 02 클리어 후 시나리오)
- 기준 문서는 `docs/INTERLUDE02_PROGRESS.md`다(흐름, 저장 값, 자산, 확인 방법). 바꾸면 같이 고친다.
- 대사는 명세 원문이고 고치거나 더하지 않는다. `Stage02AfterText.ts`, `Interlude02Text.ts`에만 있고, 테스트가 `tests/fixtures/after-stage02-lines.txt`와 한 글자씩 비교한다.
- '남편'이라는 말은 꿈의 화자 이름으로 `Interlude02Text.ts`에, MEMORIES 카드의 명세 원문으로 `MemoriesText.ts`에, 회상 대사 원문으로 `MemoryScenes.ts`에만 쓴다(`tests/interlude01.test.ts`의 예외는 이 세 파일뿐). 이름, 얼굴, 생사, 경위, 아기 침대의 의미, 아이에 관한 일은 어디에도 넣지 않는다. 얼굴이 보이게 그리지 않는다.
- 꿈은 대화창까지 완전한 흑백이다(`Vhs.ts`). 말하는 동안 잡음을 올리지 않고, 화면을 빠르게 번쩍이지 않는다. 병원에는 흑백이 남지 않는다.
- 건너뛰기는 C 길게 누르기(`SkipHold`)이고 그 장면이 남길 값을 모두 저장한다. 거래 기록 조사는 자동 완료하지 않는다.
- 장면 그림은 `assets/scenes/`, `assets/characters/interlude02/`의 파일 하나씩이고 `scripts/build_scene_*.py`, `build_interlude02_people.py`로만 만든다. 위도우의 새 클립은 `scripts/author_anim_v11.py`다(v5를 다시 돌리면 이것도 다시 돌린다).
- 화면 확인: `npm run build && node scripts/interlude02-shots.mjs [outDir] [bar,dream,ward] [배율]`, `node scripts/stage02-after-shots.mjs [outDir] [finale,office,pc]`. 테스트: `tests/stage02after.test.ts`, `tests/interlude02.test.ts`.

## MEMORIES — 자유행동 (MEMORIES 자유행동 및 무기 확장 시스템)
- 기준 문서는 `docs/MEMORIES_PROGRESS.md`다(흐름, 저장, 자산, 임시 대사, 확인 방법). 바꾸면 같이 고친다.
- 흐름: 휴식 기간(`resting`)에 아지트 도착 → `Game.startMemories`(선택 화면) → `startMemory`(한 곳) → 아지트. **휴식 기간 하나에 장소 하나, 능력 하나**다. 한 기간에 여러 곳을 고르거나 이어서 방문하게 만들지 않는다. 규칙은 `src/story/Memories.ts`의 순수 함수에만 있다. 능력은 회상이 끝나고 습득 카드가 열리는 틱에 한 번만 주고 바로 저장한다. 다음 기간은 휴식으로 끝나는 스토리 장면이 `save.resting = true`로 연다(두 번째 기간은 선택형 스테이지 두 곳의 첫 클리어로 열린다. 그 장면은 미확정이라 임의로 만들지 않는다).
- 장소 안에서는 ←/→와 Z(조사)만 통한다. 전투·점프·대시·와이어를 넣지 않는다. 호감도, 신뢰도, 아르바이트, 행동력, 날짜, 수치화된 피로도를 만들지 않는다.
- 카드 문구와 회상 대사(`src/story/MemoryScenes.ts`)는 사용자 원문이다. 고치거나 더하지 않는다(`tests/fixtures/memory_dialogue.json`). `TEMP_*` 대사는 임시 독백이고 `src/story/MemoriesText.ts`에만 있다. 남편의 이름, 얼굴, 경위를 정하지 않는다. 과거의 남편과 남편 스탠딩은 임시이고 `assets/characters/memories/past/husband/`, `assets/portraits/husband/`의 파일만 바꿔 교체한다. 과거의 위도우는 사용자가 준 그림이다(`protagonist_past`).
- 엑스트라(`src/story/MemoryPeople.ts`)는 배경이다. 이름, 대화, 충돌, 판정을 넣지 않는다. 회상 중 현재의 위도우와 대사 글자에는 글리치를 걸지 않고, 화면을 번쩍이지 않는다.
- 배경은 `scripts/build_memory_*.py`(공용 `memory_pixels.py`)로만 만든다 → `assets/memories/<장소>/`. 맵 데이터는 `src/stages/MemoryStages.ts`, 그리기는 `MemoryRenderer`/`MemoriesRenderer`다.
- 개발용 진입 `?stage=memories[&place=shooting_range|breakwater|mountain_observatory]`(저장 안 함). 확인: `npm run build && node scripts/memories-shots.mjs [outDir] [select,<장소>,flow,fight]`(실제 키). 테스트: `tests/memories.test.ts`, `tests/weapons.test.ts`.

## 선택형 스테이지 · STAGE 03 중공업 제련 시설 (선택형 스테이지 시스템 및 STAGE 03 구현)
- 기준 문서는 `docs/STAGE03_FOUNDRY_PROGRESS.md`다(흐름, 실측값, 밸런스, 임시 수치, 확인 방법). 바꾸면 같이 고친다.
- 첫 MEMORIES 뒤 아지트에서 정보상의 연락(`PhoneCall`)이 한 번 오고 MISSION SELECT가 열린다. 데이터·규칙·저장은 `src/story/Routes.ts`(`RaidSave.routes`), 화면은 `MissionSelectMenu`/`MissionSelectRenderer`다. 네 스테이지는 순서가 없고 MEMORIES 능력을 요구하지 않는다(실 검과 실 바늘로 충분해야 한다).
- **STAGE 05 불법 지하 카지노, 06 화물철도 차량기지는 선택 화면과 데이터만 있다**(`built: false`, 진입 거부). 맵·적·보스·시나리오를 지어내지 않는다. 두 번째 MEMORIES는 서로 다른 두 스테이지의 첫 클리어로만 열리고, 미구현 스테이지를 클리어 처리해서 열지 않는다.
- STAGE 03의 최종보스는 **FURNACE**(퍼니스)다(사용자 명세). 쓰러뜨리면 화염 흡수 → 결과 화면 → MISSION SELECT이고 `clearRoute`가 첫 클리어를 한 번만 센다. 시설의 기업명은 짓지 않는다. 세부 규칙은 아래 'AT 흡수 · FURNACE' 절이다.
- 맵은 `src/stages/FoundryStage.ts`(`FS`), 이야기는 `Stage03Director`, 고정 문장은 `Stage03Text.ts`·`RoutesText.ts`에만 있고 고치지 않는다(`tests/fixtures/stage03-lines.txt`와 한 글자씩 비교).
- 중간보스 SCRAP CRUSHER는 `src/gimmicks/ScrapRun.ts`(강제 스크롤, 벨트, 톱날, 상자, 격벽, 초기화)다. 가속 모듈 없이 깰 수 있어야 하고 안에 수집품을 두지 않는다. 진행률은 위치로 계산한다. 연출이 끝나는 틱에 `scriptSpeedMul`이 1이어야 한다(남으면 달리기가 벨트에 밀린다).
- 용암(`lava`)·톱날(`saw`)·분쇄 구역은 무적·파츠와 무관한 즉사(`killPlayer`), 압축기(`crusher`)는 모두 압사(즉사, 사용자 요청: 피해형 압축기를 다시 만들지 않는다), 증기는 일반 피해, 벨트는 땅에 선 사람만 옮긴다.
- 적 4종은 `src/enemies/AtRobots.ts`(`EnemyDef.robot`), 그림 `RobotPeople`이다. 회복 드롭(`src/combat/Drops.ts`: HP 소형·대형, 특수 AT 캡슐)은 모든 스테이지 공통이고 적 하나에 한 번만 추첨한다.
- 그림: `FoundryRenderer` + `src/rendering/foundry/`. 시트는 `scripts/build_stage03_backdrop|rooms|props|robots.py`(공용 `foundry_pixels.py`), 카드는 `build_mission_cards.py`로만 만든다 → `assets/characters/stage03/`. 전화 자세는 `scripts/author_anim_v14.py`(v5를 다시 돌리면 이것도 다시 돌린다).
- 개발용 진입 `?stage=missions[&first]`, `?stage=stage03[&from=<체크포인트>]`(저장 안 함, `from=finalGate`가 FURNACE 앞). 확인: `npm run build && node scripts/stage03-play.mjs [outDir] [체크포인트|-] [촬영 간격(초)]`(실제 키로 끝까지, `LIMIT`초), `stage03-shots.mjs`, `robot-shots.mjs`, `routes-shots.mjs`. 테스트: `tests/stage03*.test.ts`, `foundrygimmicks`, `foundryparts`, `atrobots`, `drops`, `routes`. 지형을 바꾸면 `stage03map`, `stage03route`, `stage03crusher`를 모두 돌린다.

## STAGE 04 지하 생명공학 연구소 (지하 생명공학 연구소 스테이지 구현)
- 기준 문서는 `docs/STAGE04_BIOLAB_PROGRESS.md`다(구역, 장애물, 적, 파츠, 확인 방법, 남은 것). 바꾸면 같이 고친다.
- 최종 연구실 앞까지만 있다. **장윤지의 AT 이식, 변이한 모습, 보스전, 클리어를 만들지 않는다**(사용자가 따로 지시). 마지막 문은 "개발 중" 안내이고 클리어로 기록하지 않는다.
- 오프닝 대사는 사용자 원문이다(`Stage04Text.ts`, `tests/fixtures/stage04-lines.txt`와 한 글자씩 비교). 연구 기록은 명세 41의 내용만 담는다. 장윤지에게 이미 AT 능력이 있다는 암시, 복제체·양산 계획, 남편, 정보상의 정체를 넣지 않는다. 실패체에 국적·인종을 나타내는 특징을 넣지 않는다.
- 맵 `src/stages/BiolabStage.ts`(소스의 행 + `BL.drop` = 월드 행), 소품 `BiolabProps.ts`(그림 전용), 장애물 `src/gimmicks/Bio.ts`, 적 `src/enemies/Failures.ts`(`EnemyDef.failure`), 이야기 `Stage04Director`·`Stage04Opening`. 다른 스테이지의 장치(컨테이너, 물, 용암, 벨트, 톱날, 압축기, 전기 바닥, 가시)를 넣지 않는다. 조직에 끼어도 압사하지 않는다.
- 필수 길과 두 도전 구역은 파츠·MEMORIES 무기·특수 AT 없이 갈 수 있어야 한다. 지형을 바꾸면 `stage04map`, `stage04route`를 모두 돌린다.
- 연구 기록은 ↑로 조사한다(멈춰 있을 필요 없음, 닫기는 Z). Enter를 조사에 쓰지 않는다.
- 그림은 `scripts/build_stage04_*.py`(공용 `biolab_pixels.py`), 장윤지 스탠딩은 `scripts/build_standing_yunji.mjs`로만 만든다. 장윤지 스탠딩은 임시가 될 수 있다: 정식 그림이 오면 `assets/portraits/jang_yunji/`의 파일만 바꾼다.
- 개발용 진입 `?stage=stage04[&from=<체크포인트>][&parts=…]`(저장 안 함). 확인: `npm run build && node scripts/stage04-play.mjs [outDir] [way,phantom,carapace,superconductor,core_biolab]`(실제 키), `stage04-shots.mjs [outDir] [장소,… | opening | parts]`. 테스트: `tests/stage04*.test.ts`.

## AT 흡수 · 특수 AT · FURNACE (AT 능력 흡수 시스템 및 STAGE 03 최종보스 구현)
- 기준 문서는 `docs/AT_ABSORPTION_PROGRESS.md`다(흐름, 수치, 저장, 확인 방법). 바꾸면 같이 고친다.
- 흡수한 능력은 무기도 AT 파츠도 MEMORIES 능력도 아니다. 데이터는 `src/config/AtAbilities.ts`, 게이지는 `src/combat/SpecialAt.ts`(`world.special`), 저장은 `RaidSave.absorb`다. 새 능력은 데이터 한 항목 + `AttackData`의 `tech` 공격 + 그림으로 더한다. 시나리오에 없는 능력을 임의로 더하지 않는다.
- 능력마다 특수 AT가 따로 있고(최대 100, 1회 20) 일반 AT, HP, MEMORIES와 섞지 않는다. 발동이 확정된 틱에 한 번만 빠진다. 부족하면 같은 동작의 일반 베기만 나가고 중력장·화염·속성 반응은 없다. 회복은 출격, 휴식, 특수 AT 캡슐(+20)이고 체크포인트는 양을 기억만 한다.
- 중력 내려꽂아 베기 = 공중 ↓+X, 화염 올려베기 = 지상 ↑+X. 실 검·실 창만 된다. 화염 돌진 베기는 폐기됐다(다시 넣지 않는다). 화염 올려베기는 전진·상승하지 않고 발이 바닥에 붙어 있으며, 불은 검격 순간에만 있다. 클립은 `scripts/author_anim_v15.py`(v5를 다시 돌리면 이것도 다시 돌린다. 다음 빈 번호는 v16).
- 속성 오브젝트는 `src/gimmicks/AttrObjects.ts`(취약한 천장, 말린 사다리, 얼음, 용접물 등) 하나로 만든다. 일반 공격으로는 절대 반응하지 않는다. 필수 진행로에 두지 않는다(특수 AT가 없어도 스테이지는 끝까지 갈 수 있어야 한다). STAGE 03의 가속 모듈만 예외로 중력이 있어야 얻는다.
- 흡수 장면(`AbsorbScene`)과 FURNACE의 대사는 사용자 원문이다(`AbsorbText.ts`, `Stage03Text.ts`). 고치거나 더하지 않는다.
- FURNACE: 수치 `src/enemies/FurnaceData.ts`, 두뇌 `FurnaceAI.ts`, 자세·망치 `FurnaceRig.ts`, 방 `src/gimmicks/FurnaceRoom.ts`, 그림 `src/rendering/foundry/FurnaceSprite.ts`·`FurnaceArena.ts`. 패턴은 넷뿐이다(폭발 돌진, 용암 검기, 회전 분쇄, 2페이즈의 나선 화염). 공중 폭격, 화염 기둥, 회전 분쇄 중 탄막을 넣지 않는다. 바닥 충격파는 삭제됐다(사용자 요청). 다시 넣지 않는다. 그린 망치·고리 = 판정이다.
- 난이도는 준비·간격·속도·회복 시간으로만 맞춘다. 파츠·특수 AT 없이 깰 수 있어야 한다(`tests/furnacefight.test.ts`).
- 벽에 가만히 붙어 있으면 맞고, 벽에서 오르내리면 피할 수 있어야 한다(사용자 요청, `tests/furnacedodge.test.ts`). 용암 검기는 첫 네 번이 네 높이를 한 번씩, 그 뒤는 위도우의 높이다. 고철(`SCRAP`)은 회전 분쇄가 부딪힌 벽에만 떨어지고 피해는 30이다. 나선 화염의 `turn`·`every`·`burst`·`rest`·`speed`는 모든 조합을 계산해 고른 한 묶음이다. 하나만 바꾸면 안전지대나 피할 수 없는 곳이 생기므로 바꾼 뒤 `furnacedodge`를 돌린다. 탄막 각도 = 망치 각도(`s.turn`)다.
- 시설 피해 규칙(사용자 요청, `tests/facilitydamage.test.ts`): 접촉은 비행 24·지상 20, 시설 적의 총알과 방패 로봇의 주먹은 30.
- 검 넉백(사용자 요청): `CombatSystem.knocksBack`. 로봇·포탑·AT 보스는 검에 밀리지 않고, 일반 적은 세 번째 베기(`sword3`)와 창의 두 번째 찌르기(`spear2`)에만 밀린다. 걸으며 벤 적은 경직 중에도 접촉 피해를 준다(`Enemy.cutInPassing`): 옆걸음 베기가 무적처럼 되지 않게 한다.
- 전투 시트는 `scripts/build_furnace.py`, 스탠딩은 `scripts/build_standing_furnace.mjs`로만 만든다(코드로 그린 그림, 이미지 생성 없음).
- 확인: `npm run build && node scripts/absorb-shots.mjs [outDir] [harbor,objects,menu]`, `furnace-shots.mjs [outDir] [scene,p1,shift,p2,end] [배율]`, `furnace-play.mjs [outDir] [최대 판 수] [촬영 간격(초)]`(실제 키로 결과 화면까지). 테스트: `tests/absorb`, `furnace*.test.ts`. 개발용 진입 `?stage=stage03&from=finalGate`, `?stage=stage02&from=bossGate`.

## AT 파츠 (AT PARTS SYSTEM)
- 기준 문서는 `docs/AT_PARTS_PROGRESS.md`다. 바꾸면 같이 고친다. 데이터는 `src/config/AtParts.ts`, 저장은 `RaidSave.atParts`.
- 효과는 장착한 동안에만 작동한다. 효과 코드는 반드시 `GameWorld.parts`를 확인한다. 리프레시(와이어 연결 때 공중 대시 회복)와 릴리스(와이어 이동 중 Z·C 해제)를 항상 되는 동작으로 되돌리지 않는다.
- 리버스는 달리는 대시의 `dashDir`·`facing`만 바꾼다(`MovementController.turnDash`). 남은 대시 시간, 공중 대시 횟수, `dashAttackUsed`를 건드리지 않고 무적도 주지 않는다. 벽 부착(미끄러지지 않음)은 파츠와 무관한 기본 능력이다. 저장의 옛 id `steel_grip`은 `REPLACED`로 `reverse`가 된다.
- 장착·해제는 아지트 소파와 MISSION SELECT의 장비 화면에서만 한다(스테이지 안에서는 안 된다). 영구 소유, 중복 없음, 용량 6 + 코어 수. 인피니티·애프터이미지는 만들지 않는다(사용자가 따로 지시). 팬텀(대시 중 무적)은 대시가 끝나는 틱에 끝나고 즉사를 막지 못한다. 등딱지는 닿은 곳과 진행 방향이 모두 뒤일 때만 막는다. 새 조합이 무적이나 대시를 끝없이 잇게 만들지 않는다(`stage04parts`).
- 파츠는 진행에 필수가 아니다. STAGE 02는 파츠 없이 끝까지 갈 수 있어야 하고(`stage02route`), 숨은 아이템도 파츠 없이 얻을 수 있어야 한다(`stage02items`). STAGE 03의 가속 모듈은 중력 테크닉이 필요하다(사용자 명세).
- STAGE 02 지형을 바꾸면 위쪽 차단 검사 `tests/stage02seal.test.ts`도 돌린다.
- STAGE 02 오프닝은 `Stage02Opening`이다. 대사는 명세 원문이고 고치지 않는다. 처음 출발할 때 한 번만 나온다(`stage02.openingSeen`). 상대의 정체와 거래가 끊긴 이유, 직원의 이름과 결말을 넣지 않는다.
- 화면 확인: `npm run build && node scripts/parts-shots.mjs [outDir] [bar,base,menu,items,reverse]`, `node scripts/stage02-shots.mjs [outDir] opening`.

## 대화 스탠딩 일러스트 공통 시스템 (한소율 대화창 스탠딩 일러스트 구현)
- 새 인물은 코드 없이 파일로 추가한다: `assets/portraits/<id>/`에 `body.png`, `expressions/<표정>.png`, `portrait_config.json`(`"system": "standing"`). 구조와 계산은 `src/config/Standings.ts`, 그리기는 `StandingRenderer`, 페이드·교체는 `PortraitStage`(은신처·습격·막간 공용)다. 위도우도 같은 시스템이다(아래 줄).
- 위도우(`assets/portraits/widow_v3/`, 기준 문서 `docs/WIDOW_STANDING_PROGRESS.md`)는 시대별 몸(현재 `default` 붉은 코트, 과거 `past` 카키 카디건) + 시대별 머리 베이스(`present` 포니테일, `past` 긴 머리) + 표정 파츠다. 과거 머리는 한 장이 아니라 몸 앞뒤로 나눈 조각이다(`past/head_layers.json`, `behind: true`는 몸 뒤, 다발마다 `z`). 등 쪽 머리와 목은 몸 뒤, 옆머리와 가슴 앞 머리는 몸 앞이고, 모두 뒤나 앞으로 몰지 않는다. 시대의 몸은 설정의 `eras.<시대>.body`다. 표정은 현재 `neutral`/`irritated`/`rage`, 과거 `gentle`/`surprised`/`playful`/`confident`/`laughing`/`pout`이고 시대끼리 섞지 않는다. 대사의 `era`/`body`/`expression`으로 고르고, 없으면 현재·neutral이다. 파츠는 `scripts/build_widow_standing.py`로만 만들고 `scripts/check_widow_standing.py`(표정 영역 밖 0px)로 확인한다. 원본 `source/`를 덮어쓰지 않는다. `widow_v2`와 `PortraitRenderer.ts`는 쓰지 않는 백업이다. 어느 대사에 새 표정을 쓸지는 사용자가 정한다.
- 과거 위도우(기준 문서 `docs/PAST_WIDOW_PROGRESS.md`)는 같은 리그·클립·물리 코드에 그림 세트와 긴 머리만 다른 외형이다(`src/animation/Looks.ts`의 `present`/`past`). 따로 된 애니메이션 시스템을 만들지 않는다. 긴 머리는 뒷머리 다섯 조각과 옆머리 둘이고, 과거에만 있는 관절(`LOOK_BONES`) 셋을 더해 `SpringPhysics`로 흔든다(값은 `protagonist_past/physics.json`). 포니테일 파츠로 되돌리지 않는다. 파츠와 `rig.json`은 `scripts/build_past_widow.py`로만 만들고, 원본 `assets/characters/protagonist_past/source/`를 덮어쓰지 않는다. 회상 장면의 과거 인물(`MemoryActor`의 `past_widow*`, 꿈의 `HomeWidow`)만 이 외형이고, 플레이하는 위도우는 항상 현재 외형이다(`player.look`은 저장하지 않는다). 외형은 능력·이동·전투·카메라·저장에 영향을 주지 않는다. 클립을 바꾸면 `LOOK=past node scripts/pose-check.mjs`도 0인지 본다. 화면 확인: `node scripts/past-widow-play.mjs [out.png]`(실제 키, `?stage=test&look=past`), `past-widow-shots.mjs [outDir]`(MEMORIES), `past-widow-sheet.mjs`·`past-widow-hair.mjs`(머리카락 연속 그림, dev 서버). 테스트: `tests/pastwidow.test.ts`.
- 표정 추가(머리 통짜 그림 인물) = 같은 캔버스(한소율 1312×1199)와 같은 목 접합점의 머리 PNG + 설정의 `expressions` 한 줄. 표정을 임의로 그리지 않는다. 없는 표정은 `defaultExpression`(neutral)으로 나온다.
- 몸과 머리는 목 접합점(`body.neck`, `head.neck`)에서 만난다. 호흡은 발바닥을 고정하고 목을 `breath.amplitude`(1080p px)만큼 올리며 머리는 접합점을 그대로 따라간다. 머리 비율은 바꾸지 않는다. `tests/standing.test.ts`가 검사한다.
- 정보상(`informant`)의 원본은 `assets/portraits/informant/source/`(덮어쓰지 않는다)이고 `python3 scripts/build_standing_informant.py`가 목 경계만 다듬는다. 표정은 사용자가 준 `default` 하나뿐이라, 없는 표정은 `default`로 나온다. 화면 오른쪽에 서서 왼쪽을 본다(원본 방향 그대로).
- 빅터(`victor_cross`)는 사용자가 준 그림이다(기준 문서 `docs/VICTOR_ART_PROGRESS.md`). 원본 `assets/characters/victor/source/`, `assets/portraits/victor_cross/source/`를 덮어쓰지 않는다. 전투 시트는 `python3 scripts/build_victor_parts.py`(관절 파츠 19개) 다음 `build_victor.py`로, 스탠딩은 `build_victor_standing.py`로만 만들고 `check_victor_standing.py`로 확인한다. 표정은 `default`/`serious`/`exhausted`/`lecherous`/`surprised`뿐이다. 그림을 바꿔도 클립의 fps·프레임 수(= 공격 타이밍)는 바꾸지 않는다(`tests/victorart.test.ts`).
- 한소율 원본은 `assets/portraits/han_soyul/source/`(덮어쓰지 않는다). `python3 scripts/build_standing_han_soyul.py`가 배경 잡티 제거, 목 절단면·절단선 제거만 해서 PNG를 만든다(다시 그리기·색 보정 없음).
- 대화창 디자인은 그대로다. 인물은 대화창 뒤(`CUT`)에서 끝난다.
- 확인: `?stage=raid4&from=lab&talk=<id>[&say=<대사>]`(임시 테스트, 저장 안 함, 정식 시나리오 아님), `npm run build && node scripts/standing-shots.mjs [outDir] [id]`, 위도우는 `node scripts/widow-standing-shots.mjs [outDir] [배율]`.

## 적 절단 사망 (사용자 요청: 검으로 죽이면 오체분시)
- 칼날 처치(검 공격 전부 + 와이어 회전 베기, `isBlade`)만 `src/enemies/Sever.ts`로 머리·몸통·두 팔·두 다리로 나뉜다. 실 바늘·폭탄·낙사는 기존 쓰러짐 그대로다.
- 오프닝의 박사는 목만 떨어진다(사용자 요청): 몸은 기존 쓰러짐 컷을 머리 없이 재생하고(`doctorCut`, 컷별 목선 `NECKS`), 이어하기에서는 `restSevered`로 머리가 바닥에 놓여 있다.
- 보스, 포탑, 훈련 표적, 최고 책임자는 나누지 않는다(`severLayout`). 조각은 시각 전용이다: 지형에만 부딪히고(`moveX/moveY`), 전투·AI·구역 클리어는 `e.severed`를 읽지 않는다.
- 경비원 조각은 기존 시트의 'hit' 컷을 실행 중에 잘라 쓴다(`rendering/SeveredSprites.ts`, 원본 PNG 수정 금지). 시트의 'hit' 컷이 바뀌면 절단선(`PLANS`)과 `SEVER_PARTS`를 같이 고친다. 항만 전투원(STAGE 02)은 시트에 여섯 조각의 컷이 따로 있다(`people.json`의 `parts`).
- 화면 확인: `npm run build && node scripts/sever-shots.mjs [outDir]`. 테스트: `tests/sever.test.ts`.

## 테스트

- `tests/helpers.ts`:
  - `makeWorld(extraSolids, enemies)`: 평지 월드(바닥 y=400). `makeWorld`는 만들면서 이미 한 틱을 돈다.
  - `run`, `step`, `until`: 입력을 넣는다.
- 실제 스테이지 테스트는 `new GameWorld()` 다음에 `teleport('C')` 등을 쓴다.
  - 연구 시설은 `tests/raid.test.ts`의 `newRaid()`, `playOpening()`, `lab()`을 쓴다.
- 거리와 높이(틈 폭, 벽 높이, 천장 높이)는 실제 컨트롤러로 이동해서 검사한다.
  - 이동 수치나 지형을 바꾸면 `stage`, `hideout`, `raid` 테스트를 돌린다.
- 그림은 `ArtLoader.loadArt`로 받는다(실패하면 다시 받음). 렌더러는 그림이 없다고 예외를 던지지 않는다. 비워 두고, 미리 그려 저장한 것은 도착 뒤 다시 그린다(`artVersion`).
- 물리를 바꾸면 무작위 입력 견고성 테스트(`enemies`, `phase7`: NaN 없음, 지형 겹침 없음)를 통과시킨다.
- 브라우저 동작이 바뀌면 `npm run build && npm run e2e`를 돌린다.
- GitHub Pages 배포는 `.github/workflows/pages.yml`이 `master` 푸시마다 한다(`dist/`만 배포, 저장소 Settings > Pages > Source는 "GitHub Actions"). Vercel은 따로 배포한다. 자산 경로는 상대 경로를 유지한다(`base: './'`, 코드에 `/assets/…` 금지). 확인: `npm run build && node scripts/pages-check.mjs [배포 주소]`, `E2E_BASE=/widow/ npm run e2e`.

## 커밋

- 기능 단위로 커밋하고 `DEVELOPMENT_LOG.md`를 같이 갱신한다. 무엇을 바꿨는지, 무엇을 검증했는지, 무엇이 미검증인지 적는다.
- 사용자에게 하는 보고는 한국어로 쓴다. 검증하지 못한 항목은 솔직하게 적는다.
- `node_modules/`, `dist/`, 스크린샷, `.env*`와 인증 정보는 커밋하지 않는다(`.gitignore`).
