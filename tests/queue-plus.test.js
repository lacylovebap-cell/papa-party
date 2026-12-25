// 12.25：提1／提滿、一次加好幾首待播、玩家最愛歌曲、排隊中浮窗。
import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,mutate,publicView,savedQuota,quotaHoldLeft,upgradePlatform,matchesSong} from '../src/core.js';
import {ownBarRows,ownBarHtml,ownRowStage,rollOwnBar} from '../src/own-bar.js';
import {createPlayerLoves,createLovesPanel,loveMatches,validFavIds,PLAYER_FAV_MAX} from '../src/player-loves.js';
import {queueAddPayload,queueAddInsert,QUEUE_ADD_MAX} from '../src/queue-add.js';
import {authorizeManagerOperation} from '../src/access-policy.js';
import {managerPermissionRequirement} from '../src/management-permissions.js';
import {scopedOperationalAction,scopedRoomMutationAction} from '../src/state-patch.js';
import {createRoomDraft,recordRoomDraftAction} from '../src/room-draft.js';

const T=m=>'2026-12-25T12:'+String(m).padStart(2,'0')+':00.000Z',admin={role:'admin'};
function room(limit=2){
 let s=empty();const run=(type,data,at=T(0),actor=admin)=>s=mutate(s,{type,data},actor,at);
 for(const name of ['小晴','阿澤','橘子'])run('player',{name,ids:[name],balance:5});
 for(const title of ['甲','乙','丙'])run('song',{title,artist:'歌手'});
 run('song',{title:'半首',artist:'歌手',creditCost:0.5});
 run('settings',{hourlyLimit:limit});
 const p=i=>s.players[i].playerId,song=i=>s.songs[i].songId;
 return {run,p,song,get s(){return s;},ask:(i,at,n=0)=>run('request',{songId:song(n),kind:'saved'},at,{role:'player',playerId:p(i)}),proxy:(i,at,n=0,extra={})=>run('onBehalf',{playerId:p(i),songId:song(n),kind:'saved',giftConfirmed:true,...extra},at),scoped:at=>{const v=publicView(s,admin,at);return v;}};
}
const view=(r,i,at)=>publicView(r.s,{role:'player',playerId:r.p(i)},at);

test('提1 占住 1 首：玩家看到少一首，剩下的還能提，再提就滿',()=>{
 const r=room();r.run('quotaHold',{mode:'one'},T(5));
 let v=view(r,0,T(6));assert.equal(v.hourlyPersonal.commonRemaining,1);assert.equal(v.hourlyReserved,1);
 assert.equal(Object.hasOwn(v.settings,'quotaHold'),false,'玩家端拿不到設定本身');
 r.ask(0,T(7));v=view(r,1,T(8));assert.equal(v.hourlyPersonal.commonRemaining,0);
 assert.throws(()=>r.ask(1,T(9)),/本小時剩餘提歌額度不足/);
});
test('提滿：整個小時擋住；補登後自動抵掉，不會多占；玩家自己提的不會抵',()=>{
 const r=room();r.run('quotaHold',{mode:'full'},T(5));assert.throws(()=>r.ask(0,T(6)),/提歌額度不足/);
 r.proxy(0,T(10));let q=savedQuota(r.scoped(T(11)),T(11));assert.deepEqual([q.reserved,q.commonRemaining],[2,0]);assert.equal(quotaHoldLeft(r.scoped(T(11)),T(11)).units,1);
 r.proxy(1,T(12));q=savedQuota(r.scoped(T(13)),T(13));assert.deepEqual([q.reserved,q.commonRemaining],[2,0]);assert.equal(quotaHoldLeft(r.scoped(T(13)),T(13)).units,0);
 const s=room();s.run('quotaHold',{mode:'one'},T(5));s.ask(0,T(6));assert.equal(quotaHoldLeft(s.scoped(T(7)),T(7)).units,1,'玩家自己提的是另外一首');
});
test('按下之前就登記的代播不抵；補登取消後占位會回來；再按一次就取消占位',()=>{
 const r=room(3);r.proxy(0,T(1));r.run('quotaHold',{mode:'one'},T(5));assert.equal(savedQuota(r.scoped(T(6)),T(6)).commonRemaining,1);
 r.proxy(1,T(7));assert.equal(quotaHoldLeft(r.scoped(T(8)),T(8)).units,0);
 r.run('queue',{id:r.s.queue.at(-1).id,operation:'cancel'},T(9));assert.equal(quotaHoldLeft(r.scoped(T(9)),T(9)).units,1);
 r.run('quotaHold',{mode:'off'},T(10));assert.equal(savedQuota(r.scoped(T(10)),T(10)).commonRemaining,2);
 assert.equal(Object.hasOwn(r.s.streamerSettings.papa,'quotaHold'),false);
});
test('過了整點就失效；補登上一小時的歌不影響這小時的占位',()=>{
 const r=room();r.run('quotaHold',{mode:'full'},T(50));const next='2026-12-25T13:01:00.000Z';
 assert.equal(quotaHoldLeft(r.scoped(next),next).units,0);assert.equal(view(r,0,next).hourlyPersonal.commonRemaining,2);
 r.run('quotaHold',{mode:'one'},next);r.proxy(0,'2026-12-25T13:02:00.000Z',0,{at:T(55)});assert.equal(quotaHoldLeft(r.scoped('2026-12-25T13:03:00.000Z'),'2026-12-25T13:03:00.000Z').units,1);
});
test('專屬提歌權的人在提滿時只能多用自己的專屬額度一次',()=>{
 const r=room();r.run('extraQuota',{player_id:r.p(0),extra_quota:1,enabled:true});r.run('quotaHold',{mode:'full'},T(5));
 r.ask(0,T(6));assert.throws(()=>r.ask(0,T(7),1),/提歌額度不足/);
});
test('提1／提滿的權限與資料檢查：玩家不能按、滿了不能再占、設定頁不能偷改',()=>{
 const r=room(1);assert.throws(()=>r.run('quotaHold',{mode:'one'},T(5),{role:'player',playerId:r.p(0)}),/請先登入管理/);
 assert.throws(()=>r.run('quotaHold',{mode:'two'},T(5)),/占位資料不正確/);assert.throws(()=>r.run('quotaHold',{mode:'one',at:'x'},T(5)),/占位資料不正確/);
 r.ask(0,T(6));assert.throws(()=>r.run('quotaHold',{mode:'one'},T(7)),/已經提滿了/);
 r.run('settings',{status:'忙碌中',quotaHold:{at:'壞資料',units:99}},T(8));assert.equal(Object.hasOwn(r.s.streamerSettings.papa,'quotaHold'),false);
 const h=room();h.run('quotaHold',{mode:'one'},T(5));h.run('settings',{status:'忙碌中'},T(6));assert.equal(quotaHoldLeft(h.scoped(T(6)),T(6)).units,1,'改狀態不會把占位弄丟');
});
test('只影響按的那位主播',()=>{
 const r=room();r.run('streamer',{slug:'mi',display_name:'米雪'});r.run('quotaHold',{mode:'full'},T(5));
 const other=publicView(r.s,{role:'player',playerId:r.p(0)},T(6),'mi');assert.equal(other.hourlyPersonal.commonRemaining,2);
});

test('一次加好幾首：不同玩家同一批送出，每一首照原本代播規則記',()=>{
 const r=room();const before=r.s.revision;
 r.run('onBehalfBatch',{rows:[{playerId:r.p(0),songId:r.song(0),kind:'saved',giftConfirmed:true},{playerId:r.p(0),songId:r.song(1),kind:'live',giftConfirmed:true,note:'備註'},{playerId:r.p(1),songId:r.song(2),kind:'saved',giftConfirmed:true,completed:true}]},T(5));
 assert.deepEqual(r.s.queue.map(q=>[r.s.players.findIndex(p=>p.playerId===q.playerId),q.title,q.kind,q.status]),[[0,'甲','saved','waiting'],[0,'乙','live','pending'],[1,'丙','saved','completed']]);
 assert.equal(r.s.queue[1].note,'備註');assert.equal(r.s.revision,before+1);assert.equal(r.s.ledger.filter(l=>l.queueId===r.s.queue[2].id&&l.amount===-1).length,1);
 assert.ok(r.s.queue.every(q=>Object.hasOwn(q,'recordedAt')&&q.created_at===T(5)));
});
test('整批其中一首不行就全部不加，並說是第幾首',()=>{
 const r=room();r.run('ledger',{playerId:r.p(0),amount:-4,note:'剩一首'});const n=r.s.queue.length;
 assert.throws(()=>r.run('onBehalfBatch',{rows:[0,1].map(i=>({playerId:r.p(0),songId:r.song(i),kind:'saved',giftConfirmed:true}))},T(5)),/第 2 首《乙》：存歌袋空空/);
 assert.equal(r.s.queue.length,n);
 assert.throws(()=>r.run('onBehalfBatch',{rows:[]},T(5)),/1 到 20 首/);
 assert.throws(()=>r.run('onBehalfBatch',{rows:Array.from({length:21},()=>({playerId:r.p(0),songId:r.song(0),kind:'live',giftConfirmed:true}))},T(5)),/1 到 20 首/);
 assert.throws(()=>r.run('onBehalfBatch',{rows:[{}]},T(5),{role:'player',playerId:r.p(0)}),/請先登入管理/);
});
test('補登一批提歌會依序抵掉占位',()=>{
 const r=room();r.run('quotaHold',{mode:'full'},T(5));
 r.run('onBehalfBatch',{rows:[0,1].map(i=>({playerId:r.p(i),songId:r.song(i),kind:'saved',giftConfirmed:true}))},T(9));
 const q=savedQuota(r.scoped(T(10)),T(10));assert.deepEqual([q.reserved,q.commonRemaining,quotaHoldLeft(r.scoped(T(10)),T(10)).units],[2,0,0]);
});
test('新動作只有主播和總裁能用，歸在待播授權；草稿不能放占位',()=>{
 const who={role:'streamer_admin',streamer_id:'papa'};
 for(const type of ['onBehalfBatch','quotaHold']){assert.doesNotThrow(()=>authorizeManagerOperation(who,{op:'mutate',action:{type}},'papa'));assert.equal(managerPermissionRequirement({op:'mutate',action:{type}}),'queue');}
 for(const op of ['playerLoves','playerFavSet','playerFavOrder'])assert.equal(managerPermissionRequirement({op}),'queue');
 assert.equal(scopedOperationalAction({type:'onBehalfBatch'}),true);assert.equal(scopedOperationalAction({type:'quotaHold'}),false);assert.equal(scopedRoomMutationAction({type:'quotaHold'}),true);
 const state=upgradePlatform(room().s),journal=createRoomDraft(state,'papa');assert.throws(()=>recordRoomDraftAction(state,journal,{type:'quotaHold',data:{mode:'one'}},admin,T(1)),/不能放入草稿/);
});

test('送出內容跟原本單首代播一樣，空白時間就是當下',()=>{
 const isoInput=v=>v?new Date(v+':00+08:00').toISOString():'';
 assert.deepEqual(queueAddPayload({playerId:'p',songId:'s',kind:'saved',at:'',note:''},{venue:'',isoInput}),{playerId:'p',songId:'s',kind:'saved',pairSongId:'',at:'',note:'',selfProvided:false,source:'manual',completed:false,giftConfirmed:true});
 const full=queueAddPayload({playerId:'p',songId:'s',kind:'live',pairSongId:'x',selfProvided:true,source:'proxy_draw',at:'2026-12-25T20:15',note:'n',completed:true},{venue:'radio',isoInput});
 assert.deepEqual([full.venue,full.at,full.source,full.selfProvided,full.completed,full.pairSongId],['radio','2026-12-25T12:15:00.000Z','proxy_draw',true,true,'x']);
 assert.equal(queueAddPayload({playerId:'p',songId:'s',kind:'live',selfProvided:true},{isoInput}).source,'self');
});

const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const papa={id:'papa',slug:'papa',display_name:'怕怕'},own=(id,extra={})=>({id,playerId:'p1',title:'歌'+id,kind:'saved',status:'waiting',at:T(Number(id)||0),awaitingAcknowledgment:true,...extra});
test('浮窗：沒點歌就不出現；目前主播以頁面資料為準，其他主播另外讀，先點的排前面',()=>{
 assert.equal(ownBarHtml([],{h}),'');
 const queue=[own('3'),own('1',{playerId:'p2'}),own('2',{status:'completed'}),own('4',{voided_at:T(1)})],away=[{...own('9'),streamerId:'papa',name:'怕怕',active:true},{...own('0'),streamerId:'mi',slug:'mi',name:'米雪',active:true,kind:'live',status:'pending'}];
 const rows=ownBarRows({queue,playerId:'p1',room:papa,away});assert.deepEqual(rows.map(r=>[r.id,r.name]),[['0','米雪'],['3','怕怕']]);
 assert.deepEqual(ownBarRows({queue,playerId:null,room:papa}),[]);
});
test('浮窗：一首直接有換歌、取消；好幾首平常一行，展開最多列 3 首，其他到玩家中心；內容會跳脫',()=>{
 const rows=ownBarRows({queue:[own('1',{title:'<b>壞</b>'})],playerId:'p1',room:papa}),one=ownBarHtml(rows,{h});
 assert.match(one,/排隊中/);assert.match(one,/data-ob="swap" data-id="1"/);assert.match(one,/data-ob="cancel" data-id="1"/);assert.match(one,/&lt;b&gt;壞/);assert.doesNotMatch(one,/<b>壞/);
 const two=ownBarRows({queue:[own('1'),own('2')],playerId:'p1',room:{...papa,active:false}}),closed=ownBarHtml(two,{h});
 assert.match(closed,/排隊中 2 首/);assert.doesNotMatch(closed,/data-ob="cancel"/);const open=ownBarHtml(two,{h,open:true});assert.equal(open.match(/data-ob="cancel"/g).length,2);assert.doesNotMatch(open,/data-ob="swap"/,'沒開放的主播不能換歌');assert.match(open,/data-ob="all">到玩家中心管理/);
 assert.match(ownBarHtml(two,{h,open:true,busy:true}),/disabled/);
 const many=ownBarHtml(ownBarRows({queue:Array.from({length:8},(_,i)=>own(String(i+1))),playerId:'p1',room:papa}),{h,open:true});
 assert.equal(many.match(/data-ob="cancel"/g).length,3);assert.match(many,/還有 5 首，到玩家中心管理/);assert.equal(many.match(/<em>/g).length,8);
});
test('跑馬燈：放得下就不跑，放不下才複製一份接著跑',()=>{
 const make=(scroll,client)=>{const names=[{cloneNode:()=>({setAttribute(){}})},{cloneNode:()=>({setAttribute(){}})}],roll={dataset:{},scrollWidth:scroll,children:names,style:{},append(x){names.push(x);}},classes=[],box={clientWidth:client,classList:{add:c=>classes.push(c)},querySelector:()=>roll};return {root:{querySelector:()=>box},roll,classes};};
 const fits=make(100,200);rollOwnBar(fits.root,0);assert.equal(fits.roll.children.length,2);assert.deepEqual(fits.classes,[]);
 const long=make(760,200);rollOwnBar(long.root,5000);assert.equal(long.roll.children.length,4);assert.deepEqual(long.classes,['is-rolling']);assert.equal(long.roll.style.animationDuration,'20s');assert.equal(long.roll.style.animationDelay,'-5.00s');
 rollOwnBar(long.root,6000);assert.equal(long.roll.children.length,4,'同一份畫面不會越疊越多');assert.doesNotThrow(()=>rollOwnBar(null));
});
test('排隊狀態用一句話講清楚',()=>{
 const now=Date.parse(T(0));
 assert.equal(ownRowStage(own('1'),now),'等主播回應');assert.equal(ownRowStage(own('1',{kind:'live'}),now),'等確認禮物');
 assert.equal(ownRowStage(own('1',{awaitingAcknowledgment:false,awaitingPreparation:true}),now),'主播收到了');
 assert.equal(ownRowStage(own('1',{awaitingAcknowledgment:false,preparationEndsAt:T(5)}),now),'準備中 約 5 分');
 assert.equal(ownRowStage(own('1',{awaitingAcknowledgment:false,preparationEndsAt:T(0)}),now),'快輪到你了');
});

test('這次要加的歌：同一位玩家的歌排在一起，一次最多 5 首',()=>{
 let rows=[];for(const [playerId,songId] of [['a','1'],['b','2'],['a','3'],['','4'],['b','5']])rows=queueAddInsert(rows,{playerId,songId});
 assert.deepEqual(rows.map(r=>r.playerId+r.songId),['a1','a3','b2','b5','4']);assert.equal(QUEUE_ADD_MAX,5);
});

const summary=(extra={})=>({favs:[{songId:'s1',times:4},{songId:'s2',times:0}],artists:[{name:'歌手甲',times:9}],known:{total:12,rows:[{songId:'s3',title:'三',artist:'甲',times:3},{songId:'s4',title:'四',artist:'乙',times:1}]},unknown:{total:1,rows:[{title:'還不會',artist:'丙',times:2,variantId:'11111111-1111-4111-8111-111111111111',lang:'華語'}]},...extra});
test('愛聽的歌：同一位玩家只讀一次，換登入身分就重讀；資料不對不採用',async()=>{
 const calls=[];let who='a',clock=0;const loves=createPlayerLoves({api:async b=>{calls.push(b);return summary();},identity:()=>who,now:()=>clock});
 assert.equal(loves.get('p1'),null);const [a,b]=await Promise.all([loves.load('p1'),loves.load('p1')]);assert.equal(a,b);await loves.load('p1');assert.deepEqual(calls,[{op:'playerLoves',playerId:'p1',management:true}]);assert.deepEqual(loves.favIds('p1'),['s1','s2']);
 clock=300001;await loves.load('p1');assert.equal(calls.length,2);who='b';assert.equal(loves.get('p1'),null);await loves.load('p1');assert.equal(calls.length,3);
 for(const bad of [{favs:'x'},{favs:[{songId:'a',times:1},{songId:'a',times:1}]},{known:{total:0,rows:[{songId:'s',title:'t',artist:'a',times:1}]}},{unknown:{total:1,rows:[{title:'t',artist:'a',times:1,variantId:'壞'}]}},{artists:[{name:1,times:1}]}])await assert.rejects(createPlayerLoves({api:async()=>summary(bad),identity:()=>'a'}).load('p'),/不正確/);
 assert.equal(validFavIds(['a','a']),false);assert.equal(validFavIds([1]),false);assert.equal(validFavIds([]),true);
});
test('記成最愛：從「點過的」移上去，不會同時出現兩次；取消就放回去；沒存成功會還原；滿 20 首會擋',async()=>{
 let fail=false,store=['s1','s2'];const sent=[],loves=createPlayerLoves({api:async b=>{if(b.op==='playerLoves')return summary();sent.push(b);if(fail){await new Promise(r=>setTimeout(r,8));throw Error('斷線');}store=b.op==='playerFavOrder'?b.songIds:b.on?[...store,b.songId]:store.filter(x=>x!==b.songId);return {songIds:store};},identity:()=>'a'});
 await loves.setFav('p1',{songId:'s3',title:'三',artist:'甲'},true);let d=loves.get('p1');assert.deepEqual(d.favs.at(-1),{songId:'s3',times:3});assert.deepEqual(d.known.rows.map(r=>r.songId),['s4']);assert.equal(d.known.total,11);
 assert.deepEqual(sent[0],{op:'playerFavSet',songId:'s3',on:true,playerId:'p1',management:true});
 fail=true;const job=loves.setFav('p1',{songId:'s4',title:'四',artist:'乙'},true);await new Promise(r=>setTimeout(r,0));assert.equal(loves.isFav('p1','s4'),true);await assert.rejects(job,/斷線/);assert.equal(loves.isFav('p1','s4'),false);assert.deepEqual(loves.get('p1').known.rows.map(r=>r.songId),['s4']);
 fail=false;await loves.setFav('p1',{songId:'s3',title:'三',artist:'甲'},false);d=loves.get('p1');assert.deepEqual(d.known.rows.map(r=>r.songId),['s3','s4']);assert.equal(d.known.total,12);
 await loves.order('p1',['s2','s1']);assert.deepEqual(loves.favIds('p1'),['s2','s1']);assert.equal(sent.at(-1).op,'playerFavOrder');const n=sent.length;await loves.order('p1',['s2','s1']);assert.equal(sent.length,n,'順序沒變就不送');
 await assert.rejects(loves.order('p1',['s2']),/再排一次/);
 const full=createPlayerLoves({api:async()=>summary({favs:Array.from({length:PLAYER_FAV_MAX},(_,i)=>({songId:'x'+i,times:0}))}),identity:()=>'a'});await assert.rejects(full.setFav('p',{songId:'more'},true),/最多記 20 首/);
});
test('看全部：一次一頁 20 首，直接要那一頁',async()=>{
 const sent=[],loves=createPlayerLoves({api:async b=>{sent.push(b);return {total:41,rows:[{title:'第三頁',artist:'甲',times:1}]};},identity:()=>'a'});
 assert.equal((await loves.page('p1','unknown',2)).total,41);assert.deepEqual(sent,[{op:'playerLoves',playerId:'p1',section:'unknown',page:2,management:true}]);
 await assert.rejects(loves.page('p1','other',0),/頁碼/);await assert.rejects(loves.page('p1','known',-1),/頁碼/);
});
test('搜尋歌本記最愛：跟其他選歌欄同一套比對，一模一樣的歌名排第一，歌手在歌名後面',()=>{
 const songs=[['a','晴天娃娃','甲'],['b','我的晴天','乙'],['c','雨天','晴天樂團'],['d','晴天','丙'],['e','別的歌','丁']].map(([songId,title,artist])=>({songId,title,artist,language:'',type:'',tags:[],aliases:[]}));
 const ids=q=>loveMatches(songs,q,matchesSong).map(s=>s.songId);
 assert.deepEqual(ids('晴天'),['d','a','b','c']);assert.deepEqual(ids('  '),[]);assert.deepEqual(ids('沒有這首'),[]);
 assert.deepEqual(new Set(ids('晴天')),new Set(songs.filter(s=>matchesSong(s,'晴天')).map(s=>s.songId)),'找到的歌跟其他選歌欄一樣，只差順序');
});
// 沒有瀏覽器也能確認的部分：搜尋框自己一塊、清單重畫不碰它；記好之後怎麼收尾。
function lovesScreen(data,songs){
 const el=()=>({innerHTML:'',hidden:false,value:'',focus(){this.focused=true;}}),box={'.lv-find':el(),'[data-lv-find]':el(),'.lv-wipe':el(),'.lv-hits':el(),'.lv-out':el()},on={};
 const root={dataset:{},isConnected:true,classList:{add(){}},innerHTML:'',querySelector:q=>box[q],addEventListener:(type,fn)=>{on[type]=fn;}};
 const said=[],calls=[],loves=createPlayerLoves({api:async b=>{calls.push(b);return b.op==='playerLoves'?structuredClone(data):{songIds:[...data.favs.map(f=>f.songId),b.songId]};},identity:()=>'a',onChange:()=>panel.paint()});
 const panel=createLovesPanel({document:{defaultView:{matchMedia:()=>({matches:false})}},h:String,loves,song:id=>songs.find(s=>s.songId===id),toast:t=>said.push(t),practice:{has:()=>false},pick:{has:()=>false},search:q=>loveMatches(songs,q,(s,v)=>[s.title,s.artist].join(' ').includes(v.trim()))});
 const type=(value,extra={})=>{box['[data-lv-find]'].value=value;on.input({type:'input',target:{value,matches:q=>q==='[data-lv-find]'},...extra});};
 const press=dataset=>on.click({target:{closest:()=>({dataset})}}),wait=()=>new Promise(r=>setTimeout(r,5));
 return {root,box,on,said,calls,loves,panel,type,press,wait};
}
const lovesData=(more={})=>({favs:[{songId:'s1',times:5}],artists:[],known:{total:1,rows:[{songId:'s2',title:'二',artist:'甲',times:2}]},unknown:{total:0,rows:[]},...more});
const lovesSongs=[['s1','一起走','甲'],['s2','二','甲'],['s3','三','乙'],['s4','四','乙'],['s5','五','丙']].map(([songId,title,artist])=>({songId,title,artist}));
test('搜尋歌本記最愛：沒點過的歌直接記；搜歌名的記好就收起來，搜歌手的留著接著挑',async()=>{
 const ui=lovesScreen(lovesData(),lovesSongs);assert.equal(ui.box['.lv-find'].hidden,false);const opening=ui.panel.mount(ui.root,{playerId:'p1'});assert.equal(ui.box['.lv-find'].hidden,true,'資料還沒到先不給搜尋');await opening;assert.equal(ui.box['.lv-find'].hidden,false);
 ui.type('三');assert.match(ui.box['.lv-hits'].innerHTML,/三.*記成最愛/);assert.doesNotMatch(ui.box['.lv-hits'].innerHTML,/四/);assert.equal(ui.box['.lv-wipe'].hidden,false);
 ui.press({lv:'mark',id:'s3'});await ui.wait();assert.deepEqual(ui.calls.at(-1),{op:'playerFavSet',songId:'s3',on:true,playerId:'p1',management:true});assert.deepEqual(ui.said,['已記成最愛：三']);assert.equal(ui.box['[data-lv-find]'].value,'');assert.equal(ui.box['.lv-hits'].innerHTML,'');assert.match(ui.box['.lv-out'].innerHTML,/最愛 2 首/);
 ui.type('乙');ui.press({lv:'mark',id:'s4'});await ui.wait();assert.equal(ui.box['[data-lv-find]'].value,'乙','搜歌手的留著');assert.match(ui.box['.lv-hits'].innerHTML,/已是最愛/);
 ui.press({lv:'wipe'});assert.equal(ui.box['[data-lv-find]'].value,'');assert.equal(ui.box['.lv-wipe'].hidden,true);assert.equal(ui.box['[data-lv-find]'].focused,true);
});
test('搜尋歌本記最愛：注音打到一半不閃「找不到」，按 Enter 不會送出待播，清單沒列到的次數重讀一次',async()=>{
 const ui=lovesScreen(lovesData({known:{total:30,rows:[{songId:'s2',title:'二',artist:'甲',times:9}]}}),lovesSongs);await ui.panel.mount(ui.root,{playerId:'p1'});
 ui.type('五');const before=ui.box['.lv-hits'].innerHTML;ui.type('五ㄩ',{isComposing:true});assert.equal(ui.box['.lv-hits'].innerHTML,before);ui.type('五月');assert.match(ui.box['.lv-hits'].innerHTML,/歌本裡找不到這首/);
 let stopped=0;const key=isComposing=>ui.on.keydown({key:'Enter',isComposing,preventDefault:()=>stopped++,target:{matches:q=>q==='[data-lv-find]',blur(){}}});key(false);assert.equal(stopped,1);key(true);assert.equal(stopped,1,'選字的 Enter 留給輸入法');
 ui.type('五');ui.calls.length=0;ui.press({lv:'mark',id:'s5'});await ui.wait();assert.deepEqual(ui.calls.map(c=>c.op),['playerFavSet','playerLoves']);
 await ui.panel.mount(ui.root,{playerId:'p1'});assert.equal(ui.box['[data-lv-find]'].value,'','視窗重開是空的');ui.type('二');await ui.panel.mount(ui.root,{playerId:'p1',keepQuery:true});assert.equal(ui.box['[data-lv-find]'].value,'二','玩家頁背景更新不弄丟打到一半的字');
});
