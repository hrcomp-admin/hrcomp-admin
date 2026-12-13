// WEB02 preview only. In-memory synthetic fixtures; no Supabase, fetch, storage or real credentials.
import {statusOf} from '../web02-v2/support.js';
const seed=[['commoncode','공통코드관리'],['employee','사원정보관리'],['auth','사용자 권한관리'],['customer','고객사관리'],['vendor','매입처관리'],['part','품목관리'],['price','단가관리'],['sbom','SBOM관리'],['customerorder','고객주문관리'],['purchaseorder','구매발주관리'],['purchasein','구매입고관리'],['shipment','출하관리'],['stockstatus','재고현황'],['stockcount','재고실사'],['quality','품질관리'],['taxinvoice','세금계산서관리'],['receivable','대금·미수관리'],['paymentterm','결제조건관리'],['monthclose','월마감관리'],['parcel','택배관리'],['document','서류관리'],['odashboard','업무 Dashboard'],['mdashboard','경영 Dashboard'],['directshipment','독립 직송관리']];
const copy=x=>structuredClone(x), now=()=>new Date().toISOString(), offset=m=>new Date(Date.now()+m*60000).toISOString();
let modules,usage,requests,logs;
const sample=(extra)=>({request_id:crypto.randomUUID(),erp_id:1,erp_code:'HRCOMP',erp_name:'HR COMP ERP',requester_id:'TEST-SYSTEM-ADMIN',requester_name:'TEST 시스템관리자',purpose:'TEST: 화면 검증',requested_mode:'READ',requested_at:now(),status:'PENDING',decided_at:null,approved_mode:null,expires_at:null,started_at:null,ended_at:null,decision_note:null,result_note:null,effective_mode:null,...extra});
export function resetPreview(){
 modules=seed.map(([module_code,module_name],i)=>({module_code,module_name,category:['odashboard','mdashboard'].includes(module_code)?'Dashboard':i<8||module_code==='paymentterm'?'기준정보':'업무관리',display_order:module_code==='odashboard'?10:module_code==='mdashboard'?20:110+i*10,dev_status:'COMPLETED',web_url:`https://example.invalid/${module_code}/`,active_yn:'Y'}));
 usage=Object.fromEntries(modules.map(m=>[m.module_code,m.module_code==='directshipment'?'N':'Y']));
 const closed=sample({purpose:'TEST: 기존 유지보수 종료 이력',requested_mode:'WRITE',status:'CLOSED',requested_at:offset(-180),decided_at:offset(-175),approved_mode:'WRITE',expires_at:offset(-115),started_at:offset(-170),ended_at:offset(-150),result_note:'TEST 완료'});
 requests=[closed,sample({purpose:'TEST: 만료된 승인 이력',status:'APPROVED',requested_at:offset(-90),decided_at:offset(-85),approved_mode:'READ',expires_at:offset(-25)})];
 logs=[{id:1,request_id:closed.request_id,erp_id:1,company_id:1,actor_id:'TEST-SYSTEM-ADMIN',changed_at:offset(-160),table_name:'trn_customer_order',operation:'UPDATE',row_key:{id:'TEST-001'}}];
}
const ensure=(b,msg)=>{if(!b)throw Error(msg)};
const get=id=>{const r=requests.find(x=>x.request_id===id);ensure(r,'TEST 요청 없음');return r;};
const sort=()=>modules.slice().sort((a,b)=>a.display_order-b.display_order||a.module_code.localeCompare(b.module_code));
const open=r=>['PENDING','APPROVED','ACTIVE'].includes(statusOf(r));
export async function previewRpc(name,a={}){
 switch(name){
 case 'rpc_admin_module_query':return copy(sort());
 case 'rpc_admin_company_module_query':ensure(a.p_erp_id===1,'TEST ERP 범위 오류');return copy(sort().filter(m=>m.active_yn==='Y').map(({module_code,module_name,display_order})=>({module_code,module_name,display_order,active_yn:usage[module_code]||'N'})));
 case 'rpc_admin_module_save':{
 const next=copy(modules),nextUsage={...usage};for(const x of a.p_items){ensure(x.module_code!=='directshipment'&&/^[a-z][a-z0-9]{0,49}$/.test(x.module_code),'TEST 모듈코드 오류');ensure(x.module_name?.trim()&&x.category?.trim()&&Number.isInteger(x.display_order)&&x.display_order>=0&&['Y','N'].includes(x.active_yn)&&['PLANNED','COMPLETED'].includes(x.dev_status)&&(!x.web_url||/^https:\/\/[^\s]+$/.test(x.web_url))&&(x.dev_status!=='COMPLETED'||x.web_url),'TEST 입력값 오류');const i=next.findIndex(m=>m.module_code===x.module_code);if(i>=0)next[i]={...next[i],...x};else{next.push(copy(x));nextUsage[x.module_code]='N';}}modules=next;usage=nextUsage;return a.p_items.length;}
 case 'rpc_admin_module_delete':{const m=modules.find(x=>x.module_code===a.p_module_code);ensure(m&&m.module_code!=='directshipment'&&m.dev_status==='PLANNED'&&usage[m.module_code]!=='Y'&&!seed.some(([c])=>c===m.module_code),'TEST: 개발완료/사용/권한연결 모듈 삭제 불가');modules=modules.filter(x=>x!==m);delete usage[m.module_code];return null;}
 case 'rpc_admin_company_module_save':{ensure(a.p_erp_id===1,'TEST ERP 범위 오류');for(const x of a.p_items)ensure(x.module_code!=='directshipment'&&modules.some(m=>m.module_code===x.module_code&&m.active_yn==='Y')&&['Y','N'].includes(x.active_yn),'TEST 설정 오류');for(const x of a.p_items)usage[x.module_code]=x.active_yn;return a.p_items.length;}
 case 'rpc_support_request_query':ensure(a.p_erp_id===1,'TEST ERP 범위 오류');return copy(requests.map(r=>({...r,status:statusOf(r),effective_mode:statusOf(r)==='ACTIVE'?r.approved_mode:null})).sort((x,y)=>y.requested_at.localeCompare(x.requested_at)));
 case 'rpc_support_request_create':{ensure(a.p_erp_id===1&&!requests.some(open),'TEST 진행 중인 요청 있음');ensure(['READ','WRITE'].includes(a.p_requested_mode)&&a.p_purpose?.trim()&&[...a.p_purpose.trim()].length<=2000,'TEST 요청 입력 오류');const r=sample({purpose:a.p_purpose.trim(),requested_mode:a.p_requested_mode});requests.push(r);return r.request_id;}
 case 'rpc_support_work_log_query':get(a.p_request_id);return copy(logs.filter(x=>x.request_id===a.p_request_id&&(a.p_before_id==null||x.id<a.p_before_id)).sort((x,y)=>y.id-x.id).slice(0,200));
 case 'rpc_support_request_end':{const r=get(a.p_request_id),s=statusOf(r);ensure(open(r)&&[...(a.p_note||'').trim()].length<=4000&&(s!=='ACTIVE'||a.p_note?.trim()),'TEST 종료 조건 오류');Object.assign(r,{status:s==='PENDING'?'CANCELLED':'CLOSED',ended_at:now(),result_note:a.p_note||null,effective_mode:null});return null;}
 case 'rpc_support_request_start':{const r=get(a.p_request_id);ensure(['APPROVED','ACTIVE'].includes(statusOf(r)),'TEST 승인 필요');Object.assign(r,{status:'ACTIVE',started_at:r.started_at||now(),effective_mode:r.approved_mode});return null;}
 default:throw Error('WEB02 TEST 미지원 RPC: '+name);
 }
}
// Explicit company-side simulation. Never a real SYSTEM ADMIN approval endpoint.
export function simulateCompany(id,op){const r=get(id),s=statusOf(r);if(op==='approve-read'||op==='approve-write'||op==='reject'){ensure(s==='PENDING','TEST 승인대기 요청만 처리');const mode=op==='approve-write'?'WRITE':'READ';ensure(op==='reject'||mode!=='WRITE'||r.requested_mode==='WRITE','TEST READ 요청에 WRITE 승인 불가');Object.assign(r,op==='reject'?{status:'REJECTED',decided_at:now(),ended_at:now(),decision_note:'TEST 거절'}:{status:'APPROVED',decided_at:now(),approved_mode:mode,expires_at:offset(60),decision_note:'TEST 회사 ADMIN 승인'});}else if(op==='revoke'){ensure(['APPROVED','ACTIVE'].includes(s),'TEST 회수 불가');Object.assign(r,{status:'REVOKED',ended_at:now(),effective_mode:null,result_note:'TEST 회사 ADMIN 회수'});}else if(op==='expire'){ensure(['APPROVED','ACTIVE'].includes(s),'TEST 만료 불가');Object.assign(r,{expires_at:offset(-1),effective_mode:null});}else throw Error('TEST 상태 전환 오류');}
