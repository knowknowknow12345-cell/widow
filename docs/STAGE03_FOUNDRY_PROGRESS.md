# 선택형 스테이지 · STAGE 03 중공업 제련 시설 — 진행 기록

작업이 끊겨도 이어서 할 수 있도록 PHASE가 끝날 때마다 갱신한다. 끝내지 못한 것, 실패한 것은 그대로 적는다.

- 브랜치: `stage03-foundry` (끝나면 `master`에 병합)
- 명세: "선택형 스테이지 시스템 및 STAGE 03 중공업 제련 시설 구현" (사용자 요청 원문은 대화에 있다)

## 진행 상태

| PHASE | 내용 | 상태 |
|---|---|---|
| 01 | 기존 시스템 분석, 이동 수치 측정 | 완료 |
| 02 | 정보상 연락 이벤트, MISSION SELECT, 네 스테이지 데이터, 저장 | 완료 |
| 03 | 공통 환경 시스템 (컨베이어, 압축기, 톱날, 용암, 즉사, 증기, 이동 발판) | 완료 |
| 04 | 신규 적 4종 | 완료 |
| 05 | 회복 아이템 드롭 | 완료 |
| 06 | 신규 AT 파츠 3종, 최대 AT 증가 코어 | 완료 |
| 07 | STAGE 03 맵, 그래픽 | 완료 |
| 08 | 중간보스 SCRAP CRUSHER | 완료 |
| 09 | 통합 | 완료 |
| 10 | 배포 | 완료 (GitHub Pages, Vercel 공개 사이트에서 확인) |

## 만들지 않는 것

- (최종보스 FURNACE와 클리어는 뒤의 명세로 구현됐다: `docs/AT_ABSORPTION_PROGRESS.md`)
- (STAGE 04는 뒤의 명세로 최종 연구실 앞까지 구현됐다: `docs/STAGE04_BIOLAB_PROGRESS.md`)
- STAGE 05, 06의 맵, 적, 보스, 시나리오. 선택 화면과 데이터 구조만 있고 진입은 막는다.
- 시설의 기업명(미확정). 임의로 붙이지 않는다.

## PHASE 01 — 분석과 실측

이동 (기존 값을 바꾸지 않는다. 60틱/초 월드에서 잰 값)

| 항목 | 값 |
|---|---|
| 달리기 | 280 px/초 |
| 지상 대시 | 620 px/초, 최대 19틱, 196.3 px |
| 공중 대시 | 650 px/초, 최대 11틱, 119.2 px |
| 점프 | 높이 140 px, 공중 40틱 |
| 대시 점프 | 수평 300 px (18.8칸) |
| 대시 점프 + 공중 대시 | 수평 419 px (26.2칸) |

벨트 위에서 실제로 나아가는 속도 (px/초)

| 이동 | 정지 바닥 | 45% (126) | 65% (182) | 85% (238) | 105% (294) |
|---|---:|---:|---:|---:|---:|
| 달리기 | 280 | 154 | 98 | 42 | **-14** |
| 달리며 점프 반복 | 280 | 259 | 250 | 240 | 231 |
| 지상 대시 반복 | 537 | 411 | 355 | 299 | 243 |
| 대시 점프 반복 | 440 | 428 | 423 | 418 | 412 |

벨트는 땅에 선 사람만 옮긴다(기존 규칙). 그래서 최종 구간에서는 달리기만으로는 뒤로 밀리고, 점프와 대시 점프를 써야 나아간다. 가속 모듈 없이도 된다.

기존 규칙 가운데 그대로 쓰는 것

- 최대 AT: `AT 용량 = 6 + 획득한 코어 수` (`config/AtParts.ts`). 이번 코어도 같은 규칙으로 +1.
- 즉사: `CombatSystem.killPlayer()`가 무적, 체력, 피해 감소를 거치지 않는 별도 경로다.
- 스테이지는 데이터(`StageData`), 기믹은 `GimmickSystem`, 이야기는 디렉터(`WorldDirector`), 저장은 `wft.save.v2`(`RaidSave`, 없는 필드는 기본값).

## PHASE 02 — 연락과 MISSION SELECT

- 연락: `HideoutDirector.contact` + `PhoneCall`. 첫 MEMORIES를 끝내고 아지트에 서면 한 번만 온다(`contactDue`). 이 기능이 생기기 전에 이미 돌아온 저장도 다음에 아지트에 들어올 때 온다. 대사는 `RoutesText.ts`, 원문 대조는 `tests/fixtures/stage03-lines.txt`.
- 네 스테이지: `Routes.ts`(데이터, 저장, 규칙) + `RouteStages.ts`(맵 연결). 새 스테이지는 `built: true`와 맵 하나로 열린다.
- 화면: `MissionSelectMenu` / `MissionSelectRenderer`, 카드 그림 `scripts/build_mission_cards.py`. 장비 화면은 기존 WEAPONS·AT PARTS 화면을 그대로 쓴다(`EquipMenu`).
- 아지트의 사건 게시판에도 "네 개의 경로" 항목이 생긴다(다시 들어가는 길).
- 두 번째 MEMORIES: `openSecondRest`. 서로 다른 두 스테이지의 첫 클리어가 조건이고, 아직 두 번째 스테이지가 없으므로 정식 플레이에서는 열리지 않는다.
- 전화 자세: `scripts/author_anim_v14.py`(`phoneCall`, v5를 다시 돌리면 이것도 다시 돌린다).
- 확인: `npm run build && node scripts/routes-shots.mjs [outDir] [call,open,cards,equip,board]`(실제 키). 개발용 진입 `?stage=missions[&first]`. 테스트 `tests/routes.test.ts`.

## PHASE 03 — 환경 장치

- `src/gimmicks/Foundry.ts`: 용암(`lava`), 톱날(`saw`). 접촉 즉사는 `killPlayer` 경로라 무적·파츠·최대 체력과 무관하다.
- 압축기: 모두 압사(즉사). 피해형 압축기는 사용자 요청으로 없앴다.
- 증기: `electricEmitter`의 `look: 'steam'`(판정 = 그림).
- `src/gimmicks/ScrapRun.ts`: 강제 스크롤, 벨트 속도, 분쇄 구역, 상자, 닫히는 격벽, 진행률, 초기화.
- 테스트 `tests/foundrygimmicks.test.ts`.

## PHASE 04 — 신규 적 4종

- 두뇌 `src/enemies/AtRobots.ts`, 정의 `EnemyDefs.ts`(`atFlyer`, `atShield`, `atCrusher`, `atTurret`), 그림 `src/rendering/RobotPeople.ts` + `assets/characters/stage03/`(`scripts/build_stage03_robots.py`, 코드로 그린 도트).
- 체력 / 접촉 피해 / 공격 피해: 비행 35 / 24 / 30, 방패 60 / 20 / 30, 압쇄 90 / 20 / 15, 포탑 30 / - / 30. 경비원은 접촉 20, 총알 30.
- 방패는 앞을 막고 뒤와 위쪽 뒤로 넘어가면 맞는다. 압쇄 로봇은 경직되지 않는다. 포탑은 바닥·천장·벽(`mount`)에 단다.
- 확인: `npm run build && node scripts/robot-shots.mjs [outDir]`. 테스트 `tests/atrobots.test.ts`.

## PHASE 05 — 회복 드롭 (모든 스테이지 공통)

- `src/combat/Drops.ts`(`GameWorld.drops`), 그림 `src/rendering/DropRenderer.ts`(코드로 찍은 도트).
- 적 한 명이 쓰러질 때 한 번만 추첨: 소형 8%(+20), 대형 1%(+60), 특수 AT 캡슐 5%(+20, 흡수한 능력이 있을 때만), 없음 86%. 재순환 회로 장착 중 16% / 2% / 10% / 72%(플레이어가 처치한 적만).
- 보스, 이야기 인물, 훈련 표적, 허수아비는 제외. 분쇄기에 먹힌 적과 낙사한 적은 남기지 않는다.
- 10초 뒤 사라지고 마지막 3초는 깜박인다. 용암, 톱날, 분쇄 구역에 닿으면 사라진다. 동시에 14개까지.
- 테스트 `tests/drops.test.ts`(20만 회 추첨 비율 포함).

## PHASE 06 — AT 파츠 3종, 코어

- `absorber` 충격 완충기: 넉백 0px. 피해, 경직, 피격 무적은 그대로.
- `accelerator` 가속 모듈: 지상·공중 대시 속도 ×1.15. 지상은 시간이 같아 거리도 ×1.15, 공중(천장 대시 포함)은 남은 거리(`player.dashRoom`)로 끊어서 최대 거리가 실측 오차 0.01px 안에서 같다. 수중 대시와 대시 어택 돌진은 그대로.
- `recycler` AT 재순환 회로: HP와 특수 AT 회복 아이템의 드롭 확률 ×2. AT를 직접 회복시키지 않는다.
- 코어 `core_foundry`: 최대 AT +1(영구, 한 번).
- 스캐너: 가장 가까운 것이 코어이면 다른 소리와 분홍색 표시.
- 테스트 `tests/foundryparts.test.ts`.

## PHASE 07 — 맵과 그래픽

- `src/stages/FoundryStage.ts`(칸 단위 데이터), 소품 `FoundryProps.ts`, 디렉터 `src/story/Stage03Director.ts`.
- 구역: 01 외곽 하역장, 02 폐기물 분류, 03 압축 및 분쇄, 04 폐기물 처리 구역(중간보스), 05 용광로 및 제련, 06 조립 및 재활용, 07 최종 구역 전실·격벽·보스 공간(FURNACE).
- 체크포인트 8곳: sort, press, crusher, furnace, furnaceMid, assembly, assemblyLow, finalGate.
- 수집품: 충격 완충기(02), 가속 모듈(03), AT 재순환 회로(05), 코어(06). 가속 모듈은 취약한 천장 위의 폐쇄 정비실에 있어 중력 테크닉이 필요하고(사용자 명세), 나머지는 기본 이동만으로 얻는다. 중간보스 안에는 없다.
- 그림: `FoundryRenderer` + `src/rendering/foundry/`, 파이썬 스크립트로 찍은 도트(이미지 생성 도구를 쓰지 않음). 벨트, 톱니, 압축기, 로봇 팔, 크레인, 용융 금속, 톱날이 실제로 움직인다.

## PHASE 08 — SCRAP CRUSHER

| 구간 | 벨트(달리기 대비) | 화면이 밀리는 속도 px/초 |
|---|---:|---:|
| 1 | 45% | 150 |
| 2 | 65% | 175 |
| 3 | 75% | 200 |
| 4 | 85% | 220 |
| 5 | 105% | 245 |

- 길이 1,196칸. 키 입력만 하는 자동 플레이어가 파츠 없이 48~53초에 통과한다(출발 시각 12가지 모두 성공, 피해 10~40). 사람이 더 느리게 가면 스크롤이 허용하는 최대 약 95초까지다. 목표 60~90초는 사람이 재 본 값이 아니다.
- 톱날과의 최소 간격 95 px. 압축기에 끼이면 즉사.

## PHASE 09 — 통합

- 저장, 체크포인트, 재도전, 구간 선택(STAGE 03 아홉 구간, MISSION SELECT), 임무 게시판 재진입, 디버그 패널.
- 수집품 획득 카드와 CUSTOMIZE 화면(파츠 11개, 긴 이름과 긴 설명)이 맞게 들어간다.
- 실제 브라우저 자동 플레이(`scripts/stage03-play.mjs`): 연락부터 마지막 격벽까지 도달. 프레임당 처리 시간 중앙값 3.2ms, p99 6.7ms.

## 임시로 정한 수치

- AT 파츠 장착 비용(명세에 없음): 충격 완충기 3, 가속 모듈 2, AT 재순환 회로 2.
- 코어의 증가량 +1(기존 최대 AT 규칙을 따름).
- 신규 적의 체력, 피해, 속도(위 PHASE 04).

- RESEARCH / FUNDS / PERSONNEL ROUTE: 명세에 영문 표기가 없는 세 경로의 임시 표기.

## 발견하고 고친 오류

- 로봇 그림을 받지 못한 채 처음 들어가면 카메라가 앞으로 간 뒤 게임이 영구 정지했다(사용자 신고). 그림은 다시 받고, 없는 동안에는 비워 둔다. 예외가 나도 루프가 멈추지 않는다(`ArtLoader`, `GameLoop`, e2e "pictures that fail to load").
- 경고 연출이 끝난 뒤에도 연출용 걷기 속도(18%)가 남아 탈출 중 달리기가 벨트에 밀렸다. 대시만 쓰는 자동 플레이어로는 드러나지 않았고 실제 키 e2e에서 드러났다.
- 마지막 격벽 앞의 안내가 나오지 않았다(두 판정 거리가 서로 어긋남).
- 용광로의 비행 로봇 셋이 뗏목 위의 플레이어를 용암으로 밀어냈다. 발판 위쪽으로 옮겼다.
- 첫 절단 처치에서 25~35ms 프레임 튐: 조각을 미리 한 프레임에 하나씩 만든다.
- CUSTOMIZE에서 긴 파츠 이름과 설명이 창을 벗어났다.

## 남은 일

- STAGE 04의 보스전, STAGE 05~06, 두 번째 MEMORIES를 여는 장면.
- 사람이 플레이한 난이도와 실제로 들은 소리는 확인하지 못했다.
