# 과거 위도우 — 스탠딩과 인게임 도트

사용자가 준 두 그림(몸 일러스트, 4등신 도트)으로 과거 회상과 MEMORIES의 위도우를 바꿨다.

## 1. 구조
- 외형은 `src/animation/Looks.ts`의 그림 세트다: `present`(`assets/characters/protagonist`), `past`(`assets/characters/protagonist_past`). 관절 32개, 파츠 이름, 부모, z, 클립(`animations.json`), 표정, 물리 코드는 같다. 다른 것은 파츠 PNG, `rig.json`의 위치, `physics.json`의 옷 값뿐이다.
- 바꾸기: `AnimationController.setLook(look)`. 클립, 시간, 방향, 관절 각도, 스프링은 이어진다. 게임 로직(`GameWorld`)은 외형을 읽지 않는다. `player.look`은 기본 `present`이고 저장하지 않는다.
- 회상의 인물은 `PastWidowPose`(리그 + 스프링 + 표정 + 뒷모습)이고, 플레이와 같은 `CharacterRenderer.paint`로 그린다.
  - MEMORIES 세 곳: `MemoryActor`의 `past_widow`, `past_widow_back`(뒷모습), `past_widow_range`(귀마개).
  - INTERLUDE 02의 꿈: `HomeWidow`(자세는 `people.json`의 `home`).

## 2. 자산
| 자산 | 위치 | 만드는 것 |
|---|---|---|
| 도트 원본 | `protagonist_past/source/reference_4head.webp` | 덮어쓰지 않는다 |
| 파츠 40개, `rig.json` | `protagonist_past/parts/`, `rig.json` | `scripts/build_past_widow.py`(휴지 자세와 축소본의 불일치 0px) |
| 몸 원본 / 몸 | `widow_v3/source/past_body.webp` / `widow_v3/body/past.png` | `scripts/build_widow_standing.py` |
| 꿈의 손 클로즈업(카디건 소매) | `assets/scenes/home/home_hands.png` | `scripts/build_scene_home.py` |
| 이전 임시 그림 | `protagonist_past/backup/` | 보관용, 빌드에 들어가지 않는다 |

파츠: 머리(뒷머리 포함), 앞머리, 가까운·먼 눈, 감은 눈, 눈썹 둘, 입 넷, 눈물점, 포니테일 셋, 목, 깃, 몸통, 가슴, 위팔·아래팔·손(양쪽), 골반, 허벅지·종아리·발(양쪽), 카디건 앞판과 자락(양쪽), 뒷모습용 머리·카디건·자락, 귀마개. 뒷모습과 귀마개는 받은 그림의 픽셀로 만든 것이다.

## 3. 그림에서 정한 것
- 카디건은 코트보다 짧아서 흔들림을 줄였다(`physics.json`).
- 현재 위도우와 같은 96px, 24px 머리, nearest다.
- 과거의 남편(임시 그림)은 위도우가 96px이 되어 100px로 조금 키웠다. 모양은 그대로다.
- 뒷모습 그림은 받지 않아서 옆모습의 픽셀로 만들었다. 정식 뒷모습을 받으면 `rig.json`의 `back` 파츠만 바꾼다.

## 4. 확인
- `npx vitest run tests/pastwidow.test.ts tests/standing.test.ts`
- `node scripts/pose-check.mjs`, `LOOK=past node scripts/pose-check.mjs`(관절 틈 0)
- `npm run build` 뒤: `past-widow-play.mjs`(실제 키, 두 외형의 위치·상태·카메라가 같은지), `past-widow-shots.mjs`, `interlude02-shots.mjs [out] dream`, `widow-standing-shots.mjs`
- 개발용 진입: `?stage=test&look=past`(저장 안 함)
