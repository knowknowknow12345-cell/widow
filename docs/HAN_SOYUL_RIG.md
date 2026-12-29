# 한소율의 4등신 관절 스프라이트

INTERLUDE 01 사무실과 복도에서 한소율을 그린다. `han_soyul`은 21세, 163cm인 형사로 조력자와 스토리 등장인물 역할을 맡는다. 기본 방향은 오른쪽이다. 대화창에서는 기존 [스탠딩 일러스트](../assets/portraits/han_soyul/)를 계속 쓴다.

[8개 기본 동작 재생 · APNG](../assets/characters/han_soyul/previews/motion.png) · [파츠 한눈에 보기](../assets/characters/han_soyul/previews/parts_preview.png) · [원본과 조립 결과 나란히 보기](../assets/characters/han_soyul/previews/side_by_side.png)

![게임 렌더러로 그린 한소율의 대기, 걷기, 달리기, 방향 전환, 대화, 시선, 놀람, 피격](../assets/characters/han_soyul/previews/poses.png)

## 원본과 픽셀 검증

- `기본.zip` 안의 `기본(2).webp`는 확장자가 webp이고 실제 형식은 PNG RGBA다. 파일 바이트 그대로 [source/original.webp](../assets/characters/han_soyul/source/original.webp)에 보관했다. SHA-256은 `d6f677b331712c0a5fd4a36024683e5c27c0fc9fea1932e1d59d1d80c9a05525`다.
- 1122×1402 캔버스 안에서 알파 128 이상인 실루엣은 x 246–792, y 13–1376이다. 큰 명암 경계는 가로 약 6.6px, 세로 약 6.7px 간격을 보이고 약 3.35px의 세부 경계도 섞인다. 한 가지 정수 격자로 줄이면 눈과 외곽선이 바뀌므로 파츠는 원래 해상도를 유지한다.
- 각 픽셀의 소유 파츠를 수작업 다각형, 색상 경계와 연결 영역으로 정했다. 원본에서 알파가 0보다 큰 496,567개 픽셀은 한 번씩 보존했다. 가느다란 외곽과 저알파 잡티 41,907개도 보관용 PNG에 남겼다.
- 팔꿈치와 소매 안쪽, 손목, 무릎, 발목, 목과 얼굴, 포니테일 이음새, 장비와 옷 아래에 여유분을 넣었다. 가리는 상위 파츠가 있는 곳만 원본의 피부·머리·셔츠·코트·바지·윤곽 색으로 채웠다. 가려진 곳에 추가한 픽셀 수는 레이어별 합계 335,159개다. 같은 위치에 여러 겹인 경우도 포함한다. 보이는 원본 픽셀의 수정은 0개다.
- 원본의 불투명 부분도 알파 253인 경우가 많다. 겹칠 때마다 알파를 누적하면 색과 불투명도가 달라진다. 보관용 검사는 **저장한 PNG를 다시 읽고** 맨 위의 알파가 0보다 큰 표본을 선택해 RGBA를 비교한다. 알파 0의 보이지 않는 RGB만 원본에서 유지했다. 전 캔버스의 차이는 **0픽셀**이다.
- 게임용은 주인공과 같은 알파 기준을 적용한다. 128 미만은 투명, 나머지 454,660개는 원래 RGB에 알파 255를 쓴다. [시트](../assets/characters/han_soyul/rig/parts.png)와 좌표를 파일에서 다시 읽어 원본 해상도에서 조립한 결과도 이 기준과 0픽셀 차이다. 두 검사의 기준은 정지 자세다. 90px로 줄이거나 회전한 화면은 최근접 이웃으로 원본의 일부 픽셀을 선택하므로 미세한 선은 프레임에 따라 달라질 수 있다.

[원본](../assets/characters/han_soyul/previews/original.png) · [재조립](../assets/characters/han_soyul/previews/reassembled.png) · [50% 겹치기](../assets/characters/han_soyul/previews/overlay_comparison.png) · [불일치 지도](../assets/characters/han_soyul/previews/pixel_difference.png)에서 검정은 일치, 분홍은 차이를 뜻한다.

## 파츠 39개와 관절 32개

[각 투명 PNG](../assets/characters/han_soyul/parts/)의 좌우는 인물 본인 기준이다. 표의 `{left,right}`는 각각 두 파일을 뜻한다. 원본 방향에서 화면 왼쪽에 보이는 팔이 한소율의 오른팔이다.

| 부위 | 개수 | 파일명에서 .png를 뺀 이름 |
| --- | ---: | --- |
| 머리와 목 | 9 | `head_base`, `hair_front`, `hair_back`, `eyebrow_{left,right}`, `eye_{left,right}`, `mouth`, `neck` |
| 머리끈과 포니테일 | 4 | `hair_ribbon`, `ponytail_root`, `ponytail_middle`, `ponytail_tip` |
| 몸통과 장비 | 7 | `torso_upper`, `torso_lower`, `chest`, `shirt_collar`, `tie`, `harness`, `police_id` |
| 코트 | 4 | `coat_body_front`, `coat_body_back`, `coat_tail_{left,right}` |
| 팔과 손 | 7 | `upper_arm_{left,right}`, `forearm_{left,right}`, `hand_{left,right}`, `wristwatch` |
| 하체 | 8 | `pelvis`, `thigh_{left,right}`, `shin_{left,right}`, `boot_{left,right}`, `holster` |

- [리그 설정](../assets/characters/han_soyul/rig/rig_config.json)의 `joints`는 이름, 부모, 원본 피벗 x·y, 선택적 끝점 x·y 순서다. `layers`는 뒤에서 앞으로 그리는 별도 목록이다. [파츠 명세](../assets/characters/han_soyul/rig/parts.json)에 원본 경계, 절대·로컬 피벗, 시트 좌표, 부착 관절과 z 순서, 보이는 픽셀과 보완량을 기록했다.
- 발바닥 (628, 1377)을 원점으로 골반에 척추와 두 다리를 붙였다. 양쪽 팔은 어깨 → 상완 → 전완 → 손, 다리는 허벅지 → 종아리 → 발 순서다. 오른쪽 상완에 경찰 문양이 있고 왼쪽 손목에 시계, 오른쪽 허벅지에 홀스터가 붙는다.
- 목과 머리는 (600, 433)에서 만난다. 귀는 얼굴에 포함한다. 포니테일은 리본 아래 (500, 155)에서 시작해 (373, 191), (355, 372)로 이어진다. 세 구간의 그림이 각각 다르다. 얼굴과 머리카락에 같은 각도 보정을 적용해 호흡 중 작은 눈과 앞머리 사이가 흔들리지 않게 했다.
- 원본에는 별개 넥타이와 신분증 끈이 뚜렷하게 구분되지 않는다. 보이는 검은 V자 끈은 `tie`에, 연결 고리와 카드는 `police_id`에 넣었다. 임의로 장비나 무기, 표정을 그려 넣지 않았다.
- 위도우의 기존 64px급 기준과 현재 96px 표시 크기를 참고해 한소율은 막간에서 사용하던 키 90px를 유지했다. 정수리 y 151부터 발바닥 y 1377까지를 가로·세로 같은 배율로 줄인다. 묶은 머리 윗부분은 더 높이 보인다.

## 게임 연결

[HanSoyul.ts](../src/animation/HanSoyul.ts)가 기존 `CharacterRig`, `samplePose`, `CharacterPhysics`를 쓰고 [SoyulRenderer.ts](../src/rendering/interlude/SoyulRenderer.ts)가 한 장의 1024×2203 시트를 그린다. 캐릭터는 장면 상태를 읽는다. 대사, 저장, 조작키, 이동 수치, 전투와 충돌 판정은 바뀌지 않는다.

- [기본 동작](../assets/characters/han_soyul/animations/animations.json)은 대기, 걷기, 달리기, 방향 전환, 대화, 시선 이동, 놀람, 피격이다. 걷기는 위도우의 느린 걷기(`walkSlow`)와 같은 걸음이다(사용자 요청): `python3 scripts/author_han_soyul_walk.py`가 다리의 절대 각도를 한소율의 휴지 자세 기준으로 옮기고, 재생 속도는 이동 속도를 따른다. `walkSlow`를 바꾸면 이 스크립트를 다시 돌린다. 같은 스크립트가 정보상의 걷기도 쓴다. 달리기는 발뒤꿈치와 발끝을 포함한 신발별 세 지점을 기준으로 역기구학을 풀어 맞춘다. 방향을 바꿀 때는 회전 동작 중간에 골격 전체를 한 번 반전한다.
- 막간 전용으로 자료 받기, 읽기, 불만, 한숨을 추가했다. 기존 당황 장면에는 놀람 동작을 연결했다. 두 손의 목표 위치를 따로 풀어 자료를 받을 때 왼손에, 펼쳐 볼 때 양손 사이에 파일을 놓는다. 달리기와 피격 등 막간에 없는 동작은 검수 화면에서 재생한다.
- [보조 물리](../assets/characters/han_soyul/animations/physics.json)는 포니테일 세 구간에 순차적으로 관성을 전달한다. 두 코트 자락은 서로 다른 강성과 감쇠를 쓴다. 가슴의 변위는 가로 0.28px, 세로 0.48px 이내다. 끈과 신분증은 각각의 고정점 주위로 작게 흔들린다.

## 재생성과 확인

Python 3에 Pillow 10.1 이상, NumPy, SciPy가 필요하다. 원본은 읽기 전용으로 다룬다. 다른 구도나 해상도의 원본으로 바꿀 때는 별도 복사본에서 `SIZE`, `cut_layers`, `PALETTE`, `PADS`, `JOINS` 및 리그의 좌표부터 다시 맞춘다.

```sh
python3 scripts/build_han_soyul.py
npm run dev
```

개발 서버의 [동작 검수 화면](http://localhost:5173/scripts/han-soyul.html)에서 원본 자세와 12개 동작을 위도우와 비교한다. 방향을 바꾸거나 일시정지 후 한 프레임씩 이동할 수 있다. [실제 막간](http://localhost:5173/?stage=interlude01)은 저장 없이 재생한다.

Playwright와 Chromium을 설치한 환경에서 별도 터미널로 실행한다. 개발 서버 주소가 다르면 첫 명령의 마지막 인자를 바꾼다.

```sh
node scripts/han-soyul-shots.mjs screenshots/han-soyul http://localhost:5173
python3 scripts/build_han_soyul_preview.py screenshots/han-soyul
npx tsc --noEmit
npm test
npm run build
npm run e2e
node scripts/interlude01-shots.mjs screenshots/interlude01
```

[전용 단위 검사](../tests/hanSoyul.test.ts)는 원본 크기, 파츠, 부모 관계, 발 접지와 뼈 길이, 소품, 정지·반전·관성을 다룬다. [브라우저 검사](../scripts/han-soyul-shots.mjs)는 60Hz로 12개 동작의 912프레임을 재생하며 18개 관절 중심과 상하좌우 한 픽셀 범위의 투명도를 검사한다. 16,416회 검사에서 관절 주변 전체가 투명한 경우는 없었다. 이 검사는 작은 윤곽선의 미관까지 판정하지 못하므로 동작별 캡처와 막간도 별도로 확인한다. APNG는 3틱마다 추출한 64개 프레임을 최근접 이웃으로 두 배 확대해 저장하고 다시 읽어 검증한다.
