import {managementRpcRequest} from '../supabase/functions/party-api/management-rpc.js';
import {managerPermissionRequirement} from '../src/management-permissions.js';
import {createLobbyImageReader} from '../supabase/functions/party-api/lobby-images.js';
import {createPublicRoutes} from '../supabase/functions/party-api/public-routes.js';
import {createPublicAppHomes} from '../supabase/functions/party-api/pwa-homes.js';
import {roomBadgeChanges} from '../supabase/functions/party-api/badge-state.js';
import {createThemeApi} from '../supabase/functions/party-api/theme-api.js';
import {createZodiacApi} from '../supabase/functions/party-api/zodiac-api.js';
import {createAbiApi} from '../supabase/functions/party-api/abi-api.js';
import * as bulk from '../src/player-bulk-tools.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {stripTypeScriptTypes} from './support/ask-once-off.js';
import {accountingDay} from '../src/accounting.js';
import * as core from '../src/core.js';
import * as access from '../src/access-policy.js';
import * as patch from '../src/state-patch.js';
import * as rules from '../src/notification-rules.js';

const source=fs.readFileSync(new URL('../supabase/functions/party-api/index.ts',import.meta.url),'utf8');
const code=stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,''));
const catalog=fs.readFileSync(new URL('../supabase/functions/party-api/catalog.ts',import.meta.url),'utf8');
const roomStart=catalog.indexOf('async function catalogRoom('),roomEnd=catalog.indexOf('\n}',roomStart)+2;
const roomCode=stripTypeScriptTypes(catalog.slice(roomStart,roomEnd));
const operationId='11111111-1111-4111-8111-111111111111',at='2026-10-13T12:00:00Z';
const action={type:'queue',data:{id:'q1',operation:'complete'}};
function fixture(outcome='success'){
 let handler,attempts=0,writes=0,pushes=0,expired=false;const requests=[],receipts=new Map();
 let state=core.mutate(core.empty(),{streamer:'papa',type:'player',data:{name:'Seed'}},{role:'admin'},at);state.revision=7;
 state.players=[{playerId:'P1',name:'Isolated',ids:[],names:[],password:''}];
 state.songs=[{songId:'s1',streamer_id:'papa',title:'Song',artist:'Artist',tags:[],creditCost:1}];
 state.ledger=[{id:'l1',playerId:'P1',streamer_id:'papa',amount:3,at}];
 state.queue=[{id:'q1',playerId:'P1',streamer_id:'papa',songId:'s1',title:'Song',artist:'Artist',kind:'saved',status:'waiting',creditCost:1,at,acceptedAt:at,preparedAt:at}];
 const who={role:'streamer_admin',accountId:'00000000-0000-4000-8000-000000000001',spaceId:'space-001',streamerId:'papa',playerId:null};
 const fetch=async(url,request)=>{
  let path=new URL(url).pathname,b=request.body?JSON.parse(request.body):null;requests.push({path,body:b});
  if(path.endsWith('/papa_management_business_commit')){
   assert.equal(b.commit_name,'papa_room_operational_commit_receipted');
   assert.equal(b.arguments.actor_context.account_id,who.accountId);
   assert.equal(b.arguments.actor_context.role,'streamer_admin');
   assert.equal(b.arguments.actor_context.actor_streamer_id,'papa');
   path='/rest/v1/rpc/'+b.commit_name;b=b.arguments;
  }
  if(path.endsWith('/papa_management_room_permission')){assert.equal(b.subject,who.accountId);assert.equal(b.requested_streamer,'papa');return Response.json(true);}
  if(path.endsWith('/papa_verified_session_actor'))return Response.json(expired?null:who);
  if(path.endsWith('/papa_streamer_directory'))return Response.json(state.streamers.map(r=>({...r,spaceId:'space-001'})));
  if(path.endsWith('/papa_operation_receipt')){
   const record=receipts.get(JSON.stringify([b.requested_room,b.requested_actor,b.requested_operation]));
   return Response.json(record?{committed:true,revision:record.revision,requestHash:record.hash}:{committed:false});
  }
  if(path.endsWith('/papa_room_operational_commit_receipted')){
   attempts++;assert.equal('receipt' in b.actor_context,false);assert.equal('attempt' in b.actor_context,false);
   const key=JSON.stringify([b.requested_room,b.actor_key,b.operation_id]),record=receipts.get(key);
   if(record)return Response.json({revision:record.revision,duplicate:true});
   assert.equal(b.expected,state.revision);
   for(const row of b.changes){assert.ok(['queue','ledger','wishes'].includes(row.kind),'only operational entities may change: '+row.kind);const index=state[row.kind].findIndex(item=>item.id===row.id);if(index<0)state[row.kind].push(row.data);else state[row.kind][index]=row.data;}
   for(const row of b.removed)state[row.kind]=state[row.kind].filter(item=>item.id!==row.id);
   state.revision++;writes++;receipts.set(key,{revision:state.revision,hash:b.request_hash});
   if(outcome==='ackLost')throw Error('Acknowledgment lost');
   return Response.json({revision:state.revision,duplicate:false});
  }
  if(path.endsWith('/papa_catalog_song_metadata_in_space')){
   if(outcome==='projectionLost')return Response.json({code:'XX000',message:'Projection unavailable'},{status:503});
   return Response.json([]);
  }
  if(path.endsWith('/papa_catalog_request_metadata'))return Response.json({version:1,
   scope:{spaceId:b.requested_space,roomId:b.requested_room},revision:state.revision,
   songs:state.songs.filter(s=>s.streamer_id===b.requested_room&&b.selected_song_ids.includes(s.songId))
    .map(s=>({songId:s.songId,title:s.title,artist:s.artist||''}))});
  if(path.endsWith('/papa_accounting_summary'))return Response.json({...core.stats(core.scopeState(state),at),
   scope:{spaceId:b.requested_space,roomId:b.requested_room},day:accountingDay(new Date().toISOString(),19),rolloverHour:19,timezone:'Asia/Taipei',revision:state.revision});
  throw Error('Unexpected fixture endpoint '+path);
 };
 const context=vm.createContext({managementRpcRequest,managerPermissionRequirement,createLobbyImageReader,createThemeApi,createZodiacApi,createAbiApi,createPublicRoutes,createPublicAppHomes,roomBadgeChanges,accountingDay,...core,...access,...patch,...rules,...bulk,Error,URL,Response,TextEncoder,crypto,structuredClone,fetch,
  Deno:{env:{get:name=>name==='SUPABASE_URL'?'https://db.example':'fixture-key'},serve:fn=>handler=fn},EdgeRuntime:{waitUntil(){}},
  CATALOG_OPS:new Set(),catalogMetadataView:view=>view,fixtureState:state});
 vm.runInContext(roomCode+'\n'+code,context);
 context.recordPush=()=>pushes++;
 vm.runInContext('load=async()=>structuredClone(fixtureState);schedulePush=()=>recordPush();',context);
 const invoke=async(body)=>{const response=await handler({method:'POST',json:async()=>({streamer:'papa',token:who.role==='player'?'player:fixture':'streamer:fixture',...body})});return {status:response.status,body:await response.json()};};
 return {state,requests,invoke,expire:()=>expired=true,player:()=>Object.assign(who,{role:'player',playerId:'P1',streamerId:null}),native:()=>who.spaceId='native-space',attempts:()=>attempts,writes:()=>writes,pushes:()=>pushes};
}

test('shipping handler replays the same intent from current authoritative state without another commit, debit or push',async()=>{
 const f=fixture(),body={op:'mutate',revision:7,operationId,action};
 const first=await f.invoke(body);assert.equal(first.status,200,JSON.stringify(first.body));assert.equal(f.writes(),1);
 const replay=await f.invoke(body);assert.equal(replay.status,200,JSON.stringify(replay.body));
 assert.equal(replay.body.state.revision,8);assert.equal(replay.body.state.queue[0].status,'completed');
 assert.equal(f.attempts(),1);assert.equal(f.writes(),1);assert.equal(f.pushes(),1);assert.equal(f.state.ledger.filter(l=>l.amount===-1).length,1);
 const status=await f.invoke({op:'operationReceipt',operationId,intent:{op:'mutate',action}});
 assert.deepEqual(status.body,{committed:true,revision:8});assert.equal('requestHash' in status.body,false);
});
for(const outcome of ['ackLost','projectionLost'])test('committed '+outcome+' outcome remains provable using a read-only receipt and is never resent',async()=>{
 const f=fixture(outcome),write=await f.invoke({op:'mutate',revision:7,operationId,action});
 assert.equal(write.body.outcome,'unknown');assert.equal(write.body.notCommitted,undefined);assert.equal(f.writes(),1);
 const found=await f.invoke({op:'operationReceipt',operationId,intent:{op:'mutate',action}});
 assert.deepEqual(found.body,{committed:true,revision:8});assert.equal(f.attempts(),1);
});
test('changed intent, expiry and wrong room never disclose or replay another receipt; pre-write validation remains editable',async()=>{
 const f=fixture();await f.invoke({op:'mutate',revision:7,operationId,action});
 const changed=await f.invoke({op:'operationReceipt',operationId,intent:{op:'mutate',action:{...action,data:{id:'q1',operation:'cancel'}}}});
 assert.equal(changed.status,400);assert.match(changed.body.error,/內容已變更/);assert.equal(f.attempts(),1);
 const foreign=await f.invoke({op:'operationReceipt',streamer:'missing',operationId,intent:{op:'mutate',action}});assert.equal(foreign.status,400);
 f.expire();const expired=await f.invoke({op:'operationReceipt',operationId,intent:{op:'mutate',action}});assert.equal(expired.status,400);
 const invalid=fixture(),rejected=await invalid.invoke({op:'mutate',revision:7,operationId,action:{type:'queue',data:{id:'missing',operation:'complete'}}});
 assert.equal(rejected.body.notCommitted,true);assert.equal('outcome' in rejected.body,false);assert.equal(invalid.attempts(),0);
});


for(const outcome of ['success','ackLost'])test('shipping player batch '+outcome+' uses the same per-room receipt and never reserves a song twice',async()=>{
 const f=fixture(outcome);f.player();const rows=[{songId:'s1',kind:'saved'}],body={op:'requestsBatch',revision:7,operationId,jobs:[{streamer:'papa',rows}]};
 const first=await f.invoke(body);assert.equal(first.status,200,JSON.stringify(first.body));assert.equal(f.writes(),1,JSON.stringify(first.body));
 assert.equal(f.state.queue.length,2);assert.equal(first.body.results[0].ok,outcome==='success');
 const status=await f.invoke({op:'operationReceipt',operationId,intent:{op:'requestsBatch',rows}});assert.deepEqual(status.body,{committed:true,revision:8});
 const replay=await f.invoke(body);assert.equal(replay.body.results[0].ok,true);assert.equal(f.attempts(),1);assert.equal(f.state.queue.length,2);
});

function receiptAdapter(api){
 const start=source.indexOf('function operationIntent('),end=source.indexOf('async function commit(',start);
 assert.ok(start>=0&&end>start);
 const context=vm.createContext({...access,Error,crypto,TextEncoder,api,hash:async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(x=>x.toString(16).padStart(2,'0')).join('')});
 vm.runInContext(stripTypeScriptTypes(source.slice(start,end)),context);
 return {proof:context.operationProof,lookup:context.lookupOperation};
}
test('native receipt adapter derives Account scope from the verified actor and always uses guarded lookup',async()=>{
 const requests=[],room={id:'native-room',spaceId:'native-space'},who={accountId:'00000000-0000-4000-8000-000000000002',role:'player',playerId:'P1',spaceId:room.spaceId};
 const adapter=receiptAdapter(async(path,body)=>{requests.push({path,body});return {committed:false};});
 const proof=await adapter.proof({operationId,spaceId:'forged',accountId:'forged',token:'device:fixture'},who,room,{op:'requestsBatch',rows:[]});
 assert.deepEqual(JSON.parse(JSON.stringify(proof.actor_context)),{role:'player',account_id:who.accountId,player_id:'P1',actor_streamer_id:null,space_id:room.spaceId,streamer_id:room.id});
 await adapter.lookup(proof,room);
 assert.equal(requests[0].path,'/rest/v1/rpc/papa_native_operation_receipt');
 assert.equal(requests[0].body.actor_context.account_id,who.accountId);assert.equal(requests[0].body.requested_space,room.spaceId);
 await assert.rejects(()=>adapter.lookup({...proof,actor_context:{...proof.actor_context,space_id:'forged'}},room),/範圍不正確/);
 await assert.rejects(()=>adapter.lookup({...proof,actor_context:null},room),/範圍不正確/);assert.equal(requests.length,1);
});
test('native proof rejects legacy credentials and foreign scopes; guarded lookup revocation is never treated as a committed receipt',async()=>{
 const room={id:'native-room',spaceId:'native-space'},who={accountId:'00000000-0000-4000-8000-000000000002',role:'streamer_admin',streamer_id:room.id,spaceId:room.spaceId};
 const adapter=receiptAdapter(async()=>{throw Error('ROOM_ACTOR_MEMBERSHIP_INVALID');});
 await assert.rejects(()=>adapter.proof({operationId,token:'legacy'}, {...who,accountId:null},room,action),/找不到主播/);
 await assert.rejects(()=>adapter.proof({operationId},{...who,spaceId:'foreign'},room,action),/找不到主播/);
 await assert.rejects(()=>adapter.proof({operationId},{...who,streamer_id:'other-room'},room,action),/自己的主播/);
 const proof=await adapter.proof({operationId},who,room,action);
 await assert.rejects(()=>adapter.lookup(proof,room),/MEMBERSHIP_INVALID/);
 const president=await adapter.proof({operationId},{accountId:who.accountId,role:'super_admin'},room,action);
 assert.equal(president.actor_context.player_id,null);assert.equal(president.actor_context.actor_streamer_id,null);
});
test('legacy receipt adapter retains its exact RPC payload and omits native actor context',async()=>{
 let request;const adapter=receiptAdapter(async(path,body)=>{request={path,body};return {committed:false};}),room={id:'papa',spaceId:'space-001'};
 const proof=await adapter.proof({operationId,token:'streamer:legacy'},{role:'streamer_admin',streamer_id:room.id,spaceId:room.spaceId},room,action);
 assert.equal('actor_context' in proof,false);await adapter.lookup(proof,room);
 assert.equal(request.path,'/rest/v1/rpc/papa_operation_receipt');
 assert.deepEqual(Object.keys(request.body).sort(),['requested_actor','requested_operation','requested_room','requested_space']);
});
test('an actor from another Space cannot look up or write receipts of a 聲瑪 room',async()=>{
 const f=fixture();f.native();const result=await f.invoke({op:'operationReceipt',operationId,intent:{op:'mutate',action}});
 assert.equal(result.status,400);assert.match(result.body.error,/找不到主播|資料頁尚未開放/);
 assert.equal(f.requests.some(r=>r.path.endsWith('/papa_native_operation_receipt')||r.path.endsWith('/papa_operation_receipt')),false);
 assert.equal(f.writes(),0);assert.equal(f.pushes(),0);
});


test('confirmed batch price mismatch creates no receipt; a successful receipt replays its original amounts',async()=>{
 const f=fixture();f.player();const rows=[{songId:'s1',kind:'live',giftConfirmed:true}],quote={songId:'s1',kind:'live',creditCost:1,price:2990,double:500};
 const job={streamer:'papa',rows,expectedQuotes:[{...quote,price:1}]},body={op:'requestsBatch',revision:7,operationId,jobs:[job]};
 const rejected=await f.invoke(body);assert.equal(rejected.body.results[0].ok,false);assert.match(rejected.body.results[0].error,/價格已變更/);assert.equal(f.writes(),0);assert.equal(f.attempts(),0);
 const missing=await f.invoke({op:'operationReceipt',operationId,intent:{op:'requestsBatch',rows}});assert.deepEqual(missing.body,{committed:false});
 job.expectedQuotes=[quote];const first=await f.invoke(body);assert.equal(first.body.results[0].ok,true,JSON.stringify(first.body));assert.equal(f.writes(),1);assert.equal(f.state.queue.at(-1).price,2990);
 // Retry the same submitted intent after the room's current settings have changed.
 f.state.streamerSettings.papa.livePrice=7000;
 const replay=await f.invoke(body);assert.equal(replay.body.results[0].ok,true,JSON.stringify(replay.body));assert.equal(f.writes(),1);assert.equal(f.attempts(),1);assert.equal(f.state.queue.at(-1).price,2990);
});
