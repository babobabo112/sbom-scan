# SBOM-Scan 출처 및 오픈소스 사용 목록

이 문서는 SBOM-Scan이 기능 구현에 사용하는 외부 데이터, API, 표준 및 주요 오픈소스 소프트웨어의 출처를 정리합니다. 확인 기준일은 **2026-07-15**입니다.

> 이 목록은 프로젝트의 주요 직접 의존성을 설명하기 위한 문서입니다. 배포 시 필요한 완전한 전이 의존성 목록과 정확한 설치 버전은 루트 `package-lock.json`을 기준으로 확인해야 합니다.

## 1. 외부 데이터 및 서비스

| 출처 | 프로젝트 내 용도 | 사용 위치 | 참고 |
|---|---|---|---|
| [OSV.dev](https://osv.dev/) | npm 및 PyPI 패키지의 공개 취약점 조회 | `server/src/services/osv.ts` | 패키지명과 버전을 기준으로 조회 |
| [OSV API 문서](https://google.github.io/osv.dev/api/) | `POST /v1/query` 요청 및 응답 형식 | `server/src/services/osv.ts` | OSV ID, 설명, 심각도, 별칭, 참고 URL, 수정 버전 사용 |
| [OSV Schema](https://ossf.github.io/osv-schema/) | 취약점 레코드 구조 이해 | OSV 응답 변환 로직 | OpenSSF 취약점 데이터 형식 |
| `translate.googleapis.com/translate_a/single` | 영문 취약점 설명의 한국어 번역 | `server/src/services/translation.ts` | 공개된 정식 Google Cloud Translation API가 아닌 비공식 웹 엔드포인트 |

### 번역 서비스 유의사항

현재 번역 구현은 인증된 [Google Cloud Translation API](https://cloud.google.com/translate/docs)를 사용하지 않습니다. 따라서 다음 사항을 고려해야 합니다.

- 응답 형식이나 제공 정책이 예고 없이 변경될 수 있습니다.
- 운영 및 상용 환경에서는 이용 약관과 데이터 처리 정책을 별도로 검토해야 합니다.
- 안정적인 운영이 필요하면 정식 Cloud Translation API 또는 자체 번역 서비스로 교체하는 것이 권장됩니다.
- 번역을 요청하면 취약점 설명 텍스트가 외부 번역 서비스로 전송됩니다.

## 2. 보안 기준 및 패키지 생태계

| 출처 | 프로젝트 내 용도 |
|---|---|
| [FIRST CVSS](https://www.first.org/cvss/) | CVSS 점수 및 심각도 개념의 기준 |
| [CVSS v3.1 Specification](https://www.first.org/cvss/v3.1/specification-document) | Low, Medium, High, Critical 등급 구간 참고 |
| [npm package.json 문서](https://docs.npmjs.com/cli/configuring-npm/package-json) | Node.js 직접 의존성 파일 해석 |
| [npm package-lock.json 문서](https://docs.npmjs.com/cli/configuring-npm/package-lock-json) | Node.js 잠금 파일과 간접 의존성 관계 해석 |
| [PyPA Requirements File Format](https://pip.pypa.io/en/stable/reference/requirements-file-format/) | Python `requirements.txt` 기본 형식 참고 |

SBOM-Scan의 등급 분류는 현재 다음 구간을 사용합니다.

| 등급 | 점수 범위 |
|---|---|
| None | 점수 없음 또는 `0.0` |
| Low | `0.1`–`3.9` |
| Medium | `4.0`–`6.9` |
| High | `7.0`–`8.9` |
| Critical | `9.0`–`10.0` |

## 3. 프론트엔드 오픈소스

| 패키지 | 선언 버전 | 용도 | 공식 출처 | 라이선스 |
|---|---:|---|---|---|
| React / React DOM | `^19.1.1` | 사용자 인터페이스 및 렌더링 | [React](https://react.dev/) | MIT |
| React Flow (`@xyflow/react`) | `^12.8.2` | 의존성 노드·연결선 그래프 | [React Flow](https://reactflow.dev/) / [GitHub](https://github.com/xyflow/xyflow) | MIT |
| Recharts | `^3.1.0` | 위험도 분포 차트 | [Recharts](https://recharts.org/) / [GitHub](https://github.com/recharts/recharts) | MIT |
| react-dropzone | `^14.3.8` | 의존성 파일 드래그 앤 드롭 | [GitHub](https://github.com/react-dropzone/react-dropzone) | MIT |
| Axios | `^1.11.0` | 프론트엔드 API 요청 | [Axios](https://axios-http.com/) / [GitHub](https://github.com/axios/axios) | MIT |

## 4. 백엔드 오픈소스

| 패키지 | 선언 버전 | 용도 | 공식 출처 | 라이선스 |
|---|---:|---|---|---|
| Express | `^5.1.0` | HTTP API 서버와 라우팅 | [Express](https://expressjs.com/) / [GitHub](https://github.com/expressjs/express) | MIT |
| Axios | `^1.11.0` | OSV 및 번역 서비스 HTTP 요청 | [Axios](https://axios-http.com/) / [GitHub](https://github.com/axios/axios) | MIT |
| node-cache | `^5.1.2` | OSV와 번역 응답의 메모리 캐시 | [GitHub](https://github.com/node-cache/node-cache) | MIT |
| cors | `^2.8.5` | 브라우저 교차 출처 요청 정책 | [GitHub](https://github.com/expressjs/cors) | MIT |

## 5. 빌드 및 개발 도구

| 패키지 | 선언 버전 | 용도 | 공식 출처 | 라이선스 |
|---|---:|---|---|---|
| TypeScript | `^5.8.3` | 정적 타입 검사 및 서버 빌드 | [TypeScript](https://www.typescriptlang.org/) | Apache-2.0 |
| Vite | `^7.1.1` | 프론트엔드 개발 서버 및 빌드 | [Vite](https://vite.dev/) | MIT |
| Tailwind CSS | `^3.4.17` | UI 스타일링 | [Tailwind CSS](https://tailwindcss.com/) | MIT |
| PostCSS | `^8.5.6` | CSS 변환 | [PostCSS](https://postcss.org/) | MIT |
| Autoprefixer | `^10.4.21` | 브라우저별 CSS 접두사 처리 | [GitHub](https://github.com/postcss/autoprefixer) | MIT |
| tsx | `^4.20.3` | TypeScript 서버 개발 실행 | [tsx](https://tsx.is/) / [GitHub](https://github.com/privatenumber/tsx) | MIT |
| concurrently | `^9.2.1` | 클라이언트와 서버 동시 실행 | [GitHub](https://github.com/open-cli-tools/concurrently) | MIT |

React와 Express 관련 `@types/*` 패키지는 TypeScript 타입 선언을 위해 개발 의존성으로 사용됩니다. Vite의 React 플러그인도 개발 빌드 과정에서 사용됩니다.

## 6. 버전 및 라이선스 확인 방법

실제로 설치된 직접·간접 패키지 버전을 확인합니다.

```powershell
npm list --all
```

최상위 직접 의존성만 확인합니다.

```powershell
npm list --depth=0 --workspaces
```

특정 패키지의 라이선스는 설치된 패키지의 `package.json`과 `LICENSE` 파일에서 확인할 수 있습니다.

```powershell
npm view express license repository homepage
```

네트워크 없이 현재 설치본을 확인하려면 다음 파일을 참조합니다.

```text
node_modules/<패키지명>/package.json
node_modules/<패키지명>/LICENSE
```

## 7. 저작권 및 표시 원칙

- 각 오픈소스의 저작권과 라이선스는 해당 프로젝트 소유자에게 있습니다.
- SBOM-Scan이라는 명칭과 프로젝트 자체 코드는 별도의 프로젝트 정책을 따릅니다.
- 이 문서는 제3자 라이선스 원문을 대체하지 않습니다.
- 소프트웨어를 외부에 배포할 때는 `package-lock.json`에 포함된 모든 전이 의존성의 라이선스도 다시 확인해야 합니다.
- 제3자 코드나 디자인 자산을 추가하면 이 문서와 관련 라이선스 고지를 함께 갱신해야 합니다.

