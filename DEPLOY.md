# Creator / NovelAI 인증 시험: 소유자 1회 설정

이 단계는 **기존 Cloudflare Worker `parallax-api`에 GitHub Actions 인증 확인용 GET을 추가**한다. 기존 Creator의 Claude·NovelAI 요청 경로, 비밀번호, 시크릿을 변경하지 않는다. 이미지 생성이나 NovelAI 업스트림 호출이 없으며 Anlas를 쓰지 않는다. 로그인 없이 실제 이미지를 생성하는 기능은 이 변경에 포함되지 않는다.

이후 실행할 때마다 Cloudflare에 로그인하거나 토큰을 복사하는 대신, 이 비공개 저장소의 main에서 수동 실행한 **특정 GitHub 워크플로**에만 짧은 수명의 서명된 인증을 허용한다. 저장소 숫자 ID, private 가시성, 브랜치, 워크플로, 발급자, 대상, 만료, 서명을 확인한다. 일반 브라우저, 다른 리포지토리 또는 다른 워크플로에는 열지 않는다.

## 1. 소유자: 검증된 패치 준비

Windows PowerShell에서 두 이름이 비어 있는 작업 폴더로 먼저 이동한다. 기존 작업 중인 Creator 폴더는 건드리지 않는다. 비공개 저장소 clone이 GitHub 로그인을 요구하면 연결된 GitHub 계정으로 직접 승인한다.

```powershell
git clone https://github.com/360-degree-parallax/creator.git creator-nai-setup
git clone https://github.com/360-degree-parallax/creator-novelai-probe.git creator-nai-probe
Set-Location .\creator-nai-setup
git apply --check ..\creator-nai-probe\creator-worker-auth-only.patch
```

**패치 검사 성공(출력 없음, 종료 코드 0)**을 확인하고 다음으로 간다. 실패하면 작업을 멈추고 Git 오류만 공유한다.

```powershell
git apply ..\creator-nai-probe\creator-worker-auth-only.patch
Copy-Item ..\creator-nai-probe\worker\test-dex-probe.mjs .\worker\test-dex-probe.mjs
git diff --stat
node --test worker/test.mjs worker/test-dex-probe.mjs
```

기존 동작 16개와 새 인증 시나리오 8개가 통과해야 한다. `git diff`로 이 변경의 배포 대상 소스가 `worker/worker.js` 하나인지 확인한다.

## 2. 소유자: Cloudflare 1회 로그인과 배포

기존 운영 Worker에 GitHub에 없는 수동 코드 수정이 있다면 **덮어쓰지 말고 멈춘다.** 맞는 계정과 이름 `parallax-api`를 확인한다. DEBUT 제보 Worker와는 다른 서비스다. 기존 Worker가 쓰는 설정과 바인딩은 그대로 두고, 배포 전 현재 버전은 Cloudflare Dashboard에서 확인해 둔다.

```powershell
npx wrangler login
npx wrangler deployments list --name parallax-api
```

맞는 계정의 기존 배포가 확인되면, Creator 저장소 루트에서 아래 **한 줄**을 실행한다. `--keep-vars`는 대시보드에 이미 있는 일반 변수도 유지한다. 두 값은 비밀번호나 API 키가 아닌 인증 범위 설정이다.

```powershell
npx wrangler deploy --config ./wrangler.toml --keep-vars --var "DEX_NAI_REPOSITORY_ID:1501808761" "DEX_NAI_WORKFLOW_REF:360-degree-parallax/creator-novelai-probe/.github/workflows/novelai-verify.yml@refs/heads/main"
```

Cloudflare 토큰, `NOVELAI_TOKEN`, `SITE_PASSWORD`, `TOKEN_SECRET`은 수정하거나 채팅/파일에 복사하지 않는다. [Wrangler 배포 옵션](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy)

## 3. 배포 이후

- 덱스가 비공개 저장소에서 `Verify Creator NovelAI authorization`의 `main` 워크플로를 한 번 실행한다. 예상 결과: HTTP 200, 이미지 요청 없음.
- 기존 Creator 로그인과 기본 화면 흐름을 확인한다. 인증이 실패하거나 기존 서비스가 달라지면 새 기능을 사용하지 않고 이전 Worker 버전으로 돌아갈지 검토한다.
- 인증 통과 후 실제 생성은 **별도 변경**으로 제한한다. 비용을 확정할 수 없는 요청은 전송하지 않으며, 0 Anlas가 확인된 경우에만 1장 시험으로 시작한다. Cloudflare 관리 권한을 덱스에 주지 않는다.

## 운영 실검증

2026-12-19 KST: 기존 Creator Worker 호환 날짜를 유지하면서 리디렉션은 따라가지 않도록 수정. [공식 GitHub 수동 인증 시험](https://github.com/360-degree-parallax/creator-novelai-probe/actions/runs/50324722848)에서 HTTP 200을 확인. 이 기록은 NovelAI 이미지 생성 성공을 뜻하지 않으며, 이미지 요청과 Anlas 사용은 없었다.
