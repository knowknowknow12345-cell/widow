# 과거 위도우 — 스탠딩과 인게임 도트

사용자가 준 두 그림(몸 일러스트, 4등신 도트)으로 과거 회상과 MEMORIES의 위도우를 바꿨다.

## 1. 구조
- 외형은 `src/animation/Looks.ts`의 그림 세트다: `present`(`assets/characters/protagonist`), `past`(`assets/characters/protagonist_past`). 관절 32개, 클립(`animations.json`), 표정, 물리 코드는 같다. 다른 것은 파츠 PNG, `rig.json`의 위치, `physics.json`의 값, 그리고 머리카락이다(아래 5절).
- 바꾸기: `AnimationController.setLook(look)`. 클립, 시간, 방향, 관절 각도, 스프링은 이어진다. 게임 로직(`GameWorld`)은 외형을 읽지 않는다. `player.look`은 기본 `present`이고 저장하지 않는다.
- 회상의 인물은 `PastWidowPose`(리그 + 스프링 + 표정 + 뒷모습)이고, 플레이와 같은 `CharacterRenderer.paint`로 그린다.
  - MEMORIES 세 곳: `MemoryActor`의 `past_widow`, `past_widow_back`(뒷모습), `past_widow_range`(귀마개).
  - INTERLUDE 02의 꿈: `HomeWidow`(자세는 `people.json`의 `home`).

## 2. 자산
| 자산 | 위치 | 만드는 것 |
|---|---|---|
| 도트 원본(현재, 긴 머리) | `protagonist_past/source/reference_4head_loose.webp` | 덮어쓰지 않는다 |
| 이전 원본(묶은 머리)과 파츠 | `source/reference_4head.webp`, `backup/ponytail/` | 두 그림이 같은 칸을 고르는 데만 쓴다 |
| 파츠, `rig.json` | `protagonist_past/parts/`, `rig.json` | `scripts/build_past_widow.py`(휴지 자세와 축소본의 불일치 0px) |
| 몸 원본 / 몸 | `widow_v3/source/past_body.webp` / `widow_v3/body/past.png` | `scripts/build_widow_standing.py` |
| 꿈의 손 클로즈업(카디건 소매) | `assets/scenes/home/home_hands.png` | `scripts/build_scene_home.py` |
| 이전 임시 그림 | `protagonist_past/backup/` | 보관용, 빌드에 들어가지 않는다 |

파츠: 머리, 앞머리, 뒷머리 다섯(`hair_back_root/upper/middle/lower/tip`), 옆머리 둘(`hair_side_near/far`), 가까운·먼 눈, 감은 눈, 눈썹 둘, 입 넷, 눈물점, 목, 깃, 몸통, 가슴, 위팔·아래팔·손(양쪽), 골반, 허벅지·종아리·발(양쪽), 카디건 앞판과 자락(양쪽), 뒷모습용 머리·긴 머리 다섯 갈래(`hair_behind_*`)·카디건·자락, 귀마개. 뒷모습과 귀마개는 받은 그림의 픽셀로 만든 것이다.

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
- `node scripts/past-widow-hair.mjs [out.png] [배율]`(dev 서버): 대기·걷기·정지·달리기·방향 전환의 머리카락 연속 그림과 관절 각도

## 5. 긴 머리의 흔들림
- 사슬: `hair_back_root`(머리에 고정, 움직이지 않음) → `upper` → `middle` → `lower` → `tip`. 관절은 PonytailRoot·Middle·Tip을 그대로 쓰고 끝에 HairTip 하나를 더했다. 옆머리는 HairSideNear·Far에 따로 매달린다. 이 세 관절(`LOOK_BONES`)은 과거 외형에서만 생기고 현재로 돌아오면 없어진다.
- 계산은 기존 `SpringPhysics`(1/240초 고정 스텝)다. 새 물리 시스템은 없다. 현재 위도우의 포니테일은 값도 동작도 그대로다.
- `physics.json`에서 관절마다 정한다: `stiffness`(탄성), `damping`(감쇠), `minAngle`/`maxAngle`(회전 제한), `delay`(지연), `sway`(대기 중 흔들림 각도), `maxHang`(옆머리가 처지는 한도). 사슬의 `swayRate`는 대기 흔들림의 빠르기다.
- 끝으로 갈수록 탄성은 작고 한도와 지연은 커서 움직임이 머리 쪽에서 끝으로 전해진다.
- 머리카락 조각은 회전만 한다(늘리거나 흐리게 하지 않는다). 이웃 조각은 6px 겹친다.
- 뒷머리는 몸통 뒤, 옆머리는 몸통 앞이다. 꿈 장면은 "말할 때만 움직인다"는 규칙 때문에 대기 흔들림이 없다(`still()`).
