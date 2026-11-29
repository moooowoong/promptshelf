# ADR 0001: Orca 방식의 공개 오픈소스 코어와 비공개 호스팅 웹서비스 경계 분리

- **문서 상태**: Accepted
- **작성일**: 2026-11-30
- **관련 명세**: `docs/specs/2026-11-30-oss-core-and-hosted-boundary.md`

## 배경

스레드·인스타그램에서 공유되는 인물보정 프롬프트, 범용 생성 프롬프트, 재사용 가능한 `SKILL.md` 지침을 수집·검증·조립·변환하는 개인 프로젝트를 시작한다. 커뮤니티 기여와 에이전트 생태계 채택을 높이려면 핵심 스키마·파서·변환기·시드 카탈로그는 관대한 오픈소스 라이선스(MIT)로 공개해야 한다. 동시에 상용 도메인에서 운영할 호스팅 웹서비스(계정 인증, 구독·결제, 소셜 링크 자동 수집 워커, 모델 호출 기반 전후 비교 미리보기, 운영 인프라)는 수익 모델과 운영 보안을 위해 공개 저장소와 분리해야 한다.

벤치마크 대상인 Orca(`stablyai/orca`) 공개 저장소의 문서(`README.md`, `LICENSE`, `cloud/README.md`)를 확인한 결과, 다음과 같은 2-저장소 경계 패턴이 문서화되어 있다.

1. **공개 저장소(`stablyai/orca`, MIT)**: 로컬 클라이언트·CLI·셀프호스팅 런타임과 함께, 호스팅 서비스와 통신하기 위한 **와이어 계약 패키지(`connector-contract`, `relay-contract`, `push-contract`)**만 공개한다(`cloud/README.md` 명시).
2. **비공개 저장소(`stablyai/orca-cloud`, Private)**: 공개 문서(`cloud/README.md`)의 설명에 따르면 호스팅 커넥터 서비스 본체와 프로덕션·스테이징 Terraform, 배포 구성, 운영 도구는 비공개 저장소에 분리되어 있으며 공개 저장소의 불변 리비전을 값 고정해 결합한다.

## 결정

프로젝트를 공개 오픈소스 모노레포(`promptshelf`)와 향후 별도 비공개 저장소로 운영할 호스팅 웹서비스(`promptshelf-cloud`)로 분리한다.

1. **공개 저장소(`promptshelf`, MIT License) 소유 범위**:
   - `packages/core` (`@promptshelf/core`): 인물보정 프롬프트(`portrait-retouch`), 범용 프롬프트(`general-prompt`), 에이전트 skill(`agent-skill`) 도메인 모델, 외부 입력 경계 파서, 보존 잠금 포함 변수 치환 렌더러, 안전한 YAML frontmatter 이스케이프를 적용한 `SKILL.md` 변환기.
   - `packages/cloud-contract` (`@promptshelf/cloud-contract`): 공개 도구·클라이언트와 비공개 호스팅 웹서비스가 주고받는 소셜 URL 수집 요청, 전후 비교 미리보기 작업 상태, 삭제(`removedSlugs`)를 포함한 카탈로그 동기화 배치 계약 및 런타임 검증기.
   - `catalog/`: 자체 작성 또는 `MIT`·`CC0-1.0` 재배포 허락이 확인된 공개 시드 프롬프트·skill JSON 카탈로그와 발견 기반 검증 스크립트.
   - `.github/` 및 루트 정책: MIT 라이선스, 비공개 보안 제보 및 권리 침해 삭제 요청 정책(`SECURITY.md`), 기여 가이드(`CONTRIBUTING.md`), 코드 소유자 필수 리뷰(`CODEOWNERS`), 공급망 지연·빌드 제한 설정(`pnpm-workspace.yaml`의 `minimumReleaseAge: 4320`, `allowBuilds` 및 `packageManager` 버전 고정), CI 시크릿 스캔(`.gitleaks.toml` + GitHub Actions 실행), 생성 모델 사용 공개(`AI Disclosure`) 및 초상권·재배포 권리 경계 서약을 담은 PR 템플릿.
2. **비공개 저장소(`promptshelf-cloud`, Private) 소유 범위 (이 저장소에 미포함)**:
   - 상용 호스팅 웹 프론트엔드 및 검색·큐레이션 UI, 사용자 계정·세션·인증, 결제·구독 과금, 스레드·인스타그램 URL 수집 워커(리다이렉트 SSRF 차단 및 플랫폼 약관 준수 통제 포함), 모델 프로바이더 API 호출 대행 및 서명된 이미지 저장소, 운영 Terraform·배포 구성.
   - 비공개 저장소는 `@promptshelf/core`와 `@promptshelf/cloud-contract`의 특정 커밋 SHA를 값 고정해 의존한다.

## 대안과 비교

1. **단일 공개 저장소에 웹서비스까지 모두 포함 (AGPLv3 등 카피레프트)**:
   - 장점: 저장소 하나로 개발·배포 관리가 단순하다.
   - 기각 이유: 상용 웹 프론트엔드·수집 워커·남용 방지 규칙이 그대로 노출되며, 기업·개발자 도구가 AGPL 코어 패키지 의존을 기피한다. 브랜드와 상용 호스팅 운영 가치를 분리하기에는 비공개 클라우드 저장소 구조가 더 명확하다.
2. **단일 비공개 저장소 + 일부 패키지 수동 미러링**:
   - 장점: 초기 보안 통제가 쉽다.
   - 기각 이유: 외부 PR 기여와 이슈 추적이 단절되고 미러링 동기화 비용이 매 릴리스마다 발생한다.
3. **Orca 방식 — MIT 공개 코어·계약 모노레포 + 비공개 클라우드 저장소 분리 (채택)**:
   - 장점: 코어와 계약은 MIT로 개방해 커뮤니티 카탈로그 기여와 CLI·skill 생태계 채택을 높이면서, 호스팅 웹서비스·과금·수집 인프라는 비공개로 안전하게 운영할 수 있다.

## 결과 및 영향

- 공개 저장소에는 클라우드 시크릿, 결제·인증 로직, 소셜 플랫폼 수집기, 상용 웹 UI 코드, 실존 인물 사진을 커밋하지 않는다(`AGENTS.md` 불변조건으로 명시).
- 호스팅 웹서비스와 로컬 도구 사이의 데이터 교환 규격이 바뀌면 공개 저장소의 `@promptshelf/cloud-contract` 명세와 코드를 먼저 갱신한다.
