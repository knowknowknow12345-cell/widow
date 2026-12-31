# 위도우 스탠딩 일러스트 — 과거·현재 머리, 표정 파츠, 신체 결합

사용자 명세 두 개("과거 위도우 스탠딩 표정 파츠 시스템 구현", "위도우 스탠딩 신체 결합 및 현재 위도우 표정 시스템")를 하나의 시스템으로 구현한 기준 문서다.
이전 일러스트 `assets/portraits/widow_v2/`와 `PortraitRenderer.ts`는 백업으로만 남았고 게임이 부르지 않는다.

## 1. 구조
```
assets/portraits/widow_v3/
  source/                         사용자 원본 10장 (덮어쓰지 않는다)
  body/default.png                현재의 몸 (머리 없음)
  body/past.png                   과거의 몸: 카키 카디건, 흰 터틀넥 (머리 없음, 원본 source/past_body.webp)
  past/head_base.png              과거 머리(긴 생머리) — 표정 파츠가 비어 있는 하나의 고정 베이스
  past/expressions/<표정>/<파츠>.png, past/expression_config.json
  present/…                       현재 머리(포니테일), 같은 구조
  portrait_config.json            몸·시대·목 접합점·머리 배율·화면 위치·호흡
  preview/                        검수용 합성본(게임에서 쓰지 않는다)
```
| 시대 | 표정 (첫 번째가 기본) |
|---|---|
| `present` | `neutral` 기본, `irritated` 짜증, `rage` 분노 |
| `past` | `gentle` 유함, `surprised` 놀람, `playful` 장난, `confident` 자신만만, `laughing` 웃김, `pout` 뾰루퉁 |

- 파츠: `face_shadow`(분노만), `blush_*`, `eye_*`, `eyebrow_*`, `mouth`, `tear_*`(웃김만). left/right는 화면 기준이다. 전부 56개, 무손실 투명 PNG.
- `expression_config.json`의 항목: 표정 ID(키), `part`, `file`(이미지 경로), `x`, `y`, `w`, `h`, `z`(렌더링 순서), `visible`(표시 여부). 좌표는 그 시대 머리 베이스의 px이고 시대끼리 공유하지 않는다.
- 파츠는 원본 표정 그림을 베이스에 맞춰 놓고 베이스와 다른 픽셀만 남긴 것이다(사각형 크롭 아님). 새로 그린 표정이나 AI 생성은 없다.

## 2. 실행
- `src/config/Standings.ts`(데이터·배치 계산), `StandingRenderer.ts`(합성), `PortraitStage.ts`(페이드·교체). 한소율·빅터와 같은 시스템이다.
- 머리는 베이스 + 파츠를 오프스크린 캔버스에 한 번에 합성한 뒤 그린다. 그래서 모든 파츠가 같은 프레임에 바뀌고 이전 표정이 남지 않는다. 파츠가 하나라도 준비되지 않으면 그 시대의 기본 표정을 그린다. 모든 파일은 시작할 때 미리 읽는다.
- 호흡 시계는 표정 밖에 있어서 표정을 바꿔도 이어진다. 같은 인물의 표정·시대 변경에는 페이드가 없다.
- 없는 표정은 그 시대의 기본 표정, 없는 시대·몸은 기본값(`present`, `default`)이 된다.

대사 데이터:
```ts
lineFromData({ speaker: 'widow', era: 'past', expression: 'playful', text: '…' })
```
`era`·`body`·`expression`을 쓰지 않은 기존 위도우 대사는 모두 현재·기본 표정이다. 앞줄의 값은 다음 줄로 이어지지 않는다.

실제 사용: INTERLUDE 02 꿈 장면의 위도우 대사 19줄이 과거 스탠딩을 쓴다(사용자 요청, 흑백, `Interlude02Text.ts`의 `DREAM_FACES`). 현재의 짜증·분노는 아직 어느 대사에도 지정하지 않았다.

## 3. 확장
- 표정: 원본을 `source/`에 넣고 `scripts/build_widow_standing.py`의 `PAST`/`PRESENT` 표에 한 줄(이동·회전·배율, 눈·눈썹 영역)을 더한 뒤 다시 실행한다. 표정을 임의로 그리지 않는다.
- 시대·머리 모양: `portrait_config.json`의 `eras`에 `base`, 크기, `neck`, `scale`, `defaultExpression`과 `<시대>/expression_config.json`을 더한다.
- 몸·의상: `bodies`에 파일, 크기, `neck`을 더하고, 시대의 기본 몸이면 `eras.<시대>.body`에, 한 줄만이면 대사의 `body`에 적는다.
- 다른 인물도 같은 형식(`"system": "standing"` + `bodies` + `eras`)을 쓸 수 있다. 머리 통짜 그림 형식(한소율)도 그대로 된다.

## 4. 만들기·확인
```bash
OPENBLAS_NUM_THREADS=1 python3 scripts/build_widow_standing.py
```
```bash
python3 scripts/check_widow_standing.py
```
```bash
npm run build && node scripts/widow-standing-shots.mjs [outDir] [배율]
```
- 두 번째: 표정 영역 밖 픽셀 차이 0, 눈물점 동일, 외곽 동일, 머리카락에 그림자 0px, 시대마다 베이스 하나. 검수 시트도 만든다.
- 세 번째: 실제 브라우저에서 표정 9종 대사, 표정 변경 81가지 순서의 잔상 0px, 프레임마다 표정 변경, 호흡 중 목 틈, 해상도 4종과 대화 중 창 크기 변경.
- 개발용 진입 `?stage=raid4&from=lab&talk=widow`(저장 안 함).
- 테스트: `tests/standing.test.ts`.

## 5. 원본에서 발견한 불일치와 처리
1. 표정 그림마다 얼굴 위치가 다르다: 자신만만 약 8/19px, 뾰루퉁 약 5/7px. 기본 그림에 맞춰 옮겼다.
2. 분노 그림은 머리가 4% 크고 0.69° 기울어 있고, 맞춘 뒤에도 앞머리 끝은 최대 17px 다르다. 머리카락은 베이스 것만 쓰고 표정만 맞췄다.
3. 원본 표정은 눈썹이 앞머리 위로 비쳐 그려져 있다. "앞머리 위로 올라오지 않게"에 따라 앞머리 밑으로 들어가게 잘랐다. 그래서 특히 화면 오른쪽 눈썹은 원본보다 적게 보인다.
4. 화면 왼쪽 눈의 속눈썹 꼬리는 원본 모두 옆머리 위에 그려져 있다. 원본 그대로 두었다.
5. 자신만만의 오른쪽 눈썹은 원본의 옆머리가 더 안쪽이라 베이스 옆머리까지 짧아서 가로로 1.2배 늘였다.
6. 분노의 그림자는 원본에서 머리카락에도 걸쳐 있다. 얼굴 피부에만 남겼다. 눈물점 둘레 피부는 어두워지고 점 자체는 그대로다.
7. 몸 그림은 머리보다 선이 약간 굵고 피부색이 조금 노랗다. 보정하지 않았고 목 이음선만 피부 쪽을 부드럽게 섞었다.
8. 머리 그림의 목 절단선(검은 선)과 몸 그림의 목 윗부분을 지웠다. 과거 머리는 그 절단선에서 목 옆 머리카락 윤곽이 12px 어긋나 있어 그 구간(약 50px)만 곡선으로 이었다.
9. 과거의 몸은 목 윗면의 검은 절단선만 잘랐다. 머리의 목 끝이 터틀넥 윗선에 맞게 `bodies.past.neck`을 [482, 55.6]으로 정했다. 두 그림의 피부색 차이는 이음매에 남지 않는다(몸 그림의 피부는 깃 바로 위 몇 px만 보인다).
10. 과거 뒷머리의 일부는 원본 머리 그림이 한 장이라 옷깃과 어깨 앞에 놓인다.
11. 몸 그림에는 발까지 있지만 대화 화면에는 허리까지만 보인다(기존 배치와 같다).
