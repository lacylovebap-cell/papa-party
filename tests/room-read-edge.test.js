// 12.31-SPEED.1 整頁讀取：一次給齊、沒變就不重傳。這裡用假的資料庫驗流程；內容逐位元組比對見 docs/ROOM-READ-20270101.md。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
import {createHash} from 'node:crypto';
import {accountingDay} from '../src/accounting.js';
import * as core from '../src/core.js';
import * as access from '../src/access-policy.js';
import * as patch from '../src/state-patch.js';
import * as rules from '../src/notification-rules.js';
import {edgeImports} from './support/edge-imports.js';const edgeDeps=await edgeImports();
const source=fs.readFileSync(new URL('../supabase/functions/party-api/index.ts',import.meta.url),'utf8');
const code=stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm,''));
const catalog=fs.readFileSync(new URL('../supabase/functions/party-api/catalog.ts',import.meta.url),'utf8');
const metadataCode=stripTypeScriptTypes(catalog.slice(catalog.indexOf('const CATALOG_COMMON_FIELDS'),catalog.indexOf('// A local tag/note edit')));
const SUPER={role:'super_admin',accountId:'fixture-account',token:'fixture-token'},PLAYER={role:'player',playerId:'P1',spaceId:'space-001'};
function fixture({missing=false,deployment='v1',tamper=null}={}){
 const box={now:Date.parse('2027-01-01T04:10:00Z'),who:SUPER,revision:7,deployment,extra:0};let handler;const calls=[];
 const rows=()=>[{kind:'meta',data:{schemaVersion:3,streamers:[{id:'papa',slug:'papa',display_name:'怕怕',active:true,spaceId:'space-001'}],streamerSettings:{papa:{hourlyLimit:2}}}},{kind:'settings',data:{}},
  {kind:'players',data:{playerId:'P1',name:'Player',ids:[],names:[],password:''}},{kind:'songs',data:{songId:'S1',streamer_id:'papa',title:'Song'+box.extra,artist:'A',tags:[],hidden:false}},...(box.queue||[]).map(data=>({kind:'queue',data}))];
 const fetch=async(url,request={})=>{
  const path=new URL(url).pathname,body=request.body?JSON.parse(request.body):null;calls.push({path,body});
  if(path==='/rest/v1/papa_v2_revision')return Response.json([{revision:box.revision}]);
  if(path.endsWith('/papa_room_read')){
   if(missing)return Response.json({code:'PGRST202',message:'Could not find the function public.papa_room_read(allowed_space, known_source) in the schema cache'},{status:404});
   const snapshot={rows:rows(),extra:{extraQuotas:[],extraQuotaRights:{}}},key=createHash('sha256').update(JSON.stringify([snapshot,body.viewer_player,body.trim_history])).digest('hex');
   const base={version:1,revision:box.revision,source:key};
   const result=body.known_source===key?{...base,unchanged:true}:{...base,unchanged:false,snapshot,metadata:[{songId:'S1',title:'共同歌名',hasLyrics:true}],summary:{day:'2026-12-31',timezone:'Asia/Taipei',rolloverHour:19,scope:{spaceId:body.allowed_space,roomId:'papa'},received:0,sung:0,saved:0,stored:0,reserved:0,available:0,revision:box.revision}};
   return Response.json(tamper?tamper(result,body):result);
  }
  if(path.endsWith('/papa_management_room_permission'))return Response.json(true);
  throw Error('Unexpected endpoint '+path);
 };
 class FixedDate extends Date{constructor(...a){a.length?super(...a):super(box.now);}static now(){return box.now;}}
 const context=vm.createContext({...edgeDeps,accountingDay,...core,...access,...patch,...rules,Error,URL,Response,TextEncoder,crypto,structuredClone,fetch,Date:FixedDate,console,
  createSpacePricing:()=>({forSpace:async()=>null}),
  Deno:{env:{get:name=>name==='SUPABASE_URL'?'https://db.example':name==='DENO_DEPLOYMENT_ID'?box.deployment:'fixture-key'},serve:fn=>handler=fn},
  EdgeRuntime:{waitUntil(){}},CATALOG_OPS:new Set(),box});
 vm.runInContext(metadataCode+'\n'+code,context);
 vm.runInContext('actor=async()=>box.who;',context);
 const read=async body=>{const response=await handler({method:'POST',json:async()=>({op:'read',streamer:'papa',token:'fixture-token',revision:-1,signatures:{},...body})});return {status:response.status,body:await response.json()};};
 return {box,calls,read,handler:request=>handler(request),reads:()=>calls.filter(call=>call.path.endsWith('/papa_room_read'))};
}

test('one database call supplies the page, and an unchanged page is confirmed without sending it again',async()=>{
 const f=fixture(),first=await f.read();assert.equal(first.status,200,JSON.stringify(first.body));
 assert.equal(first.body.state.songs[0].title,'共同歌名');assert.equal(first.body.state.summary.rolloverHour,19);assert.match(first.body.signatures._src,/^\d{13}\.[a-f0-9]{16}\.[a-f0-9]{64}$/);
 assert.equal(f.calls.filter(call=>/snapshot|metadata|accounting/.test(call.path)).length,0);
 const again=await f.read({signatures:first.body.signatures});assert.deepEqual(again.body.state,{});assert.equal(again.body.ready,true);assert.equal(again.body.signatures,undefined);
 // Somebody else's write only moves the shared revision; the page keeps its data and learns the new number.
 f.box.revision=8;const moved=await f.read({revision:7,signatures:first.body.signatures});assert.deepEqual(moved.body.state,{revision:8});
 f.box.extra=1;f.box.revision=9;const changed=await f.read({revision:8,signatures:first.body.signatures});
 assert.equal(changed.body.state.revision,9);assert.notEqual(changed.body.signatures._src,first.body.signatures._src);
});

test('the shortcut expires on the hour and never crosses identity, room version or a visible countdown',async()=>{
 const f=fixture(),first=await f.read(),sent=async()=>{await f.read({signatures:first.body.signatures});return f.reads().at(-1).body.known_source;};
 assert.ok(await sent());
 f.box.now+=60*60000;assert.equal(await sent(),null);f.box.now-=60*60000;
 f.box.deployment='v2';assert.equal(await sent(),null);f.box.deployment='v1';
 f.box.who=PLAYER;assert.equal(await sent(),null);assert.equal(f.reads().at(-1).body.viewer_player,'P1');assert.equal(f.reads().at(-1).body.trim_history,true);
 f.box.queue=[{id:'Q1',streamer_id:'papa',playerId:'P1',songId:'S1',title:'歌',status:'waiting',kind:'live',creditCost:1,at:'2027-01-01T04:00:00Z',preparationEndsAt:'2027-01-01T04:20:00Z'}];
 const counting=await f.read();assert.equal(counting.body.state.nowPlaying.preparationMinutes,10);assert.equal(counting.body.signatures._src,undefined);
 f.box.who=SUPER;const manager=await f.read();assert.ok(manager.body.signatures._src);assert.equal(f.reads().at(-1).body.trim_history,false);
});

test('a reply that claims unchanged without proof, or with a broken shape, is refused',async()=>{
 for(const tamper of [r=>({...r,unchanged:true}),r=>({...r,source:'x'}),r=>({...r,snapshot:null}),r=>({...r,summary:{...r.summary,scope:{spaceId:'space-001',roomId:'other'}}})]){
  const f=fixture({tamper}),result=await f.read();assert.equal(result.status,400,JSON.stringify(result.body));
 }
});

test('before the database part is installed the original reads are used and the missing call is not repeated',async()=>{
 const f=fixture({missing:true});await f.read();await f.read();
 assert.equal(f.reads().length,1);assert.equal(f.calls.filter(call=>call.path.endsWith('/papa_v2_scoped_read_snapshot_in_space')).length,2);
});

test('browsers may remember the permission check for two hours',async()=>{
 const response=await fixture().handler({method:'OPTIONS'});assert.equal(response.headers.get('access-control-max-age'),'7200');
});
