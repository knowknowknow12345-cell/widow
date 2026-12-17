# 승사전자 비주얼 리마스터

## A · 기준 b011dca
작업 브랜치는 stage01-visual-remaster. 39a8467, 83965da, 7ac86b9 및 마지막 걸음 변경 3f45645 포함. 이전 로컬 연구실 실험은 prior-lab-visuals에 보관. 640×360에서 위도우 96px, 일반인 90px, 정예 97px, AT 본체 96×176. 바닥 중앙을 (0,0)으로 하며 오른쪽 원화를 좌우 반전한다. 보간 후 정수 좌표에 그린다. 인물은 남색 그림자, 청회색 반사광, 경고는 주홍, 검격의 분홍은 위도우 전용.
- 박사 scriptPose와 시간으로 phone/listen/laugh/startled/turn/down, 책임자 backAway/cornered/grabbed/snap/limp/fall/dead. 옷깃은 앞 9px, 바닥에서 66px. 일반 연구원은 원본에 스폰·AI·피격 상태가 없으므로 유리 너머에서만 연출한다.
- 경비원 alert, vel, facing, dropping 및 ready, attack, flash, hitstun, downTimer. 근접 34/6/30, 정예 26/6/22, 사격 46/1/40틱. 실제 판정은 EnemyAI, 발사 기준은 앞 14px, 머리에서 아래로 17px.
- AT는 AtBossAI와 Stage01Director의 기동·공격·잔해 상태 사용. 지형·함정·봉쇄는 GimmickSystem을 읽는다.
- 초기 빌드 및 기존 스크립트로 Chromium 구역 캡처(screenshots/old). 시작점은 scripts/build_stage01_people.py. 남은 작업은 B 인물, C 로봇, D 시설, E 실기·회귀 검사와 배포. 마지막 커밋은 git log -1로 확인.

## B · 인물 (기준 965ad96)
- scripts/build_stage01_people.py 및 stage_pixels.py로 박사 34, 연구원 33, 경호원 근접 57·사격 58·정예 57, 책임자 39셀을 생성한다. 셀은 반복 홀드 포함. assets/characters/stage01/people.json은 경로, 크기, 프레임, 틱, 반복, 반전 기준을 담는다.
- StageArt에서 1회 디코드하고 FacilityPeople에서 공격·낙하·연출 시계를 읽는다. 연구원은 AT 구역 첫 유리창 안에서 대기→놀람→걷기→달리기→피신. 전투·사망 상태가 없는 배경 연출이다.
- Chromium 실기에서 박사 통화, 경호원 진입, 심문을 점검했다. 옷깃 끝과 이동 박자를 추가 조정했다. 다음은 C AtBossRenderer. 최종 회귀와 실기 재비교는 E에서 한다.

## C · AT 방어 시스템 (기준 5ab714d)
- scripts/build_stage01_mech.py → defence.png 및 defence.json. 160×160 셀마다 (80,80)이 연결점. AtBossRenderer가 방향 반전, 상태 시간, 2단 유압 팔과 궤도, 84px 돌진 차체, 손상 장갑 및 파편을 조립한다. 빛은 센서와 가동 표시다.
- 개발 서버와 node scripts/stage01-pattern-shots.mjs 로 실제 AI 다섯 패턴의 wind/act/open, 기동·전환·파괴를 캡처했다. 캡처를 위해 무적과 보스 체력 단축 사용. 사격구와 과부하 방전 추가 후 재검수 예정. 다음은 D 배경·기믹.

## D · 시설·기믹 (기준 3efd3e2)
- build_stage01_rooms.py의 512×288 배경 8종과 야경·하부 구조. SeungsaRenderer에서 보이는 폭만 읽는다. 이전 연구실 개선 중 창문·배양조·벽만 최신 LabRenderer에 이식하고 책상과 장비를 추가했다.
- 프레스 경고 폭과 하강, 벨트·리프트 방향, 전기 방출 범위, 해치의 양쪽 힌지와 낙하 표시는 기존 상태·경계를 읽는다. 배경 산책·연구원 피신에는 충돌이 없다.
- Chromium에서 구역·해치 캡처 후 사무실 책상, 창고, 연구 구역 유리를 추가 조정했다. 다음은 E 테스트·배포. 실기 자동 입력 1회는 새 게임에서 11,391틱에 사망 0회·체력 15로 클리어했다. 사람 직접 플레이 미검증.
