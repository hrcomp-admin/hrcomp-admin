// Same HR COMP public config as WEB01; never use service_role or secret keys.
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from '../supabase-config.js';
const url=new URL(SUPABASE_URL);
if(url.protocol!=='https:'||url.hostname!=='ctwixabopviehfubqfzz.supabase.co')throw Error('HR COMP Supabase URL mismatch');
const key=SUPABASE_PUBLISHABLE_KEY;
if(!key||key.startsWith('sb_secret_'))throw Error('public key required');
if(key.startsWith('eyJ')){const raw=key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');if(JSON.parse(atob(raw)).role!=='anon')throw Error('anon key required');}
else if(!key.startsWith('sb_publishable_'))throw Error('publishable key required');
export const client=createClient(url.origin,key,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'hrcomp-system-admin-web04'}});
const readOnly=new Set(['rpc_admin_module_query','rpc_admin_company_module_query','rpc_support_request_query','rpc_support_work_log_query','rpc_admin_company_admin_list']);
export async function rpcRead(name,args={}){
 if(!readOnly.has(name))throw Error('WEB04 read-only: RPC not allowed');
 const {data,error}=await client.rpc(name,args);if(error)throw error;return data;
}
export async function createSupportRequest(args){
 const {data,error}=await client.rpc('rpc_support_request_create',args);if(error)throw error;return data;
}
export async function checkConnection(){const r=await fetch(url.origin+'/auth/v1/settings',{method:'GET',headers:{apikey:key},cache:'no-store',credentials:'omit',redirect:'error'});if(!r.ok)throw Error('AUTH connection failed');const d=await r.json();if(!d||typeof d!=='object'||Array.isArray(d))throw Error('AUTH settings invalid');return true;}

export async function saveModuleSettings(args){
 const {data,error}=await client.rpc('rpc_admin_company_module_save',args);if(error)throw error;return data;
}

// H57 already enables the actor-checked termination RPC.
export async function endSupportRequest(args){
 const {error}=await client.rpc('rpc_support_request_end',args);if(error)throw error;
}

// H59: single-item guarded registration/edit, no direct grant on private save RPC.
export async function saveModuleMaster(args){
 const {data,error}=await client.rpc('rpc_admin_module_master_write',args);if(error)throw error;return data;
}
