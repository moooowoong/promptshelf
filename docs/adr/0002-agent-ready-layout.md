# ADR 0002: 에이전트가 길을 찾기 쉬운 저장소 구조

- **문서 상태**: Accepted
- **작성일**: 2026-12-10
- **관련 명세**: `docs/specs/2026-12-10-ai-ready-core-and-pack.md`
- **현재 검사 절차**: [로컬 기여 검사 명세](../specs/2026-12-21-local-checks-without-github-ci.md)가 채택 당시의 원격 검사 단계를 대체한다. 로컬 훅은 유지한다.

## 배경

코딩 에이전트는 작업 전에 "어디를 보고, 무엇을 바꾸면 어디가 흔들리는지"를 파일에서 읽어야 한다. 이 저장소는 루트 `AGENTS.md` 하나뿐이었고, 코어 구현이 `packages/core/src/index.ts` 한 파일(1,220줄)에 모여 있었으며, 안내 문서의 경로가 맞는지 검사하는 장치가 없었다. 또 비공개 호스팅 저장소가 `@promptshelf/*` 패키지를 `pnpm pack` 묶음 파일로 가져가므로, 묶음에 필요한 파일만 들어가는지 확인할 방법이 필요했다.

## 결정

1. **모듈 안내 파일**: `packages/core/`, `packages/cloud-contract/`, `catalog/`, `scripts/`, `tests/` 폴더마다 `AGENTS.md`를 둔다. 10~80줄이며 `## Purpose`, `## Common changes`, `## Gotchas`, `## Depends on`과 결정 기록 링크를 가진다. 같은 규칙은 한 곳에만 쓰고 상대 링크로 가리킨다(출처 표기는 루트 `AGENTS.md`, 검증 명령 목록은 `.github/CONTRIBUTING.md`).
2. **구조 그림**: `ARCHITECTURE.md`에 모듈 관계, 데이터 흐름, 코어 내부 의존을 mermaid로 그린다.
3. **코어 분할 기준**: `packages/core/src`를 책임별 파일로 나누고 파일마다 500줄 이하로 한다. 여러 파일이 쓰는 도움 함수는 `internal/`에 두고 공개하지 않는다. 파일 사이 import는 한 방향이며 `./x.ts` 확장자를 쓰고, `rewriteRelativeImportExtensions`가 `dist`에서 `.js`로 바꾼다. `index.ts`는 이름을 하나씩 적어 다시 내보내고 `export *`는 쓰지 않는다. 공개 이름·타입은 시험이 고정한다.
4. **안내 경로 검사**: `pnpm check:context`가 `git ls-files`로 모든 `AGENTS.md`·`ARCHITECTURE.md`·`docs/adr/*.md`를 찾아 링크와 백틱 경로가 실제로 있는지, 모듈 안내의 줄 수·제목·결정 기록 링크가 맞는지 검사한다. 대상 목록을 코드에 적지 않아 새 파일이 자동으로 검사된다.
5. **묶음 검사**: `pnpm check:pack`이 두 패키지를 다시 빌드하고 `pnpm pack`해, 허용된 파일만 들어갔는지, `exports`가 가리키는 파일이 있는지, `workspace:` 표기가 남지 않았는지 확인하고 `dist`의 내보내기 이름 목록을 기대 목록과 대조한다.
6. **훅과 CI**: `husky`로 `pre-commit`(형식·린트)과 `pre-push`(안내 경로 검사·시험)를 걸고, CI는 `check:context`(시험 앞)와 `check:pack`(빌드 뒤)을 더한다.

## 대안과 비교

1. **루트 `AGENTS.md` 하나에 모두 적기**: 파일이 길어져 모든 작업이 전부 읽게 되고, 모듈별 규칙이 루트와 섞인다. 기각했다.
2. **안내 문서 검사를 사람이 리뷰로 대신하기**: 파일 이동 때 경로가 조용히 낡는다. 기각했다.
3. **분할 없이 `index.ts`에 주석 구획만 두기**: 한 기능을 고쳐도 1,000줄 이상을 읽어야 하는 문제가 남는다. 기각했다.
4. **`CLAUDE.md`를 따로 두기**: 사용하는 도구가 루트 `AGENTS.md`를 읽으므로 같은 내용을 두 곳에 두게 된다. 만들지 않는다.

## 결과 및 영향

- 공개 API(내보내는 이름·타입·동작)는 그대로다. 호스팅 소비자 코드는 바뀌지 않는다.
- `@promptshelf/cloud-contract` 묶음은 `@promptshelf/core`를 레지스트리 버전으로 적는다. 소비자는 그 이름을 자기 core 묶음 파일로 바꿔 가리켜야 하며, `pnpm check:pack`이 그 버전을 출력한다.
- 구조·규칙 변경은 [ADR 0001](0001-open-core-and-hosted-boundary.md)의 값 고정 원칙(불변 리비전)과 함께 소비자 쪽 기록이 맡는다.
