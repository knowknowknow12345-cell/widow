# 정보상 (`informant`) — 관절 스프라이트와 대화 스탠딩

## 원본 (덮어쓰지 않는다)
| 파일 | 용도 |
|---|---|
| `assets/characters/informant/source/original.webp` | 4등신 도트 전신 |
| `assets/portraits/informant/source/head.webp` | 스탠딩 머리 |
| `assets/portraits/informant/source/body.webp` | 스탠딩 몸 |

## 도트 스프라이트
- `python3 scripts/build_informant.py` → `parts/*.png` 28개, `rig/parts.png`(게임용 시트), `rig/parts.json`, `previews/`. 절단선은 `CUTS`, 가려진 부분의 밑칠은 `PADS`/`JOINS`, 관절·레이어 순서는 `rig/rig_config.json`이다.
- 원본의 보이는 픽셀은 모두 한 파츠에만 속한다. 기본 자세로 조립하면 원본과 차이 0픽셀이다. 밑칠은 기본 자세에서 다른 파츠에 가려지는 곳에만 있고 원본에서 뽑은 색을 쓴다.
- 계층: Pelvis → Torso → Neck → Head → Hat·Hair, 팔, Tie / Pelvis → 허벅지·정강이·발, BeltStrap, 코트(뒤·왼쪽·오른쪽). 이름의 Near는 카메라 쪽(붕대 팔), Far는 시계 찬 주머니 팔이다.
- 동작 `animations/animations.json`: `idle`, `talk`, `walk`, `turn`과 술집·병실용 `sit`, `sitTalk`, `laugh`, `setGlass`, `drink`, `handEnvelope`, `fingerPrice`, `leaf`, `gaze`, `startle`. 앉는 자세는 `seats`(부스 `bench`, 의자 `chair`), 붕대 손의 목표 위치는 `hands`다. 걷기는 `scripts/author_han_soyul_walk.py`가 위도우의 `walkSlow`에서 옮긴 것이고 주기 1.0초로 더 느긋하다.
- 보조 움직임 `animations/physics.json`: 코트, 스트랩, 넥타이, 머리카락 끝.
- 코드: `src/animation/Informant.ts`(DOM 없음), `src/rendering/interlude/InformantRenderer.ts`(장면 상태 → 동작은 `informantClip`), 파츠 그리기 `RigPainter.ts`(한소율과 공용).
- 왼쪽을 볼 때는 전체를 한 번 반전한다. 반대쪽 그림이 없어서 이때 붕대와 시계의 좌우가 바뀌어 보인다(붕대 팔은 늘 카메라 쪽이다).

## 대화 스탠딩
- `python3 scripts/build_standing_informant.py` → `body.png`, `expressions/default.png`. 배경 잡티와 목이 겹치는 부분만 지운다(다시 그리기·색 보정 없음). 머리와 몸은 따로 있고 게임에서 `portrait_config.json`의 목 접합점으로 겹친다.
- 표정 추가: 머리 원본과 같은 1310×1200 캔버스, 같은 위치의 머리 PNG를 `expressions/`에 넣고 설정의 `expressions`에 한 줄을 더한다. 코드 수정은 없다. 등록되지 않은 표정은 `default`로 나온다.
- 화면 오른쪽(`screen.side`)에 서서 왼쪽을 본다. 원본 방향 그대로라 반전하지 않는다.
- 띄우지 않는 줄: INTERLUDE 02에서 위도우가 쓰러질 때의 세 줄, 병실 전 검은 화면의 목소리. 지금 표정이 웃는 얼굴뿐이라서다.

## 확인
- `npx vitest run tests/informant.test.ts tests/standing.test.ts`
- `node scripts/informant-shots.mjs [out.png]` — 모든 동작의 연속 그림과 관절 주변 빈 곳 검사(`{}`이면 없음)
- `npm run build && node scripts/interlude01-shots.mjs`, `node scripts/interlude02-shots.mjs [outDir] bar,ward`
