# 승사전자 비주얼 리마스터

## A · 기준 b011dca
작업 브랜치는 stage01-visual-remaster. 39a8467, 83965da, 7ac86b9 및 마지막 걸음 변경 3f45645 포함. 이전 로컬 연구실 실험은 prior-lab-visuals에 보관. 640×360에서 위도우 96px, 일반인 90px, 정예 97px, AT 본체 96×176. 바닥 중앙을 (0,0)으로 하며 오른쪽 원화를 좌우 반전한다. 보간 후 정수 좌표에 그린다. 인물은 남색 그림자, 청회색 반사광, 경고는 주홍, 검격의 분홍은 위도우 전용.
- 박사 scriptPose와 시간으로 phone/listen/laugh/startled/turn/down, 책임자 backAway/cornered/grabbed/snap/limp/fall/dead. 옷깃은 앞 9px, 바닥에서 66px. 일반 연구원은 원본에 스폰·AI·피격 상태가 없으므로 유리 너머에서만 연출한다.
- 경비원 alert, vel, facing, dropping 및 ready, attack, flash, hitstun, downTimer. 근접 34/6/30, 정예 26/6/22, 사격 46/1/40틱. 실제 판정은 EnemyAI, 발사 기준은 앞 14px, 머리에서 아래로 17px.
- AT는 AtBossAI와 Stage01Director의 기동·공격·잔해 상태 사용. 지형·함정·봉쇄는 GimmickSystem을 읽는다.
- 초기 빌드 및 기존 스크립트로 Chromium 구역 캡처(screenshots/old). 시작점은 scripts/build_stage01_people.py. 남은 작업은 B 인물, C 로봇, D 시설, E 실기·회귀 검사와 배포. 마지막 커밋은 git log -1로 확인.
