import test from 'node:test';
import assert from 'node:assert/strict';
import {usableTags,SIGNS,SIGN_NAMES,signFromBirthday,taipeiDay,buildPrompt,normalizeSign,relaxedTagSets,requestAbility,recommendReason} from '../src/zodiac-core.js';
import {createZodiacApi} from '../supabase/functions/party-api/zodiac-api.js';
import {createZodiac} from '../src/zodiac.js';

const VOCAB=['溫暖','療癒','抒情','輕柔','慢歌','歡樂','輕快','熱血','舞曲'];
const facet=(n,t)=>({stars:n,text:t+'，這一天適合慢慢整理自己的步調，不必急著做決定。'});
const fortune=(sign='獅子座',over={})=>({sign,headline:'慢一點，也能走得很好',overall:facet(4,'整體'),love:facet(5,'愛情'),work:facet(3,'工作'),money:facet(3,'財運'),social:facet(4,'人際'),
 mood:'今天心裡可能有一點想放鬆，適合把注意力放回自己身上，不必勉強迎合別人。',caution:'避免把情緒累積到晚上才爆發。',advice:'先完成最重要的一件事，再留時間給自己。',luckyColor:'薰衣草紫',luckyNumber:7,
 music:{mood:'溫暖療癒',atmosphere:'安靜陪伴的夜晚',genres:['抒情','輕音樂'],tempo:'慢板',prefer:['溫暖','療癒','抒情'],exclude:['舞曲'],why:'今天運勢偏向需要放鬆與陪伴，輕柔的慢歌比較不會增加壓力。'},...over});

test('星座換算：邊界日期、閏日與無效生日',()=>{
 const n=md=>signFromBirthday(md)?.name;
 assert.equal(n('03-21'),'牡羊座');assert.equal(n('04-19'),'牡羊座');assert.equal(n('04-20'),'金牛座');
 assert.equal(n('12-21'),'射手座');assert.equal(n('12-22'),'摩羯座');assert.equal(n('01-19'),'摩羯座');assert.equal(n('01-20'),'水瓶座');
 assert.equal(n('02-18'),'水瓶座');assert.equal(n('02-19'),'雙魚座');assert.equal(n('02-29'),'雙魚座');assert.equal(n('03-20'),'雙魚座');
 assert.equal(n('07-23'),'獅子座');assert.equal(n('08-22'),'獅子座');
 for(const bad of ['','13-01','02-30','4-1',null,undefined,'abcd'])assert.equal(signFromBirthday(bad),null);
 for(let m=1;m<=12;m++)for(let d=1;d<=[31,29,31,30,31,30,31,31,30,31,30,31][m-1];d++)assert.ok(signFromBirthday(String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')),m+'-'+d);
 assert.equal(SIGNS.length,12);
});
test('日期以台灣時區為準，UTC 16:00 就是隔天',()=>{
 assert.equal(taipeiDay(Date.parse('2026-12-05T15:59:59Z')),'2026-12-05');
 assert.equal(taipeiDay(Date.parse('2026-12-05T16:00:00Z')),'2026-12-06');
});
test('提示詞只含日期、單一星座與標籤名稱',()=>{
 const p=buildPrompt('2026-12-05','獅子座',VOCAB);
 assert.match(p,/獅子座/);assert.match(p,/溫暖、療癒/);assert.doesNotMatch(p,/牡羊座/);assert.doesNotMatch(p,/playerId|密碼|私訊/);
 assert.throws(()=>buildPrompt('2026-12-05','不存在座',VOCAB));
});
test('AI 回傳驗證：過濾不存在的標籤，拒絕不完整或星座不符的內容',()=>{
 const ok=normalizeSign(JSON.stringify(fortune('獅子座',{music:{...fortune().music,prefer:['溫暖','自創標籤','療癒'],exclude:['舞曲','亂寫']}})),'獅子座',VOCAB);
 assert.deepEqual(ok.music.prefer,['溫暖','療癒']);assert.deepEqual(ok.music.exclude,['舞曲']);assert.equal(ok.symbol,'♌');
 assert.equal(normalizeSign('```json\n'+JSON.stringify(fortune())+'\n```','獅子座',VOCAB).sign,'獅子座');
 assert.throws(()=>normalizeSign(fortune('牡羊座'),'獅子座',VOCAB),/不符/);
 assert.throws(()=>normalizeSign(fortune('獅子座',{love:{stars:5,text:'短'}}),'獅子座',VOCAB),/不完整/);
 assert.throws(()=>normalizeSign(fortune('獅子座',{love:{stars:9,text:'x'.repeat(30)}}),'獅子座',VOCAB),/不完整/);
 assert.throws(()=>normalizeSign(fortune('獅子座',{music:{...fortune().music,prefer:['全是自創']}}),'獅子座',VOCAB),/標籤/);
 assert.throws(()=>normalizeSign('不是 JSON','獅子座',VOCAB),/格式/);
 assert.equal(normalizeSign(fortune('獅子座',{music:{...fortune().music,prefer:[],exclude:[]}}),'獅子座',[]).music.prefer.length,0);
});
test('標籤放寬順序與點歌／提歌狀態表',()=>{
 assert.deepEqual(relaxedTagSets(['a','b','c']),[['a','b'],['a'],['b'],['c']]);
 assert.deepEqual(relaxedTagSets(['a']),[['a']]);assert.deepEqual(relaxedTagSets([]),[]);
 assert.deepEqual(requestAbility({status:'idle',storedCredits:3}),{live:true,saved:true,reason:''});
 assert.equal(requestAbility({status:'busy',storedCredits:0}).live,true);assert.equal(requestAbility({status:'busy',storedCredits:0}).saved,false);
 assert.deepEqual([requestAbility({status:'paused',storedCredits:9}).live,requestAbility({status:'paused',storedCredits:9}).saved],[false,false]);
 assert.equal(requestAbility({status:'idle',storedCredits:.5,creditCost:1}).saved,false);
 assert.match(recommendReason({mood:'溫暖療癒',tempo:'慢板'},['溫暖']),/溫暖療癒.*溫暖.*慢板/);
});

/* ── Edge：只有有人點才生成；玩家只拿到自己的星座 ── */
function edge({linked=false,birthday='08-01',key='K',gemini=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(fortune('獅子座'))}]}}]})}),failed=false,now=Date.parse('2026-12-05T04:00:00Z')}={}){
 const db=new Map(),log=[],fetched=[];
 const api=async(path,body)=>{log.push(path);
  if(path.includes('/rpc/papa_zodiac_claim')){const k=body.p_day+'|'+body.p_sign,r=db.get(k);if(!r){db.set(k,{status:'generating'});return {action:'generate'};}if(r.status==='ready')return {action:'ready',fortune:r.fortune};if(r.status==='generating')return {action:'wait'};return {action:'failed'};}
  if(path.includes('/rpc/papa_zodiac_finish'))return void db.set(body.p_day+'|'+body.p_sign,{status:'ready',fortune:body.p_fortune});
  if(path.includes('/rpc/papa_zodiac_fail'))return void db.set(body.p_day+'|'+body.p_sign,{status:'failed'});
  if(path.includes('/rpc/papa_zodiac_tag_vocabulary'))return VOCAB;
  if(path.includes('/rpc/papa_zodiac_ready_signs'))return [...db].filter(([k,v])=>k.startsWith(body.p_day)&&v.status==='ready').map(([k])=>k.split('|')[1]);
  if(path.startsWith('/rest/v1/papa_v2_entities')){
   // 正式資料庫的玩家資料 space_id 是空的：只有「空或 space-001」的查法才查得到，用 space_id=eq.space-001 會落空。
   const strict=/space_id=eq\.space-001/.test(path)&&!/or=\(/.test(path);
   if(strict||birthday===null)return [];
   if(/playerId=in\.\(LEG1\)/.test(path))return [{birthday}];
   return /data-%3E%3EplayerId=eq\.P1/.test(path)?[{birthday}]:[];
  }
  if(path.startsWith('/rest/v1/papa_account_legacy_players'))return linked?[{legacy_player_id:'LEG1'}]:[];
  throw Error('unexpected '+path);};
 const fetchImpl=async(url,init)=>{fetched.push({url,init});return gemini(url,init);};
 const zodiac=createZodiacApi({api,env:k=>({GEMINI_API_KEY:key}[k]),fetchImpl,now:()=>now,sleep:async()=>{}});
 return {zodiac,db,log,fetched};
}
const player={role:'player',playerId:'P1',spaceId:'space-001'},manager={role:'streamer_admin',streamer_id:'papa',spaceId:'space-001'};
test('沒人點就不會叫 AI；玩家只算自己的星座、前端傳的星座被忽略',async()=>{
 const e=edge();
 assert.equal(e.fetched.length,0);
 const r=await e.zodiac.get(player,{sign:'牡羊座'});
 assert.equal(r.status,'ready');assert.equal(r.sign,'獅子座');assert.equal(e.fetched.length,1);
 assert.equal(e.db.size,1);
 const again=await e.zodiac.get(player,{});
 assert.equal(again.status,'ready');assert.equal(e.fetched.length,1,'同一天同一星座只生成一次');
 const body=JSON.parse(e.fetched[0].init.body);
 assert.doesNotMatch(JSON.stringify(body),/P1|playerId|08-01/);
 assert.equal(e.fetched[0].init.headers['x-goog-api-key'],'K');assert.doesNotMatch(e.fetched[0].url,/K$|key=/);
});
test('玩家沒有生日：請他設定，不猜星座、不叫 AI',async()=>{
 const e=edge({birthday:null});const r=await e.zodiac.get(player,{});
 assert.equal(r.status,'needBirthday');assert.equal(e.fetched.length,0);
 const bad=edge({birthday:'13-40'});assert.equal((await bad.zodiac.get(player,{})).status,'needBirthday');
});
test('主播總覽不叫 AI；點哪個才算哪個；快取後不重算',async()=>{
 const e=edge({gemini:async(u,i)=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(fortune(/天蠍座/.test(i.body)?'天蠍座':'獅子座'))}]}}]})})});
 const o=await e.zodiac.get(manager,{});assert.deepEqual(o,{status:'overview',day:'2026-12-05',ready:[]});assert.equal(e.fetched.length,0);
 assert.equal((await e.zodiac.get(manager,{sign:'天蠍座'})).fortune.sign,'天蠍座');assert.equal(e.fetched.length,1);
 await e.zodiac.get(manager,{sign:'天蠍座'});assert.equal(e.fetched.length,1);
 assert.deepEqual((await e.zodiac.get(manager,{})).ready,['天蠍座']);
 await assert.rejects(e.zodiac.get(manager,{sign:'假星座'}),/星座不正確/);
 await assert.rejects(e.zodiac.get(null,{}),/請先登入/);
 await assert.rejects(e.zodiac.get({role:'guest'},{}),/權限/);
});
test('額度用完或失敗：停止、不重試、不快取壞資料；跨日會是另一天',async()=>{
 const e=edge({gemini:async()=>({ok:false,status:429})});
 assert.equal((await e.zodiac.get(manager,{sign:'獅子座'})).status,'unavailable');assert.equal(e.fetched.length,1);
 assert.equal((await e.zodiac.get(manager,{sign:'獅子座'})).status,'unavailable');assert.equal(e.fetched.length,1,'失敗後不立刻再叫 AI');
 const noKey=edge({key:''});assert.equal((await noKey.zodiac.get(manager,{sign:'獅子座'})).status,'unavailable');assert.equal(noKey.fetched.length,0);
 const junk=edge({gemini:async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"sign":"獅子座"}'}]}}]})})});
 assert.equal((await junk.zodiac.get(manager,{sign:'獅子座'})).status,'unavailable');assert.equal([...junk.db.values()][0].status,'failed');
 const wait=edge();wait.db.set('2026-12-05|獅子座',{status:'generating'});assert.equal((await wait.zodiac.get(manager,{sign:'獅子座'})).status,'generating');assert.equal(wait.fetched.length,0);
 const night=edge({now:Date.parse('2026-12-05T16:30:00Z')});assert.equal((await night.zodiac.get(manager,{sign:'獅子座'})).day,'2026-12-06');
});

/* ── 前端：每位主播獨立抽歌、重抽只影響該主播、不再呼叫 AI ── */
function fakeDom(){
 const listeners={},docListeners={};
 const dialog={className:'',innerHTML:'',open:false,listeners,addEventListener:(t,f)=>listeners[t]=f,showModal(){this.open=true;},close(){this.open=false;},querySelector:()=>null,querySelectorAll:()=>[]};
 const document={createElement:()=>dialog,body:{append(){}},addEventListener:(t,f)=>docListeners[t]=f};
 return {document,dialog,click:(zd,data={})=>listeners.click({target:{closest:()=>({dataset:{zd,...data}})}}),
  pick:(id,checked=true)=>listeners.change({target:{dataset:{zdRoom:id},checked}})};
}
function ui({rooms,songs,confirm=()=>true}){
 const d=fakeDom(),calls=[],toasts=[];
 const api=async b=>{calls.push(b);
  if(b.op==='zodiacDaily')return {status:'ready',day:taipeiDay(),sign:'獅子座',fortune:fortune()};
  if(b.op==='playerStreamerSummary')return {rows:rooms,total:rooms.length};
  if(b.op==='playerSongChoices'){const list=(songs[b.streamer]||[]).filter(s=>b.tags.every(t=>s.tags.includes(t)));return {rows:list.length?[list[calls.length%list.length]]:[],total:list.length};}
  if(b.op==='requestBatchQuote')return {results:b.jobs.map(j=>({streamer:j.streamer,ok:true,quotes:[{title:'歌',kind:j.rows[0].kind,creditCost:1,price:100,double:50}]}))};
  if(b.op==='requestsBatch')return {results:b.jobs.map(j=>({streamer:j.streamer,ok:true}))};
  throw Error('unexpected '+b.op);};
 const z=createZodiac({document:d.document,api,toast:t=>toasts.push(t),context:()=>({loggedIn:true,identity:'acc1',demo:false,manager:false}),saveSelf:async()=>{},songSelection:s=>({title:s.title,artist:s.artist||''}),revision:()=>7,refresh:async()=>{},confirmText:confirm});
 return {...d,z,calls,toasts,html:()=>d.dialog.innerHTML};
}
const song=(id,title,tags)=>({songId:id,title,artist:'歌手',tags,creditCost:1});
const R=(id,name,status,credits)=>({streamerId:id,slug:id,name,status,storedCredits:credits,waitingCount:0});
test('玩家端沒有星座選擇器，只顯示自己的運勢',async()=>{
 const t=ui({rooms:[R('a','主播A','idle',2)],songs:{}});await t.z.openPlayer();
 assert.match(t.html(),/獅子座/);assert.match(t.html(),/今日音樂指南/);assert.doesNotMatch(t.html(),/data-zd="sign"|牡羊座|金牛座/);
 assert.equal(t.calls.filter(c=>c.op==='zodiacDaily').length,1);assert.equal(t.calls[0].sign,undefined);
});
test('多位主播各自獨立抽歌，重抽只影響指定主播，也不再叫 AI',async()=>{
 const songs={a:[song('a1','甲歌',['溫暖','療癒']),song('a2','乙歌',['溫暖','療癒'])],b:[song('b1','丙歌',['抒情'])],c:[song('c1','丁歌',['舞曲','溫暖'])]};
 const t=ui({rooms:[R('a','主播A','idle',2),R('b','主播B','busy',0),R('c','主播C','paused',5)],songs});
 await t.z.openPlayer();t.pick('a');t.pick('b');t.pick('c');await t.click('draw');
 const draws=t.calls.filter(c=>c.op==='playerSongChoices');
 for(const c of draws){assert.equal(c.random,true);assert.ok(['a','b','c'].includes(c.streamer));}
 const used=id=>draws.filter(c=>c.streamer===id);
 assert.ok(used('a').length&&used('b').length);
 const html=t.html();
 assert.match(html,/主播A/);assert.match(html,/主播B/);assert.match(html,/今日專屬抽歌結果/);
 assert.match(html,/丙歌/,'主播B 只有抒情，放寬後抽到');
 assert.doesNotMatch(html,/丁歌/,'丁歌含排除標籤「舞曲」，且主播C 暫停，不應被抽中');
 assert.match(html,/沒有符合今天音樂方向/);
 const beforeAi=t.calls.filter(c=>c.op==='zodiacDaily').length,beforeOtherDraws=used('b').length+used('c').length;
 await t.click('redraw',{room:'a'});
 assert.equal(t.calls.filter(c=>c.op==='zodiacDaily').length,beforeAi,'重抽不叫 AI');
 assert.equal(used('b').length+used('c').length,beforeOtherDraws,'重抽只動主播A');
});
test('點歌／提歌：離線都不能、在線沒存歌只能點歌、只送給指定主播',async()=>{
 const songs={a:[song('a1','甲歌',['溫暖'])],b:[song('b1','乙歌',['溫暖'])],c:[song('c1','丙歌',['溫暖'])]};
 const t=ui({rooms:[R('a','主播A','idle',2),R('b','主播B','busy',0),R('c','主播C','paused',9)],songs});
 await t.z.openPlayer();for(const id of ['a','b','c'])t.pick(id);await t.click('draw');
 const html=t.html(),card=id=>html.split('<article class="zd-rc">').find(x=>x.includes('主播'+id.toUpperCase()));
 const disabled=(c,act)=>new RegExp('data-zd="'+act+'" data-room="[abc]" disabled').test(c);
 assert.ok(!/data-zd="live" data-room="a" disabled/.test(html)&&!/data-zd="saved" data-room="a" disabled/.test(html),'A 在線有存歌：都可用');
 assert.ok(!/data-zd="live" data-room="b" disabled/.test(html)&&/data-zd="saved" data-room="b" disabled/.test(html),'B 在線沒存歌：只能點歌');
 assert.ok(/data-zd="live" data-room="c" disabled/.test(html)&&/data-zd="saved" data-room="c" disabled/.test(html),'C 離線：都不能');
 await t.click('live',{room:'c'});await t.click('saved',{room:'b'});
 assert.equal(t.calls.filter(c=>c.op==='requestsBatch').length,0,'不可用時前端不會送出');
 await t.click('saved',{room:'a'});
 const sent=t.calls.filter(c=>c.op==='requestsBatch');
 assert.equal(sent.length,1);assert.equal(sent[0].jobs.length,1);assert.equal(sent[0].jobs[0].streamer,'a');
 assert.equal(sent[0].jobs[0].rows[0].songId,'a1');assert.equal(sent[0].jobs[0].rows[0].kind,'saved');assert.equal(sent[0].jobs[0].rows[0].source,'cross_draw');
 await t.click('saved',{room:'a'});await t.click('live',{room:'a'});
 assert.equal(t.calls.filter(c=>c.op==='requestsBatch').length,1,'已送出的不會重複建立');
});
test('取消確認不會送出；沒有符合歌曲時不硬塞',async()=>{
 const t=ui({rooms:[R('a','主播A','idle',2)],songs:{a:[song('a1','甲歌',['熱血'])]},confirm:()=>false});
 await t.z.openPlayer();t.pick('a');await t.click('draw');
 assert.match(t.html(),/沒有符合今天音樂方向/);assert.doesNotMatch(t.html(),/甲歌/);
});

test('交給 AI 的標籤只留情緒／曲風類，去掉表情符號與主播自用標籤',()=>{
 assert.deepEqual(usableTags(['抒情','🔞','🤍','不熟🆘','新練','R&B','終極系列','性感','療癒','抒情','']),['抒情','R&B','療癒']);
 assert.deepEqual(usableTags(null),[]);
});
test('型號被汰換（404）才換下一個；429 不換型號；成功後記住可用型號',async()=>{
 const ok={ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(fortune('獅子座'))}]}}]})};
 const e=edge({gemini:async u=>/3\.5-flash-lite/.test(u)?{ok:false,status:404}:ok});
 assert.equal((await e.zodiac.get(manager,{sign:'獅子座'})).status,'ready');
 assert.deepEqual(e.fetched.map(f=>f.url.match(/models\/([^:]+)/)[1]),['gemini-3.5-flash-lite','gemini-3.8-flash']);
 const body=JSON.parse(e.fetched[1].init.body);assert.equal(body.generationConfig.thinkingConfig,undefined);
 const q=edge({gemini:async()=>({ok:false,status:429})});await q.zodiac.get(manager,{sign:'獅子座'});assert.equal(q.fetched.length,1,'額度用完不換型號重打');
 const none=edge({gemini:async()=>({ok:false,status:404})});assert.equal((await none.zodiac.get(manager,{sign:'獅子座'})).status,'unavailable');assert.equal(none.fetched.length,3);
});

test('生日讀取：舊空間玩家 space_id 為空也找得到；自己那筆沒有時用帳號綁定的玩家資料補找',async()=>{
 const e=edge();assert.equal((await e.zodiac.get(player,{})).sign,'獅子座');
 assert.ok(e.log.some(p=>/or=\(space_id\.is\.null,space_id\.eq\.space-001\)/.test(p)),'舊空間要用 space_id 為空或 space-001 查');
 const viaAccount=edge({linked:true});
 const r=await viaAccount.zodiac.get({role:'player',playerId:'P9',spaceId:'space-001',accountId:'A1'},{});
 assert.equal(r.status,'ready');assert.equal(r.sign,'獅子座');
 const none=edge({birthday:null,linked:true});
 assert.equal((await none.zodiac.get({role:'player',playerId:'P9',spaceId:'space-001',accountId:'A1'},{})).status,'needBirthday');
});

test('Google 忙線（503）：同一型號等一下再試一次，還不行換下一個型號',async()=>{
 const ok={ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(fortune('獅子座'))}]}}]})};
 let n=0;const once=edge({gemini:async()=>++n===1?{ok:false,status:503}:ok});
 assert.equal((await once.zodiac.get(manager,{sign:'獅子座'})).status,'ready');
 assert.deepEqual(once.fetched.map(f=>f.url.match(/models\/([^:]+)/)[1]),['gemini-3.5-flash-lite','gemini-3.5-flash-lite']);
 const lite=edge({gemini:async u=>/3\.5-flash-lite/.test(u)?{ok:false,status:503}:ok});
 assert.equal((await lite.zodiac.get(manager,{sign:'獅子座'})).status,'ready');
 assert.deepEqual(lite.fetched.map(f=>f.url.match(/models\/([^:]+)/)[1]),['gemini-3.5-flash-lite','gemini-3.5-flash-lite','gemini-3.8-flash']);
 const down=edge({gemini:async()=>({ok:false,status:503})});
 assert.equal((await down.zodiac.get(manager,{sign:'獅子座'})).status,'unavailable');assert.equal(down.fetched.length,6);
});

test('zodiac AI JSON tolerant parsing',async()=>{
 const {normalizeSign:n,parseAiJson}=await import('../src/zodiac-core.js');
 assert.deepEqual(parseAiJson('好的，以下是結果：\n```json\n{"a":1,}\n```\n祝你愉快'),{a:1});
 assert.deepEqual(parseAiJson('[{"a":2}]'),{a:2});
 assert.throws(()=>parseAiJson('{"a":'),/格式/);
});
test('12.24-CAT.1 只有排程傳 timeoutMs：Google 不回就丟 AI_TIMEOUT；星座照舊不設時限',async()=>{
 let seen=null;const hang=async(url,init)=>{seen=init;const e=new Error('The signal has been aborted');e.name='TimeoutError';throw e;};
 const z=createZodiacApi({api:async()=>({}),env:k=>({GEMINI_API_KEY:'k'}[k]),fetchImpl:hang,sleep:async()=>{}});
 await assert.rejects(z.ask('x',{timeoutMs:40000}),/AI_TIMEOUT/);assert.ok(seen.signal,'排程呼叫有帶時限');
 const plain=createZodiacApi({api:async()=>({}),env:k=>({GEMINI_API_KEY:'k'}[k]),fetchImpl:async(url,init)=>{seen=init;return {status:200,ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{}'}]}}]})};},sleep:async()=>{}});
 assert.equal(await plain.ask('x'),'{}');assert.equal(seen.signal,undefined,'星座不設時限');
});

test('12.28-ABI.7 有人在等的對話：一次沒回就馬上再問一次，還是沒回就放棄，總共不超過期限',async()=>{
 const good={ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text:'{"reply":"喵"}'}]}}]})},late=()=>{const e=new Error('The signal has been aborted');e.name='TimeoutError';throw e;};
 const make=answer=>{let t=0;const seen=[],z=createZodiacApi({api:async()=>({}),env:k=>({GEMINI_API_KEY:'k'}[k]),now:()=>t,sleep:async ms=>{t+=ms;},fetchImpl:async(url,init)=>{seen.push(url.match(/models\/([^:]+)/)[1]);assert.ok(init.signal,'每一次都有時限');return answer(seen.length,ms=>{t+=ms;});}});return {seen,time:()=>t,ask:()=>z.ask('x',{timeoutMs:8000,deadlineMs:15000})};};
 const once=make((n,pass)=>{if(n>1)return good;pass(8000);late();});
 assert.equal(await once.ask(),'{"reply":"喵"}');assert.deepEqual(once.seen,['gemini-3.5-flash-lite','gemini-3.5-flash-lite'],'同一個型號再問一次');
 const never=make((n,pass)=>{pass(n===1?8000:7000);late();});
 await assert.rejects(never.ask(),/AI_TIMEOUT/);assert.equal(never.seen.length,2);assert.equal(never.time(),15000);
 const half=make((n,pass)=>n>1?good:{ok:true,status:200,json:async()=>{pass(8000);late();}});
 assert.equal(await half.ask(),'{"reply":"喵"}','連上了但內容一直沒來，也算沒回');
 const busy=make((n,pass)=>{pass(4000);return {ok:false,status:503};});
 await assert.rejects(busy.ask(),/AI_/);assert.ok(busy.time()<=20000&&busy.seen.length<=4,'忙線也不會一直試下去');
});
