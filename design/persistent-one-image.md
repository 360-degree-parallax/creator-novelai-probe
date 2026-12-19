# 상시 단건 생성 경로 설계 (v1)

상태: **설계안**. 아무것도 배포하지 않았고, Worker·Cloudflare·NovelAI에도 손대지 않았다. 구현은 별도 브랜치에서 검토용 패치로만 만든다.

## 1. 지금 구조의 문제 (2026-12-19 점검)

| 문제 | 근거 |
| --- | --- |
| 이미지 묶음마다 워크플로·Worker 경로·OIDC audience·확인 문구·핀이 새로 생긴다 | 하룻밤에 워크플로 4종이 생겼다: `novelai-junhee`, corrective, final, `novelai-xmas-one`. 각각 audience(`…:junhee-one`, `…:xmas-one`), 경로(`/_dex/novelai/…`, `/xmas/…`), 확인 문구가 다르다 |
| 새 묶음마다 무트가 Cloudflare에 로그인하고 Worker를 다시 배포해야 한다 | 워크플로 ref/SHA 핀과 경로가 Worker 코드와 변수에 박혀 있다 |
| **운영 Worker 원본이 GitHub에 없다** | 공개 `creator` main의 `worker/worker.js`(179줄)에는 `_dex` 경로가 하나도 없다. probe 레포에는 패치 두 개만 있다. xmas 경로와 프롬프트 매니페스트는 무트 PC에만 있는 것으로 보인다 |
| 프롬프트가 Worker 안에 숨어 있다 | 워크플로는 `portrait` id만 보낸다. 실제 프롬프트와 해상도는 GitHub에서 검토할 수 없다 |
| 결과 검증 스크립트가 해상도마다 복제된다 | `verify-junhee-png.py`(정사각형)와 `verify-xmas-portrait.py`(832×1216 고정)가 160줄씩 거의 같다 |

"키를 매번 만든다"의 실체를 나누면 이렇다.
- **실행마다 발급되는 GitHub OIDC 토큰:** 몇 분 뒤 자동으로 만료되는 출입증이라 비용도 수고도 없다. 고정 API 키보다 안전하므로 **유지한다.**
- **이미지 묶음마다 새로 만드는 audience·확인 문구·경로·핀·재배포:** 비효율의 원인이다. **이것을 없앤다.**

## 2. 바꾼 뒤의 구조

```
대화에서 무트 승인(=프롬프트 승인) ──듀가 jobs/<job-id>.json을 main에 직접 커밋──▶ main
무트: Actions ▸ "NovelAI one image" ▸ job-id 입력 ▸ confirm 칸에 job-id 재입력 ▸ Run   (=한 장 실행 승인)
워크플로 ─OIDC(고정 audience)─▶ Worker /_dex/novelai/one ─▶ NovelAI
                                   └ D1 원장: job-id당 1회만 통과
결과 PNG ─▶ 1일 보관 Artifact ─▶ 듀가 열어 확인하고 대화에 첨부
```

### 한 번만 배포하는 것
- **워크플로 1개 `novelai-one.yml`:**
  - 입력은 `job`(파일 이름)과 `confirm`(같은 job-id를 다시 입력) 두 개다.
  - readiness 모드는 기존처럼 둔다.
  - 기존 가드는 유지한다: 소유자 actor_id, 저장소 id, main, `run_attempt == 1`.
- **Worker 경로 1개:** `GET /_dex/novelai/one/eligibility`, `POST /_dex/novelai/one`.
  - audience는 `urn:parallax:creator-novelai:one` 하나로 고정한다.
- **Worker 핀:**
  - 유지: 저장소 id, private, `workflow_ref = …/novelai-one.yml@refs/heads/main`, 소유자 actor_id.
  - 제거: **워크플로 SHA 핀.** 커밋할 때마다 재배포해야 하는 원인이기 때문이다. 대신 main 브랜치 보호(force-push·삭제 차단)와 무트의 한 장별 대화 승인(승인 뒤 듀가 한 번 dispatch)으로 통제한다.
- **D1 원장 1개:** `ledger.sql`을 확장한다. 키는 `job_id`이고 `payload_sha256`과 `run_id`를 함께 기록한다. 같은 job-id는 영구히 1회만 통과하며, 타임아웃이 나도 슬롯은 소비된 것으로 본다.

### 이미지마다 하는 것 (Cloudflare 로그인 없음)
1. 듀가 대화에 대상·프롬프트·negative·해상도·Anlas 차감 가능성을 보여준다. 무트가 대화에서 승인하면 듀가 `jobs/<job-id>.json`을 main에 직접 커밋한다. (PR 없음)
2. 무트가 Actions 화면에서 한 번 실행한다. NovelAI가 요구하는 사람 주도 실행 조건을 여기서 충족한다.
3. 듀가 Artifact를 받아서 해상도와 외형을 확인하고 원래 대화에 첨부한다.

## 3. job 파일 형식

```json
{
  "id": "xmas-seo-yiheon-closeup-02",
  "purpose": "christmas-heist 서이헌 초상 클로즈업 후보",
  "model": "nai-diffusion-4-5-full",
  "width": 832, "height": 1216,
  "steps": 28, "scale": 5, "sampler": "k_euler_ancestral", "noise_schedule": "karras",
  "seed": null,
  "prompt": "…Danbooru 태그 순서… , 작가 태그(맨 아래)",
  "negative": "…"
}
```

**Worker가 받아들이는 범위 (0 Anlas 조건을 서버에서 강제한다):**
- 모델: V4.5 이하 허용 목록만.
- 크기: Normal 크기 목록만(832×1216, 1216×832, 1024×1024).
- `steps ≤ 28`, `n_samples = 1`.
- 기반 이미지, 레퍼런스, img2img, inpaint는 받지 않는다.
- 프롬프트는 각 2,000자 이하.
- 허용하지 않은 필드가 하나라도 있으면 400으로 거절한다.

**검토된 job인지 확인하는 방법:** Worker는 요청 본문을 그대로 믿지 않는다. 워크플로가 체크아웃한 main의 `jobs/<id>.json` 내용 해시(`payload_sha256`)를 원장에 기록하고 응답에도 돌려준다. 그래서 어떤 파일로 실행됐는지 사후에 추적할 수 있다.

## 4. 아직 남은 위험 (승인이 필요한 부분)

- **`actor_id`는 공유 GitHub 계정만 증명한다.** 관문은 무트가 대화에서 한 장마다 하는 명시적 승인이다. 에이전트는 그 승인 뒤에만, 승인 한 번에 한 번, 재시도 없이 `generate`를 dispatch한다. Codex 등 다른 에이전트는 `generate`를 dispatch하지 않는다.

- **NovelAI가 "0 Anlas 보장" API를 제공하지 않는다.** 기존 HANDOFF와 같은 결론이다. 3절의 파라미터 제한은 조건을 맞추는 장치일 뿐 차감이 없다는 보증은 아니다. 실행 전에 Anlas가 차감될 수 있다고 알리는 확인 단계를 유지한다.
- **배포 전에 할 일:**
  - 운영 Worker 원본을 먼저 GitHub(비공개 위치)에 맞춰 올려야 한다. 원본 없이 만든 패치는 운영 코드를 덮어쓸 위험이 있다.
  - Cloudflare 배포, D1 생성, 변수 추가는 무트가 직접 한 번 한다.
- **기존 junhee·xmas 경로와 워크플로:** 새 경로가 확인되면 제거를 제안한다. 확인 전에는 그대로 둔다.
