# scripts — 검사 스크립트

## Purpose

저장소 검사를 Node로 직접 실행하는 스크립트를 둔다. 각 스크립트는 `pnpm` 명령 하나에 대응하고, 판정 로직은 내보내는 순수 함수로 나눠 [`tests/`](../tests/AGENTS.md)가 시험한다.

| 스크립트                                           | 명령                    | 하는 일                                                                   |
| -------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------- |
| [`validate-catalog.ts`](validate-catalog.ts)       | `pnpm validate:catalog` | `catalog/entries`를 전수 검사                                             |
| [`check-pack.ts`](check-pack.ts)                   | `pnpm check:pack`       | 두 패키지를 다시 빌드·`pnpm pack`해 묶음 파일과 `dist` 내보내기 이름 검사 |
| [`check-context-paths.ts`](check-context-paths.ts) | `pnpm check:context`    | 안내 문서의 링크·경로·`AGENTS.md` 규칙 검사                               |

## Common changes

- 새 검사 추가: 판정을 순수 함수로 내보내고, 실패하는 시험을 `tests/`에 먼저 쓴 뒤 구현하고, `package.json`에 명령을 더한다.
- 이 폴더 시험: `pnpm exec vitest run tests/check-pack.test.ts tests/check-context-paths.test.ts`
- 전체 검증 명령 목록은 [기여 안내](../.github/CONTRIBUTING.md#checks-before-opening-a-pr)에 있다.

## Gotchas

- Node가 타입을 지워 직접 실행한다. `enum`·`namespace`·매개변수 속성 같은 지워지지 않는 문법을 쓰지 않고, 상대 import에 `.ts`를 붙인다.
- 본문(빌드·pack·파일 읽기)은 `import.meta.url`로 직접 실행될 때만 돈다. 시험이 import할 때는 판정 함수만 쓴다.
- `check-pack.ts`는 `packages/core/tests/export-surface.expected.ts`를 시험과 함께 쓴다. 내보내기 이름을 바꾸면 이 목록도 고친다.
- `check-context-paths.ts`는 대상 문서를 `git ls-files`로 찾으므로 목록을 코드에 적지 않는다. 펜스 코드 블록 안은 검사하지 않는다. 예외는 문서 안 `context-path-ignore` 주석으로 적고, 형식은 스크립트 머리말에 있다.

## Depends on

- [`packages/core`](../packages/core/AGENTS.md): `validate-catalog.ts`는 `src/index.ts`를, `check-pack.ts`는 `dist/index.js`와 기대 목록을 읽는다.
- 이 폴더를 쓰는 곳: [기여 시 로컬 검사](../.github/CONTRIBUTING.md#checks-before-opening-a-pr)와 `.husky/` 훅. 근거는 [ADR 0002](../docs/adr/0002-agent-ready-layout.md).
