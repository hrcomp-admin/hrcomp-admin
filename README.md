# HR COMP ERP SYSTEM ADMIN V1 — WEB02 화면 TEST 전용

- 실제 Supabase client를 생성하지 않으며 AUTH, 운영 RPC, ERP 접속, localStorage를 사용하지 않습니다.
- 로그인 대신 TEST 화면 열기. 모든 DATA는 메모리 내 가상 DATA이며 새로고침/재입장 시 초기화됩니다.
- 모듈 기본정보, 사용모듈, 유지보수 요청/상세/취소/종료, 가상 시작 및 작업이력 확인.
- 회사 ADMIN 상태 모의 전환은 별도 TEST 전용 영역입니다. 실운영 SYSTEM ADMIN에는 승인/거절/회수 권한이 없으며 해당 버튼은 실제 연계 전 제거합니다.
- 독립 직송관리 비활성, 실제 ERP 접속 차단 유지. 운영 계정 생성 및 DB 전환은 하지 않습니다.
- WEB01 위에 변경 파일만 덮어쓰기: index.html, README.md, js/admin.js, js/support.js, js/preview.js(신규). COMMON 변경 없음.
- 운영 AUTH/RPC 연계는 별도 검증 후 전환합니다. WEB01 원본은 별도로 보관하십시오.
