# 상시 단건 생성 경로 초안 (배포 안 됨)

설계: [design/persistent-one-image.md](../../design/persistent-one-image.md). **이 폴더의 모든 파일은 초안이다. Worker, Cloudflare, D1, NovelAI, `.github/workflows/`에는 아무것도 배포·설치하지 않았다.**

## 파일
| 파일 | 내용 |
| --- | --- |
| `novelai-one.yml` | 범용 워크플로 초안(`operation`/`job`/`confirm`). 설치 시 `.github/workflows/`로 복사 |
| `verify-png.py` | xmas·junhee 검증 스크립트 통합판. `verify-png.py SRC DEST WIDTH HEIGHT`. 설치 시 `.github/scripts/`로 복사 |
| `test_verify_png.py` | 합성 PNG 테스트(표준 라이브러리만) |
| `dex-novelai-one.mjs` | Worker 모듈. 경로 2개, OIDC 검증은 주입(`verifySigned(req, audience, allowed)`), 업스트림 전송도 주입(기본값은 `no_production_transport` 오류). NovelAI 호출 코드·키 없음 |
| `dex-novelai-one.test.mjs` | 네트워크 없는 단위 테스트 |
| `RUNBOOK.md` | 듀용 실행 명령과 중단 규칙 |
| `ledger.sql` | D1 원장(job_id당 1회) |
| `../../jobs/` | job 파일 규칙과 예시(예시는 승인된 프롬프트가 아님) |

## 이미지마다 하는 일 (PR 없음)
듀가 대화에 job 내용을 보여줌 → 무트가 대화에서 승인 → 듀가 `jobs/<id>.json`을 main에 커밋 → 듀가 한 번 dispatch → 듀가 artifact를 받아 확인하고 대화에 첨부. 승인 한 번에 한 번, 재시도 없음. Codex 등 다른 에이전트는 `generate`를 dispatch하지 않는다. 명령어는 [RUNBOOK.md](RUNBOOK.md).

## 테스트
```
cd drafts/persistent-one
node --test
python3 -m unittest test_verify_png
```

## 무트만 할 수 있는 배포 단계 (아직 안 함)
1. 운영 Worker 원본을 먼저 비공개 위치에 올린다. 공개 `creator/worker/worker.js`에는 `_dex` 경로가 없으므로 이 모듈을 원본 없이 덮어 배포하지 않는다.
2. D1 DB를 만들고 `ledger.sql`을 적용, 바인딩 이름 `DEX_NAI_LEDGER`.
3. Worker에 `routeDexOne`을 연결하고 실제 전송(transport)을 검토 후 주입한다. `dexVerifySigned`는 junhee 패치의 것을 쓴다.
4. 변수 추가: `DEX_NAI_REPOSITORY_ID`, `DEX_NAI_OWNER_ACTOR_ID`, `DEX_NAI_ONE_WORKFLOW_REF`.
5. 워크플로·스크립트를 설치하고 main에 force-push/삭제 차단 브랜치 보호를 건다.
6. 기존 junhee·xmas 경로는 새 경로 확인 뒤 제거를 제안한다(그 전에는 그대로).
