import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseWish,normalizeWant,emptyWant,buildAbiPrompt,normalizeAbi,hitLabel,helpFor,wantLabel,CARE_REPLY} from '../src/abi-core.js';
import {createAbiApi,AI_PER_PERSON,AI_PER_DAY} from '../supabase/functions/party-api/abi-api.js';
import {createAbi} from '../src/abi.js';
import {CLIPS,CELL,cellOf,player as catPlayer} from '../src/abi-cat.js';

test('簡單的話直接聽懂，不需要 AI',()=>{
 for(const t of ['我想聽失戀的歌','我想要聽 跟失戀有關的歌']){const p=parseWish(t);assert.equal(p.sure,true,t);assert.deepEqual(p.want.moods,['失戀']);}
 const sun=parseWish('歌詞裡面有太陽的歌');assert.equal(sun.sure,true);assert.ok(sun.want.words.includes('太陽')&&sun.want.words.includes('陽光'));
 assert.deepEqual(parseWish('歌詞裡有蘋果的歌').want.words,['蘋果']);
 assert.deepEqual(parseWish('想聽搞笑的快歌').want.tempos,['中快','快板']);
 const no=parseWish('不要悲傷的慢歌');assert.deepEqual([no.want.avoid,no.want.moods],[['悲傷'],[]]);
 assert.equal(parseWish('來點台語老歌').want.language,'台語');assert.equal(parseWish('女歌手的甜歌').want.performer,'女');
 for(const t of ['今天推什麼','問他今天推的','今日推薦'])assert.equal(parseWish(t).kind,'today',t);
 assert.equal(parseWish('今天工作好累喔').sure,false);assert.equal(parseWish('').kind,'empty');
});
test('有危險訊號時只給關心與專線，不推歌、不叫 AI',async()=>{
 assert.equal(parseWish('我不想活了').kind,'care');assert.equal(parseWish('愛你愛到死').kind,'find');
 const e=edge();const r=await e.abi.chat(player,room,{text:'我不想活了'});
 assert.equal(r.reply,CARE_REPLY);assert.match(r.reply,/1925/);assert.deepEqual(r.rows,[]);assert.equal(e.asked.length,0);assert.equal(e.calls.length,0);
});
test('條件只留固定清單，長度有上限',()=>{
 const w=normalizeWant({moods:['失戀','亂寫','開心'],avoid:['失戀','悲傷'],tempos:['慢板','超快'],words:['x'.repeat(99),'海'],language:'火星語',performer:'女',evil:1});
 assert.deepEqual(w.moods,['失戀','開心']);assert.deepEqual(w.avoid,['悲傷']);assert.deepEqual(w.tempos,['慢板']);assert.equal(w.words[0].length,20);assert.equal(w.language,'');assert.equal(w.performer,'女');assert.equal('evil' in w,false);
 assert.equal(emptyWant(normalizeWant(null)),true);assert.equal(emptyWant(w),false);assert.equal(wantLabel(normalizeWant({moods:['失戀'],tempos:['慢板']})),'失戀＋慢歌');
});
test('AI 回傳：不能自己報歌名，亂寫的條件會被拿掉',()=>{
 const a=normalizeAbi('```json\n{"reply":"推薦你《某首歌》喵，辛苦了","find":true,"moods":["療癒","暴怒"],"words":["海"]}\n```','好累');
 assert.doesNotMatch(a.reply,/某首歌|《/);assert.deepEqual(a.want.moods,['療癒']);assert.ok(a.want.words.includes('海'));
 assert.deepEqual(normalizeAbi({care:true},'x'),{care:true});
 for(const bad of ['不是 JSON','[]','{}','{"reply":""}'])assert.throws(()=>normalizeAbi(bad,'x'));
});
test('提示詞：有平台說明與對話，沒有帳號資料',()=>{
 const p=buildAbiPrompt({text:'好累',history:[{me:true,text:'嗨'},{text:'喵'}],host:'怕怕'});
 assert.match(p,/對方：嗨\n阿碧：喵/);assert.match(p,/絕對不能說出任何歌名/);assert.match(p,/每小時|提歌額度/);assert.doesNotMatch(p,/playerId|accountId|acc-1/);
 assert.equal(helpFor('怎麼提歌',false).aud,'p');assert.equal(helpFor('怎麼提歌',true),null);
});
test('找到的原因要講清楚：歌詞真的有、還是 AI 印象',()=>{
 assert.equal(hitLabel({hit:'lyric',hitWord:'太陽'}),'歌詞有「太陽」');assert.equal(hitLabel({hit:'image',hitWord:'太陽'}),'AI 印象中有「太陽」');
 assert.equal(hitLabel({hit:'title',hitWord:'雨'}),'歌名有「雨」');assert.equal(hitLabel({hit:'',moods:['失戀','悲傷','思念']}),'失戀・悲傷');
});

/* ── Edge ── */
const player={role:'player',accountId:'acc-1',playerId:'P1'},manager={role:'streamer_admin',accountId:'acc-9',streamer_id:'papa'},room={id:'papa',spaceId:'space-001',display_name:'怕怕'};
const row=(id,title='歌',artist='人')=>({songId:id,title,artist,moods:['失戀'],hit:''});
function edge({find=()=>[row('s1')],ai={reply:'辛苦了喵，來點溫柔的',find:true,moods:['療癒']},take=true,off=false,lessons={},titles=[],entities=[],facts={}}={}){
 const notes=[],taught=[];
 const calls=[],asked=[],cache=new Map();let used=0;
 const api=async(path,body)=>{calls.push({path,body});
  if(path.endsWith('papa_song_mood_match')){const rows=find(body);return {rows,total:rows.length};}
  if(path.endsWith('papa_abi_match_rooms'))return Object.fromEntries(body.rooms.map(id=>{const rows=find({...body,requested_room:id});return [id,{rows,total:rows.length}];}));
  if(path.startsWith('/rest/v1/papa_v2_entities?')){const q=new URLSearchParams(path.split('?')[1]),kind=q.get('kind').replace('eq.',''),st=q.get('data->>status'),pid=q.get('data->>playerId'),room=q.get('data->>streamer_id').replace('eq.','');
   return entities.filter(e=>e.kind===kind&&e.data.streamer_id===room&&(!pid||e.data.playerId===pid.replace('eq.',''))&&(!st||(st.startsWith('in.')?st.slice(4,-1).split(','):[st.replace('eq.','')]).includes(e.data.status))).map(e=>({data:e.data}));}
  if(path.endsWith('papa_abi_room_titles'))return titles.filter(t=>body.rooms.includes(t.room));
  if(path.endsWith('papa_abi_room_facts'))return facts[body.room]||{songs:0,fresh:[],top:[]};
  if(path.endsWith('papa_abi_cache_get'))return cache.get(body.p_day+body.p_key)||null;
  if(path.endsWith('papa_abi_cache_put')){const k=body.p_day+body.p_key;if(!cache.has(k))cache.set(k,body.p_value);return cache.get(k);}
  if(path.endsWith('papa_abi_take')){used++;return take?5:-1;}if(path.endsWith('papa_abi_give_back')){used--;return null;}
  if(path.endsWith('papa_abi_learned'))return lessons[body.p_key]||null;if(path.endsWith('papa_abi_note')){notes.push(body);return null;}if(path.endsWith('papa_abi_teach')){taught.push(body);return null;}if(path.endsWith('papa_practice_list'))return {rows:[{title:'小幸運',artist:'田馥甄',stage:'sing'}]};if(path.endsWith('papa_practice_find'))return body.room_id==='papa'?[{songId:'s1',title:'小幸運',notes:[{kind:'section',section:'副歌',title:'',body:'副歌要輕'}]}]:[];if(path.endsWith('papa_abi_report'))return {unknown:[{body:'會跳舞嗎',times:3,names:['小明','小華'],people:2}],missing:[],lessons:2,chats:8};
  throw Error('unexpected '+path);};
 const abi=createAbiApi({api,ask:async p=>{asked.push(p);if(ai instanceof Error)throw ai;return JSON.stringify(ai);},env:k=>k==='ABI_AI_DISABLED'&&off?'true':undefined,now:()=>Date.parse('2026-12-11T04:00:00Z'),random:()=>0});
 return {abi,notes,taught,calls:calls,asked,used:()=>used,matches:()=>calls.filter(c=>c.path.endsWith('match_rooms'))};
}
test('看得懂的話不花 AI 額度，只查這位主播的歌本',async()=>{
 const e=edge();const r=await e.abi.chat(player,room,{text:'我想聽失戀的歌'});
 assert.equal(r.rows.length,1);assert.match(r.reply,/失戀/);assert.equal(e.asked.length,0);assert.equal(e.used(),0);
 assert.deepEqual(e.matches()[0].body.rooms,['papa']);assert.equal(e.matches()[0].body.requested_space,'space-001');
});
test('直接說歌手或歌名：查得到就不叫 AI',async()=>{
 const e=edge({find:b=>b.want.said?[row('s2','千里之外','周杰倫')]:[]});
 assert.equal((await e.abi.chat(player,room,{text:'我想聽周杰倫的歌'})).rows[0].songId,'s2');assert.equal(e.asked.length,0);
});
test('難懂的話才叫 AI；沒額度、AI 壞掉或關閉時退回規則',async()=>{
 const none={find:b=>b.want.moods.length?[row('s3')]:[]};
 const e=edge(none);const r=await e.abi.chat(player,room,{text:'今天被老闆罵了一整天'});
 assert.equal(e.asked.length,1);assert.equal(r.by,'ai');assert.equal(r.rows[0].songId,'s3');assert.doesNotMatch(e.asked[0],/acc-1|P1/);
 for(const opt of [{take:false},{ai:Error('AI_HTTP_429')},{off:true}]){const x=edge({...none,...opt});const y=await x.abi.chat(player,room,{text:'今天被老闆罵了一整天'});assert.equal(y.by,opt.take===false?'limit':'rule');assert.deepEqual(y.rows,[]);assert.match(y.reply,opt.take===false?/額度用完/:/聽不太懂/);}
 const part=edge({...none,off:true});assert.equal((await part.abi.chat(player,room,{text:'今天工作好累喔'})).rows[0].songId,'s3');
 const limit=edge(none);await limit.abi.chat(player,room,{text:'今天被老闆罵了一整天'});const t=limit.calls.find(c=>c.path.endsWith('abi_take')).body;assert.equal(t.p_mine,AI_PER_PERSON);assert.equal(t.p_all,AI_PER_DAY);
});
test('12.28-ABI.7 Google 沒回：老實說、可以再問一次，不記到聽不懂；照字面找得到歌就先給歌',async()=>{
 const none={find:b=>b.want.moods.length?[row('s3')]:[]};
 for(const why of ['AI_TIMEOUT','AI_HTTP_503','error sending request: connection reset']){const e=edge({...none,ai:Error(why)}),r=await e.abi.chat(player,room,{text:'今天被老闆罵了一整天'});
  assert.equal(r.by,'late',why);assert.equal(r.retry,true);assert.match(r.reply,/再問我一次/);assert.doesNotMatch(r.reply,/聽不太懂/);assert.equal(e.notes.length,0);assert.equal(e.used(),0,'沒回答到的不算次數');}
 for(const why of ['AI_HTTP_429','AI_EMPTY']){const e=edge({...none,ai:Error(why)});assert.equal((await e.abi.chat(player,room,{text:'今天被老闆罵了一整天'})).by,'rule');assert.equal(e.used(),1);}
 const part=await edge({...none,ai:Error('AI_TIMEOUT')}).abi.chat(player,room,{text:'今天工作好累喔'});assert.equal(part.rows[0].songId,'s3');assert.equal(part.retry,undefined);
 assert.match(fs.readFileSync(new URL('../supabase/functions/party-api/index.ts',import.meta.url),'utf8'),/createAbiApi\([^\n]*timeoutMs:8000,deadlineMs:15000/);
});
test('今天推的：同一天同一位主播，每個人看到一樣',async()=>{
 let n=0;const e=edge({find:()=>[row('t'+(++n))]});
 const a=await e.abi.chat(player,room,{text:'今天推什麼'}),b=await e.abi.chat(manager,room,{text:'今天推什麼'});
 assert.equal(a.rows[0].songId,b.rows[0].songId);assert.equal(e.matches().length,1);assert.equal(e.asked.length,0);
});
test('再來幾首會避開看過的；找不到會建議許願；沒登入不能用',async()=>{
 const e=edge({find:b=>b.exclude_ids.includes('s1')?[]:[row('s1')]});
 const r=await e.abi.chat(player,room,{more:{want:{moods:['失戀']},exclude:['s1']}});assert.deepEqual(r.rows,[]);assert.deepEqual(e.matches()[0].body.exclude_ids,['s1']);
 const no=edge({find:()=>[]});assert.match((await no.abi.chat(player,room,{text:'歌詞裡有蘋果的歌'})).reply,/許願/);assert.doesNotMatch((await no.abi.chat(manager,room,{text:'歌詞裡有蘋果的歌'})).reply,/許願/);
 await assert.rejects(e.abi.chat(null,room,{text:'嗨'}),/登入/);await assert.rejects(e.abi.chat({role:'guest'},room,{text:'嗨'}),/登入/);await assert.rejects(e.abi.chat(player,room,{text:5}),/不正確/);await assert.rejects(e.abi.chat(player,room,{text:'  '}),/說點什麼/);
 await assert.rejects(e.abi.draw(room,{want:{}}),/條件/);assert.equal((await e.abi.draw(room,{want:{moods:['開心']}})).rows.length,1);
});

/* ── 前端 ── */
function dom(){
 const make=()=>{const l={};return {listeners:l,style:{setProperty(){}},className:'',innerHTML:'',hidden:false,setAttribute(){},append(){},focus(){},addEventListener:(t,f)=>l[t]=f,querySelector:()=>null,getBoundingClientRect:()=>({left:0,top:0,width:60})};};
 const made=[];return {made,document:{createElement:()=>{const e=make();made.push(e);return e;},head:{append(){}},body:{append(){}},documentElement:{classList:{add(){},remove(){}}}}};
}
function ui({ctx={},songs={},reply=async()=>({reply:'喵',rows:[]}),local}={}){
 const d=dom(),calls=[],toasts=[],added=[],c={loggedIn:true,manager:false,hostName:'怕怕',identity:'a',...ctx};
 const abi=createAbi({document:d.document,window:{innerWidth:390,innerHeight:800},api:async b=>{calls.push(b);return reply(b);},toast:t=>toasts.push(t),song:id=>songs[id]||null,addToQueue:id=>added.push(id),...(local?{local}:{}),context:()=>c});
 abi.sync();return {abi,c,calls,toasts,added,html:()=>d.made[2].innerHTML,click:data=>d.made[2].listeners.click({target:{closest:()=>({dataset:data})}})};
}
const songs={s1:{title:'<b>甲</b>',artist:'歌手'},s2:{title:'乙',artist:''}};
test('玩家看到提歌／現點，主播看到加入待播；歌本沒有的歌不顯示',async()=>{
 const reply=async()=>({reply:'找到了',rows:[{songId:'s1',hit:'image',hitWord:'太陽'},{songId:'gone'}],total:9,want:{moods:['失戀']}});
 const p=ui({songs,reply});p.abi.open();await p.abi.say('太陽');
 assert.match(p.html(),/data-act="request" data-id="s1" data-kind="saved"/);assert.match(p.html(),/data-kind="live"/);assert.doesNotMatch(p.html(),/gone|data-abi="add"|<b>甲<\/b><\/b>/);assert.match(p.html(),/&lt;b&gt;甲/);assert.match(p.html(),/AI 印象中有/);assert.match(p.html(),/再來幾首/);
 await p.click({abi:'more'});assert.deepEqual(p.calls[1].more.exclude,['s1']);
 const m=ui({songs,reply,ctx:{manager:true}});m.abi.open();await m.abi.say('太陽');assert.match(m.html(),/data-abi="add"/);assert.doesNotMatch(m.html(),/data-act="request"/);assert.equal(m.calls[0].management,true);m.click({abi:'add',id:'s1'});assert.deepEqual(m.added,['s1']);
});
test('沒登入請他登入；換主播就清掉對話；出錯不會卡住；舊回應不會蓋掉新畫面',async()=>{
 const g=ui({ctx:{loggedIn:false}});g.abi.open();assert.match(g.html(),/玩家登入/);assert.doesNotMatch(g.html(),/data-abi-input/);
 const x=ui({reply:async()=>{throw Error('斷線');}});x.abi.open();await x.abi.say('嗨');assert.equal(x.abi.state().busy,false);assert.match(x.html(),/斷線/);
 x.c.identity='b';x.abi.sync();assert.equal(x.abi.state().log.length,0);
 let done;const slow=ui({reply:()=>new Promise(r=>done=r)});slow.abi.open();const w=slow.abi.say('嗨');slow.c.identity='b';slow.abi.sync();done({reply:'舊的',rows:[]});await w;assert.equal(slow.abi.state().log.length,0);
 const demo=ui({ctx:{demo:true}});demo.abi.open();assert.equal(demo.toasts.length,1);assert.equal(demo.abi.state().open,false);
});
test('12.28-ABI.7 等太久就停，不會一直轉；「再問一次」重問同一題，不用重打',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
 let done=[];const x=ui({reply:()=>new Promise(r=>done.push(r))});x.abi.open();const asking=x.abi.say('你最怕什麼');await flush();
 t.mock.timers.tick(5000);assert.equal(x.abi.state().busy,true);t.mock.timers.tick(19999);await flush();assert.equal(x.abi.state().busy,true);
 t.mock.timers.tick(1);await asking;assert.equal(x.abi.state().busy,false);assert.match(x.html(),/等太久了喵/);assert.match(x.html(),/data-abi="again">再問一次/);
 done[0]({reply:'遲到的回答',rows:[]});await flush();assert.doesNotMatch(x.html(),/遲到的回答/);
 const again=x.click({abi:'again'});await flush();assert.deepEqual(x.calls[1],x.calls[0]);assert.doesNotMatch(x.html(),/等太久了喵|再問一次/);
 done[1]({reply:'吸塵器喵',rows:[]});await flush();assert.deepEqual(x.abi.state().log.map(m=>m.text),['你最怕什麼','吸塵器喵']);assert.equal(x.abi.state().busy,false);
});
test('12.28-ABI.7 伺服器說這次沒想出來，也有「再問一次」；要重新登入的錯誤不放',async()=>{
 let n=0;const x=ui({reply:async()=>++n===1?{reply:'想到一半卡住了喵',rows:[],retry:true}:{reply:'想到了喵',rows:[]}});x.abi.open();await x.abi.say('嗨嗨');
 assert.match(x.html(),/想到一半卡住了喵[\s\S]*data-abi="again"/);x.click({abi:'again'});for(let i=0;i<8;i++)await Promise.resolve();
 assert.deepEqual(x.abi.state().log.map(m=>m.text),['嗨嗨','想到了喵']);assert.doesNotMatch(x.html(),/data-abi="again"/);
 const out=ui({reply:async()=>{throw Error('登入已到期，請重新登入');}});out.abi.open();await out.abi.say('嗨嗨');assert.match(out.html(),/登入已到期/);assert.doesNotMatch(out.html(),/data-abi="again"/);
});
test('接線：整合在 Edge 與前端，資料表只給後端',()=>{
 const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
 assert.match(read('supabase/functions/party-api/index.ts'),/b\.op==='abiChat'/);assert.match(read('src/app.js'),/createAbi\(/);
 for(const f of ['202612110001_catalog_moods.sql','202612110002_abi_chat.sql']){const s=read('supabase/migrations/'+f);assert.match(s,/enable row level security/);assert.match(s,/from public,anon,authenticated/);assert.doesNotMatch(s,/to anon|to authenticated/);}
});
test('阿碧動作：每一格都在圖裡，開頭播一次後在範圍內來回，換表情會從頭開始',()=>{
 for(const [name,c] of Object.entries(CLIPS)){const p=catPlayer(name);const seen=[];for(let i=0;i<200;i++)seen.push(p.step());
  for(const f of seen){assert.ok(f%2===1&&f>=5&&f<=219,name+f);const k=cellOf(f);assert.ok(k.x<CELL.cols*CELL.w&&k.y<7*CELL.h&&Number.isInteger(k.x/CELL.w));}
  assert.ok(seen.slice(60).every(f=>f>=c.loop[0]&&f<=c.loop[1]),name);assert.ok(new Set(seen.slice(60)).size>2,name);}
 const p=catPlayer('idle');p.step();p.play('think');assert.equal(p.frame(),73);p.play('think');p.step();assert.equal(p.frame(),75);
});
test('省流量：回應不重複送歌名歌手；喵聲玩家預設開、主播預設關',async()=>{
 const e=edge();const r=await e.abi.chat(player,room,{text:'我想聽失戀的歌'});assert.equal('tags' in r.rows[0],false);assert.equal('pairOptions' in r.rows[0],false);assert.equal(r.rows[0].songId,'s1');
 const p=ui();p.abi.open();assert.match(p.html(),/aria-pressed="true" aria-label="關掉阿碧的聲音"[^>]*><span aria-hidden="true">🔈<\/span><em aria-hidden="true">阿碧聲音開著/);const m=ui({ctx:{manager:true}});m.abi.open();assert.match(m.html(),/aria-pressed="false" aria-label="打開會有阿碧的聲音哦"[^>]*><span aria-hidden="true">🔇<\/span><em aria-hidden="true">打開會有阿碧的聲音哦/);
});
test('基本問答直接回，不叫 AI，也不會搶走找歌的句子',async()=>{
 const e=edge();for(const [q,a] of [['你的主人是誰？',/怕怕/],['你是真的貓嗎',/AI 小分身/],['你幾歲',/11 歲/],['你是男生還是女生',/公/],['你生日是哪天',/11 月 23 日/],['你以前叫什麼',/雪碧/],['為什麼叫阿碧',/雪碧|碧/],['你怎麼來到怕怕家的',/怕怕/],['說說你的故事',/怕怕/],['你怎麼那麼瘦',/甲狀腺/],['你喜歡別的貓嗎',/人類/],['阿碧身體還好嗎',/甲狀腺/],['你喜歡男生還是女生',/男生/],['你愛吃什麼',/喵/],['怕怕幾歲',/喵/],['主播有沒有男朋友',/喵/],['怕怕住哪裡',/喵/],['你喜歡哪個主播',/喵/],['誰唱得最好聽',/喵|主播/],['你是什麼貓',/虎斑/],['PA Party 是誰做的',/怕怕做的/],['阿碧你好可愛',/尾巴/],['你會唱歌嗎',/主播/],['謝謝你',/不客氣/],['晚安',/晚安/],['你會咬人嗎',/不咬人|乖貓咪/],['你的個性怎樣',/脾氣好|傲嬌/]]){const r=await e.abi.chat(player,room,{text:q});assert.match(r.reply,a,q);}
 for(const q of ['怕怕幾歲','怕怕生日哪天','主播的生日','主播本名是什麼','她住哪'])for(let i=0;i<12;i++){const r=await e.abi.chat(player,room,{text:q});assert.doesNotMatch(r.reply,/\d|歲以上|雪碧/,q);}
 assert.equal(e.asked.length+e.calls.length,0);
 for(const q of ['以前的老歌','我肚子好餓','我生病了好難過','想聽流浪的歌','主播唱的情歌','有故事的歌','想聽生日快樂歌','有沒有媽媽的歌','推薦可愛的歌','想聽男生唱的歌','適合睡前聽的歌','歌詞裡有主人的歌'])assert.equal(parseWish(q).kind,'find',q);
});
const others=[{id:'papa',slug:'papa',display_name:'怕怕'},{id:'r2',slug:'michelle',display_name:'米雪'},{id:'r3',slug:'tree',display_name:'樹兒'},{id:'r9',slug:'bb',display_name:'阿碧'}];
const here={...room,slug:'papa'};
test('跨主播：玩家不管停在哪頁都問全部；點名就只找那位；主播預設自己的歌本',async()=>{
 const find=b=>[row(b.requested_room+'-1')],ask=async(text,who=player,at=here)=>{const e=edge({find});return {r:await e.abi.chat(who,at,{text},others),e};};
 let {r,e}=await ask('我想聽失戀的歌');assert.deepEqual(e.matches()[0].body.rooms,['papa','r2','r3']);assert.deepEqual(r.rooms.map(x=>x.name),['怕怕','米雪','樹兒']);assert.deepEqual(r.rows.map(x=>x.room),['papa','michelle','tree']);assert.equal(r.scope,'');assert.equal(e.asked.length,0);
 ({r,e}=await ask('我想聽失戀的歌',player,{id:'r2',slug:'michelle',display_name:'米雪',spaceId:'space-001'}));assert.equal(r.rows[0].room,'michelle');
 ({r,e}=await ask('米雪的失戀歌'));assert.deepEqual(e.matches()[0].body.rooms,['r2']);assert.equal(r.scope,'michelle');assert.deepEqual(e.matches()[0].body.want.moods,['失戀']);
 ({r,e}=await ask('想聽樹兒的歌'));assert.deepEqual(e.matches()[0].body.rooms,['r3']);
 ({r,e}=await ask('這位主播有失戀的歌嗎'));assert.deepEqual(e.matches()[0].body.rooms,['papa']);
 ({r,e}=await ask('我想聽失戀的歌',manager));assert.deepEqual(e.matches()[0].body.rooms,['papa']);
 ({r,e}=await ask('怕怕幾歲'));assert.equal(e.calls.length,0);
 ({r,e}=await ask('今天推什麼'));assert.deepEqual(r.rows.map(x=>x.room),['papa','michelle','tree']);
 const x=edge({find});const only=await x.abi.chat(player,here,{more:{want:{moods:['失戀']},room:'tree'}},others);assert.deepEqual(only.rows.map(q=>q.room),['tree']);await assert.rejects(x.abi.chat(player,here,{more:{want:{},room:'nope'}},others),/找不到主播/);
});
test('跨主播畫面：分主播列出，別人的歌帶去那位主播的頁面確認；主播端不給別人的歌加待播',async()=>{
 const reply=async()=>({reply:'喵',want:{moods:['失戀']},total:9,rooms:[{slug:'papa',name:'怕怕',total:5},{slug:'michelle',name:'米雪',total:4}],rows:[{songId:'s1',room:'papa'},{songId:'m1',room:'michelle',title:'別頁的歌',artist:'某人'}]});
 const p=ui({songs,reply,ctx:{slug:'papa'}});p.abi.open();await p.abi.say('失戀');const t=p.html();
 assert.match(t,/🎤 怕怕.*這一頁.*🎤 米雪/s);assert.match(t,/data-act="commonRequest" data-slug="michelle" data-id="m1" data-kind="saved"/);assert.match(t,/data-act="request" data-id="s1"/);assert.match(t,/只看米雪/);
 await p.click({abi:'only',room:'michelle',name:'米雪'});assert.equal(p.calls[1].more.room,'michelle');
 const m=ui({songs,reply,ctx:{slug:'papa',manager:true}});m.abi.open();await m.abi.say('失戀');assert.doesNotMatch(m.html(),/data-abi="add" data-id="m1"|commonRequest/);
});
const boss={role:'super_admin',accountId:'acc-0'};
test('只有要叫 AI 的句子才扣每天 10 次；簡單的不限；用完還能簡單找歌',async()=>{
 const e=edge({take:false});for(const t of ['哈囉','你幾歲','我想聽失戀的歌','今天推什麼','怎麼提歌'])assert.notEqual((await e.abi.chat(player,here,{text:t},others)).by,'limit',t);assert.equal(e.used(),0);
 const n=edge({take:false,find:()=>[]});const r=await n.abi.chat(player,here,{text:'幫我想個開場白'},others);assert.equal(r.by,'limit');assert.equal(r.left,0);
 const k=edge({find:()=>[]});await k.abi.chat(player,here,{text:'幫我想個開場白'},others);const t=k.calls.find(c=>c.path.endsWith('abi_take')).body;assert.equal(t.p_mine,10);assert.equal(t.p_pool,'ai');
});
test('學習：總裁能教、能看報告；玩家不能教；聽不懂的記下是誰問的，私事與號碼不記',async()=>{
 const e=edge({off:true,find:()=>[]});let r=await e.abi.chat(boss,here,{text:'教你 你最怕什麼＝吸塵器！／才沒有喵'},others);assert.deepEqual(e.taught[0],{p_key:'最怕什麼',p_question:'你最怕什麼',p_answers:['吸塵器！','才沒有喵']});assert.match(r.reply,/學會了/);
 r=await e.abi.chat(boss,here,{text:'報告'},others);assert.match(r.reply,/會跳舞嗎｜小明、小華（3 次）/);r=await e.abi.chat(boss,here,{text:'忘記 你最怕什麼'},others);assert.equal(e.taught[1].p_answers,null);
 await e.abi.chat(player,here,{text:'教你 主人是誰＝壞人'},others);await e.abi.chat(manager,here,{text:'教你 主人是誰＝壞人'},others);assert.equal(e.taught.length,2);
 const k=edge({off:true,find:()=>[],lessons:{'最怕什麼':['吸塵器！']}});assert.equal((await k.abi.chat(player,here,{text:'阿碧你最怕什麼呢？'},others)).reply,'吸塵器！');
 const n=edge({off:true,find:()=>[]});for(const t of ['阿碧會翻跟斗嗎','我男友會打我怎麼辦','打給 0912345678 可以嗎'])await n.abi.chat(player,here,{text:t},others);assert.deepEqual(n.notes.map(x=>x.p_body),['阿碧會翻跟斗嗎']);assert.equal(n.notes[0].p_who,'P1');
 await n.abi.chat(player,here,{text:'歌詞裡有鯨魚的歌'},others);assert.deepEqual([n.notes[1].p_kind,n.notes[1].p_body],['missing','鯨魚']);
});

test('點面板外面空白處會關掉小阿碧；點面板裡面不會',()=>{
 const src=fs.readFileSync(new URL('../src/abi.js',import.meta.url),'utf8');
 assert.match(src,/addEventListener\?\.\('pointerdown',e=>\{if\(!panel\|\|panel\.hidden\)return;const path=e\.composedPath\?\.\(\)\|\|\[e\.target\];if\(path\.includes\(panel\)\|\|path\.includes\(fab\)\)return;close\(\);\},true\)/);
});

test('主播問練歌：只看自己的待練區，玩家問不到',async()=>{
 const e=edge();
 const r=await e.abi.chat(manager,room,{text:'我今天該練什麼'});
 assert.equal(r.by,'practice');assert.match(r.reply,/小幸運/);assert.match(r.reply,/練唱中/);assert.equal(e.used(),0);
 const list=e.calls.find(c=>c.path.endsWith('papa_practice_list'));assert.deepEqual(list.body,{room_id:'papa',page_limit:8});
 const p=edge();const pr=await p.abi.chat(player,room,{text:'我今天該練什麼'});
 assert.notEqual(pr.by,'practice');assert.equal(p.calls.some(c=>/papa_practice/.test(c.path)),false);
});

test('「素兒會唱曖昧嗎」只回答有沒有這一首，不列一堆曖昧系的歌',async()=>{
 const su={id:'su',spaceId:'space-001',display_name:'素兒'};
 const songs={su:[row('a1','曖昧','楊丞琳'),row('a2','曖昧情歌','某人'),row('a3','暗戀','某人')],papa:[row('p1','曖昧 (Live)','楊丞琳')]};
 const e=edge({find:b=>(b.want.words||[]).length?songs[b.requested_room].filter(r=>r.title.includes(b.want.words[0])):songs[b.requested_room]});
 let r=await e.abi.chat(player,room,{text:'請問素兒會唱曖昧嗎？'},[su]);
 assert.match(r.reply,/^會哦！素兒會唱《曖昧》/);assert.deepEqual(r.rows.map(x=>x.songId),['a1']);assert.equal(e.asked.length,0);assert.equal(e.used(),0);
 r=await e.abi.chat(player,room,{text:'有人會唱曖昧嗎'},[su]);
 assert.match(r.reply,/2 位主播會唱《曖昧/);assert.deepEqual(r.rows.map(x=>x.songId).sort(),['a1','p1']);
 r=await e.abi.chat(player,room,{text:'素兒會不會唱小幸運'},[su]);
 assert.match(r.reply,/素兒的歌本裡還沒有《小幸運》/);assert.deepEqual(r.rows,[]);assert.equal(r.act,'wish');
 r=await e.abi.chat(player,room,{text:'想聽曖昧的歌'},[su]);assert.ok(r.rows.length>=2,'問心情還是照常推歌');
});

test('問「有人會唱曖昧嗎」但沒有叫曖昧的歌：自己判斷是心情，改推曖昧感覺的歌',async()=>{
 const e=edge({find:b=>(b.want.words||[]).length?[]:[row('m1','暗戀','某人'),row('m2','小情歌','某人')]});
 const r=await e.abi.chat(player,room,{text:'有人會唱曖昧嗎'});
 assert.match(r.reply,/沒有歌名叫《曖昧》的歌喵，不過這幾首是「曖昧」感覺的/);assert.equal(r.rows.length,2);assert.equal(e.asked.length,0);
});

test('打成同音字也聽得懂：速兒＝素兒、愛妹＝曖昧',async()=>{
 const py={素:'su',速:'su',兒:'er',曖:'ai',愛:'ai',昧:'mei',妹:'mei',小:'xiao',雛:'chu',菊:'ju',局:'ju'};globalThis.__papaPinyin=c=>py[c]||c;
 try{
  const su={id:'su',spaceId:'space-001',display_name:'素兒'};
  const songs={su:[row('a1','曖昧','楊丞琳')],papa:[]};
  const e=edge({find:b=>(b.want.words||[]).length?songs[b.requested_room].filter(r=>r.title.includes(b.want.words[0])):songs[b.requested_room],titles:[{room:'su',title:'曖昧',artist:'楊丞琳'}]});
  let r=await e.abi.chat(player,room,{text:'速兒會唱曖昧嗎'},[su]);
  assert.match(r.reply,/^會哦！素兒會唱《曖昧》/);assert.deepEqual(r.rows.map(x=>x.songId),['a1']);
  r=await e.abi.chat(player,room,{text:'素兒會唱愛妹嗎'},[su]);
  assert.match(r.reply,/^你是說《曖昧》嗎？會哦！素兒會唱《曖昧》/);assert.deepEqual(r.rows.map(x=>x.songId),['a1']);
  r=await e.abi.chat(player,room,{text:'素兒會唱小幸運嗎'},[su]);assert.match(r.reply,/還沒有《小幸運》/);
 }finally{delete globalThis.__papaPinyin;}
});
test('同音比對：兩個字要全部同音，長名字可以錯一個字',async()=>{
 const {soundsLike,fuzzyNames,fuzzyTitle}=await import('../src/abi-core.js');const py={素:'su',速:'su',樹:'shu',兒:'er',孩:'hai'};const snd=c=>py[c]||c;
 assert.equal(soundsLike('速兒','素兒',snd),true);assert.equal(soundsLike('素兒','樹兒',snd),true,'台灣口音 sh＝s');assert.equal(soundsLike('孩兒','素兒',snd),false);
 assert.equal(fuzzyNames('小雛局會唱嗎',[{name:'小雛菊'}],c=>c).length,1,'三個字錯一個也認得');
 assert.equal(fuzzyNames('孩兒會唱嗎',[{name:'素兒'}],snd).length,0);
 assert.equal(fuzzyTitle('晴添',[{title:'晴天'}],c=>c),null,'兩個字的歌名不能隨便猜');
 assert.equal(fuzzyTitle('告白汽球',[{title:'告白氣球'}],c=>c)?.title,'告白氣球');
});

test('簡單問答：空閒嗎、排到我了嗎、我還有幾首存歌、最近唱了什麼',async()=>{
 const q=(id,status,playerId,title,o,extra={})=>({kind:'queue',data:{id,streamer_id:'papa',status,playerId,title,_order:o,...extra}});
 const l=(amount,extra={})=>({kind:'ledger',data:{streamer_id:'papa',playerId:'P1',amount,...extra}});
 const e=edge({entities:[q('q1','waiting','P2','晴天',1),q('q2','waiting','P1','小幸運',2,{kind:'saved',creditCost:1}),q('q3','completed','P3','曖昧',0,{completedAt:'2026-12-24T10:00:00Z'}),q('q4','completed','P3','倒數',0,{completedAt:'2026-12-24T11:00:00Z'}),l(10),l(3),l(-1),l(5,{storage_pool:'radio'})]});
 let r=await e.abi.chat(player,room,{text:'怕怕現在空閒嗎？'});assert.match(r.reply,/怕怕現在待播有 2 首/);
 r=await e.abi.chat(player,room,{text:'排到我了嗎'});assert.match(r.reply,/《小幸運》排第 2 首，前面還有 1 首/);
 r=await e.abi.chat(player,room,{text:'我還有幾首存歌'});assert.match(r.reply,/還有 11 首存歌喵，電台還有 5 首/,'12 首扣掉排隊中保留的 1 首');
 r=await e.abi.chat(player,room,{text:'最近唱了什麼'});assert.match(r.reply,/最近唱了：\n・《倒數》\n・《曖昧》/);
 r=await e.abi.chat(manager,room,{text:'我還有幾首存歌'});assert.match(r.reply,/玩家帳號/);
 assert.equal(e.asked.length,0);assert.equal(e.used(),0);
});

test('12.24-ABI.6 歌本幾首、最近新學、最常被點、我的許願：查資料回答，不叫 AI',async()=>{
 const w=(title,status,extra={})=>({kind:'wishes',data:{streamer_id:'papa',playerId:'P1',title,status,at:extra.at||'2026-12-01T00:00:00Z',...extra}});
 const e=edge({facts:{papa:{songs:580,fresh:[{songId:'n1',title:'罪般配',artist:'伊玥'}],top:[{songId:'t1',title:'時光走散',artist:'怕怕',n:6},{songId:'t2',title:'晴天',artist:'周杰倫',n:3}]}},
  entities:[w('小幸運','學習中',{at:'2026-12-02T00:00:00Z'}),w('倒數','已學會',{at:'2026-12-03T00:00:00Z',events:[{at:'2026-12-20T05:00:00Z',from:'學習中',to:'已學會'}],gold:{ledgerId:'L1'}}),{kind:'wishes',data:{streamer_id:'papa',playerId:'P9',title:'別人的',status:'收到'}}]});
 let r=await e.abi.chat(player,room,{text:'怕怕的歌本有幾首？'});assert.match(r.reply,/怕怕的歌本有 580 首歌/);assert.equal(r.rows.length,0);
 r=await e.abi.chat(player,room,{text:'最近新學了什麼'});assert.match(r.reply,/最近新學了這幾首/);assert.deepEqual(r.rows.map(x=>x.songId),['n1']);assert.equal(r.rows[0].room,undefined,'這一頁的歌直接可以點');
 r=await e.abi.chat(player,room,{text:'最常被點哪首'});assert.match(r.reply,/最常被點的是《時光走散》/);assert.equal(r.rows[0].theme,'最近 30 天被點 6 次');
 r=await e.abi.chat(player,room,{text:'我的許願學到哪了'});assert.match(r.reply,/《倒數》已經學會了（12\/20）！ 🥇/);assert.match(r.reply,/《小幸運》正在學/);assert.doesNotMatch(r.reply,/別人的/);
 r=await e.abi.chat(manager,room,{text:'我的許願學到哪了'});assert.match(r.reply,/玩家帳號/);
 assert.equal(e.asked.length,0);assert.equal(e.used(),0);
});
test('12.24-ABI.6 「誰會唱周杰倫」：回答哪幾位主播會唱、各幾首（歌手不是歌名）',async()=>{
 const su={id:'su',slug:'su',display_name:'素兒'};
 const songs={papa:[row('j1','晴天','周杰倫'),row('j2','紅塵客棧','周杰倫、費玉清')],su:[row('j3','告白氣球','周杰倫')]};
 const e=edge({find:b=>b.want?.said&&/周杰倫/.test(b.want.said)?songs[b.requested_room]||[]:[],titles:[{room:'papa',title:'晴天',artist:'周杰倫'},{room:'su',title:'告白氣球',artist:'周杰倫'}]});
 let r=await e.abi.chat(player,room,{text:'誰會唱周杰倫'},[su]);
 assert.match(r.reply,/有 2 位主播會唱周杰倫的歌：怕怕（2 首）、素兒（1 首）/);assert.equal(r.rows.length,3);
 r=await e.abi.chat(player,room,{text:'哪個主播會唱周杰倫的歌'},[su]);assert.match(r.reply,/2 位主播會唱周杰倫的歌/);
 r=await e.abi.chat(player,room,{text:'素兒會唱周杰倫嗎'},[su]);assert.match(r.reply,/^素兒會唱 1 首周杰倫的歌/);assert.deepEqual(r.rows.map(x=>x.songId),['j3']);
 assert.equal(e.notes.length,0,'問歌手不會被記成找不到的歌');assert.equal(e.asked.length,0);
});

test('12.24-ABI.6「這小時還能點幾首」在網頁上直接回答，不等伺服器；其他問題照常問伺服器',async()=>{
 const asked=[];const p=ui({local:(kind,text)=>{asked.push([kind,text]);return '這小時怕怕這裡還可以提 1 首喵（1 / 2），20 分鐘後重置～';}});
 p.abi.open();await p.abi.say('這小時還能點幾首？');
 assert.deepEqual(asked,[['quota','這小時還能點幾首？']]);assert.equal(p.calls.length,0);assert.match(p.html(),/還可以提 1 首/);assert.equal(p.abi.state().busy,false);
 await p.abi.say('想聽失戀的歌');assert.equal(p.calls.length,1);
 const none=ui({local:()=>null});none.abi.open();await none.abi.say('我的額度還有多少');assert.equal(none.calls.length,1,'網頁答不出來就交給伺服器');
});
test('12.24-ABI.6「今天唱什麼」照樣推歌，不會被當成「最近唱了什麼」',async()=>{
 const e=edge({entities:[{kind:'queue',data:{id:'q1',streamer_id:'papa',status:'completed',title:'倒數',completedAt:'2026-12-24T10:00:00Z'}}]});
 const r=await e.abi.chat(manager,room,{text:'今天唱什麼'});assert.match(r.reply,/今天阿碧推/);
 const r2=await e.abi.chat(player,room,{text:'怕怕今天唱了什麼'});assert.match(r2.reply,/最近唱了/);
});
