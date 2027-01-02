import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {createHash} from 'node:crypto';import {stripTypeScriptTypes} from 'node:module';
import {createNoticeLight} from '../src/notice-light.js';import {createNoticeDelta} from '../src/notification-delta.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),party=read('supabase/functions/party-api/index.ts'),sql=read('supabase/migrations/202701030001_ask_once.sql');
const h=x=>createHash('md5').update(JSON.stringify(x)).digest('hex').slice(0,12);
// 假的後台：跟資料庫一樣，手上有的只回第幾則
const server=box=>{const s={calls:[],off:false,async api(b){s.calls.push(b);const {rows,...rest}=structuredClone(box);if(!b.light||s.off)return {...rest,rows,deltaSupported:true,playerSoundVersion:null};const have=b.light.have,out=rows.map(r=>{const i=have.indexOf(h(r));return i<0?{h:h(r),r}:i;});return {light:1,rows:out,restH:h(rest),...(b.light.rest===h(rest)?{}:{rest}),deltaSupported:true,playerSoundVersion:null};}};return s;};
const row=i=>({id:'n'+i,body:'第'+i+'則',created_at:new Date(1.7e12+i*1000).toISOString(),read_at:null});

test('通知清單：手上有的只回第幾則，拼回來跟整份一模一樣；變了的、新的、刪掉的都對',async()=>{
 const box={rows:[3,2,1].map(row),preferences:{a:1},unread:{song:3},topic:'t',crossAchievements:[]},s=server(box),c=createNoticeLight(),ask=()=>c.inbox(s.api,'甲',{op:'notifications',page:0}),full=()=>({...structuredClone(box),deltaSupported:true,playerSoundVersion:null});
 assert.deepEqual(await ask(),full());assert.deepEqual(s.calls[0].light,{have:[],rest:null});
 assert.deepEqual(await ask(),full());assert.equal(s.calls[1].light.have.length,3);
 box.rows[1].read_at='2027-01-03T00:00:00Z';box.unread={song:2};assert.deepEqual(await ask(),full());
 box.rows.unshift(row(4));assert.deepEqual(await ask(),full());box.rows.splice(2,1);assert.deepEqual(await ask(),full());
 const a=await ask();a.rows[0].body='畫面自己改的';a.preferences.a=9;assert.deepEqual(await ask(),full(),'畫面改到的不會留在手上那份');
});
test('通知清單：不同身分、不同頁各自一份；後台還沒換或被關掉就原封不動；拼不起來就重拿整份',async()=>{
 const box={rows:[2,1].map(row),unread:{}},s=server(box),c=createNoticeLight();
 await c.inbox(s.api,'甲',{op:'notifications',page:0});await c.inbox(s.api,'乙',{op:'notifications',page:0});await c.inbox(s.api,'甲',{op:'notifications',page:1});
 assert.ok(s.calls.every(x=>x.light.have.length===0),'別人的、別頁的不會拿來用');
 s.off=true;assert.deepEqual((await c.inbox(s.api,'甲',{op:'notifications',page:0})).rows,box.rows);s.off=false;
 await c.inbox(s.api,'甲',{op:'notifications',page:0});assert.equal(s.calls.at(-1).light.have.length,0,'退回原本的路之後重新開始');
 let n=0;const odd=async b=>{n++;return b.light?{light:1,rows:[7],restH:'x'}:{rows:box.rows,unread:{}};};
 assert.deepEqual(await createNoticeLight().inbox(odd,'丙',{op:'notifications',page:0}),{rows:box.rows,unread:{}});assert.equal(n,2);
});
test('新通知：剛拿到的那一頁接得上就不再問一次，舊的排前面；接不上回 null 照原本問',()=>{
 const d=createNoticeDelta();assert.equal(d.take([row(1)]),null);d.seed([row(2),row(1)]);
 assert.deepEqual(d.take([4,3,2,1].map(row)).map(x=>x.id),['n3','n4']);assert.deepEqual(d.take([4,3,2].map(row)),[]);
 assert.equal(d.take([9,8].map(row)),null);assert.deepEqual(d.take([5,4].map(row)).map(x=>x.id),['n5'],'沒接上的時候記號不動');
});
// 只拿 askOnce、pickRooms、actor 這一段出來試
const part=party.slice(party.indexOf('let onceRest=0;'),party.indexOf('// 這些事用不到那一列主播資料'));
function door(reply){const calls=[];let now=1e6;const ctx=vm.createContext({Date:{now:()=>now},hash:async t=>'h:'+t,verifiedActor:async(t,s,r)=>r&&{...r},api:async(path,body)=>{calls.push([path.split('/').pop(),body]);if(path.endsWith('papa_verified_session_actor'))return {role:'player',playerId:'p'};return reply(body);}});vm.runInContext(stripTypeScriptTypes(part),ctx);return {calls,at:x=>{now+=x;},run:c=>vm.runInContext(c,ctx)};}
const fail=x=>{throw Object.assign(Error('x'),x);};
test('進門一次問完：人、那一位主播、權限一句就好，之後不再問名單',async()=>{
 const d=door(()=>({v:1,who:{role:'streamer_admin'},rooms:[{id:'papa',slug:'papa'}],may:true}));
 const r=await d.run("(async()=>{const w=await actor('streamer:a','papa','songs');return [w,await pickRooms(w,'papa'),doors.get(w).may]})()");
 assert.equal(JSON.stringify(r),'[{"role":"streamer_admin"},[{"id":"papa","slug":"papa"}],true]');assert.equal(JSON.stringify(d.calls),'[["papa_front_door",{"ask":{"hash":"h:streamer:a","room":"papa","pick":"papa","permission":"songs"}}]]');
 await d.run("pickRooms({},'別位')");assert.equal(JSON.stringify(d.calls.at(-1)[1]),'{"ask":{"pick":"別位"}}','要看的不是進門那一位就另外問');
});
test('關掉或還沒裝：照原本的問，一分鐘內不再試；資料庫忙不多問一輪',async()=>{
 for(const reply of [()=>({v:1,off:true}),()=>fail({rpcRejected:true,rpcMissing:true})]){const d=door(reply);assert.equal((await d.run("actor('player:a','papa')")).playerId,'p');assert.equal(await d.run("pickRooms({},'papa')"),null);
  assert.deepEqual(d.calls.map(x=>x[0]),['papa_front_door','papa_verified_session_actor']);d.at(61e3);await d.run("actor('player:a','papa')");assert.equal(d.calls[2][0],'papa_front_door','一分鐘後自己再試');}
 const no=door(()=>fail({rpcRejected:true}));await no.run("actor('player:a','papa')");await no.run("actor('player:a','papa')");assert.equal(no.calls.filter(x=>x[0]==='papa_front_door').length,2,'只有這一次被拒絕，不影響別人');
 const busy=door(()=>fail({rpcRejected:false}));await assert.rejects(busy.run("actor('player:a','papa')"));assert.equal(busy.calls.length,1);
});
test('資料庫：預設關著、外面的人不能直接呼叫；共用那份固定走原本的路',()=>{
 assert.match(sql,/ask_once boolean not null default false/);
 const fns=[...sql.matchAll(/create or replace function public\.(papa_\w+)\(/g)].map(x=>x[1]),back=read('ops/ask-once-rollback-20270103.sql');assert.equal(fns.length,7);
 for(const f of fns){assert.match(sql,new RegExp("array\\[[^\\]]*'"+f+'\\('));assert.ok(back.includes(f+'('),f);}
 assert.match(sql,/from public,\s*anon,\s*authenticated/);assert.match(read('ops/room-copy/worker.js'),/papa_front_door/);
 assert.match(read('src/notifications.js'),/notice-light\.js\?v=1\.3-ONCE\.1/);
});
