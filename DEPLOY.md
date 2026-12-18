# Creator / NovelAI 연결 1단계: 인증만 검증

기존 Creator의 요청 경로는 그대로 둡니다. 별도 GET 주소는 GitHub가 서명한 단기 토큰으로 인증만 확인합니다. 이 변경에는 생성 엔드포인트, NovelAI 호출, 이미지 업로드, 별도 과금이 없습니다. NovelAI 키는 기존 Cloudflare Worker에 그대로 둡니다.

## 파일 배치
- Worker 변경안: creator의 worker/worker.js에서 별도 검증 경로만 추가.
- .github/workflows/novelai-verify.yml: 이미지 시험 전용 **비공개** 저장소의 기본 브랜치 main에 배치. 공개 creator/debut 및 협업 에이전트에게 쓰기 권한을 준 곳에는 두지 않습니다.
- 멤버/권한 변경 또는 실제 배포에 앞서 소유자가 검토합니다.

## Cloudflare 설정값 (비밀값 아님)
- DEX_NAI_REPOSITORY_ID: 위 비공개 저장소의 숫자 ID.
- DEX_NAI_WORKFLOW_REF: <owner>/<repo>/.github/workflows/novelai-verify.yml@refs/heads/main
- 위 두 값이 없으면 별도 기능을 비활성 상태로 둡니다. 준비 전 기존 SITE_PASSWORD, TOKEN_SECRET, NOVELAI_TOKEN을 수정하지 않습니다.

## 배포 후 체크리스트
1. 미인증 GET = 거부, POST = 거부, 기존 Creator 로그인/세션과 기존 생성 화면은 이전과 동일.
2. 승인 후 비공개 저장소의 Actions → Verify Creator NovelAI authorization → Run workflow (main) 한 번. 예상: 인증 확인(HTTP 200), 이미지 요청 없음. 같은 테스트의 잘못된 저장소·브랜치·워크플로는 거부.
3. 그 후에만 0 Anlas 조건 검증과 1장 생성 경로를 별도 변경으로 준비. 비용을 확정하지 못하면 중단.
4. 문제 시 두 비밀 아닌 설정값 제거 또는 이전 Worker 버전으로 롤백. 불일치 오류의 원인은 토큰 문자열이 아닌 HTTP 상태/실행 로그만 공유.
