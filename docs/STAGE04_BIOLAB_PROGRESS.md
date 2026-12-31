# STAGE 04 지하 생명공학 연구소 — 진행 기록

- 브랜치: `underground-biotech-laboratory` → `master`
- 명세: "지하 생명공학 연구소 스테이지 구현"(사용자 요청 원문은 대화에 있다). 오프닝 대사 원문은 `tests/fixtures/stage04-lines.txt`.

## 구현한 것

| 항목 | 상태 | 파일 |
|---|---|---|
| 오프닝(중앙 관제실, 격리실 개방) | ✅ | `src/story/Stage04Opening.ts`, `Stage04Text.ts`, `src/rendering/biolab/OpeningRooms.ts` |
| 장윤지 스탠딩(표정 4종), 도트, 연구원 둘 | ✅ | `assets/portraits/jang_yunji/`, `assets/characters/stage04/labPeople.png` |
| 맵 11개 구역 + 선택 도전 둘 + 숨은 창고 둘 | ✅ | `src/stages/BiolabStage.ts`(`BL`), `BiolabProps.ts` |
| 생체 장애물 | ✅ | `src/gimmicks/Bio.ts` |
| 실패체 다섯 종류 | ✅ | `src/enemies/Failures.ts`, `EnemyDefs.ts` |
| 팬텀, 등딱지, AT 초전도, AT 코어 | ✅ | `src/config/AtParts.ts`, `src/combat/Carapace.ts`, `SpecialAt.ts` |
| 연구 기록 여섯 장, 체크포인트 일곱 곳, 저장 | ✅ | `src/story/Stage04Director.ts` |
| 그래픽, 효과음, 배경음 | ✅ | `src/rendering/BiolabRenderer.ts` + `biolab/`, `src/audio/BiolabSounds.ts`, `Sfx.ts` |

## 만들지 않은 것 (명세 1)

- 장윤지의 AT 이식, 변이한 모습, 보스전, 중간보스, 새 특수 AT 테크닉, 보스 뒤의 시나리오, 스테이지 클리어.
- 마지막 문(`lastDoor`)은 "개발 중" 안내만 낸다. 돌아가거나 남을 수 있고 클리어로 기록하지 않는다(`reachedEnd`만 저장). 보스전은 `Stage04Director`의 `end` 단계 자리에 잇는다.
- 그래서 두 번째 MEMORIES는 아직 정식 플레이로 열리지 않는다.

## 구역

01 진입로 → 02 일반 연구 → 03 수용 시설 → 04 이식실 → 05 변이 조직 → 06 배양 시설 → 07 신경 반응(선택: 팬텀) → 08 고위험 격리(선택: 등딱지) → 09 에너지 분석실(숨은 창고: 초전도, 코어) → 10 중앙 연구 → 11 최종 연구실 앞.
체크포인트: `implant`, `tissue`, `phantomGate`, `carapaceGate`, `analysis`, `central`, `finalLab`.

## 장애물과 적

- 수축·확장하는 조직(경고 → 자람 → 멈춤 → 물러남. 막히면 밀어내고 압사는 없다), 벽 촉수(방향 고정 뒤 공격), 감지 신경막(건드리면 촉수가 깬다), 분비샘과 부식 웅덩이(40), 약한 조직 발판, 생체 핵과 막(핵을 부수면 열리고, 못 연 채 죽으면 핵이 되살아난다), 격리실 문이 열리는 습격.
- 적 체력 / 접촉 피해: 일반형 45 / 20, 포복형 30 / 20, 갑피형 90 / 20(앞에서 30%만 들어감), 분비형 40 / 20(검에 1.4배), 잠복형 38 / 20.
- 필수 길은 파츠, MEMORIES 무기, 특수 AT 없이 갈 수 있다(`tests/stage04route.test.ts`).

## 파츠

- 팬텀(4): 지상·공중·천장 대시와 거기서 이어진 대시 공격 중 무적. 대시가 끝나는 틱에 끝난다. 와이어, 점프, 대시 점프에는 없다. 즉사(가시, 용암, 압사, 낙사)는 막지 못한다.
- 등딱지(4): 등 뒤에서 온 공격을 막는다. 닿은 곳과 진행 방향이 모두 뒤여야 한다(`fromBehind`).
- AT 초전도(3): 특수 AT 소비 절반(올림).
- 조합: 무적이 겹쳐 이어지지 않고, 대시가 끝없이 이어지지 않는다(`tests/stage04parts.test.ts` "combinations").

## 그림을 다시 만들 때

- `scripts/build_stage04_backdrop|rooms|props|people|failures.py`(공용 `biolab_pixels.py`), 스탠딩 `node scripts/build_standing_yunji.mjs`. 모두 코드로 그린다(이미지 생성 없음).
- 장윤지의 정식 일러스트로 바꾸려면 `assets/portraits/jang_yunji/`의 `body.png`, `expressions/*.png`와 `portrait_config.json`의 크기·목 위치만 바꾼다. 코드는 그대로다.

## 확인 방법

- `?stage=stage04[&from=<체크포인트>][&parts=phantom,superconductor]`(저장 안 함. 용량을 넘는 파츠는 끼워지지 않는다).
- `npm run build && node scripts/stage04-play.mjs [outDir] [way,phantom,carapace,superconductor,core_biolab]`: 실제 키로 MISSION SELECT에서 마지막 문까지, 도전 구역 둘, 숨은 창고 둘.
- `node scripts/stage04-shots.mjs [outDir] [장소,… | opening | parts] [배율]`, `node scripts/e2e.mjs stage04`.
- 테스트: `tests/stage04*.test.ts`. 지형을 바꾸면 `stage04map`, `stage04route`를 모두 돌린다.

## 남은 것

- 🟡 난이도는 자동 플레이어로만 쟀다. 사람의 체감은 확인하지 못했다.
- 🟡 소리는 코드로 만들었고 빌드에서 오류 없이 울리는 것까지만 확인했다. 귀로 들은 확인은 없다.
- 미검증: Safari, Firefox, 저사양 기기.
