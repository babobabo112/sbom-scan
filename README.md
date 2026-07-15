# SBOM-Scan

`package.json`, `package-lock.json`, `requirements.txt`를 분석하고 Google OSV API의 취약점 정보와 의존성 관계를 시각화하는 웹 애플리케이션입니다. 선택적으로 JS/TS 또는 Python 소스코드를 함께 입력하여 실제 패키지 호출 여부를 정적 매칭하고, 분석 결과를 PDF 보고서로 저장할 수 있습니다.

외부 API, 보안 표준 및 오픈소스 라이브러리의 출처는 [SOURCES.md](./SOURCES.md)에서 확인할 수 있습니다.

## 프로젝트 구성

```text
SBOM-Scan/
├─ client/                 # React + Vite 프론트엔드
│  ├─ src/
│  └─ dist/                # 프로덕션 빌드 결과(생성 파일)
├─ server/                 # Express + TypeScript API 서버
│  ├─ src/
│  └─ dist/                # 프로덕션 빌드 결과(생성 파일)
├─ demo-data/              # 기능 확인용 샘플 프로젝트
├─ package.json            # 워크스페이스 및 통합 실행 명령
└─ README.md
```

## 실행 환경

- Node.js 20.19 이상 또는 22.12 이상 권장
- npm
- Google OSV API에 접근할 수 있는 인터넷 연결
- PDF 저장 기능을 위한 Chrome, Edge 등 최신 브라우저

버전을 확인합니다.

```powershell
node --version
npm --version
```

## 개발 환경 실행

PowerShell에서 프로젝트 루트로 이동합니다.

```powershell
cd C:\Users\user\Documents\Workspace\SBOM-Scan
```

최초 실행 또는 의존성이 변경된 경우 패키지를 설치합니다.

```powershell
npm install
```

프론트엔드와 백엔드를 동시에 실행합니다.

```powershell
npm run dev
```

실행 주소는 다음과 같습니다.

| 구분 | 주소 | 설명 |
|---|---|---|
| 웹 화면 | `http://localhost:5173` | SBOM-Scan 사용자 화면 |
| API 서버 | `http://localhost:4000` | Express API |
| 상태 확인 | `http://localhost:4000/api/health` | 정상일 경우 `{ "ok": true }` 반환 |

개발 중 프론트엔드의 `/api` 요청은 Vite 프록시를 통해 `localhost:4000`으로 전달됩니다. 실행을 종료하려면 터미널에서 `Ctrl + C`를 누릅니다.

### 개별 실행

서버만 실행하려면 다음 명령을 사용합니다.

```powershell
npm run dev -w server
```

클라이언트만 실행하려면 다음 명령을 사용합니다.

```powershell
npm run dev -w client
```

클라이언트만 실행할 때도 취약점 스캔을 사용하려면 API 서버가 `4000` 포트에서 실행 중이어야 합니다.

## 내부망에서 접속하기

클라이언트와 서버 모두 `0.0.0.0`에서 수신하도록 설정되어 있습니다. 같은 네트워크의 다른 사용자는 실행 PC의 내부 IP로 접속할 수 있습니다.

1. 실행 PC에서 내부 IPv4 주소를 확인합니다.

   ```powershell
   ipconfig
   ```

2. 예를 들어 IPv4 주소가 `192.168.0.10`이라면 다른 PC에서 다음 주소를 엽니다.

   ```text
   http://192.168.0.10:5173
   ```

3. 접속되지 않으면 Windows 방화벽에서 Node.js 또는 TCP `5173`, `4000` 포트의 개인 네트워크 인바운드 연결을 허용합니다.

내부망 공개 시에는 신뢰할 수 있는 네트워크에서만 실행하십시오. 운영 환경에서는 서버 환경변수 `CLIENT_ORIGIN`으로 허용할 웹 출처를 제한할 수 있습니다.

```powershell
$env:CLIENT_ORIGIN="https://scanner.example.com"
npm run dev -w server
```

여러 출처는 쉼표로 구분합니다. API 포트를 변경하려면 `PORT`를 지정합니다.

```powershell
$env:PORT="4100"
npm run dev -w server
```

포트를 변경하면 `client/vite.config.ts`의 프록시 대상도 같은 포트로 변경해야 합니다.

## 사용 방법

### 1. 의존성 파일 분석

- Node.js 기본 분석: `package.json`
- Node.js 간접 의존성 분석: `package.json`과 `package-lock.json`을 함께 선택하거나 드롭
- Python 분석: `requirements.txt`
- 파일 대신 오른쪽 에디터에 내용을 직접 붙여넣는 방식도 지원

파일을 드롭하면 내용이 정상인 경우 즉시 분석됩니다. 직접 입력했다면 파일 형식을 선택한 뒤 **취약점 스캔 시작** 버튼을 누릅니다.

> `package.json`만으로는 선언된 1차 의존성만 확인할 수 있습니다. Node.js의 실제 간접 의존성 경로를 표시하려면 동일 프로젝트의 `package-lock.json`을 함께 입력해야 합니다. 현재 `requirements.txt` 분석은 파일에 명시된 패키지를 기준으로 합니다.

### 2. 실제 호출 소스코드 분석(선택)

**실제 호출 소스코드** 영역에서 파일을 선택하거나 코드를 직접 붙여넣습니다.

- JS/TS: `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`
- Python: `.py`
- JS/TS의 `import`, `require` 구문과 Python의 `import`, `from` 구문을 매칭

이 기능은 가벼운 정적 문자열 매칭이며 전체 코드 흐름 분석은 아닙니다. 소스코드를 추가하거나 변경한 뒤 다시 스캔해야 결과에 반영됩니다.

### 3. 결과 확인

- 요약 카드와 차트에서 전체 패키지 및 위험도 분포 확인
- 위험도 항목을 눌러 그래프 노드 필터링
- 그래프 확대·축소 및 드래그
- 취약 노드를 눌러 감염 경로, OSV/CVE 정보, 호출 여부와 권장 패치 확인
- 조치 명령 복사 버튼으로 `npm install` 또는 `pip install` 명령 복사
- 다크/라이트 테마 전환

### 4. PDF 보고서 저장

1. 보고서 영역에서 **경영진 요약** 또는 **기술 부록**을 선택합니다.
2. **항목** 버튼을 열어 포함할 보고서 구성을 선택합니다.
3. **고품질 PDF 저장**을 누릅니다.
4. 브라우저 인쇄 창의 대상을 **PDF로 저장**으로 선택합니다.
5. 배율은 기본값, 여백은 기본 또는 없음으로 두고 저장합니다.

## 데모 데이터로 확인하기

`demo-data` 폴더에는 직접·간접 의존성과 소스 호출 분석을 확인하기 위한 샘플이 있습니다.

1. `demo-data/package.json`과 `demo-data/package-lock.json`을 함께 드롭합니다.
2. 실제 호출 소스코드에서 `demo-data/src/demo.ts`를 선택합니다.
3. 스캔을 실행하고 취약 노드와 감염 경로를 확인합니다.

OSV 데이터는 계속 갱신되므로 취약점 개수와 등급은 실행 시점에 따라 달라질 수 있습니다.

## 빌드 및 검사

전체 TypeScript 타입 검사를 실행합니다.

```powershell
npm run typecheck
```

클라이언트와 서버를 프로덕션용으로 빌드합니다.

```powershell
npm run build
```

빌드 결과:

- 프론트엔드: `client/dist`
- 백엔드: `server/dist`

빌드된 API 서버를 실행합니다.

```powershell
npm run start -w server
```

현재 Express 서버는 `client/dist`를 직접 제공하지 않습니다. 프로덕션 배포 시 `client/dist`는 Nginx, 정적 호스팅 서비스 등으로 별도 제공하고 `/api` 요청을 Express 서버로 전달해야 합니다.

## 주요 API

| Method | 경로 | 용도 |
|---|---|---|
| `GET` | `/api/health` | API 상태 확인 |
| `POST` | `/api/scan` | 의존성 파싱 및 OSV 취약점 조회 |
| `POST` | `/api/translate` | 취약점 설명 한국어 번역 |

스캔 서버는 동일 패키지와 버전의 OSV 조회 결과를 메모리에 캐싱합니다. 서버를 재시작하면 캐시는 초기화됩니다.

## 문제 해결

### `5173` 또는 `4000` 포트를 사용할 수 없는 경우

기존 개발 서버를 종료한 뒤 다시 실행합니다. `5173` 포트는 Vite 설정상 고정되어 있어 다른 프로세스가 사용 중이면 실행이 중단됩니다.

### 화면은 열리지만 스캔이 실패하는 경우

- API 상태 주소 `http://localhost:4000/api/health`를 확인합니다.
- 서버 터미널의 오류 메시지를 확인합니다.
- OSV API 인터넷 연결 여부를 확인합니다.
- JSON 문법과 지원 파일명(`package.json`, `requirements.txt`)을 확인합니다.

### 내부망의 다른 PC에서 접속되지 않는 경우

- 두 PC가 같은 네트워크인지 확인합니다.
- `localhost`가 아닌 실행 PC의 IPv4 주소를 사용합니다.
- Windows 네트워크 프로필이 개인 네트워크인지 확인합니다.
- 방화벽에서 필요한 포트를 허용했는지 확인합니다.

## 보안 및 데이터 처리 참고

현재 의존성 파일과 선택한 소스코드는 분석을 위해 로컬 Express 서버로 전송되며, 패키지명과 버전은 취약점 조회를 위해 Google OSV API에 사용됩니다. 서버 코드에는 업로드 내용을 파일이나 데이터베이스에 영구 저장하는 로직이 없지만, 기밀 프로젝트를 다룰 때는 실행 환경과 네트워크 정책을 먼저 확인하십시오.
