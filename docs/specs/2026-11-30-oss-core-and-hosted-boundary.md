---
doc_role: "canonical spec"
doc_status: "active"
artifact_profile: spec-review
source_of_truth: "docs/specs/2026-11-30-oss-core-and-hosted-boundary.md"
related_specs:
  - "docs/specs/2026-11-30-oss-core-and-hosted-boundary.easy.md"
related_plans: []
last_verified: 2026-12-07
ready_for_build_cycle: true
---

# PromptShelf 초기 아키텍처: 공개 오픈소스 코어·와이어 계약·오픈소스 거버넌스 명세

## 목적과 배경

스레드·인스타그램에서 유통되는 인물보정 프롬프트와 범용 프롬프트, 에이전트용 `SKILL.md` 지침을 구조화해 다루는 공개 오픈소스 저장소(`promptshelf`)의 초기 기준 구조와 도메인 계약을 정의한다. 오픈코어 2-저장소 분리 원칙을 적용해 공개 오픈소스에는 도메인 코어(`@promptshelf/core`), 호스팅 연동 와이어 계약(`@promptshelf/cloud-contract`), 재배포 허락이 확인된 시드 카탈로그(`catalog/`), 최신 오픈소스 보안·기여 정책만 두고, 실제 상용 호스팅 웹서비스 본체는 이 저장소 밖의 비공개 영역으로 분리한다.

## 요구사항 (Requirements)

### R1. 공개 오픈소스 코어 패키지(`@promptshelf/core`) 도메인 모델과 변환 동작
- 프롬프트·skill 항목을 구별 공용체(`kind: "portrait-retouch" | "general-prompt" | "agent-skill"`)로 모델링하고 외부 `unknown` 입력을 경계에서 한 번 파싱(`parseCatalogEntry`)한다.
- 식별자 `EntrySlug`는 소문자 영숫자와 하이픈만 허용하는 정규식(`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, 3~64자)으로 검증한다.
- 출처(`SourceAttribution`)는 명시적 재배포 라이선스(`spdxLicense: "MIT" | "CC0-1.0"`)를 필수로 요구해 권리 미확인 제3자 저작물 유입을 막는다. `sourcePlatform`이 `"threads"` 또는 `"instagram"`이면 플랫폼별 허용 호스트를 통과한 `sourceUrl`이 필수이며, `"community"`일 때는 선택값(제공 시 HTTPS URL 검증)이다.
- 인물보정 항목(`kind: "portrait-retouch"`)은 원본 인물의 이목구비·피부 결 변형을 막는 보존 잠금 문구 목록(`preservationLocks: [string, ...string[]]`)을 최소 1개 이상 필수로 요구한다.
- 템플릿 변수 불변조건:
  - **파싱 단계(`parseCatalogEntry`) 거부 조건**: 변수 `key` 형식 위반(`/^[a-z][a-z0-9_]{0,31}$/`), 중복 `key`, 템플릿 본문 내 `{{key}}` 자리표시자와 선언된 `variables` 목록의 불일치(미선언 변수 참조 또는 미사용 선언 변수), `allowedValues` 밖에 있는 `defaultValue`.
  - **렌더 단계(`renderPrompt`) 거부 조건**: 선언되지 않은 알 수 없는 `values` 키 전달, `defaultValue`가 없는 필수 변수 값 누락, `allowedValues` 밖의 선택값 전달.
- `renderPrompt`는 단일 패스(single-pass) 치환으로 입력값 내부의 `{{...}}` 문자열을 재치환하지 않으며, `kind: "portrait-retouch"` 항목을 렌더링할 때는 치환된 본문 아래에 `\n\n[Preservation Locks]\n- ...` 형식으로 모든 `preservationLocks` 문구를 반드시 포함해 반환한다(문구 출력 보장이며 모델 자체의 준수 보장은 아님).
- `toSkillMarkdown`은 재사용 템플릿 내보내기 함수로서 미해결 `{{key}}` 자리표시자와 변수 안내 표를 보존해 항상 유효한 마크다운 문자열을 생성한다. YAML frontmatter는 `name`(검증된 `EntrySlug`)과 `JSON.stringify`로 이스케이프된 단일 행 `description` 두 필드만 출력해 개행·`---` 주입 및 임의 권한 필드(`allowed-tools` 등) 삽입을 막고, 본문 말미에 원작자 식별자·`spdxLicense` 고지와(인물보정 항목인 경우) 보존 잠금 목록을 함께 출력한다.

### R2. 호스팅 웹서비스 분리를 위한 와이어 계약 패키지(`@promptshelf/cloud-contract`)
- 서드파티 외부 런타임 의존성 없이 `@promptshelf/core` 워크스페이스 패키지만 참조하여, 비공개 호스팅 웹서비스(`promptshelf-cloud`)와 로컬 CLI·클라이언트 사이의 요청·상태·동기화 계약을 검증한다.
- 소셜 게시물 수집 요청(`parseSocialIngestRequest`):
  - 클라이언트 신원 위조(IDOR)를 막기 위해 요청 본문에는 계정 ID를 두지 않는다(비공개 서버가 인증 세션에서 요청 주체를 직접 결합하고 감사 기록을 남김).
  - `contractVersion` 일치, `rightsConfirmed: true` 확인(자기 신고 플래그이며 서버 측 감사·검토를 대체하지 않음), `https:` 스킴, 사용자정보(`username`/`password`) 및 비표준 포트 없음, 비어 있지 않은 게시물 경로(최대 512자)를 검증한다.
  - 플랫폼별 정확 일치 호스트 허용목록을 적용해 교차 모순을 차단한다: `"threads"`는 `threads.net`, `www.threads.net`, `threads.com`, `www.threads.com`만 허용하고, `"instagram"`은 `instagram.com`, `www.instagram.com`만 허용한다(리다이렉트 추적 및 최종 네트워크 SSRF 방어는 비공개 수집 워커 책임).
- 전후 비교 미리보기 작업 상태(`parsePreviewJobState`):
  - 모든 변형(`"queued" | "running" | "succeeded" | "failed"`)에 `contractVersion`, 비어 있지 않은 `jobId`, 유효한 `EntrySlug`, 유효한 UTC ISO-8601 타임스탬프를 요구하며, 다른 상태 전용 필드(예: `"succeeded"`에 `failureCode`)가 섞여 들어오면 거부한다.
  - `"succeeded"`의 `beforeAssetUrl`·`afterAssetUrl`은 사용자정보와 비표준 포트가 없는 `https:` URL이어야 한다(서명·만료 토큰 발급 및 접근 통제는 비공개 미디어 서버 책임).
- 카탈로그 동기화 배치(`parseCatalogSyncBatch`):
  - 권리 침해·철회 항목 삭제까지 전달할 수 있도록 40자 소문자 커밋 해시(`revision: /^[0-9a-f]{40}$/`), 추가·갱신 목록(`upserts: readonly CatalogEntry[]`), 삭제 슬러그 목록(`removedSlugs: readonly EntrySlug[]`)으로 정의한다.
  - `upserts`와 `removedSlugs` 합계는 1건 이상 500건 이하여야 하며, `upserts` 내부 중복 슬러그, `removedSlugs` 내부 중복 슬러그, 두 목록 간 교차 중복 슬러그를 모두 거부한다.

### R3. 최신 오픈소스 정책·공급망 보호·에이전트 기여 거버넌스 구성
- 루트 `LICENSE`(코드 및 자체 시드 MIT), `CODE_OF_CONDUCT.md`, `AGENTS.md`, `README.md`, `docs/oss-and-cloud-boundary.md`를 통해 공개 오픈소스 범위, 비공개 호스팅 웹서비스 제외 범위, 비공개 서버의 인증·SSRF·미디어 접근 통제 책임을 명문화한다.
- `.github/` 아래에 비공개 보안 제보 및 권리 침해 삭제 요청 안내(`SECURITY.md`), 기여 절차(`CONTRIBUTING.md`), 코드 소유자 필수 리뷰(`CODEOWNERS` — `/catalog/` 및 `/packages/cloud-contract/` 포함), 의존성 자동 갱신(`dependabot.yml`, `cooldown` 3일), 이슈 폼(`ISSUE_TEMPLATE/config.yml`, `bug_report.yml`, `prompt_submission.yml`), PR 템플릿(`pull_request_template.md`: 쉬운 요약, 합성·동의 완료 예시만 허용하고 실존 인물 비동의 사진 PR 첨부를 금지하는 시각 증거 안내, 위험·롤백, 생성 모델 사용 공개 `AI Disclosure`, 원작자 출처·`MIT`/`CC0-1.0` 재배포 권리 확인), 최소 권한(`permissions: contents: read`) GitHub Actions 워크플로우(`workflows/ci.yml`)를 갖춘다.
- 공급망 보호와 시크릿 탐지를 위해 루트 `package.json`의 `packageManager`로 `pnpm` 버전을 고정하고, `pnpm-workspace.yaml`에 `minimumReleaseAge: 4320`(게시 후 72시간 미경과 패키지 차단 — 알려진 게시 직후 침해 완화용 지연이며 악성 여부를 직접 판별하지는 않음)과 `allowBuilds` 명시 제한을 두며, `.gitleaks.toml` 설정과 `workflows/ci.yml` 내 시크릿 스캔 단계 및 `catalog/` 내 이미지 바이너리 반입 차단 검사를 함께 구성한다.

### R4. 공개 시드 카탈로그와 발견 기반 전수 검사 스크립트
- `catalog/entries/` 아래에 자체 작성(`spdxLicense: "MIT"`) 시드 JSON 항목 11건(프롬프트 10건: `natural-skin-retouch.json`, `editorial-cafe-lighting.json`, `studio-profile-headshot.json`, `night-grain-color-fix.json`, `minimal-object-studio.json`, `golden-hour-rooftop-relight.json`, `glasses-glare-clarity.json`, `rainy-cinema-window-grade.json`, `monochrome-editorial-silver.json`, `ceramic-espresso-editorial.json` + 전용 스킬 1건: `portrait-retouch-skill.json`)을 수록한다.
- `scripts/validate-catalog.ts`는 대상 디렉터리 경로를 인자로 받는 `validateCatalogDirectory` 함수를 제공해 테스트 격리를 보장하며, 파일 이름 목록을 하드코딩하지 않고 디렉터리 내 `.json` 파일을 실행 시점에 전수 탐색(심볼릭 링크 및 이미지 파일 거부)해 `parseCatalogEntry` 통과 여부, 파일명과 `slug` 일치 여부, 슬러그 중복 여부를 검사한다.

### R5. 외부 HTTPS 이미지 참조 및 4대 모델 공정 비교 메타데이터 계약 (`@promptshelf/core` · `@promptshelf/cloud-contract`)
- 공개 저장소는 이미지 바이너리 반입 차단 원칙(무사진 Git)을 그대로 유지하면서, 프롬프트 항목(`kind: "portrait-retouch" | "general-prompt"`)에 선택 필드 `referenceMedia`(`ExternalReferenceMedia`: `baseSampleId: EntrySlug`, 선택 `beforeAssetUrl?: string`)와 `modelRuns`(비어 있지 않은 튜플, 1~4건)를 허용한다. `"agent-skill"` 항목에는 두 필드를 모두 허용하지 않으며, 프롬프트 항목에서도 빈 배열 `modelRuns: []`은 거부한다.
- 모든 외부 이미지 참조 주소(`referenceMedia.beforeAssetUrl`, 시각 트랙의 `outputAssetUrl`)는 `validateSafeHttpsUrl({ requirePath: true })`를 통과한 정규화 `https://` 주소(사용자정보·비표준 포트 금지, `localhost`·`localhost.`·`.localhost`·`0.0.0.0`·루프백 IP 리터럴 `127.x.x.x`·`[::1]`·`[::]`·`[::ffff:7f...]` 대표 로컬 표기 거부, 비루트 경로 필수, 512자 이하)여야 한다. 공개 파서는 정적 URL 형식만 검증하며, 호스팅 환경에서 외부 자산을 가져올 때의 DNS 리바인딩·리다이렉트·내부망 접근 차단(SSRF 방어)은 R2와 동일하게 비공개 서버가 맡는다.
- 비교 대상 모델 계열은 `BenchmarkModelFamily = "chatgpt" | "gemini" | "grok" | "kimi"`, 비교 트랙은 `BenchmarkTrack = "image-edit" | "image-generation" | "prompt-architect"`, 실행 경로는 `BenchmarkSurface = "web-session" | "app-session"`으로 구분하며 모든 실행본의 `modelLabel`은 제어문자·개행이 없는 1~120자 비공백 문자열이어야 한다:
  - `"image-edit"`·`"image-generation"` 변형은 `outputAssetUrl`을 필수로 두고 `structuredNotes`를 허용하지 않는다.
  - `"prompt-architect"` 변형(텍스트·프롬프트 설계 추론 트랙; 픽셀 생성 트랙과 직접 우열을 가리지 않고 별도 트랙으로 표시)은 비어 있지 않은 단문 목록 `structuredNotes: readonly [string, ...string[]]`(1~12건, 각 UTF-16 코드 단위 기준 1~500자)를 필수로 두고 `outputAssetUrl`을 허용하지 않는다.
  - `"portrait-retouch"` 항목의 `modelRuns`는 타입(`PortraitModelBenchmarkRun = Exclude<ModelBenchmarkRun, { readonly track: "image-generation" }>`)과 런타임 파서 양쪽에서 원본 참조 없는 `"image-generation"` 트랙을 허용하지 않으며 `"image-edit"` 또는 `"prompt-architect"`만 허용한다(`"general-prompt"` 항목은 세 트랙 모두 허용). `renderPrompt`와 `toSkillMarkdown`의 기존 출력 포맷은 변경하지 않는다.
- 공정 비교 잠금(`BenchmarkFairnessLock`) 불변조건:
  - 모든 `ModelBenchmarkRun`은 `fairness: { baseSampleId: EntrySlug, firstPassConfirmed: true, noPostEditConfirmed: true, executionSurface: BenchmarkSurface, testedYearMonth: YearMonthStamp }`를 필수로 가진다. `firstPassConfirmed`와 `noPostEditConfirmed`는 R2의 `rightsConfirmed`와 마찬가지로 기여자의 자기 신고 확인값(선언 누락을 파서 경계에서 차단하며 서버 측 감사·검수를 대체하지 않음)이다.
  - `testedYearMonth`(`YearMonthStamp`)는 `/^(20[2-9][0-9])-(0[1-9]|1[0-2])$/` 형식(`2020-01` ~ `2099-12`)을 검증하고 `parseYearMonthStamp`로 노출한다.
  - 동일 항목의 `modelRuns` 안에서 같은 `modelFamily` 중복 등록을 거부해 최대 4건(`chatgpt`·`gemini`·`grok`·`kimi` 각 최대 1건)으로 제한하며, 모든 `modelRuns` 항목의 `fairness.baseSampleId`는 서로 같아야 하고 `referenceMedia`가 함께 선언된 경우 `referenceMedia.baseSampleId`와도 일치해야 한다(단건 기여 요청을 항목과 대조할 수 있도록 각 실행본이 `baseSampleId`를 함께 보유).
- 단건 기여 병합 검증 및 와이어 계약:
  - `@promptshelf/core`에 `applyModelRunToEntry(options: { readonly entry: CatalogEntry; readonly run: ModelBenchmarkRun; readonly onExistingModel?: "replace" | "reject" }): ParseResult<CatalogEntry>`를 추가해 신뢰 가능한 현재 항목에 새 실행본을 반영(기본 `"replace"`, 중복 거절 원할 시 `"reject"`, `referenceMedia` 미선언 시 `baseSampleId` 자동 보강)한 뒤 `parseCatalogEntry` 전체 불변조건(인물보정 `"image-generation"` 금지, `"agent-skill"` 거부, `baseSampleId` 일치, 모델 중복 방지)을 한 번에 검증한다.
  - `@promptshelf/cloud-contract`에 무상태 와이어 요청 계약 `ModelRunSubmissionRequest`(`contractVersion`, `entrySlug: EntrySlug`, `run: ModelBenchmarkRun`, 자기 신고 `rightsConfirmed: true`)와 `parseModelRunSubmissionRequest`를 추가하며, 호스팅 서버와 로컬 수집기는 수신 후 반드시 저장소의 현재 항목을 기준으로 `applyModelRunToEntry`를 거쳐 원자적으로 반영한다.
- `catalog/entries/`의 프롬프트 시드 10건(`natural-skin-retouch`, `editorial-cafe-lighting`, `studio-profile-headshot`, `night-grain-color-fix`, `minimal-object-studio`, `golden-hour-rooftop-relight`, `glasses-glare-clarity`, `rainy-cinema-window-grade`, `monochrome-editorial-silver`, `ceramic-espresso-editorial`) 모두에 고유한 표준 기준 샘플 식별자(`referenceMedia.baseSampleId`)와 `kimi` `"prompt-architect"` 검증 기록을 수록한다.

## 안 하는 일 (Non-Goals)

- **U1.** 상용 호스팅 웹서비스 프론트엔드, 사용자 계정·인증, 결제·구독 과금, 운영 데이터베이스, 배포용 Terraform 코드는 이 공개 저장소에 구현하지 않는다.
- **U2.** 스레드·인스타그램 웹페이지를 직접 긁어 오는 수집기(크롤러)나 외부 모델 프로바이더 API 토큰을 사용해 실제 이미지를 생성·편집하는 네트워크 호출 코드는 넣지 않는다.
- **U3.** 초상권 동의가 확인되지 않은 실제 인물의 원본·보정 사진은 파일로 저장소에 커밋하거나 PR 첨부·외부 `https://` 참조 URL(`beforeAssetUrl`·`outputAssetUrl`)로 연결하지 않는다.

## 완료 조건 (Acceptance Criteria)

- **V1.** `@promptshelf/core` 단위 테스트가 구별 공용체 파싱, 슬러그·출처 URL·재배포 라이선스 검증, 인물보정 보존 잠금 강제 및 `renderPrompt` 출력 포함 여부, 템플릿 변수 양방향 일치·단일 패스 치환·비허용 값 거부, `toSkillMarkdown`의 YAML frontmatter 특수문자 이스케이프와 출처·보존 조건 출력을 검증해 모두 통과한다.
- **V2.** `@promptshelf/cloud-contract` 단위 테스트가 스레드·인스타그램 플랫폼별 정확 일치 호스트 허용, 사용자정보·비표준 포트·교차 도메인·프로토콜 위반 차단, 미리보기 작업 상태별 `contractVersion`·UTC 타임스탬프·상호배타 필드 검증, 동기화 배치의 커밋 SHA·`upserts`/`removedSlugs` 중복 차단을 검증해 모두 통과한다.
- **V3.** 발견 기반 카탈로그 검사(`pnpm validate:catalog`)가 시드 항목 11건을 통과시키고, 격리된 임시 디렉터리를 사용하는 자동화 테스트가 손상된 항목·파일명 불일치·중복 슬러그·비허용 이미지 파일 반입을 모두 실패로 잡아낸다.
- **V4.** 루트 전체 검사 4종(`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`)이 오류 0건으로 통과하고, R3에 명시된 모든 거버넌스·보안 파일(`LICENSE`, `CODE_OF_CONDUCT.md`, `AGENTS.md`, `README.md`, `docs/oss-and-cloud-boundary.md`, `pnpm-workspace.yaml`, `.gitleaks.toml`, `.github/SECURITY.md`, `.github/CONTRIBUTING.md`, `.github/CODEOWNERS`, `.github/dependabot.yml`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/config.yml`, `.github/ISSUE_TEMPLATE/bug_report.yml`, `.github/ISSUE_TEMPLATE/prompt_submission.yml`, `.github/workflows/ci.yml`)과 워크플로우 최소 권한·시크릿 스캔 설정이 테스트로 확인된다.
- **V5.** `@promptshelf/core` 및 `@promptshelf/cloud-contract` 단위 테스트가 `referenceMedia`·`modelRuns`(1~4건)의 외부 `https://` 자산 URL 정규화 및 `localhost`/루프백 차단, `modelLabel` 비공백 길이 제한, 4대 모델 계열(`chatgpt`·`gemini`·`grok`·`kimi`), 시각 트랙 대 `"prompt-architect"` 구별 공용체 상호배타 필드, 인물보정 `"image-generation"` 차단, 공정성 잠금(`firstPassConfirmed: true`, `noPostEditConfirmed: true`, `testedYearMonth` 형식, 동일 `modelFamily` 중복 차단, `baseSampleId` 교차 일치), `"agent-skill"` 비허용 키 차단, `applyModelRunToEntry` 병합 불변조건 검증, `parseModelRunSubmissionRequest` 검증, 시드 카탈로그 11건 전수 파싱 통과 및 프롬프트 시드 10건의 고유 `referenceMedia.baseSampleId`·`kimi` `"prompt-architect"` 기록 존재를 확인한다.

## 영향 범위 스캔

- **저장소 경계**: 신규 개인 오픈소스 저장소 루트 전체(`packages/core`, `packages/cloud-contract`, `catalog`, `scripts`, `tests`, `docs`, `.github`).
- **외부 시스템 영향**: 없음(원격 GitHub 게시, 외부 API 호출, 공유 인프라 변경 없음).
- **데이터·보안 경계**: 외부 JSON 입력은 모두 `unknown`에서 시작해 경계 파서를 통과해야 도메인 타입으로 승격되며, 추적 전 로컬 시크릿 파일은 `.gitignore`, 커밋·PR 시크릿 패턴은 `.gitleaks.toml` + CI 스캔, 실존 인물 사진·비허락 저작물은 카탈로그 검사기와 `CODEOWNERS` 리뷰로 방어한다.

## 축 매트릭스

| 관점 | 대상 | 규칙·불변조건 | 검증 수단 |
| --- | --- | --- | --- |
| 도메인 무결성 | `packages/core` | 인물보정 `preservationLocks` 필수 및 렌더 출력 포함, 변수 양방향 일치·단일 패스 치환, 안전한 YAML 직렬화 | `packages/core/tests/core.test.ts` |
| 공개·비공개 경계 | `packages/cloud-contract`, `docs/oss-and-cloud-boundary.md` | 클라이언트 계정 ID 미수신, 플랫폼별 정확 일치 호스트 검사, 삭제 포함 동기화 배치, 서버 측 인증·SSRF 책임 분리 | `packages/cloud-contract/tests/cloud-contract.test.ts` |
| 공급망·거버넌스 | `pnpm-workspace.yaml`, `.gitleaks.toml`, `.github/**` | `packageManager` 고정, `minimumReleaseAge: 4320`, `allowBuilds` 명시, CI 최소 권한 및 시크릿 스캔, `/catalog/` 소유자 리뷰 | `tests/governance-and-catalog.test.ts`, `pnpm install` |
| 카탈로그 발견성 | `catalog/entries/*.json`, `scripts/validate-catalog.ts` | 하드코딩 없이 디렉터리 스캔으로 양식·파일명 일치·중복 슬러그·비허용 파일 즉시 탐지 | `tests/governance-and-catalog.test.ts`, `pnpm validate:catalog` |
| 외부 참조 & 공정 비교 | `packages/core`, `packages/cloud-contract`, `catalog/entries/*.json` | 무사진 Git 유지 속 외부 `https://` 참조 허용, 4대 모델 중복 금지, `baseSampleId` 교차 일치 및 1차 무보정 플래그 강제 | `packages/core/tests/core.test.ts`, `packages/cloud-contract/tests/cloud-contract.test.ts` |

## 파일 실존 확인

아래 대상 경로의 실존을 확인했다.

- 루트 설정 및 정책 (실존 확인): `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `tsconfig.check.json`, `vitest.config.ts`, `.oxlintrc.json`, `.oxfmtrc.json`, `.gitleaks.toml`, `.gitignore`, `.gitattributes`, `LICENSE`, `CODE_OF_CONDUCT.md`, `AGENTS.md`, `README.md`
- GitHub 오픈소스 거버넌스 (실존 확인): `.github/CONTRIBUTING.md`, `.github/SECURITY.md`, `.github/CODEOWNERS`, `.github/dependabot.yml`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/config.yml`, `.github/ISSUE_TEMPLATE/bug_report.yml`, `.github/ISSUE_TEMPLATE/prompt_submission.yml`, `.github/workflows/ci.yml`
- 코어 패키지 (실존 확인, R5 확장 대상): `packages/core/package.json`, `packages/core/tsconfig.json`, `packages/core/src/index.ts`, `packages/core/tests/core.test.ts`
- 클라우드 계약 패키지 (실존 확인, R5 확장 대상): `packages/cloud-contract/package.json`, `packages/cloud-contract/tsconfig.json`, `packages/cloud-contract/src/index.ts`, `packages/cloud-contract/tests/cloud-contract.test.ts`
- 시드 카탈로그 및 검사: `catalog/entries/natural-skin-retouch.json`(실존), `catalog/entries/editorial-cafe-lighting.json`(실존), `catalog/entries/studio-profile-headshot.json`(실존), `catalog/entries/night-grain-color-fix.json`(실존), `catalog/entries/minimal-object-studio.json`(실존), `catalog/entries/portrait-retouch-skill.json`(실존), `catalog/entries/golden-hour-rooftop-relight.json`(신규), `catalog/entries/glasses-glare-clarity.json`(신규), `catalog/entries/rainy-cinema-window-grade.json`(신규), `catalog/entries/monochrome-editorial-silver.json`(신규), `catalog/entries/ceramic-espresso-editorial.json`(신규), `scripts/validate-catalog.ts`(실존), `tests/governance-and-catalog.test.ts`(실존)
- 문서 (실존 확인, R5 동기화 대상): `docs/README.md`, `docs/oss-and-cloud-boundary.md`, `docs/backlog/README.md`, `docs/adr/0001-open-core-and-hosted-boundary.md`, `docs/specs/2026-11-30-oss-core-and-hosted-boundary.md`, `docs/specs/2026-11-30-oss-core-and-hosted-boundary.easy.md`

## 인터페이스 계약 diff

신규 저장소이므로 전체 공개 인터페이스가 신규 추가(`+`)된다.

```ts
// packages/core/src/index.ts (+)
export type EntrySlug = string & { readonly __brand: "EntrySlug" };
export type YearMonthStamp = string & { readonly __brand: "YearMonthStamp" };
export type SocialPlatform = "threads" | "instagram";
export type BenchmarkModelFamily = "chatgpt" | "gemini" | "grok" | "kimi";
export type BenchmarkTrack = "image-edit" | "image-generation" | "prompt-architect";
export type BenchmarkSurface = "web-session" | "app-session";

export interface BenchmarkFairnessLock {
  readonly baseSampleId: EntrySlug;
  readonly firstPassConfirmed: true;
  readonly noPostEditConfirmed: true;
  readonly executionSurface: BenchmarkSurface;
  readonly testedYearMonth: YearMonthStamp;
}

export type ModelBenchmarkRun =
  | {
      readonly track: "image-edit";
      readonly modelFamily: BenchmarkModelFamily;
      readonly modelLabel: string;
      readonly outputAssetUrl: string;
      readonly fairness: BenchmarkFairnessLock;
    }
  | {
      readonly track: "image-generation";
      readonly modelFamily: BenchmarkModelFamily;
      readonly modelLabel: string;
      readonly outputAssetUrl: string;
      readonly fairness: BenchmarkFairnessLock;
    }
  | {
      readonly track: "prompt-architect";
      readonly modelFamily: BenchmarkModelFamily;
      readonly modelLabel: string;
      readonly structuredNotes: readonly [string, ...string[]];
      readonly fairness: BenchmarkFairnessLock;
    };

export type PortraitModelBenchmarkRun = Exclude<
  ModelBenchmarkRun,
  { readonly track: "image-generation" }
>;

export interface ExternalReferenceMedia {
  readonly baseSampleId: EntrySlug;
  readonly beforeAssetUrl?: string;
}

export type ParseResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

export interface TemplateVariable {
  readonly key: string;
  readonly label: string;
  readonly defaultValue?: string;
  readonly allowedValues?: readonly [string, ...string[]];
}

export type SourceAttribution =
  | {
      readonly authorHandle: string;
      readonly sourcePlatform: "threads" | "instagram";
      readonly sourceUrl: string;
      readonly spdxLicense: "MIT" | "CC0-1.0";
      readonly licenseNote: string;
    }
  | {
      readonly authorHandle: string;
      readonly sourcePlatform: "community";
      readonly sourceUrl?: string;
      readonly spdxLicense: "MIT" | "CC0-1.0";
      readonly licenseNote: string;
    };

export type CatalogEntry =
  | {
      readonly kind: "portrait-retouch";
      readonly slug: EntrySlug;
      readonly title: string;
      readonly summary: string;
      readonly targetModels: readonly [string, ...string[]];
      readonly template: string;
      readonly preservationLocks: readonly [string, ...string[]];
      readonly variables: readonly TemplateVariable[];
      readonly tags: readonly string[];
      readonly attribution: SourceAttribution;
      readonly referenceMedia?: ExternalReferenceMedia;
      readonly modelRuns?: readonly [PortraitModelBenchmarkRun, ...PortraitModelBenchmarkRun[]];
    }
  | {
      readonly kind: "general-prompt";
      readonly slug: EntrySlug;
      readonly title: string;
      readonly summary: string;
      readonly targetModels: readonly [string, ...string[]];
      readonly template: string;
      readonly variables: readonly TemplateVariable[];
      readonly tags: readonly string[];
      readonly attribution: SourceAttribution;
      readonly referenceMedia?: ExternalReferenceMedia;
      readonly modelRuns?: readonly [ModelBenchmarkRun, ...ModelBenchmarkRun[]];
    }
  | {
      readonly kind: "agent-skill";
      readonly slug: EntrySlug;
      readonly title: string;
      readonly summary: string;
      readonly instructions: string;
      readonly triggers: readonly [string, ...string[]];
      readonly tags: readonly string[];
      readonly attribution: SourceAttribution;
    };

export function validateSafeHttpsUrl(options: {
  readonly rawUrl: unknown;
  readonly fieldName: string;
  readonly allowedHosts?: ReadonlySet<string>;
  readonly requirePath?: boolean;
}): ParseResult<string>;
export function validatePlatformPostUrl(options: {
  readonly platform: SocialPlatform;
  readonly rawUrl: unknown;
  readonly fieldName: string;
}): ParseResult<string>;
export function parseEntrySlug(input: unknown): ParseResult<EntrySlug>;
export function parseYearMonthStamp(input: unknown): ParseResult<YearMonthStamp>;
export function parseModelBenchmarkRun(input: unknown): ParseResult<ModelBenchmarkRun>;
export function parseCatalogEntry(input: unknown): ParseResult<CatalogEntry>;
export function applyModelRunToEntry(options: {
  readonly entry: CatalogEntry;
  readonly run: ModelBenchmarkRun;
  readonly onExistingModel?: "replace" | "reject";
}): ParseResult<CatalogEntry>;
export function renderPrompt(options: {
  readonly entry: Extract<CatalogEntry, { readonly kind: "portrait-retouch" | "general-prompt" }>;
  readonly values?: Readonly<Record<string, string>>;
}): ParseResult<string>;
export function toSkillMarkdown(options: { readonly entry: CatalogEntry }): string;

// packages/cloud-contract/src/index.ts (+)
import type { CatalogEntry, EntrySlug, ModelBenchmarkRun, ParseResult } from "@promptshelf/core";

export const CONTRACT_VERSION = "2026-11-30" as const;

export interface SocialIngestRequest {
  readonly contractVersion: typeof CONTRACT_VERSION;
  readonly platform: "threads" | "instagram";
  readonly postUrl: string;
  readonly rightsConfirmed: true;
}

export interface ModelRunSubmissionRequest {
  readonly contractVersion: typeof CONTRACT_VERSION;
  readonly entrySlug: EntrySlug;
  readonly run: ModelBenchmarkRun;
  readonly rightsConfirmed: true;
}

export type PreviewJobState =
  | {
      readonly contractVersion: typeof CONTRACT_VERSION;
      readonly status: "queued";
      readonly jobId: string;
      readonly entrySlug: EntrySlug;
      readonly queuedAtIso: string;
    }
  | {
      readonly contractVersion: typeof CONTRACT_VERSION;
      readonly status: "running";
      readonly jobId: string;
      readonly entrySlug: EntrySlug;
      readonly startedAtIso: string;
    }
  | {
      readonly contractVersion: typeof CONTRACT_VERSION;
      readonly status: "succeeded";
      readonly jobId: string;
      readonly entrySlug: EntrySlug;
      readonly beforeAssetUrl: string;
      readonly afterAssetUrl: string;
      readonly completedAtIso: string;
    }
  | {
      readonly contractVersion: typeof CONTRACT_VERSION;
      readonly status: "failed";
      readonly jobId: string;
      readonly entrySlug: EntrySlug;
      readonly failureCode: "model_rejected" | "policy_blocked" | "upstream_timeout";
      readonly completedAtIso: string;
    };

export interface CatalogSyncBatch {
  readonly contractVersion: typeof CONTRACT_VERSION;
  readonly revision: string;
  readonly upserts: readonly CatalogEntry[];
  readonly removedSlugs: readonly EntrySlug[];
}

export function parseSocialIngestRequest(input: unknown): ParseResult<SocialIngestRequest>;
export function parseModelRunSubmissionRequest(
  input: unknown,
): ParseResult<ModelRunSubmissionRequest>;
export function parsePreviewJobState(input: unknown): ParseResult<PreviewJobState>;
export function parseCatalogSyncBatch(input: unknown): ParseResult<CatalogSyncBatch>;
```

## 검증 계획

1. **TDD Red 확인**: 구현 파일 작성 전 `packages/core/tests/core.test.ts`, `packages/cloud-contract/tests/cloud-contract.test.ts`, `tests/governance-and-catalog.test.ts`를 먼저 작성하고 `verify: pnpm test`가 실제로 실패함을 확인한다.
2. **구현 및 단위·통합 검증**: 코어, 클라우드 계약, 시드 카탈로그 검증기를 구현한 뒤 `verify: pnpm test`와 `verify: pnpm validate:catalog` 통과를 확인한다.
3. **전체 정적·빌드 검사**: `verify: pnpm typecheck`, `verify: pnpm lint`, `verify: pnpm build`가 모두 종료 코드 0으로 끝나는지 확인한다.
4. **독립 리뷰**: 명세 초안 병행 독립 리뷰 해소 확인 및 구현 코드 diff 병행 독립 리뷰를 수행한다.

## 독립 리뷰 결과

- **1차 병행 독립 리뷰 (`cross-review --both`: Claude + Codex)**
  - `겹침: 9/23` (원칙 리뷰어 없음)
  - 해소한 필수 결함:
    1. 인물보정 프롬프트 렌더 출력에 `preservationLocks`가 누락될 수 있던 문제 → `renderPrompt`가 `portrait-retouch` 출력 하단에 모든 보존 잠금 문구를 항상 포함하도록 명세·테스트에 고정.
    2. 소셜 URL 및 출처 URL 허용 정책 미정 → 플랫폼별 정확 일치 호스트 목록(`threads.net`/`threads.com` vs `instagram.com`), 사용자정보·비표준 포트 금지, 소셜 출처일 때 `sourceUrl` 필수로 고정하고 리다이렉트 SSRF는 비공개 서버 책임으로 명시.
    3. 클라이언트 본문의 `requestedByAccountId` 신원 위조 위험 → 계약에서 제거하고 비공개 서버가 인증 세션에서 주체를 결정하도록 변경.
    4. 템플릿 변수 불변조건 및 `toSkillMarkdown` 직렬화 공백 → 파싱 단계 양방향 변수 일치 검사, 단일 패스 치환, `EntrySlug` 정규식, `JSON.stringify` 기반 단일 행 YAML frontmatter(`name`/`description` 한정)로 고정.
    5. 제3자 프롬프트 재배포 라이선스 미구분 및 PR 실존 인물 사진 첨부 위험 → `spdxLicense: "MIT" | "CC0-1.0"` 필수화, PR 본문·첨부에서도 비동의 실존 인물 사진 업로드 금지.
    6. `PreviewJobState` 버전 누락·상호배타 필드 미검증 및 `CatalogSyncBatch` 삭제 불가 문제 → `PreviewJobState`에 `contractVersion` 및 반대 상태 필드 거부 규칙 추가, `CatalogSyncBatch`를 40자 커밋 해시 + `upserts`/`removedSlugs` 구조로 개편.
    7. 시크릿 스캔 미실행 및 R3·V4 정책 파일 목록 불일치 → `workflows/ci.yml`에 Gitleaks 실행 및 이미지 반입 차단 추가, `packageManager` 고정, `/catalog/` `CODEOWNERS` 추가, V4 검증 대상을 R3 전수로 일치화.
- **구현 코드 1차 병행 독립 리뷰 (`cross-review --both`: Claude + Codex)**
  - `겹침: 11/18` (원칙 리뷰어 없음)
  - 해소한 필수 결함:
    1. 변수명 `constructor` 입력 시 프로토타입 체인 조회로 예외가 발생하던 결함 → 모든 객체 조회를 `Object.hasOwn` 기반 `getOwn`과 평문 프로토타입 검증으로 통일하고 회귀 테스트 추가.
    2. 존재하지 않는 달력 날짜(`2026-02-31T00:00:00Z`)가 `Date.parse`를 통과하던 결함 → UTC 연·월·일·시·분·초·밀리초 역비교를 추가하고 회귀 테스트로 고정.
    3. URL 원문의 제어문자·개행·역슬래시 허용 및 비정규화 문자열 반환 결함 → 원문 제어문자·공백·역슬래시 즉시 거부 및 정규화된 `parsed.href` 반환으로 수정.
    4. `SKILL.md` 내보내기 시 `name` 비인용 직렬화, `general-prompt` 변수 안내 누락, 원시 제어문자 허용 결함 → `name` JSON 문자열 인용, 공통 변수 안내 헬퍼(`allowedValues` 포함), 파싱 단계 제어문자 차단으로 수정.
    5. 테스트 판별력 보강 및 도달 불가 코드 제거 → frontmatter 행 단위 정확 일치 검증, 선언 역순 단일 패스 치환 검증, V1·V2·V3·V4 세부 실패·비주석 정책 구조 단언 추가, `validate-catalog.ts`의 도달 불가 중복 슬러그 분기 제거.
- **구현 코드 targeted 재리뷰**
  - Claude 필수 결함 0건 통과; Codex가 지적한 퍼센트 인코딩 후 정규화 URL 길이(`<= 512`) 재파싱 멱등성 보장 및 `0000`~`0099`년 `setUTCFullYear` 처리를 반영하고 회귀 테스트 추가 후 재리뷰 필수 결함 0건 통과.
- **외부 HTTPS 참조 및 4대 모델 공정 비교 확장(R5·V5) 명세 1차 병행 독립 리뷰 (`cross-review --both`: Claude + Codex)**
  - `겹침: 5/13` (원칙 리뷰어 없음)
  - 해소한 필수 결함:
    1. `modelRuns` 상한(8건)과 모델 계열 중복 금지(4종) 간 불일치 → 상한을 1~4건으로 조정하고 `PortraitModelBenchmarkRun` 타입으로 인물보정 `"image-generation"` 제외를 컴파일 타임까지 확대.
    2. 단건 기여 요청(`ModelRunSubmissionRequest`) 단독으로는 항목 단위 불변조건을 검사할 수 없던 공백 → `@promptshelf/core`에 `applyModelRunToEntry` 병합 검증 함수를 추가하고 비공개 서버·수집기의 원자적 재검증 책임을 명시.
    3. 기준 명세와 쉬운 명세 간 V5 검증 범위 비대칭 → 기준 V5에 프롬프트 시드 5건의 `baseSampleId`·`kimi` 기록 존재 단언을 추가하고 쉬운 V5에 상호배타 필드·인물보정 `"image-generation"` 차단·`"agent-skill"` 비허용 키 차단·`testedYearMonth` 형식 검증을 복원.
    4. 외부 URL 초상권 경계(U3)·루프백 호스트 차단·자기 신고 플래그 설명 정밀화 → U3에 외부 `https://` 참조 URL 포함 명시, `validateSafeHttpsUrl`의 `localhost`·루프백 IP 차단 및 서버 측 SSRF 방어 책임 명시, `firstPassConfirmed`·`noPostEditConfirmed`가 자기 신고 확인값임을 R2와 동일한 수준으로 명시.
- **외부 HTTPS 참조 및 4대 모델 공정 비교 확장(R5·V5) 명세 2차 targeted 재리뷰 (`cross-review --both`)**
  - `겹침: 1/6` (필수 결함 `1/1` 양쪽 공통 지적: `ModelBenchmarkRun`의 `"image-edit" | "image-generation"` 단일 멤버 구조로 인해 `Exclude`가 분배되지 않던 타입 결함) → `"image-edit"`와 `"image-generation"`을 개별 공용체 멤버로 분리해 `PortraitModelBenchmarkRun` 컴파일 타임 제외가 실제로 동작하도록 수정.
- **외부 HTTPS 참조 및 4대 모델 공정 비교 확장(R5·V5) 명세 3차 targeted 재리뷰 (`cross-review --both`)**
  - `겹침: 0/0` — Claude 및 Codex 모두 필수 결함 0건으로 통과 확인.
- **외부 HTTPS 참조 및 4대 모델 공정 비교 확장(R5·V5) 구현 코드 1차 병행 독립 리뷰 (`cross-review --both`: Claude 필수 0건 통과, Codex 필수 2건 지적)**
  - `겹침: 2/7` (원칙 리뷰어 없음)
  - 해소한 필수 결함:
    1. `isForbiddenLocalOrLoopbackHost`의 `host.startsWith("127.")`·`ipv6.startsWith("::ffff:7f")` 과차단(`127.example.com`, `[::ffff:7f0:1]`) → 정규화된 IPv4 점 4옥텟(`127.x.y.z`) 및 IPv4-mapped IPv6 `127/8`(`::ffff:7fXX:YYYY`)만 차단하도록 정밀화하고 회귀 테스트 추가.
    2. V5 단위 테스트 단언 보강 → `applyModelRunToEntry` 기본 `"replace"` 제자리 교체·`referenceMedia` 자동 보강·`baseSampleId` 불일치 거부·4건 허용/5건 거부·`structuredNotes` 13건 거부·`agent-skill` `modelRuns` 거부 단언을 명시적으로 추가하고 `docs/oss-and-cloud-boundary.md`의 소셜 정확 일치 호스트 설명을 복원.
- **외부 HTTPS 참조 및 4대 모델 공정 비교 확장(R5·V5) 구현 코드 2차 targeted 재리뷰 (`cross-review --by codex`)**
  - 필수 결함 0건, 직접 회귀 0건으로 통과 확인.
- **시드 카탈로그 11건(프롬프트 10 + 스킬 1) 확장(R4·R5·V3·V5) 병행 독립 리뷰 (`cross-review --both`: Claude + Codex)**
  - `겹침: 0/1` (원칙 리뷰어 없음)
  - Claude 및 Codex 양쪽 모두 필수 결함 0건 통과(Claude 선택 의견 1건: 향후 프롬프트 시드 추가 시 `tests/governance-and-catalog.test.ts`의 목록을 디렉터리 스캔 기반으로 전환 가능 — 현재 스펙 충족 확인 후 통과 즉시 종료).
