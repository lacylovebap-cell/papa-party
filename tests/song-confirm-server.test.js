// 01.01-CONFIRM.1 歌本待確認：真的伺服器程式＋完整資料庫。主播只能動自己的、確認完直接進曲庫、改名後存歌待播標籤都還在、兩邊寫不一樣才請總裁。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createFullSchemaDb} from './support/full-schema-db.js';
import {loadEdge} from './support/edge-harness.js';
import {empty,mutate,upgradePlatform} from '../src/core.js';
import {stateEntries} from '../src/state-patch.js';

const none={kind:'none'},opt=(title,artist,id)=>({title,artist,...(id?{id}:{})});
async function world(t){
 const f=await createFullSchemaDb(t),{q}=f;let s=empty();s=mutate(s,{type:'player',data:{name:'玩家甲',ids:['a1'],password:'pw-1234'}},{role:'admin'},'2026-10-28T01:00:00Z');s=upgradePlatform(s);const now=new Date().toISOString();
 for(const id of ['nl','mi']){s.streamers.push({...s.streamers[0],id,slug:id+'-room',display_name:id,active:true,created_at:now,updated_at:now});s.streamerSettings[id]=structuredClone(s.streamerSettings.papa);}
 await q("insert into papa_space_streamers(space_id,streamer_id) values('space-001','nl'),('space-001','mi') on conflict do nothing");
 for(const e of stateEntries(s))await q('insert into papa_v2_entities(kind,id,data) values($1,$2,$3)',[e.kind,e.id,e.data]);
 const edge=loadEdge(f.db,{adminUser:null}),call=(body,token)=>edge.call({management:true,...body,token}),ok=async(body,token)=>{const r=await call(body,token);assert.equal(r.status,200,body.op+' '+JSON.stringify(r.body).slice(0,300));return r.body;};
 const boss=(await ok({op:'adminLogin',password:'president-secret-2026'})).token,enter=async slug=>{await ok({op:'setStreamerAccount',streamer:slug,password:'pass-2026-x',enabled:true},boss);return (await ok({op:'streamerLogin',streamer:slug,password:'pass-2026-x'})).token;};
 const nl=await enter('nl-room'),mi=await enter('mi-room');
 const save=(id,room,title,artist,extra={})=>q("insert into papa_v2_entities(kind,id,data,space_id) values('songs',$1,$2,'space-001') on conflict(kind,id) do update set data=excluded.data",[id,{songId:id,streamer_id:room,title,artist,cat:'華語',artistType:'女歌手',version:'',tags:['抒情'],murmur:'我的筆記',lyrics:'一段歌詞',creditCost:1,plays:3,...extra}]);
 // 核對完、查不出來的樣子（真的核對在 catalog-auto-check.test.js 測過）
 const ask=async(id,found)=>{const r=await q("update papa_catalog_checks k set state='look',found=$2,updated_at=clock_timestamp() from papa_catalog_candidates c where c.id=k.candidate_id and c.song_id=$1 returning k.id",[id,found]);assert.equal(r.length,1,id+' 有排隊核對');return r[0].id;};
 const old=async(title,artist)=>{const fam=(await q('insert into papa_catalog_families(title) values($1) returning id',[title]))[0].id;return (await q("insert into papa_catalog_variants(family_id,title,artist,language_text,language_id,performer_type_text,performer_type_id) values($1,$2,$3,'華語',(select id from papa_catalog_languages where name='華語'),'女歌手',(select id from papa_catalog_performer_types where name='女歌手')) returning id",[fam,title,artist]))[0].id;};
 const song=async id=>(await q("select data from papa_v2_entities where kind='songs' and id=$1",[id]))[0]?.data,state=async id=>(await q("select c.status,c.reviewed_by \"by\",v.id vid,v.title,v.artist,v.version_label ver,v.origin,v.performer_type_text type,k.state,k.outcome,k.found,k.updated_at at,l.source_hash=c.source_hash fresh from papa_catalog_candidates c left join papa_catalog_checks k on k.candidate_id=c.id left join papa_catalog_song_links l on l.streamer_id=c.streamer_id and l.song_id=c.song_id left join papa_catalog_variants v on v.id=l.variant_id where c.song_id=$1",[id]))[0];
 const list=async(token,streamer)=>(await ok({op:'songConfirmList',streamer},token)),answer=(token,streamer,answers)=>call({op:'songConfirmAnswer',streamer,answers},token),a=(row,how,fields={},other)=>({id:row.id,updatedAt:row.updatedAt,how,fields,...(other?{other}:{})});
 t.after(()=>new Promise(r=>setTimeout(r,300)));
 return {...f,edge,call,ok,boss,nl,mi,save,ask,old,song,state,list,answer,a,rev:async()=>Number((await q('select revision from papa_v2_revision where id=1'))[0].revision)};
}

test('整條路：看到自己的 → 改成建議、沒打錯、自己改 → 直接進曲庫，歌本的其他東西一個都不變',async t=>{
 const w=await world(t),{q}=w;
 await w.save('s1','nl','Me and You','周信哲',{artistType:'男歌手'});await w.save('s2','nl','霧鴨','一隻白羊');await w.save('s3','nl','煙雨行舟','倫桑');await w.save('s4','nl','自己改的歌','打錯的人');await w.save('m1','mi','別人的歌','某人');
 await w.ask('s1',{kind:'singer',options:[opt('Me and You','周興哲')]});await w.ask('s2',{kind:'title',options:[opt('霧鴉','一隻白羊')]});await w.ask('s3',{kind:'others',options:[opt('煙雨行舟','司南')]});await w.ask('s4',none);await w.ask('m1',none);
 // 這首有人在待播、也有存歌
 await q("insert into papa_v2_entities(kind,id,data,space_id) values('queue','q1',$1,'space-001')",[{id:'q1',streamer_id:'nl',playerId:'p1',songId:'s1',title:'Me and You',artist:'周信哲',status:'waiting',kind:'saved',creditCost:1,at:new Date().toISOString()}]);
 const count=await w.ok({op:'songConfirmCount',streamer:'nl-room'},w.nl);assert.deepEqual([count.asks,count.rest,!!count.at,'items' in count],[2,2,true,false],'只回數字');
 assert.deepEqual(await w.ok({op:'songConfirmCount',streamer:'nl-room'},w.nl),count,'沒有變就用上次的');
 const got=(await w.list(w.nl,'nl-room')).items;assert.deepEqual(got.map(x=>x.title),['Me and You','霧鴨','煙雨行舟','自己改的歌'],'只有自己的');
 const by=n=>got.find(x=>x.songId===n),before=await w.song('s1'),rev=await w.rev();
 const r=await w.answer(w.nl,'nl-room',[w.a(by('s1'),'use',{artist:'周興哲',performerType:'男歌手'}),w.a(by('s2'),'use',{title:'霧鴉'}),w.a(by('s3'),'keep'),w.a(by('s4'),'use',{title:'改過的歌',artist:'對的人'})]);assert.equal(r.status,200,JSON.stringify(r.body));
 assert.deepEqual(r.body.songs.map(x=>[x.songId,x.title,x.artist,x.catalogStatus,!!x.fixed]),[['s1','Me and You','周興哲','linked',true],['s2','霧鴉','一隻白羊','linked',true],['s3','煙雨行舟','倫桑','linked',false],['s4','改過的歌','對的人','linked',true]]);
 for(const [id,title,artist,out] of [['s1','Me and You','周興哲','self-fixed'],['s2','霧鴉','一隻白羊','self-fixed'],['s3','煙雨行舟','倫桑','self-kept'],['s4','改過的歌','對的人','self-fixed']]){
  const x=await w.state(id);assert.deepEqual([x.status,x.by,x.title,x.artist,x.origin,x.state,x.outcome,x.fresh],['approved','auto:new',title,artist,'auto','done',out,true],id);const s=await w.song(id);assert.deepEqual([s.title,s.artist,s.tags,s.murmur,s.lyrics,s.plays,s.creditCost],[title,artist,['抒情'],'我的筆記','一段歌詞',3,1],id);}
 assert.deepEqual({...(await w.song('s1')),title:0,artist:0},{...before,title:0,artist:0},'只換歌名和歌手');assert.equal(await w.rev(),rev+3,'有改字的才動版本號，沒打錯的不動');
 const book=await w.ok({op:'read',streamer:'nl-room'},w.nl),line=book.state.queue.find(x=>x.id==='q1');assert.deepEqual([line.songId,line.artist],['s1','周興哲'],'待播也看到對的字');assert.equal(book.state.songs.find(x=>x.songId==='s1').catalogStatus,'linked');
 assert.deepEqual(await w.ok({op:'songConfirmCount',streamer:'nl-room'},w.nl),{asks:0,rest:0,at:''});assert.equal((await w.list(w.nl,'nl-room')).items.length,0);
 // 之後改標籤，不會又跑回待確認
 await w.save('s1','nl','Me and You','周興哲',{artistType:'男歌手',tags:['快歌']});assert.equal((await w.state('s1')).status,'approved');
 // 下一位主播唱同一首，直接接上
 await w.save('m2','mi','霧鴉','一隻白羊');assert.equal((await w.state('m2')).vid,(await w.state('s2')).vid);
 assert.equal((await q("select count(*)::int n from papa_catalog_artist_aliases where alias='周信哲'"))[0].n,0,'一位主播的答案，不會偷偷套到別人身上');
 assert.equal((await q("select count(*)::int n from papa_notifications where entity_id='catalog-review'"))[0].n,0,'不吵總裁');
});

test('只能動自己歌本的：別人的、沒登入的、玩家都不行；按過的、改過的不會再套一次',async t=>{
 const w=await world(t);await w.save('s1','nl','一首歌','某人');await w.ask('s1',none);await w.save('m1','mi','別人的歌','某人');await w.ask('m1',none);
 const [mine]=(await w.list(w.nl,'nl-room')).items,[theirs]=(await w.list(w.mi,'mi-room')).items;
 for(const [token,streamer] of [[undefined,'nl-room'],[w.mi,'nl-room'],[w.nl,'mi-room']])for(const op of ['songConfirmCount','songConfirmList','songConfirmAnswer'])assert.notEqual((await w.call({op,streamer,answers:[w.a(mine,'keep')]},token)).status,200,op);
 let r=(await w.answer(w.nl,'nl-room',[w.a(theirs,'use',{artist:'亂改'})])).body;assert.deepEqual(r.songs,[{id:theirs.id,stale:true}],'拿別人的編號來也沒用');assert.equal((await w.song('m1')).artist,'某人');assert.equal((await w.state('m1')).state,'look');
 for(const bad of [[],'x',[{...w.a(mine,'keep'),id:'x'}],[w.a(mine,'delete')],[w.a(mine,'use',{})],[w.a(mine,'use',{title:' '})],[w.a(mine,'use',{title:'a',lyrics:'x'})],[w.a(mine,'use',{title:'長'.repeat(301)})],Array(501).fill(w.a(mine,'keep'))])assert.notEqual((await w.answer(w.nl,'nl-room',bad)).status,200,JSON.stringify(bad).slice(0,60));
 r=(await w.answer(w.nl,'nl-room',[w.a(mine,'keep')])).body;assert.equal(r.songs[0].catalogStatus,'linked');r=(await w.answer(w.nl,'nl-room',[w.a(mine,'use',{artist:'第二次'})])).body;assert.deepEqual(r.songs,[{id:mine.id,stale:true}]);assert.equal((await w.song('s1')).artist,'某人');
 // 主播自己先到歌本改掉了：重新核對，舊的卡片不算
 await w.save('s2','nl','另一首','某人');await w.ask('s2',none);const [two]=(await w.list(w.nl,'nl-room')).items;await w.save('s2','nl','另一首歌','某人');r=(await w.answer(w.nl,'nl-room',[w.a(two,'keep')])).body;assert.equal(r.songs[0].stale,true);assert.equal((await w.list(w.nl,'nl-room')).items.length,0);
 assert.deepEqual((({asks,rest,at})=>[asks,rest,at])(await w.ok({op:'songConfirmCount',streamer:'nl-room'},w.nl)),[0,0,''],'還在查，先不提醒');
 // 一首不行，別首照樣存好
 await w.save('s3','nl','好的歌','某人');await w.save('s4','nl','壞的歌','某人');await w.ask('s3',none);await w.ask('s4',none);const rows=(await w.list(w.nl,'nl-room')).items,x=n=>rows.find(y=>y.songId===n);
 r=(await w.answer(w.nl,'nl-room',[w.a(x('s4'),'use',{title:'！！！'}),w.a(x('s3'),'keep')])).body;assert.deepEqual([r.songs[0].failed,r.songs[1].catalogStatus],[true,'linked']);assert.equal((await w.state('s4')).state,'look','沒存成的還在');assert.equal((await w.q("select current_setting('papa.catalog_auto',true) x"))[0].x||'','');
 for(const role of ['anon','authenticated'])for(const f of ['papa_song_confirm_rows(text,text)','papa_song_confirm_answer(text,jsonb,text)','papa_song_clash_decide(uuid,timestamptz,text,text)','papa_catalog_check_page(int,int,boolean,boolean)','papa_catalog_auto_summary()'])assert.equal((await w.q('select has_function_privilege($1,$2,$3) a',[role,f,'execute']))[0].a,false,f);
});

test('兩位主播寫的不一樣、主播說自己才對：才請總裁決定；三個答案都對，兩邊歌本一起好',async t=>{
 const w=await world(t),{q}=w,v={};
 for(const n of [1,2,3]){await w.save('m'+n,'mi','這是你期盼的長大'+'甲乙丙'[n-1],'ZQS');v[n]=await w.old('這是你期盼的長大'+'甲乙丙'[n-1],'ZQS');await q("select papa_catalog_auto_judge(id) from papa_catalog_candidates where song_id=$1",['m'+n]);assert.equal((await w.state('m'+n)).vid,v[n]);
  await w.save('s'+n,'nl','這是你期盼的長大'+'甲乙丙'[n-1],'張齊山');await w.ask('s'+n,{kind:'others',options:[opt('這是你期盼的長大'+'甲乙丙'[n-1],'ZQS',v[n])]});}
 const rows=(await w.list(w.nl,'nl-room')).items;assert.equal(rows[0].found.options[0].whoId,'mi','看得到是哪位主播');
 assert.deepEqual((await w.ok({op:'catalogChecks',limit:10,offset:0},w.boss)).total,0,'還沒問過主播，總裁不用看');const wait=await w.ok({op:'catalogChecks',kind:'waiting',limit:10,offset:0},w.boss);assert.deepEqual([wait.total,wait.summary.look,wait.summary.waiting],[3,0,[{streamerId:'nl',left:3,done:0}]]);
 let r=(await w.answer(w.nl,'nl-room',rows.map(x=>w.a(x,'mine',{},x.found.options[0].id)))).body;assert.ok(r.songs.every(x=>x.asked));assert.equal((await w.list(w.nl,'nl-room')).items.length,0,'主播這邊就算好了');assert.equal((await w.song('s1')).artist,'張齊山','還沒決定，先不動');
 const note=await q("select body,recipient from papa_notifications where entity_id='catalog-review'");assert.deepEqual(note,[{body:'共同曲庫有 3 首，兩位主播寫的不一樣，請妳決定',recipient:'__super__'}],'只有一則');
 const page=await w.ok({op:'catalogChecks',limit:10,offset:0},w.boss),row=n=>page.items.find(x=>x.title.endsWith('甲乙丙'[n-1]));assert.equal(page.total,3);assert.deepEqual([row(1).found.kind,row(1).found.other.artist,row(1).found.other.whoId],['clash','ZQS','mi']);
 const decide=(x,decision,token=w.boss)=>w.call({op:'catalogCheckDecide',streamer:'papa',checkId:x.id,expectedUpdated:x.updatedAt,decision},token);assert.notEqual((await decide(row(1),'mine',w.nl)).status,200,'主播不能替總裁決定');
 assert.equal((await decide(row(1),'theirs')).status,200);assert.deepEqual([(await w.song('s1')).artist,(await w.song('m1')).artist,(await w.state('s1')).vid],['ZQS','ZQS',v[1]]);
 r=await decide(row(2),'mine');assert.equal(r.status,200,JSON.stringify(r.body));assert.deepEqual([(await w.song('s2')).artist,(await w.song('m2')).artist,(await w.state('s2')).vid],['張齊山','張齊山',v[2]]);
 assert.equal((await decide(row(3),'apart')).status,200);assert.deepEqual([(await w.song('s3')).artist,(await w.song('m3')).artist],['張齊山','ZQS']);assert.notEqual((await w.state('s3')).vid,v[3]);assert.ok((await w.state('s3')).vid);
 assert.notEqual((await decide(row(3),'mine')).status,200,'決定過就不能再按');assert.equal((await w.ok({op:'catalogChecks',limit:10,offset:0},w.boss)).total,0);
});

test('版本寫在歌名裡不會不見；總裁拿掉過的不會自己跑回來；本來就有一首一樣的不會變兩首',async t=>{
 const w=await world(t),{q}=w;
 await w.save('s1','nl','告白汽球DJ版','周杰倫');await w.ask('s1',{kind:'title',options:[opt('告白氣球','周杰倫')]});
 await w.save('s2','nl','拿掉的歌','某人甲');const gone=await w.old('拿掉的歌','某人乙');await q('update papa_catalog_variants set active=false where id=$1',[gone]);await w.ask('s2',{kind:'singer',options:[opt('拿掉的歌','某人乙')]});
 await w.save('s3','nl','同一首','周興哲');await w.ask('s3',none);await w.save('s4','nl','同一首','周信哲');await w.ask('s4',{kind:'singer',options:[opt('同一首','周興哲')]});
 await w.save('s5','nl','告白气球','某某');await w.ask('s5',{kind:'others',use:{title:'告白氣球'},options:[opt('告白氣球','周杰倫')]});
 const rows=(await w.list(w.nl,'nl-room')).items,x=n=>rows.find(y=>y.songId===n);
 const r=(await w.answer(w.nl,'nl-room',[w.a(x('s1'),'use',{title:'告白氣球DJ版'}),w.a(x('s2'),'use',{artist:'某人乙'}),w.a(x('s3'),'keep'),w.a(x('s4'),'use',{artist:'周興哲'}),w.a(x('s5'),'keep')])).body.songs;
 assert.deepEqual([(await w.state('s1')).title,(await w.state('s1')).ver],['告白氣球','DJ版']);assert.deepEqual([(await w.song('s1')).title,(await w.song('s1')).version],['告白氣球','DJ版'],'搬到版本欄');
 assert.deepEqual([r[1].catalogStatus,(await w.state('s2')).vid,(await w.state('s2')).status,(await w.song('s2')).artist],['unlinked',null,'removed','某人乙'],'歌本改好，曲庫不放回去');
 assert.equal(r[3].dup,true);assert.equal((await w.song('s4')).artist,'周信哲');assert.equal((await w.state('s4')).vid,(await w.state('s3')).vid);
 assert.deepEqual([(await w.state('s5')).title,(await w.song('s5')).title],['告白氣球','告白氣球'],'簡體字換成繁體');
});

test('一次很多首：分批存、每一批都很快；退回的腳本跑得過，歌都留著',async t=>{
 const w=await world(t),{q}=w,n=120;for(let i=0;i<n;i++){await w.save('b'+i,'nl','很多首歌之'+i+'號','歌手'+i);await w.ask('b'+i,none);}
 const rows=(await w.list(w.nl,'nl-room')).items;assert.equal(rows.length,n);const rev=await w.rev(),t0=Date.now(),r=(await w.answer(w.nl,'nl-room',rows.map(x=>w.a(x,'keep')))).body.songs;const ms=Date.now()-t0;t.diagnostic(n+' 首 '+ms+' 毫秒');assert.ok(r.every(x=>x.catalogStatus==='linked'));assert.equal(await w.rev(),rev);assert.ok(ms<9000,ms+'');
 const sum=(await w.ok({op:'catalogChecks',kind:'waiting',limit:5,offset:0},w.boss)).summary;assert.deepEqual([sum.waiting,sum.look,sum.oldQueued],[[],0,0]);
 await w.save('z1','nl','這是你期盼的長大嗎','張齊山');const v=await w.old('這是你期盼的長大嗎','ZQS');await w.ask('z1',{kind:'others',options:[opt('這是你期盼的長大嗎','ZQS',v)]});const [z]=(await w.list(w.nl,'nl-room')).items;await w.answer(w.nl,'nl-room',[w.a(z,'mine')]);
 await w.db.exec(fs.readFileSync(new URL('../ops/song-confirm-rollback-20270101.sql',import.meta.url),'utf8'));const p=(await q('select papa_catalog_check_page(10,0) p'))[0].p;assert.deepEqual([p.total,p.rows[0].found.kind,p.rows[0].found.options[0].artist,p.summary.look],[1,'others','ZQS',1]);assert.equal((await q("select count(*)::int n from papa_catalog_variants where active and title like '很多首歌%'"))[0].n,n);
});
