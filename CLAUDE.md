# CLAUDE.md — 작업 지침

WIDOW, FORGOTTEN THREAD 웹 2D 하이스피드 액션 프로토타입, 개정 2 (TypeScript + Canvas 2D + Vite). 키보드 전용.

## 절대 규칙
- 이 저장소는 ACTORS 프로젝트와 무관한 신규 프로젝트다. ACTORS 저장소를 수정하거나 그곳에 커밋하지 않는다.
- 원격 저장소가 없으면 임의로 만들지 않는다. 원격이 있을 때만 push한다.
  - 원격: `origin` = https://github.com/knowknowknow12345-cell/widow, 기본 브랜치 `master`(사용자 요청으로 연결). 강제 푸시하지 않는다. Codex 등 다른 에이전트용 같은 규칙은 `AGENTS.md`에 있다. 규칙을 바꾸면 둘 다 고친다.
  - 사용자가 달리 요청하지 않는 한 Widow 작업은 검증 후 최신 `master`에 병합하고 `origin/master`에 푸시한 뒤 반영을 확인한다.
- 구현되지 않은 기능을 완료로 표시하지 않는다. 직접 검증하지 못한 항목은 DEVELOPMENT_LOG.md에 "미검증"으로 남긴다.
- 외부 유료 에셋을 쓰지 않는다. 주인공은 사용자가 준 이미지(`assets/characters/protagonist/source/`, 현재 기준은 4등신 파츠 시트 `parts_sheet_4head.webp`와 전신 레퍼런스 `reference_4head.webp`)에서 만든 파츠만 쓰고, 검격 이펙트는 사용자가 준 시트(`assets/effects/sword/source/`)에서 자른 프레임을, 실 검은 사용자가 준 검 이미지(`assets/weapons/thread_sword/source/`)에서 만든 스프라이트를 쓴다. 대화 스탠딩 일러스트는 사용자가 준 그림(`assets/portraits/widow_v3/source/`, 한소율은 `assets/portraits/han_soyul/source/`, 빅터는 `assets/portraits/victor_cross/source/`)에서 잘라 낸다(이전 픽셀 초상화 `assets/portraits/widow/`는 백업으로만 남았다). 대화창 조각은 이전 목업(`assets/portraits/widow/source/original.webp`)에서 잘라 낸 것 그대로다. 글꼴은 Galmuri11(SIL OFL, `assets/fonts/galmuri/`)이다. 그 외 그래픽은 코드로 그린다. 원본 이미지는 절대 덮어쓰지 않는다.
- 확정 조작키(←→↑↓ 이동/방향, Z 점프, X 공격·차지, C 대시, V 와이어, A/S 무기, ESC 일시정지)를 바꾸지 않는다. 마우스를 게임플레이에 쓰지 않는다. Enter(`confirm`)는 대화·메뉴 전용이고 게임 조작에는 쓰지 않는다. 예외는 STAGE 01 데이터 보관실 단말 조사(명세가 허용한 임시 조사 키)뿐이다. 아지트의 상호작용은 Z다(아래 '아지트' 절).
- 미확정 시스템(암살, 잠입)은 테스트 입력으로만 둔다. 라벨에 `[테스트]`를 붙이고, 정식 키와 겹치지 않게 한다. 벽·천장 매달리기는 정식 기능이다("와이어 방향 제한 및 벽·천장 이동" 요구사항).
- 폐기된 시스템(웹스윙, 진자, 로프 길이/장력, 가드, 패링, 방패, 마우스 조준)을 다시 넣지 않는다.
- 이동은 즉각 조작이다(미끄러짐 제거 요구사항, 기존 가속/감속 설정보다 우선한다).
  - 수평 속도는 `방향키 × 속도`로 매 틱 직접 대입한다. 지상과 공중 모두 가속, 감속, 마찰, 관성을 넣지 않는다.
  - 예외는 대시, 공중 대시, 대시 점프(대시 속도 유지), 벽차기 잠금 0.04초, 와이어, 공격 돌진과 검 공격 후 이동 경직(`player.forceVelX`), 피격 넉백뿐이다. 끝나면 다음 틱에 바로 조작권을 돌려준다.
  - 대시는 가변 길이다("대시 입력 및 지속 시간 개선"). 지상·공중 대시 모두 C를 누르고 있는 동안만 이어지고, 떼는 틱에 `endDash`로 끝나서 그 틱부터 일반 조작(방향키 × 달리기 속도, 없으면 0)이다. `dashDuration`/`airDashDuration`은 최대 시간이다. 재발동은 새 누름(`dashBuffer`)만 한다. 반대 방향키는 지상 대시를 끝낸다(리버스 장착 중에만 같은 대시가 방향을 바꿔 이어진다). 대시 점프는 C를 떼도 유지되고, 대시 점프 중 쓴 공중 대시가 끝나면 대시 점프 속도로 돌아간다. 대시 점프는 일반 점프 클립(jump/apex/fall)을 쓴다. 테스트에서 대시를 이어 가려면 `held`에 `'dash'`를 넣는다.
  - 시각적 관성(포니테일, 잔상)은 허용하지만 좌표와 충돌체에는 영향이 없어야 한다.
  - 관련 테스트: `movement.test.ts`의 "instant control", e2e의 즉시 정지/반전.
- 대시 어택("대시 어택 추가"): 지상·공중 대시 중 X, 대시 1회당 1회(`player.dashAttackUsed`). `buildDashAttack`이 무기 기본 공격 × `dashAttack*` 설정(피해 1.5, 범위 1.3, 지속 0.2초, 후딜 0.08초; 검은 `CombatBalance`의 후딜 12F·경직 6F)으로 만든다. 시작 틱에 `endDashForAttack`으로 대시를 끝내고 돌진(`forceVelX`, 공중은 `rushHover`로 높이 유지)이 속도를 맡는다. 판정이 끝날 때까지 캔슬 불가(검은 경직이 끝날 때까지), 무적 없음, 첫 적에서 멈춤(`stopOnHit`). 대시 점프 중 X는 공중 공격이다.
  - 검 대시 어택의 모션(사용자 요청)은 크게 내려베기다: 머리 위에서 시작해 판정 시작 뒤 약 5틱 만에 앞쪽 바닥까지 내려오고, 두 발은 바닥에 붙은 채 앞무릎은 굽고 뒷무릎은 펴지며 상체가 내려간다. 클립 `dashAtkSword`는 `python3 scripts/author_anim_v10.py`로 만든다(v5를 다시 돌리면 이것도 다시 돌린다). 검격(`slash_dash`)은 `SWORD_ATTACK_FX`의 `tilt`로 칼 궤적에 맞춰 기울인다. 판정·피해·프레임은 그대로다. 화면 확인: `npm run build && node scripts/dash-cut-shots.mjs [out.png] [left] [air] [nofx]`.
- 검 공격 중 무적 없음(사용자 요청): 검 공격 자체에는 무적이 없고, 앞서 맞아서 남은 피격 무적(`player.invuln`)도 검 공격이 이어지는 동안(`player.swordOpen`, `CombatController`가 매 틱 설정)은 보호하지 않는다. 공격이 끝나면 남은 시간은 다시 유효하다. 예외는 와이어 회전 베기(`spinInvuln`)뿐이다. 바늘·폭탄은 이전 그대로다. 무적 여부는 `player.invulnerable`로만 판단한다. 컷신 보호는 `player.sceneSafe`다. 테스트: `tests/swordopen.test.ts`.
- 와이어 쿨타임: 적 `wireCooldown` 1.5초, 지형 `wireTerrainCooldown` 0(없음), 빗나감 `wireMissCooldown`.
- 와이어는 3방향(←, →, ↑)만 쏜다(STAGE 02 명세 9: 대각선 금지). ↑를 누르고 있으면 ←/→와 관계없이 바로 위다. 아래쪽은 금지이고 ↓는 방향 계산에서 뺀다. 벽·공중에서 쏜 수평 와이어는 높이를 그대로 유지한다(바닥에서 쏘면 6px 떠서 벽에 매달린다). 방향은 `wireDirection()` 한 곳에서 계산한다(렌더러 조준 표시도 같은 함수를 쓴다).
- 벽·천장 이동은 `SurfaceClimbController`가 맡는다(벽 슬라이드는 없다).
  - 상태: `wallCling`/`wallClimb`/`ceilingCling`/`ceilingMove`/`ceilingDash`/`corner`. 표면에 붙어 있는 동안 중력이 없고, 속도는 매 틱 방향키로 대입한다(미끄러짐·관성 없음).
  - 벽에서는 벽을 등진다(`facing = -clingDir`). 벽 방향 수평 와이어는 바깥쪽으로 바뀐다.
  - 벽에서 ←/→는 아무 동작도 하지 않는다. 벽 반대 방향키로도 떨어지지 않는다(사용자 요청). 벽을 떠나는 방법은 Z 벽차기, 와이어, ↓로 아래 끝(이어지는 면이 없으면 떨어짐, 바닥이면 섬), 붙은 면이 사라지는 경우다.
  - 벽에서는 멈춰 있을 때(`wallCling`)만 공격한다(사용자 요청). 오르내리는 중과 모서리 전환 중의 X는 버리고(멈춘 뒤에 나가지 않음), 공격이 끝날 때까지는 ↑/↓로 움직이지 않는다(`player.attackHold`). Z 벽차기는 공격 중에도 된다. 천장 이동 중 공격은 그대로다.
  - 천장 대시(사용자 요청): 천장에서 C는 `ceilingDash`다. 공중 대시와 속도·최대 시간·횟수가 같고 천장에 붙은 채로 달린다. C를 떼거나 시간이 다 되거나 벽에 닿으면 매달린 상태로 돌아가고 공중 대시가 회복된다. 천장이 끝나면 남은 시간은 공중 대시로 이어진다. ↓/Z는 떨어지고, X는 대시 어택(천장을 떠남)이다. 클립 `ceilingDash`는 `dash`를 180° 뒤집은 것이라 `dash`를 바꾸면 `python3 scripts/author_anim_v9.py`를 다시 돌린다. 테스트: `tests/ceilingdash.test.ts`.
  - 모서리 전환은 `player.corner`의 두 축 경로를 `moveX/moveY`로 따라간다. 목표 위치와 중간 위치가 비어 있는지 먼저 확인하고, 막히면 공중 상태로 돌아간다. 전환 중 무적은 없다.
  - 연결 표면 탐색은 `CollisionWorld.solidAt/spanX/spanY`를 쓴다. 붙은 고체들은 하나의 면으로 합쳐진다. `noThread` 면에는 매달릴 수 없다.
  - 연속 벽차기가 벽 기어오르기보다 빨라야 한다(`surface.test.ts`가 검사). 벽 매달리기는 낙하 중(`vel.y >= 0`)에만 시작해서 상승 중의 벽차기를 끊지 않는다.
  - 포니테일과 재킷은 표면 상태에서 휴지 방향이 월드 아래쪽이다. 거꾸로 그리는 클립(`INVERTED_CLIPS`)은 `anim.facing`(반전된 facing)으로 그려야 하므로, 렌더러는 `player.facing` 대신 `anim.facing`을 쓴다.
  - 벽 오르기(`wallClimbUp`)만 그림이 벽 쪽을 본다(`WALL_FACING_CLIPS`, 시각 전용). 논리 facing은 그대로 벽 반대쪽이라 와이어·공격 방향은 바뀌지 않는다. 이 클립에서는 벽면 IK 평면이 리그 앞쪽(+x)이다.
  - 관련 테스트: `tests/surface.test.ts`, e2e의 I구역 항목.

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

## 주인공 스프라이트 리그 (주인공 스프라이트 및 관절 애니메이션 요구사항)
- 데이터가 기준이다: `rig.json`(본·피벗·휴지 각도·파츠 위치·z), `animations.json`(클립), `expressions.json`, `physics.json`. 코드에 위치/각도를 하드코딩하지 않는다.
- 파츠 PNG와 rig.json(본 피벗·파츠 위치·휴지 자세)은 `scripts/build_4head_ref.py`로만 만든다. 몸 파츠는 전부 완성형 원본(`reference_4head.webp`)을 96px로 한 번 축소한 그림에서 잘라 낸다. 그래서 휴지 자세가 원본과 픽셀 단위로 같다(`tests/assembly.test.ts`가 0px 불일치를 검사한다).
  - 파츠 경계는 스크립트의 LABEL RULES(영역 다각형·색 규칙)다. 관절 피벗은 `JOINTS`다. 가려진 부분은 휴지 자세에서 더 위에 그려지는 파츠 밑에만 채운다(`FILL`).
  - 파츠를 늘리거나 회전해서 맞추지 않는다. 처리 내용은 `parts/EDITS.md`에 기록된다.
  - 가슴은 축소본 대신 `BUST_ROWS`/`BUST_KEY`(원본에서 셀 단위로 읽은 픽셀 격자, 요청으로 15×9px로 확대)를 쓴다. 빈 칸과 자기 칸은 칠하고, 더 위 파츠 밑으로는 들어가고, 더 아래 파츠(몸통, 먼 팔)는 덮는다. 다른 파츠의 보이는 픽셀은 바뀌지 않는다. torso는 가슴 영역 전체에 숨은 밑칠(`bust_underlay`)을 가져서 가슴 스프링이 최대로 움직여도 구멍이 생기지 않는다(`assembly.test.ts`).
  - 감은 눈, 무표정·벌린 입, 눈썹만 분해 시트에서 가져온다. 원본에는 이것들이 없고, 눈썹은 앞머리에 가려 기본으로 숨긴다.
  - `build_4head.py`는 축소와 시트 얼굴 파츠를 맡는 헬퍼다. 직접 실행하면 거부한다(`--sheet-parts`는 구버전 시트 파츠로 덮어쓴다).
  - 백업 위치:
    - 분해 시트 기반 버전(조립이 원본과 달랐던 버전): `backup/v3_4head_sheet/`
    - 2.8등신: `backup/v2_2.8head/`
  - `build_from_reference.py`, `extract_sprites.py`, `edits_protagonist.py`는 구버전이고, 실행하면 현재 파츠를 덮어쓴다.
- 직립 높이 96px(포니테일 제외), 머리 24px, 4등신. `rig.json`의 `height/headHeight/headTop/chinY`가 기준이고 `animation.test.ts`가 검사한다. 내부 해상도는 640×360 그대로다. 파츠 위치를 바꾸면 디버그 패널 "조립 검증 모드"로 확인한다. 이 모드는 애니메이션·보조 물리를 멈춘 기본 자세를 원본·조립 결과·반투명 겹치기·불일치 지도로 같은 배율에 보여 주고, 불일치 픽셀 수를 표시한다. 그다음 `npx vitest run tests/assembly.test.ts`를 돌린다.
- 휴지 자세는 원본 그대로다(다리를 벌리고 선 자세). idle은 휴지 자세에 호흡만 더한다. 다른 클립 값은 휴지 자세 대비 변화량이다.
- 리그 원점 x는 골반 아래다(몸 회전 피벗). 3/4 정면 그림이라 몸이 넓어 벽 IK에서 먼 쪽 팔다리는 벽까지 닿지 않고 벽 쪽으로 뻗는다(테스트가 이를 허용한다).
- 본 이름: Near/Far(카메라 기준). 왼쪽을 볼 때는 리그 전체를 반전한다. 클립 각도는 휴지 자세 대비 변화량(도).
- 2차 물리(`SpringPhysics`)는 고정 스텝 + 리그 공간 시뮬레이션이다. 충돌체·이동에 절대 영향을 주지 않는다. 몸 관절 위치·각도와 사슬 길이(비율)를 바꾸지 않는다(`assembly.test.ts`). 끄고 켜는 것은 `anim.display.secondaryPhysics`(디버그 패널)다. 바꾸면 `tests/physics.test.ts`(프레임레이트 독립, 반전, NaN, 텔레포트)를 통과시킨다.
- 그리기 순서는 동적이다: 클립의 `order`, 디버그 패널의 파츠 z. 표정은 클립의 `face`와 `FaceController`.
- 와이어/무기 그리기는 손 소켓(`rig.socket`)에서 한다. 와이어 판정 원점은 몸 중심 그대로다.
- 공격 클립은 `full: true`(전신: 다리·골반·root·머리카락·재킷 기본 각도까지)와 `impact`(타격 자세의 클립 시간)를 가진다. `CombatController.upperAnim`이 `startupT`를 넘기고 `attackClipTime`이 startup 프레임을 `impact`에 맞춘다. 그래서 타격 자세, 히트박스, 참격 이펙트가 같은 프레임에 나온다(`combat.test.ts` "attack animation sync"). 벽·천장·와이어 중(`LEGS_BUSY`)에는 상체만 덮는다. 새 공격을 만들면 클립에 둘 다 넣는다.
- 클립은 `SECONDARY_BONES`(포니테일·재킷) 기본 각도를 줄 수 있고, 스프링은 그 위에서 움직인다. 공중 대시는 `dash` 클립을 쓴다(`airDash` 클립은 데이터에만 남아 있다). 클립 전환은 `CLIP_BLEND` 0.05초다.
- 바닥에 선 자세에서 발이 바닥 아래로 가면 그림만 올린다(`lowestFoot`/`restSole`). 충돌체와 무관하다.
- 포즈를 바꾸면 `node scripts/pose-check.mjs`로 관절 틈을 확인한다(0이어야 한다). `ponytail_tip` 이미지 안에는 원래 떨어진 머리카락 가닥이 있어서 이 검사에서 제외된다. `scripts/author_anim_v5.py`가 클립 값의 출처이고, `scripts/author_anim_v7.py`는 느린 걷기(`walkSlow`)와 멱살(`grabCollar`/`grabSnap`)을, `scripts/author_anim_v8.py`는 수중 클립을 더한다. `scripts/author_anim_v6.py`는 차지 검(`chargeSlash`), 벽 내려가기(`wallClimbDown`, v6 한 포즈), 벽 오르기(`wallClimbUp`, 벽을 보고 양손으로 기어오르기)를 덮어쓰고, 차지 유지 클립 삭제와 바늘 클립 상체 전용화를 적용한다. 레퍼런스 기반 v6 모션 개편은 사용자 판단으로 되돌렸다(이동·공격 모션은 b3b520d 상태, 차지 검만 새 모션). v5는 채찍 등 삭제된 클립도 다시 쓰므로 다시 실행하면 그 클립을 지워야 한다. 레퍼런스 42포즈(창 5포즈는 창 삭제와 함께 뺐다)(`source/motion_refs/refs.json`)와의 비교는 `node scripts/ref-compare.mjs [out.png] [id접두사,...] [배율]`.
- 키는 `[t, pose, extras?]`이고 extras(`order`/`hide`/`face`/`weapon`/`free`)는 다음 키까지 단계값으로 유지된다. 클립 `events`(hit/projectile/effect/groundImpact). 투사체는 `PoseQuery.clipSocket`으로 손 위치에서 나간다.
- 무기는 근거리 한 칸(실 검/실 창), 원거리 한 칸(실 바늘/실 총), 보조 구속 폭탄이다(MEMORIES 명세, 이전의 "창은 다시 넣지 않는다"는 이 명세로 폐기됐다. 채찍은 여전히 넣지 않는다). A/S는 장착한 칸만 돈다. 장착은 ESC → WEAPONS에서 하고 전투·공격 중에는 거부한다. 데이터는 `src/config/Weapons.ts`, 수치와 확인 방법은 `docs/MEMORIES_PROGRESS.md`다. 쿨타임은 무기별로 흐르고 어떤 조작으로도 초기화되지 않는다. 차지 근거리 공격은 `abilities.chargedSword` 하나로 실 검과 실 창에 공통이고 지상에서만 모이고 나간다(공중 차지 베기는 명세 12.3으로 없앴다). 실 총과 폭탄은 차지가 없다. 벽·천장·와이어 중 차지 공격 없음. 차지를 모으는 동안 실 검은 전용 자세가 없다(이동 자세 유지, 차지는 이펙트·HUD로만 표시). 창·총 클립은 `scripts/author_anim_v12.py`(v5를 다시 돌리면 이것도 다시 돌린다), 그림은 `scripts/build_thread_weapons.py`로만 만든다.
- 실 바늘은 모든 공격(기본·공중·차지·대시)을 왼손(가까운 팔, 소켓 `handL`)으로 쏜다: 투사체 생성(`handAtHit`), 조준 IK(`upper.ikArm: 'near'`), 손끝 바늘 그림이 모두 왼손. 바늘 클립에는 오른팔(먼 팔) 채널이 없어 오른팔은 이동 자세 그대로다. 기본·공중은 왼팔만 움직이고, 차지 바늘만 상체가 움직인다.
- 검 3연격(`slash1` 가로베기 → `slash2` 올려베기 → `slash3` 위에서 크게 내려베기)은 제자리에서만 나온다. 세 동작 모두 앞다리(먼 쪽, Far)가 앞으로 나간 자세다(`author_anim_v6.py`의 "sword combo v7"). ←/→를 누른 채 X는 `swordWalk`(클립 `slashWalk`, 상체 전용, `full` 없음): 하체는 달리기 클립 그대로 걷고 속도는 그대로(`speedMul` 1), 1타만 있고 콤보로 이어지지 않는다(`WEAPON_MOVES.sword.walk`, `CombatController.choose`). 피해·프레임은 sword1과 같다.
- 검 그림의 방향은 키의 앞팔 방향 + `weapon.angle`이다. 양손 잡기 IK가 앞팔을 굽혀도 칼날 방향은 키 값을 유지한다(`AnimationController.weaponRot`, `CombatRenderer.handWorld`).

## 실 검 스프라이트 (실 검 스프라이트 적용)
- 원본: `assets/weapons/thread_sword/source/thread_sword_source.png`(사용자 이미지, 덮어쓰지 않는다). `python3 scripts/build_thread_sword.py`가 여백을 자르고 비율을 유지한 채 게임 길이(기본 0.8 × 96 = 77px, 1 스프라이트 px = 1 게임 px)로 한 번 줄여서 `assets/weapons/thread_sword.png`(투명 PNG, 손잡이 왼쪽·검끝 오른쪽, 원본 색 7개로 스냅)와 `thread_sword.json`(크기, 손잡이 피벗, 검끝)을 만든다. 검수 시트는 `screenshots/thread-sword-sheet.png`. 캐릭터 파츠에는 검이 없어서 중복 표시가 없다.
- 그림 전용이다. 히트박스·피해·프레임·경직·후딜레이는 `AttackData`/`CombatBalance` 그대로다.
- 렌더: `ThreadSwordRenderer`. 회전축은 이미지 중앙이 아니라 손잡이 가운데(`pivot`)이고 먼 손 소켓(`handR`)에 붙는다. 방향은 위 규칙(앞팔 + `weapon.angle`), 왼쪽을 보면 칼날 축 기준으로 뒤집는다(가드 모양이 회전이 아니라 반전). nearest. 크기는 Tuning `swordLengthRatio`(SWORD_LENGTH_RATIO, 0.8) × 96 × 키의 `len`.
- 키 데이터(`KeyExtras.weapon`): `angle`(swordAngle), `dx`/`dy`(handX/handY, 손 소켓에서 앞팔 방향/수직 px), `len`(swordScale), `hide`(swordVisible false), `layer`('front' 기본 = 몸 위, 'back' = 몸 아래, swordRenderLayer). 단계값(다음 키까지 유지)이다. 이번에 바꾼 키: `slash2` 시작 각도 40 → 100(바닥을 뚫지 않게 아래 뒤쪽), `chargeSlash`/`chargeSlashAir` 타격 24 → -30(검끝이 검격 아래 끝·바닥 쪽), `wallSlash` 전 키 -40(JSON 직접 수정, 저작 스크립트 없음). `author_anim_v6.py`도 같은 값으로 맞췄다.
- 표시 규칙은 `src/rendering/SwordVisual.ts`(순수 함수, `tests/threadsword.test.ts`): 검 공격 중에만 보인다(공중 회전 `spin` 제외, 차지 모으는 중·바늘·폭탄·이동·벽·와이어 중에는 없음). 시작 프레임부터 손잡이 → 검끝으로 `swordFormMs`(40ms) 동안 생기고(공격은 늦어지지 않음), 후딜레이의 마지막 `swordDissolveMs`(65ms) 동안 검끝 → 손잡이로 풀린다(판정 프레임 중에는 풀리지 않음). 콤보 다음 타가 예약되면(`CombatController.swordComboQueued`) 풀리지 않고, 다음 타는 이미 완성된 검으로 시작한다(`carried`). 피격·취소로 공격이 끊기면 그 틱에 사라지고 남은 검이 점(모트)으로 흩어진다. 생성·소멸 경계의 실 솔기와 분홍 점은 렌더러 전용 목록이다(`fx.particles`를 쓰지 않음).
- 화면 확인: `npm run build && node scripts/sword-shots.mjs [outDir] [debug]`(공격마다 생성·타격·마지막 판정·소멸 프레임, 왼쪽 보기, 벽·천장 베기).
- 지상 공격(전신 오버레이 + 접지)은 `plantFeetOnFloor`로 두 발을 바닥에 붙인다(그림을 내려 뜨지 않게 하고, 다리 IK로 발목을 바닥 높이에, 발바닥 수평). 검 공격은 전부 양손(`upper.twoHand` → `gripWithBothHands`: 가까운 손이 앞손 바로 아래를 잡고, 앞팔이 너무 뻗어 닿지 않으면 손잡이를 당겨 온다).
- 디버그 패널 "모션 검수": 파츠 경계·소켓·판정 미리보기·레퍼런스 비교·관절 편집·포즈 JSON(`PoseEditor`, LocalStorage `wft.poseEdits.v1`).
- 방어·패링·웹스윙·아래 방향 와이어 애니메이션은 만들지 않는다.

## 검 경직·발사 제한·폭탄 (무기 간소화 및 전투 시스템 개선)
- 검 공격의 후딜레이·이동 경직은 `src/config/CombatBalance.ts`의 `SWORD_RECOVERY`(공격 id별 `stiff`/`recovery`, 60Hz 틱)다. `AttackData`에 적용돼 `recovery`(판정 끝부터 센 전체 후딜레이), `stiff`, `cancelFrom` = 판정 끝 + 경직이 된다. 대시 공격(`buildDashAttack`)과 공중 회전(`spinAirAttack`)도 같은 표를 쓴다. 걷기 베기(`swordWalk`)·공중 공격(`swordAir`, `swordSpin`)은 경직 0(이동이 멈추지 않음, 사용자 요청)이고 후딜레이만 있다.
- `CombatController`: `stiffened` 동안 `forceVelX = 0`, `actionLock`(점프·대시·와이어 막음), 중력은 그대로. 경직 뒤에는 `speedMul` 1(이동 가능). 검 공격 중에는 새 공격을 시작하지 않고(`canChain`), X·차지 해제는 버퍼가 줄지 않아 후딜레이가 끝나는 틱에 나간다. 콤보는 자연 종료 시 `comboFrom`/`comboTimer`(comboWindow)로 이어진다. 후딜레이 중 땅을 떠나는 등으로 공격이 먼저 끝나면 남은 시간이 `lockout`이 된다(착지·상태 변경·무기 전환으로 건너뛸 수 없음). 피격(`cancel`)은 모두 초기화한다.
- 공중 회전 베기 몸 원은 10틱(`spinVisualFrames`) 동안만 그리고, 그 뒤 후딜레이 동안은 일반 몸(공격 자세 없음)이다.
- 발사 제한: `CombatSystem.shotsAvailable`(바늘 `needleMax` 3·차지 바늘 묶음 `needleChargeMax` 1·폭탄 `bindBombMax` 2). 자리가 없으면 공격 자체를 시작하지 않는다(`canShoot`). 투사체 `group`/`shot`으로 센다.
- 폭탄: 투사체(`group: 'bomb'`)가 적·지형(바닥·벽·천장)·수명 끝에서 `explode`를 한 번 부른다. `BombBlast`(state `exploding` 10틱 → 구속한 적이 풀릴 때까지 `binding`)가 슬롯을 차지한다. 반경 `sz(bombExplosionRadius)`(기준 64 → 96px), 적마다 한 번(피해 `bombDamage` 기본 0, 구속 `bindDuration` 2초, `applyBind`는 중첩 없이 최대값·보스 저항). 그림은 `CombatRenderer.drawBlasts`(픽셀 점·선)와 `explode`의 파티클.
- 테스트: `tests/recovery.test.ts`, `tests/projectiles.test.ts`. 화면 확인: `node scripts/bomb-shots.mjs [outDir]`.

## 검격 이펙트 (검격 이펙트 구현 요구사항)
- 사용자가 준 시트 5장이 원본이다: `assets/effects/sword/source/*.webp`(덮어쓰지 않는다). `python3 scripts/build_slash_fx.py`가 프레임 PNG(`assets/effects/sword/<kind>/01..10.png`)와 `meta.json`(캔버스 크기, 프레임 경계)과 검수 시트 `screenshots/slash-fx-sheet.png`를 만든다. 셀은 연결 요소 중심으로 나누고, 시트마다 캔버스·배율이 하나다(프레임별 정규화 없음, 시트의 가장 큰 프레임이 목표 크기).
- 이펙트는 그림 전용이다. 피해·히트박스는 `AttackData` 그대로이고 충격파·자국에는 판정이 없다.
- 검 히트박스는 검격 이펙트 크기에 맞춘다("베기 이펙트에 맞게 공격 범위" 요청): 앞쪽은 이펙트 앞 끝의 약 85~90%, 높이는 이펙트의 주된 높이이고, 몸 뒤로 끌리는 꼬리에는 판정이 없다. sword1·swordWalk {0,-31,52,44}, sword2 {0,-48,67,62}, sword3 {-2,-59,75,75}, swordAir {-14,-44,68,64}(64px 단위, `sz()` 전). 차지 검은 이미 맞아서 그대로다. 대시 공격은 sword1 × 1.3이라 같이 커졌다. 화면 확인은 `npm run build && node scripts/hitbox-shots.mjs [outDir]`(각 공격의 마지막 판정 프레임에서 정지, 판정·이펙트 경계 표시).
- 기록: `Effects.sprites`(SpriteFx: 프레임 = floor(elapsed × fps), 10프레임 후 제거, `followTicks` 동안 플레이어 발 중심 + 오프셋을 따라감), `Effects.groundMarks`. 히트스톱 중에는 `fx.update`가 돌지 않아 같이 멈춘다.
- 생성은 `CombatController.spawnSwordFx`(공격 활성 시작 프레임 = 히트박스·타격 자세 프레임). 공격 시작(`start`)과 `cancel`(피격 포함)이 `playerSword` 그룹을 지운다. 그래서 콤보 중 검격이 겹치지 않는다.
- 차지 검 메인 검격(slash_03 × `chargeSlashFxScale` 0.85)은 초승달 아래 끝(`SLASH_03_GROUND_TIP`, 05프레임 기준 (155, 142)px)을 기준점으로 앞 `CHARGE_IMPACT_X` 바닥에 놓는다. 충격파는 그 기준점 아래에서 바닥을 찾는다.
- 차지 검: 메인 검격의 `onFrame`(5번째 프레임, 한 번만, 프레임을 건너뛰어도 실행)이 `groundImpact`를 부른다. 앞쪽 바닥을 찾고(벽·구덩이면 플레이어 쪽으로 물러나며 찾음, 없으면 생성 안 함) 충격파(월드 고정, 자기 타이머)와 자국을 만든다.
- 배치·크기 데이터는 `src/config/SlashFx.ts`, 디버그 조정값은 `Tuning`의 `slashFx*`/`chargeSlashFxScale`/`groundMarkLife`. 디버그 패널: '검격 이펙트 기준점·프레임 표시', '1틱 진행'. 화면 확인은 `npm run build && node scripts/slash-shots.mjs [outDir] [debug]`.
- 관련 테스트: `tests/slashfx.test.ts`, e2e 검격 항목.

## 와이어 회전 베기 (공중 회전 베기 모션 및 검격 요구사항)
- 원본: `assets/effects/spin/source/spin_body.webp`(웅크린 회전 몸), `spin_slash.webp`(5×2, 10프레임 원형 검격, 가운데 점 포함). 덮어쓰지 않는다. `python3 scripts/build_spin_fx.py`가 `body.png`, `slash/01..10.png`, `meta.json`, 검수 시트 `screenshots/spin-fx-sheet.png`를 만든다. 프레임마다 가운데 점의 중심을 지우기 전에 재고, 모든 프레임을 그 점 중심의 같은 정사각 캔버스에 놓는다(캔버스 중심 = 몸 중심). 점은 검격 프레임에서 지우고 몸 이미지로만 그린다(두 번 그리지 않음).
- 기본값은 `src/config/SpinFx.ts`(명세 이름), 실시간 값은 Tuning `spinDuration`(10/60), `spinRotationsPerSecond` 12, `spinFxFps` 60, `spinFxSizeMul` 1.5(최대 지름 = 배수 × 96), `spinHitStartFrame`/`spinHitEndFrame` 3/6. 피해 25·무적(회전하는 동안만)은 기존 그대로다. 판정 반경 `spinRadius`는 68(검격 반경 72의 약 95%, 이전 62)이다.
- 로직: `ThreadController.startSpin`이 `Effects.sprite`(kind `spin_slash`, 그룹 `playerSpin`, 발 중심 + 몸 절반 높이를 매 틱 따라감)를 만든다. `spinFrame`은 `phaseFrames`에서 계산하고 `spinHitActive`(3~6프레임)일 때만 원형 판정이 켜진다. 적마다 한 번(`spinHitbox.hit`는 `startSpin`에서만 초기화). 끝·`abort`(피격·상태 변경·리스폰)에서 `endSpinFx`가 검격과 판정을 지운다.
- 렌더: `thread.phase === 'spin'`이면 관절 캐릭터·무기·표면 실을 그리지 않고 `CombatRenderer.drawSpinBody`(크기·중심 고정, 오른쪽 보기 시계 방향·왼쪽 보기 반전+반시계, nearest)를 그린다. 검격은 `drawSpriteFx`에서 몸 다음(몸 위), 파티클 전에 그린다. 회전 중에는 잔상을 만들지 않는다(와이어 이동 잔상은 남아서 사라진다).
- 몸 원 크기는 `build_spin_fx.py`의 `BODY_SIZE_MUL`(시트 점 크기 대비 1.25, 74px)이다.
- 검 공중 공격도 같은 회전 베기다(`swordSpin`, `WEAPON_MOVES.sword.airSpin`). 자유 공중·와이어 이동 중 X에서 나오고, 벽·천장·모서리에서는 기존 `swordAir`(상체 베기 + slash_03)다. 프레임은 `CombatController.spinAirAttack`이 회전 설정에서 만든다(시작 2 / 판정 4 / 후딜 4 = 검격 3~6프레임 판정, 총 10틱). 판정은 몸 중심 원(`spinRadius`, 앞뒤 모두, 적마다 1회), 피해·넉백은 swordAir 값(피해 17). 검격은 `start`에서 `playerSword` 그룹으로 생성되고 `endAttack`/`cancel`에서 지워진다. 렌더러는 `combat.spinAttackFrames`가 있으면 몸 원을 그린다. 착지해도 10틱을 끝까지 재생한다.
- 화면 확인: `npm run build && node scripts/spin-shots.mjs [outDir] [debug]`. 테스트: `tests/spin.test.ts`, `tests/wire.test.ts`.

## 피해량 (사용자 요청)
- 검 피해는 이전 값의 1.5배다: sword1·swordWalk 15, sword2 18, sword3 27, swordAir·swordSpin 17, 차지 검 60(지상·공중). 대시 공격은 여기에 1.5배를 곱하고 반올림한다(23).
- 실 바늘 피해는 발당 4다: 기본·공중, 차지 묶음 5발 각각, `NEEDLE_HIT`. 대시 바늘은 4 × 1.5 = 6이다.
- 다른 피해량은 사용자 요청 없이 바꾸지 않는다. `tests/scale.test.ts`가 값을 검사한다.
- STAGE 01(승사전자) 1차 플레이 피드백(사용자 요청): 승사전자의 일반 적은 모든 공격·탄·접촉 피해가 ×2다. 적 정의는 그대로 두고 스폰마다 `damageMul`(`S1_ENEMY_DAMAGE_MUL`)을 붙여 `Enemy.damage()`가 발생 지점에서 한 번만 곱한다(탄은 발사 때 고정). 그래서 연구 시설 튜토리얼의 같은 적은 그대로이고, AT 보스·최고 책임자는 제외다. 환경 함정(프레스·전기 바닥·방출기)은 40(`S1_HAZARD_DAMAGE`)이고 함정마다 작동 1회당 한 번만 맞는다(`GimmickSystem.trapHurt`). 최대 체력 100은 그대로(함정 3번에 사망). `tests/stage01feedback.test.ts`가 검사한다.
- STAGE 01 2차 플레이 피드백(사용자 요청): 일반 적 접촉 20·탄 30(스폰별 `contactDamage`/`shotDamage`, `Enemy.contactDamage()`/`shotDamage()`), 근접 베기는 ×2 그대로. AT 보스 몸 접촉 40(`AT_CONTACT_DAMAGE`), 모든 패턴 50(`AT_PATTERN_DAMAGE`). 프레스는 피해가 없고 깔리면 즉사(아래 STAGE 01 절). 튜토리얼 적은 그대로.
- 접촉 피해(사용자 요청): 적에게 닿기만 해도 `EnemyDef.contactDamage`만큼 피해를 입는다(`EnemyManager`, 적이 행동 가능할 때만: 쓰러짐·경직·구속·비틀거림 중에는 없음). 값은 경비원 5, 사격 경비원 4, 정예 경비원 7, 근접·순찰 8, 원거리 6, 공중형 10, 엘리트 10, 보스 12이다. 박사·허수아비·표적은 0이다. 피격 무적 동안에는 다시 맞지 않는다. `tests/enemies.test.ts` "contact damage"가 검사한다.
- STAGE 02(명세 18~25): 가시·압사는 즉사, 환경 함정 40, 최대 체력 100 그대로. 항만 전투원의 접촉·소총탄 20, 샷건 한 번에 30, 폭탄 30, 진압봉 16(`EnemyDefs`, `PortAI`). 승사전자의 값은 바꾸지 않았다.
- 틈 즉사(사용자 요청): 연구 시설의 두 틈은 한 번 건넌 뒤(체크포인트가 너머 구역)에는 떨어지면 즉사(`CombatSystem.killPlayer`)한다. 건너기 전에는 안전 복귀 그대로다. 죽은 몸이 `killY` 아래로 떨어져도 죽음 타이머가 끝날 때까지 기다렸다가 다시 시작한다.

## 캐릭터 스케일 (4등신 개편)
- 크기 기준은 `src/config/CharacterScale.ts` 한 곳이다: `STAND_HEIGHT` 96(rig), `SIZE_SCALE` 1.5(이전 64px 대비), `PLAYER_COLLIDER` 20×80 / 웅크림 50 / grip 15(머리카락·포니테일·재킷 제외), `ENEMY_SCALE` 1.8, `BOSS_SCALE` 1.5.
- 적 몸 크기와 적 공격 판정은 `es()`/`bs()`, 주인공 공격 판정(히트박스·호 반경·구속 반경·투사체 반경)은 `sz()`로 커진다. 피해량, 체력, 프레임, 넉백, 차지 시간은 크기 때문에 바꾸지 않는다.
- 이동 속도, 점프 높이, 와이어 사거리는 일괄 1.5배 하지 않았다(점프 140, 와이어 420 그대로). 바꿀 때는 이유와 값을 DEVELOPMENT_LOG에 남긴다.
- 카메라 줌(`cameraZoom`, 기본 1)은 수동 설정이다. 캐릭터 크기 때문에 자동으로 축소하지 않는다. 화면 크기 계산은 `camera.viewW/viewH`를 쓴다(`VIEW_W/H`는 캔버스 크기).
- 지형은 일괄 확대하지 않았다. 80px 충돌체 때문에 고친 곳만 `TestStage.ts` 주석에 적혀 있다(B 낮은 천장, G 엄폐물, H 입구). `tests/scale.test.ts`가 검사한다.
- 디버그용 `enemySizeScale`(적 초기화 시 적용)과 `attackRangeScale`은 기본 1이다.

## 오프닝·튜토리얼 (오프닝 및 튜토리얼 구현)
- 진행 상황·완료 조건·확장 방법·명세와 다른 점은 `docs/OPENING_TUTORIAL_PROGRESS.md`가 기준이다. 바꾸면 같이 고친다.
- (개발용으로 내려감: 새 게임은 아래 '네 번째 습격' 절) 부팅: `Game`이 메인 메뉴를 띄운다. `?stage=test`는 테스트 맵(모든 능력)으로 바로 들어간다. 자동화 스크립트(e2e, *-shots)는 이 주소를 쓴다. 새 스크립트도 `?stage=test`를 붙인다.
- (이전 픽셀 초상화, 백업) 초상화 원본 `assets/portraits/widow/source/original.webp`는 덮어쓰지 않는다. 파츠·설정은 `python3 scripts/build_portrait.py`로만 만든다(휴지 0px 불일치를 출력). 호흡 값은 그 스크립트의 `motion`(부모 기준 상대 px, lag, swayX)이고, 바꾸면 `python3 scripts/check_portrait_breath.py`가 새 틈 0px인지 본다. 대화창 조각은 `scripts/build_dialogue_ui.py`.
- (이전 초상화의 규칙) 새 표정을 임의로 그려 넣지 않는다. 위도우의 표정은 사용자가 준 9종뿐이다(아래 '대화 스탠딩' 절).
- `src/story`는 DOM을 쓰지 않는다(`GameWorld.director` 훅). 대화 중 게임 입력은 `InputState.EMPTY`다. 적중 판정은 `world.events`(`CombatSystem.hitEnemy`가 기록)로 한다.
- 능력 잠금은 `world.abilities`(`src/story/Abilities.ts`). 기본값은 모두 해금이라 테스트 맵과 기존 테스트는 영향이 없다. 잠긴 기능의 코드를 지우지 말고 입구(입력 버퍼, 무기 순환, HUD, 차지 시작)에서 막는다.
- 은신처 거리(구덩이 15·22칸, 탑 14칸, 상자 3칸)는 `tests/hideout.test.ts`가 실제 이동으로 검사한다. 이동 수치를 바꾸면 이 테스트를 다시 돌린다. 은신처 바닥은 `noThread`(구덩이 벽에 매달려 대시 단계를 건너뛰지 못하게)다.
- (은신처 시절 규칙) 네 번째 조직은 이제 STAGE 01 명세로 승사전자로 정해졌다(아래 STAGE 01 절). 그다음은 STAGE 02 명세의 천항그룹이다(아래 STAGE 02 절). 그 밖의 조직·스테이지는 정하지 않는다.
- 화면 확인: `npm run build && node scripts/story-shots.mjs [outDir]`(은신처, `?stage=hideout`).

## 네 번째 습격 오프닝·현장 튜토리얼 (오프닝 전면 개편)
- 기준 문서는 `docs/RAID4_OPENING_PROGRESS.md`다. 바꾸면 같이 고친다. 새 게임은 `LabStage`(`lab`) + `RaidDirector`이고, 은신처(`StoryDirector`)는 개발용 진입(`?stage=hideout`)으로만 남아 있다. `?stage=raid4[&from=<구역>]`은 저장하지 않는 개발용 진입이다.
- 스탠딩 일러스트: 위도우는 '대화 스탠딩' 절의 공통 시스템(widow_v3)이다. 일러스트는 `Screen.ui`(`#ui-layer`, 장치 해상도)에 매끄럽게 그리고, 대화창·힌트·타이틀·페이드는 640×360 버퍼에 픽셀로 그려 그 위에 nearest로 덮는다(`StoryRenderer.draw`). 일러스트를 픽셀화하거나 게임 캔버스에 그리지 않는다. 표정을 임의로 그리지 않는다.
- 컷신은 `DialogueRunner` 단계(line/close/wait/camera/fade/sound/event/until, 줄의 `cutAt`/`autoAdvance`)와 `RaidDirector`의 연출 입력(`script`/`scriptFn`, 플레이어 입력과 별개, 플레이어 키는 `InputState.EMPTY`)으로 만든다. 연출로 쓴 기술은 힌트 학습으로 치지 않는다(조작 시작 때 `RaidTracker`를 새로 만든다).
- 오프닝 진입 경로(창 개구부 13칸, 박사 위치 24칸, 위도우 시작 -9칸)는 `tests/raid.test.ts`가 대사·사용 기술과 함께 검사한다. 이동 수치나 지형을 바꾸면 이 테스트를 돌린다. 시설 거리(`LAB`)도 같은 테스트가 실제 컨트롤러로 검사한다.
- 천장 높이는 `LAB.ceiling`(바닥에서 천장까지의 칸 수), 연구실 문 개구부는 `LAB.labDoorH`다. 점프는 13.75칸이고, 어디서 뛰어도 머리가 닿지 않아야 한다(사용자 요청). `tests/raid.test.ts` "ceilings"가 서 있을 수 있는 모든 지점에서 실제로 점프해 검사한다. 지형을 바꾸면 이 테스트를 돌린다.
- 저장은 `wft.save.v2`(`RaidSave`)다. `wft.save.v1`은 절대 지우거나 덮어쓰지 않는다. 메인 메뉴 "구간 선택"(사용자 요청)은 구간별 저장 모음이다: `src/story/PresetSaves.ts`의 `SECTIONS`(연구 시설, STAGE 01 체크포인트들, 보스 처치 후, 막간 두 장면, 아지트, STAGE 02 체크포인트들, INTERLUDE 02 세 장면과 휴식 기간). 고르면 v2에 쓰고 시작한다. 새 구간은 `SECTIONS`에 한 항목을 더한다(체크포인트·봉쇄 구역 id는 스테이지 데이터에서 읽음). 구간 저장에는 `RaidSave.section`이 붙고, 플레이어 자신의 진행만 `wft.save.v2.backup`에 남긴다(구간 저장이 백업을 덮지 않는다). "원래 진행으로 되돌리기"가 백업을 v2로 돌려놓는다. 튜토리얼(연구 시설) 적의 피해는 STAGE 01 피드백 값을 적용하지 않는다(사용자 확인). 와이어는 STAGE 02에서 해금된다(아래 STAGE 02 절). 차지 공격과 구속 폭탄의 해금 시점은 정하지 않았다(`RaidDirector.unlock`만 확장점).
- 네 번째 조직은 승사전자다(STAGE 01 명세). 격벽은 이제 감지식 자동문이고 그 뒤가 STAGE 01이다. 위도우의 배경과 다음 조직은 정하지 않는다.
- 화면 확인: `npm run build && node scripts/raid-shots.mjs [outDir] [w] [h]`. 이 스크립트와 e2e의 오프닝 검사는 실제 흐름(메뉴 → 새 게임)을 검사하려고 `?stage=test` 규칙의 예외로 메뉴에서 시작한다.

## STAGE 01 — 승사전자 (STAGE 01: 승사전자 전체 구현)
- 기준 문서는 `docs/STAGE01_SEUNGSA_PROGRESS.md`다. 바꾸면 같이 고친다.
- 네 번째 조직은 승사전자(陞巳電子, SEUNGSA ELECTRONICS)로 정해졌다(사용자 명세). 비밀 연구는 전기세를 줄이기 위한 AT 에너지 발전이고, 위도우가 찾는 것과 무관하다. 다음을 지어내지 않는다: 아포크라파의 설명·정체(보스 뒤 처음 언급, 승사전자와 무관, 표기 그대로), 위도우의 과거(이름, 형사 시절, 남편, 반지, 아기 침대, 각성, 목적. INTERLUDE 02 꿈의 명세 원문만 예외), 선택형 스테이지의 기업명과 미확정 정보. INTERLUDE 01 명세로 정해진 비공개 설정은 `docs/dev/STORY_SETTINGS_DEV.md`에만 있고, 그 밖은 여전히 미정이다. AT 에너지의 색이나 물리 성질도 정하지 않는다.
- 맵은 `src/stages/SeungsaStage.ts`(`S1` 상수)이고 `LabStage`가 이어 붙인다. 이동 수치는 바꾸지 않고 지형을 맞춘다. `tests/stage01route.test.ts`가 실제 컨트롤러 봇으로 사무 구역 → 격납고 문을 통과하고, 서 있을 수 있는 모든 곳에서 점프해 천장을 검사한다. 지형을 바꾸면 이 테스트를 돌린다.
- 기믹은 데이터(`StageData.gimmicks`, `src/gimmicks/GimmickData.ts`) + `GimmickSystem`(`GameWorld.gimmicks`, 이동 전 `preUpdate` / 이동 후 `postUpdate`)이다. 경고 그림 = 판정, 화면 밖 피격·끼임 없음. 프레스는 2차 플레이 피드백(사용자 요청)으로 기둥(`columnTop`, 프레스 빔)까지 이어진 동적 고체다: 닿으면 막힐 뿐 피해 없음, 내려오는 머리에 깔리면 즉사(`GimmickSystem.crush`, 가장자리는 밀어냄, 깔린 뒤 그 행정 동안 고체 꺼짐). 부품 창고 구덩이 바닥은 항상 켜진 전기 바닥이다. 봉쇄 구역은 2웨이브(3명 → 4명)이고 천장 투입 통로는 그림 전용이다. 생산 라인 프레스 구간의 천장은 프레스 빔 높이(행 22)까지 내려와 있고 빔·천장은 `noThread`다(3차 피드백: 빔 위로 올라가 넘어가는 길 차단). 새 종류는 쓸 때 추가한다(미래 종류를 미리 배치하지 않는다). 이동 발판·문은 동적 고체(`CollisionWorld.addDynamic`, `disabled`)이고 `moveX/moveY`로 태운다.
- 이야기는 `src/story/Stage01Director.ts`(RaidDirector 소유, 플레이 중 매 틱, 연출 걷기 중에도)다. 고정 문장은 `Stage01Text.ts`에만 있고 고치지 않는다. 진행 플래그(`RaidSave.stage01`)는 앞으로만 간다(보스, 최고 책임자, 단말, 클리어). 연출은 끝나면 반드시 조작을 돌려준다.
- Enter(`confirm`)는 데이터 보관실 단말 조사에만 임시로 게임 조작에 쓴다(명세가 허용한 임시 키). 다른 곳에서 게임 조작에 쓰지 않는다. 조사 중 이동은 막히고, 닫는 입력은 점프로 새지 않는다.
- 연출 걷기는 `player.scriptSpeedMul`(연출 전용, 리스폰 때 1)로 느리게 한다. 이동 수치(`Tuning`)는 바꾸지 않는다. 클립은 걷기마다 고른다(`walkTo`의 `slow` → `player.scriptSlowWalk` → `AnimInput.walk`): 최고 책임자에게 걸어갈 때만 느린 걷기 `walkSlow`이고, 데이터 보관실로 가는 걸음은 평소 이동 모션(run)이다(사용자 요청). 엔딩에는 걸어 나가는 장면이 없다(사용자 요청, 그 자리에서 페이드). 연출용 상체 동작은 `player.scriptUpper`(clip/t/ik/ikArm, 리스폰 때 null)이고 렌더러가 전투 오버레이보다 먼저 쓴다. 심문 멱살은 위도우의 가까운 팔 IK(`grabCollar`/`grabSnap`)이고, 최고 책임자 그림에는 위도우 손을 그리지 않는다.
- 전투 구역 적은 천장 해치로 내려온다(1차 플레이 피드백): 경고 표시(착지 지점) → 해치 열림 → 중력 낙하(`Enemy.dropping`: AI·공격·접촉 없음) → 착지·해치 닫힘 → `ZONE_DROP.ready` 뒤 전투. 웨이브는 `EnemySpawn.wave`, 수치는 `ZONE_DROP`(`GimmickData.ts`). 구역은 모든 웨이브의 적이 쓰러져야 열린다. 해치는 그림 전용(충돌 없음)이다. 화면 확인: `node scripts/stage01-hatch-shots.mjs [outDir]`.
- 보스는 `AtBossAI`/`AtBossRenderer`, 판정은 그림과 별개(`atBossHitRects`). 잠긴 능력(차지, 와이어, 폭탄, 천장 매달리기)은 STAGE 01에서 해금하지 않는다(코드는 그대로 둔다).
- 개발용 진입: `?stage=raid4&from=<구역>&s1=beacon=<id>,bossDefeated,chiefDead,terminals=t1+t2,investigationDone`(저장 안 함). 화면 확인: `npm run build && node scripts/stage01-shots.mjs [outDir]`(구역), `node scripts/stage01-story-shots.mjs [outDir] [boss,chief,data]`(보스·심문·조사·엔딩·클리어). 테스트: `tests/gimmicks.test.ts`, `tests/stage01route.test.ts`, `tests/stage01story.test.ts`, `tests/stage01save.test.ts`.

## INTERLUDE 01 — 형사·정보상 막간 (INTERLUDE 01 구현)
- 기준 문서는 `docs/INTERLUDE01_PROGRESS.md`다. 바꾸면 같이 고친다.
- STAGE 01 클리어 화면 → `Game.startInterlude`(막간 미완료일 때만) → 'interlude' 모드(월드 없음) → 끝나면 아지트(아래 '아지트' 절). STAGE 02는 아지트의 게시판에서 출발한다(아래 STAGE 02 절).
- 고정 문장은 `src/story/Interlude01Text.ts`에만 있고 고치지 않는다. 화자 표기는 '상관', '정보상' 그대로(이름을 지어내지 않는다). 막간의 '밀수 회사'는 천항그룹이지만(STAGE 02 명세) 막간 대사에는 이름이 나오지 않는다. 대사를 고치지 않는다.
- 진행은 `Interlude01Director`(DOM 없음). 모든 동작은 `DialogueRunner` 단계(event/wait/until)라 연타로 중복 실행되지 않는다. 위치·시간은 `INTERLUDE01_LAYOUT`. 저장은 `RaidSave.interlude01`(none → detective → informant → complete → stage02Ready, 앞으로만).
- 그림은 `src/rendering/interlude/`(막간 전용). 한소율은 사용자가 준 전신 그림의 파츠 리그다(`docs/HAN_SOYUL_RIG.md`, `python3 scripts/build_han_soyul.py`로만 만든다). 걷기는 위도우의 `walkSlow`를 옮긴 것이다(`scripts/author_han_soyul_walk.py`). 정보상도 사용자가 준 그림의 파츠 리그다(`docs/INFORMANT_RIG.md`, `python3 scripts/build_informant.py`로만 만든다). 상관의 장면 속 그림과 사무실·복도 배경은 임시 그림이고 정식 디자인으로 확정하지 않는다(교체 지점 `paintActor`, `LOOKS`, `handTargets`, `interludeBackground`). 위도우는 기존 리그·스탠딩 일러스트만 쓴다(새 그림·새 표정 없음, 연출 표정은 `AnimInput.face`로 기존 표정 중에서 고름).
- **비공개 설정**(정보상의 실제 소속, 아포크라파의 목적, 위도우의 과거, 한소율의 과거·가족, 밀수 회사의 실제 사업 등)은 `docs/dev/STORY_SETTINGS_DEV.md`에만 있다. 게임 대사·데이터·디버그 UI·공개 빌드에 넣지 않는다. `tests/interlude01.test.ts`가 비공개 단어를 검사한다.
- 화면 확인: `npm run build && node scripts/interlude01-shots.mjs [outDir]`(실제 키 입력으로 끝까지 재생, 대사마다 캡처). 개발용 진입 `?stage=interlude01[&scene=bar]`(저장 안 함).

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
- 기준 문서는 `docs/STAGE02_CHEONHANG_PROGRESS.md`다(측정값, 와이어 필수 지형의 기준, 구역표, 저장, 승인 대기 문구). 바꾸면 같이 고친다.
- 천항그룹(天航그룹, CHEONHANG GROUP)은 겉으로는 국제 물류 대기업이다. 플레이어에게는 시설과 물건이 남긴 흔적만 보여 준다. 말·문서·표지판으로 설명하지 않고, 비공개 설정(`docs/dev/STORY_SETTINGS_DEV.md`)은 배경 그림·기록·주석에도 넣지 않는다.
- 보스는 빅터 크로스(VICTOR CROSS)다(보스전 명세). STAGE 02 뒤의 이야기는 사용자 명세로 정해졌다: 빅터와 밀수업자의 죽음, 천항그룹 거래 기록 확보, STAGE 02 클리어, INTERLUDE 02, 휴식 기간. 기준 문서는 `docs/INTERLUDE02_PROGRESS.md`다. 그다음은 MEMORIES와 선택형 스테이지 명세를 따른다(아래 두 절). 그 밖의 이야기는 만들지 않는다(사용자가 따로 지시). 천항그룹 회장·대장, 의뢰인, 거래가 끊긴 이유를 지어내지 않는다.
  - 데이터 `src/enemies/VictorData.ts`(수치), 두뇌 `VictorAI.ts`, 방·저중력·가시·전환·초기화 `src/gimmicks/BossRoom.ts`, 장면 `src/story/Stage02Boss.ts`, 그림 `src/rendering/cheonhang/VictorSprite.ts`·`BossRoomArt.ts`. 대사는 명세 원문(`Stage02Text.ts`의 `BOSS_LINES`)이고 고치지 않는다.
  - 피해량은 명세 값이다(접촉 30, 소형 컨테이너 40, 내려치기 50, 낙하 직격 즉사, 충격파 40, 파편 30, 공중 돌진 40, 가시 즉사). 난이도는 준비·경고·속도·간격·개수·회복 시간으로만 맞춘다.
  - 인간형 보스 표준은 `HumanoidBoss.ts`다: 검 연격이 끝나면 0.8초 검격 무적, 바늘은 항상 들어가고 무적을 만들지 않는다. 무적은 AI를 멈추지 않는다. AT 보스에는 쓰지 않는다.
  - 저중력(`player`의 방 안 상태)은 2페이즈에만 켜지고 격파·사망·재시작·이탈 때 반드시 꺼진다. 대시·와이어·벽 이동 수치는 그대로다.
  - 방은 화면 크기다(안쪽 624 × 336, 보스전 개선 명세): 카메라는 고정(`CameraFrame.fixed`), HUD는 바닥 띠(`drawStripHud`)에 있다. 카메라 배율·캐릭터 크기·이동 속도·와이어 사거리로 맞추지 않는다. 와이어가 맞은편 벽에 닿지 않아서 2페이즈 가운데에 와이어 전용 케이블(`ThreadController.posts`)이 있다. 테스트: `tests/victorarena.test.ts`. 체력은 600, 전환은 300이다.
  - 방의 움직이는 고체 번호는 960000번대다. 다른 기믹과 번호가 겹치면 와이어 연결점이 엉뚱한 물체를 따라간다.
  - 파츠 없이 깰 수 있어야 한다(`tests/victorparts.test.ts`의 키 입력 전용 자동 플레이어 `victorbot.ts`). 확인: `npm run build && node scripts/victor-play.mjs [outDir] [최대 판 수]`(실제 브라우저·실제 키로 컷신부터 격파까지), `node scripts/victor-shots.mjs [outDir] [scene,p1,shift,p2,defeat] [배율]`. 테스트: `tests/victor*.test.ts`. 개발용 진입 `?stage=stage02&from=bossGate`.
- 맵은 `src/stages/CheonhangStage.ts`(칸 단위 데이터), 소품은 `CheonhangProps.ts`(그림 전용)다. 이동 수치는 바꾸지 않고 지형을 맞춘다. 지형을 바꾸면 `tests/stage02map`, `stage02route`(키 입력만 하는 자동 플레이어 `bot02.ts`), `stage02gates-a~d`(`reach.ts`가 와이어 없이 갈 수 있는 길을 전부 탐색)를 모두 돌린다. 와이어 필수 구간의 목록은 맵 데이터의 `gates`다. 거리만으로는 와이어를 강제할 수 없다(기준 문서 1절).
- 와이어 해금: 갱도로 내려서는 순간 `Stage02Director`의 이벤트가 시작된다(가시에 죽어야 시작되는 구조 금지). `abilities.wire`와 `ceilingHang`이 같이 열리고, 카드가 뜨기 전에 저장된다. 차지 공격과 구속 폭탄은 잠금 유지. 위도우의 대사 두 줄, 카드, 교육 문구는 명세 원문이고 `Stage02Text.ts`에만 있다. 새 스토리 대사는 사용자 승인 없이 쓰지 않는다.
- 기믹(`src/gimmicks/`): 가시 `Spikes`(그린 금속 = 판정, 무적·대시·와이어와 무관하게 즉사, 한 틱의 이동 경로를 검사), 떨어지는·움직이는 컨테이너 `MovingSolids`(동적 고체, 타기·매달리기·와이어 가능, 끼이면 압사), 제어기 `Levers`(공격으로 작동, 한 번 켜면 유지·저장), 물 `Water`(공기 100, 초당 5 감소, 0이면 1초마다 HP 20. 연출·일시정지·메뉴 중에는 `hold`). 화면 밖에서 떨어지거나 쏘지 않는다.
- 수중 이동은 `player.move = 'swim'`이고 수치는 `Tuning`의 Water 묶음이다. 지상 수치에 영향을 주지 않는다. `player.submerged`는 머리가 잠긴 상태(공기 감소, 소리 저역 필터, 화면 색).
- 항만 전투원은 `EnemyDef.port` + `src/enemies/PortAI.ts`(준비 → 조준 고정 → 공격 → 재장전)다. 예고 그림(`PortPeople`의 조준선·부채꼴, `PortShots`의 착지·폭발 범위) = 실제 판정이다. 지나온 체크포인트의 전투를 반복하지 않게 `EnemySpawn.until`을 쓰고, 죽어서 다시 시작하면 나머지 적은 돌아온다(`StageData.enemiesReturn`).
- 진행 상태는 enter → play ⇄ event / card / record / boss → finale → office → terminal → clear다. `play`가 아니면 HUD가 물러나고, 기록과 마지막 안내는 세계를 멈춘다(`holdsWorld`). 컷신 카메라는 `CutsceneCamera`(습격과 공용), 와이어 구간의 화면은 `StageData.frames`가 잡는다. 저장은 `RaidSave.stage02`이고 없는 값은 기본값으로 읽는다.
- 그림: `CheonhangRenderer` + `src/rendering/cheonhang/`(배경 → 256px 조각으로 미리 그린 지형 → 움직이는 소품 → 물 뒤 → 기믹 → 인물 → 물 앞 → 가시 → 탄). 가시와 탄은 물보다 나중에 그린다. 시트는 `scripts/build_stage02_harbor|rooms|props|people.py`(공용 `harbor_pixels.py`)로만 만든다 → `assets/characters/stage02/`. 배경은 발판보다 항상 어둡게, 와이어를 걸 곳과 안전한 곳은 청록·흰 불빛, 위험은 붉은색·노란색이다.
- 소리: `src/audio/HarborSounds.ts`(효과음·환경음), 배경음은 `Sfx`. 게임 로직은 `world.sounds`에 id만 넣는다. 머리가 잠기면 전체 출력에 저역 필터가 걸린다.
- 개발용 진입 `?stage=stage02[&from=<체크포인트>]`(저장 안 함). 화면 확인: `npm run build && node scripts/stage02-shots.mjs [outDir] [event,ui,areas | 장소 id] [배율]`. 실제 브라우저 전체 플레이: `node scripts/stage02-play.mjs [outDir] [체크포인트|-] [촬영 간격(초)]`(아지트 게시판에서 출발, 실제 키 이벤트, 적 전투 포함, 프레임 비용 출력). 테스트: `tests/stage02*.test.ts`, `harborgimmicks`, `water`, `portsoldiers`.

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
- 한소율 원본은 `assets/portraits/han_soyul/source/`(덮어쓰지 않는다). `python3 scripts/build_standing_han_soyul.py`가 배경 잡티 제거, 목 절단면·절단선 제거만 해서 PNG를 만든다(다시 그리기·색 보정 없음).
- 정보상(`informant`)의 원본은 `assets/portraits/informant/source/`(덮어쓰지 않는다)이고 `python3 scripts/build_standing_informant.py`가 목 경계만 다듬는다. 표정은 사용자가 준 `default` 하나뿐이라, 없는 표정은 `default`로 나온다. 화면 오른쪽에 서서 왼쪽을 본다(원본 방향 그대로).
- 빅터(`victor_cross`)는 사용자가 준 그림이다(기준 문서 `docs/VICTOR_ART_PROGRESS.md`). 원본 `assets/characters/victor/source/`, `assets/portraits/victor_cross/source/`를 덮어쓰지 않는다. 전투 시트는 `python3 scripts/build_victor_parts.py`(관절 파츠 19개) 다음 `build_victor.py`로, 스탠딩은 `build_victor_standing.py`로만 만들고 `check_victor_standing.py`로 확인한다. 표정은 `default`/`serious`/`exhausted`/`lecherous`/`surprised`뿐이다. 그림을 바꿔도 클립의 fps·프레임 수(= 공격 타이밍)는 바꾸지 않는다(`tests/victorart.test.ts`).
- 대화창 디자인은 그대로다. 인물은 대화창 뒤(`CUT`)에서 끝난다.
- 확인: `?stage=raid4&from=lab&talk=<id>[&say=<대사>]`(임시 테스트, 저장 안 함, 정식 시나리오 아님), `npm run build && node scripts/standing-shots.mjs [outDir] [id]`, 위도우는 `node scripts/widow-standing-shots.mjs [outDir] [배율]`.

## 적 절단 사망 (사용자 요청: 검으로 죽이면 오체분시)
- 칼날 처치(검 공격 전부 + 와이어 회전 베기, `isBlade`)만 `src/enemies/Sever.ts`로 머리·몸통·두 팔·두 다리로 나뉜다. 실 바늘·폭탄·낙사는 기존 쓰러짐 그대로다.
- 오프닝의 박사는 목만 떨어진다(사용자 요청): 몸은 기존 쓰러짐 컷을 머리 없이 재생하고(`doctorCut`, 컷별 목선 `NECKS`), 이어하기에서는 `restSevered`로 머리가 바닥에 놓여 있다.
- 보스, 포탑, 훈련 표적, 최고 책임자는 나누지 않는다(`severLayout`). 조각은 시각 전용이다: 지형에만 부딪히고(`moveX/moveY`), 전투·AI·구역 클리어는 `e.severed`를 읽지 않는다.
- 경비원 조각은 기존 시트의 'hit' 컷을 실행 중에 잘라 쓴다(`rendering/SeveredSprites.ts`, 원본 PNG 수정 금지). 시트의 'hit' 컷이 바뀌면 절단선(`PLANS`)과 `SEVER_PARTS`를 같이 고친다. 항만 전투원(STAGE 02)은 시트에 여섯 조각의 컷이 따로 있다(`people.json`의 `parts`).
- 화면 확인: `npm run build && node scripts/sever-shots.mjs [outDir]`. 테스트: `tests/sever.test.ts`.

## 명령
- `npm run dev` / `npm run build` / `npm run preview`
- `npm run test` — Vitest. 변경 후 항상 실행한다.
- `npm run build && npm run e2e` — 실제 Chromium E2E. 일곱 부분(`play`, `raid`, `home`, `stage02`, `memories`, `stage03`, `stage04`)이 동시에 돌고, 하나만 돌리려면 `node scripts/e2e.mjs <부분>`. 결과 스크린샷은 `screenshots/`(git 제외)에 저장된다.
  - 브라우저에서 동작이 바뀌는 변경을 했다면 실행한다. e2e는 `dist/`를 쓰므로 반드시 build를 먼저 한다.
- GitHub Pages 배포는 `.github/workflows/pages.yml`이 `master` 푸시마다 한다(`dist/`만 배포, 저장소 Settings > Pages > Source는 "GitHub Actions"). Vercel은 따로 배포한다. 자산 경로는 상대 경로를 유지한다(`base: './'`, 코드에 `/assets/…` 금지). 확인: `npm run build && node scripts/pages-check.mjs [배포 주소]`, `E2E_BASE=/widow/ npm run e2e`.
- `node scripts/pose-gallery.mjs` — 모든 애니메이션 클립의 포즈 시트를 `screenshots/pose-gallery.png`로 만든다(dev 서버 사용).
- `python3 scripts/build_4head_ref.py` — 파츠·rig 재생성. 휴지 자세와 원본의 불일치 픽셀 수를 출력한다. `screenshots/4head-labels.png`(파츠 경계)와 `4head-compare.png`(원본 | 조립 | 겹치기 | 불일치)도 만든다. `--map`은 색 분류 지도를 출력한다.

## 아키텍처 규칙
- `GameWorld`와 그 하위(core 로직, physics, player, thread, combat, enemies, animation)에는 DOM API를 쓰지 않는다. 테스트가 node에서 GameWorld를 직접 구동한다.
- 렌더러(`src/rendering`)와 UI(`src/ui`)는 상태를 읽기만 한다. 예외는 디버그 패널의 tuning/flags/timeScale 쓰기와, 시각 전용인 `renderer.anim`(미리보기·파츠·물리 수치) 쓰기다.
- 상태는 레이어별로 따로 둔다: 이동 `player.move`, 공격 `combat.state`, 차지 `combat.charging`, 와이어 `thread.phase`/`cooldown`, 무적 `player.invuln`(피격)/`player.spinInvuln`(회전).
- 게임 로직은 키 코드가 아니라 `Action`만 읽는다(`InputState`). 새 입력을 만들면 `ACTIONS`, `ACTION_LABELS`, `DEFAULT_BINDINGS`에 추가한다. 디버그 패널은 `InputManager.keyHandler`로 별도 입력 컨텍스트를 쓴다.
- 수치는 `src/config/Tuning.ts`에 둔다. 디버그 패널에 노출하려면 `TUNING_META`에 추가하고, min ≤ 기본값 ≤ max를 지킨다(테스트가 검사한다).
- 공격은 `AttackData.ts`, 애니메이션은 `assets/characters/protagonist/animations.json`, 레벨은 `TestStage.ts`에 데이터로 추가한다.
- 충돌체(`player.box`)는 시각 포즈와 독립적이다. 애니메이션이 충돌체를 바꾸지 않는다.
- 위치는 반드시 `CollisionWorld.moveX/moveY`(스윕)를 거쳐 바꾼다. 직접 대입하면 터널링이 생긴다. 예외는 텔레포트나 리스폰 뒤의 `depenetrate`다.
- 그림은 `ArtLoader.loadArt`로 받는다(실패하면 다시 받음). 렌더러는 그림이 없다고 예외를 던지지 않는다. 비워 두고, 미리 그려 저장한 것은 도착 뒤 다시 그린다(`artVersion`).
- 히트스톱이나 일시정지는 `GameTime`으로 처리한다. 메인 스레드를 막는 대기를 쓰지 않는다.
- 고정 60Hz 틱 기준 프레임 수와 `FIXED_DT`를 쓴다. 렌더 delta를 로직에 쓰지 않는다.
- 렌더 보간: 주인공·카메라·적은 `prevX/prevY`(틱 시작 위치)와 `alpha`로 보간해서 그린다. 픽셀 맞춤은 `snapView` 한 곳에서 한다(주인공을 화면에 고정하고 배경이 정수 픽셀로 흐름). 카메라를 따로 반올림하거나 틱 위치에 그리면 60Hz가 아닌 화면에서 흔들림(멀미)이 생긴다(`tests/renderjitter.test.ts`). 렌더러의 시각 애니메이션 시간은 그린 프레임 수가 아니라 실제 시간으로 센다.

## 테스트 작성
- `tests/helpers.ts`의 `makeWorld(extraSolids, enemies)`로 평지 테스트 월드(바닥 y=400, 플레이어 x=200)를 만든다. 입력은 `run(w, frames, held, pressedFirst)`, `step(w, held, pressed, released)`, `until(w, cond, max)`로 넣는다.
- 실제 스테이지가 필요하면 `new GameWorld()`를 만들고 `teleport('C')` 등으로 이동한다(벽·천장 구조물은 `teleport('I')`). 스테이지 거리(구덩이 폭, 벽 높이)를 바꾸면 `tests/stage.test.ts`로 경로가 성립하는지 확인한다.
- 무작위 입력 견고성 테스트(enemies, phase7)는 NaN이 없는지, 지형에 겹치지 않는지 검사한다. 물리를 바꾼 뒤에는 반드시 이 테스트를 통과시킨다.

## 커밋
- Phase나 기능 단위로 커밋하고, DEVELOPMENT_LOG.md를 함께 갱신한다.
