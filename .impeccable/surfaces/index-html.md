---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# 앱 화면 (index.html)

- 범위: 스플래시, 로그인, 동선, 해설사, 관람 정보. 모드: Operate (궁 안에서 걸으며 쓰는 앱).
- 할 일: 지금 선 전각을 알아보고, 찾아볼 것을 찾고, 다음 전각으로 이동. 궁금하면 해설사에게 묻기.
- 유지: 3D 캐릭터 넷, 사극 말투, 실제 인증 없는 로그인, 지도·진행 기록·해설사 기능.
- 미정: 서비스 이름(코드의 "궁금하궁"은 임시).
- 사용자가 버린 것: 장식 무늬 배경, 블롭·아치 로고, 크림+빨강 배색, 둥글고 두꺼운 카드·버튼.

## Direction contract

THESIS: 전각마다 현판을 건다. 지금 선 전각의 이름이 검은 옻칠 현판으로 화면 위에 걸리고, 안내는 사극 자막 띠로 흐른다. 지도와 카드 목록이 같은 무게로 쌓이는 관광 앱 기본 배치를 거부한다.

OWN-WORLD: 한낮 궁궐 마당의 밝은 회벽 바탕(#ecebe6 계열), 옻칠 검정 현판(#15120f)에 금빛 글씨와 가는 금선 테두리(#c9a24b), 주칠 기둥색(#8e2a1f)은 누를 수 있는 것에만, 자막 띠는 먹색 바탕에 한지빛 글씨. 모서리는 직각, 둥근 카드 없음. 제목은 붓맛 나는 명조(Song Myung), 한자는 Noto Serif KR 굵게, 본문은 산세리프.

STORY: 관람객은 현판으로 "여기가 근정전"을 바로 알고, 자막 띠의 "찾아보시옵소서"로 볼 것을 찾고, 주칠 버튼으로 다음 전각에 간다. 막히면 해설사 탭에서 사극 말투 해설사에게 묻는다.

FIRST VIEWPORT: 위 44px 상단 바(서비스 이름, 3/10 진행). 그 아래 너비 가득한 현판(한자 대형, 한글 전각명과 번호), 현판을 받치는 주칠 기둥 한 쌍. 이어서 먹색 자막 띠(찾아보시옵소서 + 대상). 짧은 사극 설명. 접었다 펴는 지도(번호 핀, 동선 선). 주칠 '다음 행차' 버튼이 엄지 닿는 아래쪽. 맨 아래 탭 셋. 시그니처 움직임: 전각이 바뀔 때 현판이 위에서 걸리듯 흔들리며 내려옴.

FORM: 현판과 사극 자막 (제 후보 목록 1순위, IMPECCABLE'S PICK으로 선택됨), seed:1e90415a0c0b7468

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
