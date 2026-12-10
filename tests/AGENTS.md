# tests — 저장소 단위 시험

## Purpose

여러 모듈에 걸친 시험을 둔다: 카탈로그·거버넌스 정책([`governance-and-catalog.test.ts`](governance-and-catalog.test.ts)), 묶음 검사 판정([`check-pack.test.ts`](check-pack.test.ts)), 안내 경로 검사 판정([`check-context-paths.test.ts`](check-context-paths.test.ts)). 패키지 하나에 속한 시험은 그 패키지의 `tests/`에 둔다.

## Common changes

- 새 동작이나 결함 수정은 실패하는 시험을 먼저 쓰고 실패 출력을 확인한 뒤 구현한다.
- 전체 시험: `pnpm test`. 파일 하나만: `pnpm exec vitest run`에 시험 파일 경로를 붙인다.
- 필수 파일 목록(`AGENTS.md`들, `ARCHITECTURE.md`, 훅)이나 CI 단계를 바꾸면 거버넌스 시험을 같이 고친다.
- 전체 검증 명령 목록은 [기여 안내](../.github/CONTRIBUTING.md#checks-before-opening-a-pr)에 있다.

## Gotchas

- vitest는 `@promptshelf/core`와 `@promptshelf/cloud-contract`를 `src`로 연결한다([`vitest.config.ts`](../vitest.config.ts)). 빌드 없이 돌지만 `dist`는 확인하지 않는다.
- 임시 폴더를 쓰는 시험은 `finally`나 `afterEach`에서 지운다. 저장소 안에 파일을 만들지 않는다.
- 거버넌스 시험은 CI 단계 순서(`check:context`는 `test` 앞, `check:pack`은 `build` 뒤)와 훅 파일 존재를 확인한다.
- `tsconfig.check.json`이 이 폴더를 타입 검사한다. `pnpm typecheck`가 시험 타입 오류도 잡는다.

## Depends on

- [`scripts/`](../scripts/AGENTS.md)의 판정 함수와 [`catalog/`](../catalog/AGENTS.md) 데이터를 읽는다.
- 근거: [ADR 0002](../docs/adr/0002-agent-ready-layout.md).
