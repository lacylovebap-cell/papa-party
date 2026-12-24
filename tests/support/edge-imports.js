// 測試共用：照 party-api index.ts 的 import 清單，把它用到的本地模組都載進來。
// 用 vm 跑 index.ts 的測試把這包展開到 context 最前面（`{...edgeDeps, ...自己的替身}`），
// 以後 index.ts 多 import 一個模組，測試就不會再出現「xxx is not defined」。
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export async function edgeImports(file='supabase/functions/party-api/index.ts'){
 const full=path.resolve(file),dir=path.dirname(full),src=fs.readFileSync(full,'utf8'),out={};
 for(const m of src.matchAll(/^import\s*(\{[^}]*\}|\*\s+as\s+\w+)\s*from\s*'([^']+)';/gm)){
  const spec=m[2];if(!spec.startsWith('.'))continue;
  const mod=await import(pathToFileURL(path.resolve(dir,spec)).href);
  if(m[1].startsWith('*')){out[m[1].split(/\s+as\s+/)[1].trim()]=mod;continue;}
  for(const part of m[1].slice(1,-1).split(',')){
   const [name,alias]=part.trim().split(/\s+as\s+/).map(x=>x?.trim());
   if(name&&name in mod)out[alias||name]=mod[name];
  }
 }
 return out;
}

// 測試共用：把 index.ts 新加的管理權限檢查與「受保護 RPC」外層包裝，轉回原本的呼叫，
// 讓舊的假伺服器不用每個都重寫。主播帳號預設有權限（權限本身另有專門測試）。
export function edgeFetch(inner){
 return async(url,request={})=>{
  const u=new URL(url);
  if(u.pathname.endsWith('/papa_management_room_permission'))return Response.json(true);
  if(u.pathname.endsWith('/papa_space_policies')&&u.searchParams.get('policy_key')==='eq.pricing')return Response.json([]);
  if(u.pathname.endsWith('/papa_management_guarded_rpc')){
   const b=typeof request.body==='string'?JSON.parse(request.body):request.body||{};
   u.pathname=u.pathname.replace('papa_management_guarded_rpc',b.rpc_name);
   return inner(u.href,{...request,body:JSON.stringify(b.arguments)});
  }
  return inner(url,request);
 };
}

// 同上，給直接替換 index.ts 裡 api() 的測試用。
export function edgeApi(inner){
 return async(path,body,method)=>{
  if(String(path).endsWith('/papa_management_room_permission'))return true;
  if(/\/papa_space_policies\?.*policy_key=eq\.pricing/.test(String(path)))return [];
  if(String(path).endsWith('/papa_management_guarded_rpc'))return inner('/rest/v1/rpc/'+body.rpc_name,body.arguments,method);
  return inner(path,body,method);
 };
}
