# HR COMP ERP SYSTEM ADMIN V1 — WEB01 개발 검토본

**운영 배포 금지.** H47D V2 적용·복구 리허설 PASS 기준 소스이며, 기존 운영 DB에 H47B를 실행하지 않습니다. 실제 SYSTEM ADMIN 계정 생성은 운영 전환 승인 후에만 합니다.

## 범위
- 단일 ERP 범위 `erp_id=1` (HRCOMP). HRC(1)와 HWJ(2)는 거래회사이며 별도의 ERP 테넌트가 아닙니다.
- 시스템관리자 이메일/비밀번호 로그인. 일반 업무 AUTH와 분리된 storageKey `hrcomp-system-admin-v1`.
- 모듈 기본정보 등록/수정/삭제(비활성 모듈만, DB 검증), 사용모듈 설정, 유지보수 요청 등록/상태/상세/작업이력/취소/종료 화면.
- 독립 직송관리 `directshipment`는 수정 및 활성화 UI 차단. 기존 출하화면 직송 기능과 별개입니다.
- 회사 등록·회사 관리자 생성·사원/개별권한 변경·CEO 승인 기능 없음.
- 유지보수 시작/ERP 접속 버튼은 PORTAL/COMMON 연계 전까지 비활성화. 토큰을 URL로 전달하지 않습니다.
- `fn_is_system_admin()`은 내부 함수이므로 호출하지 않고 `rpc_admin_module_query()`의 서버 권한검증을 사용합니다.

## 파일 적용
신규 독립 SYSTEM ADMIN 프로젝트용 전체 초기 파일입니다. 기존 HR COMP ERP 소스나 HBH 프로젝트에 덮어쓰지 마십시오. 기존 운영 파일 변경 없음. COMMON_V2는 HBH ADMIN V2 제공본의 필요한 의존 파일만 그대로 포함합니다. GitHub Pages 실제 저장소/주소는 추후 확정합니다.

## 검증 범위
JavaScript 구문, COMMON 상대경로, RPC 이름·인수 DB SQL 대조, 오프라인 화면 구성 테스트. 실제 DB 접속·AUTH·브라우저 실동작 미검증(현재 실행 환경에서 로컬 브라우저 접속이 차단됨). DB 권한 전환 전에는 관리자 전용 RPC 실행이 거부되는 것이 정상입니다.

## 후속 작업
회사 ADMIN 권한관리 및 유지보수 승인 화면 → PORTAL/COMMON/내 계정관리/Edge 연계 → 독립 세션 및 승인 만료/회수 실동작 검증 → 전환 시점에 DB 백업·적용/복구 파일 확정 및 동시 운영 전환. H47C V2는 보관용 초안입니다. 복구본은 SQL Editor 용량 제한 대응 후 실제 전환 시점의 최신 DB 구조 확인이 필요합니다.
