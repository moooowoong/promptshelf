# catalog — 시드 프롬프트·skill JSON

## Purpose

출처와 재배포 조건이 확인된 공개 시드 항목을 [`entries/`](entries) 아래 JSON 한 파일당 항목 하나로 둔다. 코드는 없고 데이터만 있다. 검사는 [`scripts/validate-catalog.ts`](../scripts/validate-catalog.ts)가 한다.

## Common changes

- 항목 추가: 기존 파일을 복사해 새 `slug`로 만들고 파일 이름을 `<slug>.json`으로 맞춘다. 모양은 [`packages/core`](../packages/core/AGENTS.md)의 `parseCatalogEntry`가 정한다.
- 출처 표기·초상권·시크릿 규칙은 [루트 `AGENTS.md`](../AGENTS.md#2-절대-불변조건-hard-invariants)의 불변조건을 따른다. 여기서 되풀이하지 않는다.
- 검사: `pnpm validate:catalog`
- 항목 수가 바뀌면 [`tests/governance-and-catalog.test.ts`](../tests/governance-and-catalog.test.ts)의 개수 단언도 같이 고친다.

## Gotchas

- 파일 이름(확장자 뺀 부분)은 `slug`와 같아야 한다. 다르면 검사가 실패한다.
- `entries/`에는 `.json`만 둔다. 이미지, 하위 폴더, 심볼릭 링크는 금지다.
- 프롬프트 시드 10개는 서로 다른 `referenceMedia.baseSampleId`와 `kimi` `prompt-architect` 실행 기록을 가져야 한다(거버넌스 시험이 확인한다).
- `portrait-retouch` 항목은 `preservationLocks`가 1개 이상이어야 한다.
- 이 폴더는 코드 소유자 필수 리뷰 대상이다([`.github/CODEOWNERS`](../.github/CODEOWNERS)).

## Depends on

- `@promptshelf/core`의 `parseCatalogEntry`로만 검증한다. 다른 모듈은 이 폴더에 의존하지 않는다.
- 공개·비공개 경계: [ADR 0001](../docs/adr/0001-open-core-and-hosted-boundary.md).
