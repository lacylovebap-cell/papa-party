import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';

const migration=name=>fs.readFileSync('supabase/migrations/'+name,'utf8');
const GAME='202612250003_song_game.sql',MORE='202612250004_song_game_more.sql',CLUES='202612250005_song_game_clue_words.sql',BOARD='202612260002_game_board_together.sql',HARDER='202612260008_game_harder.sql',FISH='202612280012_game_fish_rules.sql',SHOWN='202612290003_game_board_names.sql',MUSEUM='202612290013_game_museum.sql';
async function fixture(t,{fish=false,names=false}={}){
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
 await db.exec("alter table papa_catalog_moods add column if not exists status text not null default 'ok'");// 正式站由 202612110003 加上
 await db.exec(migration(GAME));
 await db.exec(migration(MORE));await db.exec(migration(CLUES));await db.exec(migration(BOARD));await db.exec(migration(HARDER));
 if(fish||names)await db.exec(migration(FISH));
 if(names)await db.exec(migration(SHOWN));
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
 const hint=(actor,round,seat,kind)=>rpc('papa_game_hint',['space-001',actor,round,seat,kind]);
 return {db,q,rpc,start,finish,home,hint,player,manager,p1,p2,p3,stranger,song,link};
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
 const board=async who=>(await f.home(who)).board.map(r=>[r.place,r.kind,r.name,r.fish,r.me]);
 assert.deepEqual(await board(f.player(f.p2,'P2')),[[1,'player','阿○○',90,true],[2,'player','怕○○',50,false],[3,'streamer','米雪',30,false]],'主播和玩家排在同一張；測試帳號不上榜、玩家名字只露第一個字');
 assert.deepEqual(await board(f.manager),[[1,'player','阿○○',90,false],[2,'player','怕○○',50,false],[3,'streamer','米雪',30,true]],'主播看到的是同一張');
 assert.deepEqual((await board(f.player(f.p3,'P3'))).map(r=>[r[2],r[4]]),[['',true],['阿○○',false],['怕○○',false],['米雪',false]],'測試玩家只有自己看得到自己');
});

test('小魚榜列前 10 名，自己排在後面也看得到；同一個帳號當主播和當玩家分開算',async t=>{
 const f=await fixture(t),give=(kind,account,amount,room=null)=>f.q("insert into papa_game_fish(space_id,owner_kind,account_id,streamer_id,amount,reason) values('space-001',$1,$2,$3,$4,'round')",[kind,account,room,amount]);
 for(let i=0;i<11;i++){
  const id=(await f.q('insert into papa_accounts default values returning id'))[0].id;
  await f.q("insert into papa_v2_entities(kind,id,data) values('players',$1,$2)",['T'+i,{playerId:'T'+i,name:'客'+i,ids:['T'+i],names:['客'+i],password:'x'}]);
  await f.q('insert into papa_account_legacy_players(account_id,legacy_player_id) values($1,$2)',[id,'T'+i]);await give('player',id,100-i);
 }
 await give('player',f.p1,5);await give('streamer',f.manager.account_id,97,'michelle');await give('player',f.manager.account_id,1);
 const seen=(await f.home(f.player())).board;
 assert.equal(seen.length,11);assert.deepEqual(seen.map(r=>r.place),[1,2,3,4,5,6,7,8,9,10,13]);assert.deepEqual([seen.at(-1).me,seen.at(-1).fish],[true,5]);
 assert.deepEqual(seen.filter(r=>r.kind==='streamer').map(r=>[r.place,r.name,r.fish]),[[4,'米雪',97]],'同分時主播排前面');
 const host=(await f.home(f.manager)).board;assert.deepEqual(host.filter(r=>r.me).map(r=>[r.kind,r.fish]),[['streamer',97]],'主播身分只標主播那一列');
});

test('遊戲的表和函式不開放給瀏覽器直接呼叫',async t=>{
 const f=await fixture(t);
 for(const role of ['anon','authenticated']){
  await f.db.exec('set role '+role);
  await assert.rejects(f.q('select * from papa_game_fish'),/permission denied/);
  await assert.rejects(f.q('select * from papa_catalog_game_facts'),/permission denied/);
  await assert.rejects(f.q("select papa_game_pick('{}'::papa_game_song[],'emoji','')"),/permission denied/);
  await assert.rejects(f.home(f.player()),/permission denied/);
  await assert.rejects(f.start(f.player(),'who','easy'),/permission denied/);
  await f.db.exec('reset role');
 }
 for(const name of [GAME,MORE,CLUES,BOARD,HARDER]){const sql=migration(name);assert.doesNotMatch(sql,/to anon|to authenticated/);}
});

// ── 12.25-GAME.3 八種新玩法 ──
const NAMES='星海港 港口風 風車路 路燈下 下雨天 天空藍 藍眼睛 睛朗日 日記本 本來面 面具舞 舞會夜 夜來香 香水瓶 瓶中信 信天翁 翁媼茶 茶花開 開心果 果汁杯 杯底情 情書紙 紙飛機 機器人'.split(' ');
const TAGS=['天空星月','山海河川','天氣','動物','顏色','吃的喝的'];
// 24 首有完整資料的歌：前 16 首怕怕、後 12 首米雪（中間 4 首兩位都有）；外加有提醒、推測、歌名改過、沒資料各一首。
async function facts(f){
 const ids=[];
 for(const [i,name] of NAMES.entries()){
  let variant;
  if(i<16){await f.song('papa','n'+i,name,'唱的人'+i);variant=await f.link('papa','n'+i,name,'唱的人'+i,['詞甲'+i,'詞乙'+i]);}
  if(i>=12){await f.song('michelle','mn'+i,name,'唱的人'+i);if(!variant)variant=await f.link('michelle','mn'+i,name,'唱的人'+i,['詞甲'+i,'詞乙'+i]);}
  ids.push(variant);
 }
 const put=(variant,i,extra={})=>{const row={title_key:NAMES[i],emoji:'圖'+i,cat_line:'貓說'+i,clues:['補詞'+i,'詞甲'+i],hint:'提示'+i,level:1+i%3,year:1980+i,tags:[TAGS[i%6]],maybe_tags:i%6===0?['動物']:[],
   masks:['1','02'],head:'音'+i%4,tail:'音'+(i+1)%4,work_kind:i<12?(i%2?'電影':'戲劇'):'',work_name:i<12?'作品'+i:'',work_use:i<12?'主題曲':'',decoys:[ids[(i+1)%24],ids[(i+2)%24],ids[(i+3)%24]],...extra};
  const keys=Object.keys(row);return f.q('insert into papa_catalog_game_facts(variant_id,'+keys.join(',')+') values($1,'+keys.map((_,n)=>'$'+(n+2)).join(',')+')',[variant,...Object.values(row)]);};
 for(let i=0;i<24;i++)await put(ids[i],i);
 for(const [id,name,extra,mood] of [['x1','有提醒的歌',{},"caution='不適合'"],['x2','只是推測歌',{},"status='partial'"],['x3','歌名改過了',{title_key:'舊歌名'},''],['x4','沒有資料歌',null,'']]){
  await f.song('papa',id,name,'唱的人');const v=await f.link('papa',id,name,'唱的人',['一','二','三']);
  if(mood)await f.q('update papa_catalog_moods set '+mood+' where variant_id=$1',[v]);
  if(extra)await put(v,0,{title_key:name,emoji:'圖'+id,cat_line:'貓說'+id,work_kind:'',work_name:'',work_use:'',...extra});
 }
 return ids;
}
const choice=(x,many=4)=>{assert.ok(x.opts.length===many&&new Set(x.opts).size===many,x.t+'：'+x.opts);assert.ok(Number.isInteger(x.key)&&x.key>=0&&x.key<many);};

test('八種新玩法：答案和歌本一致，每題都有誰會唱；有提醒的歌不出題，歌名改過的不出跟歌名有關的題',async t=>{
 const f=await fixture(t);await facts(f);
 const at=Object.fromEntries(NAMES.map((n,i)=>[n,i])),seen={};
 for(const game of ['emoji','cat','mask','cards','chain','find','work','year'])for(let round=0;round<8;round++){
  const target=['','papa','michelle'][round%3],who=round%2?f.manager:f.player();
  // 米雪的歌本裡沒有戲劇歌：說清楚不夠出題，不會出一半。
  if(game==='work'&&target==='michelle'){await assert.rejects(f.start(who,game,'',target),/GAME_NOT_ENOUGH_SONGS/);continue;}
  const r=await f.start(who,game,'',target);
  assert.ok(r.questions.length>=1&&r.questions.length<=10,game);
  if(game!=='work'&&!target)assert.equal(r.questions.length,10,game);
  for(const x of r.questions){
   (seen[game]??=new Set()).add(x.t);
   assert.ok(x.own.length&&x.own.every(o=>['papa','michelle'].includes(o.r)&&o.id&&typeof o.f==='boolean'),game+' '+x.t);
   if(target)assert.ok(x.own.some(o=>o.r===target)||game==='year',game+' '+target+' '+x.t);
   if(at[x.t]>=12&&at[x.t]<16)assert.deepEqual(roomsOf(x),['michelle','papa'],x.t);
   assert.notEqual(x.t,'有提醒的歌');if(game!=='cards'&&game!=='image')assert.ok(!['歌名改過了','沒有資料歌'].includes(x.t),game+' '+x.t);
   const i=at[x.t],n=r.questions.indexOf(x),step=n<3?0:n<7?1:2;   // 前三題、中間、最後三題
   if(game==='emoji'){choice(x,target==='michelle'?Math.max(4,x.opts.length):n<3?4:6);   // 米雪的歌太少，湊不滿六個就少幾個
    assert.equal(x.opts[x.key],x.t);if(i!=null)assert.equal(x.em,'圖'+i);}
   if(game==='cat'){choice(x);assert.equal(x.opts[x.key],x.t);assert.equal(x.say,'貓說'+i);assert.equal(x.hint,'提示'+i);assert.notEqual(x.t,'只是推測歌');}
   if(game==='mask'){
    assert.equal(x.b,x.t);assert.equal(x.mk,[...new Set(x.mk)].sort().join(''),'位置由小到大、不重複');
    const len=x.b.length,most=len>=5?len-2:len-1;
    assert.ok(['1','02'].some(m=>[...m].every(c=>x.mk.includes(c))&&x.mk.length===Math.max(m.length,Math.min(m.length+step,most))),x.b+' '+x.mk+' 第 '+(n+1)+' 題');
    assert.equal(x.x.length,Math.min(12-x.mk.length,4+step));assert.ok(x.x.every(c=>!x.b.includes(c))&&new Set(x.x).size===x.x.length);
   }
   if(game==='cards'){
    assert.match(x.b,/^[\u4e00-\u9fff]{3,8}$/);
    assert.equal(x.x.length,Math.min(12-x.b.length,3+step*2),'第 '+(n+1)+' 題混進幾個字');
    assert.ok(x.x.every(c=>[...c].length===1&&!x.b.includes(c))&&new Set(x.x).size===x.x.length,'歌名裡的字、重複的字都不要');
   }
   if(game==='chain'){choice(x);assert.equal(x.opts[x.key],x.t);const a=at[x.from.t];if(i!=null&&a!=null){assert.equal((a+1)%4,i%4,'接得上');for(const [at4,o] of x.opts.entries())if(at4!==x.key&&at[o]!=null)assert.notEqual(at[o]%4,(a+1)%4,'錯的接不上');}}
   if(game==='find'){choice(x);assert.equal(x.opts[x.key],x.t);if(i!=null)assert.equal(x.tag,TAGS[i%6]);for(const [at4,o] of x.opts.entries())if(at4!==x.key&&at[o]!=null){assert.notEqual(TAGS[at[o]%6],x.tag);assert.ok(!(x.tag==='動物'&&at[o]%6===0),'有爭議的不當錯答案');}}
   if(game==='work'){choice(x,n<3?4:6);assert.ok(x.opts.every((o,at4)=>at4===x.key||!o.slice(1,-1).includes('作品'+i)&&!('作品'+i).includes(o.slice(1,-1))),'名字包在一起的不當選項');assert.equal(x.opts[x.key],'《作品'+i+'》');assert.deepEqual(x.work,{n:'作品'+i,k:i%2?'電影':'戲劇',u:'主題曲'});}
   if(game==='year'){
    const first=x.yrs[x.key],later=x.yrs.filter((_,at4)=>at4!==x.key),gap=[5,3,2][step],most=[11,7,5][step];
    if(target)assert.ok(x.opts.length>=2&&x.opts.length<=4);else choice(x);
    assert.equal(x.opts[x.key],x.t);assert.equal(x.by[x.key],x.a);assert.equal(x.yrs.length,x.opts.length);assert.ok(later.every(y=>y-first>=2),'答案是最早的');
    if(!target&&first+gap+2<=2003)assert.ok(later.every(y=>y-first>=gap&&y-first<=most),'第 '+(n+1)+' 題差 '+gap+'～'+most+' 年：'+x.yrs);
    assert.equal(x.other.t,x.opts[x.key===0?1:0],'還沒更新的舊頁面要用');assert.ok(x.other.own.length);
   }
  }
  if(game==='chain')r.questions.forEach((x,n)=>{if(n)assert.equal(x.from.t,r.questions[n-1].t,'上一題的答案就是下一題的題目');});
 }
 assert.ok(seen.cards.has('沒有資料歌')||seen.cards.size>10,'打翻字卡不需要另外的資料');
 // 同樣的字換個順序也是一首歌：兩首都不排字卡，其他玩法照常。
 await f.song('papa','an1','聽說你','唱的人');await f.link('papa','an1','聽說你','唱的人',['一','二','三']);
 await f.song('papa','an2','聽你說','唱的人');await f.link('papa','an2','聽你說','唱的人',['一','二','三']);
 let images=0;
 for(let round=0;round<25;round++){
  const r=await f.start(f.player(),'cards');assert.equal(r.questions.length,10);
  assert.ok(!r.questions.some(x=>['聽說你','聽你說'].includes(x.t)));
  if(!images)images+=(await f.start(f.player(),'image','','papa')).questions.filter(x=>['聽說你','聽你說'].includes(x.t)).length;
 }
 assert.ok(images>0);
 await assert.rejects(f.start(f.player(),'emoji','easy'),/GAME_INPUT_INVALID/);
 await assert.rejects(f.start(f.player(),'draw'),/GAME_INPUT_INVALID/);
 await assert.rejects(f.start(f.player(),'emoji','','tiny'),/GAME_ROOM_INVALID/);
});

test('貓掌多遮幾個字：原本遮的照舊；五個字以上至少留兩個字，短的至少留一個',async t=>{
 const f=await fixture(t),hide=(word,mk,more)=>f.rpc('papa_game_hide_more',[word,mk,more]);
 for(let n=0;n<30;n++){
  assert.equal(await hide('全世界失眠','13',0),'13');
  const one=await hide('全世界失眠','13',1);assert.equal(one.length,3);assert.ok(one.includes('1')&&one.includes('3'));
  assert.equal((await hide('全世界失眠','13',9)).length,3);assert.equal((await hide('小幸運','0',9)).length,2);assert.equal(await hide('後來','1',2),'1');
  assert.equal((await hide('月亮代表我的心','024',2)).length,5);assert.equal(await hide('月亮代表我的心','01234',0),'01234');
 }
});

test('打翻字卡的無關字：從別的歌名拿，不會剛好排得出另一首一樣長的歌',async t=>{
 const f=await fixture(t),bases=['我愛你','我想你','風雨夜','天天天','海'],chars=[...new Set(bases.join(''))],counts=chars.map(c=>bases.join('').split(c).length-1),seen=new Set();
 const spareFor=(base,many,from=counts)=>f.rpc('papa_game_spare_chars',[bases,chars,from,base,many]);
 for(let n=0;n<60;n++){
  const spare=await spareFor('我愛你',5);
  assert.equal(spare.length,4);assert.ok(!spare.includes('想'),'加了「想」就排得出〈我想你〉');assert.ok(!['風','雨','夜'].every(c=>spare.includes(c)),'三個都給就排得出〈風雨夜〉');
  spare.forEach(c=>seen.add(c));
 }
 assert.deepEqual([...seen].sort(),['夜','天','海','雨','風'].sort());
 // 常見的字（5 次以上）先抽，用完才輪到少見的。
 for(let n=0;n<20;n++)assert.deepEqual((await spareFor('我愛你',2,chars.map(c=>'海雨'.includes(c)?9:1))).sort(),['海','雨'].sort());
 const can=(tiles,word)=>f.rpc('papa_game_can_spell',[tiles,word]);
 assert.equal(await can('愛我你天','我愛你'),true);assert.equal(await can('天我','天天天'),false,'同一個字要用三次，就要有三張');assert.equal(await can('天我天天','天天天'),true);
 // 出題很快：一局十題一次給完。
 await facts(f);const t0=Date.now();await f.start(f.player(),'cards');assert.ok(Date.now()-t0<3000);
});

test('新玩法也帶愛聽狀態；意象猜歌會用補上的提示詞，一個字的歌名也不會露出來',async t=>{
 const f=await fixture(t);await facts(f);
 await f.q("insert into papa_song_favorites(account_id,space_id,player_id,streamer_id,song_id) values($1,'space-001','P1','michelle','mn20')",[f.p1]);
 let loved=0,clued=0;
 for(let round=0;round<40&&!(loved&&clued);round++){
  for(const x of (await f.start(f.player(),'emoji','','michelle')).questions)for(const o of x.own)if(o.id==='mn20'){assert.equal(o.f,true);loved++;}
  for(const x of (await f.start(f.player(),'image','','michelle')).questions){clued++;assert.ok(x.img.length>=3&&x.img.some(w=>w.startsWith('補詞')),x.img.join());assert.equal(new Set(x.img).size,x.img.length);}
 }
 assert.ok(loved&&clued);
 assert.deepEqual(await f.rpc('papa_game_clue_words',[['火焰','雨','雨','夏天'],'火']),['雨','夏天']);
 assert.deepEqual(await f.rpc('papa_game_clue_words',[['月亮','月','海','灣灣'],'月牙灣']),['月亮','海','灣灣'],'歌名裡有的字，一個字也不提示');
 assert.deepEqual(await f.rpc('papa_game_clue_words',[['月牙','海邊','月牙灣風景'],'月牙灣']),['海邊']);
});

// 12.28-GAME.8 小魚新規則：答對一題 1 條、每 5 題連中多 1 條（一局最多 12 條）、提示花罐子裡的 10 條、不設每天上限。
test('小魚新規則：一局最多 12 條、太快結算會被壓低、不設每天上限、舊的小魚不動',async t=>{
 const f=await fixture(t,{fish:true});
 // 舊算法存的 600 條（假裝是昨天玩的）。
 await f.q("insert into papa_game_fish(space_id,owner_kind,account_id,amount,reason,created_at) values('space-001','player',$1,600,'round',now()-interval '2 days')",[f.p1]);
 const aged=async(round,sec)=>f.q("update papa_game_rounds set created_at=now()-($2||' seconds')::interval where id=$1",[round,String(sec)]);
 let r=await f.start(f.player(),'who','easy');
 assert.equal((await f.q('select max_score from papa_game_rounds where id=$1',[r.round]))[0].max_score,r.questions.length+Math.floor(r.questions.length/5));
 assert.deepEqual([r.wallet.balance,r.wallet.cap,r.wallet.hintCost],[600,null,10]);
 await aged(r.round,120);
 let out=await f.finish(f.player(),r.round,140);
 assert.equal(out.awarded,r.questions.length+Math.floor(r.questions.length/5),'舊頁面回報 140 也只記新算法的上限');
 assert.equal(out.wallet.balance,600+out.awarded,'舊的 600 條不動');
 const odd=await f.start(f.player(),'who','easy');await assert.rejects(f.finish(f.player(),odd.round,141),/GAME_SCORE_INVALID/);
 // 一開局就回報：一題至少兩秒。
 r=await f.start(f.player(),'who','easy');await aged(r.round,7);
 out=await f.finish(f.player(),r.round,10);assert.equal(out.awarded,3);
 // 不設每天上限：連玩 40 局都照記。
 let today=out.wallet.today;
 for(let n=0;n<40;n++){const x=await f.start(f.player(),'who','easy');await aged(x.round,60);out=await f.finish(f.player(),x.round,12);}
 assert.ok(out.awarded>=10,'第 40 局還是照記');assert.ok(out.wallet.today>300,'今天賺超過 300 也照記');
 // 本週榜只算賺的，買提示不扣榜上的數字。
 const board=(await f.home(f.player())).board.find(x=>x.me);assert.equal(board.fish,out.wallet.today);
});

test('買提示：花罐子裡的 10 條，不夠不能買，同一題同一種只扣一次，結算後不能再買',async t=>{
 const f=await fixture(t,{fish:true});
 const r=await f.start(f.player(f.p2,'P2'),'who','easy'),me=f.player(f.p2,'P2');
 await assert.rejects(f.hint(me,r.round,0,'hint'),/GAME_FISH_SHORT/,'新玩家罐子是空的');
 await f.q("insert into papa_game_fish(space_id,owner_kind,account_id,amount,reason) values('space-001','player',$1,25,'round')",[f.p2]);
 let out=await f.hint(me,r.round,0,'hint');assert.deepEqual([out.spent,out.wallet.balance],[10,15]);
 out=await f.hint(me,r.round,0,'hint');assert.deepEqual([out.spent,out.wallet.balance],[0,15],'重按不重扣');
 out=await f.hint(me,r.round,0,'cut');assert.deepEqual([out.spent,out.wallet.balance],[10,5]);
 await assert.rejects(f.hint(me,r.round,1,'hint'),/GAME_FISH_SHORT/,'剩 5 條買不起');
 await assert.rejects(f.hint(me,r.round,0,'free'),/GAME_INPUT_INVALID/);
 await assert.rejects(f.hint(me,r.round,r.questions.length,'hint'),/GAME_INPUT_INVALID/);
 await assert.rejects(f.hint(f.player(),r.round,1,'hint'),/GAME_ROUND_MISSING/,'別人的局不能扣');
 await f.q("update papa_game_rounds set created_at=now()-interval '5 minutes' where id=$1",[r.round]);
 out=await f.finish(me,r.round,4);assert.deepEqual([out.awarded,out.wallet.balance],[4,9]);
 await assert.rejects(f.hint(me,r.round,2,'place'),/GAME_ROUND_DONE/);
 const week=(await f.home(me)).board.find(x=>x.me);assert.equal(week.fish,25+4,'榜上只算賺的');
 for(const role of ['anon','authenticated'])assert.equal((await f.q("select has_function_privilege($1,'public.papa_game_hint(text,jsonb,uuid,integer,text)','execute') ok",[role]))[0].ok,false,'瀏覽器不能直接扣小魚');
});

// 12.29-BOARD.1 小魚榜名字：預設公開、自己選匿名、還沒開通和歌本是空的主播也寫名字。
test('小魚榜名字預設公開，自己按匿名才遮住；玩家主播同一張、小魚各算各的',async t=>{
 const f=await fixture(t,{names:true});
 await f.q("update papa_v2_entities set data=jsonb_set(data,'{streamers}',(data->'streamers')||$1::jsonb) where kind='meta' and id='1'",
  [JSON.stringify([{id:'new',slug:'new',display_name:'新主播',active:false,trial:true}])]);
 const account=async()=>(await f.q('insert into papa_accounts default values returning id'))[0].id;
 const as=(id,streamer)=>({role:'streamer_admin',account_id:id,streamer_id:streamer});
 const tiny=as(await account(),'tiny'),fresh=as(await account(),'new'),gone=as(await account(),'gone'),p1=f.player(),p2=f.player(f.p2,'P2'),p3=f.player(f.p3,'P3');
 const fish=(kind,id,streamer,amount)=>f.q("insert into papa_game_fish(space_id,owner_kind,account_id,streamer_id,amount,reason) values('space-001',$1,$2,$3,$4,'round')",[kind,id,streamer,amount]);
 await fish('player',f.p1,null,50);await fish('player',f.p2,null,40);await fish('player',f.p3,null,99);
 await fish('streamer',f.manager.account_id,'michelle',45);await fish('streamer',tiny.account_id,'tiny',30);await fish('streamer',fresh.account_id,'new',20);await fish('streamer',gone.account_id,'gone',10);
 // 同一個帳號也有主播身分：小魚和名字的選擇都分開。
 const both=as(f.p1,'papa');await fish('streamer',f.p1,'papa',5);
 const names=async who=>(await f.home(who)).board.map(r=>[r.place,r.kind,r.name,r.fish]);
 const open=[[1,'player','怕怕粉',50],[2,'streamer','米雪',45],[3,'player','阿明',40],[4,'streamer','歌很少',30],[5,'streamer','新主播',20],[6,'streamer','主播',10],[7,'streamer','怕怕',5]];
 for(const who of [p1,p2,f.manager,fresh,both])assert.deepEqual(await names(who),open,'每個人看到的都是同一張，測試玩家不上榜');
 assert.deepEqual((await f.home(p1)).me,{hidden:false,name:'怕怕粉',mask:'怕○○'});
 assert.deepEqual((await f.home(fresh)).me,{hidden:false,name:'新主播',mask:'匿名'});
 assert.deepEqual((await f.home(p3)).me,{hidden:false,name:'',mask:''},'測試玩家沒有這個選擇');
 assert.ok(!(await f.home(p1)).rooms.some(r=>r.id==='new'),'還沒開通的主播不會變成出題的歌本');
 // 玩家按匿名：只有自己那一列變，名次和小魚不變。
 let out=await f.rpc('papa_game_name_set',['space-001',p1,true]);
 assert.deepEqual(out.me,{hidden:true,name:'怕怕粉',mask:'怕○○'});assert.equal(out.wallet.balance,50);
 const masked=open.map(r=>r[2]==='怕怕粉'?[1,'player','怕○○',50]:r);
 assert.deepEqual(await names(p2),masked,'同帳號的主播名字不受影響');assert.deepEqual(await names(p1),masked);
 // 主播按匿名：不露第一個字。
 await f.rpc('papa_game_name_set',['space-001',f.manager,true]);
 assert.deepEqual((await names(p2))[1],[2,'streamer','匿名',45]);
 assert.ok(!JSON.stringify((await f.home(p2)).board).includes('米雪'));
 // 改回公開；重按不會多一筆。
 await f.rpc('papa_game_name_set',['space-001',p1,false]);await f.rpc('papa_game_name_set',['space-001',p1,false]);await f.rpc('papa_game_name_set',['space-001',f.manager,false]);
 assert.deepEqual(await names(p2),open);assert.equal((await f.q('select count(*)::int n from papa_game_names'))[0].n,2);
 await assert.rejects(f.rpc('papa_game_name_set',['space-001',p1,null]),/GAME_INPUT_INVALID/);
 await assert.rejects(f.rpc('papa_game_name_set',['space-001',{...p1,account_id:f.stranger},true]),/GAME_ACTOR_INVALID/);
 for(const role of ['anon','authenticated']){
  assert.equal((await f.q("select has_function_privilege($1,'public.papa_game_name_set(text,jsonb,boolean)','execute') ok",[role]))[0].ok,false);
  assert.equal((await f.q("select has_table_privilege($1,'public.papa_game_names','select') ok",[role]))[0].ok,false);
 }
 // 退回：名字又只露第一個字，選過的紀錄留著。
 await f.db.exec(fs.readFileSync('ops/game-board-names-rollback-20261229.sql','utf8'));
 assert.deepEqual((await names(p2)).slice(0,2),[[1,'player','怕○○',50],[2,'streamer','米雪',45]]);
 assert.equal((await f.q('select count(*)::int n from papa_game_names'))[0].n,2);
});

test('歷史博物館：每款遊戲誰玩完過、幾場、最高分；名字照本人選的，測試玩家不列，紀錄不會變',async t=>{
 const f=await fixture(t,{names:true});await f.db.exec(fs.readFileSync('supabase/migrations/'+MUSEUM,'utf8'));
 const p1=f.player(),p2=f.player(f.p2,'P2'),p3=f.player(f.p3,'P3'),boss=f.manager.account_id;
 const round=(kind,id,streamer,game,score,done=true)=>f.q("insert into papa_game_rounds(space_id,owner_kind,account_id,streamer_id,game,mode,questions,max_score,score,awarded,created_at,finished_at) values('space-001',$1,$2,$3,$4,'',10,140,$5,0,now(),case when $6 then now() end)",[kind,id,streamer,game,score,done]);
 await round('player',f.p1,null,'chain',90);await round('player',f.p1,null,'chain',140);await round('player',f.p2,null,'chain',70);await round('player',f.p3,null,'chain',140);
 await round('streamer',boss,'michelle','chain',100);await round('player',f.p2,null,'mask',null,false);await round('player',f.p2,null,'find',55);
 const before=await f.q('select * from papa_game_rounds order by id');
 const see=who=>f.rpc('papa_game_museum',['space-001',who]);
 const row=(name,kind,rounds,best,me)=>({name,kind,rounds,best,me});
 assert.deepEqual(await see(p1),{games:[
  {game:'chain',total:3,people:[row('怕怕粉','player',2,140,true),row('米雪','streamer',1,100,false),row('阿明','player',1,70,false)]},
  {game:'find',total:1,people:[row('阿明','player',1,55,false)]}]},'沒玩完的不算，測試玩家不列');
 await f.rpc('papa_game_name_set',['space-001',p1,true]);await f.rpc('papa_game_name_set',['space-001',f.manager,true]);
 assert.deepEqual((await see(p2)).games[0].people.map(p=>[p.name,p.me]),[['怕○○',false],['匿名',false],['阿明',true]],'選匿名的在這裡也遮住');
 assert.equal((await see(p3)).games[0].people.some(p=>p.me),false,'測試玩家自己看也不會出現');
 // 人多的時候：每款最多 20 位，自己排在後面也看得到，total 是全部。
 for(let i=0;i<25;i++){const id=(await f.q('insert into papa_accounts default values returning id'))[0].id;for(let n=0;n<3;n++)await round('streamer',id,'tiny','year',100);}
 await round('player',f.p2,null,'year',10);
 const year=(await see(p2)).games.find(g=>g.game==='year');assert.equal(year.total,26);assert.equal(year.people.length,21);assert.equal(year.people.at(-1).me,true);
 assert.equal((await see(p1)).games.find(g=>g.game==='year').people.length,20);
 assert.deepEqual((await f.q('select * from papa_game_rounds order by id')).filter(r=>before.some(b=>b.id===r.id)),before,'只讀，原本的紀錄一筆都沒變');
 await assert.rejects(see({role:'player',account_id:f.p1,player_id:'P2'}),/GAME_ACTOR_INVALID/);
 await f.db.exec('set role anon');await assert.rejects(see(p1),/permission denied/);await f.db.exec('reset role');
 await f.db.exec(fs.readFileSync('ops/game-museum-rollback-20261229.sql','utf8'));await assert.rejects(see(p1),/does not exist/);
});
