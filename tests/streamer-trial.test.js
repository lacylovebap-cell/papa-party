import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {stripTypeScriptTypes} from './support/ask-once-off.js';
import {trialAllows,roomLevel,saveStreamerLevel,LOCKED_MESSAGE,LEVEL_MESSAGES} from '../supabase/functions/party-api/streamer-level.js';
import {SNOW_OPS} from '../supabase/functions/party-api/snow-api.js';import {GAME_OPS} from '../supabase/functions/party-api/game-api.js';
import {isTrialRoom,roomLevelOf,lockDialogHtml,trialNoteHtml,lockedName,lockedControl} from '../src/streamer-trial.js';
import {createPlatformManagement} from '../src/platform-management.js';

const read=f=>fs.readFileSync(f,'utf8'),account='00000000-0000-4000-8000-000000000001';

test('還沒開通能用的：登入、待播頁、玩雪、小遊戲、星座、提醒；其他全部擋',()=>{
 for(const op of [...SNOW_OPS,...GAME_OPS,'zodiacDaily','read','roomSyncHead','deviceStart','deviceRefresh','logout','changeManagerPassword','notifications','pushSubscribe','messageCenter','annFeed','annRead','joinStatus','joinCreate'])assert.equal(trialAllows({op}),true,op);
 for(const op of ['mutate','publish','draftStart','import','songSearch','catalogSearch','catalogBatchAdd','chatSend','chatInbox','boardCreate','annCreate','annManage','bcCreate','abiChat','upload','uploadVideo','themeAccess','themeUpload','publicRouteSettings','publicRouteSave','playerManagementPage','achievementManagement','practiceSave','accountingSummary','events','listeningHistoryPage','platformStreamerLevel','setStreamerAccount','joinPending','joinDecide','backup','gamedelete','snowy','game','新功能',undefined,null,5])assert.equal(trialAllows({op}),false,String(op));
 assert.equal(trialAllows(null),false);
});

test('鎖住的訊息是「請找總裁開通」，而且不會被當成登入過期把主播登出',()=>{
 assert.match(LOCKED_MESSAGE,/請找總裁開通/);
 const app=read('src/app.js'),list=app.slice(app.indexOf('function managerSessionExpired('),app.indexOf('function discardManagerSession('));assert.ok(!list.includes(LOCKED_MESSAGE));
});

test('三種狀態前後端同一套',()=>{
 for(const [room,want] of [[{active:true},'open'],[{active:false,trial:true},'trial'],[{active:false},'closed'],[{active:true,trial:true},'open']]){assert.equal(roomLevel(room),want);assert.equal(roomLevelOf(room),want);assert.equal(isTrialRoom(room),want==='trial');}
 assert.equal(roomLevel(null),'closed');assert.equal(isTrialRoom(undefined),false);assert.equal(roomLevelOf({active:false,level:'trial'}),'trial');
});

test('改開通狀態：只收總裁帳號、三種狀態，結果對不上就說還沒確認',async()=>{
 const calls=[],api=async(path,body)=>{calls.push([path,body]);return {streamerId:body.requested_streamer,level:body.requested_level,before:'trial',name:'小葵',revision:9,boardMoved:2};};
 assert.deepEqual(await saveStreamerLevel(api,{streamerId:'xk',level:'open',subject:'駭客'},account),{streamerId:'xk',name:'小葵',before:'trial',level:'open'});
 assert.deepEqual(calls,[['/rest/v1/rpc/papa_streamer_open_level',{subject:account,requested_streamer:'xk',requested_level:'open'}]]);
 await assert.rejects(saveStreamerLevel(api,{streamerId:'xk',level:'open'},null),/僅限總裁/);
 for(const bad of [{level:'open'},{streamerId:'xk'},{streamerId:'xk',level:'vip'},{streamerId:'x'.repeat(201),level:'open'},{streamerId:['xk'],level:'open'}])await assert.rejects(saveStreamerLevel(api,bad,account),/開通狀態不正確/);
 assert.equal(calls.length,1);await assert.rejects(saveStreamerLevel(async()=>null,{streamerId:'xk',level:'open'},account),/尚未確認/);
 assert.ok(Object.values(LEVEL_MESSAGES).every(x=>/[一-龥]/.test(x)));
});

test('打包後的後端：還沒開通的主播打鎖住的功能，一筆資料庫都不會碰到；玩雪照樣進得去；一開通就放行',async()=>{
 const out=path.join(os.tmpdir(),'papa-edge-trial-'+process.pid+'.ts');
 execFileSync(process.execPath,['build-edge.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PAPA_EDGE_BUNDLE_OUT:out}});
 const source=read(out).replace(/^import webpush .*;\r?\n/m,'const webpush={};');fs.rmSync(out);assert.doesNotMatch(source,/^import .*streamer-level/m);
 let handler,trial=true;const seen=[];
 const directory=[{id:'papa',slug:'papa',display_name:'怕怕',active:true,spaceId:'space-001'},{id:'xk',slug:'xk',display_name:'小葵',active:false,trial:true,spaceId:'space-001'},{id:'gone',slug:'gone',display_name:'停用',active:false,spaceId:'space-001'}];
 const reply=v=>({ok:true,status:200,text:async()=>JSON.stringify(v)});
 const context=vm.createContext({URL,crypto,structuredClone,TextEncoder,console,Date,Response,AbortSignal,Deno:{env:{get:k=>k==='SUPABASE_URL'?'https://example.supabase.co':'test'},serve:h=>handler=h},EdgeRuntime:{waitUntil:()=>{}},
  fetch:async(url,init)=>{const p=new URL(url).pathname,name=p.split('/').at(-1);seen.push(name);
   if(name==='papa_verified_session_actor')return reply({role:'streamer_admin',accountId:account,spaceId:'space-001',streamerId:'xk',playerId:null,loginId:null,deviceSessionId:null,...(trial?{trial:true}:{})});
   if(name.startsWith('papa_streamer_directory'))return reply(directory);if(name==='papa_management_room_permission')return reply(true);if(name==='papa_space_center_directory')return reply({version:1,rows:[{id:'space-001',hosts:[{id:'papa'},{id:'xk'}]},{id:'gone',kind:'streamer'}]});
   if(name==='papa_snow_home')return reply({host:null,me:null});return reply(null);}});
 vm.runInContext(stripTypeScriptTypes(source),context);
 const send=async body=>{seen.length=0;const r=await handler({method:'POST',json:async()=>({token:'streamer:'+'a'.repeat(72),streamer:'xk',...body})});return [r.status,await r.json()];};
 for(const body of [{op:'mutate',action:{type:'song',data:{title:'x'}}},{op:'mutate',action:{type:'settings',data:{}}},{op:'songSearch'},{op:'chatSend'},{op:'boardList'},{op:'annCreate'},{op:'abiChat'},{op:'publicRouteSave'},{op:'以後新加的功能'}]){const [status,data]=await send(body);assert.deepEqual([status,data.error],[400,LOCKED_MESSAGE],body.op);assert.deepEqual(seen,['papa_verified_session_actor'],body.op+' 擋在最前面');}
 assert.deepEqual(await send({op:'snowHome',host:'xk'}),[200,{host:null,me:null}]);
 trial=false;const [,opened]=await send({op:'songSearch',query:'x'});assert.notEqual(opened.error,LOCKED_MESSAGE);assert.ok(seen.length>1);
 assert.notEqual((await send({op:'platformStreamerLevel',streamerId:'xk',level:'open'}))[0],200,'主播不能自己開通');assert.ok(!seen.includes('papa_streamer_open_level'));
 // 登入名單帶狀態；平台管理的清單也帶狀態
 assert.deepEqual((await send({op:'entryLegacyRooms'}))[1].rooms.map(r=>[r.slug,r.level]),[['papa',undefined],['xk','trial'],['gone','closed']]);
 vm.runInContext("actor=async()=>({role:'super_admin',accountId:'"+account+"'})",context);
 const list=(await send({op:'platformSpaceDirectory',category:'all',q:'',page:1}))[1].rows;assert.deepEqual([...list[0].hosts.map(x=>x.level),list[1].level],['open','trial','closed']);assert.equal('level' in list[0],false);
});

test('彈窗、待播頁說明的字',()=>{
 const html=lockDialogHtml('歌本<',x=>x.replace('<','&lt;'));assert.match(html,/請找總裁開通/);assert.match(html,/「歌本&lt;」開通後就能用/);assert.match(lockDialogHtml('',x=>x),/這個功能開通後就能用/);
 assert.match(trialNoteHtml(),/data-games="manager"[\s\S]*data-zodiac="manager"/);assert.doesNotMatch(trialNoteHtml({snow:false,games:false}),/堆，存好|data-games/);
 assert.doesNotMatch((html+trialNoteHtml()).replace(/<[^>]+>|&lt;/g,''),/[A-Za-z]{2,}/,'看得到的字沒有英文');
 const el=(text,more={})=>({textContent:text,getAttribute:()=>null,closest:()=>null,matches:()=>false,...more});
 assert.equal(lockedName(el('🎵 歌本')),'歌本');assert.equal(lockedName(el('＋ 加入待播')),'加入待播');assert.equal(lockedName(el('很長很長很長很長很長很長的一句話')),'');assert.equal(lockedName(el('✉️',{matches:s=>s==='[data-pm="chat"]'})),'私訊');assert.equal(lockedName(el('',{closest:s=>s.includes('.abi-fab')})),'小阿碧');
 assert.equal(lockedControl(null),null);
});

test('畫面真的有接上：待播頁以外都轉回待播、後台按鈕、大家的雪人不給去主頁',()=>{
 const app=read('src/app.js');
 assert.match(app,/trial\.active\(\)&&tab!=='queue'/);assert.match(app,/isTrialRoom\(state\.currentStreamer\),show:trialLocked/);assert.match(app,/closedHomeScope===syncReadIdentity\(\)/);
 assert.match(read('src/snow.js'),/!mine&&p\.slug&&/,'沒有主頁網址就不出現「去主頁」');
 assert.match(read('src/host-page.js'),/board\.locked/);assert.match(read('src/host-mode.js'),/board\?\.locked/);
});

// ---- 總裁的平台管理 ----
const escape=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const tick=async(n=8)=>{for(let i=0;i<n;i++)await new Promise(resolve=>setTimeout(resolve,0));};
class Fields{constructor(form){this.data=form.fields;}get(k){return this.data[k]??null;}getAll(k){return this.data[k]==null?[]:[].concat(this.data[k]);}has(k){return this.data[k]!==undefined;}*[Symbol.iterator](){yield* Object.entries(this.data);}}
function center(level='trial',handler=()=>null){
 globalThis.FormData=Fields;const calls=[],asked=[];let ids=0,now=level;
 const host=(id,name,lv)=>({id,spaceId:'space-001',spaceName:'聲瑪',name,slug:id,active:lv==='open',loginEnabled:true,loginExists:true,operational:true,level:lv,descriptor:{id,slug:id,display_name:name,active:lv==='open'}});
 const rows=()=>({rows:[{id:'space-001',kind:'hall',name:'聲瑪',status:'active',revision:3,operational:true,managers:[],hostCount:2,hosts:[host('papa','怕怕','open'),host('xk','小葵',now)]}],total:1,page:1,pages:1});
 const c=createPlatformManagement({api:async body=>{calls.push(body);const x=handler(body);if(x instanceof Error)throw x;if(x)return x;if(body.op==='platformStreamerLevel'){if(body.streamerId==='xk')now=body.level;return {streamerId:body.streamerId,level:body.level};}if(body.op==='platformProvisionStreamer')return {spaceId:'space-001',streamerId:body.descriptor.id||'new',slug:body.descriptor.slug,loginExists:true,loginEnabled:true};return rows();},identity:()=>'boss',escape,changed:()=>{},uuid:()=>'op-'+(++ids),confirm:t=>{asked.push(t);return true;},streamerHome:()=>{}});
 const root={querySelector:()=>null,contains:()=>true};
 return {c,calls,asked,press:async(action,id='')=>{c.bind(root);root.onclick({target:{closest:()=>({dataset:{pmAction:action,pmId:id},isConnected:false,closest:()=>null,textContent:''})}});await tick();},
  send:async(type,fields,boxes=[])=>{c.bind(root);root.onsubmit({target:{dataset:{pmForm:type},fields,matches:()=>true,querySelectorAll:()=>boxes.map(name=>({name}))},preventDefault(){}});await tick();},
  card:name=>{const html=c.html(),i=html.indexOf('<b>'+name+'</b>');return html.slice(i,html.indexOf('</article>',i));},modal:()=>c.html().split('<template data-pm-dialog-content>')[1]||''};
}
test('總裁在主播名單上勾「開通」：先問、只送一次、勾勾馬上變；怕怕自己沒有這個勾',async()=>{
 const {c,calls,asked,press,card}=center();await c.load();
 assert.match(card('小葵'),/role="checkbox"[^>]*aria-checked="false" data-pm-action="level-open" data-pm-id="xk"[\s\S]*<b>開通<\/b><small>現在只開待播頁，玩家看不到</);assert.doesNotMatch(card('小葵'),/查看專屬首頁/);assert.doesNotMatch(card('怕怕'),/level-|role="checkbox"/);
 await press('level-open','xk');assert.match(asked[0],/要開通「小葵」嗎/);
 const sent=calls.filter(b=>b.op==='platformStreamerLevel');assert.deepEqual(sent.map(({streamerId,level,management})=>[streamerId,level,management]),[['xk','open',true]]);
 assert.equal(c.state().editor,null);assert.match(card('小葵'),/aria-checked="true" data-pm-action="level-trial"[\s\S]*玩家看得到主頁，可以點歌/);assert.match(card('小葵'),/查看專屬首頁/);
 await press('level-trial','xk');assert.match(asked[1],/改成只開待播頁嗎[\s\S]*歌本和紀錄都會留著/);assert.match(card('小葵'),/aria-checked="false"/);
 const off=center('closed');await off.c.load();assert.match(off.card('小葵'),/現在停用，不能登入[\s\S]*data-pm-action="level-trial"[^>]*>只開待播頁</);
});
test('新增主播同一頁就能勾「開通」，沒勾是只開待播頁；編輯只在真的有改時才送；沒換成功會說清楚',async()=>{
 const a=center();await a.c.load();await a.press('add-hall-host','space-001');assert.match(a.modal(),/<input type="checkbox" name="opened" ><b>開通<\/b>/);
 const base={spaceId:'space-001',display_name:'新人',slug:'new-one',home_title:'',subtitle:''},login={password:'pass-1',passwordConfirm:'pass-1',loginEnabled:'on'},levels=x=>x.calls.filter(b=>b.op==='platformStreamerLevel').map(b=>[b.streamerId,b.level]),saved=x=>x.calls.find(b=>b.op==='platformProvisionStreamer').descriptor;
 await a.send('streamer',{...base,...login},['loginEnabled','opened']);
 assert.equal(saved(a).active,false);assert.deepEqual(levels(a),[['new','trial']]);assert.match(a.modal(),/「新人」已建立[\s\S]*只開待播頁/);
 const now=center();await now.c.load();await now.press('add-hall-host','space-001');await now.send('streamer',{...base,...login,opened:'on'},['loginEnabled','opened']);
 assert.equal(saved(now).active,false,'先建好再開通');assert.deepEqual(levels(now),[['new','open']],'直接開通也走同一條路，主持看板同名的手動那一筆才會一起換');assert.match(now.modal(),/「新人」已建立/);assert.doesNotMatch(now.modal(),/只開待播頁）/);
 const b=center();await b.c.load();await b.press('edit-streamer','xk');await b.send('streamer',{...base,display_name:'小葵',slug:'xk'},['opened']);
 assert.equal('active' in saved(b),false);assert.deepEqual(levels(b),[]);
 const up=center();await up.c.load();await up.press('edit-streamer','xk');await up.send('streamer',{...base,display_name:'小葵',slug:'xk',opened:'on'},['opened']);assert.deepEqual(levels(up),[['xk','open']]);
 const shut=center('closed');await shut.c.load();await shut.press('edit-streamer','xk');await shut.send('streamer',{...base,display_name:'小葵',slug:'xk'},['opened']);assert.deepEqual(levels(shut),[],'停用的只改資料，不會被順便打開');
 const c=center('trial',body=>body.op==='platformStreamerLevel'?Error('連線中斷'):null);await c.c.load();await c.press('add-hall-host','space-001');await c.send('streamer',base,['opened']);assert.match(c.c.state().error,/主播資料存好了，但待播頁還沒打開：連線中斷。[\s\S]*按「只開待播頁」/);
});
