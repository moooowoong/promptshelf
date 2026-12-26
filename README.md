# PromptShelf

<p>
  <img src="https://img.shields.io/badge/license-MIT-08C?style=flat" alt="License: MIT" />
  <img src="https://img.shields.io/badge/node-%3E%3D24-4493F8?style=flat" alt="Node >= 24" />
  <img src="https://img.shields.io/badge/supply--chain-minimumReleaseAge%2072h-2ea44f?style=flat" alt="Supply chain hardened" />
</p>

스레드·인스타그램에서 공유되는 **인물보정 프롬프트(`portrait-retouch`)**, **범용 프롬프트(`general-prompt`)**, **재사용 에이전트 지침(`SKILL.md`)**을 구조화해 검증·조립·변환하는 오픈소스 코어 및 클라우드 와이어 계약 모노레포입니다.

## 아키텍처: 공개 오픈소스 코어 + 비공개 호스팅 웹서비스

이 프로젝트는 텍스트 규격·코어 엔진과 호스팅 웹서비스를 분리하는 오픈코어 2-저장소 원칙을 따릅니다.

- **이 저장소 (`promptshelf`, MIT 공개)**:
  - [`packages/core`](packages/core): 인물보정 보존 조건(`preservationLocks`) 강제 파서, 옵션 변수(`{{variable}}`) 조립기, 표준 `SKILL.md` 변환기, 외부 `https://` 참조 미디어 및 4대 모델(`chatgpt` · `gemini` · `grok` · `kimi`) 공정 비교 기록 검증기
  - [`packages/cloud-contract`](packages/cloud-contract): 호스팅 웹서비스와 로컬 도구·클라이언트가 주고받는 소셜 URL 수집 요청, 멀티모델 1차 결과 기여 요청, 전후 비교 미리보기 작업 상태, 카탈로그 동기화 와이어 계약
  - [`catalog/entries`](catalog/entries): 원작자 출처와 배포 조건이 확인된 공개 시드 프롬프트·skill JSON 카탈로그(저장소 내 이미지 바이너리 반입 금지, 선택적 외부 `https://` 자산 URL 참조 지원)
- **별도 비공개 저장소 (`promptshelf-cloud`, 미포함)**:
  - 상용 웹 갤러리 및 전후 비교 슬라이더 UI, 계정 인증, 구독·결제, 스레드·인스타그램 링크 수집 워커, 모델 프로바이더 호출 대행, 운영 데이터베이스·Terraform 배포 구성은 비공개 저장소에서 이 공개 저장소의 불변 커밋을 값 고정해 운영합니다.
  - 상세 경계는 [`docs/oss-and-cloud-boundary.md`](docs/oss-and-cloud-boundary.md) 및 [`docs/adr/0001-open-core-and-hosted-boundary.md`](docs/adr/0001-open-core-and-hosted-boundary.md)를 참고하세요.

## 오픈소스 거버넌스 및 공급망 보안 정책

- **라이선스**: 코어 코드 및 계약 패키지는 [`LICENSE`](LICENSE)(MIT)로 배포됩니다.
- **비공개 보안 제보**: 보안 취약점은 공개 이슈 대신 GitHub Private Vulnerability Reporting으로 접수합니다([`.github/SECURITY.md`](.github/SECURITY.md)).
- **공급망 보호**: [`pnpm-workspace.yaml`](pnpm-workspace.yaml)에서 게시 후 72시간(`minimumReleaseAge: 4320`)이 지나지 않은 외부 npm 패키지 설치를 차단하고 `allowBuilds`로 빌드 스크립트 실행 대상을 명시적으로 제한합니다.
- **기여 및 권리 경계**: PR 템플릿([`.github/pull_request_template.md`](.github/pull_request_template.md))을 통해 전후 시각 증거, 생성 모델 사용 공개(`AI Disclosure`), 실제 인물 초상권 보호 및 원작자 출처 표기를 확인합니다.

## 빠른 시작

Node.js 24 이상과 `package.json`에서 지정한 `pnpm` 버전이 필요합니다. 기여용 체크아웃에서 의존성을 설치하거나 변경을 보내기 전에는 [로컬 검사와 비밀값 검사 절차](.github/CONTRIBUTING.md#local-setup)를 따르세요.

```bash
pnpm install --frozen-lockfile
```

변경 후 실행할 검증 명령 목록은 [`.github/CONTRIBUTING.md`](.github/CONTRIBUTING.md#checks-before-opening-a-pr)에 있습니다. 유지보수자는 로컬 검사 결과와 독립 리뷰를 확인합니다.

## 문서 안내

- 문서 허브: [`docs/README.md`](docs/README.md)
- 구조 그림: [`ARCHITECTURE.md`](ARCHITECTURE.md)
- 기여 가이드: [`.github/CONTRIBUTING.md`](.github/CONTRIBUTING.md)
- 행동 강령: [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md)
