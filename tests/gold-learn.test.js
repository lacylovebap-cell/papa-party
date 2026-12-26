// 12.26-GOLD.1 金牌綁學歌：一面金牌學一首歌，歌本、待練區、許願池三個地方一起記。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as core from '../src/core.js';
import {goldCount,goldView} from '../src/gold-learn.js';
import {createGoldSong,goldNote} from '../src/gold-song.js';
import {createPracticeZone,practiceStage} from '../src/practice-zone.js';
import {scopedRoomMutationAction,scopedOperationalAction,stateChanges} from '../src/state-patch.js';
import {authorizeManagerOperation} from '../src/access-policy.js';
import {managerPermissionRequirement} from '../src/management-permissions.js';
import {deriveNotices} from '../src/notification-rules.js';
const admin={role:'admin'},T='2026-12-26T12:00:00.000Z';
function setup(){
 let s=core.upgradePlatform(core.empty());
 const run=(type,data,t=T)=>(s=core.mutate(s,{streamer:'papa',type,data},admin,t));
 for(const name of ['紫雲','小明'])run('player',{name});const [A,B]=s.players.map(p=>p.playerId);
 run('ledger',{playerId:A,amount:10,note:'🏅 金牌歌單',gold:true,at:'2026-12-20T12:00:00.000Z'});run('ledger',{playerId:A,amount:30,note:'三面',gold:true,at:'2026-11-20T12:00:00.000Z'});run('ledger',{playerId:B,amount:8,note:'8 首',gold:true,at:'2026-10-20T12:00:00.000Z'});run('ledger',{playerId:B,amount:10,note:'一般'});
 run('song',{title:'會唱的歌',artist:'甲'});
 for(const [title,artist] of [['許願歌','乙'],['另一首','丙']])s=core.mutate(s,{streamer:'papa',type:'wish',data:{title,artist}},{role:'player',playerId:A},T);
 const room=()=>core.scopeState(s,'papa'),ids=s.ledger.map(l=>l.id);
 return {run,A,B,ten:ids[0],thirty:ids[1],eight:ids[2],plain:ids[3],room,get s(){return s;},set s(v){s=v;},zone:()=>room().settings.practiceZone||[],wish:title=>room().wishes.find(w=>w.title===title),row:id=>room().ledger.find(l=>l.id===id),
  medals:()=>goldView(room()).medals().map(m=>[m.l.amount,m.n,m.slot?.link.title||'',m.slot?.state||(m.was?'was '+m.was.link.title:'')])};
}

test('一筆存歌是幾面金牌：10 首一面，8、9、11 首也算一面，20、30 首是 2、3 面',()=>{
 const n=(amount,x={})=>goldCount({gold:true,amount,...x});
 assert.deepEqual([8,9,10,11,15,19,20,29,30].map(a=>n(a)),[1,1,1,1,1,1,2,2,3]);
 assert.deepEqual([n(10,{gold:false}),n(10,{voided_at:T}),n(-10),n(0),goldCount(null)],[0,0,0,0,0]);
});

test('許願池：綁好就匯入待練區、許願改成學習中，三邊都寫得到',()=>{
 const x=setup();x.run('goldSong',{ledgerId:x.ten,wishId:x.wish('許願歌').id});
 const w=x.wish('許願歌'),z=x.zone()[0],link=x.row(x.ten).learn[0];
 assert.equal(w.status,'學習中');assert.equal(w.gold.ledgerId,x.ten);assert.ok(w.events.some(e=>e.to==='學習中'));
 assert.equal(z.id,('w'+w.id).slice(0,40));assert.equal(z.title,'許願歌');assert.equal(z.stage,'want');assert.equal(z.note,'許願：紫雲');
 assert.deepEqual([link.title,link.artist,link.practiceId,link.wishId,link.songId],['許願歌','乙',z.id,w.id,undefined]);
 assert.equal(x.row(x.ten).amount,10,'10 首存歌照樣在');assert.equal(core.balance(x.room(),x.A),40);
});

test('待練區：還沒學的歌直接新增並綁好；共同曲庫挑的會記住是哪個版本',()=>{
 const x=setup(),variantId='11111111-2222-4333-8444-555555555555';
 x.run('goldSong',{ledgerId:x.thirty,title:' 新歌 ',artist:' 丁 '});x.run('goldSong',{ledgerId:x.thirty,title:'曲庫的歌',artist:'戊',variantId,lang:'台語'});
 const [b,a]=x.zone();assert.deepEqual([a.title,a.artist,a.source,a.stage],['新歌','丁','manual','want']);assert.deepEqual([b.title,b.source,b.variantId,b.lang],['曲庫的歌','catalog',variantId,'台語']);
 x.run('settings',{practiceZone:[{id:'pz1',title:'早就在練',artist:'己',stage:'sing'},...x.zone()]});x.run('goldSong',{ledgerId:x.thirty,practiceId:'pz1'});
 assert.equal(x.zone().length,3,'已經在待練區的不重複新增');assert.deepEqual(x.medals().filter(m=>m[0]===30).map(m=>m[2]),['新歌','曲庫的歌','早就在練']);
 assert.throws(()=>x.run('goldSong',{ledgerId:x.ten,title:'沒寫歌手',artist:' '}),/請填歌名與歌手/);
});

test('歌本：已經會的歌綁了就算學會，不放進待練區；打字打到歌本已經有的也一樣',()=>{
 const x=setup(),songId=x.room().songs[0].songId;x.run('goldSong',{ledgerId:x.ten,songId});
 assert.equal(x.zone().length,0);assert.deepEqual(x.medals()[0],[10,1,'會唱的歌','done']);
 const y=setup();y.run('goldSong',{ledgerId:y.eight,title:'會唱的歌',artist:'甲'});assert.equal(y.zone().length,0);assert.equal(y.row(y.eight).learn[0].songId,y.room().songs[0].songId);assert.deepEqual(y.medals().at(-1),[8,1,'會唱的歌','done']);
});

test('一面金牌只學一首，一首歌也只配一面',()=>{
 const x=setup();x.run('goldSong',{ledgerId:x.ten,title:'甲歌',artist:'甲'});
 assert.throws(()=>x.run('goldSong',{ledgerId:x.ten,title:'乙歌',artist:'乙'}),/已經配給《甲歌》了，一面金牌只能學一首/);
 assert.throws(()=>x.run('goldSong',{ledgerId:x.eight,title:'甲 歌',artist:'甲'}),/《甲 歌》已經綁了紫雲 12\/20 的金牌/);
 assert.throws(()=>x.run('goldSong',{ledgerId:x.plain,title:'乙歌',artist:'乙'}),/沒有標成金牌/);
 assert.throws(()=>x.run('goldSong',{ledgerId:x.eight,wishId:x.wish('許願歌').id}),/不是這位玩家的/);
 for(const title of ['一','二','三'])x.run('goldSong',{ledgerId:x.thirty,title,artist:'丁'});assert.throws(()=>x.run('goldSong',{ledgerId:x.thirty,title:'四',artist:'丁'}),/只能學一首/);
 assert.deepEqual(x.medals().filter(m=>m[0]===30).map(m=>[m[1],m[2]]),[[1,'一'],[2,'二'],[3,'三']]);
});

test('同一位玩家許過同一首：從待練區綁也會連到他的許願',()=>{
 const x=setup();x.run('settings',{practiceZone:[{id:'pz1',title:'許願歌',artist:'乙',stage:'listen'}]});x.run('goldSong',{ledgerId:x.ten,practiceId:'pz1'});
 assert.equal(x.wish('許願歌').gold.ledgerId,x.ten);assert.equal(x.wish('許願歌').status,'學習中');assert.equal(x.zone().length,1);
 const y=setup();y.run('settings',{practiceZone:[{id:'pz1',title:'許願歌',artist:'乙'}]});y.run('goldSong',{ledgerId:y.eight,practiceId:'pz1'});assert.equal(y.wish('許願歌').gold,undefined,'別人的許願不會被連走');
});

test('待練區學會、移回、刪掉，金牌都跟著變；刪掉後那面可以拿去學別首',()=>{
 const x=setup();x.run('goldSong',{ledgerId:x.ten,title:'甲歌',artist:'甲'});const state=()=>goldView(x.room()).medals()[0];
 assert.deepEqual([state().slot.state,state().slot.stage],['doing','want']);
 x.run('settings',{practiceZone:x.zone().map(z=>({...z,stage:'sing'}))});assert.equal(state().slot.stage,'sing');
 x.run('settings',{practiceZone:x.zone().map(z=>({...z,learnedAt:'2026-12-25T01:00:00.000Z'}))});assert.deepEqual([state().slot.state,state().slot.at],['done','2026-12-25T01:00:00.000Z']);
 x.run('settings',{practiceZone:x.zone().map(({learnedAt,...z})=>z)});assert.equal(state().slot.state,'doing');
 x.run('settings',{practiceZone:[]});assert.equal(state().slot,null);assert.equal(state().was.link.title,'甲歌');
 x.run('goldSong',{ledgerId:x.ten,title:'換這首',artist:'乙'});assert.deepEqual(x.row(x.ten).learn.map(l=>l.title),['換這首'],'原本那首不再留著');
});

test('換一首、解除：原本的歌留在待練區，許願的金牌標記拿掉',()=>{
 const x=setup();x.run('goldSong',{ledgerId:x.ten,wishId:x.wish('許願歌').id});const linkId=x.row(x.ten).learn[0].id;
 x.run('goldSong',{ledgerId:x.ten,linkId,title:'改學這首',artist:'庚'});assert.deepEqual(x.medals()[0],[10,1,'改學這首','doing']);assert.equal(x.wish('許願歌').gold,undefined);assert.equal(x.zone().length,2);
 assert.throws(()=>x.run('goldSong',{ledgerId:x.ten,linkId,title:'又換',artist:'庚'}),/剛剛改過了/);
 x.run('goldSong',{ledgerId:x.ten,linkId:x.row(x.ten).learn[0].id,remove:true});assert.equal(x.row(x.ten).learn,undefined);assert.equal(x.zone().length,2);
 assert.throws(()=>x.run('goldSong',{ledgerId:x.ten,remove:true}),/請選要解除哪一首/);
});

test('改存歌紀錄：改首數整個跟過去；不夠分會擋；取消金牌或撤銷就放開',()=>{
 const x=setup();x.run('goldSong',{ledgerId:x.thirty,title:'一',artist:'丁'});x.run('goldSong',{ledgerId:x.thirty,wishId:x.wish('許願歌').id});
 assert.throws(()=>x.run('ledger',{...x.row(x.thirty),amount:10}),/已經綁了 2 首歌，金牌不能少於 2 面/);
 x.run('ledger',{...x.row(x.thirty),amount:20});const now=x.room().ledger.find(l=>l.correction_of===x.thirty);
 assert.deepEqual(now.learn.map(l=>l.title),['一','許願歌']);assert.equal(x.row(x.thirty).learn,undefined);assert.equal(x.wish('許願歌').gold.ledgerId,now.id);
 x.run('ledger',{...now,note:'只改備註'});assert.equal(x.row(now.id).learn.length,2);
 x.run('ledger',{...x.row(now.id),gold:false});assert.equal(x.row(now.id).learn,undefined);assert.equal(x.wish('許願歌').gold,undefined);
 const y=setup();y.run('goldSong',{ledgerId:y.ten,wishId:y.wish('許願歌').id});y.run('ledger',{id:y.ten,playerId:y.A,remove:true});assert.equal(y.wish('許願歌').gold,undefined);assert.ok(!y.medals().some(m=>m[2]));assert.equal(y.zone().length,1,'歌還在待練區');
});

test('以前一次輸入一大筆的：寫裡面有幾面金牌，首數不變；面數可以比 10 首一面算的多',()=>{
 const x=setup();x.run('ledger',{playerId:x.B,amount:41,note:'手動存歌',openingBalance:true,at:'2026-09-27T16:12:00.000Z'});const id=x.s.ledger.at(-1).id,balance=core.balance(x.room(),x.B),row=()=>x.row(id);
 x.run('ledger',{...row(),gold:true,goldCount:'6'});assert.deepEqual([row().amount,row().goldCount,goldCount(row()),core.balance(x.room(),x.B)],[41,6,6,balance]);assert.equal(x.s.ledger.length,5,'沒有多一筆紀錄');
 for(const title of ['一','二','三','四','五','六'])x.run('goldSong',{ledgerId:id,title,artist:'甲'});assert.throws(()=>x.run('goldSong',{ledgerId:id,title:'七',artist:'甲'}),/只能學一首/);
 assert.throws(()=>x.run('ledger',{...row(),goldCount:5}),/金牌不能少於 6 面/);
 const y=setup();y.run('ledger',{...y.row(y.thirty),goldCount:3});assert.equal(y.row(y.thirty).goldCount,undefined,'跟算出來的一樣就不另外記');y.run('ledger',{...y.row(y.thirty),goldCount:2});assert.equal(goldCount(y.row(y.thirty)),2);
 const {goldCount:_,...old}=y.row(y.thirty);y.run('ledger',{...old,note:'還開著舊頁面的人改備註'});assert.equal(y.row(y.thirty).goldCount,2,'舊頁面不會送這格，保留原本的');
 y.run('ledger',{...y.row(y.thirty),amount:40});assert.equal(y.room().ledger.find(l=>l.correction_of===y.thirty).goldCount,2,'改首數一起帶過去');
 for(const bad of [0,-1,1.5,100,'x'])assert.throws(()=>y.run('ledger',{...y.row(y.ten),goldCount:bad}),/1 到 99 面/);
 y.run('ledger',{...y.row(y.ten),goldCount:4});y.run('ledger',{...y.row(y.ten),gold:false});assert.equal(y.row(y.ten).goldCount,undefined);
 const z=setup();z.run('ledger',{playerId:z.A,amount:87,gold:true,goldCount:5});assert.equal(goldCount(z.s.ledger.at(-1)),5);
});

test('還開著舊頁面的人在許願池附金牌：一樣記到那面金牌上，不動待練區；改成暫不學就空出來',()=>{
 const x=setup(),id=x.wish('許願歌').id;x.run('wishAdmin',{id,status:'收到',gold:x.ten});
 assert.equal(x.row(x.ten).learn[0].wishId,id);assert.equal(x.wish('許願歌').status,'收到');assert.equal(x.zone().length,0);assert.deepEqual(x.medals()[0],[10,1,'許願歌','doing']);
 assert.throws(()=>x.run('wishAdmin',{id:x.wish('另一首').id,status:'收到',gold:x.ten}),/已經配給/);
 x.run('wishAdmin',{id,status:'暫不學'});assert.deepEqual(x.medals()[0],[10,1,'','was 許願歌']);x.run('wishAdmin',{id,status:'考慮中'});assert.equal(x.medals()[0][2],'許願歌','改回來就又連上');
 x.run('wishAdmin',{id,status:'暫不學'});x.run('wishAdmin',{id:x.wish('另一首').id,status:'收到',gold:x.ten});assert.equal(x.wish('許願歌').gold,undefined,'換給別首時，原本的標記一起拿掉');
 x.run('wishAdmin',{id:x.wish('另一首').id,status:'收到',gold:null});assert.equal(x.row(x.ten).learn,undefined);
 // 12/24 到上線前標過、還沒寫進存歌的，也看得到。
 const y=setup(),w=y.s.wishes[0];w.gold={ledgerId:y.ten,at:T,receivedAt:T,amount:10};assert.deepEqual(y.medals()[0],[10,1,'許願歌','doing']);
});

test('誰能改、會存到哪裡：主播自己能綁，玩家不行；玩家看不到綁了哪首',()=>{
 const action={type:'goldSong',data:{}};assert.equal(scopedRoomMutationAction(action),true);assert.equal(scopedOperationalAction(action),false);assert.equal(managerPermissionRequirement({op:'mutate',action}),'all');
 authorizeManagerOperation({role:'streamer_admin',streamer_id:'papa'},{op:'mutate',action},'papa');assert.throws(()=>authorizeManagerOperation({role:'streamer_admin',streamer_id:'other'},{op:'mutate',action},'papa'),/只能管理自己/);
 const x=setup(),before=x.s;assert.throws(()=>core.mutate(before,{streamer:'papa',type:'goldSong',data:{ledgerId:x.ten,title:'a',artist:'b'}},{role:'player',playerId:x.A},T),/請先登入管理/);
 x.run('goldSong',{ledgerId:x.ten,wishId:x.wish('許願歌').id});const mine=core.publicView(x.s,{role:'player',playerId:x.A},T,'papa');
 assert.ok(mine.ledger.some(l=>l.id===x.ten));assert.ok(!mine.ledger.some(l=>'learn' in l));assert.ok(core.publicView(x.s,admin,T,'papa').ledger.find(l=>l.id===x.ten).learn);
 const kinds=[...new Set(stateChanges(before,x.s).changes.map(c=>c.kind))].sort();assert.deepEqual(kinds,['ledger','meta','settings','wishes']);
 const notes=deriveNotices(before,x.s,{streamer_id:'papa',role:'streamer_admin',action:'goldSong'},T);assert.deepEqual(notes.map(n=>[n.type,n.recipient]),[['wish',x.A]],'只通知許願改成學習中，不會跳存歌異動');
 // 許願池舊的「附金牌」走一般存檔，只能動存歌和許願。
 const y=setup(),old=y.s;y.run('wishAdmin',{id:y.wish('許願歌').id,status:'收到',gold:y.ten});assert.deepEqual([...new Set(stateChanges(old,y.s).changes.map(c=>c.kind))].filter(k=>!['meta','settings'].includes(k)).sort(),['ledger','wishes']);assert.deepEqual(y.s.streamerSettings,old.streamerSettings);
});

const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function screen(state){
 const pages={},document={addEventListener(){},querySelector:()=>({}),head:{append(){}},createElement:()=>({}),defaultView:{}};
 return createGoldSong({document,h,modal(){},toast(){},getState:()=>state,dispatch:async()=>{},render(){},playerName:id=>state.players.find(p=>p.playerId===id)?.name||'玩家',findPlayers:q=>state.players.filter(p=>p.name.includes(q)).map(p=>p.playerId),
  paginate:(rows,key)=>({rows:rows.slice(0,10),nav:'<nav>'+(pages[key]||1)+'</nav>'}),stamp:t=>Date.parse(t)||0,now:()=>Date.parse(T),ledgerActions:l=>'<button data-act="editLedger" data-id="'+l.id+'">編輯</button>',months:()=>'<div class="ledger-gold-months"></div>'});
}
const count=(html,re)=>(html.match(re)||[]).length;
test('金牌清單：未綁定、已綁定、全部各幾面；沒綁的有「綁定」，搜尋玩家或歌名',()=>{
 const x=setup();x.run('goldSong',{ledgerId:x.ten,wishId:x.wish('許願歌').id});const state=x.room(),ui=screen(state),html=ui.list(state.ledger);
 assert.deepEqual([...html.matchAll(/data-gs="tab" data-id="(\w+)" aria-pressed="(\w+)"><b>(\d+)<\/b><span>([^<]+)/g)].map(m=>m.slice(1)),[['free','true','4','未綁定歌曲'],['used','false','1','已綁定歌曲'],['all','false','5','全部']]);
 assert.equal(count(html,/data-gs="bind"/g),4,'三面的那筆拆成三列');assert.match(html,/存 30 首（第 2 面，共 3 面） · 三面/);assert.match(ui.list([{...state.ledger[0],learn:undefined,amount:41,goldCount:6,openingBalance:true,note:'手動存歌'}]),/存 41 首（第 6 面，共 6 面） · 以前就有的存歌/);assert.doesNotMatch(html,/許願歌/);assert.doesNotMatch(html,/金牌歌單/,'快捷自動帶的字不重複寫');
 assert.match(ui.list(state.ledger,'小明'),/<b>1<\/b><span>未綁定歌曲/);assert.match(ui.list(state.ledger,'許願'),/<b>1<\/b><span>已綁定歌曲/);assert.match(ui.list(state.ledger,'沒這個人'),/找不到符合的金牌/);
 assert.match(ui.songTag(state.ledger.find(l=>l.id===x.ten)),/學《許願歌》/);assert.equal(ui.songTag(state.ledger.find(l=>l.id===x.plain)),'');
 assert.match(ui.medalTag(x.zone()[0]),/🥇 紫雲 12\/20/);assert.match(ui.medalTag({id:'zz',title:'別首',artist:'x'}),/is-empty[^>]+>🥇 綁金牌/);
});
test('歌本或待練區改過歌名，金牌清單跟著寫新的名字',()=>{
 const x=setup();x.run('goldSong',{ledgerId:x.ten,songId:x.room().songs[0].songId});x.run('goldSong',{ledgerId:x.eight,title:'練練看',artist:'乙'});
 const state=x.room();state.songs[0].title='正確歌名';state.settings.practiceZone[0].title='練練看（改）';const ui=screen(state);
 assert.match(ui.songTag(state.ledger.find(l=>l.id===x.ten)),/學《正確歌名》/);assert.match(ui.songTag(state.ledger.find(l=>l.id===x.eight)),/學《練練看（改）》/);assert.match(ui.list(state.ledger,'正確歌名'),/<b>1<\/b><span>已綁定歌曲/);
});
test('名字和歌名有特殊符號不會變成程式碼',()=>{
 const x=setup();x.s.players[0].name='<img src=x>';x.run('goldSong',{ledgerId:x.ten,title:'<b>歌</b>',artist:'"手"'});const state=x.room(),ui=screen(state);
 assert.doesNotMatch(ui.list(state.ledger)+ui.songTag(state.ledger[0])+ui.medalTag(x.zone()[0]),/<img|<b>歌/);
});
test('備註只留自己打的字',()=>{
 assert.deepEqual(['🏅 金牌歌單','🏅 金牌歌單 兩支加特林😎','🏅 金牌歌單22-23之間開到','手動存歌','是金牌!!點亮了熊貓','金牌',''].map(note=>goldNote({note})),['','兩支加特林😎','22-23之間開到','','是金牌!!點亮了熊貓','','']);
});
test('待練區卡片放得下金牌標籤；學會後會叫許願那邊一起更新',()=>{
 const items=[{id:'1',title:'a',artist:'x',addedAt:T},{id:'2',title:'b',artist:'x',learnedAt:T}],z=createPracticeZone({h,modal(){},field:()=>'',select:()=>'',area:()=>'',toast(){},render(){},getItems:()=>items,medalTag:it=>'<i data-tag="'+it.id+'"></i>'});
 assert.match(z.html(),/data-tag="1"/);assert.deepEqual([practiceStage({stage:'ready'}),practiceStage({stage:'listen'}),practiceStage(null)],['練唱中','聽熟中','想學']);
 const src=fs.readFileSync(new URL('../src/practice-zone.js',import.meta.url),'utf8');assert.equal(count(src,/await afterLearned\(it\)/g),2,'按已學會、直接上架都會通知');
});
