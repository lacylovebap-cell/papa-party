// 鬧鐘（12.26）：準備時間、廣播、推播，到時間才叫一次，不再每分鐘看。
// 用完整資料庫和真正的伺服器程式跑；排程器和對外呼叫換成會記帳的假的，不連網路。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {createFullSchemaDb} from './support/full-schema-db.js';
import {loadEdge} from './support/edge-harness.js';
import {empty,mutate,upgradePlatform} from '../src/core.js';
import {stateEntries} from '../src/state-patch.js';

const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8'),MIGRATION=read('supabase/migrations/202612260007_due_alarm.sql'),ROLLBACK=read('ops/due-alarm-rollback-20261226.sql');
const PARKED='0 0 1 1 *',MIN=60000,whole=t=>Math.ceil(t/MIN)*MIN;
const line=t=>{const d=new Date(t),m=d.getUTCMinutes();return `${m}${m<59?'-59':''} ${d.getUTCHours()} ${d.getUTCDate()} ${d.getUTCMonth()+1} *`;};
async function world(t){
 const f=await createFullSchemaDb(t),{db,q}=f;
 await db.exec(`create table cron.job(jobid bigserial primary key,jobname text unique,schedule text,command text);
  create or replace function cron.schedule(job text,schedule text,command text) returns bigint language sql as 'insert into cron.job(jobname,schedule,command) values($1,$2,$3) on conflict(jobname) do update set schedule=excluded.schedule,command=excluded.command returning jobid';
  create function cron.unschedule(job bigint) returns boolean language sql as 'delete from cron.job where jobid=$1 returning true';
  create table net.calls(id bigserial,body jsonb);
  create or replace function net.http_post(url text,body jsonb default null,params jsonb default null,headers jsonb default null,timeout_milliseconds int default 5000) returns bigint language sql as 'insert into net.calls(body) values($2) returning id';
  insert into cron.job(jobname,schedule,command) values('papa-notification-retry','* * * * *','old'),('papa-broadcast-release','* * * * *','old'),('papa-song-analysis','*/20 * * * *','keep');`);
 await db.exec(MIGRATION);
 const jobs=async()=>Object.fromEntries((await q('select jobname,schedule from cron.job order by jobname')).map(r=>[r.jobname,r.schedule]));
 const alarm=async()=>{const r=(await q("select (extract(epoch from ring_at)*1000)::float8 t,(select schedule from cron.job where jobname='papa-due') s from papa_due_alarm"))[0];return [r.t,r.s];};
 const rings=async(at,why)=>assert.deepEqual(await alarm(),at===null?[null,PARKED]:[whole(at),line(whole(at))],why);
 // 「馬上」的事排在下一個整分（太近就再下一個）
 const ringsSoon=async why=>{const [t,s]=await alarm(),now=Date.now();assert.ok(t%MIN===0&&t>now&&t<=now+MIN+3500,why+' '+(t-now));assert.equal(s,line(t));};
 const calls=async()=>{const n=(await q("select count(*)::int n from net.calls where body->>'op'='pushWorker'"))[0].n;await q('delete from net.calls');return n;};
 const tick=async()=>(await q('select papa_due_tick() r'))[0].r;
 // 時間過去了：鬧鐘和還沒做的事一起往前挪
 const later=async ms=>{const s=ms/1000;const [r0]=await q('update papa_due_alarm set ring_at=ring_at-make_interval(secs=>$1) returning (extract(epoch from ring_at)*1000)::float8 t',[s]);if(r0.t!==null)await q("update cron.job set schedule=$1 where jobname='papa-due'",[line(r0.t)]);await q("alter table papa_broadcasts disable trigger papa_due_broadcast");await q("alter table papa_push_jobs disable trigger papa_due_push");await q("alter table papa_v2_entities disable trigger user");
  await q(`update papa_broadcasts set send_at=send_at-make_interval(secs=>$1) where status='scheduled'`,[s]);await q(`update papa_push_jobs set available_at=available_at-make_interval(secs=>$1) where status='pending'`,[s]);
  for(const r of await q("select id,data->>'preparationEndsAt' e from papa_v2_entities where kind='queue' and data->>'status'='waiting' and coalesce(data->>'preparationEndsAt','')<>'' and coalesce(data->>'readyAt','')=''"))await q("update papa_v2_entities set data=data||jsonb_build_object('preparationEndsAt',$2::text) where kind='queue' and id=$1",[r.id,new Date(Date.parse(r.e)-ms).toISOString()]);
  await q("alter table papa_v2_entities enable trigger user");await q("alter table papa_push_jobs enable trigger papa_due_push");await q("alter table papa_broadcasts enable trigger papa_due_broadcast");};
 return {...f,jobs,alarm,rings,ringsSoon,calls,tick,later};
}
// 一位主播、兩位玩家、三首歌；玩家甲的手機有開推播
async function room(t){
 const w=await world(t),{q,db}=w;let s=empty();const at='2026-10-28T01:00:00Z',run=(type,data)=>s=mutate(s,{type,data},{role:'admin'},at);
 for(const [name,id] of [['玩家甲','a1'],['玩家乙','b1']])run('player',{name,ids:[id],password:'pw-1234',balance:9});
 for(const title of ['歌一','歌二','歌三'])run('song',{title,artist:'歌手'});s=upgradePlatform(s);
 for(const e of stateEntries(s))await q('insert into papa_v2_entities(kind,id,data) values($1,$2,$3)',[e.kind,e.id,e.data]);
 const [a,b]=s.players.map(p=>p.playerId),song=i=>s.songs[i];
 const cols=(await q("select column_name c,is_nullable n,column_default d,data_type t from information_schema.columns where table_schema='public' and table_name='papa_push_subscriptions'"));
 const sub=randomUUID(),fill={id:sub,streamer_id:'papa',recipient:a,endpoint:'https://push.example/1',subscription:{endpoint:'https://push.example/1'}};
 for(const c of cols)if(c.n==='NO'&&!c.d&&!Object.hasOwn(fill,c.c))fill[c.c]=/json/.test(c.t)?{}:/time/.test(c.t)?new Date().toISOString():'x';
 await q(`insert into papa_push_subscriptions(${Object.keys(fill)}) values(${Object.keys(fill).map((_,i)=>'$'+(i+1))})`,Object.values(fill));
 const wait=(id,player,i,ends,extra={})=>q("insert into papa_v2_entities(kind,id,data,space_id) values('queue',$1,$2,'space-001') on conflict(kind,id) do update set data=excluded.data",[id,{id,streamer_id:'papa',playerId:player,songId:song(i).songId,title:song(i).title,kind:'live',status:'waiting',preparationMinutes:5,preparationEndsAt:ends===null?null:new Date(ends).toISOString(),readyAt:null,...extra}]);
 const cast=(send,status='scheduled')=>q("insert into papa_broadcasts(streamer_id,space_id,streamer_name,author_key,audience,recipients,body,status,send_at) values('papa','space-001','怕怕','super','custom',$1,'今天提早開台',$2,$3) returning id",[[a],status,new Date(send).toISOString()]);
 const notices=async type=>(await q('select recipient,body from papa_notifications where type=$1 order by created_at,recipient',[type]));
 return {...w,s,a,b,sub,wait,cast,notices,song};
}

test('換班：舊的兩個拿掉、別的定時器不動；沒事就停著，不會空跑',async t=>{
 const w=await world(t);assert.deepEqual(await w.jobs(),{'papa-due':PARKED,'papa-due-sweep':'11 * * * *','papa-song-analysis':'*/20 * * * *'});
 await w.rings(null);assert.deepEqual(await w.tick(),{casts:0,ready:0,push:false,next:null});assert.equal(await w.calls(),0);await w.rings(null,'沒事的時候響了也不會自己再排');
 await w.db.exec(MIGRATION);assert.equal((await w.jobs())['papa-due'],PARKED,'重跑一次也一樣');
});
test('準備時間：排在到時間後的第一個整分；更早的往前調，更晚的不動；做完接下一件',async t=>{
 const w=await room(t),now=Date.now(),at=m=>now+m*MIN+7000;
 await w.wait('q1',w.a,0,at(10));await w.rings(at(10),'十分鐘後');
 await w.wait('q2',w.b,1,at(4));await w.rings(at(4),'更早的往前');
 await w.wait('q3',w.b,2,at(30));await w.rings(at(4),'更晚的不動');
 await w.wait('q2',w.b,1,at(4),{status:'cancelled'});await w.rings(at(4),'取消的先留著，響的時候再看');
 await w.later(5*MIN);assert.deepEqual([(await w.tick()).ready,await w.calls()],[0,0],'取消的不會提醒');await w.rings(at(10)-5*MIN,'接下一件');
 await w.later(6*MIN);const r=await w.tick();assert.deepEqual([r.ready,r.push],[1,true]);assert.deepEqual((await w.notices('ready')).map(n=>[n.recipient,/歌一/.test(n.body)]),[[w.a,true]]);assert.equal(await w.calls(),1,'同一次就叫伺服器送推播');
 assert.equal((await w.q("select data->>'stage' s from papa_v2_entities where id='q1'"))[0].s,'已準備好');await w.ringsSoon('推播還沒回報送到，下一分鐘再看');
 await w.q("update papa_push_jobs set status='sent' where status='pending'");await w.later(MIN+5000);assert.deepEqual([(await w.tick()).push,await w.calls()],[false,0]);await w.rings(at(30)-12*MIN-5000,'推播送完，剩下三十分鐘那首');
 await w.later(30*MIN);assert.equal((await w.tick()).ready,1);assert.equal((await w.notices('ready')).length,2);await w.rings(null,'玩家乙沒開推播，全部做完就停');
});
test('推播：伺服器自己送掉的話，下一分鐘看一眼就停；沒送成功就照重試時間再叫',async t=>{
 const w=await room(t),{q}=w,push=async()=>(await q("select status,attempts from papa_push_jobs order by id desc limit 1"))[0];
 await q("insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body) values('papa','怕怕',$1,'accepted',2,'收到點歌')",[w.a]);await w.ringsSoon('新通知');
 // 伺服器領走去送（這時候要等兩分鐘才算逾時）
 await q('select papa_claim_push()');assert.deepEqual(await push(),{status:'pending',attempts:1});await w.ringsSoon('領走了也還是下一分鐘看');
 await w.later(MIN+4000);assert.deepEqual([(await w.tick()).push,await w.calls()],[false,0],'還在送，不重複叫');const [t1]=await w.alarm();assert.ok(t1>Date.now(),'還沒回報，繼續顧著');
 // 送失敗：一分鐘後重試（比逾時早，鬧鐘要跟著往前）
 await w.later(MIN);await q("update papa_push_jobs set status='pending',available_at=now()+interval '5 seconds' where status='pending'");await w.ringsSoon('重試時間到就叫');
 await w.later(MIN+5000);assert.deepEqual([(await w.tick()).push,await w.calls()],[true,1]);
 await q("update papa_push_jobs set status='sent' where status='pending'");await w.later(2*MIN);await w.tick();assert.equal(await w.calls(),0);await w.rings(null,'送完就停');
});
test('廣播：審核中的不排；通過才排；到時間發出去，同一次就叫伺服器送',async t=>{
 const w=await room(t),{q}=w,at=Date.now()+90*MIN;const [{id}]=await w.cast(at,'review');await w.rings(null,'還在審核');
 await q("update papa_broadcasts set status='scheduled' where id=$1",[id]);await w.rings(at,'通過了');
 await w.later(40*MIN);assert.equal((await w.tick()).casts,0,'每小時那次看到還沒到，不會先發');await w.rings(at-40*MIN,'也不會動到排好的時間');
 await w.later(51*MIN);const r=await w.tick();assert.deepEqual([r.casts,r.push],[1,true]);assert.equal((await w.notices('message')).length,1);assert.equal(await w.calls(),1);
 assert.equal((await w.tick()).casts,0,'不會重發');
 // 取消的
 await q("update papa_push_jobs set status='sent'");await w.tick();await q("delete from papa_broadcasts");const [c]=await w.cast(Date.now()+20*MIN);await q("update papa_broadcasts set status='cancelled' where id=$1",[c.id]);await w.later(21*MIN);assert.equal((await w.tick()).casts,0);await w.rings(null);
});
test('整點、半夜、跨月跨年的時間都排得對',async t=>{
 const w=await room(t);
 for(const [when,text] of [['2027-01-31T15:59:00.000Z','59 15 31 1 *'],['2027-01-31T15:59:00.001Z','0-59 16 31 1 *'],['2026-12-31T23:59:30.000Z','0-59 0 1 1 *'],['2028-02-29T00:58:10.000Z','59 0 29 2 *'],['2027-03-05T04:07:00.000Z','7-59 4 5 3 *']]){
  await w.q("update papa_due_alarm set ring_at=null");await w.q('delete from papa_broadcasts');await w.cast(Date.parse(when));assert.equal((await w.alarm())[1],text,when);}
});
test('漏響的補得回來：過了 90 秒沒響，下一件進來就重排；每小時那次也會補',async t=>{
 const w=await room(t),now=Date.now();
 await w.wait('q1',w.a,0,now+5*MIN);await w.later(5*MIN+30000);const [t0]=await w.alarm();assert.ok(t0<=Date.now()+30000);
 await w.wait('q2',w.b,1,now+60*MIN);assert.equal((await w.alarm())[0],t0,'剛到時間、正要響的時候，新的一件不會把它往後擠');
 await w.later(4*MIN);await w.wait('q3',w.b,2,now+70*MIN);await w.ringsSoon('真的漏掉了：馬上補');
 await w.q("update papa_due_alarm set ring_at=now()-interval '20 minutes'");assert.equal((await w.tick()).ready,1,'每小時那次');assert.equal((await w.notices('ready')).length,1);
});
test('一件出錯不拖累別的；鬧鐘壞掉也不會擋住點歌和通知',async t=>{
 const w=await room(t),{q,db}=w,now=Date.now();
 await db.exec("create or replace function papa_broadcast_release() returns integer language plpgsql as $$begin raise exception 'boom';end $$");
 await w.cast(now-1000);await w.wait('q1',w.a,0,now-1000);let r=await w.tick();assert.deepEqual([r.casts,r.ready,r.push],[0,1,true],'廣播壞了，準備好和推播照樣');await w.ringsSoon('沒發成的下一分鐘再試');
 await db.exec("create or replace function cron.schedule(job text,schedule text,command text) returns bigint language plpgsql as $$begin raise exception 'no cron';end $$");await q("update papa_due_alarm set ring_at=null");
 await w.wait('q2',w.b,1,now+5*MIN);assert.equal((await q("select count(*)::int n from papa_v2_entities where id='q2'"))[0].n,1,'點歌照樣存得進去');
 await q("insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body) values('papa','怕怕',$1,'accepted',2,'收到')",[w.a]);assert.equal((await w.notices('accepted')).length,1);
 await w.wait('q3',w.b,2,null,{preparationEndsAt:'not a date'});assert.equal((await q("select count(*)::int n from papa_v2_entities where id='q3'"))[0].n,1,'時間格式怪怪的也不擋');
});
test('不會空響：算「要不要響」的條件，跟真的會去做的完全一樣',async t=>{
 const w=await room(t),past=Date.now()-MIN,marks=['readyAt','archived_at','voided_at'],flags=['awaitingAcknowledgment','awaitingPreparation'];let n=0,rang=0;
 for(let bits=0;bits<32;bits++)for(const status of ['waiting','pending','completed']){
  const extra={status};marks.forEach((k,i)=>{if(bits>>i&1)extra[k]=new Date(past).toISOString();});flags.forEach((k,i)=>{if(bits>>(i+3)&1)extra[k]=true;});
  await w.wait('q',w.b,0,past,extra);const due=(await w.q('select papa_due_next() is not null y'))[0].y,done=(await w.q('select papa_queue_prepare_due() n'))[0].n;assert.equal(due,done===1,JSON.stringify(extra));n++;rang+=done;
  assert.equal((await w.q('select papa_due_next() v'))[0].v,null,'做過就不再算');await w.q("alter table papa_v2_entities disable trigger user");await w.q("delete from papa_v2_entities where id='q'");await w.q("alter table papa_v2_entities enable trigger user");}
 assert.deepEqual([n,rang],[96,1]);
});
test('真的伺服器：主播設準備時間就排好鬧鐘，改成馬上好或取消就沒事要做',async t=>{
 const w=await room(t),{q,s}=w,edge=loadEdge(w.db,{adminUser:null}),ok=async(body,token)=>{const r=await edge.call({streamer:'papa',...body,token});assert.equal(r.status,200,body.op+' '+JSON.stringify(r.body).slice(0,300));return r.body;};
 const boss=(await ok({op:'adminLogin',password:'president-secret-2026'})).token,state=async()=>(await ok({op:'read'},boss)).state,act=async(type,data)=>ok({op:'mutate',revision:(await state()).revision,operationId:randomUUID(),action:{type,data}},boss);
 await act('onBehalf',{playerId:w.b,songId:w.song(0).songId,kind:'saved',giftConfirmed:true});const id=(await q("select id from papa_v2_entities where kind='queue'"))[0].id;await q("update papa_push_jobs set status='sent'");await q('update papa_due_alarm set ring_at=null');
 const t0=Date.now();await act('queue',{id,operation:'acknowledge',preparationMinutes:5});const ends=Date.parse((await q("select data->>'preparationEndsAt' e from papa_v2_entities where id=$1",[id]))[0].e);assert.ok(Math.abs(ends-t0-5*MIN)<5000);await w.rings(ends,'五分鐘後');
 await act('queue',{id,operation:'stage',preparationMinutes:0});await w.later(6*MIN);assert.equal((await w.tick()).ready,0,'已經說好了，不會再提醒一次');await q("update papa_push_jobs set status='sent'");await w.tick();await w.rings(null);
});
test('外面的人碰不到；退回腳本會把舊的兩個裝回來、收乾淨',async t=>{
 const w=await world(t),{db,q}=w;
 for(const role of ['anon','authenticated']){await db.exec('set role '+role);for(const sql of ['select papa_due_tick()','select papa_due_rearm()','select papa_due_next()','select * from papa_due_alarm'])await assert.rejects(q(sql),/permission denied/);await db.exec('reset role');}
 await db.exec(ROLLBACK);assert.deepEqual(await w.jobs(),{'papa-broadcast-release':'* * * * *','papa-notification-retry':'* * * * *','papa-song-analysis':'*/20 * * * *'});
 assert.equal((await q("select count(*)::int n from pg_proc where proname like 'papa_due_%' and proname not in('papa_due_alarm')"))[0].n,0);assert.equal((await q("select count(*)::int n from pg_trigger where tgname like 'papa_due_%'"))[0].n,0);assert.equal((await q("select to_regclass('papa_due_alarm') r"))[0].r,null);
 for(const {command} of await q("select command from cron.job where schedule='* * * * *'"))await db.exec(command);
});
