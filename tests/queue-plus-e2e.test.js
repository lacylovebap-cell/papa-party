// 12.25 端對端：真的 Edge 處理程式＋完整資料庫結構，跑提1／提滿、一次多首、玩家最愛與主持看板。
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createFullSchemaDb} from './support/full-schema-db.js';
import {loadEdge} from './support/edge-harness.js';
import {empty,mutate,upgradePlatform} from '../src/core.js';
import {stateEntries} from '../src/state-patch.js';

const at='2026-10-28T01:00:00Z',admin={role:'admin'};
async function fixture(t){
 // 避免測試剛好跨整點。
 const left=3600000-Date.now()%3600000;if(left<60000)await new Promise(r=>setTimeout(r,left+500));
 const f=await createFullSchemaDb(t);let s=empty();const run=(type,data)=>s=mutate(s,{type,data},admin,at);
 for(const [name,id] of [['玩家甲','a1'],['玩家乙','b1']])run('player',{name,ids:[id],password:'pw-1234',balance:5});
 for(const title of ['歌一','歌二','歌三'])run('song',{title,artist:'歌手'});run('settings',{hourlyLimit:2});s=upgradePlatform(s);
 for(const entry of stateEntries(s))await f.q('insert into papa_v2_entities(kind,id,data) values($1,$2,$3)',[entry.kind,entry.id,entry.data]);
 const edge=loadEdge(f.db,{adminUser:null}),ok=async(body,token)=>{const r=await edge.call({streamer:'papa',...body,token});assert.equal(r.status,200,body.op+' '+JSON.stringify(r.body).slice(0,300));return r.body;};
 const boss=(await ok({op:'adminLogin',password:'president-secret-2026'})).token;
 const login=async i=>(await ok({op:'login',playerId:s.players[i].playerId,password:'pw-1234',loginId:['a1','b1'][i]})).token,p=[await login(0),await login(1)];
 const read=async token=>(await ok({op:'read'},token)).state;
 const act=async(token,type,data)=>edge.call({op:'mutate',streamer:'papa',token,revision:(await read(token)).revision,operationId:randomUUID(),action:{type,data}});
 const ask=(token,i)=>act(token,'request',{songId:s.songs[i].songId,kind:'saved',expectedSong:{title:s.songs[i].title,artist:'歌手'}});
 return {f,s,edge,ok,boss,p,read,act,ask};
}

test('主播按提滿後玩家提不了歌；一次補登兩首就抵掉，事件照原本代播記、主持看板同步',async t=>{
 const {f,s,edge,boss,p,read,act,ask}=await fixture(t);
 const denied=await act(p[0],'quotaHold',{mode:'full'});assert.equal(denied.status,400);assert.match(denied.body.error,/請先登入管理/);
 let r=await act(boss,'quotaHold',{mode:'full'});assert.equal(r.status,200,JSON.stringify(r.body).slice(0,300));
 let v=await read(p[0]);assert.equal(v.hourlyHold,2);assert.equal(v.hourlyPersonal.commonRemaining,0);assert.equal(Object.hasOwn(v.settings,'quotaHold'),false);
 r=await ask(p[0],0);assert.equal(r.status,400);assert.match(r.body.error,/本小時剩餘提歌額度不足/);
 const board=async()=>(await f.q("select papa_host_board('space-001') b"))[0].b.streamers.find(x=>x.id==='papa');
 let b=await board();assert.equal(Number(b.pulled),2);assert.deepEqual(b.rows.map(x=>[x.who,x.songs,Number(x.units)]),[['口頭','（歌名待補）',2]]);
 const fp=async()=>(await f.q("select papa_host_fp('space-001',date_trunc('hour',now())) v"))[0].v,before=await fp();
 const row=(i,n,extra={})=>({playerId:s.players[i].playerId,songId:s.songs[n].songId,kind:'saved',giftConfirmed:true,selfProvided:false,source:'manual',pairSongId:'',at:'',note:'',completed:false,...extra});
 r=await act(boss,'onBehalfBatch',{rows:[row(0,0),row(1,1),row(1,2,{kind:'live'})]});assert.equal(r.status,200,JSON.stringify(r.body).slice(0,300));
 const queue=(await f.q("select data from papa_v2_entities where kind='queue'")).map(x=>x.data);assert.deepEqual(queue.map(q=>[q.title,q.kind,q.status]).sort(),[['歌一','saved','waiting'],['歌三','live','pending'],['歌二','saved','waiting']].sort());
 v=await read(p[0]);assert.equal(v.hourlyHold,0);assert.equal(v.hourlyPersonal.commonRemaining,0);assert.equal(v.queue.length,1);
 b=await board();assert.equal(Number(b.pulled),2);assert.equal(b.rows.length,3);assert.notEqual(await fp(),before,'看板的「有沒有變」指紋會跟著變');
 const events=await f.q("select action,count(*)::int n from papa_events where entity_kind='queue' group by action");assert.deepEqual(events,[{action:'onBehalf',n:3}]);
 const notices=await f.q("select recipient,type from papa_notifications where type='accepted' order by recipient");assert.equal(notices.length,2,'兩位玩家的提歌各收到一則通知');
 r=await act(boss,'quotaHold',{mode:'one'});assert.equal(r.status,400);assert.match(r.body.error,/已經提滿了/);
});
test('一批裡有一首不行就整批不加；提1 還留一首給玩家，取消占位就恢復',async t=>{
 const {f,s,boss,p,read,act,ask}=await fixture(t);
 let r=await act(boss,'onBehalfBatch',{rows:[{playerId:s.players[0].playerId,songId:s.songs[0].songId,kind:'saved',giftConfirmed:true},{playerId:'nobody',songId:s.songs[1].songId,kind:'saved',giftConfirmed:true}]});
 assert.equal(r.status,400);assert.match(r.body.error,/第 2 首《歌二》/);assert.equal((await f.q("select count(*)::int n from papa_v2_entities where kind='queue'"))[0].n,0);
 await act(boss,'quotaHold',{mode:'one'});assert.equal((await ask(p[0],0)).status,200);assert.equal((await ask(p[1],1)).status,400);
 r=await act(boss,'quotaHold',{mode:'off'});assert.equal(r.status,200);assert.equal((await read(p[1])).hourlyPersonal.commonRemaining,1);assert.equal((await ask(p[1],1)).status,200);
});
test('玩家最愛：主播記得住、玩家拿不到、別的主播看不到，歌曲和玩家都要是真的',async t=>{
 const {f,s,edge,ok,boss,p}=await fixture(t),playerId=s.players[0].playerId,songId=s.songs[1].songId;
 assert.deepEqual((await ok({op:'playerFavs',playerId},boss)).songIds,[]);
 assert.deepEqual((await ok({op:'playerFavSet',playerId,songId,on:true},boss)).songIds,[songId]);assert.deepEqual((await ok({op:'playerFavSet',playerId,songId,on:true},boss)).songIds,[songId]);
 assert.deepEqual((await ok({op:'playerFavs',playerId},boss)).songIds,[songId]);assert.deepEqual((await f.q("select papa_player_song_favs_list('space-001','mi',$1) v",[playerId]))[0].v,{songIds:[]});
 for(const token of [p[0],undefined]){const r=await edge.call({op:'playerFavs',streamer:'papa',playerId,token});assert.equal(r.status,400);assert.match(r.body.error,/請先登入管理/);}
 const bad=async body=>(await edge.call({op:'playerFavSet',streamer:'papa',token:boss,playerId,songId,on:true,...body})).body.error;
 assert.match(await bad({songId:'nope'}),/不在你的歌本/);assert.match(await bad({playerId:'nope'}),/找不到這位玩家/);assert.match(await bad({on:'yes'}),/資料不正確/);assert.match(await bad({playerId:''}),/玩家資料不正確/);
 assert.deepEqual((await ok({op:'playerFavSet',playerId,songId,on:false},boss)).songIds,[]);
 assert.equal(JSON.stringify((await ok({op:'read'},p[0])).state).includes('songIds'),false);
});
