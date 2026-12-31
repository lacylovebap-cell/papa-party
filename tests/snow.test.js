import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createSnowApi,SNOW_OPS,SNOW_MESSAGES} from '../supabase/functions/party-api/snow-api.js';
import {lifeOf,drawGhost,fitWork,cleanWork,packWork,stack,simplify,LIMIT,FIELD,kgOf,isMold,helped,usage,roomOf,overOf,tooBig,LIMIT as TOP,DRAFT} from '../src/snow-work.js';
import {snowGain,snowTheme,sameWork,unsaved,pickAuto,alike,saveNote,tollOf,nextFall} from '../src/snow.js';
import {createFight,POWER,power,roll} from '../src/snow-fight.js';
import {snowSeason} from '../src/fun-fx.js';

const account='11111111-1111-4111-8111-111111111111',save='22222222-2222-4222-8222-222222222222',calls=[];
const api=createSnowApi({api:async(p,b)=>{calls.push([p.split('/').pop(),b]);return {ok:true};}}),player={role:'player',accountId:account,playerId:'P1'},work={v:3,p:[['b',-1,0,-40,40]]};

test('身分只看伺服器驗過的；沒登入能看不能動',async()=>{
 calls.length=0;await api.handle(player,{op:'snowLike',id:3,want:true,actor:{player_id:'P2'},playerId:'P2'});assert.deepEqual(calls[0],['papa_snow_like',{requested_space:'space-001',actor:{role:'player',account_id:account,player_id:'P1'},target:3,want:true}]);
 await api.handle({role:'super_admin',accountId:account},{op:'snowHit',id:3,times:5});assert.equal(calls[1][1].actor.streamer_id,'papa');
 await api.handle(null,{op:'snowHome',room:'papa'});assert.equal(calls[2][1].actor,null);for(const op of ['snowAll','snowHitters'])await api.handle(null,{op,id:3});await api.handle(null,{op:'snowRank',board:'likes'});
 for(const b of [{op:'snowSave',saveId:save,work,made:0,kg:0},{op:'snowLike',id:1,want:true},{op:'snowHit',id:1,times:1},{op:'snowTakeDown',id:1}])await assert.rejects(api.handle(null,b),e=>{assert.equal(['登入已到期，請重新登入','請重新登入管理','請先登入管理','請先登入'].includes(e.message),false,'不能讓主播被登出');return /先登入/.test(e.message);});
 await assert.rejects(api.handle({role:'streamer_admin',accountId:account,streamer_id:'michelle'},{op:'snowTakeDown',id:1}),/總裁/);
});
test('亂填的內容擋掉，不會送到資料庫',async()=>{
 calls.length=0;const ok={op:'snowSave',saveId:save,work,words:' 晚安喵 ',made:1,kg:50};await api.handle(player,ok);assert.equal(calls[0][1].new_words,'晚安喵');calls.length=0;
 for(const x of [{saveId:'1'},{work:null},{work:{v:3,p:[]}},{work:{v:3,p:Array(301).fill(0)}},{work:{v:3,p:['x'.repeat(38000)]}},{words:'一二三四五六七八九十甲'},{made:13},{made:1.5},{kg:-1},{kg:60001}])await assert.rejects(api.handle(player,{...ok,...x}),/資料不正確/);
 await api.handle(player,{...ok,work:{v:3,p:Array(300).fill(['b',-1,0,-40,40])},kg:60000});assert.equal(calls.at(-1)[1].new_work.p.length,300,'一個雪人可以到 300 塊');calls.length=0;
 for(const b of [{op:'snowHit',id:1,times:61},{op:'snowHit',id:'1',times:1},{op:'snowLike',id:1,want:1},{op:'snowRank',board:'x'},{op:'snowAll',page:0},{op:'snowHome',room:5}])await assert.rejects(api.handle(player,b),/資料不正確/);
 assert.equal(calls.length,0);assert.ok([...SNOW_OPS].every(o=>o.startsWith('snow')));assert.ok(Object.keys(SNOW_MESSAGES).every(k=>k.startsWith('SNOW_')));
});
test('作品存了再讀一樣；別人亂存的東西不會畫',()=>{
 const raw=packWork(stack({b:[{r:46,x:0},{r:34,x:2}],d:{face:'smile',hat:'beanie',hand:'mic'},c:5}).p),w=cleanWork(JSON.parse(JSON.stringify(raw)));assert.deepEqual(packWork(w.p),raw);assert.ok(JSON.stringify(raw).length<400);
 const ink={v:3,p:[['s',-1,0,0,0,100,packWork([{t:'s',x:0,y:0,a:0,k:1,on:-1,items:[{t:'p',c:2,s:1,p:[[0,0],[40,-30],[90,10]]}]}]).p[0][6]]]};assert.deepEqual(cleanWork(ink).p[0].items[0].p.at(-1),[90,10]);
 for(const bad of [null,{},{v:3},{v:3,p:[]},{v:3,p:[['a',-1,0,0,30,0,2,'beanie']]},{v:3,p:[['z',0,0]]},{v:3,p:['<img>']}])assert.equal(cleanWork(bad),null);
 const odd=cleanWork({v:3,p:[['b',1,1e9,0,9999],['b',0,0,-9999,30],['a',0,0,0,30,0,99,'beanie'],['a',0,0,0,30,0,2,'__proto__']]});assert.equal(odd.p.length,2);assert.ok(odd.p.every(p=>Math.abs(p.x)<=3000&&p.r<=90));assert.ok(odd.p.some(p=>p.on===-1),'互相黏成一圈會斷開');
 assert.equal(simplify([[0,0],[5,0],[10,0]]).length,2);
});
test('雪地不用清空：一個雪人最多 300 塊，整片雪地可以放 900 塊',()=>{
 const many=n=>({v:3,p:Array.from({length:n},(_,i)=>['b',-1,i*10-1500,-40,30])});
 assert.equal(cleanWork(many(400)).p.length,300,'一個作品最多 300 塊');assert.equal(cleanWork(many(1000),FIELD).p.length,900,'雪地暫存可以到 900 塊');
 assert.equal(cleanWork(many(1)).p[0].x,-1500,'雪地比螢幕寬，左右遠一點也留著');assert.equal(cleanWork({v:3,p:[['b',-1,0,-2000,30]]}).p[0].y,-2000,'疊很高也留著');
 assert.ok(LIMIT.pieces===300&&FIELD.pieces===900);
});
test('排行榜加多少：新堆的才算（一顆雪球也算），太小、幫我堆的、存過的不算',()=>{
 const o=(isNew,n,kg,gain)=>({isNew,n,kg,gain});assert.deepEqual(snowGain([o(true,3,130,130),o(true,1,60,60),o(true,2,12,12),o(false,4,150,0),o(false,5,200,40)]),{made:2,kg:230},'一顆雪球 20 公斤以上也算一個');assert.deepEqual(snowGain([o(true,1,19,19)]),{made:0,kg:0},'太小的不算');assert.equal(snowGain(Array(20).fill(o(true,2,100,100))).made,12);
 assert.deepEqual(snowGain([{...o(true,0,0,0),size:900,fresh:900},{...o(false,1,60,0),size:500,fresh:440}]),{made:0,kg:0},'壓的形狀、畫的雪再多也不算');
});
test('下雪到 1/31；按鈕顏色在每種主題都看得清楚',()=>{
 for(const [d,on] of [['2026-11-29',false],['2026-11-30',true],['2026-12-28',true],['2027-01-31',true],['2027-02-01',false]])assert.equal(snowSeason(new Date(d+'T12:00:00')),on,d);
 for(const [bg,panel,text,accent] of [['#0c0c32','#151628','#c3c3d5','#0000ff'],['#e1efed','#f8fbf9','#48615c','#20a46e'],['#0f0c18','#1b1528','#c8c3d5','#a681f8']]){const v={'--home-background':bg,'--home-panel':panel,'--home-text':text,'--home-accent':accent},t=snowTheme(k=>v[k]||'',(x,f)=>x||f);assert.equal(t.dark,panel!=='#f8fbf9');assert.match(t.accent,/^#[0-9a-f]{6}$/);if(accent==='#0000ff')assert.notEqual(t.accent,accent,'純藍在深色底要調亮');}
});
test('接在網站上：三個地方才出現、名字不當 HTML 塞進去、伺服器不看停在哪一頁',()=>{
 const app=fs.readFileSync('src/app.js','utf8'),site=fs.readFileSync('src/snow.js','utf8'),edge=fs.readFileSync('supabase/functions/party-api/index.ts','utf8');
 const from=app.indexOf('function snowContext(){'),code=app.slice(from,app.indexOf('function syncSnow(){'));
 const run=o=>vm.runInNewContext(code+';snowContext()',{isAdmin:()=>o.route==='admin',tab:o.tab,route:o.route,managementPage:()=>false,snowSeason:()=>o.season!==false,demo:!!o.demo,draft:null,entryPending:false,inNativeSpace:()=>false,state:{currentStreamer:{id:'m1'},streamers:[{id:'m1',slug:'michelle'}]},session:o.player?{playerId:'P1'}:null,admin:o.admin?{streamerSlug:'michelle'}:null,isSuperAdmin:()=>false,me:()=>o.player?{}:null});
 assert.equal(run({route:'home'}).on,true);assert.equal(run({route:'home'}).kind,'');assert.equal(run({route:'center',player:1}).who,'p:P1');assert.equal(run({route:'center'}).on,false);assert.equal(run({route:'book',player:1}).on,false);assert.equal(run({route:'admin',tab:'queue',admin:1}).who,'s:m1');assert.equal(run({route:'admin',tab:'songs',admin:1}).on,false);assert.equal(run({route:'home',season:false}).on,false);assert.equal(run({route:'home',demo:true}).on,false);assert.equal(run({route:'home',player:1,admin:1}).kind,'player');
 assert.equal(/innerHTML=[^;]*\b(?:p|q|foe|m)\.(?:name|words)/.test(site.replace(/PARTS\.map\(p=>.*?\.join\(''\)/,'')),false);assert.match(edge,/SNOW_OPS\.has\(b\.op\)\?null:b\.streamer\|\|'papa'/);assert.match(edge,/return respond\(await snowApi\(\)\.handle\(who,b\)\)/);
});
test('自動存檔：讀回來差一點點算一樣；沒展示過的存最大的，展示中的只更新同一個',()=>{
 const A={v:3,p:[['b',-1,0,-41,46],['a',0,3,-80,30,12,2,'beanie']]},moved={v:3,p:[['b',-1,1,-40,46],['a',0,5,-80,30,13,2,'beanie']]};
 assert.equal(sameWork(A,moved),true);assert.equal(sameWork(A,{v:3,p:A.p.slice(0,1)}),false);assert.equal(sameWork(A,{v:3,p:[A.p[0],['a',0,30,-80,30,12,2,'beanie']]}),false,'配件移動過要再存');assert.equal(sameWork(A,null),false);
 const o=(id,size,fresh,w=A,was={},help=0)=>({id,size,fresh,help,w,was});
 assert.deepEqual([o('',9,9),o('auto',9,0),o('x',9,2),o('x',9,0,A,{},5),o('x',9,0)].map(unsaved),[true,true,true,true,false]);
 const big=o('',300,300),small=o('',50,50),kept=o('k',200,0,A,{k:200});
 assert.deepEqual(pickAuto([big,kept,small]),{o:big,more:[small]},'還沒展示過：存最大的，其他的問他');assert.equal(pickAuto([kept]).o,null,'存過的不會自己再放上去');
 assert.deepEqual(pickAuto([big,small],{tooBig:q=>q===big}),{o:small,more:[big]},'太大存不下的叫他自己處理');assert.deepEqual(pickAuto([o('bad',90,9)],{down:['bad']}),{o:null,more:[]},'被總裁拿掉的不自動放回去');
 const now={show:'k',now:A,nowSize:200};assert.deepEqual(pickAuto([big,kept],now),{o:null,more:[big]},'展示中的不會被新堆的換掉');
 const more=o('k',260,60,{v:3,p:[...A.p,['b',0,0,-120,30]]},{k:200});assert.deepEqual(pickAuto([more],now),{o:more,more:[]},'展示中的加了雪就更新');
 const cut=o('k',90,0,{v:3,p:A.p.slice(0,1)},{k:90});assert.deepEqual(pickAuto([cut],now),{o:null,more:[cut]},'拆掉變小很多的先問他');
});
test('存檔送到一半被關掉也送完；只有自己的身分才自動存',()=>{
 const app=fs.readFileSync('src/app.js','utf8'),site=fs.readFileSync('src/snow.js','utf8');assert.match(app,/body\.op==='snowSave'&&new TextEncoder\(\)\.encode\(text\)\.length<60000\?await post\(\{keepalive:true\}\)\.catch\(\(\)=>post\(\)\)/);assert.match(app,/ids:\{player:session\?\.playerId/);
 assert.match(site,/context\(\)\.ids\?\.\[S\.kind\]===S\.who/);assert.match(site,/visibilitychange[^\n]*away\(\)/);assert.match(site,/addEventListener\('pagehide',away\)/);
});

test('雪人被砸的通知：不在雪地頁面就先過去，再打開堆雪；過了下雪的日子不動',async()=>{
 const app=fs.readFileSync('src/app.js','utf8'),from=app.indexOf('async function openSnowRepair(){'),code=app.slice(from,app.indexOf('// 點過我歌的玩家：這個主播台',from));
 const run=async o=>{const log=[],box={snowSeason:()=>o.season!==false,snowContext:()=>({on:!!o.on}),isAdmin:()=>!!o.admin,render:()=>log.push('render'),go:async r=>log.push('go '+r),syncSnow:()=>log.push('sync'),snowReady:null,snowSite:{repair:async()=>log.push('repair')},tab:'songs',queueHistory:true,selectedPlayer:'x'};await vm.runInNewContext(code+';openSnowRepair()',box);return {log,tab:box.tab};};
 assert.deepEqual((await run({on:true})).log,['sync','repair']);assert.deepEqual((await run({})).log,['go center','sync','repair']);
 const a=await run({admin:true});assert.deepEqual(a.log,['render','sync','repair']);assert.equal(a.tab,'queue');assert.deepEqual((await run({season:false})).log,[]);
});
test('雪人被砸的通知：只在掉雪時發、一小時一則、別的主播的不給總裁、沒有英文',()=>{
 const sql=fs.readFileSync('supabase/migrations/202612280016_snow_hit_notice.sql','utf8'),bodies=[...sql.matchAll(/'⛄[^;]*?！'/g)].join('');
 assert.ok(bodies.includes('趕快來補雪'));assert.doesNotMatch(bodies.replace(/p\.tell_\w+|\bwho\b|\bwhen\b|\bthen\b|\belse\b|\bp\b/g,''),/[a-z]{3}/i);
 const hour=fs.readFileSync('supabase/migrations/202612290016_snow_tell_hour.sql','utf8');assert.match(hour,/told_at\+interval '1 hour'/);assert.doesNotMatch(hour,/interval '10 minutes'/);
 assert.match(sql,/'snow:'\|\|target/);assert.match(sql,/NEW\.streamer_id=''papa'' or coalesce\(NEW\.entity_id,''''\) not like ''snow:%''/);
});
test('公斤只算自己堆的雪球；下一次掉什麼寫清楚：先幫忙堆的、再雪球、再壓的形狀，畫的雪砸不掉',()=>{
 const mold=['s',0,0,-90,0,100,[['s',1,2,0,25,'cat']]],ink=['s',0,0,-60,0,100,[['p',2,2,0,0,'gghh']]],ball=['b',-1,0,-41,46],w=(...p)=>cleanWork({v:3,p});
 assert.equal(kgOf(w(ball,mold,ink)),kgOf(w(ball)));assert.equal(kgOf(w(ball)),66);assert.equal(kgOf(w(mold,ink)),0);assert.deepEqual(w(ball,mold,ink).p.map(isMold),[false,true,false]);
 // 打雪仗上面只有這一句，要短。
 const say=(work,hits,toward)=>nextFall({w:work,hits,toward}),two=w(ball,['b',0,0,-110,30],mold);
 assert.equal(say(two,1441),'再 59 下掉一顆');assert.equal(say(two,0,499),'再 1 下掉一顆');assert.equal(say(two,9,0),'再 500 下掉一顆');assert.equal(say(w(ball,mold),0),'再 500 下變小','剩最後一顆會先變小');
 assert.equal(say(w(mold,ink),3500),'再 10 下掉一個');assert.equal(say(w(ink),10),'只剩畫的雪，砸不掉');assert.equal(say(null,3),'只剩畫的雪，砸不掉');assert.equal(say(cleanWork({v:3,h:1,p:[ball]}),0),'再 500 下變小','以前整個雪人的記號不算了');
 assert.equal(say(w(ball,['b',0,0,-110,30,1],['b',1,0,-150,20,1],mold),13,3),'再 2 下掉一顆','幫忙堆的 5 下一顆');
});
test('被砸先掉雪球、最後才掉壓的形狀：規則、通知的說法、還原檔都在',()=>{
 const sql=fs.readFileSync('supabase/migrations/202612280017_snow_molds_last.sql','utf8'),back=fs.readFileSync('ops/snow-molds-last-rollback-20261228.sql','utf8'),bodies=[...sql.matchAll(/'⛄[^;]*?！'/g)].join('');
 assert.match(bodies,/個壓的形狀，請趕快來補雪！/);assert.doesNotMatch(bodies.replace(/p\.tell_\w+|\b(?:who|when|then|else|case|end|balls|p)\b/g,''),/[a-z]{3}/i);
 assert.doesNotMatch(sql,/update public\.papa_snow_people(?! p set hits)/,'不改已經存好的雪人和數字');for(const f of ['papa_snow_chip','papa_snow_tell','papa_snow_hit','papa_snow_tell_seen'])assert.ok(back.includes('FUNCTION public.'+f+'('),f);
});
test('雪球越大顆越痛：現成的算 1 下，滾大了算 2、3、5 下，要滾一下才會變大',t=>{
 assert.deepEqual([8,14,18,19.9,20,28,37.9,38,42].map(r=>power(r)[1]),[1,1,1,1,2,3,3,5,5]);assert.ok(POWER.every((q,i)=>!i||q[0]<POWER[i-1][0]&&q[1]<POWER[i-1][1]));
 let r=14,s=0;while(r<38){r=roll(r,400,1/60);s+=1/60;}assert.ok(s>.95&&s<1.1,'手再快也要滾一秒');r=14;for(let go=0;go<891;go+=5)r=roll(r,5,1/60);assert.ok(r>37.5&&r<38.6);assert.equal(roll(42,999,1),42);
 let now=0;t.mock.method(performance,'now',()=>now);const got=[],heard=[],w=cleanWork({v:3,p:[['b',-1,0,-54,60],['b',0,0,-140,44]]});
 const f=createFight({size:()=>({W:390,H:700}),gy:()=>650,dig(){},heap(){},puff(){},theme:()=>({dark:true}),sound:(k,v)=>heard.push(k+(v||'')),reduce:false,on:{hit:p=>got.push(p)}});
 const run=(n,each)=>{for(let i=0;i<n;i++){now+=1000/60;each?.(i);f.step(1/60);}},grab=()=>{const q=f.state().rest[0];f.down(q[0],640,1);},fling=()=>{const h=f.state().held;for(let i=1;i<=5;i++){now+=14;f.move(h.x+i*16,h.y-i*6,1);f.step(1/60);}f.up(1);run(70);};
 f.set(w);run(60);grab();fling();assert.deepEqual(got,[1],'直接丟是小顆');
 run(60);grab();run(110,i=>f.move(40+120*(i%12<6?i%6/5:1-i%6/5),660,1));assert.equal(f.state().held.lv,5);fling();assert.deepEqual(got,[1,5],'滾到最大顆算 5 下');assert.ok(heard.includes('grow5')&&heard.includes('smack3'));
 run(60);assert.ok(f.state().rest[0][1]<15,'補回來的還是小顆，不會白白變大');
});
test('砸的下數：大顆一次算好幾下、夠掉一塊就馬上送；雪球 500、壓的形狀 10；伺服器有上限',async()=>{
 const site=fs.readFileSync('src/snow.js','utf8'),sql=fs.readFileSync('supabase/migrations/202612290001_snow_soft_molds.sql','utf8'),cut=(a,b)=>{const i=site.indexOf(a);return site.slice(i,site.indexOf(b,i));};
 const ball=['b',-1,0,-41,46],mold=['s',-1,0,-90,0,100,[['s',1,2,0,25,'cat']]],W=(...p)=>({v:3,p}),code=cut('const molds=w=>','\n// 打雪仗上面只寫這一句')+cut(' function struck(',' async function nextFoe(');
 const sent=[],said=[],drew=[];let answer=()=>({}),el={};
 const box={foe:null,mode:'fight',$:()=>el,tally(){},plate(){},rest(){box.mode='';},S:{kind:'player'},waiting:0,sendTimer:0,clearTimeout(){},setTimeout(){return 1;},say:x=>said.push(x),loginHint:false,isMold,helped,n0:String,cleanWork,snow:{refoe:(w,t)=>drew.push([w.p.length,t])},call:(op,b)=>{sent.push(b.times);return Promise.resolve(answer(b));}};
 vm.createContext(box);vm.runInContext(code,box);const go=(foe,list)=>{box.foe=foe;sent.length=0;vm.runInContext(list.map(n=>'struck('+n+')').join(';'),box);return foe;};
 let f=go({w:cleanWork(W(ball,['b',0,0,-110,30])),hits:470,mine:3,toward:470},[1,5,3]);assert.equal(box.waiting,9);assert.deepEqual([f.hits,f.mine,f.toward],[479,12,479]);assert.deepEqual(sent,[]);
 answer=()=>({hits:502,mine:35,lost:1,molds:0,kg_lost:28,lost_n:1,lost_kg:28,toward:2,w:W(ball),gone:false});box.waiting=0;f=go({name:'甲',kg:94,w:cleanWork(W(ball,['b',0,0,-110,30])),hits:497,mine:30,toward:497},[5]);assert.deepEqual(sent,[5],'過 500 馬上送');await new Promise(r=>setTimeout(r));assert.deepEqual([f.toward,f.was,f.kg,drew.at(-1)[0]],[2,true,66,1]);assert.match(said.at(-1),/砸掉一塊雪了/);
 answer=b=>({hits:10,mine:10,lost:1,molds:1,kg_lost:0,lost_n:1,lost_kg:0,toward:0,w:W(mold),gone:false});f=go({name:'乙',kg:0,w:cleanWork(W(mold,mold)),hits:0,mine:0,toward:0},[5,3]);assert.deepEqual(sent,[]);vm.runInContext('struck(2)',box);assert.deepEqual(sent,[10],'形狀 10 下就送');await new Promise(r=>setTimeout(r));assert.deepEqual(drew.at(-1),[1,'掉了 1 個形狀！']);
 vm.runInContext('struck(1)',box);answer=()=>({hits:9,mine:9,lost:0,toward:9});box.waiting=1;vm.runInContext('flush()',box);await new Promise(r=>setTimeout(r));assert.equal(f.hits,11,'晚到的舊回答不蓋掉');box.waiting=0;
 f=go({w:cleanWork(W(ball)),hits:0,mine:0,toward:0},Array(8).fill(5));assert.deepEqual(sent,[40]);assert.ok(39+POWER[0][1]<=60,'一批最多 60 下');
 assert.match(sql,/least\(60,h0\.room\+6\*greatest\(0,extract\(epoch from/);assert.match(sql,/papa_snow_molds\(w\)>0 then 10 end/);assert.equal((sql.match(/update public\./g)||[]).length,1,'只填一次累積，不改任何人的雪人、公斤、下數');
 const back=fs.readFileSync('ops/snow-soft-molds-rollback-20261229.sql','utf8');for(const n of ['papa_snow_hit(','papa_snow_card(','papa_snow_hitters(','papa_snow_take_down('])assert.ok(back.includes('function public.'+n),n);
});
test('被砸之前的樣子：掉雪那一刻才留、只能看、按了才拿，存檔規則沒動',()=>{
 const site=fs.readFileSync('src/snow.js','utf8'),sql=fs.readFileSync('supabase/migrations/202612290001_snow_soft_molds.sql','utf8');
 assert.match(sql,/whole=case when fell>0 then coalesce\(p\.whole,old/);assert.doesNotMatch(sql,/function public\.papa_snow_save/,'存檔的規則不動');assert.match(sql,/set work=null,whole=null,words=''/);assert.match(site,/page:v\?90000\+v:100000/);
 const i=site.indexOf(' async function before(p){'),body=site.slice(i,site.indexOf('\n }',i));assert.doesNotMatch(body,/recall|snow\.load|put\('album/,'看而已，不會放回雪地');assert.doesNotMatch(body,/innerHTML/);
});
test('掉了一塊只換雪人：手上滾到一半的大雪球不會不見',t=>{
 let now=0;t.mock.method(performance,'now',()=>now);const W=(...p)=>cleanWork({v:3,p}),f=createFight({size:()=>({W:390,H:700}),gy:()=>650,dig(){},heap(){},puff(){},theme:()=>({dark:true}),sound(){},reduce:false,on:{}});
 f.set(W(['b',-1,0,-54,60],['b',0,0,-140,44]));for(let i=0;i<60;i++){now+=17;f.step(1/60);}f.down(f.state().rest[0][0],640,1);for(let i=0;i<60;i++){now+=17;f.move(40+(i%12)*12,660,1);f.step(1/60);}const r=f.state().held.r;assert.ok(r>20);f.swap(W(['b',-1,0,-54,60]),'掉了 1 個形狀！');assert.equal(f.state().held.r,r);assert.equal(f.target().p.length,1);
});
test('被砸光的人留著：位子空著、留言還在，每一版生前的樣貌都收好、不會自動清掉',()=>{
 const site=fs.readFileSync('src/snow.js','utf8'),sql=fs.readFileSync('supabase/migrations/202612290012_snow_past.sql','utf8'),back=fs.readFileSync('ops/snow-past-rollback-20261229.sql','utf8');
 for(const k of ['work jsonb','words text','saved_at timestamptz','gone_at timestamptz','by_id bigint','hits integer'])assert.ok(sql.includes(' '+k),k);
 assert.match(sql,/before update of whole on public\.papa_snow_people for each row\s+when \(new\.work is null and new\.whole is not null\)/);assert.doesNotMatch(sql,/delete from|function public\.papa_snow_save|function public\.papa_snow_hit\(/,'不刪、存檔和砸的規則不動');
 assert.match(sql,/enable row level security/);assert.match(sql,/revoke all on public\.papa_snow_past from public,anon,authenticated/);assert.equal(sql.match(/p\.work is not null or p\.gone_at is not null/g).length,5);
 for(const n of ['papa_snow_card(','papa_snow_home(','papa_snow_all(','papa_snow_rank(','papa_snow_hitters(','papa_snow_take_down('])assert.ok(back.includes('function public.'+n),n);
 assert.match(site,/filter\(p=>p\.w\|\|p\.gone\)/);assert.match(site,/snow\.guest\(q\?\.w\|\|null,hollow\(q\)\)/);assert.match(site,/生前的樣貌/);assert.doesNotMatch(site,/'被砸之前'|>原本的樣子</);assert.match(site,/'兇手：'\+\(x\?\.by\|\|'查不到'\)/);assert.match(sql,/order by h\.last_at desc limit 1\),new\.saved_at/,'兇手＝最後動手的人');
});
test('攻擊最多：走原本那一支、只算有紀錄的；空的雪人不能砸、換下一個人會跳過',()=>{
 const site=fs.readFileSync('src/snow.js','utf8'),sql=fs.readFileSync('supabase/migrations/202612290012_snow_past.sql','utf8');
 assert.match(site,/\['top','攻擊最多'\]/);assert.match(site,/top\?\{board:'made',page:50000\+page\}/);assert.match(sql,/board='made' and requested_page>50000 then return papa_snow_rank_hits\(requested_space,viewer,requested_page-50000\)/);
 assert.match(sql,/revoke all on function public\.papa_snow_keep_past\(\),public\.papa_snow_rank_hits\(text,bigint,integer\) from public,anon,authenticated/);
 assert.match(site,/find\(p=>p\.w&&p\.id!==S\.me\?\.id\)/);assert.match(site,/p\?\.w\?fight\(p\):say/);
});
test('存檔下面只留一句，其他收進「看詳情」；沒有要說的就不出現',()=>{
 assert.deepEqual(saveNote({member:true,made:2,kg:1149}),{say:'排行榜加 2 個、1,149 公斤。',more:[]});assert.deepEqual(saveNote({member:true}),{say:'',more:[]});
 assert.equal(saveNote({member:true,asking:true,kg:20}).say,'排行榜加 20 公斤，沒選到的收進「以前堆的」。');assert.equal(saveNote({member:true,asking:true}).say,'沒選到的收進「以前堆的」。');
 const auto=saveNote({member:true,auto:true,help:true,molds:true});assert.equal(auto.say,'這次沒有加到排行榜。');assert.equal(auto.more.length,3);
 const guest=saveNote({member:false,asking:true,made:1,kg:154});assert.equal(guest.say,'登入才會放到主頁給大家看。');assert.deepEqual(guest.more,['現在關掉的話，只記在這台裝置。','登入後排行榜加 1 個、154 公斤。']);
 assert.match(fs.readFileSync('src/snow.js','utf8'),/fold\(\$\('sum'\),saveNote\(/);
});
test('生前的樣貌照時間寫：幾點堆好、幾點被誰砸光、幾點又重新堆好；不寫第幾版，不知道的照實寫',()=>{
 const T=(m,d,h,n)=>new Date(2026,m-1,d,h,n).toISOString(),one={v:1,built:T(12,29,20,35),at:T(12,29,20,48),by:'小白'},two={v:2,built:T(12,29,22,38),at:T(12,30,21,20),swap:true},now={v:0,built:T(12,30,21,20)};
 assert.deepEqual(lifeOf(one),['12/29 20:35 堆好','20:48 被小白砸光'],'同一天只寫一次日期');assert.deepEqual(lifeOf(two,one),['12/29 22:38 重新堆好','12/30 21:20 自己換掉']);assert.deepEqual(lifeOf(now,two),['12/30 21:20 堆好','現在站著']);
 assert.deepEqual(lifeOf({v:3,built:null,at:null,by:null}),['不知道幾點堆好','不知道幾點被砸光，不知道是誰']);assert.equal(lifeOf(now,one,'站到了最後')[1],'站到了最後');assert.equal(lifeOf({...one,at:'壞掉'})[1],'不知道幾點被小白砸光');
 const site=fs.readFileSync('src/snow.js','utf8'),hall=fs.readFileSync('src/museum.js','utf8'),sql=fs.readFileSync('supabase/migrations/202701010001_snow_times.sql','utf8');
 for(const f of [site,hall]){assert.doesNotMatch(f,/'第 '|' 版/);assert.match(f,/lifeOf\(x,/);}assert.match(sql,/'built',o\.saved_at,'at',o\.gone_at/);assert.match(sql,/'made',p\.made,'built',p\.saved_at/);assert.doesNotMatch(sql,/delete from|update public|update papa|drop /,'樣子一張都不動');
});
test('空的雪人畫得出來：虛線加問號，大小算得到',()=>{
 assert.ok(fitWork(null,250,230)>1);assert.equal(fitWork(null,46,900),.5);const did=[];const g=new Proxy({},{get:(o,k)=>k in o?o[k]:(...a)=>{did.push([k,...a]);},set:(o,k,v)=>{o[k]=v;return true;}});
 drawGhost(g,{x:10,y:20,k:1,dark:false});assert.ok(did.some(q=>q[0]==='setLineDash'&&q[1].length===2));assert.ok(did.some(q=>q[0]==='fillText'&&q[1]==='？'));assert.equal(did.filter(q=>q[0]==='save').length,did.filter(q=>q[0]==='restore').length);
});
test('自己換一個雪人：舊的樣子和留言收一版，不算被砸光、沒有兇手；同一個雪人改了再存不會多一版',()=>{
 const site=fs.readFileSync('src/snow.js','utf8'),sql=fs.readFileSync('supabase/migrations/202612290014_snow_swap.sql','utf8'),back=fs.readFileSync('ops/snow-swap-rollback-20261229.sql','utf8');
 assert.match(sql,/swapped boolean not null default false/);assert.match(sql,/insert into papa_snow_past\(person_id,work,words,gone_at,saved_at,hits,swapped,stood\) values\(person\.id,look,person\.words/,'沒有寫兇手');assert.doesNotMatch(sql,/delete from/);
 assert.match(sql,/filter \(where not x\.swapped\) fell/,'被砸光次數不算自己換掉的');assert.match(sql,/new_work=new_work#-'\{p,0,-1\}'/,'多帶的那一格不會存進去');assert.match(sql,/revoke all on function public\.papa_snow_keep_swap\(public\.papa_snow_people\) from public,anon,authenticated/);
 for(const n of ['papa_snow_save(','papa_snow_card(','papa_snow_hitters('])assert.ok(back.includes('function public.'+n),n);assert.match(back,/set hidden=true where swapped/);assert.doesNotMatch(back,/delete from|drop table|drop column/);
 // 只有存檔視窗選了別的雪人才會說「換了」；自動存檔一定是同一個。
 assert.match(site,/work:parcel\(o,swapped\(o,a\)\)/);assert.match(site,/work:parcel\(\{raw,now:o\}\)/);assert.equal(site.match(/snowSave'/g).length,2);
 assert.match(site,/被砸光 '\+n0\(fell\.length\)/);assert.match(site,/自己換掉/);
});
test('「幫我堆一個」：一顆一顆記，砸 5 下掉一顆，不會連自己堆的一起不見',()=>{
 const raw={v:3,p:[['b',-1,0,-41,46],['b',0,0,-110,30,1],['a',1,0,-120,30,0,2,'crown']]},w=cleanWork(raw);assert.deepEqual(packWork(w.p),raw,'記號存了再讀還在');assert.equal(helped(w),1);assert.equal(cleanWork({v:3,h:1,p:raw.p}).h,undefined);assert.equal(helped(cleanWork({v:3,p:[['b',-1,0,-41,46,'same:x'],['b',-1,0,-41,46,9]]})),0);
 const sql=fs.readFileSync('supabase/migrations/202612290015_snow_help_soft.sql','utf8'),back=fs.readFileSync('ops/snow-help-soft-rollback-20261229.sql','utf8'),site=fs.readFileSync('src/snow.js','utf8'),field=fs.readFileSync('src/snow-field.js','utf8');
 assert.match(sql,/papa_snow_helped\(w\)>0 then 5 when papa_snow_balls\(w\)>0 then 500 when papa_snow_molds\(w\)>0 then 10/);assert.doesNotMatch(sql,/->>'h'/,'沒有整個雪人的記號了');assert.doesNotMatch(sql,/delete from|drop table|drop column/);
 assert.match(sql,/tell_gone=chipped is null/,'全部沒了才說不見');assert.match(sql,/revoke all on function public\.papa_snow_helped\(jsonb\),public\.papa_snow_help_kg\(jsonb\) from public,anon,authenticated/);
 for(const n of ['papa_snow_need(','papa_snow_chip(','papa_snow_save(','papa_snow_hit(','papa_snow_card(','papa_snow_tell(','papa_snow_tell_seen('])assert.ok(back.includes('function public.'+n),n);
 assert.doesNotMatch(site+field,/整個雪人不見|會整個不見|\bbot\b/);assert.match(field,/old==='auto'&&p\.t==='b'\)p\.help=1/,'舊版記在手機裡、剛幫忙堆的也認得');
});
test('像不像同一個雪人：一半以上的雪球還在就算同一個',()=>{
 const W=(...p)=>({v:3,p}),b=(r,on=-1)=>['b',on,0,-50,r];
 assert.equal(alike(W(b(40),b(30,0)),W(b(40),b(30,0),b(20,1))),true);assert.equal(alike(W(b(40),b(30,0)),W(b(40),b(33,0))),true);assert.equal(alike(W(b(40),b(30,0)),W(b(60))),false);assert.equal(alike(W(['a',-1,0,0,1,0,2,'cat']),W(b(9))),false);
});
test('換了沒的記號照樣過得了伺服器的檢查，不用重新部署',async()=>{
 calls.length=0;await api.handle(player,{op:'snowSave',saveId:save,work:{v:3,p:[['b',-1,0,-40,40,1,'same:'+save],['b',0,0,-90,20]]},words:'',made:1,kg:50});assert.deepEqual(calls[0][1].new_work.p[0],['b',-1,0,-40,40,1,'same:'+save]);
});
test('誰砸的：平常一句，詳情一行一件事；沒掉雪、沒扣公斤就不寫',()=>{
 assert.equal(tollOf({hits:26,lost_n:1,lost_kg:0}).say,'一共被砸 26 下，掉了 1 塊雪。');assert.equal(tollOf({hits:1200}).say,'一共被砸 1,200 下。');assert.equal(tollOf({hits:900,lost_n:3},true).say,'一共被砸 900 下，整個砸光了。');
 const m=tollOf({hits:26,lost_n:1,lost_kg:0}).more;assert.equal(m.length,4);assert.match(m[2],/500 下一塊，剩最後一顆會先變小/);assert.equal(m[0],'雪球越大越痛：小顆 1 下、中顆 2 下、大顆 3 下、超大顆 5 下');assert.ok(!m.join('').includes('公斤'));assert.equal(tollOf({hits:9,lost_n:2,lost_kg:5149}).more.at(-1),'一共扣了 5,149 公斤');
});
test('還能放幾塊：上限沒變，八成才出現，塊數和線條寫先滿的那個，超過要說多少、怎麼辦',()=>{
 assert.deepEqual([TOP.pieces,TOP.items,TOP.points,TOP.size],[300,600,6000,38000]);
 const balls=n=>({v:3,p:Array.from({length:n},(_,i)=>['b',i-1,i,-20,17])}),ink=(k,n=30)=>({v:3,p:[['s',-1,0,-60,0,100,Array.from({length:k},()=>['p',1,0,0,0,'jj'.repeat(n-1)])]]}),say=w=>roomOf(usage(w))?.text||'';
 assert.equal(say(balls(200)),'');assert.equal(say(balls(260)),'還能放 40 塊');assert.equal(say(balls(290)),'快滿了，還能放 10 塊');assert.equal(say(balls(300)),'放滿了，再放就存不下');assert.equal(say(balls(312)),'超過 12 塊，存不下');
 assert.equal(tooBig(balls(300)),false);assert.equal(tooBig(balls(301)),true);assert.match(overOf(balls(312)),/多了 12 塊.*「擦掉」.*分成兩個/);assert.equal(overOf(balls(300)),'');
 assert.equal(say(ink(100)),'');assert.equal(say(ink(170)),'畫的線還剩 15%');assert.equal(say(ink(192)),'畫的線快滿了，剩 4%');assert.equal(say(ink(210)),'畫的線太多，存不下');assert.equal(tooBig(ink(200)),false);assert.equal(tooBig(ink(601,1)),true);assert.match(overOf(ink(210)),/多了 5%/);
 // 沒超過的存進去、讀出來一塊都不少；讀草稿放很寬，超過的也不切掉
 assert.equal(cleanWork(balls(300)).p.length,300);assert.equal(cleanWork(ink(200)).p[0].items.length,200);assert.equal(cleanWork(balls(312),DRAFT).p.length,312);assert.equal(cleanWork(ink(2500,2),DRAFT).p[0].items.length,2500);
 for(const t of ['還能放 40 塊',overOf(balls(312)),overOf(ink(210))])assert.doesNotMatch(t,/[a-z]/i);
});
