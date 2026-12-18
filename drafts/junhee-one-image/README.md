# DEBUT T20 안준희 · 한 장 API 연동 준비 (검토용)

## 지금 되는 것 / 안 되는 것
- 이 폴더는 **로컬 검토본**이다. 실계정 조회, 생성, 배포, GitHub 변경은 하지 않았다.
- 기존 `/_dex/novelai/verify`는 원래 인증 방식·응답을 유지한다. 신규 `/_dex/novelai/eligibility`는 서명 검증 후 NovelAI의 이용권 엔드포인트 **GET**만 호출한다. Owner main 수동 실행만 허용한다. 자동 실행, 브라우저, 쿼리, 임의 URL·프롬프트·크기·지출 옵션은 없다.
- `/_dex/novelai/generate-one`: 구조/모의 시험만. 활성 Opus 조건에 부합해도 **`412 provider_guard_unverified`**, 생성 POST 0회. Worker 프로덕션 연결 코드에는 생성 전송 함수, 비용 승인 함수, D1 바인딩을 연결하지 않았다. 설정으로 그 상태를 해제하는 스위치도 없다.
- NovelAI 공식 이용권 문서는 Opus에서 V4.5 이하 모델, Normal 크기, 28 이하 스텝, 기반 이미지 없이 **한 장씩** 만들 때 0 Anlas 조건을 안내한다. 이는 구독료가 0원이라는 뜻도, API가 Anlas 소비 금지를 강제한다는 뜻도 아니다. 현재 공식 API 명세에서 생성과 결합된 0 Anlas 제한이나 신뢰할 비용 사전 확정을 확인하지 못했다. 읽기 전용 이용권 응답의 정수 `tier`와 상품명 매핑 또한 공식 명세에서 입증되지 않았다.
- 오늘 이미지가 필요하면 공식 NovelAI 화면에서 T20 프리셋(1024×1024, 28, 1장 / 참조·이미지 입력·품질 자동 태그 끔)을 넣고 `0 Anlas` 표시 확인 후 소유자가 **한 번만** 직접 생성. 표시가 없거나 값이 0이 아니면 정지. 후보를 레포에 자동 반영하지 않는다. 셀프 체크에서 카드 번호·토큰·구독 영수증 등은 보내지 않는다.
- [이용권](https://docs.novelai.net/en/subscription/) · [이미지 모델](https://docs.novelai.net/en/image/models/) · [공식 이미지 API·사람이 시작하는 작업 규칙](https://image.novelai.net/docs/index.html)

## 별도 승인 뒤 준비 점검 경로만 연결하는 순서
1. 실제 Creator 배포 원본의 `worker/worker.js`를 인증용 스테이지와 비교한다. 기존 `/verify`와 일반 중계 코드는 바꾸지 않는 범위로 `creator-worker-junhee-readiness.patch`가 적용되는지 `git apply --check`로 확인한다. 패치에는 새 `worker/dex-junhee-one.mjs`가 포함돼 있다. 현재 프로덕션 파일이 다르면 전체 교체하지 말고 해당 두 곳을 다시 검토한다.
2. 비공개 `360-degree-parallax/creator-novelai-probe`의 보호된 main에 소유자가 검토한 `private-dispatch/.github/workflows/novelai-junhee.yml`만 추가한다. 공개 레포나 기존 `novelai-verify.yml`에는 아무것도 추가하지 않는다. 새 워크플로를 포함한 리뷰 완료 SHA를 기록한다. GitHub Actions OIDC 토큰만 발급하므로 GitHub에 NovelAI/Cloudflare 토큰을 넣지 않는다.
3. 기존 Creator Worker `parallax-api`의 HTTPS 호스트는 `parallax-api.66everlast99.workers.dev`만 허용. 바인딩은 아래 표. 기존 Worker 비밀값을 재설정하거나 채팅에 붙여넣지 않는다. 최신 호스트가 달라진 경우 사용자 승인 후 Worker 및 워크플로 양쪽의 정확한 호스트 핀을 함께 검토한다. 와일드카드·환경 입력 URL 금지. 기존 서비스 로그에 인증 헤더·요청/응답 본문이 저장되지 않는지 확인한다.
4. 운영 접수를 승인한 경우에만 소유자가 터미널에서 아래 **읽기 전용** 흐름을 수동 실행한다. 기본 GitHub-CLI 사용자 로그인이 필요하지만 툴 출력, 쉘 히스토리에 비밀을 직접 붙여넣지 않는다. 동일한 고정 SHA에서의 재점검마다 Cloudflare 로그인은 필요하지 않다. workflow_sha가 다른 후속 커밋에선 기본 차단되며, 검토 후 핀을 다시 맞춘다.
5. 새 기능 설정이 누락되면 fail closed. 별도 배포 이후 필요한 확인은 기존 `/verify`가 그대로 200, 유효한 소유자 OIDC의 신규 GET만 200, 인증 없는 신규 GET 401, GET의 `strictZeroDebitReady:false` 및 API 생성 0회다. **실제 생성 POST로 작동 시험하지 않는다.** 0 Anlas 보장 부재 시 결과는 중단이다.

| Worker 설정 키 | 종류 | 설정값/범위 |
| --- | --- | --- |
| `NOVELAI_TOKEN` | 기존 Cloudflare 비밀값 | 기존 NovelAI Persistent token을 Worker 내부에서만 사용. 새 GitHub Secret이나 브라우저 저장소는 만들지 않음. |
| `DEX_NAI_REPOSITORY_ID` | 기존 일반 변수 | 기존의 비공개 OIDC probe 저장소 숫자 ID 그대로. |
| `DEX_NAI_JUNHEE_OWNER_ACTOR_ID` | 신규 일반 변수 | 실행할 실제 소유자 GitHub 숫자 계정 ID. 이름/머리표/댓글을 신뢰하지 않음. 소유자가 본인 로그인으로 `gh api user --jq '.id'` 출력만 확인. |
| `DEX_NAI_JUNHEE_WORKFLOW_REF` | 신규 일반 변수 | `360-degree-parallax/creator-novelai-probe/.github/workflows/novelai-junhee.yml@refs/heads/main` |
| `DEX_NAI_JUNHEE_WORKFLOW_SHA` | 신규 일반 변수 | 검토 완료된 40자리 커밋. 해당 워크플로 콘텐츠와 실행 커밋을 정확히 비교. |
| `DEX_NAI_JUNHEE_OPUS_TIER` | 미설정 유지 | NovelAI의 공식 확인 없이 정수 매핑을 추측하지 않음. 결과는 `opus_mapping_unverified`로 나타남. |

검토/연결 이후 **소유자만 수동**:
```bash
gh workflow run novelai-junhee.yml --ref main --repo 360-degree-parallax/creator-novelai-probe
gh run list --workflow novelai-junhee.yml --limit 3 --repo 360-degree-parallax/creator-novelai-probe
```
위 명령은 비용이나 이미지를 승인하는 것이 아니다. 스케줄, 외부 댓글, 에이전트 자동 디스패치, rerun, 실패 후 자동 유료 전환 없음. `workflow_dispatch` 이벤트와 소유자 ID는 생체증명/사람 여부 확인이 아니므로 향후 실제 생성이 합법적으로 가능해지면, 소유자만 접근하고 관리자 우회 금지로 준비한 수동 검토 단계와 승인한 단건 요청이 추가로 필요하다.

## 향후 0 Anlas 강제 제공이 입증될 때만
- NovelAI가 실제 생성에 적용하는 **공식 provider-enforced 0 비용 조건**을 검증하고 별도 리뷰한다. 최근 구독 확인, 예상가, 클릭 동의, 잔액 스냅샷, 비공식 파라미터는 대체물이 아니다.
- 고정된 목적·모델·실제 요청 본문 SHA-256과 수동 run_id를 승인에 결합한다. 새 private D1에서 `worker/one-shot-ledger.FUTURE.sql`을 별도 승인 후 적용하고 원자적 insert 성공자 한 명만 전송한다. Timeout과 응답 불확실은 영구 소비(잠금 해제, 자동 재요청·보상 요청·유료 fallback 없음). 현재 D1/DB를 만들 필요가 없다.
- Provider의 JSON 단일 이미지 응답을 지원하더라도 **실제 PNG 디코드 및 1024×1024 검증 + 메타데이터 제거**를 추가하고 테스트 통과 후만 전송. 이 패키지의 gate 성공 시험은 합성 이미지와 모의 검증 함수를 사용하며 PNG 복원 또는 NovelAI 생성의 검증이 아니다. 이미지는 비공개 결과로 채팅에만 전달, 로그나 공개 레포에 base64/PNG 없음. 보관이 필요하면 주체·기간을 별도 검토한다.

## 테스트
`node --test test/*.test.mjs` (Node 24). 기존 verify 회귀, 합성 RSA 서명/대상 검증, 정확한 Worker 엔드포인트의 모의 GET, private data 누출 방지, 강제 무료조건 부재에서 POST 0회, 실제 in-memory SQLite 단건 잠금, 모의 경쟁/타임아웃 시험. 실제 계정·이미지·Cloudflare 변경 없음.
