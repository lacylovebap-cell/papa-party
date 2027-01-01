// 12.28-ALERT.1 主持看板通知規則（假的瀏覽器環境）：三種聲音、主播自己登記的不響、放後面不重複響、分頁閃、浮窗
// 12.28-SHARE.96 只響一次：同一台同一件事只響一次（這裡沒有 Cache，用 localStorage 那條路）
import test from 'node:test';
import assert from 'node:assert/strict';
test('主持看板通知規則', async () => {
const tones = [];
class El { constructor(){ this.children=[]; this.hidden=false; this.innerHTML=''; this.attrs={}; this.dataset={}; this.l={}; }
  setAttribute(k,v){this.attrs[k]=v} addEventListener(k,f){this.l[k]=f} append(c){this.children.push(c)} }
const body = new El();
let hidden = false; const docL = {};
globalThis.document = { hidden:false, title:'主持看板', body, createElement:()=>new El(), addEventListener:(k,f)=>{docL[k]=f}, documentElement:{dataset:{}} };
Object.defineProperty(document,'hidden',{get:()=>hidden});
globalThis.addEventListener = ()=>{};
globalThis.localStorage = { _:{}, getItem(k){return this._[k]??null}, setItem(k,v){this._[k]=v} };
class Osc{ constructor(){ this.frequency={setValueAtTime:(f)=>{this.f=f},exponentialRampToValueAtTime(){}} } connect(){} start(){ tones.push(this.f) } stop(){} }
globalThis.AudioContext = class { constructor(){ this.state='running'; this.currentTime=0; this.destination={} } createOscillator(){return new Osc()} createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}} };
globalThis.window = globalThis;
const {createAlerts} = await import('../src/host-alerts.js');
let push = false;
const a = createAlerts({soundOn:()=>true, pushOn:()=>push});
const ok = (c,m)=>assert.ok(c,m);
const settle = () => new Promise(r => setTimeout(r, 5));
const fresh = () => { delete localStorage._['papa-host-ring']; }; // 每一步當成不同的事（實際上 45 秒後也會這樣）
const f = (id,at,verb,extra={}) => ({streamerId:id, at, verb, streamer:'怕怕', who:'小魚', songs:'《小幸運》', ...extra});
fresh(); a.track([f('a','t1','live')]);  await settle(); ok(tones.length===0, '第一次讀到的不響');
fresh(); a.track([f('a','t1','live'), f('a','t2','live')]); await settle(); ok(tones[0]===600, '新的現點響魔法棒');
const box = body.children[0]; ok(!box.hidden && box.innerHTML.includes('ha-toast') && !box.innerHTML.includes('button'), '正中間的小彈窗出來，沒有按鈕');
fresh(); tones.length=0; a.track([f('a','t1','live'), f('a','t2','live'), f('a','t3','live',{by:'staff'})]); await settle(); ok(tones.length===0, '主播幫忙登記的不響');
fresh(); a.track([f('a','t1','live'), f('a','t2','cancel',{cancelBy:'player'}), f('a','t3','live',{by:'staff'})]); await settle(); ok(tones[0]===700, '玩家取消響嘆氣');
fresh(); tones.length=0; a.track([f('a','t1','cancel',{cancelBy:'staff'}), f('a','t2','cancel',{cancelBy:'player'}), f('a','t3','live',{by:'staff'})]); await settle(); ok(tones.length===0, '主播自己取消的不響');
fresh(); tones.length=0; a.track([f('a','t1','cancel',{cancelBy:'staff'}), f('a','t2','cancel',{cancelBy:'player'}), f('a','t3','live',{by:'staff'}), f('b','t4','pull')], x=>x.streamerId!=='b'); await settle(); ok(tones.length===0, '看板上看不到的主播不響');
fresh(); tones.length=0; a.popup('⏰ 05 分囉，請確認人員','麥序的人都到齊了嗎？'); await settle(); ok(tones[0]===1800, '系統提醒響電子嗶嗶');
tones.length=0; a.key(); ok(tones[0]===500, '按鍵響小泡泡'); tones.length=0; a.key('minus'); ok(tones[0]===1400, '減響水滴'); tones.length=0; a.key('hold'); ok(tones[0]===520, '長按響長長嗡');
a.setKey(false); tones.length=0; a.key(); ok(tones.length===0, '按鍵聲關掉就不響');
fresh(); hidden=true; push=true; tones.length=0; a.track([f('a','t1','cancel',{cancelBy:'staff'}), f('a','t2','cancel',{cancelBy:'player'}), f('a','t3','live',{by:'staff'}), f('b','t4','pull'), f('a','t5','pull')]);
await settle(); ok(tones.length===0, '放在後面又開了推播：交給系統通知，不重複響');
docL.visibilitychange?.(); ok(/^（\d+）有人點歌！$/.test(document.title) || document.title==='主持看板', '放在後面分頁標題閃：'+document.title);
fresh(); push=false; tones.length=0; a.track([f('a','t1','cancel',{cancelBy:'staff'}), f('a','t2','cancel',{cancelBy:'player'}), f('a','t3','live',{by:'staff'}), f('b','t4','pull'), f('a','t5','pull'), f('a','t6','live')]);
await settle(); ok(tones[0]===600, '放在後面但沒開推播：看板自己響');
hidden=false; docL.visibilitychange?.(); ok(document.title==='主持看板', '點回來標題恢復');
const n = (box.innerHTML.match(/\+(\d+)/)||[])[1]; ok(+n>=3, '一次只顯示一則，其他排隊：+'+n);
});
test('推播到了：看板自己響、同一則系統提醒不重複', async () => {
  delete localStorage._['papa-host-ring'];
  const {createAlerts} = await import('../src/host-alerts.js?b');
  const a = createAlerts({soundOn: () => true, pushOn: () => true});
  assert.equal(await a.fromPush('popup', '⏰ 05 分囉，請確認人員', 'x', 'remind-05'), true, '推播來的提醒會響');
  a.popup('⏰ 05 分囉，請確認人員', 'x'); // 看板自己的計時也跳：不再加一則
  assert.equal(await a.fromPush('popup', '⏰ 05 分囉，請確認人員', 'x', 'remind-05b'), true);
  a.track([]); a.track([{streamerId:'a', at:'t9', verb:'live', who:'玩家', songs:'《歌》'}]);
  assert.equal(await a.fromPush('song', '怕怕 有人點歌', '玩家 點了《歌》', 'host-1'), true, '看板剛響過的同一首不再響');
});
test('只響一次：同一台兩個畫面、推播，同一件事只響一聲；自己的歌讓給 PA Party', async () => {
  const settle = () => new Promise(r => setTimeout(r, 5));
  delete localStorage._['papa-host-ring'];
  const tones = [];
  const realStart = globalThis.AudioContext;
  globalThis.AudioContext = class extends realStart { createOscillator(){ const o = super.createOscillator(); const s0 = o.start.bind(o); o.start = () => { tones.push(o.f); }; return o; } };
  const M = await import('../src/host-alerts.js?c');
  assert.equal(M.hostKey('song', ' 米雪 '), 'song:米雪');
  assert.equal(M.hostKey('popup', '誰都一樣'), 'popup');
  assert.equal(M.noticeKind('🎙️ 小魚 點了 米雪《歌》'), 'song');
  assert.equal(M.noticeKind('趴趴踢｜【測試 3】🎙️ 測試主播 有人取消：玩家 取消了《歌》'), 'other');
  assert.equal(M.noticeKind('⏳ 倒數 10 分鐘換檔！：請確認'), 'popup');
  assert.equal(M.noticeKind('🎙️ 小魚 跨檔唱完 米雪《歌》'), 'other');
  const board = M.createAlerts({soundOn: () => true});           // 網頁看板分頁
  const other = M.createAlerts({soundOn: () => true});           // 同一台另一個畫面（例如 PA Party 外面）
  board.track([]); other.track([]);
  board.track([{streamerId:'m', at:'1', verb:'live', streamer:'米雪', who:'玩家', songs:'《歌》'}]); await settle();
  assert.equal(tones.length, 3, '看板響魔法棒（三個音）');
  other.track([{streamerId:'m', at:'1', verb:'live', streamer:'米雪', who:'玩家', songs:'《歌》'}]); await settle();
  assert.equal(tones.length, 3, '另一個畫面同一件事不再響');
  assert.equal(await other.fromPush('song', '米雪 有人點歌', 'x', 'host-9', '米雪'), true, '推播到了：跟推播說響過了');
  assert.equal(tones.length, 3, '推播來的同一件事也不響');
  other.track([{streamerId:'m', at:'1', verb:'live', streamer:'米雪'}, {streamerId:'k', at:'2', verb:'live', streamer:'可可', who:'玩家', songs:'《歌》'}]); await settle();
  assert.equal(tones.length, 6, '別的主播的新點歌是另一件事，照響');
  const sound = M.createSound();
  assert.equal(await sound.ringOnce('song:可可', 'song'), 'dup', '整台已經響過');
  const me = M.createAlerts({soundOn: () => true, own: name => name === '怕怕'});
  me.track([]); me.track([{streamerId:'p', at:'3', verb:'live', streamer:'怕怕', who:'玩家', songs:'《歌》'}]); await settle();
  assert.equal(tones.length, 6, '自己的歌：PA Party 會響原本的，看板不響');
  assert.equal(await me.fromPush('song', '怕怕 有人點歌', 'x', 'host-10', '怕怕'), true, '自己的歌的推播：也交給 PA Party');
  me.popup('⏰ 05 分囉，請確認人員', 'x'); await settle();
  assert.equal(tones.length, 9, '系統提醒照響主持音效（嗶嗶嗶三聲）');
  board.popup('⏰ 05 分囉，請確認人員', 'x'); await settle();
  assert.equal(tones.length, 9, '別的畫面同一個提醒不再響');
  globalThis.AudioContext = realStart;
});
// 1.2-SHARE.109 怕怕：小框不要疊在大視窗上擋到字；填收益視窗寫了同一句就只響、不跳小框
test('小框讓開大視窗：上面有位子放上面、都沒位子先藏著不算看過；填收益那句只響不跳', async () => {
  delete localStorage._['papa-host-ring'];
  const tones = [];
  class El { constructor(){ this.children=[]; this.hidden=false; this.innerHTML=''; this.attrs={}; this.style={}; this.offsetHeight=60; } setAttribute(k,v){this.attrs[k]=v} append(c){this.children.push(c)} querySelector(){return null} getBoundingClientRect(){ return {width:200,height:60} } }
  const body = new El(); let modalRect = null;
  globalThis.document = { hidden:false, title:'主持看板', body, createElement:()=>new El(), addEventListener(){}, documentElement:{dataset:{}, clientHeight:1234}, hasFocus:()=>true,
    querySelector:(sel)=> sel === '.hc-modal .box' && modalRect ? {getBoundingClientRect:()=>modalRect} : null };
  globalThis.innerHeight = 1234;
  class Osc{ constructor(){ this.frequency={setValueAtTime:(f)=>{this.f=f},exponentialRampToValueAtTime(){}} } connect(){} start(){ tones.push(this.f) } stop(){} }
  globalThis.AudioContext = class { constructor(){ this.state='running'; this.currentTime=0; this.destination={} } createOscillator(){return new Osc()} createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}} };
  const settle = () => new Promise(r => setTimeout(r, 5));
  const {createAlerts} = await import('../src/host-alerts.js?d');
  const a = createAlerts({soundOn:()=>true, pushOn:()=>false});
  // 填收益視窗開著（手機上視窗在 455～790）：同一句只響一次、不跳小框；推播晚到的同一則也不跳
  modalRect = {top:455, bottom:790, height:335};
  a.popup('⏰ 23:00 這檔時間到，準備換檔', '記得截圖畫面，並填寫本檔收益', '', true); await settle();
  assert.equal(tones.filter(t => t === 1800).length > 0, true, '有響系統提醒');
  const box = body.children[0];
  assert.equal(box.hidden, true, '小框沒有疊上去');
  const n0 = tones.length;
  await a.fromPush('popup', '⏰ 23:00 這檔時間到，準備換檔', 'x', 'r1'); await settle();
  assert.equal(box.hidden, true, '推播晚到的同一則也不跳');
  // 別的事（有人點歌）在視窗開著時來：放到視窗上面的空位，不蓋到視窗
  await a.fromPush('song', '怕怕 有人點歌', '小魚 點了《小幸運》', 's1', '怕怕'); await settle();
  assert.equal(box.hidden, false);
  const top = parseFloat(box.style.top);
  assert.ok(top + 30 <= 455 - 12 && top - 30 >= 0, '小框在視窗上面：' + box.style.top);
  // 視窗很高、上下都沒位子：先藏著
  modalRect = {top:20, bottom:1214, height:1194};
  await a.fromPush('song', '怕怕 有人點歌', '小魚 點了《愛你》', 's2', '怕怕'); await settle();
  assert.equal(box.style.visibility, 'hidden', '沒位子先藏起來');
  // 視窗關掉：回到正中間
  modalRect = null; await a.fromPush('other', '怕怕 取消', 'x', 'o1', '怕怕'); await settle();
  assert.equal(box.style.top, ''); assert.equal(box.style.visibility, '');
});
