// 1.3-BDAY 用真的 party-api 走一遍：主播改生日 → 存進去的內容；玩家自己填 → 記號拿掉；別人、沒權限的擋下來。
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {stripTypeScriptTypes} from 'node:module';
import {accountingDay} from '../src/accounting.js';import * as core from '../src/core.js';import * as access from '../src/access-policy.js';import * as patch from '../src/state-patch.js';import * as rules from '../src/notification-rules.js';
import {edgeImports} from './support/edge-imports.js';const edgeDeps=await edgeImports();
const code=stripTypeScriptTypes(fs.readFileSync(new URL('../supabase/functions/party-api/index.ts',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,''));
const catalog=fs.readFileSync(new URL('../supabase/functions/party-api/catalog.ts',import.meta.url),'utf8');
const metadataCode=stripTypeScriptTypes(catalog.slice(catalog.indexOf('const CATALOG_COMMON_FIELDS'),catalog.indexOf('// A local tag/note edit')));
const HOST={role:'streamer_admin',streamer_id:'papa',spaceId:'space-001',accountId:'11111111-1111-4111-8111-111111111111'},PLAYER={role:'player',playerId:'P1',spaceId:'space-001',accountId:'22222222-2222-4222-8222-222222222222'};
function fixture(){
 const box={who:HOST,revision:7,allowed:true,commits:[],player:{playerId:'P1',name:'測試人員',ids:['t-1'],names:['測試人員'],password:'pw-1',note:'備註',test:false,certification:''}};let handler;
 const rows=()=>[{kind:'meta',data:{schemaVersion:3,streamers:[{id:'papa',slug:'papa',display_name:'怕怕',active:true,spaceId:'space-001'}],streamerSettings:{papa:{hourlyLimit:2}}}},{kind:'settings',data:{}},{kind:'players',data:structuredClone(box.player)},{kind:'players',data:{playerId:'P2',name:'別人',ids:[],names:[],password:''}}];
 const fetch=async(url,request={})=>{
  const path=new URL(url).pathname,body=request.body?JSON.parse(request.body):null,done=(a)=>{box.commits.push(a);for(const c of a.changes)if(c.kind==='players'&&c.id==='P1')box.player=c.data;return Response.json(++box.revision);};
  if(path==='/rest/v1/papa_v2_revision')return Response.json([{revision:box.revision}]);
  if(path.endsWith('/papa_management_room_permission'))return Response.json(box.allowed);
  if(path.endsWith('/papa_management_business_commit'))return box.allowed?done(body.arguments):Response.json({code:'P0001',message:'MANAGEMENT_ACCESS_DENIED'},{status:400});
  if(path.endsWith('/papa_room_admin_commit')||path.endsWith('/papa_release_b_commit'))return done(body);
  if(/snapshot/.test(path))return Response.json({revision:box.revision,rows:rows(),extra:{extraQuotas:[],extraQuotaRights:{}},extraQuotas:[],extraQuotaRights:{}});
  if(path.endsWith('/papa_catalog_song_metadata_in_space'))return Response.json([]);
  if(path.endsWith('/papa_accounting_summary'))return Response.json({day:'2027-01-01',timezone:'Asia/Taipei',rolloverHour:19,scope:{spaceId:'space-001',roomId:'papa'},received:0,sung:0,saved:0,stored:0,reserved:0,available:0,revision:box.revision});
  if(/activity|visit|push|policies/.test(path))return Response.json(path.includes('policies')?[]:null);
  throw Error('Unexpected endpoint '+path);
 };
 const context=vm.createContext({...edgeDeps,accountingDay,...core,...access,...patch,...rules,Error,URL,Response,TextEncoder,crypto,structuredClone,fetch,console:{log(){},warn(){},error(){}},setTimeout,clearTimeout,AbortSignal,
  createSpacePricing:()=>({forSpace:async()=>null}),Deno:{env:{get:name=>name==='SUPABASE_URL'?'https://db.example':'fixture-key'},serve:fn=>handler=fn},EdgeRuntime:{waitUntil(){}},CATALOG_OPS:new Set(),box});
 vm.runInContext(metadataCode+'\n'+code,context);vm.runInContext('actor=async()=>box.who;',context);
 return {box,async send(type,data){const r=await handler({method:'POST',json:async()=>({op:'mutate',streamer:'papa',token:'fixture-token',revision:box.revision,signatures:{},action:{type,data}})});return {status:r.status,body:await r.json()};}};
}
test('主播改生日：存的是整份玩家資料，密碼和備註都在，記得是哪位主播按的；回給主播的沒有密碼',async()=>{
 const f=fixture(),r=await f.send('player',{playerId:'P1',name:'測試人員',ids:'t-1',names:'測試人員',certification:'',birthday:'08-15'});assert.equal(r.status,200,JSON.stringify(r.body));
 const c=f.box.commits[0],row=c.changes.find(x=>x.kind==='players');assert.deepEqual(c.changes.filter(x=>x.kind==='players').map(x=>x.id),['P1']);
 assert.equal(row.data.birthday,'08-15');assert.equal(row.data.birthdayAsk,true);assert.equal(row.data.password,'pw-1');assert.equal(row.data.note,'備註');
 assert.equal(c.actor_context.action,'player');assert.equal(c.actor_context.actor_streamer_id,'papa');
 const back=r.body.state.players.find(p=>p.playerId==='P1');assert.equal(back.birthday,'08-15');assert.equal(back.birthdayAsk,true);assert.equal(JSON.stringify(r.body).includes('pw-1'),false);
});
test('玩家第一次自己填：不一樣以他填的為準，記號拿掉；主播之後再改就直接換',async()=>{
 const f=fixture();await f.send('player',{playerId:'P1',name:'測試人員',birthday:'08-15'});
 f.box.who=PLAYER;let r=await f.send('self',{birthday:'08-16',welcomeDone:true});assert.equal(r.status,200,JSON.stringify(r.body));
 assert.equal(f.box.player.birthday,'08-16');assert.equal('birthdayAsk' in f.box.player,false);assert.ok(f.box.player.welcomeAt);assert.equal(r.body.state.players[0].birthdayAsk,undefined);
 f.box.who=HOST;r=await f.send('player',{playerId:'P1',name:'測試人員',birthday:'08-17'});assert.equal(r.status,200);assert.equal(f.box.player.birthday,'08-17');assert.equal('birthdayAsk' in f.box.player,false);
});
test('擋得住：沒有管玩家權限的主播、玩家冒充主播、亂填的日期、偷改記號',async()=>{
 const f=fixture(),same=JSON.stringify(f.box.player);
 f.box.allowed=false;assert.notEqual((await f.send('player',{playerId:'P1',name:'測試人員',birthday:'08-15'})).status,200);f.box.allowed=true;
 f.box.who=PLAYER;assert.notEqual((await f.send('player',{playerId:'P2',name:'別人',birthday:'08-15'})).status,200);f.box.who=HOST;
 for(const data of [{birthday:'02-30'},{birthday:'2000-08-15'},{birthday:'08-15',birthdayAsk:false},{birthday:'08-15',password:'x'}])assert.notEqual((await f.send('player',{playerId:'P1',name:'測試人員',...data})).status,200,JSON.stringify(data));
 assert.equal(f.box.commits.length,0);assert.equal(JSON.stringify(f.box.player),same);
});
