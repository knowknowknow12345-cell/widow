# STAGE 01 — 승사전자(陞巳電子) 진행 문서

명세: "Widow, Forgotten Thread — STAGE 01: 승사전자 전체 구현". 작업이 중간에 끊기면 이 문서의 "다음 작업 시작 위치"부터 이어 간다.

작업 브랜치: `stage01-seungsa`. 완료 후 `master`에 병합하고 푸시한다. 강제 푸시는 쓰지 않는다.

## 설계 요약

- 기존 연구 시설 스테이지(`LabStage`, `lab`)를 오른쪽으로 이어 붙인다. 튜토리얼 끝 격벽이 자동문으로 열리고 사무 구역이 시작된다. 별도 결과 화면은 없다.
- 이동 수치는 바꾸지 않는다. 지형을 실제 이동 성능에 맞춘다.
  - 일반 점프: 높이 약 8.7칸, 거리 약 12칸
  - 대시 점프: 거리 약 19칸
  - 대시 점프 + 공중 대시: 거리 약 26칸
  - 천장: 점프 시 머리까지 13.75칸이 필요하다.
- 새 기믹은 데이터 기반(`StageData.gimmicks`)이다. `GimmickSystem`이 승사전자 밖에서도 그대로 동작한다.
- 이동 발판과 자동문을 위해 `CollisionWorld`에 동적 고체(`addDynamic`, `Solid.disabled`)를 추가했다.

## 구역과 진행

(구현하면서 채운다.)

## 완료한 작업

### Phase A — 기믹 공통 시스템 ✅ (자동 테스트)
- `src/gimmicks/GimmickData.ts`: 기믹 명세 타입(컨베이어, 이동 발판, 프레스, 전기 바닥, 전기 방출기, 위험 구역, 자동문, 체크포인트, 회복 아이템, 전투 구역), `cyclePhase`, `emitterBeam`.
- `src/gimmicks/GimmickSystem.ts`: `GameWorld.gimmicks`. `preUpdate`(이동 전: 발판 이동·탑승자 운반, 컨베이어 운반, 자동문, 프레스 단계, 전기 경고음)와 `postUpdate`(이동 후: 피해·밀어내기, 체크포인트, 회복, 전투 구역 잠금·해제). `onRespawn`(주기 처음부터, 발판 원위치, 회복 아이템 복구, 잠긴 전투 구역 초기화), `restore`(저장 복원).
- `CollisionWorld` 동적 고체(`addDynamic`, `disabled`). `EnemyManager` 그룹 대기열(`activateGroup`/`deactivateGroup`/`dropGroup`).
- `GameWorld`: `sounds` 큐(앱이 `Sfx`로 재생), 새 이벤트 `checkpoint`/`pickup`/`zoneLock`/`zoneClear`, `Zone.noCheckpoint`.
- `Sfx`: 기믹·보스·조사·클리어 효과음, BGM 스타일(stage/production/power/boss/data), 서버 소음.
- `RaidSave.stage01`: 진행 플래그(튜토리얼 완료, 구역, 체크포인트, 클리어한 전투 구역, 보스 처치, 최고 책임자, 조사 단말, 조사 완료, 스테이지 클리어). 이전 v2 저장은 기본값으로 이어 읽는다(삭제 없음).
- 테스트: `tests/gimmicks.test.ts`(29), `tests/stage01save.test.ts`(3).

## 현재 작업 중

## 남은 작업

## 알려진 문제

## 테스트 결과

## 마지막 커밋

## 다음 작업 시작 위치

Phase B: `LabStage`에 사무 구역~AT 연구 구역 추가, 고정 포탑 적, 렌더러.
