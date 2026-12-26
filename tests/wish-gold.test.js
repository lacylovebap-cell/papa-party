import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../src/core.js';
const at='2026-12-24T12:00:00Z';
const run=(s,type,data)=>core.mutate(s,{streamer:'papa',type,data},{role:'admin'},at);
function base(){let s=core.empty();s=run(s,'player',{name:'紫雲'});const pid=s.players[0].playerId;
 s=run(s,'ledger',{playerId:pid,amount:10,note:'金牌',gold:true});s=run(s,'ledger',{playerId:pid,amount:3,note:'散存'});
 s.wishes=[{id:'w1',streamer_id:'papa',playerId:pid,title:'小蘋果',artist:'筷子兄弟',at,status:'收到'},{id:'w2',streamer_id:'papa',playerId:pid,title:'晴天',artist:'周杰倫',at,status:'收到'}];
 return {s,pid,gold:s.ledger.find(l=>l.gold===true).id,small:s.ledger.find(l=>l.amount===3).id};}

test('金牌學歌：標記、照常保留 10 首存歌、可解除',()=>{
 let {s,pid,gold}=base();const before=s.ledger.length;
 s=run(s,'wishAdmin',{id:'w1',status:'收到',gold});
 const w=s.wishes.find(x=>x.id==='w1');assert.equal(w.gold.ledgerId,gold);assert.equal(w.gold.amount,10);
 assert.equal(s.ledger.length,before,'不另外扣存歌');
 assert.deepEqual(core.wishGoldReceipts(s,pid).map(l=>l.id),[],'已配的金牌不再列出');
 assert.deepEqual(core.wishGoldReceipts(s,pid,'w1').map(l=>l.id),[gold],'自己這筆可以看到');
 s=run(s,'wishAdmin',{id:'w1',status:'暫不學'});assert.equal(s.wishes[0].gold.ledgerId,gold,'改狀態不影響金牌');
 s=run(s,'wishAdmin',{id:'w1',status:'暫不學',gold:null});assert.equal(s.wishes[0].gold,undefined);
});
test('一金只配一首；沒標金牌或別人的存歌不能當金牌',()=>{
 let {s,gold,small}=base();
 s=run(s,'wishAdmin',{id:'w1',status:'收到',gold});
 assert.throws(()=>run(s,'wishAdmin',{id:'w2',status:'收到',gold}),/已經配給/);
 assert.throws(()=>run(s,'wishAdmin',{id:'w2',status:'收到',gold:small}),/沒有標成金牌/);
 s.wishes[1].playerId='someone-else';
 assert.throws(()=>run(s,'wishAdmin',{id:'w2',status:'收到',gold}),/找不到/);
});

test('存歌金牌標記：新增、只改備註、改首數都保留，並跟著更新許願連結',()=>{
 let {s,pid,gold,small}=base();
 assert.equal(s.ledger.find(l=>l.id===small).gold,undefined);
 s=run(s,'wishAdmin',{id:'w1',status:'收到',gold});
 const l=s.ledger.find(x=>x.id===gold);
 s=run(s,'ledger',{...l,note:'金牌・聖誕節'});assert.equal(s.ledger.find(x=>x.id===gold).gold,true);
 s=run(s,'ledger',{...s.ledger.find(x=>x.id===gold),amount:11});
 const now=s.ledger.find(x=>!x.voided_at&&x.correction_of===gold);
 assert.equal(now.gold,true);assert.equal(now.amount,11);
 assert.equal(s.wishes.find(w=>w.id==='w1').gold.ledgerId,now.id,'許願跟著連到新的那筆');
 s=run(s,'ledger',{...s.ledger.find(x=>x.id===small),gold:true});assert.equal(s.ledger.find(x=>x.id===small).gold,true,'舊紀錄可以補標金牌');
 s=run(s,'ledger',{playerId:pid,amount:12,gold:false});assert.equal(s.ledger.at(-1).gold,false,'問過不是金牌也記下來');
});

// 12.24-WISH.6 金牌月統計、許願學會日期
import fs from 'node:fs';
import vm from 'node:vm';
import {goldCount} from '../src/gold-learn.js';
function appFns(){
 const src=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8'),start=src.indexOf('function goldMonthsHtml('),end=src.indexOf("function ledgerRows(",start);
 const spent=src.split(/\r?\n/).find(l=>l.startsWith('const wishSpent='));
 const ctx=vm.createContext({timeValue:core.timeValue,goldCount,h:x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),playerName:id=>({P1:'紫雲',P2:'<小明>',P3:'阿花'})[id]||'玩家',Date});
 vm.runInContext(src.slice(start,end)+'\n'+spent+'\nthis.goldMonthsHtml=goldMonthsHtml;this.wishSpent=wishSpent;',ctx);return ctx;
}
test('金牌月統計：每月幾面、誰給最多；台灣日期分月；沒有金牌就不顯示',()=>{
 const f=appFns(),y=new Date(Date.now()+8*3600000).toISOString().slice(0,4);
 const html=f.goldMonthsHtml([{playerId:'P1',at:y+'-12-01T02:00:00Z'},{playerId:'P1',at:y+'-12-05T02:00:00Z'},{playerId:'P2',at:y+'-12-06T02:00:00Z'},{playerId:'P2',at:y+'-11-30T16:30:00Z'},{playerId:'P3',at:y+'-11-02T02:00:00Z'},{playerId:'P2',at:'2025-10-02T02:00:00Z'}]);
 const months=[...html.matchAll(/<small>([^<]+)<\/small><strong>(\d+) <i>面<\/i><\/strong><span>([^<]*(?:&lt;[^<]*)?)<\/span>/g)].map(m=>[m[1],Number(m[2]),m[3]]);
 assert.deepEqual(months,[['12 月',4,'最多 紫雲 ×2'],['11 月',1,'阿花'],['2025 年 10 月',1,'&lt;小明&gt;']],'11/30 16:30Z 是台灣 12/1，算 12 月；名字有跳脫');
 assert.equal(f.goldMonthsHtml([]),'');
 const many=f.goldMonthsHtml([{playerId:'P1',at:y+'-09-01T02:00:00Z'},{playerId:'P3',at:y+'-09-02T02:00:00Z'}]);assert.match(many,/2 位玩家/);
 const lots=f.goldMonthsHtml(Array.from({length:9},(_,i)=>({playerId:'P1',at:'2026-0'+(i+1)+'-10T02:00:00Z'})));assert.equal((lots.match(/ledger-gold-month"/g)||[]).length,6,'最多列最近 6 個月');
});
test('金牌月統計：一次存好幾面的照面數算；以前一大筆搬進來的另外一格，不算在那個月',()=>{
 const f=appFns(),y=new Date(Date.now()+8*3600000).toISOString().slice(0,4),L=(at,amount,x={})=>({playerId:'P1',gold:true,at:y+at,amount,...x});
 const html=f.goldMonthsHtml([L('-12-01T02:00:00Z',10),L('-12-02T02:00:00Z',30),L('-09-26T02:00:00Z',41,{openingBalance:true,goldCount:6}),L('-09-27T02:00:00Z',10,{openingBalance:true})]);
 assert.deepEqual([...html.matchAll(/<small>([^<]+)<\/small><strong>(\d+)/g)].map(m=>m.slice(1)),[['12 月','4'],['9 月','1'],['以前就有的','6']]);
});
test('許願學會日期：花了幾天（台灣日期），當天學會另外寫',()=>{
 const f=appFns();
 assert.equal(f.wishSpent('2026-12-01T16:30:00Z','2026-12-20T05:00:00Z'),'花了 18 天','12/1 16:30Z 是台灣 12/2');
 assert.equal(f.wishSpent('2026-12-20T01:00:00Z','2026-12-20T09:00:00Z'),'當天就學會');
 const src=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
 assert.match(src,/實現（'\+wishSpent\(w\.at,learned\)\+'）'/,'玩家卡片顯示花了幾天');assert.match(src,/class="wish-learned">✅ \$\{wishDay\(learned\)\} 學會 · \$\{wishSpent\(w\.at,learned\)\}/,'主播卡片顯示學會日期');
});
