import {client, rpcRead, createSupportRequest, checkConnection} from './api.js?v=04b1';
import {page,panel,form,dataTable,action,executionCell,paginateRecords,notice} from '../../common_v2/assemblies/components.js';
import {esc,control,searchFields,pagination} from '../../common_v2/atoms/interactive.js';
import {bindActions,bindInputs,syncDirtyButton} from '../../common_v2/atoms/actions.js';
import {supportScreen,canCreate,validPurpose,validEnd,openState,statusOf} from './support.js?v=04b1';
// WEB04B: live reads and pending support request creation only.
const ERP_ID=1, scope=Object.freeze({id:ERP_ID,company_code:'HRCOMP',company_name:'HR COMP ERP',active_yn:'Y'});
const $=id=>document.getElementById(id), app=$('app'), auth=$('auth-panel'), status=$('portal-status'), logout=$('logout-button');
let category='',categoryInput='',sort={key:'display_order',dir:1};
const labels={master:'모듈 기본정보관리',modules:'사용모듈관리',support:'유지보수관리'};
const col=(key,label)=>({key,label}); const flags=['Y','N'];
let mode='modules',master=[],rows=[],draft={},original={},editor=null,supportView='list',selected=null,logs=[],more=false,pn=1,busy=false,allowed=false;
const message=(s='',error=false)=>{status.textContent=s;status.classList.toggle('error',error)};
const dirty=()=>JSON.stringify(draft)!==JSON.stringify(original);
const cancelOK=()=>!dirty()||window.confirm('저장하지 않은 변경사항을 취소하시겠습니까?');
const clearDraft=()=>{draft={};original={};editor=null;};
const setBusy=v=>{busy=v;app.setAttribute('aria-busy',String(v));logout.disabled=v;};
async function rpc(name,args={}){return rpcRead(name,args);}
// fn_is_system_admin is private. This guarded public RPC is the authorization probe.
async function verify(){const result=await rpc('rpc_admin_module_query');if(!Array.isArray(result))throw Error('시스템 관리자 권한 확인 실패');return result;}
const masterFields=[{id:'module_code',label:'모듈코드',required:true},{id:'module_name',label:'모듈명',required:true},{id:'category',label:'Category',required:true},{id:'display_order',label:'순서',type:'number',required:true},{id:'dev_status',label:'개발상태',type:'select',options:[{value:'PLANNED',label:'개발예정'},{value:'COMPLETED',label:'개발완료'}],includeEmptyOption:false},{id:'web_url',label:'WEB 주소',width:'wide'},{id:'active_yn',label:'사용',type:'select',options:flags,includeEmptyOption:false}];
const fixedModule=code=>code==='directshipment'; // separately disabled by agreed HR COMP policy
const validMaster=()=>dirty()&&/^[a-z][a-z0-9]{0,49}$/.test(draft.module_code||'')&&!fixedModule(draft.module_code)&&!!draft.module_name?.trim()&&!!draft.category?.trim()&&String(draft.display_order).trim()!==''&&Number.isInteger(Number(draft.display_order))&&Number(draft.display_order)>=0&&flags.includes(draft.active_yn)&&['PLANNED','COMPLETED'].includes(draft.dev_status)&&(!draft.web_url||/^https:\/\/[^\s]+$/.test(draft.web_url))&&(draft.dev_status!=='COMPLETED'||!!draft.web_url);
const categoryOf=r=>r.category||master.find(m=>m.module_code===r.module_code)?.category||'미분류';
const choice=r=>`<label class="cv2-auth-permission ${(draft[r.module_code]??r.active_yn)==='Y'?'is-enabled':'is-disabled'}${Object.hasOwn(draft,r.module_code)?' is-changed':''}${fixedModule(r.module_code)?' is-fixed':''}"><span>${(draft[r.module_code]??r.active_yn)==='Y'?'사용':'미사용'}</span><input type="checkbox" data-module="${esc(r.module_code)}" aria-label="${esc(r.module_name)} 사용 여부" ${(draft[r.module_code]??r.active_yn)==='Y'?'checked':''} disabled></label>`;
const filtered=rs=>rs.map(r=>({...r,category:categoryOf(r)})).filter(r=>!category||r.category===category);
const sorted=rs=>rs.slice().sort((a,b)=>{const x=a[sort.key],y=b[sort.key];return sort.dir*(typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'ko',{numeric:true}));});
const paged=rs=>{const p=paginateRecords(sorted(rs),pn);pn=p.pageNumber;return p;};
const filterRow=()=>`<div class="usage-filter-row">${searchFields([{id:'module_category',label:'Category',type:'select',options:[...new Set(rows.map(categoryOf))]}],{module_category:categoryInput})}${action('검색','module-search',{variant:'primary'})}</div>`;

function login(msg=''){
 allowed=false;clearDraft();master=[];rows=[];logs=[];app.hidden=true;app.replaceChildren();logout.hidden=true;$('guide-button').hidden=true;$('user-label').textContent='';auth.hidden=false;
 auth.innerHTML='<div class="login-card"><div class="login-brand">HR COMP ERP · 실제 연결</div><h2>시스템 관리자 로그인</h2><p>연결 검증 단계입니다. 전용 계정과 DB 권한 활성화 후 로그인할 수 있습니다.</p><button id="connection-button" type="button">Supabase 연결 확인</button><form id="login-form"><label for="email">이메일</label><input id="email" type="email" autocomplete="username" required><label for="pw">비밀번호</label><input id="pw" type="password" autocomplete="current-password" required><button id="login-button" type="submit">로그인</button></form></div>';
 message(msg,!!msg);
 $('connection-button').onclick=async()=>{const b=$('connection-button');b.disabled=true;try{await checkConnection();message('Supabase AUTH 연결 정상 (공개 설정 응답 확인). 관리자 권한은 별도 확인 필요.');}catch{message('Supabase AUTH 연결 확인 실패. 네트워크와 설정을 확인하십시오.',true);}finally{b.disabled=false;}};
 $('login-form').onsubmit=async e=>{e.preventDefault();const b=$('login-button');b.disabled=true;$('connection-button').disabled=true;try{const {error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('pw').value});$('pw').value='';if(error)throw error;await start();}catch{await signOut();login('로그인 또는 SYSTEM ADMIN 권한 확인 실패. 전용 계정과 DB 적용 상태를 확인하십시오.');}finally{b.disabled=false;}};
}
async function signOut(){try{await client.auth.signOut({scope:'local'});}catch{/* in-memory session is also discarded by reload on explicit logout */}}
async function start(){master=await verify();allowed=true;auth.hidden=true;auth.replaceChildren();app.hidden=false;logout.hidden=false;$('guide-button').hidden=false;$('user-label').textContent='SYSTEM ADMIN · 연결 검증';await load('modules');message();}
async function load(next=mode){master=await verify();if(next!==mode){category='';categoryInput='';sort={key:'display_order',dir:1};}mode=next;pn=1;clearDraft();supportView='list';selected=null;logs=[];more=false;if(mode==='modules')rows=await rpc('rpc_admin_company_module_query',{p_erp_id:ERP_ID})??[];else if(mode==='support')rows=await rpc('rpc_support_request_query',{p_erp_id:ERP_ID})??[];else rows=master;render();}
function render(){if(!allowed)return;
 const children=[panel({title:'시스템관리 메뉴',kind:'admin-nav',tools:Object.entries(labels).map(([k,v])=>action(v,'nav:'+k,{variant:mode===k?'primary':'secondary'}))})];
 if(mode==='modules'){
 const display=filtered(rows).map(r=>({...r,active_yn:draft[r.module_code]??r.active_yn}));const p=paged(display);
 const grid=dataTable({columns:[col('category','Category'),col('module_code','모듈코드'),col('module_name','모듈명'),{...col('active_yn','사용'),render:(_,r)=>choice(r)}],records:p.records,sort});
 children.push(panel({title:'사용모듈관리',kind:'usage-merged',meta:`전체 ${display.length}건`,tools:[],children:filterRow()+grid+pagination(p.pageNumber,p.pages)+notice('실제 DB 조회 전용입니다. 운영 전환 전에는 모듈 설정을 변경하지 않습니다.')}));
 }else if(mode==='master'){const display=filtered(master);const p=paged(display);const grid=dataTable({columns:[col('category','Category'),col('module_code','모듈코드'),col('module_name','모듈명'),col('display_order','순서'),{...col('dev_status','개발상태'),render:v=>esc(({COMPLETED:'개발완료',PLANNED:'개발예정'})[v]??v)},col('web_url','WEB 주소'),col('active_yn','사용')],records:p.records,sort});children.push(panel({title:'모듈 기본정보관리',kind:'master-merged',meta:`전체 ${display.length}건`,tools:[],children:filterRow()+grid+pagination(p.pageNumber,p.pages)}));}

 else {
 children.push(...supportScreen({company:scope,rows,view:supportView,selected,draft,logs,more,pageNumber:pn,preview:false}));
 }
 app.innerHTML=page({title:labels[mode],primary:[],hiddenHeaderActions:['reset','close'],children});
 if(editor==='edit'){const input=app.querySelector('[data-key="module_code"]');if(input)input.disabled=true;}
}
const find=id=>rows.find(r=>r.request_id===id);
async function supportAction(a){const [_,op,id]=a.split(':');
 if(op==='back'){if(cancelOK())await load('support');return;}
 if(op==='create'){if(!canCreate(scope,rows))return;supportView='create';draft={support_mode:'READ',support_purpose:''};original={...draft};render();return;}
 if(op==='save'){if(supportView!=='create'||!validPurpose(draft)||!canCreate(scope,rows))return;
  if(!window.confirm('실제 유지보수 요청을 등록하시겠습니까? 승인대기 상태로 저장됩니다.'))return;
  const id=await createSupportRequest({p_erp_id:ERP_ID,p_purpose:draft.support_purpose.trim(),p_requested_mode:draft.support_mode});
  if(typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id))throw Error('요청등록 응답 확인 필요');
  clearDraft();
  try{await load('support');message('유지보수 요청등록 완료. 승인대기 상태입니다.');}catch{message('요청등록 응답 확인됨. 목록 새로고침 후 확인하십시오.',true);}
  return;}

 if(op==='detail'){if(!find(id))return;logs=await rpc('rpc_support_work_log_query',{p_request_id:id,p_before_id:null})??[];selected=id;supportView='detail';more=logs.length===200;clearDraft();render();return;}
 if(op==='more'&&selected&&more&&logs.length){const next=await rpc('rpc_support_work_log_query',{p_request_id:selected,p_before_id:logs.at(-1).id})??[];logs.push(...next);more=next.length===200;render();return;}
 throw Error('운영 전환 전에는 조회만 가능합니다.');
}
async function run(a,button){if(busy||!allowed)return;setBusy(true);message();try{
 if(button?.dataset.sort&&mode!=='support'){const key=button.dataset.sort;sort={key,dir:sort.key===key?-sort.dir:1};pn=1;render();return;}
 if(a==='module-search'){category=categoryInput;pn=1;render();return;}
 if(a.startsWith('nav:')||a==='refresh'){if(cancelOK())await load(a==='refresh'?mode:a.slice(4));return;}
 if(a==='prev'||a==='next'){pn+=a==='prev'?-1:1;render();return;}
 if(mode==='support'&&a.startsWith('support:')){await supportAction(a);return;}
 throw Error('운영 전환 전에는 조회만 가능합니다.');
 }catch(e){if(a==='support:save'){message('요청등록 결과 확인 필요. DB 등록권한 및 목록을 새로고침하여 확인하십시오.',true);return;}if(['42501','PGRST301','PGRST202','401','403'].includes(String(e.code))){await signOut();login('권한이 없거나 아직 DB 연계가 활성화되지 않았습니다.');}else message('조회 처리 실패. 권한 및 연결 상태를 확인하십시오.',true);}finally{setBusy(false);}}
bindActions(app,run);
bindInputs(app,(_,el)=>{if(busy||!allowed)return;if(el.dataset.filter==='module_category'){categoryInput=el.value;return;}if(mode==='support'&&supportView==='create'&&['support_mode','support_purpose'].includes(el.dataset.key)){draft[el.dataset.key]=el.value;syncDirtyButton(app,'support:save',validPurpose(draft)&&canCreate(scope,rows));}});
logout.onclick=async()=>{if(busy)return;await signOut();location.reload();};
client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'&&allowed)login('로그인 세션이 종료되었습니다.');});
login();
$('guide-button').onclick=()=>$('admin-guide-dialog').showModal();
$('guide-close').onclick=()=>$('admin-guide-dialog').close();
