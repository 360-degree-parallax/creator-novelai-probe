# prompt-guide

> 재생성: `python3 tools/fetch_danbooru_tags.py` (네트워크 필요, Creator `rough/danbooru-ko.js` 생성기 — 출력 경로·옵션은 스크립트 머리말 참고) 후 JSON 변환.

`jobs/<id>.json` 프롬프트를 쓰고 검사할 때 보는 내부 참고 자료. 비공개 레포 전용이며 공개·재배포하지 않는다.

| 경로 | 내용 |
|---|---|
| `PROMPT-RULES.md` | Creator에서 뽑은 NovelAI 프롬프트 규칙(§ 출처 표기, 이 파이프라인의 우선 규칙 포함) |
| `data/danbooru-ko.json` | 단보루 태그 한국어 DB. `columns` · `majors`(대분류 11개) · `rows` 29,667개 `[태그, 한국어, 키워드, 대분류 번호, 소분류, 게시물 수]` |
| `data/nai-db.json` | NovelAI V4.5 그림체·구도 가이드(`NAI_DB` 전 키: `ver`, `nai.{src,parts,tips,tags,presets}`) |
| `tools/fetch_danbooru_tags.py` | 단보루 DB 생성기(원본 그대로) |
| `tools/check_job_tags.py` | `python3 prompt-guide/tools/check_job_tags.py jobs/<id>.json` — 사전에 없는 태그·비슷한 표기·작가 블록 순서·길이 어림(참고용, 항상 종료 코드 0) |
| `tools/test_check_job_tags.py` | 검사기 단위 테스트: `python3 -m unittest prompt-guide/tools/test_check_job_tags.py` |

## 출처

- Creator 레포 `360-degree-parallax/creator` @ `b95b93f398535bbecece8d314d69a5c2555d2e85` — `rough/danbooru-ko.js`, `rough/nai-db.js`(ver 2026-12-09), `tools/fetch_danbooru_tags.py`, `docs/index.md`, `rough/{app,nai,nai-api}.js`. JS를 `window.*` 값 그대로 JSON으로 옮겼고 행·키는 하나도 빼지 않았다(29,667행 일치).
- 제3자 자료 고지: 단보루 태그 한국어 DB는 danbooru-tag.mephistopheles.moe 에서 가져온 것이고, NovelAI 그림체 가이드는 `nai-db.js`에 적힌 arca.live aiart 「그림체 총정리」(NovelAI V4.5 Full 기준, 25/11/20) 글을 옮긴 것이다. 원 저작권은 각 출처에 있다.
