# STAGE 02 클리어 후 시나리오 · INTERLUDE 02 — 지쳐버린 실

기준 문서. 바꾸면 같이 고친다. 명세의 모든 대사는 `tests/fixtures/after-stage02-lines.txt`(명세에서 뽑은 원문 116줄)와 한 글자씩 비교된다.

## 1. 흐름과 저장 (`RaidSave`)

| 순서 | 코드 | 저장되는 값 |
|---|---|---|
| 빅터 격파 → 항복 → 처형 | `Stage02Finale` | `stage02.bossDefeated` → `victorExecuted` |
| 밀수업자 사무실: 심문 → 처형 | `Stage02Office` | `clerkQuestioned` → `clerkDead` |
| 컴퓨터: 파일 5개를 직접 연다 | `TradeTerminal`, `TradeTerminalUi` | `files[]` → `filesSecured` |
| STAGE CLEAR 화면 | `Stage02Director.showClear` | `stageClear`, `active: false` |
| 다음 날 지하 바 → 조사 의뢰 → 실신 | `Interlude02Director` 'bar' | `interlude02`: bar → requested → fainted |
| 꿈(과거) | 'dream' | dreamt |
| 병원 → 휴식 기간 | 'ward' | complete, `resting: true` |

- 값은 앞으로만 간다. 이어하기는 마지막으로 끝낸 장면의 다음 장면부터다(`sceneOf`). 메뉴에는 "STAGE 02 클리어 · INTERLUDE 02" / "INTERLUDE 02 완료 · 휴식 기간"이 나온다.
- 빅터만 격파한 옛 저장은 초기화되지 않는다. 다시 들어가면 보스전 없이 항복 장면부터 이어진다(아지트에 있던 저장은 게시판에서 다시 출발).
- 건너뛰기: C를 약 0.9초 누르면 지금 장면만 넘기고, 그 장면이 남길 값은 모두 저장된다. 파일 조사는 건너뛸 수 없고 자동 완료되지 않는다.
- INTERLUDE 02가 끝나면 아지트로 돌아간다(임시 종착점). 휴식 기간의 사건은 `RaidSave.resting`을 읽는 자리(`Game.afterStage02`)에서 시작하면 된다.

## 2. 꿈 장면
- `Interlude02Renderer`가 배경 → 위도우의 스탠딩 → 대화창 순서로 고해상도 레이어에 합친 뒤 `Vhs.ts`가 색을 모두 빼고 주사선·약한 입자·가끔 어긋나는 줄·잡음을 얹는다. 밝기는 천천히만 변하고, 말하는 동안에는 잡음을 15% 아래로 둔다. 연속 점멸은 없다.
- 침대는 parts → partial → almost → done의 네 그림이다. 끝은 강한 잡음 → 피아노 끊김 → 그가 줄무늬로 일그러짐 → 둘 다 사라짐 → 완성된 침대만 남음 → 암전 순서다.
- 남편의 얼굴은 돌린 고개·앞머리·역광으로 가린다. 그의 스탠딩 일러스트는 없다.
- 위도우의 대사에는 과거 스탠딩(긴 머리, `era: 'past'`)이 흑백으로 나온다(사용자 요청). 줄마다 쓰는 표정은 `Interlude02Text.ts`의 `DREAM_FACES`다. 몸은 과거의 몸(카키 카디건, `body/past.png`)이다. 장면 속 과거의 위도우도 현재와 같은 리그에 과거 외형을 입힌 것이다(`src/animation/HomeWidow.ts`, 자세 데이터는 `people.json`의 `home`). 장면 속 두 사람이 스탠딩(화면 왼쪽 x 230까지)에 가려지지 않게 `LAYOUT02.view`를 잡았고 `tests/interlude02.test.ts`가 검사한다. 병원 장면에는 스탠딩이 없다(환자복 그림 없음).

- 두 사람은 자기 대사가 출력되는 동안에만 몸이 움직인다(사용자 요청, `Interlude02Director.update`의 `ACTS`가 손동작 예외 목록).
- 바에서 위도우는 앞으로 엎어진다(사용자 요청). 테이블보다 앞에 그린다.

## 3. 새 자산 (모두 코드로 그림, 파일 하나씩 교체 가능)
| 자산 | 파일 | 만드는 스크립트 |
|---|---|---|
| 남편 · 환자복 · 과거 위도우의 자세 | `assets/characters/interlude02/{husband,widow_gown}.png`, `people.json` | `build_interlude02_people.py` |
| 과거의 위도우 그림 | `assets/characters/protagonist_past/` | `build_past_widow.py` |
| [지하 바와 테이블](INTERLUDE01_PROGRESS.md#지하-바) | `assets/scenes/bar/` | `build_scene_bar.py` |
| 신혼집 거실, 맞잡은 손 | `assets/scenes/home/` | `build_scene_home.py` |
| 아기 침대 4단계 | `assets/scenes/crib/` | `build_scene_home.py` |
| 병실 | `assets/scenes/hospital/` | `build_scene_hospital.py` |
| 사무실 | `assets/scenes/office/` | `build_scene_office.py` |
| 처형·비틀거림·실신 등 위도우 클립 | `animations.json` | `author_anim_v11.py` |

공용 픽셀 도구는 `scripts/scene_pixels.py`다. 정보상은 사용자가 준 그림의 [관절 리그와 스탠딩](INFORMANT_RIG.md)이다. 위도우의 의식이 흐려지는 술집 마지막 세 줄과 검은 화면의 목소리에는 스탠딩을 띄우지 않는다(웃는 표정 하나뿐이다).

## 4. 명세에 없어서 정한 것 (확인 필요)
- 파일 01·02·03·05의 표 안 숫자, 운송 번호, 경유지 이름은 채움 자료다. 파일의 제목·종류·취지는 명세대로다. 목적지는 지워져 있다.
- 건너뛰기 방식(C 길게 누르기).

## 5. 만들지 않은 것 (명세 38)
STAGE 03, 새 습격 대상·메인 임무, 시가지·암시장·서브 의뢰·자유행동 시간, 자택 방문, 추가 회상, 새 AT 파츠·능력. 남편의 이름·얼굴·생사·경위 등 명세 39의 정보는 게임 어디에도 없다.

## 6. 확인
- 테스트: `tests/stage02after.test.ts`, `tests/interlude02.test.ts`, `tests/sections.test.ts`, e2e `stage02` 부분.
- 화면: `npm run build && node scripts/interlude02-shots.mjs [outDir] [bar,dream,ward] [배율]`(끝까지 재생, 대사마다 캡처), `node scripts/stage02-after-shots.mjs [outDir] [finale,office,pc]`.
- 개발용 진입(저장 안 함): `?stage=interlude02&scene=bar|dream|ward`. 메뉴 "구간 선택"의 INTERLUDE 02 네 항목.
- 미검증: 사람이 직접 본 연출 속도와 소리(소리는 코드로 만들었고 귀로 듣지 못했다), Safari·Firefox의 흑백 처리.
