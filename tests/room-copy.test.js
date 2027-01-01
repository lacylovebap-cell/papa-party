import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createRoomCopy,roomCopyRooms,ROOM_COPY_LIVE} from '../src/room-copy.js';
function clock(){let t=1e6,id=0;const jobs=new Map();return {now:()=>t,schedule:(f,ms)=>{jobs.set(++id,{f,at:t+ms});return id;},cancel:i=>jobs.delete(i),async go(ms){const end=t+ms;for(;;){const next=[...jobs].filter(([,j])=>j.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;jobs.delete(next[0]);t=next[1].at;next[1].f();await null;}t=end;},jobs};}
const good={state:{revision:3,songs:[]},signatures:{songs:'a'},now:'x'},reply=(status,data)=>({status,json:async()=>data});
class Line{static all=[];constructor(url){this.url=url;this.readyState=0;this.sent=[];Line.all.push(this);}open(){this.readyState=1;this.onopen?.();}say(d){this.onmessage?.({data:d});}send(d){this.sent.push(d);}close(){this.readyState=3;}lose(){this.readyState=3;this.onclose?.();}}
const make=(more={})=>{const c=clock();Line.all=[];const told=[];const r=createRoomCopy({room:'papa',rooms:['papa'],location:{href:'https://x.workers.dev/v2.html'},Socket:Line,hidden:()=>false,onChange:()=>told.push(c.now()),random:()=>0,...c,fetch:async()=>reply(200,good),...more});return {c,r,told};};
const ask={op:'read',streamer:'papa'};
test('正式網址先關著：完全不問共用那份、也不連線',async()=>{
 assert.deepEqual(ROOM_COPY_LIVE,[]);assert.deepEqual(roomCopyRooms('paparty.app'),[]);assert.deepEqual(roomCopyRooms('example.com'),[]);assert.deepEqual(roomCopyRooms('papa-room-copy.someone.workers.dev'),['papa']);
 let n=0;const {r}=make({rooms:[],fetch:async()=>{n++;return reply(200,good);}});assert.equal(r.on,false);assert.equal(await r.read(ask),null);r.watch(true);assert.equal(n,0);assert.equal(Line.all.length,0);assert.equal(r.calm(),false);});
test('好好的就用共用那份；別的動作不收',async()=>{const {r}=make();assert.deepEqual(await r.read(ask),good);assert.equal(await r.read({op:'mutate'}),null);});
for(const [name,fetch] of [['回錯誤頁',async()=>reply(503,{})],['說要重新登入',async()=>reply(200,{error:'登入已到期，請重新登入'})],['少一半',async()=>reply(200,{state:{}})],['連不上',async()=>{throw Error('down');}],['看不懂',async()=>({status:200,json:async()=>{throw Error('bad');}})]])
 test(name+'：交給原本的路，一分鐘內不再試，之後再試',async()=>{let n=0;const {c,r}=make({fetch:async()=>{n++;return fetch();}});assert.equal(await r.read(ask),null);assert.equal(await r.read(ask),null);assert.equal(n,1);await c.go(61000);await r.read(ask);assert.equal(n,2);});
test('一直不回：兩秒半就放棄',async()=>{const {c,r}=make({fetch:(u,o)=>new Promise((_,no)=>o.signal.addEventListener('abort',()=>no(Error('stop'))))});const p=r.read(ask);await c.go(2600);assert.equal(await p,null);});
test('聽到有變就去看；一連串的湊在一起',async()=>{const {c,r,told}=make();await r.read(ask);r.watch(true);const l=Line.all[0];assert.equal(l.url,'wss://x.workers.dev/rc/live?room=papa');l.open();
 l.say('1');await c.go(10);assert.equal(told.length,1);l.say('1');l.say('1');l.say('1');await c.go(1000);assert.equal(told.length,1);await c.go(5000);assert.equal(told.length,2);l.say('q');await c.go(6000);assert.equal(told.length,2);});
test('正在走原本的路時，聽到喊聲不擠過去；休息完才又理它',async()=>{let bad=true;const {c,r,told}=make({fetch:async()=>bad?reply(503,{}):reply(200,good)});await r.read(ask);r.watch(true);const l=Line.all[0];l.open();l.say('1');await c.go(6000);assert.equal(told.length,0);
 bad=false;for(let i=0;i<3;i++){l.say('q');await c.go(20000);}l.say('1');await c.go(6000);assert.equal(told.length,1);});
test('線通著就不用一直問；線斷了照舊每 30 秒問',async()=>{const {c,r}=make();r.watch(true);assert.equal(r.calm(),false);Line.all[0].open();await r.read(ask);assert.equal(r.calm(),true);
 for(let i=0;i<5;i++){await c.go(30000);Line.all.at(-1).say('q');}assert.ok(Line.all[0].sent.includes('p'));assert.equal(r.calm(),false,'兩分半就再看一次');await r.read(ask);assert.equal(r.calm(),true);Line.all[0].lose();assert.equal(r.calm(),false);});
test('斷線會自己接回來，接回來先補看一次',async()=>{const {c,r,told}=make();r.watch(true);Line.all[0].open();Line.all[0].lose();assert.equal(Line.all.length,1);await c.go(6000);assert.equal(Line.all.length,2);Line.all[1].open();await c.go(10);assert.equal(told.length,1);});
test('線看起來通著、其實沒回應：自己換一條',async()=>{const {c,r}=make();r.watch(true);Line.all[0].open();await c.go(100000);assert.equal(Line.all.length,2);});
test('切走就收線，回來再接',async()=>{const {c,r}=make();r.watch(true);Line.all[0].open();r.watch(false);assert.equal(Line.all[0].readyState,3);await c.go(400000);assert.equal(Line.all.length,1);r.watch(true);assert.equal(Line.all.length,2);});
test('網頁只有「看」會問共用那份；總裁改玩家資料一定拿得到密碼才開',()=>{const app=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
 assert.match(app,/body\.op==='read'&&!body\.direct\?await roomCopy\.read\(payload\):null/);assert.match(app,/if\(roomCopy\.on&&superMode&&p\.playerId&&p\.password===undefined\)/);assert.equal(app.split('roomCopy.read(').length,2);});
test('再忙也不占住大家的資料庫：同時一份、五秒放手、忙就先停',()=>{const sql=fs.readFileSync(new URL('../supabase/migrations/202701020002_room_copy_guard.sql',import.meta.url),'utf8'),w=fs.readFileSync(new URL('../ops/room-copy/worker.js',import.meta.url),'utf8');
 assert.match(sql,/set statement_timeout to '5s'/);assert.match(sql,/pg_try_advisory_xact_lock/);assert.match(sql,/usename='authenticator' and state<>'idle'/);assert.match(sql,/PT503/);assert.match(sql,/ROOM_COPY_DENIED/);assert.doesNotMatch(sql,/pg_advisory_lock|pg_advisory_xact_lock|pg_sleep/);
 assert.match(w,/ASK_MS=6500/);assert.match(w,/HOLD_MS=90000/);assert.match(w,/if\(Date\.now\(\)<this\.rest\)throw/);});
test('資料庫的門：要通關碼、只讀、沒開的房間不給、玩家密碼不外流',()=>{const sql=fs.readFileSync(new URL('../supabase/migrations/202701020001_room_copy.sql',import.meta.url),'utf8');
 assert.match(sql,/grant execute on function public\.papa_room_copy\(text,text,jsonb\) to anon/);assert.match(sql,/revoke all on function public\.papa_room_pull\(text,text,jsonb\) from public,anon,authenticated/);assert.match(sql,/revoke all on function public\.papa_room_copy_invite\(text\) from public,anon,authenticated/);
 const gate=sql.slice(sql.indexOf('function public.papa_room_copy(pass'),sql.indexOf('function public.papa_room_copy_invite'));assert.doesNotMatch(gate,/\b(insert|update|delete)\b/i);assert.ok(gate.indexOf("raise exception 'ROOM_COPY_DENIED'")<gate.indexOf("ask='rooms'"));
 assert.match(sql,/e\.data-array\['password'\]/);assert.match(sql,/"password":"\*"/);});
