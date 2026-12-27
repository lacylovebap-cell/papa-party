// 12.25-DICE.1：阿碧骰子（首頁、抽一首、小遊戲共用）、抽到先看再加、清單小註記、跨主播點歌的一排一位。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {appContext} from './support/app-deps.js';
import {spin,diceHtml,rollFace,createDiceSound,createDiceTray,TRAY_COUNTS,ROLL_MS} from '../src/dice-cat.js';
import {diceResult,DICE_COUNTS} from '../src/dice-game.js';
import {ensureDiceStyle} from '../src/games.js';
import {queueAddNotes,queueAddShape} from '../src/queue-add.js';
import {abiMuted} from '../src/abi.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),app=read('src/app.js'),h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// 用角度自己算一次：轉完之後，正前方是哪一面。
const rad=d=>d*Math.PI/180,mul=(a,b)=>a.map(r=>[0,1,2].map(j=>r[0]*b[0][j]+r[1]*b[1][j]+r[2]*b[2][j]));
const RX=d=>{const c=Math.cos(rad(d)),s=Math.sin(rad(d));return [[1,0,0],[0,c,-s],[0,s,c]];},RY=d=>{const c=Math.cos(rad(d)),s=Math.sin(rad(d));return [[c,0,s],[0,1,0],[-s,0,c]];},RZ=d=>{const c=Math.cos(rad(d)),s=Math.sin(rad(d));return [[c,-s,0],[s,c,0],[0,0,1]];};
// 每一面朝外的方向（和 dice-cat.css 的六個面一致：正 1、上 2、右 3、左 4、下 5、背 6）。
const NORMAL={1:[0,0,1],2:[0,-1,0],3:[1,0,0],4:[-1,0,0],5:[0,1,0],6:[0,0,-1]};
const front=m=>Number(Object.keys(NORMAL).find(n=>{const v=NORMAL[n];return m[2][0]*v[0]+m[2][1]*v[1]+m[2][2]*v[2]>.99;}));
const pose=n=>{const [,x,y]=diceHtml({face:n}).match(/--dicecat-face:rotateX\((-?\d+)deg\) rotateY\((-?\d+)deg\)/);return mul(RX(+x),RY(+y));};
test('骰子六個面都轉得到正面；從哪一面滾到哪一面，起點和終點都接得上',()=>{
 for(let n=1;n<=6;n++)assert.equal(front(pose(n)),n);
 for(let from=1;from<=6;from++)for(let to=1;to<=6;to++){const [x,y,z]=spin(from,to),start=mul(mul(mul(RX(x),RY(y)),RZ(z)),pose(to));assert.ok(start.every((r,i)=>r.every((v,j)=>Math.abs(v-pose(from)[i][j])<1e-9)),from+'→'+to+' 一開始要是原本那一面');assert.ok(Math.abs(x)>=270&&Math.abs(z)>=90,'真的有翻滾');}
 const css=read('src/dice-cat.css');for(const [n,turn] of [[2,'rotateX(90deg)'],[3,'rotateY(90deg)'],[4,'rotateY(-90deg)'],[5,'rotateX(-90deg)'],[6,'rotateY(180deg)']])assert.ok(css.includes('.dicecat-cube>:nth-of-type('+n+'){transform:'+turn+' translateZ('));
});
test('每一面機會一樣；1 點是阿碧原圖，2～6 是爪印而且數量對；滾動長度和樣式一致',()=>{
 assert.deepEqual([0,.17,.34,.5,.67,.99].map(x=>rollFace(()=>x)),[1,2,3,4,5,6]);
 const css=read('src/dice-cat.css');assert.match(css,/nth-of-type\(1\)\{background-image:url\('\.\.\/assets\/abi\/face\.webp/);
 for(let n=2;n<=6;n++)assert.equal((css.match(new RegExp('\\.dicecat-cube>dicecat-side:nth-of-type\\('+n+'\\)\\{[^}]*--m:([^}]*)\\}'))[1].match(/var\(--paw\)/g)||[]).length,n,n+' 點就要有 '+n+' 個爪印');
 assert.equal(ROLL_MS,950);assert.match(css,/var\(--dicecat-ms,\.95s\)/);
 assert.match(diceHtml({face:3,from:1}),/class="dicecat is-rolling"/);assert.doesNotMatch(diceHtml({face:3}),/is-rolling|--dicecat-from/);assert.match(diceHtml(),/aria-hidden="true"/);
});
function speaker(){
 const played=[],store=new Map(),window={localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},fetch:async url=>({ok:true,arrayBuffer:async()=>String(url).match(/abi\/([a-z-]+)\.m4a/)[1]}),AudioContext:class{state='running';currentTime=10;destination={};createGain(){return {gain:{value:1,setTargetAtTime(){}},connect(){}};}decodeAudioData(b,ok){ok(b);}createBufferSource(){const src={playbackRate:{value:1},connect(){},stop(){src.stopped=true;},start(at){played.push([src.buffer,Math.round((at-10)*100)/100,src]);}};return src;}}};
 return {window,played,store,settle:()=>new Promise(r=>setTimeout(r,5))};
}
test('音效只有阿碧的喵聲：滾一聲、停一聲，骰到阿碧再多叫；重抽會先收掉上一聲；關掉就完全沒聲音，也記得住',async()=>{
 const s=speaker(),sound=createDiceSound({window:s.window});assert.equal(sound.on(),true,'一開始是開的');
 sound.roll(0);await s.settle();assert.deepEqual(s.played.map(p=>p.slice(0,2)).sort((a,b)=>a[1]-b[1]),[['meow-soft',0],['meow',.95]]);
 const first=s.played.map(p=>p[2]);s.played.length=0;sound.roll(1);await s.settle();assert.ok(first.every(src=>src.stopped));assert.equal(s.played.length,3);
 s.played.length=0;sound.roll(5,{ms:1400});await s.settle();assert.equal(s.played.length,5,'最多多叫三聲');assert.equal(s.played.find(p=>p[0]==='meow')[1],1.4);
 s.played.length=0;assert.equal(sound.toggle(),false);sound.roll(1);sound.done();await s.settle();assert.equal(s.played.length,0);assert.equal(createDiceSound({window:s.window}).on(),false);
 s.store.clear();const hushed=createDiceSound({window:s.window,muted:()=>true});hushed.roll(1);await s.settle();assert.equal(s.played.length,0,'阿碧關靜音，首頁骰子也安靜');
 assert.doesNotThrow(()=>createDiceSound({window:{}}).roll(1),'沒有音效功能的瀏覽器照樣能骰');
});
test('首頁骰子跟著小阿碧的靜音：只有自己關過才算，主播和玩家分開記',()=>{
 const make=values=>({localStorage:{getItem:k=>values[k]??null}});
 assert.equal(abiMuted(make({}),true),false);assert.equal(abiMuted(make({'pa-abi-sound':'0'}),false),true);assert.equal(abiMuted(make({'pa-abi-sound':'0'}),true),false);assert.equal(abiMuted(make({'pa-abi-sound-m':'0'}),true),true);assert.equal(abiMuted({},false),false);
});
test('骰盤：滾完才交出點數，幾顆就幾個；滾到一半又重來，舊的那次作廢；系統關動畫就直接出結果',async()=>{
 const box={dataset:{},innerHTML:'',classes:new Set(),classList:{add(c){box.classes.add(c);},toggle(c,on){on?box.classes.add(c):box.classes.delete(c);}}};let calm=false;const timers=[],window={matchMedia:()=>({matches:calm}),setTimeout:(fn,ms)=>timers.push([fn,ms])},heard=[];
 let seed=0;const tray=createDiceTray(box,{window,random:()=>(seed=(seed+.37)%1),sound:{roll:(cats,o)=>heard.push([cats,o.ms])}});
 tray.show(3);assert.equal((box.innerHTML.match(/class="dicecat"/g)||[]).length,3);assert.deepEqual(tray.faces,[]);
 const old=tray.roll(5);assert.equal((box.innerHTML.match(/is-rolling/g)||[]).length,5);assert.ok(box.classes.has('is-throwing'));const again=tray.roll(3);for(const [fn] of timers.splice(0))fn();
 assert.equal(await old,null);const faces=await again;assert.equal(faces.length,3);assert.ok(faces.every(n=>n>=1&&n<=6));assert.deepEqual(tray.faces,faces);assert.ok(!box.classes.has('is-throwing'));
 assert.equal(heard.at(-1)[0],faces.filter(n=>n===1).length);assert.ok(heard.at(-1)[1]>ROLL_MS,'最後一顆停下來才喵');
 calm=true;assert.equal((await tray.roll(1)).length,1);assert.equal(timers.length,0);assert.equal(heard.at(-1)[1],0);assert.deepEqual(DICE_COUNTS.filter(n=>!TRAY_COUNTS.includes(n)),[]);
});
test('小遊戲阿碧骰子：可以選 1、3、5 顆，加總點數、數阿碧，三顆一樣、順子、阿碧到齊有特別的話',()=>{
 assert.deepEqual(DICE_COUNTS,[1,3,5]);assert.deepEqual(diceResult([4]),{sum:4,cats:0,title:'',lucky:false});assert.equal(diceResult([1]).lucky,true);
 assert.deepEqual(diceResult([1,3,6]),{sum:10,cats:1,title:'',lucky:false});assert.equal(diceResult([4,4,4]).title,'3 顆都是 4！');assert.equal(diceResult([1,1,1]).title,'3 隻阿碧到齊！');
 assert.equal(diceResult([2,5,3,4,6]).title,'順子！');assert.equal(diceResult([1,2,3]).title,'','三顆不算順子');assert.equal(diceResult([1,1,1,1,1]).sum,5);
 const games=read('src/games.js');assert.match(games,/data-gm=\\?"dice\\?"/);assert.match(games,/if\(S\.screen==='dice'\)\{if\(!body\.querySelector\('\.dg-tray'\)\)/,'小魚數字更新不會打斷正在滾的骰子');
});

test('頁面開很久沒重整：舊頁面沒有骰子的樣式時，小遊戲自己補上，骰子才不會整個看不見；已經有就不重複載',()=>{
 // 假的 querySelector：照選擇器裡寫的網址片段比對，才分得出新舊版樣式。
 const page=link=>{const added=[];return {added,querySelector:q=>link&&String(link.href||'').includes(q.match(/href\*="([^"]+)"/)[1])?link:null,createElement:()=>({}),head:{append:x=>added.push(x)}};};
 const old=page(null);assert.equal(ensureDiceStyle(old),true);assert.equal(old.added.length,1);assert.equal(old.added[0].rel,'stylesheet');assert.match(old.added[0].href,/\/src\/dice-cat\.css\?v=/);
 const now=read('src/games.js').match(/dice-cat\.css\?v=[^']+/)[0];
 const broken=page({href:'https://paparty.app/src/'+now,sheet:null});assert.equal(ensureDiceStyle(broken),true,'那份樣式沒載成功也補一次');
 const ready=page({href:'https://paparty.app/src/'+now,sheet:{}});assert.equal(ensureDiceStyle(ready),false);assert.equal(ready.added.length,0);
 const stale=page({href:'https://paparty.app/src/dice-cat.css?v=12.26-FATE.1',sheet:{}});assert.equal(ensureDiceStyle(stale),true,'舊頁面載的是舊版樣式，名稱對不上，要補新的');
 // 兩個地方要載同一個版本，才不會抓到兩份不一樣的。
 const version=file=>read(file).match(/dice-cat\.css\?v=([^']+)'/)[1];assert.equal(version('src/games.js'),version('src/app.js'));
 assert.match(read('src/games.js'),/document\.head\.append\(style\);\s*ensureDiceStyle\(document\);/,'打開小遊戲時真的有做這個檢查');
});

const now=Date.parse('2026-12-25T13:00:00Z'),ago=hours=>new Date(now-hours*3600000).toISOString(),done=(songId,hours)=>({songId,status:'completed',at:ago(hours),completedAt:ago(hours)});
test('清單小註記：半首、占幾首、冠歌、待播已經有、最近唱過（同一天算今天，超過兩週不提）',()=>{
 const notes=(item,options)=>queueAddNotes(item,{now,playerName:()=>'阿明',...options});
 assert.deepEqual(notes({songId:'a'}),[]);assert.deepEqual(notes(null),[]);
 assert.deepEqual(notes({songId:'a',creditCost:.5}),[['unit','半首']]);assert.deepEqual(notes({songId:'a',creditCost:2}),[['unit','占 2 首']]);assert.deepEqual(notes({songId:'a',creditCost:1.5}),[['unit','占 1.5 首']]);
 assert.deepEqual(notes({songId:'a'},{crown:{playerId:'p2'}}),[['crown','👑 阿明的冠歌']]);
 assert.deepEqual(notes({songId:'a'},{queue:[{songId:'a',status:'waiting'},{songId:'b',status:'pending'}]}),[['warn','待播已經有這首']]);assert.deepEqual(notes({songId:'a'},{queue:[{songId:'a',status:'cancelled',at:ago(1)}]}),[],'取消的不算');
 const past=hours=>notes({songId:'a'},{queue:[done('a',hours),done('a',hours+90)]})[0]?.[1];
 assert.equal(past(.4),'剛剛唱過');assert.equal(past(3),'3 小時前唱過');assert.equal(past(14),'今天唱過','台北早上七點，同一天');assert.equal(past(22),'昨天唱過');assert.equal(past(72),'3 天前唱過');assert.equal(past(15*24),undefined);
});
test('抽一首：骰子只管抽，按「加入」才排；沒加就送出會提醒；送出去照原本算自帶、記成骰到的',()=>{
 const src=read('src/queue-add.js');assert.match(app,/case 'proxyDraw':globalThis\.__drawPrefetch\?\.\(\);queueAdd\.roll\(\);break;/);
 assert.match(src,/data-qa="roll"/);assert.match(src,/data-qa="take"/);assert.match(src,/還沒加入，要的話先按「加入」/);assert.match(src,/selfProvided:draw,source:draw\?'proxy_draw':''/);
 const roll=src.slice(src.indexOf(' function roll(){'),src.indexOf(' // 加入後卡片就收起來'));assert.doesNotMatch(roll,/\badd\(/,'抽的時候不能碰清單');
});

test('時間備註：只是打備註、改時間，清單不會重畫（重畫會把正在打的那一格換掉）；真的有變才重畫',()=>{
 const row={key:1,songId:'a',playerId:'p1',kind:'saved',pairSongId:'',selfProvided:false,completed:false,at:'',note:''},song=id=>({title:'歌'+id,creditCost:1}),shape=(patch={},options={})=>queueAddShape([{...row,...patch}],{opened:1,solo:true,song,...options}),base=shape();
 assert.equal(shape({note:'生日快樂'}),base);assert.equal(shape({at:'2026-12-25T21:00'}),base);
 for(const patch of [{kind:'live'},{completed:true},{selfProvided:true},{pairSongId:'b'},{playerId:'p2'},{key:2}])assert.notEqual(shape(patch),base,JSON.stringify(patch));
 assert.notEqual(shape({},{opened:null}),base);assert.notEqual(queueAddShape([row,{...row,key:2}],{opened:1,solo:true,song}),base);
 const src=read('src/queue-add.js'),cart=src.slice(src.indexOf(' function paintCart(){'),src.indexOf(' function paintGo(){'));assert.ok(cart.indexOf('box.dataset.shape===shape')>0&&cart.indexOf('box.dataset.shape===shape')<cart.indexOf('box.innerHTML=html'),'先比對，一樣就不重畫');
 assert.match(src,/if\(view\.opened\)startNote\(row\.key\)/,'打開就把游標放進備註');
});
test('新增存歌：少用的兩個勾選平常收著，名字是白話；舊紀錄有勾才自動打開，存的欄位跟以前一樣',()=>{
 const line=start=>app.split(/\r?\n/).find(x=>x.startsWith(start)),ctx=appContext({h});vm.runInContext(line('const check=')+'\n'+line('function notTodayHtml('),ctx);
 const html=p=>{ctx.p=p;return vm.runInContext('notTodayHtml(p)',ctx);},plain=html({});
 assert.match(plain,/^<details class="ld-more"><summary>不是今天收到的？<\/summary>/);assert.match(plain,/name="openingBalance" >以前就有的存歌/);assert.match(plain,/name="accounting_adjustment" >更正之前記錯的/);assert.doesNotMatch(plain,/初始存歌|人工補正|checked/);
 assert.match(html({openingBalance:true}),/^<details class="ld-more" open>.*name="openingBalance" checked/);assert.match(html({note:'初始存歌'}),/name="openingBalance" checked/);assert.match(html({accounting_adjustment:true}),/ open>.*name="accounting_adjustment" checked/);
 assert.match(app,/openingBalance:f\.has\('openingBalance'\),accounting_adjustment:f\.has\('accounting_adjustment'\)/);
});
test('新增存歌的快捷鍵：只寫首數，不重複寫「一般 2 首」；10 首寫金牌；自己取的名字才留',()=>{
 const line=start=>app.split(/\r?\n/).find(x=>x.startsWith(start)),ctx=appContext({h});vm.runInContext(line('const planExtra='),ctx);const extra=(units,name)=>{ctx.p={units,name};return vm.runInContext('planExtra(p)',ctx);};
 for(const [units,name] of [[2,'一般 2 首'],[3,'3 首'],[6,'6首'],[6,' 一般6首 '],[2,'']])assert.equal(extra(units,name),'',name);
 assert.equal(extra(10,'🏅 金牌歌單'),'🥇 金牌');assert.equal(extra(10,'10 首'),'🥇 金牌');assert.equal(extra(3,'早鳥 3 首'),'早鳥');assert.equal(extra(5,'生日歌單'),'生日歌單');
 assert.doesNotMatch(app,/\[name=note\]'\)\.value=p\.name/,'自己打的備註不能被快捷鍵蓋掉');
});
test('存歌都是整數：新增存歌、分配歌單一次加減 1；以前留下來的半首紀錄還編輯得了',()=>{
 const line=start=>app.split(/\r?\n/).find(x=>x.startsWith(start)),ctx=appContext({h});vm.runInContext(line('const creditStep='),ctx);const step=n=>{ctx.n=n;return vm.runInContext('creditStep(n)',ctx);};
 assert.deepEqual([1,-3,10,'6'].map(step),[1,1,1,1]);assert.equal(step(1.5),.5);assert.equal(step('-0.5'),.5);
 assert.match(line('function addLedger('),/step="'\+creditStep\(p\.amount\?\?1\)\+'"/);assert.match(line('function allocateDialog('),/'min="1" step="1" required '/);
});
test('只有骰子的按鈕不能用 filter 或透明度：Safari 會把立體骰子畫成一塊素色',()=>{
 assert.match(read('src/dice-cat.css'),/button:is\(\.dice-button,\.qd-btn\):has\(>\.dicecat\)\{filter:none!important/);
 for(const rule of read('src/queue-plus.css').match(/[^{}]*\.qd-btn[^{}]*\{[^}]*\}/g))assert.doesNotMatch(rule,/filter:|opacity:/,rule.slice(0,80));
 assert.doesNotMatch(read('src/games.css').match(/@keyframes gm-appear\{.*\}/)[0],/opacity/);
});

function crossHtml(rows,total,page=0,picks=new Map()){
 const line=start=>app.split(/\r?\n/).find(x=>x.startsWith(start)),fn=app.slice(app.indexOf('function crossSummaryHtml(){'),app.indexOf('function renderCrossStreamers(){'));
 const ctx=appContext({h,crossView:{rows,total,page,selected:new Map([['r1',rows[0]]]),picks},songLabel:s=>s.title+'－'+s.artist,button:(label,act,id='',cls='',extra='')=>'<button data-act="'+act+'" data-id="'+id+'" '+extra+'>'+label+'</button>'});
 vm.runInContext(line('const crossStatusName=')+'\n'+line('const crossBookButton=')+'\n'+fn,ctx);return vm.runInContext('crossSummaryHtml()',ctx);
}
test('跨主播點歌：一位一排，狀態一眼看得出來；暫停的不能勾；只有一頁不放頁碼，超過才放',()=>{
 const room=(id,status,extra={})=>({streamerId:id,slug:id,name:'主播<'+id,status,storedCredits:5,waitingCount:0,waitingTitle:'',...extra}),rows=[room('r1','idle',{waitingCount:2,waitingTitle:'慢冷'}),room('r2','paused'),room('r3','preparing')],one=crossHtml(rows,3);
 assert.equal((one.match(/<div class="cross-room-option[ "]/g)||[]).length,3);assert.match(one,/data-cross-room="r1" checked/);assert.match(one,/data-cross-room="r2"[^>]*disabled/);assert.match(one,/存歌 5 首 · 待播 2 首：慢冷/);assert.match(one,/cr-state is-paused">暫停點歌/);assert.match(one,/主播&lt;r1/);assert.doesNotMatch(one,/主播<r1|pagination|下一頁/);
 // 12.27-BOOK.1 名字前面沒有圓圈字；每位都有「歌本」，暫停點歌的也能看；選好的歌寫在下面，沒勾的不寫
 assert.doesNotMatch(one,/cr-av|cr-pick/);assert.deepEqual([...one.matchAll(/data-act="crossBook" data-id="(\w+)"/g)].map(m=>m[1]),['r1','r2','r3']);assert.match(one,/aria-label="看主播&lt;r1的歌本"/);
 const song={title:'<歌>',artist:'歌手'},picked=crossHtml(rows,3,0,new Map([['r1',song],['r3',song]]));assert.equal((picked.match(/cr-pick/g)||[]).length,1);assert.match(picked,/cr-pick">🎵 &lt;歌&gt;－歌手/);
 const many=crossHtml(rows,41,1);assert.match(many,/第 2 頁 · 共 41 位主播/);assert.match(many,/下一頁/);
});

test('骰子的名稱不能用 ad、ads 開頭：擋廣告外掛的清單有 .ad-spot 這種規則，會整顆藏起來（12.28-DICE.4）',()=>{
 const box={classList:{add(){},toggle(){}},dataset:{}};createDiceTray(box,{window:{}}).show(5);
 for(const markup of [diceHtml({face:3,from:1}),box.innerHTML]){
  assert.doesNotMatch(markup,/<\/?ads?[-\s>]/,'標籤名稱');
  for(const [,value] of markup.matchAll(/class="([^"]*)"/g))for(const name of value.split(' '))assert.doesNotMatch(name,/^ads?([-_]|$)/,'class '+name);
 }
 // 全站的樣式表也一起看住：之後新做的功能同樣不能取這種名字。
 for(const file of fs.readdirSync(new URL('../src/',import.meta.url)).filter(f=>f.endsWith('.css')))
  assert.doesNotMatch(read('src/'+file).replace(/\/\*[\s\S]*?\*\//g,'').replace(/url\([^)]*\)/g,''),/\.ads?(?![A-Za-z0-9])/,file);
});
