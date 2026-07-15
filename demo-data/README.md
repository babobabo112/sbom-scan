# SBOM-Scan demo data

이 데이터는 현재 스캐너의 직접/간접 의존성, 정적 호출 매칭, 감염 경로 및 조치 명령 기능을 확인하기 위한 입력 전용 샘플입니다. 실제 설치용 프로젝트가 아닙니다.

## 사용 순서

1. 메인 드롭존에 `package.json`과 `package-lock.json`을 동시에 드롭합니다.
2. `실제 호출 소스코드`에서 `소스 파일 선택`을 누르고 `src/demo.ts`를 선택합니다.
3. 소스 파일을 나중에 선택했다면 `취약점 스캔 시작`을 다시 누릅니다.
4. 위험 등급 범례를 클릭해 필터링합니다.
5. 취약 노드를 클릭해 Infection Path와 조치 명령을 확인합니다.

## 확인할 상태

- `axios`, `express`, `mkdirp`: 소스코드에서 직접 호출
- `follow-redirects`: axios를 통해 간접 호출
- `body-parser`, `qs`: express를 통해 간접 호출
- `minimist`: mkdirp를 통해 간접 호출
- `lodash`, `node-fetch`: 설치됐지만 소스코드에서 호출되지 않음

OSV 데이터는 갱신될 수 있으므로 취약점 개수와 등급은 실행 시점에 따라 달라질 수 있습니다.
