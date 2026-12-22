# vendor

인터넷 연결 없이도 앱이 돌아가도록 프로젝트 안에 넣어 둔 외부 라이브러리예요. 직접 고치지 않아요.

| 파일 | 출처 | 라이선스 |
|------|------|----------|
| `vexflow.js` | npm `vexflow@4.2.5` 의 `build/cjs/vexflow-bravura.js` (악보 그리기) | MIT |
| `preact-htm.js` | npm `htm@3.1.1` 의 `preact/standalone.module.js` (화면 구성) | Apache-2.0 (htm), MIT (Preact) |
| `fonts/DasiSans.woff2` | npm `pretendard@1.3.9` 의 가변 글꼴을 `../tools/font/subset.py` 로 줄인 것 (2MB → 450KB). 고친 글꼴에는 원래 이름을 쓸 수 없어서 이름을 바꿨어요. | SIL OFL 1.1 (`fonts/Pretendard-LICENSE.txt`) |
| `../js/ui/icons.js` 의 아이콘 모양 | npm `@phosphor-icons/core` 의 SVG (아이콘: 포스포) | MIT (`LICENSE-phosphor.txt`) |
