# packages/cloud-contract — `@promptshelf/cloud-contract`

## Purpose

공개 도구·클라이언트와 별도 호스팅 서비스가 주고받는 와이어 계약(소셜 URL 수집 요청, 모델 실행 기여 요청, 미리보기 작업 상태, 카탈로그 동기화 배치)의 타입과 런타임 검증기를 [`src/index.ts`](src/index.ts) 한 파일에 둔다. 모든 검증기는 `ParseResult`를 돌려준다.

## Common changes

- 계약 모양을 바꿀 때: [기준 명세](../../docs/specs/2026-11-30-oss-core-and-hosted-boundary.md)를 먼저 고치고, 실패하는 시험을 [`cloud-contract.test.ts`](tests/cloud-contract.test.ts)에 먼저 쓴 뒤 구현한다. 필드를 바꾸면 `CONTRACT_VERSION`을 올린다.
- 항목 모양 자체는 `@promptshelf/core`가 정한다. 여기서는 `parseCatalogEntry`를 불러 쓰고 다시 구현하지 않는다.
- 이 패키지 시험: `pnpm exec vitest run packages/cloud-contract`
- 묶음 내용 검사: `pnpm check:pack`
- 전체 검증 명령 목록은 [기여 안내](../../.github/CONTRIBUTING.md#checks-before-opening-a-pr)에 있다.

## Gotchas

- `package.json`이 `@promptshelf/core`를 `workspace:*`로 적지만, `pnpm pack` 묶음 안에서는 레지스트리 버전(`0.1.0`)으로 바뀐다. 소비자는 그 이름을 자기 core 묶음 파일로 바꿔 가리켜야 한다. `pnpm check:pack`이 이 버전을 출력한다.
- `rightsConfirmed: true`는 리터럴 타입이다. 참이 아닌 값은 거부해야 한다.
- 요청 URL은 `validatePlatformPostUrl`·`validateSafeHttpsUrl`을 거친다. 직접 `new URL`로 검사하지 않는다.
- 이 파일의 경계(비공개 서비스가 가져가는 값 고정 커밋)는 [ADR 0001](../../docs/adr/0001-open-core-and-hosted-boundary.md)을 본다.

## Depends on

- [`@promptshelf/core`](../core/AGENTS.md)의 공개 API만 쓴다(`src/` 내부 파일은 가져오지 않는다).
- 이 패키지를 쓰는 곳은 이 저장소 밖의 호스팅 소비자다. 소유 범위는 [`docs/oss-and-cloud-boundary.md`](../../docs/oss-and-cloud-boundary.md)에 있다.
