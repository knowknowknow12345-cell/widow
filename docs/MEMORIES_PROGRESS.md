# MEMORIES 자유행동 · 무기 확장 진행 기록

기준 문서다. 구조·수치·키·저장 값을 바꾸면 같이 고친다. 직접 확인하지 못한 항목은 "미검증"으로 적는다.

| PHASE | 내용 | 상태 |
|---|---|---|
| 01 | 기존 구조 분석 | 완료 |
| 02 | 무기 슬롯(근거리 1 + 원거리 1), 저장, 일시정지의 WEAPONS 화면 | 완료 |
| 03 | 실 총 | 완료 |
| 04 | 실 창 | 완료 |
| 05 | 차지 근거리 공격 | 완료 |
| 06 | MEMORIES 시스템(선택 화면, 회상, 습득, 저장) | 완료 |
| 07 | 맵 3곳과 배경 | 완료 |
| 08 | 통합 검증·배포 | 완료 |
| 09 | 한 번에 한 곳만 방문하는 진행 방식, 저장 구조 변경 | 완료 |
| 10 | 엑스트라 NPC(방파제 7, 산 7, 사격장 6)와 관절 동작 | 완료 |
| 11 | 회상 MEMORY 01–03(대사 전문, 글리치 연출) | 완료 |

## 무기 (PHASE 02–05)
- 데이터: `src/config/Weapons.ts`(이름·설명·분류·특징·테크닉, 저장 형식 `WeaponsSave`), `src/combat/AttackData.ts`(판정·프레임·쿨타임), `src/config/WeaponFx.ts`(이펙트).
- A/S는 근거리 칸 → 원거리 칸 → 구속 폭탄(보조) 순서로 돈다. 장착하지 않은 무기는 나오지 않는다. 기본 장착은 실 검 + 실 바늘이고, 얻은 무기는 자동으로 장착되지 않는다.
- 장착 변경은 ESC → WEAPONS. 전투 중, 공격과 후딜레이 중에는 거부한다. 쿨타임은 무기별로 따로 흐르고 어떤 조작으로도 초기화되지 않는다(`CombatController.cooling`).
- 저장: `RaidSave.weapons`. 없는 저장은 실 검·실 바늘로 읽는다.

| 공격 | 피해 | 판정(기준 px, ×1.5 전) | 준비/판정/후딜(틱) |
|---|---|---|---|
| 실 총 | 10 | 총구에서 사거리 340px, 높이 10px, 관통 없음 | 0/1/9, 쿨타임 0.6초 |
| 실 창 1타 / 2타 | 20 / 28 (합 48, 실 검 60의 80%) | 92×20 / 108×24 | 4/3/10, 6/4/16 |
| 실 창 공중 / 대시 | 16 / 26 | 90 / 96 | 대시는 기존 대시 이동 그대로, 추가 돌진 없음 |
| 차지 찌르기 | 50 (차지 베기 60) | 164×26 | 7/6/22, 제자리 |

- 차지 근거리 공격은 `abilities.chargedSword` 하나로 실 검(차지 베기)과 실 창(차지 찌르기)에 공통이다. 지상에서만 모이고 지상에서만 나간다. 이전의 공중 차지 베기는 명세 12.3에 따라 없앴다.
- 그림은 전부 코드로 만든 원본이다: `scripts/build_thread_weapons.py` → `assets/weapons/`, 동작은 `scripts/author_anim_v12.py`.
- 확인: `npm run build && node scripts/weapon-shots.mjs [outDir] [boxes] [이름,...]`, `node scripts/pause-shots.mjs [outDir]`. 테스트 `tests/weapons.test.ts`.

## 흐름 (PHASE 06, 09)
휴식 기간이 열림 → 아지트 → 선택 화면(한 곳) → 장소 → 회상 → 능력 하나 → 자유롭게 둘러봄 → 돌아감(기간 소비) → 아지트, 메인 스토리.

- **규칙**(`src/story/Memories.ts`): 휴식 기간 하나 = 장소 하나 = 능력 하나. 확정하면 바꿀 수 없다. 방문한 장소는 다시 나오지 않고, 남은 장소는 다음 기간에 그대로 나온다. 기간의 수는 코드에서 제한하지 않는다.
- **다음 기간을 여는 법**: 휴식으로 끝나는 스토리 장면이 `save.resting = true`로 저장하고 아지트로 보낸다. 아지트에 도착하면 `HideoutDirector`가 `openNextPeriod`를 부른다. 돌아가면 `resting`이 꺼지므로 저절로 이어서 열리지 않는다. **두 번째 기간을 여는 장면은 아직 쓰이지 않았다**(시나리오 미확정). 지금은 구간 선택 "두 번째 자유행동"으로만 확인한다.
- 선택 화면(`MemoriesMenu`, `MemoriesRenderer`): ←/→ 카드, Z 선택(다른 카드를 고르면 옮겨 간다), ↓ 또는 고른 카드에서 Z → 확인 질문. ESC 아지트로. 카드 상태는 방문 가능 / 선택 중 / COMPLETED / 잠김(`PlaceInfo.from`).
- 장소(`MemoryDirector`): enter → free ⇄ look → recall → weave → card(능력 해금·저장) → free → ask → leaving. 회상 전에는 돌아갈 수 없다. 회상 뒤 중심 지점은 '추억을 다시 본다'(보상 없음), 입구와 '돌아가기' 지점이 돌아가는 질문이다.
- 저장(`RaidSave.memories`): opened(열린 횟수), period, state, place(하나), consumed, finished, visited, recalled, rewards, returnTo, returned. 선택 배열은 없다. 두 곳을 고르던 이전 저장은 `fromTwoPlaces`가 옮긴다: 이미 얻은 능력 하나를 기간 하나로 센다.
- 구간 선택 "MEMORIES": 첫 번째 자유행동, 세 장소, 두 번째 자유행동(시험용), 획득 무기 전투, 휴식 기간 종료.

## 엑스트라 (PHASE 10)
- 그림: `scripts/build_memory_people.py` → `assets/characters/memories/extras/{parts.png,rig.json}`(20명, 무채색). 동작: `assets/characters/memories/animations.json`(손으로 고친다). 관절: `src/animation/MemoryActor.ts`(클립, 0.28초 연결, 손 IK, 앉기, 경사에 발 맞춤, 걸음은 이동 거리에 맞음).
- 배치와 반복 동작: `src/story/MemoryPeople.ts`의 `EXTRAS`. 판정, 충돌, 대화가 없다. 시작 시점(`ahead`)이 서로 다르다. 화면 밖에서는 관절을 계산하지 않고 그리지 않는다.
- 사격장의 엑스트라는 발사체 없이 섬광, 연기, 표적의 작은 자국, 먼 총성(`rangeShot`)만 낸다.

## 회상 (PHASE 11)
- 대사와 연출은 `src/story/MemoryScenes.ts` 하나에 있다. **대사는 사용자 원문이다**(`tests/fixtures/memory_dialogue.json`과 한 글자씩 비교). 사이의 동작, 카메라, 글리치, 소리는 바꿔도 된다.
- 순서: 위도우가 자리로 걸어감 → 독백 → 카메라 이동, 엑스트라 흐려짐, 환경음·음악 줄어듦 → 노이즈 → 과거의 두 사람 → 노이즈와 함께 사라짐 → 독백 → 실이 모임 → 카드 → 환경음과 엑스트라가 돌아옴.
- 글리치는 `MemoryPeopleRenderer.ts`다: 과거의 인물(`disturbed`), 배경(`disturbPlace`), 대화창 틀과 스탠딩(`disturbLayer`). 현재의 위도우와 글자에는 걸지 않는다. 화면을 번쩍이지 않는다.
- 위도우의 앉기와 손 보기 클립은 `scripts/author_anim_v13.py`다(v5를 다시 돌리면 이것도 다시 돌린다).
- C 길게 누르면 건너뛴다. 능력은 그대로 한 번 받는다. 자동 진행 기능은 게임에 없어서 넣지 않았다.
- **과거의 위도우**는 정식 그림이다: 현재 위도우와 같은 관절 리그에 과거 외형을 입힌다(`docs/PAST_WIDOW_PROGRESS.md`). 이전 임시 그림은 `assets/characters/protagonist_past/backup/memories/`에 있다.
- **임시 외형 교체**: 과거 남편은 `assets/characters/memories/past/husband/`의 `parts.png`와 `rig.json`(옆모습, `_back`, 귀마개를 쓴 `_range`), 남편 스탠딩은 `assets/portraits/husband/`(실루엣, `scripts/build_standing_husband_temp.py`)의 그림과 `portrait_config.json`을 바꾼다. 코드는 고치지 않는다.

## 맵과 그림 (PHASE 07)
| 장소 | 크기 | 움직이는 것 |
|---|---|---|
| 사격장 | 1560×360, 레이어 3 + 물체 22 | 표적지 흔들림, 낡은 등 하나의 깜빡임, 환풍기, 먼지, 조명 빛줄기 |
| 바닷가 방파제 | 1720×360, 레이어 7 + 물체 11 | 물결, 해 반사, 구름, 갈매기, 배, 낚싯대와 줄, 깃발, 가로등, 물보라 |
| 산 정상 전망대 | 1800×640, 레이어 11 + 물체 18 | 오를수록 밝아지는 빛과 떠오르는 해, 안개, 구름, 나뭇잎, 빛 입자 |

- 전부 `scripts/build_memory_*.py`가 만든 픽셀 원본이다(외부 자료 없음). 카드 그림 `thumbnail.png`는 같은 장면을 잘라 반으로 줄인 것이다.
- 산길은 발밑의 바닥 하나를 `path` 높이로 옮겨 경사와 계단을 점프 없이 걷는다.
- 소리: 장소별 환경음 `rangeAmbience`/`pierAmbience`/`peakAmbience`, 음악 `bgmRest`/`bgmMemory`(Web Audio 합성, 교체 지점 `Sfx.play`).

## 임시이거나 자료가 필요한 것
- `MemoriesText.ts`의 `TEMP_*` 독백(주변 조사, 휴식 시작과 끝)은 전부 임시다. 최종 문장은 사용자가 정한다.
- 필요한 자료: 긴 머리 위도우(현재 시점)의 게임 내 걷기·대기 스프라이트(지금은 기존 포니테일 스프라이트의 느린 걷기), 회상용 남편의 정식 게임 내 스프라이트와 남편 스탠딩(지금은 임시, 위 '임시 외형 교체').
- 휴식이 끝난 뒤의 메인 임무(STAGE 03)는 아직 없다. 얻은 무기로 싸우는 확인은 구간 선택의 "획득 무기 전투"로 한다.
- 미검증: 사람이 본 느낌, 실제 스피커로 들은 소리, Safari·Firefox, 저사양 기기.
