// 12.27-BOOK.1 跨主播點歌的「📖 歌本」：真的伺服器程式＋完整資料庫，確認跟他的歌本一樣、選了真的點得到。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {createFullSchemaDb} from './support/full-schema-db.js';
import {loadEdge} from './support/edge-harness.js';
import {empty,mutate,songPlays,songSelection,upgradePlatform} from '../src/core.js';
import {stateEntries} from '../src/state-patch.js';

const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8'),day=n=>new Date(Date.parse('2026-10-01T00:00:00Z')+n*86400000).toISOString();
async function world(t){
 const f=await createFullSchemaDb(t),{q}=f;let s=empty();const run=(type,data)=>s=mutate(s,{type,data},{role:'admin'},'2026-10-28T01:00:00Z');
 run('player',{name:'玩家甲',ids:['a1'],password:'pw-1234',balance:5});run('song',{title:'怕怕的歌',artist:'歌手'});s=upgradePlatform(s);
 const now=new Date().toISOString();s.streamers.push({...s.streamers[0],id:'mi',slug:'mi-room',display_name:'米雪',created_at:now,updated_at:now},{...s.streamers[0],id:'off',slug:'off',display_name:'停用的',active:false,created_at:now,updated_at:now});
 s.streamerSettings.mi=structuredClone(s.streamerSettings.papa);s.streamerSettings.off=structuredClone(s.streamerSettings.papa);
 const base={streamer_id:'mi',cat:'華語',artistType:'女歌手',new:false,murmur:'',lyrics:'',hidden:false,creditCost:1,shortMode:'repeat',pairSongIds:[],playAdjustment:0,tags:[]};let n=0;
 const add=(id,title,extra={})=>s.songs.push({...base,id,songId:id,title,artist:'歌手甲',_order:n,createdAt:day(n),created_at:day(n++),...extra});
 for(let i=0;i<25;i++)add('m'+i,'示範歌'+i,{tags:i%2?['抒情']:['快歌','抒情']});
 add('talk','有碎碎念的歌',{murmur:'這首要先喝口水',playAdjustment:3,tags:['經典'],lyrics:'甲乙丙丁測試用歌詞'});add('half','半首歌',{creditCost:.5,shortMode:'pair',pairSongIds:['half2','secret']});add('half2','另外半首',{creditCost:.5});
 add('secret','隱藏的歌',{hidden:true,tags:['秘密']});add('fresh','新練的歌',{new:true,tags:['抒情']});add('tai','台語的歌',{cat:'台語'});
 await q("insert into papa_space_streamers(space_id,streamer_id) values('space-001','mi'),('space-001','off') on conflict do nothing");
 for(const e of stateEntries(s))await q('insert into papa_v2_entities(kind,id,data) values($1,$2,$3)',[e.kind,e.id,e.data]);
 await q("insert into papa_v2_entities(kind,id,data,space_id) select 'ledger','L1',jsonb_build_object('id','L1','streamer_id','mi','playerId',$1::text,'amount',5,'at',$2::text,'note','存歌'),'space-001'",[s.players[0].playerId,day(1)]);
 const edge=loadEdge(f.db,{adminUser:null}),call=(body,token)=>edge.call({streamer:'mi-room',...body,token}),ok=async(body,token)=>{const r=await call(body,token);assert.equal(r.status,200,body.op+' '+JSON.stringify(r.body).slice(0,300));return r.body;};
 const me=(await ok({op:'login',streamer:'papa',playerId:s.players[0].playerId,password:'pw-1234',loginId:'a1'})).token,book=(body={},token=me)=>ok({op:'playerRoomBook',limit:20,offset:0,q:'',tags:[],...body},token);
 return {...f,s,edge,call,ok,me,book,player:s.players[0].playerId};
}

test('順序、搜尋、標籤跟他的歌本頁是同一套；隱藏的不出現；一批 20 首接得起來',async t=>{
 const w=await world(t),page=async(body,offset)=>(await w.ok({op:'songSearchRoom',sort:'newest',tagMatch:'all',limit:20,offset,q:body.q||'',tags:body.tags||[]},w.me));
 for(const body of [{},{q:'示範歌1'},{q:'歌手甲'},{q:'測試用歌詞'},{q:'台語'},{q:'喝口水'},{tags:['抒情']},{tags:['抒情','快歌']},{tags:['新練']},{q:'示範歌',tags:['快歌']},{q:'沒有這首'}])for(const offset of [0,20]){
  const mine=await w.book({...body,offset}),his=await page(body,offset);assert.deepEqual([mine.rows.map(r=>r.songId),mine.total],[his.songIds,his.total],JSON.stringify([body,offset]));}
 const a=await w.book(),b=await w.book({offset:20});assert.equal(a.total,30);assert.equal(new Set([...a.rows,...b.rows].map(r=>r.songId)).size,30);assert.equal([...a.rows,...b.rows].some(r=>r.songId==='secret'),false);
 assert.deepEqual([(await w.book({q:'測試用歌詞'})).total,(await w.book({q:'喝口水'})).total,(await w.book({q:'沒有這首'})).total],[1,1,0]);
 assert.deepEqual(a.tagOptions,['抒情','快歌','新練','經典'],'常用的在前，隱藏的歌的標籤不算');assert.equal(b.tagOptions,undefined,'往下滑不重複帶標籤');
 assert.ok(JSON.stringify(a).length<9000,'一批要小：'+JSON.stringify(a).length);assert.doesNotMatch(JSON.stringify(a),/lyrics|甲乙丙丁/,'不帶歌詞');
});
test('次數、碎碎念、冠歌、版本都跟歌本頁顯示的一樣',async t=>{
 const w=await world(t),{q,s}=w,row=(id,data)=>q("insert into papa_v2_entities(kind,id,data,space_id) values('queue',$1,$2,'space-001')",[id,{id,streamer_id:'mi',playerId:w.player,kind:'saved',status:'completed',songId:'talk',...data}]);
 const done=[{},{voided_at:day(2)},{test:true},{selfProvided:true},{status:'cancelled'},{songId:'half',items:[{songId:'half',performances:1},{songId:'half2',performances:1}]},{songId:'half2',items:[{songId:'half2',performances:2}]}];await q("alter table papa_v2_entities disable trigger user");for(const [i,d] of done.entries())await row('q'+i,d);
 for(const [id,data] of Object.entries({c1:{songId:'talk',activatedAt:day(1)},c2:{songId:'half',activatedAt:day(1),expiresAt:day(2)},c3:{songId:'half2',activatedAt:'2099-01-01T00:00:00.000Z'},c4:{songId:'fresh'}}))await q("insert into papa_v2_entities(kind,id,data,space_id) values('crowns',$1,$2,'space-001')",[id,{id,streamer_id:'mi',playerId:w.player,...data}]);await q("alter table papa_v2_entities enable trigger user");
 const rows=Object.fromEntries((await w.book()).rows.map(r=>[r.songId,r])),view={songs:s.songs,queue:done.map(d=>({songId:'talk',status:'completed',...d}))};
 for(const id of ['talk','half','half2','fresh'])assert.equal(rows[id].plays,songPlays(view,id),id);assert.deepEqual([rows.talk.plays,rows.half.plays,rows.half2.plays],[4,1,3]);
 assert.equal(rows.talk.murmur,'這首要先喝口水');assert.deepEqual(['talk','half','half2','fresh'].map(id=>rows[id].crown),[true,false,false,false],'過期、還沒生效的不算');assert.deepEqual(rows.fresh.tags,['抒情','新練']);
 assert.deepEqual(rows.half.pairOptions.map(p=>p.songId),['half2'],'隱藏的不能拿來搭配');assert.equal(rows.talk.version,'','沒接共同曲庫就不寫版本');
 // 接到共同曲庫的：歌名、歌手用曲庫的寫法（跟歌本頁一樣）；原版不寫，翻唱、DJ 版才標
 const link=async(song,title,label)=>{const family=(await q('insert into papa_catalog_families(title) values($1) returning id',[title]))[0].id,variant=(await q("insert into papa_catalog_variants(family_id,title,artist,version_label) values($1,$2,'曲庫歌手',$3) returning id",[family,title,label]))[0].id;await q("insert into papa_catalog_song_links(streamer_id,song_id,variant_id,source_hash) select 'mi',id,$2,papa_catalog_source_hash(data) from papa_v2_entities where kind='songs' and id=$1 on conflict(streamer_id,song_id) do update set variant_id=excluded.variant_id,source_hash=excluded.source_hash",[song,variant]);};
 await link('m0','曲庫寫法甲','翻唱');await link('m1','曲庫寫法乙','原版');await link('m2','曲庫寫法丙','');const linked=async title=>{const r=(await w.book({q:title})).rows[0];return [r.songId,r.title,r.artist,r.version];};
 assert.deepEqual([await linked('曲庫寫法甲'),await linked('曲庫寫法乙'),await linked('曲庫寫法丙')],[['m0','曲庫寫法甲','曲庫歌手','翻唱'],['m1','曲庫寫法乙','曲庫歌手',''],['m2','曲庫寫法丙','曲庫歌手','']]);
});
test('選了真的點得到：拿歌本給的資料直接算金額、送出，歌排進那位主播',async t=>{
 const w=await world(t),pick=async q=>(await w.book({q})).rows[0],talk=await pick('有碎碎念的歌'),half=await pick('半首歌'),job=(row,pair)=>({songId:row.songId,expectedSong:songSelection(row),...(pair?{expectedPair:songSelection(pair)}:{}),kind:'saved',selfProvided:false,source:'manual',pairSongId:pair?.songId||'',giftConfirmed:true});
 const revision=async()=>(await w.ok({op:'read',streamer:'papa'},w.me)).state.revision;
 const quote=await w.ok({op:'requestBatchQuote',streamer:'papa',revision:await revision(),jobs:[{streamer:'mi-room',rows:[job(half,half.pairOptions[0])]}]},w.me);assert.equal(quote.results[0].ok,true,JSON.stringify(quote));assert.equal(quote.results[0].quotes[0].creditCost,1);
 const sent=await w.ok({op:'requestsBatch',streamer:'papa',revision:await revision(),operationId:randomUUID(),jobs:[{streamer:'mi-room',rows:[job(talk)]}]},w.me);assert.equal(sent.results[0].ok,true,JSON.stringify(sent));
 assert.deepEqual((await w.q("select data->>'streamer_id' s,data->>'songId' g,data->>'kind' k from papa_v2_entities where kind='queue'")),[{s:'mi',g:'talk',k:'saved'}]);
 await new Promise(r=>setTimeout(r,400)); // 等伺服器背景的通知做完，再關資料庫
});
test('只有登入的玩家看得到；停用的主播、亂填的條件都擋下來；資料庫函式外面碰不到、也不會寫東西',async t=>{
 const w=await world(t),boss=(await w.ok({op:'adminLogin',streamer:'papa',password:'president-secret-2026'})).token,deny=async(body,token,why)=>{const r=await w.call({op:'playerRoomBook',...body},token);assert.notEqual(r.status,200,why+' '+JSON.stringify(r.body).slice(0,200));};
 await deny({},undefined,'沒登入');await deny({},boss,'主播身分');await deny({streamer:'off'},w.me,'停用的主播');await deny({streamer:'nobody'},w.me,'沒有這位');
 for(const body of [{offset:-1},{offset:1.5},{offset:'x'},{offset:10001},{q:'長'.repeat(101)},{q:5},{tags:'抒情'},{tags:[1]},{tags:Array(21).fill('a')}])await deny(body,w.me,JSON.stringify(body).slice(0,40));
 for(const role of ['anon','authenticated']){await w.db.exec('set role '+role);await assert.rejects(w.q("select papa_player_room_book('space-001','mi','{}')"),/permission denied/);await w.db.exec('reset role');}
 assert.equal((await w.q("select provolatile v from pg_proc where proname='papa_player_room_book'"))[0].v,'s');assert.doesNotMatch(read('supabase/migrations/202612270001_player_room_book.sql').replace(/^--.*$/gm,''),/\b(insert|update|delete)\b/i);
});

// 畫面的規矩：這幾條是實際在瀏覽器點過才寫下來的
const app=read('src/app.js'),module=read('src/cross-book.js'),css=read('src/cross-book.css'),line=start=>app.split(/\r?\n/).find(x=>x.startsWith(start));
test('歌本蓋在原本的彈窗上，不重畫表單；彈窗換成別的內容時不會留下空白',()=>{
 assert.match(css,/\.dialog-body:has\(>\.cb\)>:not\(\.cb\)\{display:none!important\}/,'用歌本在不在來決定要不要藏，不靠會殘留的記號');assert.doesNotMatch(module,/dialog\.classList|innerHTML=''.*dialog/);
 assert.match(module,/addEventListener\('cancel',view\.onCancel\)/);assert.match(module,/e\.preventDefault\(\);close\(\);/,'Esc 和返回鍵只退回上一頁');
 assert.match(module,/if\(!e\.isComposing&&!isComposing\(input\)\)search\(\)/,'注音打到一半不搜');
});
test('選好的歌：取消勾選、清掉、重新打開都要一起忘掉；帶進統一提歌的是選主播那頁記住的歌',()=>{
 for(const [where,why] of [[line('async function openCrossStreamers('),'重新打開'],[app.slice(app.indexOf("case 'crossClear':"),app.indexOf("case 'crossBook':")),'取消選取']])assert.match(where,/crossView\.picks\.clear\(\)/,why);
 assert.match(app,/crossView\.selected\.delete\(id\);crossView\.picks\.delete\(id\);/,'取消勾選');assert.match(app,/chosen:crossView\.picks\.get\(r\.streamerId\)\|\|null/);
 assert.match(app,/canPick:room\.status!=='paused'/,'暫停點歌的只能看');assert.doesNotMatch(app+read('src/slim-dialog.css'),/crossAvatar|cr-av/,'圓圈字拿掉');
});
test('更新日誌和教學都有寫；日誌只給玩家看，靈感是小白',async()=>{
 const {WHATS_NEW}=await import('../src/whats-new-data.js'),note=WHATS_NEW.find(n=>n.id==='2026-12-27-cross-book-player');assert.equal(note.aud,'player');assert.equal(note.parts.length,1);assert.deepEqual(note.parts[0].by,{role:'玩家',name:'小白'});
 const guide=JSON.parse(read('src/tutorials/P11.json'));assert.deepEqual(guide.steps.map(s=>s.id),['entry','list','book']);for(const s of guide.steps)assert.ok(fs.existsSync(new URL('../src/tutorials/'+s.image,import.meta.url)),s.image);
});
