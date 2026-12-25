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
 let v=await read(p[0]);assert.equal(v.hourlyPersonal.commonRemaining,0);assert.equal(v.hourlyReserved,2);assert.equal(Object.hasOwn(v.settings,'quotaHold'),false);
 r=await ask(p[0],0);assert.equal(r.status,400);assert.match(r.body.error,/本小時剩餘提歌額度不足/);
 const board=async()=>(await f.q("select papa_host_board('space-001') b"))[0].b.streamers.find(x=>x.id==='papa');
 let b=await board();assert.equal(Number(b.pulled),2);assert.deepEqual(b.rows.map(x=>[x.who,x.songs,Number(x.units)]),[['口頭','（歌名待補）',2]]);
 const fp=async()=>(await f.q("select papa_host_fp('space-001',date_trunc('hour',now())) v"))[0].v,before=await fp();
 const row=(i,n,extra={})=>({playerId:s.players[i].playerId,songId:s.songs[n].songId,kind:'saved',giftConfirmed:true,selfProvided:false,source:'manual',pairSongId:'',at:'',note:'',completed:false,...extra});
 r=await act(boss,'onBehalfBatch',{rows:[row(0,0),row(1,1),row(1,2,{kind:'live'})]});assert.equal(r.status,200,JSON.stringify(r.body).slice(0,300));
 const queue=(await f.q("select data from papa_v2_entities where kind='queue'")).map(x=>x.data);assert.deepEqual(queue.map(q=>[q.title,q.kind,q.status]).sort(),[['歌一','saved','waiting'],['歌三','live','pending'],['歌二','saved','waiting']].sort());
 v=await read(p[0]);assert.equal(v.hourlyPersonal.commonRemaining,0);assert.equal(v.queue.length,1);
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
// 兩位主播、同一位玩家：怕怕會唱歌一～歌三，米雪會唱歌一、另一首（同一個玩家兩邊都聽）。
async function twoRooms(t){
 const x=await fixture(t),{f,s,ok,boss}=x,playerId=s.players[0].playerId;let n=s;const run=(type,data,streamer='papa',when=at)=>n=mutate(n,{type,data,streamer},admin,when);
 run('streamer',{slug:'mi',display_name:'米雪'});const mi=n.streamers.find(r=>r.slug==='mi').id;
 for(const [title,artist] of [['歌一','歌手'],['夜曲','周杰倫'],['小酒窩','林俊傑／蔡卓妍']])run('song',{title,artist},mi);
 const id=(title,room)=>n.songs.find(r=>r.title===title&&r.streamer_id===room).songId;
 let k=0;const sung=(title,room,times)=>{for(let i=0;i<times;i++)run('onBehalf',{playerId,songId:id(title,room),kind:'live',completed:true,giftConfirmed:true,at:'2026-10-2'+(k++%8)+'T03:00:00Z'},room);};
 sung('歌一','papa',2);sung('歌二','papa',1);sung('歌一',mi,3);sung('夜曲',mi,4);sung('小酒窩',mi,1);
 for(let i=0;i<2;i++)run('onBehalf',{playerId:s.players[1].playerId,songId:id('歌一',mi),kind:'live',completed:true,giftConfirmed:true,at:'2026-10-1'+i+'T03:00:00Z'},mi);
 run('onBehalf',{playerId,songId:id('歌三','papa'),kind:'live',completed:true,selfProvided:true,giftConfirmed:true},'papa');
 n=upgradePlatform(n);await f.q("insert into papa_space_streamers(streamer_id,space_id) values($1,'space-001') on conflict do nothing",[mi]);for(const e of stateEntries(n).sort((x,y)=>(y.kind==='meta')-(x.kind==='meta')))await f.q("insert into papa_v2_entities(kind,id,data) values($1,$2,$3) on conflict(kind,id) do update set data=excluded.data",[e.kind,e.id,e.data]);
 return {...x,n,mi,id,playerId};
}
const names=rows=>rows.map(r=>[r.title,r.times]);
test('愛聽的歌：跨主播一起算，分成會唱和還不會，點最多的在前面；不透露是哪位主播，玩家拿不到',async t=>{
 const {f,s,edge,ok,boss,p,mi,id,playerId}=await twoRooms(t);
 let r=await ok({op:'playerLoves',playerId},boss);assert.deepEqual(r.favs,[]);assert.deepEqual(names(r.known.rows),[['歌一',5],['歌二',1]]);assert.equal(r.known.total,2);assert.deepEqual(names(r.unknown.rows),[['夜曲',4],['小酒窩',1]]);
 assert.deepEqual(r.artists.slice(0,2),[{name:'歌手',times:6},{name:'周杰倫',times:4}]);assert.deepEqual(r.artists.slice(2).map(a=>a.name).sort(),['林俊傑','蔡卓妍'],'合唱拆成兩位歌手');assert.equal(JSON.stringify(r).includes(mi)||JSON.stringify(r).includes('米雪'),false);
 r=await ok({op:'playerLoves',playerId,section:'unknown',page:0},boss);assert.equal(r.total,2);r=await ok({op:'playerLoves',playerId,section:'unknown',page:1},boss);assert.deepEqual(r,{total:2,rows:[]});
 const mine=await ok({op:'playerLoves',playerId,streamer:'mi'},boss);assert.deepEqual(names(mine.known.rows),[['歌一',5],['夜曲',4],['小酒窩',1]]);assert.deepEqual(names(mine.unknown.rows),[['歌二',1]]);
 // 記成最愛就往上移、帶著次數；可以排順序；每位主播各記各的
 for(const title of ['歌一','歌三','歌二'])await ok({op:'playerFavSet',playerId,songId:id(title,'papa'),on:true},boss);
 r=await ok({op:'playerFavOrder',playerId,songIds:[id('歌二','papa'),id('歌一','papa')]},boss);assert.deepEqual(r.songIds,['歌二','歌一','歌三'].map(x=>id(x,'papa')),'沒送到的接在後面');
 r=await ok({op:'playerLoves',playerId},boss);assert.deepEqual(r.favs.map(x=>x.times),[1,5,0]);assert.deepEqual(r.known,{total:0,rows:[]});assert.deepEqual((await ok({op:'playerLoves',playerId,streamer:'mi'},boss)).favs,[]);
 assert.deepEqual((await ok({op:'playerFavSet',playerId,songId:id('歌二','papa'),on:false},boss)).songIds,['歌一','歌三'].map(x=>id(x,'papa')));
 for(const body of [{op:'playerLoves',playerId},{op:'playerFavOrder',playerId,songIds:['x']}])for(const token of [p[0],undefined]){const x=await edge.call({streamer:'papa',...body,token});assert.equal(x.status,400);assert.match(x.body.error,/請先登入管理/);}
 const bad=async body=>(await edge.call({streamer:'papa',token:boss,playerId,...body})).body.error;
 assert.match(await bad({op:'playerFavSet',songId:'nope',on:true}),/不在你的歌本/);assert.match(await bad({op:'playerFavSet',songId:id('夜曲',mi),on:true}),/不在你的歌本/,'別的主播的歌不能記');
 assert.match(await bad({op:'playerFavSet',playerId:'nope',songId:id('歌一','papa'),on:true}),/找不到這位玩家/);assert.match(await bad({op:'playerFavSet',songId:id('歌一','papa'),on:'yes'}),/資料不正確/);assert.match(await bad({op:'playerLoves',playerId:''}),/玩家資料不正確/);
 assert.match(await bad({op:'playerLoves',section:'secret'}),/分頁資料不正確/);assert.match(await bad({op:'playerFavOrder',songIds:['a','a']}),/順序不正確/);
 assert.equal(JSON.stringify((await ok({op:'read'},p[0])).state).includes('songIds'),false);
});
test('玩家自己看：在別的主播收藏過、聽過，這位也會唱的才列；愛心還是各主播各自的',async t=>{
 const {f,edge,ok,boss,p,mi,id}=await twoRooms(t);
 assert.deepEqual(await ok({op:'lovedElsewhere'},p[0]),{favs:[],heard:[]},'歌一在怕怕這裡聽過了，夜曲怕怕不會唱');
 assert.deepEqual((await ok({op:'lovedElsewhere',streamer:'mi'},p[0])).heard,[],'歌一在米雪那邊也聽過');
 await ok({op:'favoriteSet',streamer:'mi',songId:id('歌一',mi),favorite:true},p[0]);await ok({op:'favoriteSet',streamer:'mi',songId:id('夜曲',mi),favorite:true},p[0]);
 assert.deepEqual((await ok({op:'favoriteFlags',songIds:[id('歌一','papa')]},p[0])).songIds,[],'在米雪按愛心，怕怕這裡不會自動亮');
 assert.deepEqual((await ok({op:'lovedElsewhere'},p[0])).favs,[{songId:id('歌一','papa'),rooms:['米雪']}]);
 await ok({op:'favoriteSet',songId:id('歌一','papa'),favorite:true},p[0]);assert.deepEqual((await ok({op:'lovedElsewhere'},p[0])).favs,[],'這裡也收藏了就不再提醒');
 assert.deepEqual(await ok({op:'lovedElsewhere'},p[1]),{favs:[],heard:[{songId:id('歌一','papa'),times:2}]},'玩家乙只在米雪聽過、怕怕也會唱；看不到玩家甲的收藏');
 for(const token of [boss,undefined]){const x=await edge.call({op:'lovedElsewhere',streamer:'papa',token});assert.equal(x.status,400);assert.match(x.body.error,/請先登入玩家/);}
});
test('資料庫：玩家資料只有伺服器讀得到，回滾檔拆得乾淨',async t=>{
 const {f}=await fixture(t),fns=['papa_player_song_favs_list','papa_player_love_guard','papa_player_song_fav_set','papa_player_song_fav_order','papa_player_loves','papa_player_elsewhere','papa_room_song_keys','papa_player_song_plays'];
 for(const name of fns){const [r]=await f.q("select has_function_privilege('anon',oid,'execute') anon,has_function_privilege('authenticated',oid,'execute') auth,has_function_privilege('service_role',oid,'execute') server from pg_proc where proname=$1",[name]);assert.deepEqual([r.anon,r.auth,r.server],[false,false,!['papa_room_song_keys','papa_player_song_plays'].includes(name)],name);}
 const [table]=await f.q("select relrowsecurity rls,has_table_privilege('anon',oid,'select') anon from pg_class where relname='papa_player_song_favs'");assert.deepEqual([table.rls,table.anon],[true,false]);
 const sql=(await import('node:fs')).readFileSync(new URL('../ops/player-song-favs-rollback-20261225.sql',import.meta.url),'utf8');await (f.db.exec?f.db.exec(sql):f.q(sql));
 assert.equal((await f.q("select count(*)::int n from pg_proc where proname=any($1)",[fns]))[0].n,0);assert.equal((await f.q("select to_regclass('public.papa_player_song_favs') r"))[0].r,null);
});
