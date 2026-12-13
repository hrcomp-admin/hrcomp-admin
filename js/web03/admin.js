import {resetPreview,previewRpc,simulateCompany} from './preview.js';
import {page,panel,form,list,search,dataTable,action,executionCell,paginateRecords,notice} from '../../common_v2/assemblies/components.js';
import {esc,control,searchFields,pagination} from '../../common_v2/atoms/interactive.js';
import {bindActions,bindInputs,syncDirtyButton} from '../../common_v2/atoms/actions.js';
import {supportScreen,canCreate,validPurpose,validEnd,openState,statusOf} from '../web02-v2/support.js';
// WEB03: no real AUTH / RPC connection.
const ERP_ID=1, scope=Object.freeze({id:ERP_ID,company_code:'HRCOMP',company_name:'HR COMP ERP',active_yn:'Y'});
const $=id=>document.getElementById(id), app=$('app'), auth=$('auth-panel'), status=$('portal-status'), logout=$('logout-button');
let category='',categoryInput='',searchExpanded=true,sort={key:'display_order',dir:1};
const labels={master:'모듈 기본정보관리',modules:'사용모듈관리',support:'유지보수관리'};
const col=(key,label)=>({key,label}); const flags=['Y','N'];
let mode='modules',master=[],rows=[],draft={},original={},editor=null,supportView='list',selected=null,logs=[],more=false,pn=1,busy=false,allowed=false;
const message=(s='',error=false)=>{status.textContent=s;status.classList.toggle('error',error)};
const dirty=()=>JSON.stringify(draft)!==JSON.stringify(original);
const cancelOK=()=>!dirty()||window.confirm('저장하지 않은 변경사항을 취소하시겠습니까?');
const clearDraft=()=>{draft={};original={};editor=null;};
const setBusy=v=>{busy=v;app.setAttribute('aria-busy',String(v));logout.disabled=v;};
async function rpc(name,args={}){return previewRpc(name,args);}
// fn_is_system_admin is private. This guarded public RPC is the authorization probe.
async function verify(){const result=await rpc('rpc_admin_module_query');if(!Array.isArray(result))throw Error('시스템 관리자 권한 확인 실패');return result;}
const masterFields=[{id:'module_code',label:'모듈코드',required:true},{id:'module_name',label:'모듈명',required:true},{id:'category',label:'Category',required:true},{id:'display_order',label:'순서',type:'number',required:true},{id:'dev_status',label:'개발상태',type:'select',options:[{value:'PLANNED',label:'개발예정'},{value:'COMPLETED',label:'개발완료'}],includeEmptyOption:false},{id:'web_url',label:'WEB 주소',width:'wide'},{id:'active_yn',label:'사용',type:'select',options:flags,includeEmptyOption:false}];
const fixedModule=code=>code==='directshipment'; // separately disabled by agreed HR COMP policy
const validMaster=()=>dirty()&&/^[a-z][a-z0-9]{0,49}$/.test(draft.module_code||'')&&!fixedModule(draft.module_code)&&!!draft.module_name?.trim()&&!!draft.category?.trim()&&String(draft.display_order).trim()!==''&&Number.isInteger(Number(draft.display_order))&&Number(draft.display_order)>=0&&flags.includes(draft.active_yn)&&['PLANNED','COMPLETED'].includes(draft.dev_status)&&(!draft.web_url||/^https:\/\/[^\s]+$/.test(draft.web_url))&&(draft.dev_status!=='COMPLETED'||!!draft.web_url);
const categoryOf=r=>r.category||master.find(m=>m.module_code===r.module_code)?.category||'미분류';
const choice=r=>`<label class="cv2-auth-permission ${(draft[r.module_code]??r.active_yn)==='Y'?'is-enabled':'is-disabled'}${Object.hasOwn(draft,r.module_code)?' is-changed':''}${fixedModule(r.module_code)?' is-fixed':''}"><span>${(draft[r.module_code]??r.active_yn)==='Y'?'사용':'미사용'}</span><input type="checkbox" data-module="${esc(r.module_code)}" aria-label="${esc(r.module_name)} 사용 여부" ${(draft[r.module_code]??r.active_yn)==='Y'?'checked':''} ${fixedModule(r.module_code)?'disabled':''}></label>`;
const filtered=rs=>rs.map(r=>({...r,category:categoryOf(r)})).filter(r=>!category||r.category===category);
const sorted=rs=>rs.slice().sort((a,b)=>{const x=a[sort.key],y=b[sort.key];return sort.dir*(typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'ko',{numeric:true}));});
const paged=rs=>{const p=paginateRecords(sorted(rs),pn);pn=p.pageNumber;return p;};
const searchCard=()=>search({title:'검색조건',expanded:searchExpanded,fields:[{id:'module_category',label:'Category',type:'select',options:[...new Set(rows.map(categoryOf))]}],values:{module_category:categoryInput},tools:[action('검색','module-search',{variant:'primary'})]});

function login(msg=''){
 allowed=false;clearDraft();app.hidden=true;app.replaceChildren();logout.hidden=true;$('guide-button').hidden=true;$('user-label').textContent='';auth.hidden=false;auth.innerHTML='<div class="login-card"><div class="login-brand">HR COMP ERP · TEST</div><h2>시스템 관리자 화면 검토</h2><p>WEB03 V3는 가상 DATA 전용입니다. 실제 이메일·비밀번호 입력 및 운영 DB 접속은 차단되어 있습니다.</p><button id="login-button" type="button">TEST 화면 열기</button></div>';message(msg,!!msg);
 $('login-button').onclick=async()=>{const b=$('login-button');b.disabled=true;try{resetPreview();await start();}catch(e){login(e.message||'TEST 화면 오류');}finally{b.disabled=false;}};
}
async function start(){master=await verify();allowed=true;auth.hidden=true;auth.replaceChildren();app.hidden=false;logout.hidden=false;$('guide-button').hidden=false;$('user-label').textContent='SYSTEM ADMIN · TEST ONLY';await load('modules');}
async function load(next=mode){master=await verify();if(next!==mode){category='';categoryInput='';searchExpanded=true;sort={key:'display_order',dir:1};}mode=next;pn=1;clearDraft();supportView='list';selected=null;logs=[];more=false;if(mode==='modules')rows=await rpc('rpc_admin_company_module_query',{p_erp_id:ERP_ID})??[];else if(mode==='support')rows=await rpc('rpc_support_request_query',{p_erp_id:ERP_ID})??[];else rows=master;render();}
function render(){if(!allowed)return;const disclosure=app.querySelector('.cv2-search-disclosure');if(disclosure)searchExpanded=disclosure.open;
 const children=[panel({title:'시스템관리 메뉴',kind:'admin-nav',tools:Object.entries(labels).map(([k,v])=>action(v,'nav:'+k,{variant:mode===k?'primary':'secondary'}))})];
 if(mode==='master'&&!editor)children.push(searchCard());
 if(mode==='modules'){
 const display=filtered(rows).map(r=>({...r,active_yn:draft[r.module_code]??r.active_yn}));const p=paged(display);
 const filters=searchFields([{id:'module_category',label:'Category',type:'select',options:[...new Set(rows.map(categoryOf))]}],{module_category:categoryInput});
 const filterRow=`<div class="usage-filter-row">${filters}${action('검색','module-search',{variant:'primary'})}</div>`;
 const grid=dataTable({columns:[col('category','Category'),col('module_code','모듈코드'),col('module_name','모듈명'),col('display_order','순서'),{...col('active_yn','사용'),render:(_,r)=>choice(r)}],records:p.records,sort});
 children.push(panel({title:'사용모듈관리',kind:'usage-merged',meta:`전체 ${display.length}건`,tools:[action('전체사용','module-all-y'),action('전체미사용','module-all-n'),action('수정취소','module-cancel',{disabled:!dirty()}),action('수정저장','module-save',{variant:'primary',disabled:!dirty()})],children:filterRow+grid+pagination(p.pageNumber,p.pages)+notice('전체사용·전체미사용은 검색조건과 관계없이 전체 모듈에 적용합니다. 독립 직송관리는 비활성 유지합니다.')}));
 }else if(mode==='master'&&editor){const edit=editor==='edit';children.push(form({title:edit?'모듈 수정':'모듈 등록',meta:edit?esc(original.module_code):'',fields:edit?masterFields.slice(1):masterFields,values:draft,tools:[action(edit?'수정취소':'등록취소','master-cancel'),action(edit?'수정저장':'등록저장','master-save',{variant:'primary',disabled:!validMaster()})]}));}
 else if(mode==='master'){const display=filtered(master);const p=paged(display);children.push(list({title:'모듈 기본정보관리',meta:`전체 ${display.length}건`,columns:[col('category','Category'),col('module_code','모듈코드'),col('module_name','모듈명'),col('display_order','순서'),{...col('dev_status','개발상태'),render:v=>esc(({COMPLETED:'개발완료',PLANNED:'개발예정'})[v]??v)},col('web_url','WEB 주소'),col('active_yn','사용')],records:p.records,sort,pageNumber:p.pageNumber,pages:p.pages,tools:[action('등록','master-create',{variant:'primary'})],extraColumns:[{label:'실행'}],extraCells:r=>[executionCell([action('수정','master-edit:'+r.module_code,{disabled:fixedModule(r.module_code)}),action('삭제','master-delete:'+r.module_code,{disabled:fixedModule(r.module_code)||r.dev_status==='COMPLETED'})])]}));}

 else {
 children.push(...supportScreen({company:scope,rows,view:supportView,selected,draft,logs,more,pageNumber:pn,preview:true}));
 const r=supportView==='detail'?find(selected):null,s=r?statusOf(r):null;
 if(r&&['PENDING','APPROVED','ACTIVE'].includes(s))children.push(panel({title:'TEST 전용 · 회사 ADMIN 상태 모의 전환',children:notice('실제 SYSTEM ADMIN에는 승인·거절·회수 권한이 없습니다. 이 버튼은 가상 DATA만 변경하며 운영 적용 시 제거합니다.'),tools:s==='PENDING'?[action('TEST 조회 승인','sim:approve-read'),action('TEST 수정 승인','sim:approve-write',{disabled:r.requested_mode!=='WRITE'}),action('TEST 거절','sim:reject')]:[action('TEST 권한 회수','sim:revoke'),action('TEST 기간 만료','sim:expire')]}));
 }
 app.innerHTML=page({title:labels[mode],primary:[],hiddenHeaderActions:['reset','close'],children});
 if(editor==='edit'){const input=app.querySelector('[data-key="module_code"]');if(input)input.disabled=true;}
}
const find=id=>rows.find(r=>r.request_id===id);
async function supportAction(a){const [_,op,id]=a.split(':');if(op==='enter'){const r=find(id);if(!r||statusOf(r)!=='APPROVED')return;if(!confirm('가상 유지보수 시작을 검증하시겠습니까? 실제 ERP는 접속하지 않습니다.'))return;await rpc('rpc_support_request_start',{p_request_id:id});await load('support');message('TEST 시작 완료. 실제 ERP 접속은 차단 상태입니다.');return;}if(op==='back'){if(cancelOK())await load('support');return;}if(op==='create'){if(!canCreate(scope,rows))return;supportView='create';draft={support_mode:'READ',support_purpose:''};original={...draft};render();return;}
 if(op==='save'){if(supportView!=='create'||!validPurpose(draft)||!canCreate(scope,rows))return;if(!confirm('유지보수 요청을 등록하시겠습니까?'))return;await rpc('rpc_support_request_create',{p_erp_id:ERP_ID,p_purpose:draft.support_purpose.trim(),p_requested_mode:draft.support_mode});await load('support');message('요청 등록 완료. 회사 ADMIN의 승인이 필요합니다.');return;}
 if(op==='detail'){if(!find(id))return;logs=await rpc('rpc_support_work_log_query',{p_request_id:id,p_before_id:null})??[];selected=id;supportView='detail';more=logs.length===200;clearDraft();render();return;}
 if(op==='more'&&selected&&more&&logs.length){const next=await rpc('rpc_support_work_log_query',{p_request_id:selected,p_before_id:logs.at(-1).id})??[];logs.push(...next);more=next.length===200;render();return;}
 if(op==='end'){const r=find(id);if(!r||!openState(statusOf(r)))return;selected=id;supportView='end';draft={support_note:''};original={...draft};render();return;}
 if(op==='end-save'){const r=find(selected);if(!validEnd(draft,r)||!confirm('요청 취소 또는 유지보수 종료를 확정하시겠습니까?'))return;await rpc('rpc_support_request_end',{p_request_id:r.request_id,p_note:draft.support_note.trim()||null});await load('support');message('요청 상태 변경 완료.');}
}
async function run(a,button){if(busy||!allowed)return;setBusy(true);message();try{if(button?.dataset.sort&&mode!=='support'&&!editor){const key=button.dataset.sort;sort={key,dir:sort.key===key?-sort.dir:1};pn=1;render();return;}if(a==='module-search'){category=categoryInput;pn=1;render();return;}if(a==='module-all-y'||a==='module-all-n'){const v=a.endsWith('-y')?'Y':'N';draft=Object.fromEntries(rows.filter(r=>!fixedModule(r.module_code)&&r.active_yn!==v).map(r=>[r.module_code,v]));render();return;}if(a.startsWith('nav:')||a==='refresh'){if(cancelOK())await load(a==='refresh'?mode:a.slice(4));return;}if(a==='prev'||a==='next'){pn+=a==='prev'?-1:1;render();return;}if(mode==='support'&&a.startsWith('sim:')){if(supportView!=='detail'||!selected)return;if(!confirm('가상 회사 ADMIN 상태 변경을 실행하시겠습니까?'))return;simulateCompany(selected,a.slice(4));await load('support');message('TEST 상태 변경 완료');return;}if(mode==='support'&&a.startsWith('support:')){await supportAction(a);return;}
 if(a==='module-cancel'){if(cancelOK()){clearDraft();render();}return;}if(a==='module-save'){const items=Object.entries(draft).filter(([c,v])=>!fixedModule(c)&&rows.some(r=>r.module_code===c&&r.active_yn!==v)).map(([module_code,active_yn])=>({module_code,active_yn}));if(!items.length||!confirm(items.map(x=>`${x.module_code}: ${x.active_yn}`).join('\n')+'\n저장하시겠습니까?'))return;await rpc('rpc_admin_company_module_save',{p_erp_id:ERP_ID,p_items:items});await load('modules');message('저장 완료');return;}
 if(a==='master-create'){editor='create';draft={module_code:'',module_name:'',category:'',display_order:'',dev_status:'PLANNED',web_url:'',active_yn:'Y'};original={...draft};render();return;}if(a.startsWith('master-edit:')){const r=master.find(x=>x.module_code===a.slice(12));if(!r||fixedModule(r.module_code))return;editor='edit';draft=Object.fromEntries(masterFields.map(f=>[f.id,r[f.id]??'']));original={...draft};render();return;}
 if(a==='master-cancel'){if(cancelOK()){clearDraft();render();}return;}if(a==='master-save'&&validMaster()){if(editor==='create'&&master.some(r=>r.module_code===draft.module_code))throw Error('중복 모듈코드입니다.');if(editor==='edit'&&draft.module_code!==original.module_code)throw Error('모듈코드는 변경할 수 없습니다.');if(!confirm('모듈 기본정보를 저장하시겠습니까?'))return;await rpc('rpc_admin_module_save',{p_items:[{...draft,display_order:Number(draft.display_order)}]});await load('master');message('저장 완료');return;}
 if(a.startsWith('master-delete:')){const code=a.slice(14),r=master.find(x=>x.module_code===code);if(!r||r.dev_status==='COMPLETED'||fixedModule(code)||!confirm(`${code} 모듈을 삭제하시겠습니까? DB에서 연결 여부를 검증합니다.`))return;await rpc('rpc_admin_module_delete',{p_module_code:code});await load('master');message('삭제 완료');}
 }catch(e){if(e.code==='42501'||e.code==='PGRST301'){login('TEST 권한 오류');}else message(e.message||'처리 오류',true);}finally{setBusy(false);}}
bindActions(app,run);bindInputs(app,(event,el)=>{if(busy||!allowed)return;if(el.dataset.filter==='module_category'){categoryInput=el.value;return;}if(mode==='modules'&&el.dataset.module){if(event.type!=='change')return;const k=el.dataset.module;if(fixedModule(k))return;const r=rows.find(x=>x.module_code===k),v=el.checked?'Y':'N';if(!r)return;if(r.active_yn===v)delete draft[k];else draft[k]=v;const label=el.closest('label');label.classList.toggle('is-changed',Object.hasOwn(draft,k));label.classList.toggle('is-enabled',el.checked);label.classList.toggle('is-disabled',!el.checked);label.querySelector('span').textContent=el.checked?'사용':'미사용';syncDirtyButton(app,'module-save',dirty());syncDirtyButton(app,'module-cancel',dirty());return;}if(!el.dataset.key)return;const k=el.dataset.key; if(mode==='modules')return;else if(mode==='master'&&editor){if(editor==='edit'&&k==='module_code')return;draft[k]=el.value;syncDirtyButton(app,'master-save',validMaster());}else if(mode==='support'){draft[k]=el.value;syncDirtyButton(app,'support:save',validPurpose(draft)&&canCreate(scope,rows));syncDirtyButton(app,'support:end-save',validEnd(draft,find(selected)));}});
logout.onclick=async()=>{if(busy||!cancelOK())return;login();};
window.addEventListener('beforeunload',e=>{if(allowed&&dirty()){e.preventDefault();e.returnValue='';}});
login();

$('guide-button').onclick=()=>$('admin-guide-dialog').showModal();
$('guide-close').onclick=()=>$('admin-guide-dialog').close();
