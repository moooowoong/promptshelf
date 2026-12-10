# packages/core — `@promptshelf/core`

## Purpose

카탈로그 항목(`portrait-retouch`·`general-prompt`·`agent-skill`) 파서, 변수 치환 렌더러, `SKILL.md` 변환기, 벤치마크 실행 기록 검증기를 공개 API로 내보내는 MIT 패키지다. 파서는 던지지 않고 `ParseResult`를 돌려준다.

| 파일 (`src/`)                                                                             | 책임                                      |
| ----------------------------------------------------------------------------------------- | ----------------------------------------- |
| [`index.ts`](src/index.ts)                                                                | 공개 이름을 하나씩 다시 내보내기만 한다   |
| [`types.ts`](src/types.ts)                                                                | 공개 타입 전부                            |
| [`catalog-entry.ts`](src/catalog-entry.ts)                                                | `parseCatalogEntry`와 종류별 허용 키      |
| [`benchmark.ts`](src/benchmark.ts)                                                        | 참조 미디어·공정성 잠금·모델 실행 기록    |
| [`attribution.ts`](src/attribution.ts)                                                    | 출처·라이선스 표기 파싱                   |
| [`template-variables.ts`](src/template-variables.ts)                                      | 변수 선언과 `{{key}}` 짝 검사             |
| [`prompt-render.ts`](src/prompt-render.ts) · [`skill-markdown.ts`](src/skill-markdown.ts) | 프롬프트 렌더링 · `SKILL.md` 변환         |
| [`apply-model-run.ts`](src/apply-model-run.ts)                                            | 항목에 모델 실행 기록 반영                |
| [`url-validation.ts`](src/url-validation.ts) · [`identifiers.ts`](src/identifiers.ts)     | URL 검증 · 슬러그·연월 파서               |
| [`internal/`](src/internal)                                                               | 여러 파일이 쓰는 도움 함수(공개하지 않음) |

## Common changes

- 필드나 규칙을 바꿀 때: 기준 명세를 먼저 고치고(루트 규칙), 실패하는 시험을 `tests/`에 먼저 쓴 뒤 해당 파일만 고친다.
- 공개 이름을 더하거나 빼려면 `src/index.ts`에 이름을 적고 [`export-surface.expected.ts`](tests/export-surface.expected.ts)와 [`public-types.ts`](tests/public-types.ts)를 같이 고친다.
- 이 패키지 시험: `pnpm exec vitest run packages/core`
- 이 패키지 빌드: `pnpm exec tsc -b packages/core`
- 전체 검증 명령 목록은 [기여 안내](../../.github/CONTRIBUTING.md#checks-before-opening-a-pr)에 있다.

## Gotchas

- `src` 안 상대 import는 `./x.ts`처럼 `.ts` 확장자를 쓴다. `tsconfig.json`의 `rewriteRelativeImportExtensions`가 `dist`에서 `.js`로 바꾸고, `scripts/validate-catalog.ts`는 Node가 `src`를 직접 읽는다.
- `export *`를 쓰지 않는다. `internal/`은 다시 내보내지 않는다.
- 파일마다 500줄 이하, 순환 import 금지다. [`module-structure.test.ts`](tests/module-structure.test.ts)가 둘 다 검사한다.
- 입력은 외부 경계다: 객체는 `isPlainRecord`와 `getOwn`으로만 읽고, 모르는 키는 거부한다.
- 공개 API(이름·타입·동작)를 바꾸면 비공개 호스팅 소비자가 깨진다. 값 고정 방식은 [ADR 0001](../../docs/adr/0001-open-core-and-hosted-boundary.md)을 본다.

## Depends on

- 런타임 의존성이 없다(Node 내장과 표준 API만 쓴다).
- 이 패키지를 쓰는 곳: [`../cloud-contract`](../cloud-contract/AGENTS.md), [`../../scripts`](../../scripts/AGENTS.md)의 `validate-catalog.ts`, [`../../catalog`](../../catalog/AGENTS.md)의 검사.
- 분할 기준: [ADR 0002](../../docs/adr/0002-agent-ready-layout.md).
