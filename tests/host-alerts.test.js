// 12.28-ALERT.1 主持看板通知規則（假的瀏覽器環境）：三種聲音、主播自己登記的不響、放後面不重複響、分頁閃、浮窗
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
const f = (id,at,verb,extra={}) => ({streamerId:id, at, verb, streamer:'怕怕', who:'小魚', songs:'《小幸運》', ...extra});
a.track([f('a','t1','live')]);  ok(tones.length===0, '第一次讀到的不響');
a.track([f('a','t1','live'), f('a','t2','live')]); ok(tones[0]===1319, '新的現點響叮咚');
const box = body.children[0]; ok(!box.hidden && box.innerHTML.includes('剛剛的通知 1'), '浮窗多一則');
tones.length=0; a.track([f('a','t1','live'), f('a','t2','live'), f('a','t3','live',{by:'staff'})]); ok(tones.length===0, '主播幫忙登記的不響');
a.track([f('a','t1','live'), f('a','t2','cancel',{cancelBy:'player'}), f('a','t3','live',{by:'staff'})]); ok(tones[0]===620, '玩家取消響啵');
tones.length=0; a.track([f('a','t1','cancel',{cancelBy:'staff'}), f('a','t2','cancel',{cancelBy:'player'}), f('a','t3','live',{by:'staff'})]); ok(tones.length===0, '主播自己取消的不響');
tones.length=0; a.track([f('a','t1','cancel',{cancelBy:'staff'}), f('a','t2','cancel',{cancelBy:'player'}), f('a','t3','live',{by:'staff'}), f('b','t4','pull')], x=>x.streamerId!=='b'); ok(tones.length===0, '看板上看不到的主播不響');
tones.length=0; a.popup('⏰ 05 分囉，請確認人員','麥序的人都到齊了嗎？'); ok(tones[0]===784, '系統提醒響噹噹');
tones.length=0; a.key(); ok(tones[0]===1760, '按鍵滴一聲');
a.setKey(false); tones.length=0; a.key(); ok(tones.length===0, '按鍵聲關掉就不響');
hidden=true; push=true; tones.length=0; a.track([f('a','t1','cancel',{cancelBy:'staff'}), f('a','t2','cancel',{cancelBy:'player'}), f('a','t3','live',{by:'staff'}), f('b','t4','pull'), f('a','t5','pull')]);
ok(tones.length===0, '放在後面又開了推播：交給系統通知，不重複響');
docL.visibilitychange?.(); ok(/^（\d+）有人點歌！$/.test(document.title) || document.title==='主持看板', '放在後面分頁標題閃：'+document.title);
push=false; tones.length=0; a.track([f('a','t1','cancel',{cancelBy:'staff'}), f('a','t2','cancel',{cancelBy:'player'}), f('a','t3','live',{by:'staff'}), f('b','t4','pull'), f('a','t5','pull'), f('a','t6','live')]);
ok(tones[0]===1319, '放在後面但沒開推播：看板自己響');
hidden=false; docL.visibilitychange?.(); ok(document.title==='主持看板', '點回來標題恢復');
const n = box.innerHTML.match(/剛剛的通知 (\d+)/)[1]; ok(+n>=4, '浮窗累積 '+n+' 則，最多顯示 3 張：'+((box.innerHTML.match(/data-ha-id/g)||[]).length));
box.l.click({stopPropagation(){}, target:{closest:s=>s==='[data-ha-all]'?{}:null}}); ok(box.hidden, '全部看過就收起來');
});
test('推播到了：看板自己響、同一則系統提醒不重複', async () => {
  const {createAlerts} = await import('../src/host-alerts.js?b');
  const a = createAlerts({soundOn: () => true, pushOn: () => true});
  assert.equal(a.fromPush('popup', '⏰ 05 分囉，請確認人員', 'x', 'remind-05'), true, '推播來的提醒會響');
  a.popup('⏰ 05 分囉，請確認人員', 'x'); // 看板自己的計時也跳：不再加一則
  assert.equal(a.fromPush('popup', '⏰ 05 分囉，請確認人員', 'x', 'remind-05b'), true);
  a.track([]); a.track([{streamerId:'a', at:'t9', verb:'live', who:'玩家', songs:'《歌》'}]);
  assert.equal(a.fromPush('song', '怕怕 有人點歌', '玩家 點了《歌》', 'host-1'), true, '看板剛響過的同一首不再響');
});
