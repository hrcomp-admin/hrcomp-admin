import {client, rpcRead, createSupportRequest, saveModuleSettings, endSupportRequest, saveModuleMaster} from './api.js?v=04f1';
import {page,panel,form,dataTable,action,executionCell,notice} from '../../common_v2/assemblies/components.js';
import {esc,control,searchFields,pagination} from '../../common_v2/atoms/interactive.js';
import {bindActions,bindInputs,syncDirtyButton} from '../../common_v2/atoms/actions.js';
import {supportScreen,canCreate,validPurpose,validEnd,openState,statusOf} from './support.js?v=04e3';
import {MAX_PAGE_SIZE,paginateAdmin,fitAdminPageSize} from './layout.js?v=04e3';
// WEB04E: real staged module settings; production authorization not cut over.
const ERP_ID=1, scope=Object.freeze({id:ERP_ID,company_code:'HRCOMP',company_name:'HR COMP ERP',active_yn:'Y'});
const $=id=>document.getElementById(id), app=$('app'), auth=$('auth-panel'), status=$('portal-status'), logout=$('logout-button');
let category='',categoryInput='',sort={key:'display_order',dir:1};
const labels={master:'모듈 기본정보관리',modules:'사용모듈관리',companyadmins:'회사관리자관리',support:'유지보수관리'};
const col=(key,label)=>({key,label}); const flags=['Y','N'];
let mode='modules',master=[],rows=[],draft={},original={},editor=null,supportView='list',selected=null,logs=[],more=false,pn=1,busy=false,allowed=false;
let pageSize=MAX_PAGE_SIZE,fitFrame=0;
const isList=()=>allowed&&((mode!=='master'||!editor)&&(mode!=='support'||supportView==='list'));
// Only reflow lists. Long detail/form screens retain normal scrolling and all controls.
function fitList(){
 if(!isList())return;
 const size=fitAdminPageSize(app);
 if(size===null||size===pageSize)return;
 const first=(pn-1)*pageSize;
 pageSize=size;pn=Math.floor(first/pageSize)+1;
 render(false);
}
function scheduleFit(){
 if(fitFrame)cancelAnimationFrame(fitFrame);
 fitFrame=requestAnimationFrame(()=>{fitFrame=0;fitList();});
}
const message=(s='',error=false)=>{status.textContent=s;status.classList.toggle('error',error);scheduleFit()};
const dirty=()=>JSON.stringify(draft)!==JSON.stringify(original);
const cancelOK=()=>!dirty()||window.confirm('저장하지 않은 변경사항을 취소하시겠습니까?');
const clearDraft=()=>{draft={};original={};editor=null;};
const setBusy=v=>{busy=v;app.setAttribute('aria-busy',String(v));logout.disabled=v;};
async function rpc(name,args={}){return rpcRead(name,args);}
// fn_is_system_admin is private. This guarded public RPC is the authorization probe.
async function verify(){const result=await rpc('rpc_admin_module_query');if(!Array.isArray(result))throw Error('시스템 관리자 권한 확인 실패');return result;}
const masterFields=[{id:'module_code',label:'모듈코드',required:true},{id:'module_name',label:'모듈명',required:true},{id:'category',label:'Category',required:true},{id:'display_order',label:'순서',type:'number',required:true},{id:'dev_status',label:'개발상태',type:'select',options:[{value:'PLANNED',label:'개발예정'},{value:'COMPLETED',label:'개발완료'}],includeEmptyOption:false},{id:'web_url',label:'WEB 주소',width:'wide'},{id:'active_yn',label:'사용',type:'select',options:flags,includeEmptyOption:false}];
const fixedModule=code=>code==='directshipment'; // separately disabled by agreed HR COMP policy
const legacyModule=code=>['company','deliverynotepolicy'].includes(code);
const masterPayload=()=>Object.fromEntries(masterFields.map(f=>[f.id,f.id==='display_order'?Number(draft[f.id]):String(draft[f.id]??'').trim()]));
const validMaster=()=>!!editor&&dirty()&&/^[a-z][a-z0-9]{0,49}$/.test(draft.module_code||'')&&!fixedModule(draft.module_code)&&!!draft.module_name?.trim()&&draft.module_name.trim().length<=100&&!!draft.category?.trim()&&draft.category.trim().length<=50&&String(draft.display_order??'').trim()!==''&&Number.isInteger(Number(draft.display_order))&&Number(draft.display_order)>=0&&Number(draft.display_order)<=2147483647&&flags.includes(draft.active_yn)&&['PLANNED','COMPLETED'].includes(draft.dev_status)&&(!draft.web_url||/^https:\/\/[^\s]+$/.test(draft.web_url.trim()))&&(draft.dev_status!=='COMPLETED'||!!draft.web_url?.trim())&&(editor!=='create'||!master.some(r=>r.module_code===draft.module_code))&&(editor!=='create'||!legacyModule(draft.module_code)||(draft.active_yn==='Y'&&draft.dev_status==='COMPLETED'));

const categoryOf=r=>r.category||master.find(m=>m.module_code===r.module_code)?.category||'미분류';
const moduleValue=r=>draft[r.module_code]??r.active_yn;
const choice=r=>`<label class="cv2-auth-permission ${(draft[r.module_code]??r.active_yn)==='Y'?'is-enabled':'is-disabled'}${Object.hasOwn(draft,r.module_code)?' is-changed':''}${fixedModule(r.module_code)?' is-fixed':''}"><span>${(draft[r.module_code]??r.active_yn)==='Y'?'사용':'미사용'}</span><input type="checkbox" data-module="${esc(r.module_code)}" aria-label="${esc(r.module_name)} 사용 여부" ${(draft[r.module_code]??r.active_yn)==='Y'?'checked':''} ${fixedModule(r.module_code)&&moduleValue(r)==='N'?'disabled':''}></label>`;
const filtered=rs=>rs.map(r=>({...r,category:categoryOf(r)})).filter(r=>!category||r.category===category);
const categoryOrder=['Dashboard','기준정보','기초정보관리','영업관리','구매관리','재고관리','품질관리','대금·마감','운영·경영','시스템관리'];
const categoryRank=c=>{const i=categoryOrder.indexOf(c);return i<0?999:i;};
const sorted=rs=>rs.slice().sort((a,b)=>{if(sort.key==='display_order'){const g=categoryRank(a.category)-categoryRank(b.category)||String(a.category).localeCompare(String(b.category),'ko');if(g)return g;}const x=a[sort.key],y=b[sort.key];return sort.dir*(typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'ko',{numeric:true}))||String(a.module_code).localeCompare(String(b.module_code));});
const paged=rs=>{const p=paginateAdmin(sorted(rs),pn,pageSize);pn=p.pageNumber;return p;};
const filterRow=()=>`<div class="usage-filter-row">${searchFields([{id:'module_category',label:'Category',type:'select',options:[...new Set(rows.map(categoryOf))]}],{module_category:categoryInput})}${action('검색','module-search',{variant:'primary'})}</div>`;

function login(msg=''){
 allowed=false;clearDraft();master=[];rows=[];logs=[];app.hidden=true;app.replaceChildren();logout.hidden=true;$('guide-button').hidden=true;$('user-label').textContent='';auth.hidden=false;
 auth.innerHTML='<div class="login-card"><div class="login-brand">HR COMP ERP · 실제 연결</div><h2>시스템 관리자 로그인</h2><form id="login-form"><label for="email">이메일</label><input id="email" type="email" autocomplete="username" required><label for="pw">비밀번호</label><input id="pw" type="password" autocomplete="current-password" required><button id="login-button" type="submit">로그인</button></form></div>';
 message(msg,!!msg);
 $('login-form').onsubmit=async e=>{e.preventDefault();const b=$('login-button');b.disabled=true;try{const {error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('pw').value});$('pw').value='';if(error)throw error;await start();}catch{await signOut();login('로그인 또는 SYSTEM ADMIN 권한 확인 실패. 전용 계정과 DB 적용 상태를 확인하십시오.');}finally{b.disabled=false;}};
}
async function signOut(){try{await client.auth.signOut({scope:'local'});}catch{/* in-memory session is also discarded by reload on explicit logout */}}
async function start(){master=await verify();allowed=true;auth.hidden=true;auth.replaceChildren();app.hidden=false;logout.hidden=false;$('guide-button').hidden=false;$('user-label').textContent='SYSTEM ADMIN · 연결 검증';await load('modules');message();}
async function load(next=mode){master=await verify();if(next!==mode){category='';categoryInput='';sort={key:'display_order',dir:1};}mode=next;if(mode==='companyadmins')sort={key:'emp_no',dir:1};pn=1;clearDraft();supportView='list';selected=null;logs=[];more=false;if(mode==='modules')rows=await rpc('rpc_admin_company_module_query',{p_erp_id:ERP_ID})??[];else if(mode==='companyadmins')rows=await rpc('rpc_admin_company_admin_list')??[];else if(mode==='support')rows=await rpc('rpc_support_request_query',{p_erp_id:ERP_ID})??[];else rows=master;render();}
function render(refit=true){if(!allowed)return;
 const children=[panel({title:'시스템관리 메뉴',kind:'admin-nav',tools:Object.entries(labels).map(([k,v])=>action(v,'nav:'+k,{variant:mode===k?'primary':'secondary'}))})];
 if(mode==='modules'){
 const display=filtered(rows).map(r=>({...r,active_yn:draft[r.module_code]??r.active_yn}));const p=paged(display);
 const grid=dataTable({columns:[col('category','Category'),col('module_code','모듈코드'),col('module_name','모듈명'),{...col('active_yn','사용'),render:(_,r)=>choice(r)}],records:p.records,sort});
 children.push(panel({title:'사용모듈관리',kind:'usage-merged',meta:`전체 ${display.length}건`,tools:[action('전체사용','module-all-y'),action('전체미사용','module-all-n'),action('수정취소','module-cancel',{disabled:!dirty()}),action('수정저장','module-save',{variant:'primary',disabled:!dirty()})],children:filterRow()+grid+pagination(p.pageNumber,p.pages)+notice('전체 버튼은 검색·페이지와 무관하게 전체 모듈에 적용됩니다. 독립 직송관리는 미사용만 허용합니다. 저장은 신규 DB 설정에 반영되며 신규 권한체계를 사용하는 PORTAL 메뉴에 적용됩니다.')}));
 }else if(mode==='master'){
 if(editor){const edit=editor==='edit';children.push(form({title:edit?'모듈 수정':'모듈 등록',meta:edit?original.module_code:'',fields:edit?masterFields.slice(1):masterFields,values:draft,tools:[action(edit?'수정취소':'등록취소','master-cancel'),action(edit?'수정저장':'등록저장','master-save',{variant:'primary',disabled:!validMaster()})],noticeText:edit?'모듈코드는 변경할 수 없습니다.':'신규 모듈은 회사별 미사용으로 등록됩니다. 기존 운영 메뉴 company / deliverynotepolicy는 기존 WEB 주소와 권한을 승계합니다.'}));}
 else{const display=filtered(master);const p=paged(display);const grid=dataTable({columns:[col('category','Category'),col('module_code','모듈코드'),col('module_name','모듈명'),col('display_order','순서'),{...col('dev_status','개발상태'),render:v=>esc(({COMPLETED:'개발완료',PLANNED:'개발예정'})[v]??v)},col('web_url','WEB 주소'),col('active_yn','사용')],records:p.records,sort,extraColumns:[{label:'실행'}],extraCells:r=>[executionCell([action('수정','master-edit:'+r.module_code,{disabled:fixedModule(r.module_code)})])]});children.push(panel({title:'모듈 기본정보관리',kind:'master-merged',meta:`전체 ${display.length}건`,tools:[action('등록','master-create',{variant:'primary'})],children:filterRow()+grid+pagination(p.pageNumber,p.pages)}));}
 }

 else if(mode==='companyadmins'){const p=paged(rows);const grid=dataTable({columns:[col('emp_no','사번'),col('emp_name','관리자명'),col('email','이메일'),col('user_role','권한'),col('access_active_yn','접속 사용'),{...col('valid_admin','유효 관리자'),render:v=>esc(v===true?'정상':'확인 필요')}],records:p.records,sort});children.push(panel({title:'회사관리자관리',meta:`전체 ${rows.length}건`,children:grid+pagination(p.pageNumber,p.pages)+notice(rows.some(r=>r.valid_admin===true)?'유효한 회사 ADMIN이 설정되어 있습니다. 권한 변경은 회사 ERP에서 수행합니다.':'유효한 회사 ADMIN을 확인하십시오. 이 화면에서는 수정할 수 없습니다.')}));}
 else {
 if(supportView==='list')pn=paginateAdmin(rows,pn,pageSize).pageNumber;
 children.push(...supportScreen({company:scope,rows,view:supportView,selected,draft,logs,more,pageNumber:pn,pageSize,preview:false}));
 }
 app.innerHTML=page({title:labels[mode],primary:[],hiddenHeaderActions:['reset','close'],children});
 if(editor==='edit'){const input=app.querySelector('[data-key="module_code"]');if(input)input.disabled=true;}
 if(refit)fitList();
}
const find=id=>rows.find(r=>r.request_id===id);
// Refresh approvals/expiry without overwriting any input or leaving support mode.
async function pollSupport(){
 if(busy||!allowed||mode!=='support'||!['list','detail'].includes(supportView)||document.hidden)return;
 setBusy(true);
 try{
  const next=await rpc('rpc_support_request_query',{p_erp_id:ERP_ID});
  if(!Array.isArray(next))throw Error('요청 조회 응답 오류');
  if(!allowed||mode!=='support')return;
  if(JSON.stringify(next)!==JSON.stringify(rows)){
   rows=next;
   if(selected&&!find(selected)){supportView='list';selected=null;logs=[];more=false;}
   if(supportView==='detail'&&selected){logs=await rpc('rpc_support_work_log_query',{p_request_id:selected,p_before_id:null})??[];more=logs.length===200;}
   render();
  }
 }catch{if(allowed)message('유지보수 상태 자동 조회 실패. 새로고침하여 확인하십시오.',true);}finally{setBusy(false);}
}
window.setInterval(()=>void pollSupport(),5000);
window.addEventListener('focus',()=>void pollSupport());
window.addEventListener('resize',scheduleFit);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void pollSupport();});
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

 if(op==='enter'){message('실제 ERP 접속은 운영 접근통제 전환 후 가능합니다.',true);return;}
 if(op==='end'){
  const r=find(id);if(!r||!openState(statusOf(r)))return;
  selected=id;supportView='end';draft={support_note:''};original={...draft};render();return;
 }
 if(op==='end-save'){
  const r=find(id);if(supportView!=='end'||selected!==id||!validEnd(draft,r))return;
  const fresh=await rpc('rpc_support_request_query',{p_erp_id:ERP_ID});
  const current=fresh?.find(x=>x.request_id===id);
  if(!current||!openState(statusOf(current))||statusOf(current)!==statusOf(r)||!validEnd(draft,current)){
   await load('support');message('요청 상태가 변경되었습니다. 현재 상태를 확인하십시오.',true);return;
  }
  if(!window.confirm(statusOf(current)==='PENDING'?'요청을 취소하시겠습니까?':'유지보수를 종료하시겠습니까?'))return;
  await endSupportRequest({p_request_id:id,p_note:draft.support_note.trim()||null});
  clearDraft();
  try{await load('support');const final=find(id);if(final&&!openState(statusOf(final)))message('유지보수 요청 상태가 변경되었습니다.');else message('종료 응답 확인됨. 새로고침하여 상태를 확인하십시오.',true);}
  catch{message('종료 응답 확인됨. 새로고침하여 상태를 확인하십시오.',true);}return;
 }
 if(op==='detail'){if(!find(id))return;logs=await rpc('rpc_support_work_log_query',{p_request_id:id,p_before_id:null})??[];selected=id;supportView='detail';more=logs.length===200;clearDraft();render();return;}
 if(op==='more'&&selected&&more&&logs.length){const next=await rpc('rpc_support_work_log_query',{p_request_id:selected,p_before_id:logs.at(-1).id})??[];logs.push(...next);more=next.length===200;render();return;}
 throw Error('운영 전환 전에는 조회만 가능합니다.');
}
async function run(a,button){if(busy||!allowed)return;setBusy(true);message();try{
 if(button?.dataset.sort&&mode!=='support'){const key=button.dataset.sort;sort={key,dir:sort.key===key?-sort.dir:1};pn=1;render();return;}
 if(a==='module-search'){category=categoryInput;pn=1;render();return;}
 if(a.startsWith('nav:')||a==='refresh'){if(cancelOK())await load(a==='refresh'?mode:a.slice(4));return;}
 if(a==='prev'||a==='next'){pn+=a==='prev'?-1:1;render();return;}
 if(mode==='master'&&a==='master-create'&&!editor){editor='create';draft={module_code:'',module_name:'',category:'',display_order:'',dev_status:'PLANNED',web_url:'',active_yn:'Y'};original={...draft};render();return;}
 if(mode==='master'&&a.startsWith('master-edit:')&&!editor){const r=master.find(x=>x.module_code===a.slice(12));if(!r||fixedModule(r.module_code))return;editor='edit';draft=Object.fromEntries(masterFields.map(f=>[f.id,r[f.id]??'']));original={...draft,updated_at:r.updated_at};draft.updated_at=r.updated_at;render();return;}
 if(mode==='master'&&a==='master-cancel'&&editor){if(cancelOK()){clearDraft();render();}return;}
 if(mode==='master'&&a==='master-save'&&validMaster()){
  const item=masterPayload(),create=editor==='create';
  const prompt=create?(legacyModule(item.module_code)?'기존 운영 메뉴의 사용권한을 승계하여 등록하시겠습니까?':'신규 모듈을 등록하시겠습니까? 회사별 사용은 기본 미사용입니다.'): '모듈 기본정보를 수정하시겠습니까? 사용 중인 메뉴에 영향을 줄 수 있습니다.';
  if(!window.confirm(item.module_name+'\n'+prompt))return;
  const count=await saveModuleMaster({p_item:item,p_create:create,p_expected_updated_at:create?null:original.updated_at});
  if(count!==1)throw Error('저장 응답 확인 필요');
  clearDraft();try{await load('master');message(create?'모듈 등록 완료.':'모듈 수정 완료.');}catch{message('저장 응답 확인됨. 새로고침하여 목록을 확인하십시오.',true);}return;
 }
 if(mode==='support'&&a.startsWith('support:')){await supportAction(a);return;}
 if(mode==='modules'&&(a==='module-all-y'||a==='module-all-n')){const v=a.endsWith('-y')?'Y':'N';draft=Object.fromEntries(rows.map(r=>[r.module_code,fixedModule(r.module_code)?'N':v]).filter(([c,next])=>rows.find(r=>r.module_code===c).active_yn!==next));render();return;}
 if(mode==='modules'&&a==='module-cancel'){clearDraft();render();return;}
 if(mode==='modules'&&a==='module-save'){
  const items=Object.entries(draft).filter(([c,v])=>rows.some(r=>r.module_code===c&&r.active_yn!==v)&&(!fixedModule(c)||v==='N')).map(([module_code,active_yn])=>({module_code,active_yn}));
  if(!items.length||!confirm(`신규 사용모듈 설정 ${items.length}건을 저장하시겠습니까?\n`+items.map(x=>`${x.module_code}: ${x.active_yn==='Y'?'사용':'미사용'}`).join('\n')))return;
  const current=await rpc('rpc_admin_company_module_query',{p_erp_id:ERP_ID});
  if(items.some(x=>!current.some(r=>r.module_code===x.module_code&&r.active_yn===rows.find(y=>y.module_code===x.module_code).active_yn))){message('다른 변경이 감지되었습니다. 수정취소 후 새로고침하십시오.',true);return;}
  const count=await saveModuleSettings({p_erp_id:ERP_ID,p_items:items});
  clearDraft();try{await load('modules');if(items.every(x=>rows.some(r=>r.module_code===x.module_code&&r.active_yn===x.active_yn)))message(`사용모듈 설정 저장 완료 (${count}건).`);else message('저장 후 설정이 달라졌습니다. 다시 확인하십시오.',true);}catch{message('저장 응답 확인됨. 새로고침하여 실제 설정을 확인하십시오.',true);}return;
 }
 throw Error('운영 전환 전에는 조회만 가능합니다.');
 }catch(e){if(a==='master-save'){message('모듈 저장 실패 또는 결과 확인 필요: '+(e?.message||'DB 연계 상태를 확인하십시오.'),true);return;}if(a==='module-save'){message('저장 처리 실패 또는 결과 확인 필요. DB 권한 및 새로고침 결과를 확인하십시오.',true);return;}if(a.startsWith('support:end-save:')){message('종료 처리 실패 또는 결과 확인 필요. 새로고침하여 요청 상태를 확인하십시오.',true);return;}if(a==='support:save'){message('요청등록 결과 확인 필요. DB 등록권한 및 목록을 새로고침하여 확인하십시오.',true);return;}if(['42501','PGRST301','PGRST202','401','403'].includes(String(e.code))){await signOut();login('권한이 없거나 아직 DB 연계가 활성화되지 않았습니다.');}else message('조회 처리 실패. 권한 및 연결 상태를 확인하십시오.',true);}finally{setBusy(false);}}
bindActions(app,run);
bindInputs(app,(event,el)=>{if(busy||!allowed)return;if(mode==='master'&&editor&&masterFields.some(f=>f.id===el.dataset.key)){if(editor==='edit'&&el.dataset.key==='module_code')return;draft[el.dataset.key]=el.value;syncDirtyButton(app,'master-save',validMaster());return;}if(el.dataset.filter==='module_category'){categoryInput=el.value;return;}if(mode==='modules'&&el.dataset.module&&event.type==='change'){const k=el.dataset.module,r=rows.find(x=>x.module_code===k);if(!r)return;const v=el.checked?'Y':'N';if(fixedModule(k)&&v==='Y'){el.checked=false;return;}if(r.active_yn===v)delete draft[k];else draft[k]=v;render();return;}if(mode==='support'&&supportView==='end'&&el.dataset.key==='support_note'){draft.support_note=el.value;syncDirtyButton(app,'support:end-save:'+selected,validEnd(draft,find(selected)));return;}if(mode==='support'&&supportView==='create'&&['support_mode','support_purpose'].includes(el.dataset.key)){draft[el.dataset.key]=el.value;syncDirtyButton(app,'support:save',validPurpose(draft)&&canCreate(scope,rows));}});
logout.onclick=async()=>{if(busy||!cancelOK())return;await signOut();location.reload();};
client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'&&allowed)login('로그인 세션이 종료되었습니다.');});
window.addEventListener('beforeunload',e=>{if(allowed&&dirty()){e.preventDefault();e.returnValue='';}});
login();
$('guide-button').onclick=()=>$('admin-guide-dialog').showModal();
$('guide-close').onclick=()=>$('admin-guide-dialog').close();
