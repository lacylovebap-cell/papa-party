// 12.28-ADD.1 從歌本刪掉的歌，可以再從共同曲庫加回來。真的伺服器程式＋完整資料庫，照畫面上的順序走。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createFullSchemaDb} from './support/full-schema-db.js';
import {loadEdge} from './support/edge-harness.js';
import {empty,upgradePlatform} from '../src/core.js';
import {stateEntries} from '../src/state-patch.js';

const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8'),ADD="public.papa_catalog_batch_add(text,uuid[],text,text)";
async function world(t){
 const f=await createFullSchemaDb(t),{q}=f,s=upgradePlatform(empty()),now=new Date().toISOString(),lib={};
 for(const id of ['nl','mi']){s.streamers.push({...s.streamers[0],id,slug:id+'-room',display_name:id,active:true,created_at:now,updated_at:now});s.streamerSettings[id]={...structuredClone(s.streamerSettings.papa),tags:[]};}
 await q("insert into papa_space_streamers(space_id,streamer_id) values('space-001','nl'),('space-001','mi') on conflict do nothing");
 for(const e of stateEntries(s))await q('insert into papa_v2_entities(kind,id,data) values($1,$2,$3)',[e.kind,e.id,e.data]);
 for(const [title,artist] of [['示範甲','歌手一'],['示範乙','歌手二'],['示範丙','歌手三']]){const fam=(await q('insert into papa_catalog_families(title) values($1) returning id',[title]))[0].id;
  lib[title]=(await q("insert into papa_catalog_variants(family_id,title,artist,version_label,language_text,performer_type_text,suggested_tags) values($1,$2,$3,'','華語','女歌手','{抒情}') returning id",[fam,title,artist]))[0].id;}
 const edge=loadEdge(f.db,{adminUser:null}),call=(body,token)=>edge.call({management:true,...body,token}),ok=async(body,token)=>{const r=await call(body,token);assert.equal(r.status,200,body.op+' '+JSON.stringify(r.body).slice(0,300));return r.body;};
 const boss=(await ok({op:'adminLogin',password:'president-secret-2026'})).token,enter=async slug=>{await ok({op:'setStreamerAccount',streamer:slug,password:'pass-2026-x',enabled:true},boss);return (await ok({op:'streamerLogin',streamer:slug,password:'pass-2026-x'})).token;};
 const token={nl:await enter('nl-room'),mi:await enter('mi-room')};
 const songs=id=>q("select data from papa_v2_entities where kind='songs' and data->>'streamer_id'=$1 order by (data->>'_order')::int",[id]).then(r=>r.map(x=>x.data));
 const add=(titles,id='nl')=>ok({op:'catalogBatchAdd',streamer:id+'-room',variantIds:titles.map(x=>lib[x]),lyricsMode:'shared'},token[id]);
 const act=async(type,data,id='nl')=>{const now=await ok({op:'read',streamer:id+'-room'},token[id]);return ok({op:'mutate',streamer:id+'-room',revision:now.state.revision,action:{type,data}},token[id]);};
 const mark=async(title,id='nl')=>(await ok({op:'catalogSearch',streamer:id+'-room',q:title},token[id])).items.find(x=>x.title===title).alreadyAdded;
 t.after(()=>new Promise(r=>setTimeout(r,300)));
 return {...f,lib,songs,add,act,mark,ok,token};
}

test('刪掉一首再從共同曲庫加：加得回來，資料、歌詞、標示都是接好的；沒刪的還是不會重複',async t=>{
 const w=await world(t);assert.equal((await w.add(['示範甲','示範乙'])).added,2);const [first]=await w.songs('nl');
 assert.equal((await w.add(['示範甲'])).added,0,'還在歌本裡的不會多一首');assert.equal(await w.mark('示範甲'),true);
 await w.act('song',{songId:first.songId,remove:true});assert.deepEqual((await w.songs('nl')).map(s=>s.title),['示範乙']);assert.equal(await w.mark('示範甲'),false,'畫面上本來就會變回「＋ 加入」');
 const back=await w.add(['示範甲','示範乙']);assert.equal(back.added,1,'只加回刪掉的那首');
 const book=await w.songs('nl');assert.deepEqual(book.map(s=>[s.title,s.artist,s.cat,s.artistType,s.tags]).sort(),[['示範乙','歌手二','華語','女歌手',['抒情']],['示範甲','歌手一','華語','女歌手',['抒情']]].sort());
 const id=book.find(s=>s.title==='示範甲').songId;assert.deepEqual(back.songIds,[id]);assert.notEqual(id,first.songId);assert.equal(await w.mark('示範甲'),true);
 assert.deepEqual((await w.q("select mode from papa_catalog_lyric_selections where streamer_id='nl' and song_id=$1",[id])).map(x=>x.mode),['shared']);
 assert.equal((await w.add(['示範甲'])).added,0,'加回來之後再按也不會重複');
});
test('一次刪很多首、反覆刪了又加都可以；別的主播不受影響',async t=>{
 const w=await world(t),all=['示範甲','示範乙','示範丙'];await w.add(all);await w.add(['示範甲'],'mi');
 for(let i=0;i<3;i++){await w.act('songsBulk',{songIds:(await w.songs('nl')).map(s=>s.songId),remove:true});assert.equal((await w.songs('nl')).length,0);assert.equal((await w.add(all)).added,3,'第 '+(i+1)+' 次');assert.equal((await w.songs('nl')).length,3);}
 assert.equal((await w.songs('mi')).length,1);assert.equal((await w.add(['示範甲'],'mi')).added,0,'別人刪歌，不會讓我多一首');
});
test('只改這一個判斷：重跑沒事，退回之後跟原本一模一樣，權限沒變',async t=>{
 const f=await createFullSchemaDb(t),def=async()=>(await f.q('select pg_get_functiondef($1::regprocedure) d',[ADD]))[0].d,after=await def();assert.equal(after.split("live.kind='songs' and live.id=sl.song_id").length,2);
 await f.db.exec(read('supabase/migrations/202612280003_catalog_readd_deleted_song.sql'));assert.equal(await def(),after);
 await f.db.exec(read('ops/catalog-readd-deleted-song-rollback-20261228.sql'));const before=await def();assert.equal(before,after.replace("sl join papa_v2_entities live on live.kind='songs' and live.id=sl.song_id where","sl where"));
 await f.db.exec(read('supabase/migrations/202612280003_catalog_readd_deleted_song.sql'));assert.equal(await def(),after);
 for(const role of ['anon','authenticated'])assert.equal((await f.q("select has_function_privilege($1,$2,'execute') x",[role,ADD]))[0].x,false,role);
});
