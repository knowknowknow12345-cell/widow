# 빅터 그림 (전투 관절 파츠 · 스탠딩 표정 파츠)

기준 명세: "빅터 캐릭터 리소스 교체 및 관절·표정 파츠 시스템 구현". 전투 패턴, 중력 능력, 수치, 판정, 맵, 대사는 바꾸지 않았다.

## 원본 (덮어쓰지 않는다)
| 명세 번호 | 파일 |
|---|---|
| 1 전신 도트 | `assets/characters/victor/source/original.webp` |
| 2 기본 얼굴 / 3 몸통 | `assets/portraits/victor_cross/source/head_default.webp`, `body_original.webp` |
| 4 진지 / 5 탈진 / 6 음흉 / 7 놀람 | 같은 폴더의 `head_serious`, `head_exhausted`, `head_lecherous`, `head_surprised` |

## 전투 스프라이트
1. `python3 scripts/build_victor_parts.py`: 원본을 다각형 마스크로 19개 파츠로 자른다 → `assets/characters/victor/parts/`, `rig/parts.json`. 휴지 자세로 다시 겹치면 원본과 0px 차이다(스크립트가 출력). 관절에서 가려지는 부분만 원본 색으로 채웠다.
2. 피벗·계층·그리기 순서·배율은 `rig/rig_config.json`이다. 계층은 VictorRoot → CoatBack, Pelvis → (Thigh → Shin → Foot, CoatTail, Torso → Neck → Head, UpperArm → Forearm → Hand). 왼쪽·오른쪽은 빅터의 몸 기준이다.
3. `python3 scripts/build_victor.py`: 기존 자세 표와 클립으로 파츠를 돌려 `assets/characters/stage02/victor.png|json`을 만든다(최근접 추출, 고정 팔레트, 반투명 없음). 관절 각도는 `animations/joints.json`에 남는다.
4. 게임은 전과 같은 형식의 시트를 읽는다(`VictorSprite.ts` 그대로). 클립 이름·fps·프레임 수 245개는 이전과 같다(`tests/fixtures/victor-clips.json`).
- 게임 크기(약 125px)에서는 입이 사라져서 입 선만 굵게 했다. 이를 드러낸 입, 말하는 입, 놀란 입은 표정 그림에서 가져왔다.
- 검토 그림: `python3 scripts/victor_previews.py` → `assets/characters/victor/previews/`(`joints`, `idle_pose`, `clips`).

## 스탠딩
- `python3 scripts/build_victor_standing.py`: 네 표정 그림을 기본 얼굴에 맞춘 뒤(머리카락·안경·코끝·귀·귀걸이·턱) 눈, 코, 입, 땀, 홍조만 잘라 낸다. 기본 얼굴에서는 표정 자리의 피부를 복원했다. 정렬 값은 `alignment.json`, 위치·크기·순서는 `present/expression_config.json`(기본 얼굴 좌표)이다.
- `python3 scripts/check_victor_standing.py`: 표정 영역 밖이 기본 얼굴과 같은지, 파츠 구성이 맞는지 검사하고 `preview/`에 검토 그림을 만든다.
- 공통 스탠딩 시스템(몸 + 머리 베이스 + 파츠)을 그대로 쓴다. 없는 표정 id는 `default`다. 파츠는 한 프레임에 함께 바뀌고 미리 불러온다.
- 어깨가 대화창보다 넓어서 `screen.cut` 1(화면 아래까지 그림)을 쓴다.
- 이전의 코드로 그린 빅터(`scripts/build_standing_victor.mjs`, neutral/grin/whoa)는 삭제했다(git 기록에 있음).

## 대사와 표정 (대사 원문은 그대로)
| 대사 | 표정 |
|---|---|
| 오. 왔구나! | default (최초 등장은 기본 표정이라는 규칙) |
| 우리 고용주님이… / 잠깐... 가만보니 너... | default |
| 키야... 앙칼지네! / 워우. 순순히… | surprised |
| 꽤나 예쁜데? / 너... 나한테… | lecherous |
| 때려 눕혀서… | serious |
| 패배 직후의 두 줄 | exhausted |

명세의 JSON 예시는 첫 대사를 surprised로 적었지만 "데이터 구조의 예시"라고 했고, "최초 등장 시 기본 표정"이 규칙이라 규칙을 따랐다. 바꾸려면 `Stage02Boss.ts`의 `he(L.victor[0], …)`에 `expression`만 넣으면 된다.

## 확인
`npx vitest run tests/victorart.test.ts tests/standing.test.ts`, `npm run build && node scripts/victor-shots.mjs`, `victor-play.mjs`, `standing-shots.mjs [outDir] victor_cross`, `stage02-after-shots.mjs [outDir] finale`.
