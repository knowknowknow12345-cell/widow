# DEVELOPMENT LOG — WIDOW, FORGOTTEN THREAD (Phase 01 웹 프로토타입)

상태 표기: ✅ 구현 + 검증 / 🟡 구현됨, 수동 플레이 검증 필요 / ❌ 미구현

## 환경
- Node 22.23, npm 10.9, TypeScript 5.9, Vite 7.3, Vitest 3.2
- Playwright(Chromium) 사전 설치본으로 헤드리스 E2E 검증
- 원격 저장소 없음 → 로컬 커밋만 수행 (임의 생성하지 않음). ACTORS 저장소와 무관한 신규 저장소.

## Phase 1 — 프로젝트 기반 ✅
- ✅ Vite + TS 프로젝트, `npm run dev/build/preview/test/e2e`, host 0.0.0.0
- ✅ 640×360 캔버스, 정수 배율 우선 스케일링(디바이스 픽셀 기준), 작은 창에서는 비정수 맞춤 + 레터박스
- ✅ 고정 60Hz 스텝 루프(FixedStepper), 큰 Delta 클램프(0.1s, 최대 6스텝), 탭 숨김 자동 일시정지
- ✅ 입력 모듈(Action ↔ KeyboardEvent.code/Mouse 바인딩), 틱 단위 edge 소비, blur/visibility 시 초기화
- ✅ 스페이스 스크롤/우클릭 메뉴/드래그 방지 (게임 포커스 시에만)
- ✅ 스윕 AABB 충돌(축 분리, 터널링 없음), 원웨이 발판, 레이캐스트, 시야 판정
- ✅ 테스트 스테이지 A~G 지형 데이터 (하나의 연결된 맵)
- ✅ 카메라(데드존, Look Ahead, 경계, 흔들림은 렌더 전용 오프셋)
- ✅ 부위 분리 임시 캐릭터 (Phase 4에서 관절 리그로 교체 예정)
- 검증: vitest 19개 통과, Playwright E2E 9개 통과(이동, 스크롤 방지, 3개 해상도 마우스 매핑, blur 초기화, 컨텍스트 메뉴)
