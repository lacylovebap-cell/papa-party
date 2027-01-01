// 1.3-WRITE.1 點歌、存歌的省送法：網頁先存、再跟共用那份拿畫面
import {supportsOperationReceipt,sendReceiptedOperation} from '../src/operation-recovery.js';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {stripTypeScriptTypes} from 'node:module';
import {createWebSyncRecovery} from '../src/web-sync-recovery.js';import {webApiFailure} from '../src/web-api-errors.js';import {refreshView} from '../src/view-refresh.js';import {appContext} from './support/app-deps.js';
const app=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8'),lines=app.split(/\r?\n/);
const fn=name=>{const i=lines.findIndex(l=>l.startsWith('function '+name+'(')||l.startsWith('async function '+name+'('));assert.ok(i>=0,name);if(lines[i].endsWith('}'))return lines[i];const e=lines.findIndex((l,n)=>n>i&&l==='}');return lines.slice(i,e+1).join('\n');};
const a=lines.findIndex(l=>l.startsWith('let unavailableReadScope=')),z=lines.findIndex((l,i)=>i>a&&l.startsWith('function refresh('));
// reply(body) 回要給的東西；丟錯誤就是斷線。copy 是共用那份的回覆
function page({ready=true,reply,copy=()=>null,native=false}){
 const calls=[],copies=[],renders=[];let ctx;
 ctx=appContext({supportsOperationReceipt,sendReceiptedOperation,crypto,AbortSignal,URL,JSON,Date,structuredClone,queueMicrotask,webApiFailure,refreshView,window:{scrollX:0,scrollY:0,scrollTo(){}},pageViewKey:()=>'home',
  createWebSyncRecovery:o=>createWebSyncRecovery({...o,schedule:()=>1,cancel(){}}),nativeRoomSpace:()=>native,
  roomCopy:{on:true,calm:()=>false,ready:()=>ready,watch(){},read:async b=>{copies.push(b);return copy(b);}},
  state:{revision:10,currentStreamer:{id:'papa',spaceId:'space-001'},queue:[]},full:null,session:{playerId:'P1',token:'t',role:'player',spaceId:'space-001'},admin:null,draft:null,demo:false,entryPending:false,busy:false,route:'home',selectedPlayer:null,
  signatures:{queue:'old'},offset:0,lastFullRefreshAt:Date.now(),streamerSlug:'papa',API:'https://api.example.test/x',PUBLISHABLE_KEY:'k',location:{href:'https://x.test/#home'},navigator:{onLine:true},
  document:{hidden:false,querySelector:()=>null,activeElement:{matches:()=>false}},isAdmin:()=>false,managerSessionExpired:()=>false,discardManagerSession(){},acceptSessionIdentity(){},put(){},get:()=>null,actor:()=>({role:'player'}),clock:()=>new Date(),publicView:()=>({}),timeValue:v=>Date.parse(v),
  render:()=>renders.push(ctx.state.revision),invalidateCatalogTabs(){},notifications:{localChange(){},refresh:async()=>{}},chat:{refresh:async()=>{}},achievementPanel:{load:async()=>{}},
  fetch:async(_u,o)=>{const body=JSON.parse(o.body);calls.push(body);const d=await reply(body,calls.length);return {status:d.error?400:200,ok:!d.error,json:async()=>d};}});
 vm.runInContext(['api','syncReadIdentity','syncCanRender','updateLiveSyncStatus','readLatestState','refresh','readAfterWrite','dispatch'].map(fn).join('\n')+'\n'+lines.slice(a,z).join('\n')+'\nglobalThis.appSync=syncRecovery;',ctx);
 return {ctx,calls,copies,renders,send:()=>vm.runInContext("dispatch('request',{songId:'s',kind:'saved'})",ctx),look:f=>vm.runInContext('refresh('+!!f+')',ctx)};}
const saved={state:{},revision:12,committed:true,ready:true},view={state:{revision:12,queue:[{id:'mine'}]},signatures:{queue:'new'},ready:true};
test('存好只回「好了」，畫面跟共用那份拿：不用再問原本的路',async()=>{const p=page({reply:()=>saved,copy:()=>view});await p.send();
 assert.equal(p.calls.length,1);assert.equal(p.calls[0].slim,1);assert.equal(p.copies.length,1);assert.equal(p.copies[0].after,12);assert.equal(p.copies[0].revision,-1);
 assert.deepEqual(JSON.parse(JSON.stringify(p.ctx.state.queue)),[{id:'mine'}]);assert.equal(p.ctx.state.revision,12);assert.equal(p.ctx.signatures.queue,'new');assert.deepEqual(p.renders,[12]);});
test('共用那份拿不到，或給的比較舊：改問原本的路，存的那一下不會再送',async()=>{for(const copy of [()=>null,()=>({...view,state:{revision:11,queue:[]}})]){const p=page({reply:b=>b.op==='mutate'?saved:view,copy});
 if(copy()){p.ctx.roomCopy.read=async b=>{p.copies.push(b);return p.copies.length===1?copy():null;};}
 await p.send();assert.equal(p.calls.filter(b=>b.op==='mutate').length,1);assert.equal(p.ctx.state.revision,12);assert.equal(p.ctx.state.queue[0].id,'mine');}});
test('畫面兩邊都拿不到：說已經送出，不重送',async()=>{const p=page({reply:b=>{if(b.op==='mutate')return saved;throw Error('offline');}});await assert.rejects(p.send(),e=>e.receiptConfirmed===true&&/勿重複送出/.test(e.message));assert.equal(p.calls.filter(b=>b.op==='mutate').length,1);assert.equal(p.ctx.state.revision,10);});
test('送出去斷線：查到有存就拿最新畫面，不重送',async()=>{const p=page({reply:b=>{if(b.op==='mutate')throw Error('offline');if(b.op==='operationReceipt')return {committed:true,revision:12};return view;}});await p.send();assert.equal(p.calls.filter(b=>b.op==='mutate').length,1);assert.equal(p.ctx.state.queue[0].id,'mine');});
test('共用那份在休息、或別的空間：照原本的送法，一次拿回畫面',async()=>{for(const x of [{ready:false},{native:true}]){const p=page({...x,reply:()=>view});await p.send();assert.equal('slim' in p.calls[0],false);assert.equal(p.calls.length,1);assert.equal(p.copies.length,0);assert.equal(p.ctx.state.revision,12);}});
test('後台還是舊版、照舊回整份畫面：也照收',async()=>{const p=page({reply:()=>view});await p.send();assert.equal(p.copies.length,0);assert.equal(p.ctx.state.queue[0].id,'mine');});
test('平常看頁面不會帶「剛存好」的號碼，沒變就不用再拿整份',async()=>{const p=page({reply:()=>view,copy:()=>({state:{},ready:true})});await p.look();assert.equal(p.copies.length,1);assert.equal('after' in p.copies[0],false);assert.equal(p.copies[0].revision,10);assert.equal('fresh' in p.copies[0],false);await p.look(true);assert.equal(p.copies[1].fresh,true);});
test('party-api：共用那份沒有玩家密碼，會動到玩家、設定、歌本的絕不用它存',()=>{const api=fs.readFileSync(new URL('../supabase/functions/party-api/index.ts',import.meta.url),'utf8');
 assert.match(api,/COPY_KINDS=new Set\(\['queue','ledger','crowns','cards','wishes'\]\)/);assert.match(api,/copiedStates\.has\(before\)&&\[\.\.\.patch\.changes,\.\.\.patch\.removed\]\.some\(\(row:any\)=>!COPY_KINDS\.has\(row\.kind\)\)\)throw needsFullLoad\(\)/);
 assert.match(api,/b\.slim===1&&roomScoped&&businessSpace==='space-001'\?await writeSource\(/);});
test('party-api：批次點歌、換歌也先用那份；commit 擋下就換原本的路再算一次，別的錯照說',async()=>{const api=fs.readFileSync(new URL('../supabase/functions/party-api/index.ts',import.meta.url),'utf8'),i=api.indexOf('async function withWriteSource('),code=stripTypeScriptTypes(api.slice(i,api.indexOf('\n}',i)+2));
 const make=(copy,loads)=>new Function('writeSource','load',code+';return withWriteSource;')(async()=>copy,async()=>{loads.push(1);return 'full';});
 for(const [copy,fail,want,n] of [[null,0,['full'],1],['off',0,['full'],1],[{state:'copy'},0,['copy'],0],[{state:'copy'},'NEEDS_FULL_LOAD',['copy','full'],1]]){const loads=[],seen=[];await make(copy,loads)({id:'papa'},'P',async s=>{seen.push(s);if(fail&&s==='copy')throw Object.assign(Error('x'),{code:fail});});assert.deepEqual(seen,want);assert.equal(loads.length,n);}
 const loads=[];await assert.rejects(make({state:'copy'},loads)({id:'papa'},'P',async()=>{throw Object.assign(Error('資料剛更新了'),{code:'VERSION_CONFLICT'});}),/剛更新/);assert.equal(loads.length,0);});
