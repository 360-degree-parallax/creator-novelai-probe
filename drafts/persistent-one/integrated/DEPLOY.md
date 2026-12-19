# 배포 절차 (무트 직접 수행) — 검토용, 아직 배포하지 않았다

**상태: 배포하지 않았다.** Cloudflare·NovelAI·Worker에 어떤 호출도 하지 않았다. 이 폴더는 운영 Worker 기준본(`3d5fd24d-54fe-4ee2-919c-2883f9ea1148`)에 상시 단건 경로를 더한 **검토용 패치**일 뿐이다. 차이는 `worker.patch`(기준본 → 통합본)에서 본다.

## 바뀐 것 / 안 바뀐 것
- 새 파일: `worker/dex-novelai-one.mjs`(+ 테스트). 기존 모듈 `dex-xmas-one.mjs`·`dex-junhee-one.mjs`는 **한 글자도 안 바꿨다**(SHA256SUMS와 일치). 제공자 코드(`generationClient`·`subscriptionClient`·`activeSubscription`·`SETTINGS`)는 xmas 모듈에서 그대로 가져다 쓴다.
- `worker/worker.js`: import 1줄 + 라우트 분기 1개(xmas·junhee 분기 앞)만 추가. 기존 `/verify`, 웹 Creator 프록시, Junhee, Xmas 동작과 D1 바인딩 두 개(`DEX_NAI_JUNHEE_LEDGER`, `DEX_NAI_XMAS_LEDGER`)는 그대로다.
- 새 D1은 별도(`creator-nai-one`)이며 기존 두 DB와 행은 건드리지 않는다.

## 순서
0. 검토: 이 폴더의 `worker.patch`와 테스트(`node --test worker/dex-novelai-one.test.mjs`)를 확인하고 구성을 승인한다. 승인 전에는 아래를 하지 않는다.
1. D1 생성: `npx wrangler d1 create creator-nai-one` → 출력된 `database_id`를 적어 둔다.
2. 원장 스키마 적용: `npx wrangler d1 execute creator-nai-one --remote --file=./ledger.sql` (이 폴더의 `ledger.sql`; 테이블 `creator_nai_one_job`).
3. 운영 wrangler 설정에 추가한다(운영 설정 파일은 기준본에 없다. 대시보드로 관리 중이면 같은 값을 대시보드에서 넣는다 — **어느 쪽인지 확인 필요**).
   ```toml
   [[d1_databases]]
   binding = "DEX_NAI_ONE_LEDGER"
   database_name = "creator-nai-one"
   database_id = "<1단계에서 받은 id>"

   [vars]
   DEX_NAI_ONE_REPOSITORY_ID = "<저장소 숫자 id; xmas가 쓰는 DEX_NAI_REPOSITORY_ID와 같은 값>"
   DEX_NAI_ONE_OWNER_ACTOR_ID = "<소유자 actor_id>"
   DEX_NAI_ONE_WORKFLOW_REF = "360-degree-parallax/creator-novelai-probe/.github/workflows/novelai-one.yml@refs/heads/main"
   ```
   기존 바인딩·변수·`NOVELAI_TOKEN` 비밀값은 지우지 않는다. 시간창·매니페스트 해시·워크플로 SHA 변수는 필요 없다.
4. 배포: `npx wrangler deploy --keep-vars` (대시보드에서 넣은 변수·비밀값을 유지한다. 설정 파일의 `[vars]`가 같은 이름을 덮어쓰는지는 wrangler 버전에 따라 다르니 **불확실 — 배포 전 `npx wrangler deploy --dry-run`으로 확인**). 배포 직전 `npx wrangler versions list`로 현재 `3d5fd24d`가 100%인지 확인한다.
5. 배포 후 준비 확인(무과금): 이 폴더의 `novelai-one.yml`·`verify-png.py`를 저장소의 `.github/workflows/novelai-one.yml`, `.github/scripts/verify-png.py`로 옮겨 main에 올린 뒤 Actions에서 `operation=readiness`로 한 번 실행한다. 기대 응답: `ledgerReady:true, transportReady:true, activeSubscription:true, strictZeroDebitReady:false`(마지막 값은 항상 false; NovelAI가 0 Anlas 보증 API를 주지 않는다). 하나라도 false면 generate를 하지 않는다. readiness는 구독 조회 1회 GET만 하고 생성·원장 쓰기는 하지 않는다.
6. 첫 generate는 무트가 지정한 한 장만, 대화 승인 뒤 한 번만 dispatch한다(`RUNBOOK.md`).

## 되돌리기
`npx wrangler rollback 3d5fd24d-54fe-4ee2-919c-2883f9ea1148`
(wrangler 3.x 이상의 `rollback [version-id]` 형식으로 알고 있다. **버전에 따라 `--message` 입력 프롬프트가 뜨거나 옵션이 다를 수 있어 불확실** — `npx wrangler rollback --help`로 확인.) 롤백하면 새 경로와 새 바인딩은 사라지고 기존 경로만 남는다. `creator-nai-one` DB와 행은 삭제하지 않는다(job-id 슬롯 기록 보존). 롤백 뒤에도 기존 D1 두 개는 영향이 없다.

## 알아 둘 동작
- **원장 확정 실패:** 제공자가 정상 이미지를 돌려줬는데 D1 `complete` 기록이 실패하면 이미지를 그대로 **201로 돌려주고** 행은 `claimed`로 남긴다(과금됐을 수 있는 이미지를 버리지 않는다). 응답에 `X-Ledger-State: claimed`가 붙는다. 해당 job-id는 소모된 상태이므로 재실행하지 않는다.
- 구독이 활성으로 확인되지 않으면 412로 끝나고 원장 슬롯도 생성 호출도 없다.
- 모델은 `nai-diffusion-4-5-full`만, 크기 832x1216 / 1216x832 / 1024x1024, steps ≤ 28, n_samples 1, scale 0–10. 시드가 null이면 Worker가 무작위 시드를 정해 보낸다.
- 페이로드 바인딩: Worker가 본문 SHA-256을 직접 계산해 `X-Payload-Sha256`과 같을 때만 통과시키고 원장에 저장한다.
- Worker가 확인하는 OIDC 값: audience `urn:parallax:creator-novelai:one`, 저장소 id, private, workflow_ref(위 고정값), actor_id, ref main, workflow_dispatch, run_attempt `1`.
