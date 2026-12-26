---
doc_role: "canonical spec"
doc_status: "approved"
artifact_profile: spec-review
source_of_truth: "docs/specs/2026-12-10-ai-ready-core-and-pack.md"
related_specs:
  - "docs/specs/2026-12-10-ai-ready-core-and-pack.easy.md"
  - "docs/specs/2026-11-30-oss-core-and-hosted-boundary.md"
related_plans: []
last_verified: 2026-12-10
ready_for_build_cycle: true
category: refactor
---

# PromptShelf 코어: AI 준비 구조 정리 · 코어 파일 분할 · 묶음 파일 검사

## 목적과 배경

코딩 에이전트가 이 저장소에서 일할 때 어디를 봐야 하는지, 무엇을 바꾸면 어디가 흔들리는지 찾기 어렵다. `ai-readiness-cartography` 루브릭 v2.1(외부 스킬 `jha0313/skills_repo` 커밋 `7047d5e`, 명령 `python3.13 -I scripts/score.py <저장소>`)로 2026-12-10에 커밋 `26d9069`을 잰 점수는 **29/100 · AI-Hostile**이다(A 0, B 11, C 4, D 2, E 12, F 0, G 0). 모듈별 안내 파일이 없고, 의존성 그림이 없고, 안내 경로를 검사하는 장치가 없다. `packages/core/src/index.ts`는 한 파일에 1,220줄이라 한 기능을 고치려 해도 전체를 읽어야 한다.

호스팅 쪽 비공개 저장소는 이 저장소의 패키지를 `pnpm pack` 묶음 파일로 가져간다. 그래서 이 저장소는 묶음 안에 필요한 파일만 들어가고 `workspace:` 표기가 남지 않았는지 검사하고, `@promptshelf/cloud-contract`가 core를 어떤 버전으로 적는지 출력해 소비자가 그 이름을 자기 core 묶음으로 바꿔 가리키게 한다. 묶음을 어느 커밋에서 만들었는지는 소비자 쪽 기록이 남긴다(ADR 0001의 "불변 리비전 값 고정" 원칙).

이 작업은 동작을 바꾸지 않는다. 공개 API, 카탈로그 내용, 와이어 계약은 그대로다.

## Requirements

| 번호 | 요구사항 |
| --- | --- |
| R1 | `packages/core/src/index.ts`를 책임별 파일로 나누고 공개 API는 그대로 둔다 |
| R2 | 두 패키지의 `pnpm pack` 묶음 내용과 의존성 표기를 검사한다 |
| R3 | 저장소를 AI 준비 구조로 정리한다 |

### R1. 코어 파일 분할

- `packages/core/src/index.ts`(1,220줄)를 책임별 파일로 나눈다. 큰 책임(카탈로그 파싱)은 하위 책임(공통 파서·URL 검증, 벤치마크·참조 미디어, 출처·변수 슬롯, 항목 조립 등)으로 더 나눌 수 있다. 각 파일은 500줄 이하다. 실제 경계는 구현 중 코드를 읽고 정하되, 같은 함수를 두 파일에 두지 않는다.
- 여러 파일이 같이 쓰는 내부 도움 함수(`isPlainRecord`, `getOwn`, `ensureAllowedKeys`, `parseSingleLineString` 등)는 `packages/core/src/internal/`에 두고 공개하지 않는다.
- 파일 사이 import는 한 방향이다. 순환 import는 두지 않는다.
- 파일 사이 import는 `./x.ts`처럼 `.ts` 확장자를 쓰고 `packages/core/tsconfig.json`에 `rewriteRelativeImportExtensions: true`를 켠다. `scripts/validate-catalog.ts`가 Node 타입 제거로 `src/index.ts`를 직접 읽기 때문이다. 설치된 TypeScript 7이 이 옵션을 지원하지 않으면 구현을 멈추고 보고한다.
- `index.ts`는 이름을 하나씩 적어 다시 내보낸다(`export { a } from "./x.ts"`, `export type { T } from "./x.ts"`). `export *`는 쓰지 않는다.
- 분할 전에 세 시험 파일을 먼저 만든다.
  - `packages/core/tests/export-surface.test.ts`: `import * as core from "@promptshelf/core"`(vitest가 `src`로 연결)의 실행 시 이름 목록을 정렬해 고정한다.
  - `packages/core/tests/public-types.ts`: 분할 전 `index.ts`가 내보내는 모든 타입·인터페이스 이름을 `export type { A, B, … } from "../src/index.ts"`로 다시 내보낸다. `tsconfig.check.json`이 이 파일을 포함하므로 하나라도 빠지면 `pnpm typecheck`가 실패한다. 새로 늘어난 공개 타입은 `index.ts` diff에서 확인한다(이름을 적어 다시 내보내므로 diff에 그대로 보인다).
  - `packages/core/tests/module-structure.test.ts`: 상대 import 그래프에 순환이 없는지(처음부터 켬), `packages/core/src/**/*.ts` 파일마다 500줄 이하인지(마지막 분할 커밋에서 켬) 확인한다. 새 의존성은 더하지 않는다.
  - 내보내기 이름 기대 목록은 `packages/core/tests/export-surface.expected.ts`에 두고, `export-surface.test.ts`와 `scripts/check-pack.ts`가 함께 import한다.
- `packages/core/tests/core.test.ts`(720줄)는 같은 책임 단위로 나눈다. 시험 입력·기대값은 바꾸지 않는다. 분할 전후 `pnpm exec vitest list packages/core --json`의 시험 이름에서 파일 부분을 뺀 `describe > it` 이름을 정렬한 집합과 개수가 같아야 한다(새로 더한 `export-surface`·`module-structure` 시험은 비교에서 뺀다).
- 책임 하나를 옮길 때마다 커밋을 나눈다. 아직 켜지지 않은 500줄 단언을 뺀 시험이 하나라도 실패하면 그 커밋을 되돌린다.

### R2. 묶음 파일 검사

- `scripts/check-pack.ts`(`pnpm check:pack`)는 두 패키지를 `tsc -b --force`로 다시 빌드한 뒤, 임시 폴더에 `pnpm pack --pack-destination <임시폴더>`하고 `tar -tzf`로 파일 목록을, `tar -xzOf <tgz> package/package.json`으로 묶음 안 `package.json`을 읽는다. 목록의 `package/` 접두어는 떼고 판정한다. 새 의존성은 더하지 않는다.
- 허용 파일: `package.json`, `dist/` 아래 파일, `README*`, `LICENSE*`. 그 밖의 파일(`src/`, `tests/`, `tsconfig*.json`, `*.tsbuildinfo` 등)이 있으면 실패하고 그 파일 목록을 출력한다.
- 필수 파일: 묶음 안 `package.json`의 `exports`가 가리키는 파일(`dist/index.js`, `dist/index.d.ts`)이 모두 있어야 한다. 없으면 실패한다.
- 묶음 안 `package.json`에 `workspace:` 문자열이 남아 있으면 실패한다. `@promptshelf/cloud-contract` 묶음이 `@promptshelf/core`를 어떤 버전으로 적는지 출력한다(소비자는 이 이름을 자기 묶음 파일로 바꿔 가리켜야 한다).
- 판정 로직은 "파일 목록·`package.json` → 판정" 순수 함수로 내보내고, `tests/check-pack.test.ts`가 임시 폴더 없이 그 함수를 시험한다(허용 목록 통과, `src/` 포함 시 실패, `exports` 대상 누락 시 실패, `workspace:` 잔재 시 실패).
- [기여 안내](../../.github/CONTRIBUTING.md#checks-before-opening-a-pr)에서 빌드 뒤에 `pnpm check:pack`을 둔다. `check:pack`은 끝에서 `packages/core/dist/index.js`를 Node로 불러 실행 시 내보내기 이름 목록이 `export-surface.expected.ts`의 목록과 같은지도 확인한다(`.ts` import 경로 바꾸기가 `dist`에서 실제로 풀리는지 확인).
- 두 검사 스크립트는 `import.meta.url`로 직접 실행될 때만 본문(빌드·pack·파일 읽기)을 돌린다(`scripts/validate-catalog.ts`와 같은 방식). 시험이 import할 때는 판정 함수만 쓴다.

### R3. AI 준비 구조

- **모듈 안내 파일**: `packages/core/`, `packages/cloud-contract/`, `catalog/`, `scripts/`, `tests/` 각각에 `AGENTS.md`를 둔다. 각 파일은 10~80줄이고 제목 `## Purpose`(맡는 일), `## Common changes`(흔한 수정 방법과 명령), `## Gotchas`(실패를 부르는 숨은 규칙), `## Depends on`(다른 모듈과의 의존)을 가지며, 결정 기록 링크를 하나 이상 담는다. 같은 뜻을 두 곳에 쓰지 않고 상대 링크로 가리킨다(예: 출처 표기 규칙은 루트 `AGENTS.md`에만 두고 `catalog/AGENTS.md`는 링크한다). 모듈 안내에는 그 모듈에 해당하는 명령만 적고 전체 검증 명령 목록은 링크한다.
- 다섯 모듈 `AGENTS.md`와 `ARCHITECTURE.md`는 `tests/governance-and-catalog.test.ts`의 필수 파일 목록에 더해, 하나라도 지우면 시험이 실패한다.
- **루트 `AGENTS.md`**(지금 62줄): 저장소 구조 나무 그림을 지우고 하위 안내 파일로 가리킨다. 80줄 이하를 유지하고 결정 기록 링크를 하나 이상 둔다. `check:context`는 루트 파일에도 80줄 이하와 결정 기록 링크 규칙을 적용한다(네 제목 규칙은 모듈 파일에만).
- **검증 명령의 한 곳**: 검증 명령 목록은 `.github/CONTRIBUTING.md`에만 둔다. 루트 `AGENTS.md` §4, `README.md`, `.github/pull_request_template.md`는 그 절로 링크한다. 목록은 V2의 8개 명령이다.
- **`CLAUDE.md` 없음**: 2026-12-10 확인 — Claude Code 2.1.340은 `CLAUDE.md`가 없는 저장소에서 루트 `AGENTS.md`를 읽었다(빈 저장소에 `AGENTS.md`만 두고 `claude -p`로 그 파일에만 있는 낱말을 물어 확인). Codex·omp는 `AGENTS.md`를 기본으로 읽는다. 그래서 `CLAUDE.md`를 만들지 않는다.
- **구조 그림**: `ARCHITECTURE.md`에 패키지·카탈로그·스크립트 관계와 데이터 흐름을 mermaid 그림으로 그린다.
- **결정 기록**: `docs/adr/0002-agent-ready-layout.md`에 모듈 안내 파일·분할 기준·경로 검사·묶음 검사를 고른 이유를 남긴다.
- **훅**: `husky`를 devDependency로 더한다(`minimumReleaseAge: 4320`을 지키는 버전, `allowBuilds`는 바꾸지 않는다). `pre-commit`은 `pnpm format:check && pnpm lint`, `pre-push`는 `pnpm check:context && pnpm test`.
- **안내 경로 검사**: `scripts/check-context-paths.ts`(`pnpm check:context`)는 `git ls-files --cached --others --exclude-standard`로 찾은 모든 `AGENTS.md`·`ARCHITECTURE.md`·`docs/adr/*.md`를 읽는다(커밋 전 새 파일 포함). 검사 대상 목록을 코드에 적지 않는다.
  - 마크다운 링크 대상(`http(s)://`·`#`만인 링크 제외)은 `#…` 부분을 떼고 그 문서 폴더를 기준으로 해석한다.
  - 백틱 안 토큰은 `/`를 포함하고 첫 마디가 저장소 최상위 폴더 이름과 같을 때만 저장소 기준 경로로 본다. `*`가 있으면 glob으로 보고 일치하는 파일이 하나 이상이면 통과다.
  - 모듈 `AGENTS.md`(루트 제외)는 10~80줄이고 위 네 제목과 결정 기록 링크 하나 이상을 가져야 한다.
  - 예외는 문서 안에 `<!-- context-path-ignore: <경로> · <사유> -->`로 적는다. 사유가 비면 실패한다.
  - 판정 함수를 내보내고 `tests/check-context-paths.test.ts`가 임시 폴더 픽스처로 통과·실패(틀린 링크, 틀린 백틱 경로, 사유 없는 예외, 80줄 초과, 제목 누락, 모듈의 결정 기록 링크 누락, 루트의 결정 기록 링크 누락)를 시험한다.
- **로컬 검사**: [로컬 검사 명세](2026-12-21-local-checks-without-github-ci.md)에 따라 `check:context`는 테스트 전, `check:pack`은 빌드 뒤에 실행한다. `tests/governance-and-catalog.test.ts`는 `.husky/pre-commit`·`.husky/pre-push`의 존재를 확인한다.
- **문서 목록**: `docs/README.md`의 문서 목록에 새 명세·ADR·`ARCHITECTURE.md`를 더한다.
- **재채점 기록**: 구현이 끝난 커밋에서 루브릭 v2.1을 한 번 실행하고, 그 첫 실행의 총점·등급·A~G 점수를 루브릭 버전·스킬 커밋·저장소 커밋·명령과 함께 「검증 기록」에 그대로 적는다. 목표는 75점 이상이다. 미달이면 미달로 적고, 점수를 맞추려고 파일을 고쳐 다시 재지 않는다. 공개 저장소라 채점 JSON·HTML 파일은 커밋하지 않는다.

## 안 하는 일

| 번호 | 내용 |
| --- | --- |
| U1 | `@promptshelf/*`를 npm에 게시하지 않는다 |
| U2 | 카탈로그 항목 내용과 와이어 계약을 바꾸지 않는다 |
| U3 | 공개 API(내보내는 이름·타입·동작)를 바꾸지 않는다 |
| U4 | 원격 푸시를 하지 않는다 |
| U5 | `CLAUDE.md`, `evals/` 폴더를 만들지 않는다 |

## 끝나면

| 번호 | 완료 조건 |
| --- | --- |
| V1 | 분할 전후 실행 시 내보내기 이름 목록이 같고, 분할 전 공개 타입이 모두 남아 있고(늘어난 것은 `index.ts` diff로 확인), `vitest list packages/core`의 `describe > it` 이름 집합·개수가 같고, `module-structure.test.ts`가 500줄 이하와 순환 없음을 확인한다 |
| V2 | `pnpm typecheck`·`lint`·`format:check`·`check:context`·`test`·`build`·`validate:catalog`·`check:pack`이 오류 0건이다 |
| V3 | `tests/check-pack.test.ts`가 허용 목록 통과, `src/` 포함 실패(파일 목록 출력), `exports` 대상 누락 실패, `workspace:` 잔재 실패를 확인하고, 실제 `pnpm check:pack`이 두 묶음을 통과시킨다 |
| V4 | `tests/check-context-paths.test.ts`가 일곱 가지 실패(틀린 링크, 틀린 백틱 경로, 사유 없는 예외, 80줄 초과, 제목 누락, 모듈·루트의 결정 기록 링크 누락)와 통과를 확인하고, 실제 저장소에서 `pnpm check:context`가 통과한다 |
| V5 | `sh .husky/pre-commit`·`sh .husky/pre-push`를 직접 실행해 통과하고, 안내 경로 하나를 틀리게 바꾸면 `pre-push`가 0이 아닌 값으로 끝난다. 거버넌스 시험이 훅 파일의 존재를 확인한다 |
| V6 | 「검증 기록」에 재채점 첫 실행 결과(총점·등급·A~G·루브릭 버전·스킬 커밋·저장소 커밋·명령)가 있다 |

## 영향 범위 스캔

- 이 저장소: `packages/core/src/`, `packages/core/tests/`, `packages/core/tsconfig.json`, `package.json`, `pnpm-lock.yaml`, `.github/CONTRIBUTING.md`, `.github/pull_request_template.md`, `README.md`, `AGENTS.md`, `docs/README.md`, `tests/governance-and-catalog.test.ts`, 새 안내·검사·시험 파일.
- 소비자(비공개 호스팅 저장소): 이 작업이 끝난 커밋으로 묶음 파일을 만든다. 공개 API가 같으므로 소비자 코드는 바뀌지 않는다. 다만 `@promptshelf/cloud-contract` 묶음이 `@promptshelf/core`를 레지스트리 버전(`0.1.0`)으로 적으므로, 소비자는 그 이름을 자기 core 묶음 파일로 바꿔 가리켜야 한다.
- 외부: 없음. 원격 푸시 없음.

## 축 매트릭스

| 관점 | 대상 | 규칙·불변조건 | 검증 수단 |
| --- | --- | --- | --- |
| 공개 API | `packages/core/src/*`, `packages/core/tests/{export-surface.test,public-types,module-structure.test}.ts` | 이름·타입·동작 불변, 이름 적어 다시 내보내기, 500줄, 순환 없음 | `pnpm test`, `pnpm typecheck`, `vitest list packages/core` 비교 |
| 묶음 | `scripts/check-pack.ts`, `packages/*/package.json` | 허용 파일만, `workspace:` 없음 | `tests/check-pack.test.ts`, `pnpm check:pack` |
| AI 준비 | `**/AGENTS.md`, `ARCHITECTURE.md`, `docs/adr/0002-agent-ready-layout.md`, `.husky/`, `scripts/check-context-paths.ts` | 경로 정확, 10~80줄, 네 제목, 발견 기반 검사 | `tests/check-context-paths.test.ts`, `pnpm check:context`, 재채점 |

## 파일 실존 확인

2026-12-10에 `ls`로 확인했다. `(신규)`는 이번에 만드는 파일이다.

- 있음: `packages/core/src/index.ts`, `packages/core/tests/core.test.ts`, `packages/core/package.json`, `packages/core/tsconfig.json`, `packages/cloud-contract/src/index.ts`, `packages/cloud-contract/tests/cloud-contract.test.ts`, `packages/cloud-contract/package.json`, `scripts/validate-catalog.ts`, `tests/governance-and-catalog.test.ts`, `catalog/entries/`, `.github/workflows/ci.yml`, `.github/CODEOWNERS`, `.github/pull_request_template.md`, `.github/CONTRIBUTING.md`, `README.md`, `docs/README.md`, `docs/oss-and-cloud-boundary.md`, `docs/adr/0001-open-core-and-hosted-boundary.md`, `AGENTS.md`, `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `tsconfig.check.json`, `vitest.config.ts`
- 신규: `packages/core/src/<책임별 파일>.ts`, `packages/core/src/internal/<도움 함수>.ts`, `packages/core/tests/export-surface.test.ts`, `packages/core/tests/export-surface.expected.ts`, `packages/core/tests/public-types.ts`, `packages/core/tests/module-structure.test.ts`, `packages/core/tests/<책임별 시험>.test.ts`, `scripts/check-pack.ts`, `scripts/check-context-paths.ts`, `tests/check-pack.test.ts`, `tests/check-context-paths.test.ts`, `ARCHITECTURE.md`, `docs/adr/0002-agent-ready-layout.md`, `.husky/pre-commit`, `.husky/pre-push`, `packages/core/AGENTS.md`, `packages/cloud-contract/AGENTS.md`, `catalog/AGENTS.md`, `scripts/AGENTS.md`, `tests/AGENTS.md`

## 인터페이스 계약 diff

```ts
// packages/core/src/index.ts — 바뀜: 본문 없이 이름을 적어 다시 내보내기만
export { parseCatalogEntry /* , ... */ } from "./catalog-entry.ts";
export { renderPrompt /* , ... */ } from "./prompt-render.ts";
export { toSkillMarkdown } from "./skill-markdown.ts";
export type { CatalogEntry, ParseResult /* , ... */ } from "./types.ts";
// internal/ 아래 도움 함수는 다시 내보내지 않는다
// 내보내는 이름·타입 집합은 분할 전과 같다 (export-surface.test.ts, public-types.ts)

// packages/core/tsconfig.json — 추가
"rewriteRelativeImportExtensions": true

// scripts/check-pack.ts — 신규 순수 함수
export function judgePackContents(input: {
  readonly files: readonly string[];
  readonly packageJson: Readonly<Record<string, unknown>>;
}): { readonly ok: true } | { readonly ok: false; readonly reasons: readonly string[] };

// scripts/check-context-paths.ts — 신규 판정 함수 (임시 폴더 픽스처로 시험)
export function checkContextDocs(repoRoot: string, docs: readonly string[]):
  readonly { readonly doc: string; readonly problem: string }[];

// package.json — 추가
"scripts": {
  "check:pack": "node scripts/check-pack.ts",
  "check:context": "node scripts/check-context-paths.ts",
  "prepare": "husky"
},
"devDependencies": { "husky": "^9.1.7" }
```

파일 이름은 예시다. 실제 이름은 구현 중 책임 경계를 읽고 정한다.

## 검증 계획

| 단계 | 명령 | 통과 기준 |
| --- | --- | --- |
| 분할 전 고정 | 세 시험 파일 작성(500줄 단언은 아직 끔), `pnpm exec vitest list packages/core --json > /tmp/core-tests-before.json` | V1 준비 |
| 전체 검사 | `pnpm typecheck && pnpm lint && pnpm format:check && pnpm check:context && pnpm test && pnpm build && pnpm validate:catalog && pnpm check:pack` | V1, V2 |
| 시험 목록 비교 | `pnpm exec vitest list packages/core --json`의 이름에서 파일 부분을 뗀 집합을 분할 전 목록과 비교 | V1 |
| 훅 | `sh .husky/pre-commit && sh .husky/pre-push`, 경로 하나를 틀리게 바꿔 `sh .husky/pre-push` 실패 확인 후 되돌림 | V5 |
| 재채점 | `skills_repo`를 커밋 `7047d5e`로 받은 뒤 `python3.13 -I <체크아웃>/ai-readiness-cartography/scripts/score.py .` | V6 |

## 독립 리뷰 결과

- 1차(2026-12-10, 문서): Claude(`cross-review --by claude`, high) 20건, Codex(`cross-review --by codex`, high) 19건. 반영한 필수 결함: import 확장자와 `validate:catalog`(R1), 500줄과 책임 경계 충돌(R1), `export *` 누출(R1), 내보내기 시험의 `dist` 의존(R1), 타입 표면 검사(R1·V1), V가 수치 조건을 덮지 못함(V1·V4·V5), 새 검사 스크립트 시험 없음(R2·R3), 경로 추출 규칙 미정(R3), 검증 명령 목록 위치(R3), 재채점 정직성(R3·V6), husky 의존성·훅 검증(R3·V5), 묶음 안 `workspace:` 의존(R2·영향 범위). 반영한 선택 개선: 루트 줄 수 전제, 두 파일 불일치, README·LICENSE 허용, 비공개 명세 경로 제거, 순환 import 금지, 시험 목록 비교, 되돌리기, 옛 `dist` 잔재. 기각: tsbuildinfo 혼입, CI 단계 추가가 governance 시험을 깬다, `catalog/AGENTS.md`가 카탈로그 검사를 깬다, husky가 `allowBuilds`를 어긴다(양쪽 모두 기각 판정).
- `겹침: 14/24` (같은 원인으로 셈. 두 도구 모두 낸 것: 확장자, `dist` 의존, 타입 표면, 스크립트 시험, 경로 규칙, V 범위, 명령 목록, 재채점, husky, 루트 줄 수, `export *`, 비공개 경로, 시험 목록 비교, 묶음 의존 표기. Claude만: 500줄 경계, 두 파일 불일치, tar 읽기 방법, ADR 0001 커밋 기록, 순환 import, oxfmt 처리. Codex만: 옛 `dist` 잔재, 쉬운 파일 예시의 중복 규칙, `check:pack` 빌드 순서, 되돌리기)
- 2차(targeted, 같은 날): Claude 11건(필수 3), Codex 12건(필수 2). 반영한 필수 결함: 시험 목록 비교 범위(`vitest list packages/core --json`, 경로 접두어 제거), 500줄·순환 검사 수단(`module-structure.test.ts`), 빈 묶음 통과(`tsc -b --force`, `exports` 대상 필수), 목적 문구와 검사 범위 불일치(`workspace:` 검사 + 버전 출력으로 통일). 반영한 선택 개선: `export type … from` 형태, 늘어난 타입은 diff로 확인, `dist` 실제 import 확인, 직접 실행 조건, 필수 파일 목록 시험, 커밋 전 새 파일 발견, 모듈 안내의 명령 범위, 링크 `#` 처리, 판정 함수 이름, 기준선 스킬 커밋, 루트 80줄·결정 기록 링크 검사, 쉬운 파일 표 문구, 루트 줄 수(62줄).
- 2차 `겹침: 4/19` (두 도구 모두: 시험 목록 비교, 500줄·순환 검사 수단, 빈 묶음 통과, 목적 문구와 검사 범위)
- 3차(targeted, 2026-12-10): Claude 7건(필수 1), Codex 6건(필수 1). 반영한 필수 결함: 분할 중간 커밋에서 500줄 단언이 실패해 되돌리기 규칙과 부딪치던 문제(줄 수 단언은 마지막 분할 커밋에서 켜고, 되돌리기 조건에서 뺌). 반영한 선택 개선: "세 시험 파일"과 신규 목록, 분할 전 목록도 `--json`, V4 실패 사례 일곱 가지(모듈 결정 기록 링크 포함)와 쉬운 파일 V4, 기대 이름 목록 공용 파일(`export-surface.expected.ts`), 재채점 명령을 기준선과 같은 커밋·인터프리터로.
- 3차 `겹침: 5/8` (두 도구 모두: 500줄 단언과 되돌리기 충돌, 시험 개수와 신규 목록, `--json` 기준 목록, V4 실패 사례 수, 기대 목록 공유 방식)
- 구현 1차(2026-12-10, 코드 diff `41c1f9a..a7fe735`): Codex(`cross-review --by codex`, high)는 필수 0건, 선택·기록 8건, 기각 5건이다(맞춤 프롬프트 파일이 실행보다 늦게 써져 기본 리뷰 프롬프트로 전체 diff를 봤다). 원칙 리뷰어(`reviewer` 서브에이전트, `code-quality.md`·`tdd.md` 「피할 테스트」 기준)는 4건, 필수 2건이다. 반영한 필수 결함: `ARCHITECTURE.md`가 검증 명령을 다시 나열함(R3 "목록은 `.github/CONTRIBUTING.md`에만"), `module-structure.test.ts`가 끝 줄바꿈 때문에 줄 수를 1 많게 셈(500줄 규칙). 수정 커밋 `7850888`. 반영하지 않은 선택 개선: `check:pack`의 core 의존 없음 실패, 같은 파일 안 ADR 정규식 두 곳, 낡은 `dist` 파일 허용, 기대 목록의 시험 폴더 위치, 저장소 밖 링크 해석, 변경 분량, 모듈 사이 공유 `/g` 정규식, `.d.ts`의 `./x.ts` import, 코드 블록 안 결정 기록 링크, `pre-commit`의 작업 트리 기준 검사.
- 구현 `겹침: 0/12` (같은 원인 없음)
- 구현 2차(targeted, 같은 날): 원칙 리뷰어만 두 수정을 확인했다. PASS(500줄 경계값 500 통과·501 실패 확인, `check:context` 통과).

## 검증 기록

2026-12-10, Node 24.11.0 · pnpm 11.0.4 · TypeScript 7.0.2 · vitest 5.1.2에서 실행했다. TypeScript 7.0.2가 `rewriteRelativeImportExtensions`를 지원해 구현을 멈추지 않았다.

- **V1 (코어 분할)**:
  - 내보내기 이름: 분할 전후 같다. `packages/core/tests/export-surface.test.ts`가 아홉 이름(`applyModelRunToEntry`, `parseCatalogEntry`, `parseEntrySlug`, `parseModelBenchmarkRun`, `parseYearMonthStamp`, `renderPrompt`, `toSkillMarkdown`, `validatePlatformPostUrl`, `validateSafeHttpsUrl`)을 고정하고 통과한다.
  - 공개 타입: 분할 전 `index.ts`의 `export type`·`export interface` 열네 이름을 뽑아 분할 후 `index.ts`의 `export type { … } from "./types.ts"` 목록과 정렬 비교해 같았다(늘어난 타입 없음). `public-types.ts`가 같은 열네 이름을 `pnpm typecheck`에서 확인한다.
  - 시험 목록: 분할 전 `pnpm exec vitest list packages/core --json`(`core.test.ts` 여섯 시험 + 새 시험)과 분할 후 목록에서 새 `export-surface`·`module-structure` 시험을 뺀 `describe > it` 이름을 정렬해 비교하니 여섯 개가 모두 같았다. 분할 후 전체 목록은 아홉 개(여섯 + 내보내기 1 + 구조 2)다.
  - 줄 수와 순환: `module-structure.test.ts`가 순환 import 없음과 500줄 이하를 확인하고 통과한다(순환 검사는 임시 순환을 넣어 실패함을 확인한 뒤 되돌렸다). 분할 후 줄 수는 아래와 같다.

| 파일 | 줄 수 | 파일 | 줄 수 |
| --- | --- | --- | --- |
| `types.ts` | 114 | `prompt-render.ts` | 64 |
| `internal/guards.ts` | 26 | `skill-markdown.ts` | 91 |
| `internal/text-fields.ts` | 93 | `apply-model-run.ts` | 50 |
| `url-validation.ts` | 116 | `catalog-entry.ts` | 244 |
| `identifiers.ts` | 27 | `benchmark.ts` | 253 |
| `attribution.ts` | 98 | `template-variables.ts` | 99 |
| `index.ts` | 23 | | |

- **V2 (전체 검사)**: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm check:context && pnpm test && pnpm build && pnpm validate:catalog && pnpm check:pack`가 종료 코드 0이다. `check:context`는 문서 9개 통과, `test`는 12개 파일·33개 시험 통과, `validate:catalog`는 항목 11개 통과다. `pnpm install --frozen-lockfile`도 통과한다. `husky`(9.1.7)만 devDependency로 더했고 `pnpm-workspace.yaml`은 바꾸지 않았다.
- **V3 (묶음 검사)**: `tests/check-pack.test.ts`가 허용 목록 통과, `src/`·`tests/`·`tsconfig`·`tsbuildinfo` 포함 실패(목록 출력), `exports` 대상 누락 실패, `exports` 없음 실패, `workspace:` 잔재 실패와 core 의존 버전 읽기를 확인한다. 실제 `pnpm check:pack`은 core 묶음 54개 파일, cloud-contract 묶음 6개 파일이 허용 목록 안이며 `@promptshelf/cloud-contract` 묶음이 `@promptshelf/core`를 `"0.1.0"`으로 적는다고 출력하고, `dist/index.js`의 내보내기 이름이 기대 목록과 같다고 확인한다. `packages/core/package.json`의 `files`에 `src`를 임시로 더하면 `src/` 파일 열세 개를 나열하며 종료 코드 1로 실패함을 확인한 뒤 되돌렸다.
- **V4 (안내 경로 검사)**: `tests/check-context-paths.test.ts`가 임시 폴더 픽스처로 통과(링크·백틱 경로·glob·`#` 링크·코드 블록)와 일곱 실패(틀린 링크, 틀린 백틱 경로와 일치 없는 glob, 사유 없는 예외, 80줄 초과(루트·모듈), 제목 누락, 모듈의 결정 기록 링크 누락, 루트의 결정 기록 링크 누락)에 더해 10줄 미만 모듈 안내 실패를 확인한다. 실제 저장소의 `pnpm check:context`는 통과한다.
- **V5 (훅)**: `sh .husky/pre-commit && sh .husky/pre-push`가 종료 코드 0이다. `catalog/AGENTS.md`의 링크 하나를 틀리게 바꾸자 `sh .husky/pre-push`가 `broken link "entriez"`를 출력하고 종료 코드 1로 끝났고, 되돌린 뒤 다시 0이다. `tests/governance-and-catalog.test.ts`가 다섯 모듈 `AGENTS.md`·`ARCHITECTURE.md`·훅 두 파일의 존재와 CI의 `check:context`(test 앞)·`check:pack`(build 뒤) 단계를 확인한다.
- **관찰**: `rewriteRelativeImportExtensions`는 `dist/*.js`의 상대 import를 `.js`로 바꾸지만 `dist/*.d.ts`의 상대 import는 `./x.ts`로 남는다. 묶음 파일만 가진 임시 소비 프로젝트(`module: NodeNext`, `skipLibCheck` 꺼짐)에서 타입이 정상 해석되고 오류가 없었다.
- **V6 (재채점)**: 2026-12-10, 루브릭 v2.1(`jha0313/skills_repo` 커밋 `7047d5e`의 `ai-readiness-cartography`), 저장소 커밋 `d973021`, 명령 `python3.13 -I <스킬>/scripts/score.py .`. 첫 실행 결과 **85/100 · AI-Ready**(기준선 29/100 · AI-Hostile). 카테고리: A 15/15, B 14/20, C 20/20, D 12/15, E 13/15, F 10/10, G 1/5. 채점기가 남긴 지적: bash 코드 블록·숨은 규칙 표시가 적음(B), context 파일에 mermaid가 없다고 봄(D, 채점기가 `CLAUDE.md`·`AGENTS.md`·`README.md`만 context 파일로 보므로 `ARCHITECTURE.md`의 mermaid는 세지 않음), 없는 경로 후보 3건(E, `scripts/AGENTS.md`의 `dist/index.js`·`src/index.ts`는 `packages/core` 기준 경로이고 `packages/core/AGENTS.md`의 `./x.ts`는 import 꼴 예시다), 에이전트 평가 폴더 없음(E·G, 명세의 「안 하는 일」대로 만들지 않음). 점수를 맞추려고 파일을 고쳐 다시 재지 않았다.
