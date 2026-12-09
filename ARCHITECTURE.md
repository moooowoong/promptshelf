# PromptShelf 구조

이 저장소는 공개 코어 모노레포다. 호스팅 웹서비스는 별도 비공개 저장소이며, 이 저장소의 패키지를 `pnpm pack` 묶음 파일로 가져간다([ADR 0001](docs/adr/0001-open-core-and-hosted-boundary.md), [경계 문서](docs/oss-and-cloud-boundary.md)).

## 모듈 관계

```mermaid
flowchart LR
  catalog["catalog/entries (JSON)"]
  core["packages/core"]
  contract["packages/cloud-contract"]
  scripts["scripts/"]
  tests["tests/ + packages/*/tests"]
  hosted["비공개 호스팅 저장소 (소비자)"]

  contract -->|공개 API 사용| core
  scripts -->|파서 호출| core
  scripts -->|전수 검사| catalog
  tests -->|검증| core
  tests -->|검증| contract
  tests -->|검증| scripts
  tests -->|검증| catalog
  hosted -.->|pnpm pack 묶음| core
  hosted -.->|pnpm pack 묶음| contract
```

각 폴더의 규칙은 폴더 안 `AGENTS.md`에 있다: [`packages/core`](packages/core/AGENTS.md), [`packages/cloud-contract`](packages/cloud-contract/AGENTS.md), [`catalog`](catalog/AGENTS.md), [`scripts`](scripts/AGENTS.md), [`tests`](tests/AGENTS.md).

## 데이터 흐름

```mermaid
flowchart TD
  raw["입력 JSON (카탈로그·요청)"] --> parse["parseCatalogEntry / contract 검증기"]
  parse -->|ParseResult 실패| err["오류 문자열"]
  parse -->|ParseResult 성공| entry["CatalogEntry"]
  entry --> render["renderPrompt (변수 치환)"]
  entry --> skill["toSkillMarkdown (SKILL.md)"]
  entry --> apply["applyModelRunToEntry (모델 실행 반영)"]
  apply --> parse
```

## 코어 내부 의존

`packages/core/src`의 파일 사이 import는 한 방향이다(순환 없음, 시험이 확인).

```mermaid
flowchart TD
  index --> catalogEntry["catalog-entry"]
  index --> render["prompt-render"]
  index --> skill["skill-markdown"]
  index --> applyRun["apply-model-run"]
  applyRun --> catalogEntry
  applyRun --> benchmark
  catalogEntry --> benchmark
  catalogEntry --> attribution
  catalogEntry --> variables["template-variables"]
  catalogEntry --> identifiers
  render --> variables
  benchmark --> identifiers
  benchmark --> url["url-validation"]
  attribution --> url
  benchmark --> internal["internal/*"]
  attribution --> internal
  variables --> internal
  catalogEntry --> internal
  render --> internal
```

모든 파일은 `types.ts`의 공개 타입을 쓴다(그림에서 생략).

## 검증 경로

- 코드·카탈로그: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm validate:catalog`
- 안내 문서 경로: `pnpm check:context`
- 묶음 내용: `pnpm check:pack`
- 전체 목록과 순서는 [기여 안내](.github/CONTRIBUTING.md#checks-before-opening-a-pr)에 있고, 이 구조를 고른 이유는 [ADR 0002](docs/adr/0002-agent-ready-layout.md)에 있다.
