// 發通知（1/1）：用完整資料庫和真正的伺服器程式跑，推播換成會記帳的假的，不連網路。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash,randomUUID} from 'node:crypto';
import {createFullSchemaDb} from './support/full-schema-db.js';
import {loadEdge} from './support/edge-harness.js';
const sha=s=>createHash('sha256').update(s).digest('hex'),MIGRATION=fs.readFileSync(new URL('../supabase/migrations/202701010010_notice_send.sql',import.meta.url),'utf8');
const ALL_ON={pushEnabled:true};

// 主播：怕怕、米米（開通）、阿開（還沒開通）、停停（停用）。主持：怕怕、阿開、老 L（沒有帳號）。
// 玩家：甲（兩支手機，其中一支在兩位主播那邊都登記過）、乙（沒開通知）、丙（登記過期）、丁（只去過米米那裡）、測試人員。
async function world(t){
 const f=await createFullSchemaDb(t),{q,db}=f,pushes=[];
 const streamers=[{id:'papa',slug:'papa',display_name:'怕怕',active:true},{id:'m1',slug:'mimi',display_name:'米米',active:true},{id:'t1',slug:'kai',display_name:'阿開',active:false,trial:true},{id:'c1',slug:'stop',display_name:'停停',active:false}];
 await q("insert into papa_v2_entities(kind,id,data) values('meta','1',$1) on conflict(kind,id) do update set data=papa_v2_entities.data||excluded.data",[{streamers,streamerSettings:{}}]);
 for(const s of streamers)await q("insert into papa_space_streamers(streamer_id,space_id) values($1,'space-001') on conflict do nothing",[s.id]);
 for(const id of ['papa','m1','t1'])await q("insert into papa_streamer_accounts(streamer_id,password_hash,enabled) values($1,'x',true) on conflict(streamer_id) do update set enabled=true",[id]).catch(async()=>{const cols=await q("select column_name c,is_nullable n,column_default d,data_type t from information_schema.columns where table_name='papa_streamer_accounts' and table_schema='public'");const row={streamer_id:id,enabled:true};for(const c of cols)if(c.n==='NO'&&!c.d&&!(c.c in row))row[c.c]=/time/.test(c.t)?new Date().toISOString():/json/.test(c.t)?{}:/int/.test(c.t)?1:'x';await q(`insert into papa_streamer_accounts(${Object.keys(row)}) values(${Object.keys(row).map((_,i)=>'$'+(i+1))}) on conflict(streamer_id) do update set enabled=true`,Object.values(row));});
 const P={甲:'P1',乙:'P2',丙:'P3',丁:'P4',測試人員:'P900000000'};
 for(const [name,id] of Object.entries(P))await q("insert into papa_v2_entities(kind,id,data) values('players',$1,$2)",[id,{playerId:id,name}]);
 for(const [room,id] of [['papa','P1'],['papa','P2'],['papa','P3'],['papa','P900000000'],['m1','P1'],['m1','P4']])await q('insert into papa_notice_preferences(streamer_id,recipient) values($1,$2) on conflict do nothing',[room,id]);
 for(const [room,id] of [['papa','P1'],['papa','P2']])await q("insert into papa_v2_entities(kind,id,data,space_id) values('queue',$1,$2,'space-001')",[randomUUID(),{streamer_id:room,playerId:id,status:'completed'}]);
 for(const h of ['怕怕','阿開','老 L'])await q("insert into papa_host_people(space_id,name) values('space-001',$1)",[h]);
 const login=async(who,row)=>{const token=(row.role==='player'?'player:':row.role==='super_admin'?'admin:':'streamer:')+who;await q("insert into papa_v2_sessions(token_hash,player_id,login_id,expires_at,role,streamer_id) values($1,$2,'',now()+interval '1 day',$3,$4)",[sha(token),row.player,row.role||null,row.streamer||null]);return token;};
 const T={boss:await login('boss',{player:'__admin__',role:'super_admin'})};
 for(const id of ['papa','m1','t1'])T[id]=await login(id,{player:'__streamer__:'+id,role:'streamer_admin',streamer:id});
 for(const id of Object.values(P))T[id]=await login(id,{player:id,role:'player'});
 const sub=async(room,recipient,phone,token)=>{const id=randomUUID();await q("insert into papa_push_subscriptions(id,streamer_id,recipient,endpoint,subscription,session_hash) values($1,$2,$3,$4,$5,$6)",[id,room,recipient,'https://push.example/'+phone,{endpoint:'https://push.example/'+phone},sha(token)]);await q('insert into papa_notice_preferences(streamer_id,recipient,preferences) values($1,$2,$3) on conflict(streamer_id,recipient) do update set preferences=excluded.preferences',[room,recipient,ALL_ON]);return id;};
 await sub('papa','P1','甲1',T.P1);await sub('m1','P1','甲1',T.P1);await sub('m1','P1','甲2',T.P1);
 const gone=await sub('papa','P3','丙1',T.P3);await sub('papa','P900000000','測1',T.P900000000);
 await sub('papa','__admin__','怕後台',T.papa);await sub('__global__','__super__','怕手機',T.boss);await sub('__global__','__super__','怕後台',T.boss);
 await sub('m1','__admin__','米1',T.m1);
 for(const [host,phone] of [['阿開','開看板'],['老 L','L看板'],['怕怕','怕看板']])await q("insert into papa_host_push(endpoint,space_id,host,subscription) values($1,'space-001',$2,$3)",['https://push.example/'+phone,host,{endpoint:'https://push.example/'+phone}]);
 // 丙的手機很久沒開，上次送就回說沒有這台了
 const [old]=await q("insert into papa_notifications(streamer_id,streamer_name,recipient,type,level,body) values('papa','怕怕','P3','system',1,'舊的') returning id");
 await q("update papa_push_jobs set status='failed',last_error='subscription_expired_410' where notice_id=$1 and subscription_id=$2",[old.id,gone]);
 await q('delete from papa_push_jobs where status=$1',['pending']);
 await q("insert into papa_notice_config(id,value) values('vapid','{\"publicKey\":\"a\",\"privateKey\":\"b\"}'),('worker','{\"secret\":\"s\"}') on conflict(id) do update set value=excluded.value");
 const dead=new Set(['https://push.example/丙1']);
 const edge=loadEdge(db,{log:x=>{if(x.error&&process.env.SHOW)console.log(JSON.stringify(x));},outside:async(url,init)=>{pushes.push({phone:decodeURIComponent(url.split('/').pop()),...JSON.parse(init.body)});return {ok:!dead.has(decodeURIComponent(url)),status:dead.has(decodeURIComponent(url))?410:201,text:async()=>''};}});
 vm.runInContext('webpush.generateRequestDetails=(sub,payload)=>({endpoint:sub.endpoint,method:"POST",headers:{},body:payload})',edge.context);
 const call=async(who,body)=>{const r=await edge.call({token:T[who],streamer:'papa',...body});if(r.status!==200)throw Error(r.body?.error||JSON.stringify(r.body));return r.body;};
 const send=(who,o={})=>call(who,{op:'ntSend',text:'晚上 8 點開唱 🎤',audience:'all',keep:'ann',go:'ann',push:true,clientId:randomUUID(),...o});
 const phones=()=>pushes.splice(0).map(p=>p.phone).sort();
 return {...f,call,send,pushes,phones,T,edge};
}

test('總裁發給全部：一個人只收一次、一台手機只跳一次，總裁自己也收得到；過期的手機算出來',async t=>{
 const w=await world(t),open=await w.call('boss',{op:'ntOpen'});
 assert.deepEqual(open.audiences.map(a=>[a.id,a.people??null]),[['all',9],['player',5],['streamer',3],['host',3],['pick',null]]);
 assert.equal(open.people.length,9);assert.equal(open.people.find(p=>p.name==='乙').push,false);assert.deepEqual(open.people.filter(p=>p.kind==='host').map(p=>p.key).sort(),['host:老 L','streamer:t1']);
 const n=await w.call('boss',{op:'ntCount',audience:'all',keep:'ann'});assert.deepEqual(n,{people:9,pushPeople:6,devices:8,dead:1});
 const r=await w.send('boss');
 assert.deepEqual([r.status,r.people,r.sent,r.dead,r.never,r.read,r.pending],['sent',9,8,1,2,0,0],JSON.stringify(r));
 const got=w.pushes.slice();
 assert.deepEqual(w.phones(),['L看板','丙1','怕後台','怕手機','測1','甲1','甲2','米1','開看板'].sort(),'每台一次');
 for(const p of got){assert.equal(p.body,'晚上 8 點開唱 🎤');assert.equal(p.title,'PA Party');}
 const web=got.find(p=>p.phone==='甲1');assert.match(web.url,/^\.\/\?streamer=(papa|mimi)&openAnn=[a-f0-9-]{36}#home$/);assert.equal(web.link,null);assert.equal(web.silent,false);
 assert.match(got.find(p=>p.phone==='怕手機').url,/#admin$/);assert.equal(got.find(p=>p.phone==='L看板').kind,'other');
 const rows=await w.q("select recipient,streamer_id from papa_notifications where entity_id=$1 order by 1,2",['ann:'+r.id]);
 assert.deepEqual(rows.map(x=>x.recipient+'@'+x.streamer_id).filter(x=>x.startsWith('__')),['__admin__@m1','__admin__@papa','__admin__@t1','__super__@papa'],'總裁只有一則，不會每位主播複製一份');
 assert.equal(new Set(rows.filter(x=>!x.recipient.startsWith('__')).map(x=>x.recipient)).size,rows.filter(x=>!x.recipient.startsWith('__')).length);
 assert.ok(!rows.some(x=>x.recipient==='P2'),'沒開通知、不在線上的玩家不寫一筆，打開就看得到公告');
});
test('公告看得到：玩家、主播、主持、總裁都在公告裡；只發主播的玩家看不到；下架就不見',async t=>{
 const w=await world(t),see=async(who,o={})=>(await w.call(who,{op:'annFeed',...o})).rows.map(r=>r.title);
 const all=await w.send('boss',{text:'給全部',push:false}),host=await w.send('boss',{text:'給主持',audience:'host',push:false}),str=await w.send('boss',{text:'給主播',audience:'streamer',push:false}),one=await w.send('boss',{text:'給乙',audience:'pick',picks:['player:P2'],push:false});
 assert.equal(w.phones().length,0,'沒勾推播，手機都不跳');
 assert.deepEqual(await see('P1'),['給全部']);assert.deepEqual(await see('P2'),['給乙','給全部']);assert.deepEqual(await see('P4',{streamer:'mimi'}),['給全部']);
 assert.deepEqual(await see('papa'),['給主播','給主持','給全部']);assert.deepEqual(await see('m1',{streamer:'mimi'}),['給主播','給全部']);assert.deepEqual(await see('t1',{streamer:'kai'}),['給主播','給主持','給全部'],'還沒開通的主播也看得到');
 assert.deepEqual(await see('boss'),['給乙','給主播','給主持','給全部'],'總裁自己發的都看得到');
 await w.call('P1',{op:'annRead',id:all.id});await w.call('boss',{op:'annRead',id:all.id});
 const r=await w.call('boss',{op:'ntResult',id:all.id});assert.equal(r.read,1,'總裁自己看的不算');assert.equal(r.people,9);
 const who=await w.call('boss',{op:'annReaders',id:all.id,people:true});assert.equal(who.people.length,9);assert.deepEqual([who.people[0].name,!!who.people[0].read_at,who.people[0].push],['甲',true,true]);assert.equal(who.people.filter(x=>x.read_at).length,1);
 await assert.rejects(w.call('P1',{op:'annRead',id:str.id}),/找不到公告/);
 await w.call('boss',{op:'ntRemove',id:all.id});assert.deepEqual(await see('P1'),[]);
 assert.equal((await w.call('boss',{op:'ntList'})).rows.find(x=>x.id===all.id).status,'removed');assert.ok(host.id&&one.id);
});
test('看過公告，通知裡的紅點一起消；已經在通知裡的會註明，畫面不重複算',async t=>{
 const w=await world(t),r=await w.send('boss');const feed=async()=>(await w.call('P1',{op:'annFeed'})).rows[0];
 assert.deepEqual([(await feed()).noticed,(await feed()).read_at],[true,null]);await w.call('P1',{op:'annRead',id:r.id});
 assert.equal((await w.q("select count(*)::int n from papa_notifications where entity_id=$1 and recipient='P1' and read_at is null",['ann:'+r.id]))[0].n,0);assert.ok((await feed()).read_at);
 assert.equal((await w.call('P2',{op:'annFeed'})).rows[0].noticed,false);
});
test('權限真的擋在後台：主播不能發給全部、主播、主持，不能不留，不能挑別人的玩家；玩家、還沒開通的主播都不能發',async t=>{
 const w=await world(t);
 for(const audience of ['all','player','streamer','host'])await assert.rejects(w.send('m1',{streamer:'mimi',audience}),/只有總裁/);
 await assert.rejects(w.send('m1',{streamer:'mimi',audience:'mine',keep:'none'}),/只有總裁/);
 await assert.rejects(w.send('m1',{streamer:'mimi',audience:'pick',picks:['streamer:papa']}),/只有總裁/);
 await assert.rejects(w.send('m1',{streamer:'mimi',audience:'pick',picks:['player:P2']}),/沒有人收得到/,'乙沒去過米米那裡');
 await assert.rejects(w.send('m1',{streamer:'mimi',audience:'pick',picks:['player:P4','player:P2']}),/挑的人有變動/);
 await assert.rejects(w.send('m1',{streamer:'papa',audience:'mine'}),/請先登入/);
 await assert.rejects(w.send('P1',{audience:'mine'}),/只有主播/);await assert.rejects(w.send('t1',{streamer:'kai',audience:'mine'}),/還沒開通/);
 await assert.rejects(w.call('nobody',{op:'ntOpen'}),/./);
 assert.equal((await w.q('select count(*)::int n from papa_announcements'))[0].n,0);assert.equal(w.pushes.length,0);
 // 就算有人繞過伺服器，資料庫自己也再擋一次
 await assert.rejects(w.q('select papa_notice_send($1)',[{super:false,room:'m1',name:'米米',text:'x',reach:'all',keep:'ann',push:true,go:'ann',clientId:randomUUID()}]),/NOTICE_SEND_FORBIDDEN/);
 for(const role of ['anon','authenticated'])for(const f of ['papa_notice_send(jsonb)','papa_notice_open(text)','papa_notice_deliver(uuid,text,text)','papa_notice_readers(uuid)'])assert.equal((await w.q('select has_function_privilege($1,$2,$3) ok',[role,'public.'+f,'execute']))[0].ok,false);
});
test('主播只發給自己的玩家，名字是主播自己，每天公告 2 則、私訊 2 則；取消的不算',async t=>{
 const w=await world(t),me={streamer:'mimi',audience:'mine'},open=await w.call('m1',{op:'ntOpen',streamer:'mimi'});
 assert.deepEqual(open.people.map(p=>p.name).sort(),['丁','甲']);assert.deepEqual(open.limits,{ann:[0,2],dm:[0,2]});assert.deepEqual(open.review,['mine:dm']);
 const a=await w.send('m1',me);assert.equal(a.people,2);assert.equal(w.pushes[0].title,'米米');assert.deepEqual(w.phones(),['甲1','甲2']);
 assert.equal((await w.call('P1',{op:'annFeed'})).rows.length,0,'在怕怕的主播頁不會看到米米的公告');assert.equal((await w.call('P1',{op:'annFeed',streamer:'mimi'})).rows[0].author,'米米');
 const later=await w.send('m1',{...me,sendAt:new Date(Date.now()+36e5).toISOString()});assert.equal(later.status,'later');
 await assert.rejects(w.send('m1',me),/2 則/);await w.call('m1',{op:'ntCancel',streamer:'mimi',id:later.id});assert.equal((await w.send('m1',me)).status,'sent');
 await assert.rejects(w.send('m1',me),/2 則/);
 await assert.rejects(w.call('papa',{op:'ntResult',id:a.id}),/找不到/,'別的主播看不到');await assert.rejects(w.call('papa',{op:'ntRemove',id:a.id}),/找不到/);
});
test('連按、網路重送都只發一次；十分鐘內一樣的一句會提醒',async t=>{
 const w=await world(t),clientId=randomUUID();
 const rs=await Promise.all([1,2,3].map(()=>w.send('boss',{clientId})));assert.equal(new Set(rs.map(r=>r.id)).size,1);
 assert.equal((await w.q('select count(*)::int n from papa_announcements'))[0].n,1);const p=w.phones();assert.equal(new Set(p).size,p.length,'每台只跳一次');
 assert.ok((await w.call('boss',{op:'ntTwin',text:'晚上 8 點開唱 🎤'})).twin.at);assert.equal((await w.call('boss',{op:'ntTwin',text:'別的'})).twin,undefined);
 const m=randomUUID();const d=await Promise.all([1,2].map(()=>w.send('papa',{audience:'asked',keep:'dm',go:'home',clientId:m})));assert.equal(d[0].id,d[1].id);assert.equal((await w.q('select count(*)::int n from papa_broadcasts'))[0].n,1);
});
test('私訊：一句加細節放進私訊，推播只寫那一句；只能給玩家；主播發給全部玩家要先給總裁看',async t=>{
 const w=await world(t),r=await w.send('papa',{audience:'asked',keep:'dm',go:'url',url:'https://youtu.be/abc',detail:'第二行'});
 assert.deepEqual([r.status,r.people,r.keep],['sent',2,'dm']);const p=w.pushes.slice();assert.deepEqual(w.phones(),['甲1','甲2']);assert.deepEqual([p[0].title,p[0].body],['怕怕','晚上 8 點開唱 🎤']);
 const [cast]=(await w.call('P1',{op:'bcThread'})).rows;assert.deepEqual([cast.body,cast.link],['晚上 8 點開唱 🎤\n第二行','https://youtu.be/abc']);
 await assert.rejects(w.send('boss',{audience:'all',keep:'dm'}),/私訊只能給玩家/);
 const held=await w.send('papa',{audience:'mine',keep:'dm',go:'home'});assert.equal(held.status,'review');assert.ok(!w.phones().some(x=>x.startsWith('甲')),'總裁還沒看，玩家手機不跳');
 const wait=(await w.call('boss',{op:'bcPending'})).rows;assert.equal(wait.length,1);assert.equal(wait[0].count,4);await w.call('boss',{op:'bcDecide',id:held.id,approve:true});
 assert.equal((await w.call('papa',{op:'ntResult',id:held.id})).status,'sent');
 const quiet=await w.send('m1',{streamer:'mimi',audience:'asked',keep:'dm'}).catch(e=>e.message);assert.match(String(quiet),/沒有人收得到/);
 const mute=await w.send('m1',{streamer:'mimi',audience:'pick',picks:['player:P1'],keep:'dm',push:false});assert.equal(mute.push,false);
 assert.equal((await w.q("select count(*)::int n from papa_push_jobs j join papa_notifications n on n.id=j.notice_id where n.entity_id=$1",['bc:'+mute.id]))[0].n,0);
});
test('不留：只跳一次，公告裡沒有；點推播進來還打得開，別人打不開',async t=>{
 const w=await world(t),n=await w.call('boss',{op:'ntCount',audience:'player',keep:'none'});assert.equal(n.people,n.pushPeople);
 const r=await w.send('boss',{audience:'player',keep:'none',go:'snow'});assert.equal(r.keep,'none');assert.ok(w.phones().includes('甲1'));
 assert.equal((await w.call('P1',{op:'annFeed'})).rows.length,0);const one=(await w.call('P1',{op:'annFeed',id:r.id})).one;assert.deepEqual([one.title,one.go,one.keep],['晚上 8 點開唱 🎤','snow',false]);
 assert.equal((await w.call('m1',{op:'annFeed',streamer:'mimi',id:r.id})).one,null);
 await assert.rejects(w.send('boss',{keep:'none',push:false}),/至少要選一個/);
});
test('定時：到時間鬧鐘才發，之前可以取消；排好的時間進鬧鐘',async t=>{
 const w=await world(t),at=new Date(Date.now()+36e5).toISOString(),r=await w.send('boss',{sendAt:at});
 assert.equal(r.status,'later');assert.equal(w.pushes.length,0);assert.equal((await w.call('P1',{op:'annFeed'})).rows.length,0);
 assert.equal(new Date((await w.q('select papa_due_next() t'))[0].t).toISOString(),at);
 const x=await w.send('boss',{sendAt:at,text:'會取消'});await w.call('boss',{op:'ntCancel',id:x.id});await assert.rejects(w.call('boss',{op:'ntCancel',id:x.id}),/不能取消/);
 await w.q('select papa_due_tick()');assert.equal((await w.call('boss',{op:'ntResult',id:r.id})).status,'later','時間沒到不發');
 await w.q("update papa_announcements set send_at=now()-interval '1 second' where status='later'");await w.q('select papa_due_tick()');
 assert.equal((await w.call('boss',{op:'ntResult',id:r.id})).status,'sent');assert.equal((await w.edge.call({op:'pushWorker',secret:'s'})).status,200);
 const p=w.phones();assert.ok(p.includes('甲1')&&p.includes('L看板'));assert.equal(new Set(p).size,p.length);assert.equal((await w.call('P1',{op:'annFeed'})).rows[0].title,'晚上 8 點開唱 🎤');
 assert.equal((await w.call('boss',{op:'ntResult',id:x.id})).status,'cancelled');
});
test('字數、網址、時間不對都擋；自動下架照發出去的時間算',async t=>{
 const w=await world(t);
 for(const [o,re] of [[{text:'  '},/還沒打/],[{text:'字'.repeat(61)},/最多 60/],[{go:'url',url:'http://a.b'},/https/],[{go:'url',url:'https://a:b@c.d/'},/https/],[{sendAt:new Date(Date.now()-36e5).toISOString()},/定時/],[{sendAt:new Date(Date.now()+40*864e5).toISOString()},/定時/],[{days:5},/下架/],[{clientId:'x'},/重開/],[{audience:'pick',picks:[]},/還沒挑人/],[{audience:'pick',picks:['player:沒這個人']},/沒有人/]])await assert.rejects(w.send('boss',{push:false,...o}),re);
 const r=await w.send('boss',{text:'第一行\n第二行',days:1,push:false,go:'url',url:'https://paparty.app/x'});assert.equal(r.text,'第一行 第二行');
 const [row]=await w.q('select extract(epoch from expires_at-sent_at)::int s,go,url from papa_announcements where id=$1',[r.id]);assert.deepEqual([row.s,row.go,row.url],[86400,'url','https://paparty.app/x']);
 await w.q("update papa_announcements set expires_at=now()-interval '1 second' where id=$1",[r.id]);assert.equal((await w.call('P1',{op:'annFeed'})).rows.length,0);
});
test('再提醒一次只給那一位',async t=>{
 const w=await world(t),r=await w.send('boss');w.phones();await w.call('boss',{op:'annRemind',id:r.id,target:'streamer:m1',platform:true});await new Promise(done=>setTimeout(done,300));
 const p=w.pushes.slice();assert.deepEqual(w.phones(),['米1']);assert.equal(p[0].body,'再提醒一次：晚上 8 點開唱 🎤');await assert.rejects(w.call('boss',{op:'annRemind',id:r.id,target:'streamer:c1',platform:true}),/找不到/);
});
test('舊的公告照舊看得到，公告推播以前關著的打開；上線重跑一次不會壞',async t=>{
 const w=await world(t);await w.q("insert into papa_announcements(scope,streamer_id,space_id,author_key,author_name,title,body,audience,targets,reach,sent_at) values('room','papa','space-001','streamer:papa','怕怕','舊公告','內容','all','{}','mine',now())");
 await w.q("update papa_notice_preferences set preferences='{\"types\":{\"announcement\":{\"push\":false,\"sound\":false}},\"pushEnabled\":true}' where recipient='P1'");
 await w.db.exec(MIGRATION);const [p]=await w.q("select preferences from papa_notice_preferences where recipient='P1' limit 1");assert.deepEqual(p.preferences.types.announcement,{push:true,sound:false});
 assert.equal((await w.call('P2',{op:'annFeed'})).rows[0].title,'舊公告');
 const old=await w.call('papa',{op:'annCreate',title:'舊畫面發的',body:'內容',push:true,audience:'targets',targets:['P1']});assert.ok(old.id);assert.equal((await w.call('P1',{op:'annFeed'})).rows[0].title,'舊畫面發的');assert.equal((await w.call('P2',{op:'annFeed'})).rows.length,1);
});
test('退得回去：程式改回原樣、鬧鐘照響、發過的都還在；還沒到時間的不會突然發',async t=>{
 const w=await world(t),r=await w.send('boss');await w.send('boss',{text:'定時的',sendAt:new Date(Date.now()+36e5).toISOString()});
 await w.db.exec(fs.readFileSync(new URL('../ops/notice-send-rollback-20270101.sql',import.meta.url),'utf8'));
 const tick=(await w.q('select papa_due_tick() r'))[0].r;assert.deepEqual([tick.casts,tick.ready],[0,0]);
 assert.deepEqual((await w.q('select title,status from papa_announcements order by created_at')).map(x=>x.title+x.status),['晚上 8 點開唱 🎤sent','定時的cancelled']);assert.ok(r.id);
 const src=n=>w.q("select prosrc s from pg_proc where proname=$1",[n]).then(x=>x[0].s);for(const n of ['papa_due_next','papa_due_tick','papa_notice_wakeup'])assert.ok(!/papa_notice_(board|release)|ann:%/.test(await src(n)),n);
 await w.db.exec(MIGRATION);assert.equal((await w.send('boss',{text:'又上線'})).status,'sent');
});
