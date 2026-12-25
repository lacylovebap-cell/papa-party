// 共同曲庫自動整理（12.26-CAT.1）：用完整的資料庫和真正的 Edge 程式跑，主播加歌、改歌、AI 回答、總裁改判斷都照實走一遍。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createFullSchemaDb} from './support/full-schema-db.js';
import {loadEdge} from './support/edge-harness.js';

const ROOMS=[['papa','怕怕'],['tree','樹兒'],['michelle','米雪']],META={streamers:ROOMS.map(([id,display_name])=>({id,slug:id,display_name,active:true})),streamerSettings:{}};
async function world(t){
 const f=await createFullSchemaDb(t),{q,rpc}=f;
 await q("insert into papa_v2_entities(kind,id,data) values('meta','1',$1) on conflict(kind,id) do update set data=excluded.data",[META]);
 for(const [id] of ROOMS)await q("insert into papa_space_streamers(space_id,streamer_id) values('space-001',$1) on conflict do nothing",[id]);
 const state=async id=>(await q(`select c.id cid,c.status,c.reviewed_by "by",c.updated_at::text "at",v.id vid,v.family_id family,v.title,v.artist,v.version_label ver,v.performer_type_text type,v.language_text lang,v.origin
  from papa_catalog_candidates c left join papa_catalog_song_links l on l.streamer_id=c.streamer_id and l.song_id=c.song_id and l.source_hash=c.source_hash left join papa_catalog_variants v on v.id=l.variant_id and v.active where c.song_id=$1`,[id]))[0];
 const save=async(id,streamer_id,title,artist,extra={})=>{await q("insert into papa_v2_entities(kind,id,data,space_id) values('songs',$1,$2,'space-001') on conflict(kind,id) do update set data=excluded.data",[id,{songId:id,streamer_id,title,artist,cat:'華語',artistType:'其他',version:'',...extra}]);return state(id);};
 const old=async(title,artist,{ver='',type='男歌手',lang='華語',family=null}={})=>{const f=family||(await q('insert into papa_catalog_families(title) values($1) returning id',[title]))[0].id;
  return (await q('insert into papa_catalog_variants(family_id,title,artist,version_label,performer_type_text,performer_type_id,language_text,language_id) values($1,$2,$3,$4,$5,(select id from papa_catalog_performer_types where name=$5),$6,(select id from papa_catalog_languages where name=$6)) returning id,family_id family',[f,title,artist,ver,type,lang]))[0];};
 const active=async()=>(await q('select count(*)::int n from papa_catalog_variants where active'))[0].n,answer=(cid,a)=>rpc('papa_catalog_auto_judge',[cid,a]);
 return {...f,state,save,old,active,answer};
}

test('主播加歌、改歌的當下就放好；看不準的才留給 AI',async t=>{
 const w=await world(t),{q,rpc,save,old,state,active,answer}=w,rev=async()=>(await q('select revision::int r from papa_v2_revision where id=1'))[0].r,r0=await rev();let r;
 const xmas=await old('聖誕結','陳奕迅');await old('年輪','張碧晨',{type:'女歌手'});await old('毒藥','蕭秉治');const enough=await old('知足','五月天',{type:'團體／樂團'}),secret=await old('秘密','張震嶽');

 await t.test('歌手填原唱、版本填翻唱的人：放在同一首底下，當成那個人的翻唱',async()=>{
  r=await save('s1','tree','聖誕結','陳奕迅',{version:'張碧晨',artistType:'男歌手'});assert.deepEqual([r.by,r.artist,r.ver,r.type,r.family],['auto:cover','張碧晨','翻唱','女歌手',xmas.family]);
  r=await save('s2','michelle','聖誕結','張碧晨');assert.deepEqual([r.by,r.artist,r.ver],['auto:same','張碧晨','翻唱'],'別人直接填翻唱的人也接到同一個');
  r=await save('s3','papa','聖誕結','陳奕迅');assert.equal(r.vid,xmas.id);
 });
 await t.test('版本寫在歌名裡、寫法不同都認得',async()=>{
  r=await save('v1','papa','毒藥DJ版','蕭秉治');assert.deepEqual([r.by,r.title,r.ver],['auto:version','毒藥','DJ版']);const dj=r.vid;
  assert.equal((await save('v2','tree','毒藥（DJ版）','蕭秉治')).vid,dj);assert.equal((await save('v3','michelle','毒藥','蕭秉治',{version:'dj'})).vid,dj);
  r=await save('v4','papa','沒聽過的歌(DJ版)','某人');assert.equal(r.title,'沒聽過的歌(DJ版)','曲庫沒有這首就照主播寫的');
  r=await save('v5','tree','知足（五月天）','五月天');assert.equal(r.vid,enough.id,'括號裡只是歌手名');
  r=await save('v6','tree','知足','五月天',{version:'現場版',cat:'台語'});assert.deepEqual([r.by,r.ver,r.lang],['auto:version','現場版','華語'],'語言跟著同一首歌');
 });
 await t.test('自己打錯字又改好：曲庫跟著改，不會多一首；整首換掉：沒人用的自動收起來',async()=>{
  r=await save('m1','michelle','告白氣求','周杰倫',{artistType:'男歌手'});const typo=r.vid;r=await save('m1','michelle','告白氣球','周杰倫',{artistType:'男歌手'});assert.deepEqual([r.by,r.vid,r.title],['auto:fix',typo,'告白氣球']);
  assert.equal((await q('select title from papa_catalog_families where id=$1',[r.family]))[0].title,'告白氣球');
  r=await save('m2','michelle','亂打的歌','某某');const n=await active(),gone=r.vid;r=await save('m2','michelle','稻香','周杰倫');assert.equal(r.type,'男歌手','同一位歌手的類型會自動帶');assert.equal(await active(),n);
  assert.equal((await q('select active from papa_catalog_variants where id=$1',[gone]))[0].active,false);assert.equal((await q('select f.active from papa_catalog_families f join papa_catalog_variants v on v.family_id=f.id where v.id=$1',[gone]))[0].active,false);
 });
 await t.test('只打符號、測試用的不進曲庫；其他語言的歌名正常進去',async()=>{
  for(const [i,[title,artist]] of [['(≧ω≦)/','ヾ(@^▽^@)ノ'],['測試','test'],['test 1','我']].entries())assert.equal((await save('x'+i,'papa',title,artist)).status,'removed',title);
  for(const [i,[title,artist]] of [['Let It Go','Idina Menzel'],['ก็เลิกกันแล้ว','เบล'],['사랑했지만','김광석'],['11','隊長'],['Лебединое озеро','ДДТ']].entries())assert.equal((await save('y'+i,'papa',title,artist)).by,'auto:new',title);
 });
 await t.test('同歌名、歌手不同就是不同首：分開放，不猜翻唱；曲庫認得的歌手連 AI 都不用問',async()=>{
  const brave=await old('勇氣','梁靜茹',{type:'女歌手'});await old('一點點','棉子',{type:'女歌手'});
  r=await save('g1','papa','勇氣','棉子');assert.equal(r.by,'auto:new');assert.notEqual(r.family,brave.family);const mian=r.vid;
  r=await save('g2','tree','勇氣','棉子',{version:'翻唱'});assert.deepEqual([r.by,r.vid],['auto:same',mian],'同一位歌手，多寫翻唱還是同一首');
  r=await save('g3','tree','知足','梁靜茹',{version:'翻唱'});assert.deepEqual([r.by,r.ver],['auto:new','翻唱'],'只寫翻唱、沒寫原唱是誰：留著翻唱兩個字，自己一首');assert.notEqual(r.family,enough.family);
  assert.equal((await q('select count(*)::int n from papa_catalog_ai_jobs'))[0].n,0);
 });
 await t.test('AI 只看是不是同一位歌手的同一首、寫法不同；沒把握就先分開',async()=>{
  r=await save('a1','papa','秘密','黎瑞恩');assert.equal(r.status,'pending');assert.equal(await rpc('papa_song_analysis_due'),true,'有歌在等，排程才會叫 AI');
  const [ask]=await rpc('papa_catalog_ai_claim',[5]);assert.deepEqual([ask.candidateId,ask.title,ask.artist,ask.options.map(o=>o.variantId)],[r.cid,'秘密','黎瑞恩',[secret.id]]);assert.deepEqual(await rpc('papa_catalog_ai_claim',[5]),[],'領走的 10 分鐘內不重複問');
  assert.equal(await answer(r.cid,{work:'different',performer:'女歌手'}),'new');r=await state('a1');assert.deepEqual([r.by,r.type],['auto:new','女歌手']);assert.notEqual(r.family,secret.family);assert.equal((await save('a2','tree','秘密','黎瑞恩')).by,'auto:same','下一位打一樣的不用再問');
  r=await save('a3','papa','知足','Mayday');assert.equal(r.status,'pending');await answer(r.cid,{work:'same',variantId:enough.id,right:'old'});r=await state('a3');assert.deepEqual([r.by,r.vid,r.artist],['auto:same',enough.id,'五月天'],'英文名認得是同一位');
  r=await save('a4','tree','告白氣求','周杰倫');assert.equal(r.status,'pending');const ball=(await state('m1')).vid;await answer(r.cid,{work:'same',variantId:ball,right:'old'});r=await state('a4');assert.deepEqual([r.vid,r.title],[ball,'告白氣球'],'打錯字接到對的那首');
  r=await save('a5','papa','稻香','群星');await answer(r.cid,{work:'unsure'});assert.equal((await state('a5')).by,'auto:unsure');
  r=await save('a6','papa','聖誕結','陳奕迅',{version:'阿寶'});assert.equal(r.status,'pending','版本欄像人名但曲庫沒有這個人 → 問 AI');await answer(r.cid,{work:'different',labelSinger:'阿寶'});r=await state('a6');assert.deepEqual([r.by,r.artist,r.ver,r.family],['auto:cover','阿寶','翻唱',xmas.family],'主播寫了原唱是誰，才放在原唱底下');
  r=await save('a7','papa','聖誕結','某某某',{version:'阿貴'});await answer(r.cid,{work:'different',labelSinger:'阿貴'});r=await state('a7');assert.deepEqual([r.by,r.artist,r.ver],['auto:new','阿貴','翻唱']);assert.notEqual(r.family,xmas.family,'原唱對不上就不放一起');
  r=await save('a8','papa','知足','陌生人');await answer(r.cid,{work:'same',variantId:xmas.id});r=await state('a8');assert.equal(r.by,'auto:new','AI 說了一首沒問它的，不算數');
 });
 await t.test('AI 說主播這次打的才對：曲庫的錯字一起改；總裁親手改過的不改',async()=>{
  const wrong=await old('愛在記億中找你','林峯');await q("insert into papa_catalog_audit(actor_id,action,variant_id,details) values('president','approve_new',$1,'{}')",[wrong.id]);r=await save('w1','papa','愛在記憶中找你','林峯');assert.equal(await answer(r.cid,{work:'same',variantId:wrong.id,right:'new'}),'fix');assert.equal((await state('w1')).title,'愛在記憶中找你');assert.equal((await q('select title from papa_catalog_families where id=$1',[wrong.family]))[0].title,'愛在記憶中找你');
  const kept=await old('總裁寫的歌名','甲乙');await q("insert into papa_catalog_audit(actor_id,action,variant_id,details) values('president','update_variant',$1,'{}')",[kept.id]);r=await save('w2','papa','總裁寫的歌明','甲乙');assert.equal(await answer(r.cid,{work:'same',variantId:kept.id,right:'new'}),'same');assert.equal((await state('w2')).title,'總裁寫的歌名');
 });
 await t.test('等 AI 的時候主播又改了：舊的答案不算數，佇列也清乾淨',async()=>{
  r=await save('q1','papa','秘密','小路人');const before=r.cid;await rpc('papa_catalog_ai_claim',[5]);r=await save('q1','papa','秘密','張震嶽');assert.equal(r.by,'auto:same');assert.equal(await answer(before,{work:'different'}),null);assert.equal((await state('q1')).vid,secret.id);assert.equal((await q('select count(*)::int n from papa_catalog_ai_jobs'))[0].n,0);
 });
 await t.test('額度用完停到隔天、不算次數；一直問不到 3 次就先當成不同的歌，不會卡住',async()=>{
  r=await save('f1','papa','秘密','另一位');await rpc('papa_catalog_ai_claim',[5]);await rpc('papa_catalog_ai_fail',['{'+r.cid+'}','AI_HTTP_429',true]);assert.deepEqual((await q('select attempts,claimed_at from papa_catalog_ai_jobs'))[0],{attempts:0,claimed_at:null});assert.equal(await rpc('papa_song_analysis_due'),false);assert.deepEqual(await rpc('papa_catalog_ai_claim',[5]),[]);
  await q('update papa_song_analysis_state set paused_until=null');for(let i=0;i<3;i++){assert.equal((await rpc('papa_catalog_ai_claim',[5])).length,1);await rpc('papa_catalog_ai_fail',['{'+r.cid+'}','AI_BAD_JSON',false]);}
  assert.deepEqual(await rpc('papa_catalog_ai_claim',[5]),[]);assert.equal((await state('f1')).by,'auto:unsure');assert.equal((await q('select count(*)::int n from papa_catalog_ai_jobs'))[0].n,0);
 });
 await t.test('從曲庫加入、總裁改歌名同步到歌本，都不會多出版本',async()=>{
  const live=(await state('v6')).vid,n=await active();await q("select papa_catalog_batch_add('michelle',array[$1]::uuid[],'shared','streamer:michelle')",[live]);assert.equal(await active(),n,'加的是現場版，不會另外多出一個原版');
  assert.equal((await q("select c.reviewed_by from papa_catalog_candidates c join papa_catalog_song_links l on l.song_id=c.song_id where l.variant_id=$1 and l.streamer_id='michelle' and c.reviewed_by like 'streamer:%'",[live])).length,1);
  const row=(await q("select id,updated_at::text u from papa_catalog_variants where title='稻香' and artist='周杰倫'"))[0];const sync=await rpc('papa_catalog_update_variant_synced',[row.id,{title:'稻香（正式）'},null,row.u,'president']);assert.equal(sync.sync.synced,1);r=await state('m2');assert.deepEqual([r.vid,r.title,r.status],[row.id,'稻香（正式）','approved']);assert.equal(await active(),n);
 });
 await t.test('總裁改判斷：接到別首、改成版本、改成另一首；系統自動建的那筆收起來；改過就不會被推翻',async()=>{
  r=await state('a5');const auto=r.vid,options=await rpc('papa_catalog_redecide_options',[r.cid]);assert.equal(options.alone,true);assert.equal(options.items.find(x=>x.current).variantId,auto);
  await assert.rejects(rpc('papa_catalog_redecide',[r.cid,'2020-01-01','link_variant',enough.id,{},'president']),/STALE/);await assert.rejects(rpc('papa_catalog_redecide',[r.cid,r.at,'reject',null,{},'president']),/INVALID/);
  await rpc('papa_catalog_redecide',[r.cid,r.at,'link_variant',enough.id,{},'president']);r=await state('a5');assert.deepEqual([r.vid,r.by],[enough.id,'president']);assert.equal((await q('select active from papa_catalog_variants where id=$1',[auto]))[0].active,false);
  await q("update papa_v2_entities set data=data||'{\"cat\":\"台語\",\"tags\":[\"慢歌\"]}' where kind='songs' and id='a5'");r=await state('a5');assert.deepEqual([r.vid,r.by,r.lang],[enough.id,'president','華語'],'主播只改語言不會推翻總裁，也不會動到別人在用的');
  await rpc('papa_catalog_redecide',[r.cid,r.at,'independent',null,{commonMetadata:{artist:'群星'},variantLabel:''},'president']);r=await state('a5');assert.notEqual(r.family,enough.family);assert.equal(r.artist,'群星');
 });
 await t.test('只有自己在唱的，改語言、男女歌手，曲庫跟著改',async()=>{r=await save('k1','tree','只有我唱的歌','小花',{artistType:'女歌手'});assert.equal(r.type,'女歌手');r=await save('k1','tree','只有我唱的歌','小花',{artistType:'男歌手',cat:'台語'});assert.deepEqual([r.by,r.type,r.lang],['auto:new','男歌手','台語']);});
 await t.test('總裁從曲庫拿掉的，再加也不會自己跑回來；放回來就接上',async()=>{
  const off=async on=>{const v=(await q("select id,updated_at::text u from papa_catalog_variants where title='年輪'"))[0];await rpc('papa_catalog_update_variant_synced',[v.id,{active:on},null,v.u,'president']);};await off(false);r=await save('o1','papa','年輪','張碧晨');assert.deepEqual([r.status,r.by],['removed','auto:off']);
  await off(true);r=await save('o2','tree','年輪','張碧晨');assert.equal(r.by,'auto:same');
 });
 await t.test('AI 分析新歌時補男女歌手和語言：空白的補上，有把握才蓋掉主播填的，總裁改過的不動',async()=>{
  r=await save('p1','papa','全新的歌甲','無名甲');await rpc('papa_catalog_ai_fill',[r.vid,'女歌手','台語',false]);assert.deepEqual([(await state('p1')).type,(await state('p1')).lang],['女歌手','華語']);await rpc('papa_catalog_ai_fill',[r.vid,'男歌手','台語',true]);assert.deepEqual([(await state('p1')).type,(await state('p1')).lang],['男歌手','台語']);
  await rpc('papa_catalog_ai_fill',[r.vid,'不確定','亂寫',true]);assert.equal((await state('p1')).type,'男歌手');await q("insert into papa_catalog_audit(actor_id,action,variant_id,details) values('president','update_variant',$1,'{}')",[r.vid]);await rpc('papa_catalog_ai_fill',[r.vid,'女歌手','華語',true]);assert.equal((await state('p1')).type,'男歌手');
  r=await save('p2','papa','全新的歌乙','無名乙');assert.equal(await rpc('papa_song_analysis_finish',[r.vid,{theme:'測試',tempo:'中板',moods:{開心:3},performer:'女歌手',language:'華語',sure:false}]),true);assert.equal((await state('p2')).type,'女歌手');assert.equal(await rpc('papa_song_analysis_finish',[r.vid,{tempo:'中板',moods:{難過:3},performer:'男歌手',sure:true}]),false);assert.equal((await state('p2')).type,'女歌手','分析過的不重做');
 });
 await t.test('最近整理：新加的跟本來就有的分開；數字對得上；看得出是放在哪一首旁邊',async()=>{
  const all=await rpc('papa_catalog_recent',[50,0,'']),same=await rpc('papa_catalog_recent',[50,0,'same']),unsure=await rpc('papa_catalog_recent',[50,0,'unsure']);
  assert.equal(all.total,all.summary.total);assert.equal(same.total,same.summary.same);assert.ok(all.rows.every(x=>x.rule!=='same'));assert.ok(same.rows.every(x=>x.rule==='same'));assert.ok(unsure.rows.every(x=>x.rule==='unsure'));
  const cover=all.rows.find(x=>x.title==='聖誕結'&&x.versionLabel==='張碧晨');assert.deepEqual([cover.variant.artist,cover.beside.artist,cover.streamerId],['張碧晨','陳奕迅','tree']);assert.ok(!JSON.stringify(all).includes('lyrics'));
  const apart=all.rows.find(x=>x.songId==='g1');assert.deepEqual([apart.rule,apart.variant.artist,apart.beside.artist],['new','棉子','梁靜茹'],'同名不同首也看得出是跟誰同名');assert.ok(!all.rows.find(x=>x.songId==='k1').beside);
  const page=await rpc('papa_catalog_recent',[5,5,'']);assert.deepEqual(page.rows.map(x=>x.id),all.rows.slice(5,10).map(x=>x.id));await assert.rejects(rpc('papa_catalog_recent',[51,0,'']),/LIMIT/);
 });
 await t.test('不會通知待審、不會讓大家的畫面重讀；判斷出錯也不影響主播存歌',async()=>{
  assert.equal((await q("select count(*)::int n from papa_notifications where entity_id='catalog-review'"))[0].n,0);const now=await rev();await save('z1','papa','再一首新歌','再一位');assert.equal(await rev(),now);assert.ok(now>=r0);
  await q('alter function papa_catalog_artist_set(text) rename to papa_catalog_artist_set_x');r=await save('z2','papa','壞掉也要存得進去','某人');assert.equal((await q("select data->>'title' t from papa_v2_entities where id='z2'"))[0].t,'壞掉也要存得進去');assert.equal(r.status,'pending');await q('alter function papa_catalog_artist_set_x(text) rename to papa_catalog_artist_set');
  assert.equal(await answer(r.cid,null),'new');
 });
 await t.test('一般人直接連資料庫碰不到這些功能',async()=>{
  const open=await q("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any($1) and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))",[['papa_catalog_auto_judge','papa_catalog_ai_claim','papa_catalog_ai_fail','papa_catalog_ai_fill','papa_catalog_recent','papa_catalog_redecide','papa_catalog_redecide_options','papa_catalog_tidy_variant','papa_catalog_look_alikes','papa_song_analysis_claim','papa_song_analysis_finish']]);assert.deepEqual(open,[]);
  assert.equal((await q("select relrowsecurity r from pg_class where relname='papa_catalog_ai_jobs'"))[0].r,true);
 });
 await t.test('可以退回原本的審核，也可以再裝一次',async()=>{
  await w.db.exec(fs.readFileSync(new URL('../ops/catalog-auto-judge-rollback-20261226.sql',import.meta.url),'utf8'));r=await save('b1','papa','退回之後的新歌','甲');assert.equal(r.status,'pending');assert.equal((await q("select count(*)::int n from papa_notifications where entity_id='catalog-review'"))[0].n,1);assert.equal((await state('s1')).artist,'張碧晨','整理好的都還在');
  await w.db.exec(fs.readFileSync(new URL('../supabase/migrations/202612260003_catalog_auto_judge.sql',import.meta.url),'utf8'));assert.equal(await answer((await state('b1')).cid,null),'new');assert.equal((await save('b2','papa','再裝之後','乙')).by,'auto:new');
 });
});

test('伺服器：只有總裁能看最近整理和改判斷；內容不對就擋下來',async t=>{
 const w=await world(t),edge=loadEdge(w.db,{adminUser:null}),call=async b=>(await edge.call(b)).body;
 await w.q('insert into party_state values(1,$1) on conflict(id) do update set data=excluded.data',[{settings:{adminPassword:'president-secret-2026'}}]);
 const boss=(await call({op:'adminLogin',password:'president-secret-2026'})).token;assert.ok(boss);await call({op:'setStreamerAccount',streamer:'tree',password:'tree-pass-2026',enabled:true,token:boss});const tree=(await call({op:'streamerLogin',streamer:'tree',password:'tree-pass-2026'})).token;assert.ok(tree);
 await w.old('知足','五月天');const row=await w.save('e1','tree','知足','五月天',{version:'現場版'});
 for(const body of [{op:'catalogRecent'},{op:'catalogRedecideOptions',candidateId:row.cid},{op:'catalogRedecide',candidateId:row.cid,expectedUpdated:row.at,decision:'independent'}]){assert.match((await call({...body,streamer:'tree',token:tree})).error,/總裁/,body.op);assert.ok((await call({...body,streamer:'tree'})).error);}
 const list=await call({op:'catalogReviewList',status:'families',withAuto:true,membership:'all',limit:20,offset:0,token:boss,streamer:'papa'});assert.equal(list.auto.total,1);assert.ok(!('auto' in await call({op:'catalogReviewList',status:'families',withAuto:true,membership:'all',limit:20,offset:20,token:boss,streamer:'papa'})),'只有第一頁帶數字');
 assert.ok(!('auto' in await call({op:'catalogReviewList',status:'families',withAuto:true,membership:'all',limit:20,offset:0,token:tree,streamer:'tree'})));
 const recent=await call({op:'catalogRecent',limit:20,offset:0,token:boss});assert.equal(recent.total,1);assert.equal(recent.items[0].rule,'version');
 const options=await call({op:'catalogRedecideOptions',candidateId:row.cid,token:boss});assert.equal(options.row.id,row.cid);const base={op:'catalogRedecide',candidateId:row.cid,expectedUpdated:options.row.updatedAt,token:boss};
 for(const [bad,why] of [[{decision:'reject'},/哪一首/],[{decision:'link_variant'},/哪一首/],[{decision:'create_variant',familyId:'x'},/哪一首/],[{decision:'independent',commonMetadata:{lyrics:'x'}},/不正確/],[{decision:'independent',expectedUpdated:'亂寫'},/重新整理/]])assert.match((await call({...base,...bad})).error,why);
 const target=options.items.find(x=>!x.current),done=await call({...base,decision:'link_variant',variantId:target.variantId});assert.equal(done.variantId,target.variantId);assert.ok((await call({...base,decision:'link_variant',variantId:target.variantId})).error,'同一個畫面不能按兩次');
 assert.match((await w.state('e1')).by,/^verified:/);
});
