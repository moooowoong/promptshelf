# PromptShelf 문서 허브 (`docs/`)

이 디렉터리는 `promptshelf`의 공개·비공개 경계, 아키텍처 결정 기록(ADR), 기능 명세, 후속 작업 목록을 관리한다.

## 문서 목록

| 문서 | 역할 |
| --- | --- |
| [`oss-and-cloud-boundary.md`](oss-and-cloud-boundary.md) | 공개 오픈소스(MIT)와 비공개 호스팅 웹서비스(`promptshelf-cloud`)의 경계 기준 |
| [`adr/0001-open-core-and-hosted-boundary.md`](adr/0001-open-core-and-hosted-boundary.md) | 오픈코어 2-저장소 분리 및 최신 오픈소스 보안·기여 정책 채택 결정 |
| [`specs/2026-11-30-oss-core-and-hosted-boundary.md`](specs/2026-11-30-oss-core-and-hosted-boundary.md) | 초기 도메인 코어·와이어 계약·카탈로그 검사 기준 명세 |
| [`specs/2026-11-30-oss-core-and-hosted-boundary.easy.md`](specs/2026-11-30-oss-core-and-hosted-boundary.easy.md) | 비개발 승인자도 바로 읽을 수 있는 쉬운 명세 |
| [`adr/0002-agent-ready-layout.md`](adr/0002-agent-ready-layout.md) | 모듈 안내 파일·코어 분할 기준·안내 경로 검사·묶음 검사를 고른 이유 |
| [`specs/2026-12-10-ai-ready-core-and-pack.md`](specs/2026-12-10-ai-ready-core-and-pack.md) | 코어 파일 분할·묶음 파일 검사·AI 준비 구조 기준 명세 |
| [`specs/2026-12-10-ai-ready-core-and-pack.easy.md`](specs/2026-12-10-ai-ready-core-and-pack.easy.md) | 위 명세의 쉬운 짝 문서 |
| [`specs/2026-12-21-local-checks-without-github-ci.md`](specs/2026-12-21-local-checks-without-github-ci.md) | 로컬 기여 검사·시크릿 검사 기준 명세 |
| [`specs/2026-12-21-local-checks-without-github-ci.easy.md`](specs/2026-12-21-local-checks-without-github-ci.easy.md) | 위 명세의 쉬운 짝 문서 |
| [`../ARCHITECTURE.md`](../ARCHITECTURE.md) | 모듈 관계·데이터 흐름·코어 내부 의존 그림 |
| [`backlog/README.md`](backlog/README.md) | 후속 작업 및 향후 검토 후보 목록 |

## 갱신 규칙

- 도메인 데이터 모양이나 클라우드 통신 계약을 바꿀 때는 코드보다 `docs/specs/`의 기준 명세를 먼저 갱신한다.
- 설치·실행 명령이나 기여 절차가 바뀌면 루트 `README.md`와 `.github/CONTRIBUTING.md`를 같은 변경에서 함께 맞춘다.
