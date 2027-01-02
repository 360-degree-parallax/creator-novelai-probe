# jobs/ — 이미지 한 장 = 파일 하나

`jobs/<job-id>.json` 한 개가 이미지 한 장의 실행 정의다. job-id는 `^[a-z0-9][a-z0-9-]{2,63}$`이고 파일 이름(확장자 제외)과 파일 안의 `id`가 같아야 한다.

## 흐름 (PR 없음)
무트가 지정한 에이전트(Codex 포함)가 작업을 맡을 수 있다.

1. 작업 담당자가 대화에 대상·프롬프트·negative·해상도·Anlas 차감 가능성을 보여준다.
2. 무트가 대화에서 해당 한 장을 승인한다. (= 프롬프트 승인)
3. 작업 담당자가 `jobs/<job-id>.json`을 main에 바로 커밋한다.
4. 작업 담당자가 워크플로를 한 번 dispatch한다(`operation=generate`, `job`, `confirm`=job-id 재입력). 승인 한 번에 한 번만, 재시도 없이. 명령은 `drafts/persistent-one/RUNBOOK.md` 참고.
5. 작업 담당자가 Artifact `NAI-<job-id>`를 열어 해상도·외형을 확인하고 대화에 첨부한다.

## 규칙
- 한 번 쓴 job-id는 영구히 소모된다(타임아웃 포함). 다시 만들려면 새 id의 새 파일을 쓴다.
- 허용 필드는 `id, purpose(선택), model, width, height, steps, scale, sampler, noise_schedule, seed, prompt, negative, characters(선택)`뿐이다. 그 밖의 필드(이미지·레퍼런스·n_samples 등)가 있으면 Worker가 400으로 거절한다.
- `characters`(2026-12-24 추가, 배포본 5b1ff075): 인물별 입력 1~6명. 각 항목은 `prompt`(1000자 이하), `negative`(선택), `x`, `y`(0~1, 화면 안 위치)만 받는다. 512토큰 한도는 `prompt`와 인물별 `prompt`를 합쳐 센다.
- 크기는 832x1216, 1216x832, 1024x1024, 640x1408, 1344x768(2026-12-24 추가, 16:9용 · 배포본 231efeb0)만, `steps`는 28 이하, 프롬프트와 네거티브는 각 4000자 이하(2026-12-24 한도 상향). V4.5는 약 512토큰까지만 읽는다.
- `jobs/example-*.json`은 형식 예시일 뿐이며 승인된 프롬프트가 아니다.
