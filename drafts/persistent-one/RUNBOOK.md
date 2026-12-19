# 실행 런북 (듀용, 초안)

전제: 워크플로·Worker가 배포·설치된 뒤에만 쓴다. 지금은 배포 전이다. `generate`는 무트가 **그 한 장을** 대화에서 명시적으로 승인한 뒤에만, 승인 한 번에 한 번 실행한다. Codex 등 다른 에이전트는 `generate`를 dispatch하지 않는다.

```
REPO=360-degree-parallax/creator-novelai-probe
```

## 1. readiness (무과금, 읽기 전용)
```
gh api -X POST repos/$REPO/actions/workflows/novelai-one.yml/dispatches -f ref=main -f inputs[operation]=readiness
```

## 2. generate (승인 뒤 한 번)
먼저 `jobs/<id>.json`을 main에 커밋하고 푸시한다. 그다음:
```
gh api -X POST repos/$REPO/actions/workflows/novelai-one.yml/dispatches -f ref=main -f inputs[operation]=generate -f inputs[job]=<id> -f inputs[confirm]=<id>
```

## 3. 실행 상태 확인
```
gh run list --repo $REPO --workflow novelai-one.yml --limit 5
gh run view <run_id> --repo $REPO --log
```

## 4. artifact 내려받기
```
gh api repos/$REPO/actions/runs/<run_id>/artifacts --jq '.artifacts[] | {id,name,expired}'
gh api repos/$REPO/actions/artifacts/<artifact_id>/zip > NAI-<id>.zip
```
압축을 풀어 PNG 해상도와 외형을 확인한 뒤 대화에 첨부한다. artifact 이름은 `NAI-<id>`, 보관 1일.

## 중단 규칙
- 502, 타임아웃, 응답 불확실, 워크플로 실패: **다시 dispatch하지 않는다.** 먼저 기존 run 로그와 artifact를 확인한다. job-id 슬롯은 이미 소모됐을 수 있다.
- 자동 재시도·루프 금지. 같은 승인으로 두 번 실행하지 않는다.
- 다시 만들려면 무트에게 새 job-id로 새 승인을 받는다.
- 키·토큰을 요청하거나 출력하지 않는다.
