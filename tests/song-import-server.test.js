// 12.28-IMP.1 批量匯入：真的伺服器程式＋完整資料庫。一批一批加、重送不重複、權限、不會沒查過就進曲庫。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createFullSchemaDb} from './support/full-schema-db.js';
import {loadEdge} from './support/edge-harness.js';
import {empty,mutate,upgradePlatform} from '../src/core.js';
import {stateEntries} from '../src/state-patch.js';
import {createSongIndex,readSongList,createSongSorter} from '../src/song-import-core.js';

const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
async function world(t){
 const f=await createFullSchemaDb(t),{q}=f;let s=empty();s=mutate(s,{type:'player',data:{name:'玩家甲',ids:['a1'],password:'pw-1234'}},{role:'admin'},'2026-10-28T01:00:00Z');s=upgradePlatform(s);const now=new Date().toISOString();
 for(const [id,active] of [['nl',true],['mi',true],['soon',false]]){s.streamers.push({...s.streamers[0],id,slug:id+'-room',display_name:id,active,created_at:now,updated_at:now});s.streamerSettings[id]={...structuredClone(s.streamerSettings.papa),tags:id==='mi'?['我的標籤']:[]};}
 await q("insert into papa_space_streamers(space_id,streamer_id) values('space-001','nl'),('space-001','mi'),('space-001','soon') on conflict do nothing");
 for(const e of stateEntries(s))await q('insert into papa_v2_entities(kind,id,data) values($1,$2,$3)',[e.kind,e.id,e.data]);
 const lib={},add=async(title,artist,extra={})=>{const {version='',lang='華語',type='女歌手',tags=['抒情','甜蜜'],active=true}=extra,fam=(await q('insert into papa_catalog_families(title) values($1) returning id',[title]))[0].id;
  lib[title+(version?'/'+version:'')]=(await q("insert into papa_catalog_variants(family_id,title,artist,version_label,language_text,performer_type_text,language_id,performer_type_id,suggested_tags,active) values($1,$2,$3,$4,$5,$6,(select id from papa_catalog_languages where name=$5),(select id from papa_catalog_performer_types where name=$6),$7,$8) returning id",[fam,title,artist,version,lang,type,tags,active]))[0].id;};
 await add('示範甲','歌手一');await add('示範乙','歌手二',{lang:'台語',type:'男歌手',tags:['經典老歌']});await add('示範丙','歌手三',{version:'翻唱'});await add('停用的歌','歌手四',{active:false});
 await q("insert into papa_catalog_artist_aliases(alias,canonical,note) values('歌手壹','歌手一','錯字') on conflict do nothing");
 const edge=loadEdge(f.db,{adminUser:null}),call=(body,token)=>edge.call({management:true,...body,token}),ok=async(body,token)=>{const r=await call(body,token);assert.equal(r.status,200,body.op+' '+JSON.stringify(r.body).slice(0,300));return r.body;};
 const boss=(await ok({op:'adminLogin',password:'president-secret-2026'})).token,enter=async slug=>{await ok({op:'setStreamerAccount',streamer:slug,password:'pass-2026-x',enabled:true},boss);return (await ok({op:'streamerLogin',streamer:slug,password:'pass-2026-x'})).token;};
 const nl=await enter('nl-room'),mi=await enter('mi-room'),songs=id=>q("select data from papa_v2_entities where kind='songs' and data->>'streamer_id'=$1 order by (data->>'_order')::int",[id]).then(r=>r.map(x=>x.data)),add2=(items,token=nl,streamer='nl-room')=>call({op:'catalogImportAdd',streamer,items},token);
 t.after(()=>new Promise(r=>setTimeout(r,300)));
 return {...f,edge,call,ok,boss,nl,mi,lib,songs,add:add2,revision:async()=>Number((await q('select revision from papa_v2_revision where id=1'))[0].revision)};
}

test('整條路走一遍：讀答案本 → 認歌、分堆 → 加進歌本，曲庫有的資料帶好、沒有的排隊核對',async t=>{
 const w=await world(t),ix=await w.ok({op:'catalogImportIndex',streamer:'nl-room'},w.nl);assert.deepEqual(ix.v.map(x=>x[1]).sort(),['示範丙','示範乙','示範甲'],'停用的不給');assert.deepEqual(ix.a['歌手壹'],'歌手一');assert.deepEqual(ix.v.find(x=>x[1]==='示範乙').slice(1),['示範乙','歌手二','','台語','男歌手',0]);
 const index=createSongIndex(ix),sort=createSongSorter(index,[]),rows=readSongList('示範甲 歌手壹\n示範乙\n示範丙 歌手三\n沒人聽過的歌 林小安',index).rows.map(r=>({...r,...sort(r)}));assert.deepEqual(rows.map(r=>r.state),['same','same','same','new']);
 const before=await w.revision(),r=(await w.add(rows.map((x,k)=>x.state==='same'?{k,v:x.match.id}:{k,title:x.title,artist:x.artist,lang:'國語',type:'女歌手',tags:['深夜'],isNew:true,murmur:'第一次唱'}))).body;
 assert.deepEqual([r.added,r.linked,r.had,r.gone,r.songIds.length,r.revision],[4,3,[],[],4,before+1],'一批只跳一次版本號');
 const got=await w.songs('nl');assert.deepEqual(got.map(s=>[s.title,s.artist,s.cat,s.artistType,s.tags]),[['示範甲','歌手一','華語','女歌手',['抒情','甜蜜']],['示範乙','歌手二','台語','男歌手',['經典老歌']],['示範丙','歌手三','華語','女歌手',['抒情','甜蜜']],['沒人聽過的歌','林小安','華語','女歌手',['深夜','新練']]]);
 assert.deepEqual([got[3].new,got[3].murmur,!!got[3].newPracticeAt,got[0].new],[true,'第一次唱',true,false]);assert.ok(got.every(s=>s.creditCost===1&&s.hidden===false&&Array.isArray(s.pairSongIds)&&s.createdAt));
 const link=await w.q("select l.song_id,l.variant_id from papa_catalog_song_links l where streamer_id='nl'");assert.equal(link.length,3,'曲庫沒有的不會直接進曲庫');assert.deepEqual((await w.q("select distinct mode from papa_catalog_lyric_selections where streamer_id='nl'")).map(x=>x.mode),['shared']);
 assert.deepEqual((await w.q("select k.state,c.title from papa_catalog_checks k join papa_catalog_candidates c on c.id=k.candidate_id where c.streamer_id='nl'")),[{state:'queued',title:'沒人聽過的歌'}]);assert.equal((await w.q("select count(*)::int n from papa_catalog_variants where title='沒人聽過的歌'"))[0].n,0);
 assert.deepEqual((await w.q("select data->'streamerSettings'->'nl'->'tags' t from papa_v2_entities where kind='meta'"))[0].t.sort(),['抒情','深夜','甜蜜','經典老歌'],'用到的標籤變成她自己的標籤');
 // 歌本頁真的看得到，而且標示接在曲庫上
 const book=(await w.ok({op:'read',streamer:'nl-room'},w.nl)).state.songs;assert.equal(book.length,4);assert.equal(book.find(s=>s.title==='示範丙').version,'翻唱');assert.equal(book.find(s=>s.title==='示範甲').catalogVariantId,w.lib['示範甲']);
});
test('同一批再送一次不會重複，會說是哪一首；同一批裡重複的也只加一次；打法不同但一樣的歌認得出來',async t=>{
 const w=await world(t),items=[{k:0,v:w.lib['示範甲']},{k:1,title:'新歌一',artist:'某人'},{k:2,title:'新歌一',artist:'某 人'}],a=(await w.add(items)).body;assert.deepEqual([a.added,a.had.length],[2,1]);
 const rev=await w.revision(),b=(await w.add(items)).body;assert.deepEqual([b.added,b.had.map(x=>x[0]),b.had.map(x=>x[1])],[0,[0,1,2],[a.songIds[0],a.songIds[1],a.songIds[1]]]);assert.equal(await w.revision(),rev,'什麼都沒加就不用叫大家重讀');assert.equal((await w.songs('nl')).length,2);
 // 已經手動加過「示範乙」、版本不同的是另一首
 assert.deepEqual((await w.add([{k:0,title:'示範甲',artist:'歌手一',version:'DJ版'},{k:1,title:'示範甲',artist:'歌手一',version:'原版'}])).body.added,1);
});
test('標籤：沒帶就用曲庫建議的，帶空的就是不要，帶自己的就照自己的；原本的標籤清單不會不見',async t=>{
 const w=await world(t);await w.add([{k:0,v:w.lib['示範甲'],tags:[]},{k:1,v:w.lib['示範乙'],tags:['我自己貼的']},{k:2,v:w.lib['示範丙/翻唱']}],w.mi,'mi-room');
 assert.deepEqual((await w.songs('mi')).map(s=>s.tags),[[],['我自己貼的'],['抒情','甜蜜']]);assert.deepEqual((await w.q("select data->'streamerSettings'->'mi'->'tags' t from papa_v2_entities where kind='meta'"))[0].t.sort(),['我的標籤','我自己貼的','抒情','甜蜜'].sort());
 assert.deepEqual((await w.q("select data->'streamerSettings'->'nl'->'tags' t from papa_v2_entities where kind='meta'"))[0].t,[],'別的主播不受影響');
});
test('曲庫剛好拿掉的歌會說出來、其他照加；還沒開放的主播頁也能先放歌本',async t=>{
 const w=await world(t),r=(await w.add([{k:7,v:w.lib['停用的歌']},{k:8,v:w.lib['示範甲']}])).body;assert.deepEqual([r.added,r.gone],[1,[7]]);
 const soon=(await w.call({op:'catalogImportAdd',streamer:'soon-room',items:[{k:0,title:'先放著',artist:'某人'}]},w.boss));assert.equal(soon.status,200,JSON.stringify(soon.body));assert.equal((await w.songs('soon')).length,1);
});
test('權限：只有這位主播和總裁能加；玩家、沒登入、別的主播都不行；資料庫函式外面碰不到',async t=>{
 const w=await world(t),item=[{k:0,title:'新歌',artist:'某人'}];
 const player=(await w.edge.call({op:'login',streamer:'papa',playerId:(await w.q("select data->>'playerId' p from papa_v2_entities where kind='players'"))[0].p,password:'pw-1234',loginId:'a1'})).body.token;
 for(const [token,streamer] of [[undefined,'nl-room'],[player,'nl-room'],[w.mi,'nl-room'],[w.nl,'mi-room']]){for(const op of ['catalogImportAdd','catalogImportIndex']){const r=await w.call({op,streamer,items:item},token);assert.notEqual(r.status,200,op+streamer);}}
 assert.deepEqual([(await w.songs('nl')).length,(await w.songs('mi')).length],[0,0]);assert.equal((await w.call({op:'catalogImportAdd',streamer:'mi-room',items:item},w.boss)).status,200);
 for(const fn of ['papa_catalog_import_index()','papa_catalog_import_add(text,jsonb,text)'])for(const role of ['anon','authenticated'])assert.equal((await w.q('select has_function_privilege($1,$2,$3) x',[role,'public.'+fn,'execute']))[0].x,false,role+fn);
});
test('亂送的資料擋下來，一首都不會加',async t=>{
 const w=await world(t),bad=[[],Array.from({length:101},(_,k)=>({k,title:'歌'+k,artist:'人'})),[{k:0,title:'沒歌手',artist:' '}],[{k:0,v:'not-a-uuid'}],[{k:0,title:'甲',artist:'乙'},{k:0,title:'丙',artist:'丁'}],[{title:'沒編號',artist:'乙'}],[{k:0,title:'甲',artist:'乙',tags:'抒情'}],'文字',null];
 for(const items of bad){const r=await w.add(items);assert.notEqual(r.status,200,JSON.stringify(items)?.slice(0,60));}assert.equal((await w.songs('nl')).length,0);
 await w.add([{k:0,title:'  前後有空白  ',artist:'某人',lang:'國語',extra:'不收的欄位',songId:'自己塞的編號',streamer_id:'mi',creditCost:99}]);const [s]=await w.songs('nl');assert.deepEqual([s.title,s.cat,s.creditCost,s.streamer_id,s.extra,s.songId==='自己塞的編號'],['前後有空白','華語',1,'nl',undefined,false]);
});
test('100 首一批很快；權限名單只多一支、退回之後跟原本一模一樣',async t=>{
 const w=await world(t),t0=Date.now(),r=(await w.add(Array.from({length:100},(_,k)=>({k,title:'整批'+k,artist:'歌手'+k%7})))).body;assert.equal(r.added,100);assert.ok(Date.now()-t0<8000,'花了 '+(Date.now()-t0)+' 毫秒');assert.deepEqual([...new Set((await w.songs('nl')).map(s=>s._order))].length,100);
 const def=async()=>(await w.q("select pg_get_functiondef('public.papa_management_guarded_rpc(text,jsonb,jsonb)'::regprocedure) d"))[0].d,now=await def();assert.equal(now.split("'papa_catalog_import_add'").length,2);
 await w.db.exec(read('ops/catalog-import-whole-list-rollback-20261228.sql'));assert.equal(await def(),now.replace(",'papa_catalog_import_add'",''));assert.equal((await w.q("select count(*)::int n from pg_proc where proname like 'papa_catalog_import_%' and proname in ('papa_catalog_import_add','papa_catalog_import_index')"))[0].n,0);assert.equal((await w.songs('nl')).length,100,'已經加的歌都留著');
 await w.db.exec(read('supabase/migrations/202612280002_catalog_import_whole_list.sql'));assert.equal(await def(),now);
});
test('歌本的「批量匯入」打開的是新的；玩家、冠歌、草稿預覽照舊；按了才下載',()=>{
 const app=read('src/app.js');assert.match(app,/case 'import':if\(id==='songs'&&!demo&&!draft\)await openSongImport\(\);else importDialog\(id\);break;/);assert.match(app,/await import\('\.\/song-import\.js\?v=/);assert.doesNotMatch(app,/import \{[^}]*\} from '\.\/song-import/);
 assert.match(app,/歌本還是空的[\s\S]{0,80}把整份歌單貼上來','import','songs'/);assert.match(read('src/skin.css'),/import-review-row>select\{flex:0 0 auto;width:auto!important/,'核對清單的名字不會被擠成一直排');
 const ui=read('src/song-import.js');assert.doesNotMatch(ui,/alert\(|localStorage/);assert.match(ui,/itunes\.apple\.com\/search/);assert.doesNotMatch(ui+read('src/song-import-core.js'),/api[_-]?key|artworkUrl|previewUrl/i,'只用免費、不用金鑰的公開查詢，不存封面試聽');
});
