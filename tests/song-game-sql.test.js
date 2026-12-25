import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';

const migration=name=>fs.readFileSync('supabase/migrations/'+name,'utf8');
const GAME='202612250003_song_game.sql';
async function fixture(t){
 const db=new PGlite({extensions:{pg_trgm}});t.after(()=>db.close());
 const q=async(sql,args=[])=>(await db.query(sql,args)).rows;
 const rpc=async(name,args=[])=>(await q('select '+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') result',args))[0].result;
 await db.exec('create role anon;create role authenticated;create role service_role;create table party_state(id int primary key,data jsonb);');
 const base=migration('202609170001_party_v2.sql');await db.exec(base.slice(0,base.indexOf('insert into storage.buckets')));
 for(const name of ['202609240001_release_a.sql','202609240003_notifications.sql','202609250001_roles_and_notification_scope.sql',
  '202609280001_manager_passwords.sql','202609250002_private_chat.sql','202609260001_board.sql','202609260002_board_integrity.sql'])await db.exec(migration(name));
 await q("insert into papa_v2_entities(kind,id,data) values('meta','1',$1)",[{schemaVersion:3,streamers:[
  {id:'papa',slug:'papa',display_name:'怕怕',active:true},{id:'michelle',slug:'michelle',display_name:'米雪',active:true},
  {id:'tiny',slug:'tiny',display_name:'歌很少',active:true},{id:'gone',slug:'gone',display_name:'停用',active:false}],
  streamerSettings:{papa:{},michelle:{status:'暫停點歌'},tiny:{},gone:{}}}]);
 for(const [id,name,extra] of [['P1','怕怕粉',{}],['P2','阿明',{}],['P3','測試號',{test:true}]])await q("insert into papa_v2_entities(kind,id,data) values('players',$1,$2)",
  [id,{playerId:id,name,ids:[id+'-login'],names:[name],password:'secret',...extra}]);
 for(const file of fs.readdirSync('supabase/migrations').filter(f=>/^2026100100\d\d_/.test(f)||/^20261005000[123]_/.test(f)||/^2026100800(?:0[1-9]|10)_/.test(f)).sort())await db.exec(migration(file));
 for(const file of fs.readdirSync('supabase/migrations').filter(f=>/^2026100700\d\d_/.test(f)||/^20261008001[1-4]_/.test(f)||/^20261009000[1-9]_/.test(f)).sort())await db.exec(migration(file));
 await db.exec(migration('202612110001_catalog_moods.sql'));
 await db.exec(migration(GAME));
 const account=async()=>(await q('insert into papa_accounts default values returning id'))[0].id;
 const p1=await account(),p2=await account(),p3=await account(),boss=await account(),stranger=await account();
 for(const [subject,id] of [[p1,'P1'],[p2,'P2'],[p3,'P3']]){
  await q('insert into papa_account_legacy_players(account_id,legacy_player_id) values($1,$2)',[subject,id]);
  await q("insert into papa_space_memberships(account_id,space_id,role) values($1,'space-001','player')",[subject]);
 }
 const song=async(room,id,title,artist,extra={})=>{const data={songId:id,streamer_id:room,title,artist,cat:'華語',artistType:'女',tags:[],creditCost:1,...extra};
  await q("insert into papa_v2_entities(kind,id,data) values('songs',$1,$2)",[id,data]);return data;};
 const link=async(room,id,title,artist,images)=>{const family=(await q('insert into papa_catalog_families(title) values($1) returning id',[title]))[0].id;
  const variant=(await q("insert into papa_catalog_variants(family_id,title,artist) values($1,$2,$3) returning id",[family,title,artist]))[0].id;
  const data=(await q('select data from papa_v2_entities where kind=\'songs\' and id=$1',[id]))[0].data;
  await q('insert into papa_catalog_song_links(streamer_id,song_id,variant_id,source_hash) values($1,$2,$3,papa_catalog_source_hash($4))',[room,id,variant,data]);
  if(images)await q("insert into papa_catalog_moods(variant_id,theme,moods,tempo,energy,valence,images,batch) values($1,'想念',$2,'慢板',2,0,$3,'t')",
   [variant,{思念:5,悲傷:3,開心:1},images]);
  return variant;};
 // 怕怕：20 首自己的＋4 首和米雪共同；米雪：14 首自己的＋4 首共同；同名不同歌手一組；隱藏一首。
 for(let i=1;i<=20;i++){await song('papa','a'+i,'怕怕獨唱'+i,'歌手甲'+i);await link('papa','a'+i,'怕怕獨唱'+i,'歌手甲'+i,['月亮','雨傘','眼淚','怕怕獨唱'+i,'海邊']);}
 for(let i=1;i<=14;i++)await song('michelle','m'+i,'米雪獨唱'+i,'歌手乙'+i);
 for(let i=1;i<=4;i++){await song('papa','s'+i,'合唱歌'+i,'歌手丙'+i);await song('michelle','ms'+i,'合唱歌'+i+' (Live)','歌手丙'+i);}
 await song('papa','dup','同名歌','原唱一');await song('michelle','mdup','同名歌','原唱二');
 await song('papa','hid','藏起來的歌','歌手丁',{hidden:true});
 for(let i=1;i<=3;i++)await song('tiny','t'+i,'小歌單'+i,'歌手戊');
 for(let i=1;i<=12;i++)await song('gone','g'+i,'停用歌'+i,'歌手己');
 // 半首歌：怕怕的 h1 可搭配 h2。
 await song('papa','h1','半首歌一','歌手庚',{creditCost:0.5,shortMode:'both',pairSongIds:['h2']});
 await song('papa','h2','半首歌二','歌手庚',{creditCost:0.5,shortMode:'pair',pairSongIds:['h1']});
 const player=(subject=p1,id='P1')=>({role:'player',account_id:subject,player_id:id,streamer_id:'papa'});
 const manager={role:'streamer_admin',account_id:boss,streamer_id:'michelle'};
 const start=(actor,game,mode='',target='')=>rpc('papa_game_round_start',['space-001',actor,game,mode,target]);
 const finish=(actor,round,score)=>rpc('papa_game_round_finish',['space-001',actor,round,score]);
 const home=actor=>rpc('papa_game_home',['space-001',actor]);
 return {db,q,rpc,start,finish,home,player,manager,p1,p2,p3,stranger};
}
const roomsOf=x=>x.own.map(o=>o.r).sort();

test('只用啟用且至少 10 首歌的主播，隱藏歌不出題，題目答案和歌本一致',async t=>{
 const f=await fixture(t);
 const home=await f.home(f.player());
 assert.deepEqual(home.rooms.map(r=>[r.id,r.status]),[['papa','idle'],['michelle','paused']]);
 assert.deepEqual(home.wallet,{balance:0,today:0,cap:300});
 for(let round=0;round<6;round++){
  const sneak=await f.start(f.player(),'sneak','','michelle');
  assert.equal(sneak.questions.length,10);
  const inside=sneak.questions.filter(x=>x.in).length;assert.ok(inside>=3&&inside<=7,'in '+inside);
  for(const x of sneak.questions){
   assert.equal(x.own.some(o=>o.r==='michelle'),x.in,x.t);
   assert.ok(!/藏起來|小歌單|停用/.test(x.t),x.t);
   // 「沒有」的題目，不能是米雪有同名歌的歌。
   if(!x.in)assert.ok(x.t!=='同名歌',x.t);
  }
  const easy=await f.start(f.manager,'who','easy');
  assert.equal(easy.questions.length,10);
  for(const x of easy.questions){assert.equal(x.own.length,1,x.t);assert.notEqual(x.t,'同名歌');}
  const hard=await f.start(f.manager,'who','hard');
  assert.equal(hard.questions.length,4,'only the four shared songs qualify');
  for(const x of hard.questions){assert.deepEqual(roomsOf(x),['michelle','papa']);assert.match(x.t,/^合唱歌/);}
 }
});

test('玩家拿得到愛心狀態和半首歌搭配；主播端不能玩偷藏了沒',async t=>{
 const f=await fixture(t);
 await f.q("insert into papa_song_favorites(account_id,space_id,player_id,streamer_id,song_id) values($1,'space-001','P1','michelle','ms1')",[f.p1]);
 let seenFavorite=false,seenPair=false;
 for(let round=0;round<60&&!(seenFavorite&&seenPair);round++){
  const res=await f.start(f.player(),'who',round%2?'hard':'easy');
  for(const x of res.questions)for(const o of x.own){
   if(o.id==='ms1'){assert.equal(o.f,true);seenFavorite=true;}else assert.equal(o.f,false);
   if(o.id==='h1'){assert.deepEqual(o.p,[{id:'h2',t:'半首歌二',a:'歌手庚'}]);assert.equal(o.c,0.5);seenPair=true;}
  }
 }
 assert.ok(seenFavorite&&seenPair);
 const other=await f.start(f.player(f.p2,'P2'),'who','hard');
 assert.ok(other.questions.every(x=>x.own.every(o=>o.f===false)),'別人的愛心不外流');
 await assert.rejects(f.start(f.manager,'sneak','','papa'),/GAME_PLAYER_ONLY/);
 await assert.rejects(f.start(f.player(),'sneak','',''),/GAME_INPUT_INVALID/);
 await assert.rejects(f.start(f.player(),'sneak','','tiny'),/GAME_ROOM_INVALID/);
 await assert.rejects(f.start(f.player(),'who',''),/GAME_INPUT_INVALID/);
 await assert.rejects(f.start({...f.player(),account_id:f.stranger},'who','easy'),/GAME_ACTOR_INVALID/);
 await assert.rejects(f.start(f.player(f.p1,'P2'),'who','easy'),/GAME_ACTOR_INVALID/);
});

test('意象猜歌：四個選項、答案正確、提示詞不含歌名',async t=>{
 const f=await fixture(t);
 const res=await f.start(f.player(),'image','','');
 assert.equal(res.questions.length,10);
 for(const x of res.questions){
  assert.equal(x.opts.length,4);assert.equal(new Set(x.opts).size,4);assert.equal(x.opts[x.key],x.t);
  assert.ok(x.img.length>=3&&x.img.length<=4);assert.ok(!x.img.includes(x.t),x.img.join());
  assert.deepEqual(x.moods,['思念','悲傷']);assert.equal(x.tempo,'慢板');
 }
 await assert.rejects(f.start(f.player(),'image','','michelle'),/GAME_NOT_ENOUGH_SONGS/);
});

test('結算只收合理分數、同一回合只入帳一次、每天上限 300，榜上名字遮住',async t=>{
 const f=await fixture(t);
 const first=await f.start(f.player(),'who','easy');
 await assert.rejects(f.finish(f.player(),first.round,141),/GAME_SCORE_INVALID/);
 await assert.rejects(f.finish(f.player(),first.round,-1),/GAME_SCORE_INVALID/);
 await assert.rejects(f.finish(f.player(f.p2,'P2'),first.round,10),/GAME_ROUND_MISSING/);
 await assert.rejects(f.finish(f.manager,first.round,10),/GAME_ROUND_MISSING/);
 let result=await f.finish(f.player(),first.round,140);
 assert.deepEqual([result.awarded,result.wallet.balance,result.wallet.today],[140,140,140]);
 result=await f.finish(f.player(),first.round,140);
 assert.deepEqual([result.awarded,result.wallet.balance],[140,140],'重送不重複入帳');
 for(const score of [140,140]){const r=await f.start(f.player(),'who','easy');result=await f.finish(f.player(),r.round,score);}
 assert.deepEqual([result.awarded,result.wallet.balance,result.wallet.today],[20,300,300]);
 const over=await f.start(f.player(),'who','easy');result=await f.finish(f.player(),over.round,100);
 assert.deepEqual([result.awarded,result.wallet.balance],[0,300]);
 // 以前的不算今天的上限，也不算本週榜；餘額照樣累積。
 await f.q("update papa_game_fish set created_at=created_at-interval '8 days' where account_id=$1",[f.p1]);
 const next=await f.start(f.player(),'who','easy');result=await f.finish(f.player(),next.round,50);
 assert.deepEqual([result.awarded,result.wallet.balance,result.wallet.today],[50,350,50]);
 const two=await f.start(f.player(f.p2,'P2'),'who','easy');await f.finish(f.player(f.p2,'P2'),two.round,90);
 const test3=await f.start(f.player(f.p3,'P3'),'who','easy');await f.finish(f.player(f.p3,'P3'),test3.round,95);
 const own=await f.start(f.manager,'who','easy');await f.finish(f.manager,own.round,30);
 const players=(await f.home(f.player(f.p2,'P2'))).board;
 assert.deepEqual(players.map(r=>[r.place,r.name,r.fish,r.me]),[[1,'阿○○',90,true],[2,'怕○○',50,false]],'測試帳號不上榜、名字只露第一個字');
 assert.deepEqual((await f.home(f.manager)).board.map(r=>[r.name,r.fish,r.me]),[['米雪',30,true]],'主播榜和玩家榜分開');
});

test('遊戲的表和函式不開放給瀏覽器直接呼叫',async t=>{
 const f=await fixture(t);
 for(const role of ['anon','authenticated']){
  await f.db.exec('set role '+role);
  await assert.rejects(f.q('select * from papa_game_fish'),/permission denied/);
  await assert.rejects(f.home(f.player()),/permission denied/);
  await assert.rejects(f.start(f.player(),'who','easy'),/permission denied/);
  await f.db.exec('reset role');
 }
 const sql=migration(GAME);assert.doesNotMatch(sql,/to anon|to authenticated/);
});
