# AGENTS.md — PromptShelf 에이전트 운영 지침

코드 수정, 카탈로그 항목 추가, 계약 변경 전에 이 문서를 먼저 읽는다.

## 1. 목적과 기준 문서

**PromptShelf**는 스레드·인스타그램의 인물보정 프롬프트, 범용 프롬프트, 에이전트용 `SKILL.md` 지침을 검증·조립·변환하는 MIT 오픈소스 코어 저장소다.

- 문서 허브: [`docs/README.md`](docs/README.md)
- 공개·비공개 경계: [`docs/oss-and-cloud-boundary.md`](docs/oss-and-cloud-boundary.md)
- 아키텍처 결정 기록: [`docs/adr/0001-orca-style-open-core-and-hosted-boundary.md`](docs/adr/0001-orca-style-open-core-and-hosted-boundary.md)
- 기준 명세: [`docs/specs/2026-11-30-oss-core-and-hosted-boundary.md`](docs/specs/2026-11-30-oss-core-and-hosted-boundary.md)

## 2. 절대 불변조건 (Hard Invariants)

1. **공개 코어 · 비공개 호스팅 분리 (Orca 모델)**:
   - 이 저장소는 MIT 라이선스 공개 코어(`@promptshelf/core`), 호스팅 연동 와이어 계약(`@promptshelf/cloud-contract`), 시드 카탈로그(`catalog/`)만 소유한다.
   - 상용 웹서비스 프론트엔드, 계정 인증·세션, 결제·구독 과금, 소셜 링크 자동 수집 워커, 외부 모델 프로바이더 호출 대행, 운영 Terraform·시크릿은 별도 비공개 저장소(`promptshelf-cloud`) 영역이므로 이 저장소에 커밋하지 않는다.
2. **인물보정 보존 조건 강제**:
   - 모든 `kind: "portrait-retouch"` 항목은 원본 얼굴 구조와 자연스러운 피부 결을 보호하는 `preservationLocks`를 최소 1개 이상 포함해야 한다.
3. **초상권·원작자 출처·시크릿 보호**:
   - 동의가 입증되지 않은 실제 인물의 사진 파일, 개인정보, `.env` 시크릿, API 토큰은 저장소에 절대 커밋하지 않는다.
   - 모든 `catalog/entries/*.json` 항목은 `attribution` 필드에 원작자 식별자와 출처 구분, 배포 조건을 명시한다.
4. **명세 우선 + 테스트 우선 (Spec-First & Test-First)**:
   - 데이터 모양이나 와이어 계약을 바꿀 때는 코드보다 `docs/specs/`의 기준 명세를 먼저 갱신한다.
   - 새 동작이나 결함 수정은 실패하는 테스트를 먼저 작성해 실패 출력을 확인한 뒤 최소 구현으로 통과시킨다.
5. **공급망 보호 유지**:
   - `pnpm-workspace.yaml`의 `minimumReleaseAge: 4320`과 `allowBuilds` 명시 제한을 임의로 완화하지 않는다.

## 3. 저장소 구조

```text
promptshelf/
├── AGENTS.md
├── README.md
├── LICENSE                          # MIT License
├── CODE_OF_CONDUCT.md
├── pnpm-workspace.yaml              # minimumReleaseAge: 4320, allowBuilds 제한
├── .gitleaks.toml                   # 시크릿 탐지 설정
├── .github/                         # SECURITY, CONTRIBUTING, PR/이슈 템플릿, CI
├── packages/
│   ├── core/                        # @promptshelf/core (도메인 파서, 변수 치환, SKILL.md 변환)
│   └── cloud-contract/              # @promptshelf/cloud-contract (호스팅 웹서비스 와이어 계약)
├── catalog/
│   └── entries/                     # 출처 검증된 공개 시드 프롬프트·skill JSON
├── scripts/
│   └── validate-catalog.ts          # 발견 기반 카탈로그 전수 검사 스크립트
├── tests/                           # 통합·카탈로그 검증 테스트
└── docs/                            # 경계 문서, ADR, 명세 쌍(.md / .easy.md), backlog
```

## 4. 필수 검증 명령

변경 완료 전 아래 다섯 명령을 모두 실행해 오류 0건을 확인한다.

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm validate:catalog
```
