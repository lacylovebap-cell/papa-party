// 1.01-EASY.1 簡化：娛樂合一、訊息一首歌一行、首頁 7 塊、主播分頁 6 個、跟阿碧說要去哪
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {groupNotices} from '../src/notice-group.js';
import {ADMIN_GROUPS,BOSS_GROUP,adminGroupOf,adminTabsHtml} from '../src/admin-tabs.js';
import {homeBlocks,homeHtml,LISTEN,MORE} from '../src/home-layout.js';
import {HOME_MODULES,normalizeHome} from '../src/home-settings.js';
import {funKinds,funMenuHtml,funQueueHtml} from '../src/fun-menu.js';
import {findSpot} from '../src/abi-spots.js';
import {createMessageCenter} from '../src/message-center.js';
import {lockedControl} from '../src/streamer-trial.js';

const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('src/app.js');
const button=(label,act,id='',cls='',extra='')=>'<button class="'+cls+'" data-act="'+act+'" data-id="'+id+'" '+extra+'>'+label+'</button>';
const t0=Date.parse('2027-01-01T12:00:00Z');
const note=(id,type,entity,sec,more={})=>({id,type,entity_id:entity,streamer_id:'papa',recipient:'p1',body:type==='credit'?'怕怕｜扣除 1 首存歌':'怕怕｜《晚安月亮》'+type,created_at:new Date(t0+sec*1000).toISOString(),read_at:null,...more});

test('一首歌只佔一行：收到、準備好、唱完併在一起，最新的當主句，點開全部算讀過',()=>{
 const rows=[note('d','completed','q1',300),note('e','credit','l1',301),note('c','ready','q1',200),note('x','message','m1',150),note('a','accepted','q1',10,{read_at:'2027-01-01T12:01:00Z'}),note('b','accepted','q1',60)];
 const g=groupNotices(rows);
 assert.deepEqual(g.map(x=>x.id),['d','x']);
 assert.deepEqual(g[0].steps,['收到','準備好','唱完']);assert.equal(g[0].credit,'1');
 assert.deepEqual([...g[0].unread].sort(),['b','c','d','e']);assert.deepEqual([...g[0].ids].sort(),['a','b','c','d','e']);
 assert.deepEqual(groupNotices([]),[]);
});
test('不同首、不同主播、不同玩家不會混在一起；勳章、許願、私訊照舊各一行',()=>{
 const rows=[note('1','ready','q1',9),note('2','ready','q2',8),note('3','ready','q1',7,{streamer_id:'r2'}),note('4','live','q1',6,{recipient:'__admin__'}),note('5','achievement','first',5),note('6','achievement','first',4),note('7','wish','w1',3),note('8','wish','w1',2),note('9','ready',null,1),note('10','ready',null,0)];
 assert.equal(groupNotices(rows).length,rows.length);
});
test('扣存歌分不清是哪一首的時候不亂併',()=>{
 const two=groupNotices([note('a','completed','q1',100),note('b','completed','q2',101),note('c','credit','l1',101)]);assert.equal(two.length,3);
 const late=groupNotices([note('a','completed','q1',100),note('c','credit','l1',200)]);assert.equal(late.length,2);
 const add=groupNotices([note('a','completed','q1',100),note('c','credit','l1',100,{body:'怕怕｜新增 3 首存歌'})]);assert.equal(add.length,2);
});
test('主播分頁：第一排六個、總裁七個，舊的每一個分頁都還在，網址代號沒變',()=>{
 assert.equal(ADMIN_GROUPS.length,6);
 const ids=ADMIN_GROUPS.flatMap(g=>g.items.map(x=>x[0]));
 assert.deepEqual([...ids].sort(),['cards','catalog','crowns','ledger','medals','players','practice','queue','ranking','settings','songs','stats','wishes'].sort());
 assert.deepEqual(BOSS_GROUP.items.map(x=>x[0]||x[2]),['platform','activity','publicHallSettings','themePlans','backup']);
 for(const g of ADMIN_GROUPS)assert.equal(g.items[0][0],g.id);
 assert.equal(adminGroupOf('catalog').id,'songs');assert.equal(adminGroupOf('medals').id,'players');assert.equal(adminGroupOf('nope').id,'queue');assert.equal(adminGroupOf('platform',false).id,'queue');
 const count=id=>({wishes:2,songs:1,queue:3})[id]||0,badge=n=>n?'<em>'+n+'</em>':'';
 const html=adminTabsHtml({tab:'wishes',button,count,badge});
 assert.match(html,/class="active" data-act="adminTab" data-id="songs"[^>]*aria-current="page">.*?<em>3<\/em>/);
 assert.match(html,/data-id="wishes" >許願池<em>2<\/em>/);assert.doesNotMatch(html,/總裁|更多/);
 const boss=adminTabsHtml({tab:'activity',boss:true,button,count,badge});assert.match(boss,/has-boss/);assert.match(boss,/總裁/);assert.match(boss,/data-act="themePlans"/);
 assert.doesNotMatch(adminTabsHtml({tab:'ledger',button}),/admin-sub-tabs/);
});
test('待播下面那排一顆都沒少，只有星座和小遊戲合成「娛樂」',()=>{
 const nav=app.slice(app.indexOf('<nav class="queue-shortcuts"'),app.indexOf('</nav>',app.indexOf('<nav class="queue-shortcuts"')));
 const order=["'hideMgrOpen'","'addLedger'","'practice'","'songPosterAll'",'data-notice-send','funQueueHtml(',"'settings'"].map(x=>nav.indexOf(x));
 assert.ok(order.every(x=>x>0));assert.deepEqual(order,[...order].sort((a,b)=>a-b));
 assert.doesNotMatch(nav,/data-zodiac|data-games/);
 const html=funQueueHtml({games:true,snow:true});for(const x of ['🎠 娛樂','data-games="manager"','data-snow-go','data-zodiac="manager"'])assert.ok(html.includes(x),x);
 assert.doesNotMatch(funQueueHtml({games:false}),/娛樂|data-games/);assert.match(funQueueHtml({games:false}),/data-zodiac="manager"/);
 assert.deepEqual(funKinds({games:true,snow:false}),['game','zodiac']);assert.match(funMenuHtml('player',{games:true}),/data-games="auto".*data-zodiac="player"/);
});
test('還沒開通的主播一樣能開「娛樂」',()=>{
 const el={matches:s=>s.split(',').includes('[data-gm-fun]')||s.includes('button')&&!s.includes('data-act'),closest(s){if(s.includes('#app'))return this;return s.split(',').some(x=>x==='[data-gm-fun]'||x==='button')?this:null;}};
 assert.equal(lockedControl(el),null);
 const trial=read('src/streamer-trial.js');for(const x of ["'[data-gm-fun]'","'[data-snow-go]'"])assert.ok(trial.includes(x));
});
test('首頁 13 塊收成 7 塊，每一塊都還在；自己調過順序、藏起來的照她的',()=>{
 const plain=homeBlocks(normalizeHome(null));
 assert.deepEqual(plain.map(b=>b.type==='one'?b.key:b.type),['hero','search','listen','side','more','manual']);
 const keys=plain.flatMap(b=>b.keys||[b.key]);assert.deepEqual([...keys].sort(),Object.keys(HOME_MODULES).sort());
 assert.deepEqual(Object.keys(LISTEN),['fate','fresh','popular','recommendations']);assert.deepEqual(Object.keys(MORE),['crowns','cards','ranking','recap']);
 const own=homeBlocks(normalizeHome({order:['manual','popular','hero','crowns'],visible:{fate:false,fresh:false,recommendations:false,cards:false}}));
 assert.equal(own[0].key,'manual');assert.deepEqual(own[1],{type:'one',key:'popular'});assert.equal(own[2].key,'hero');
 assert.ok(!own.flatMap(b=>b.keys||[b.key]).some(k=>['fate','fresh','cards'].includes(k)));
 const hidden=homeBlocks(normalizeHome({visible:Object.fromEntries(Object.keys(HOME_MODULES).map(k=>[k,false]))}));assert.deepEqual(hidden,[]);
});
test('首頁：今天聽什麼一次看一個，一排四顆先不打開，名字都寫在外面',()=>{
 const all=Object.fromEntries(Object.keys(HOME_MODULES).map(k=>[k,'['+k+']']));
 const html=open=>homeHtml({home:normalizeHome(null),modules:all,bodies:all,open,card:(title,body)=>title+body,button});
 const shut=html({listen:'',more:''});
 assert.match(shut,/data-home-pane="listen:fate">\[fate\]/);assert.match(shut,/data-home-pane="listen:fresh" hidden>/);
 for(const k of Object.keys(MORE))assert.match(shut,new RegExp('data-home-pane="more:'+k+'" hidden>'));
 for(const name of ['抽一首','新練','熱門','推薦','冠歌','展示牆','排行榜','回顧'])assert.ok(shut.includes(name),name);
 assert.match(html({listen:'popular',more:'crowns'}),/data-home-pane="more:crowns">\[crowns\]/);
});
test('跟阿碧說要去哪：說「在哪、帶我去」才帶路，問怎麼用的照舊問阿碧',()=>{
 const go=(t,o)=>findSpot(t,o)?.go;
 assert.equal(go('冠歌在哪'),'home:crowns');assert.equal(go('帶我去展示牆'),'home:cards');assert.equal(go('許願池在哪裡'),'home:wishes');assert.equal(go('歌本在哪'),'page:book');assert.equal(go('我的存歌在哪'),'home:credits');
 assert.equal(go('冠歌是什麼'),undefined);assert.equal(go('推薦慢歌'),undefined);assert.equal(go('想聽情歌'),undefined);
 assert.equal(go('冠歌在哪',{shown:()=>false}),undefined);
 const m={manager:true};assert.equal(go('冠歌在哪',m),'tab:crowns');assert.equal(go('共同曲庫在哪',m),'tab:catalog');assert.equal(go('隱藏管理在哪',m),'act:hideMgrOpen');assert.equal(go('新增存歌在哪',m),'act:addLedger');assert.equal(go('存歌在哪',m),'tab:ledger');assert.equal(go('發通知在哪',m),'send');assert.equal(go('待確認在哪',m),'confirm');assert.equal(go('玩家在哪',m),'tab:players');
 assert.equal(go('主播帳號在哪',m),undefined);assert.equal(go('主播帳號在哪',{manager:true,boss:true}),'platform');
 for(const g of ADMIN_GROUPS)for(const [id,name] of g.items)assert.ok(go((name==='名單'?'玩家名單':name==='我的歌'?'歌本':name)+'在哪',m)==='tab:'+id,name);
});
test('「通知全部已讀」只清通知，私訊和留言不會被一起清掉',async()=>{
 const calls=[],scope={spaceId:'space-001',mode:'room',streamerId:'papa'},zero={system:0,catalog:0,activity:3,message:2,board:1,wish:1};
 const c=createMessageCenter({identity:()=>'me',context:()=>({role:'player',spaceId:'space-001',streamer:'papa',streamerId:'papa'}),api:async b=>{calls.push(b);if(b.op==='messageCenterCounts')return {version:1,scope,unreadByCategory:zero,badgeUnreadByCategory:zero};if(b.op==='messageCenterRead')return {version:1,scope,category:b.category,marked:1};return {version:1,scope,category:b.category,page:0,pageSize:50,total:0,snapshotId:'00000000-0000-4000-8000-000000000001',snapshotAt:new Date().toISOString(),hasMore:false,rows:[]};}});
 await c.open();await c.markRest();
 assert.deepEqual(calls.filter(b=>b.op==='messageCenterRead').map(b=>[b.category,b.all]),[['activity',true],['wish',true]]);
 assert.equal(c.snapshot().error,'');
});
test('遊戲屋先放四種，其他五種和骰子都還在，博物館留著',()=>{
 const games=read('src/games.js');
 assert.match(games,/const FRONT=\['mask','cat','emoji','work'\]/);
 for(const x of ['data-gm="others"','data-gm="dice"','data-gm="museum"'])assert.ok(games.includes(x),x);
});
test('總裁只有一個入口名字；設定頁不再重複放總裁的東西',()=>{
 assert.doesNotMatch(app,/平台管理中心|平台總管理/);
 const settings=app.slice(app.indexOf('function settingsHtml()'),app.indexOf('\nfunction render()'));assert.doesNotMatch(settings,/publicHallSettings|themePlans|'backup'/);
 for(const x of ['publicHallSettings','themePlans','backup'])assert.match(app,new RegExp("case '"+x+"'"));
});
