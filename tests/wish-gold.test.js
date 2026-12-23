import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../src/core.js';
const at='2026-12-24T12:00:00Z';
const run=(s,type,data)=>core.mutate(s,{streamer:'papa',type,data},{role:'admin'},at);
function base(){let s=core.empty();s=run(s,'player',{name:'紫雲'});const pid=s.players[0].playerId;
 s=run(s,'ledger',{playerId:pid,amount:10,note:'金牌'});s=run(s,'ledger',{playerId:pid,amount:3,note:'散存'});
 s.wishes=[{id:'w1',streamer_id:'papa',playerId:pid,title:'小蘋果',artist:'筷子兄弟',at,status:'收到'},{id:'w2',streamer_id:'papa',playerId:pid,title:'晴天',artist:'周杰倫',at,status:'收到'}];
 return {s,pid,gold:s.ledger.find(l=>l.amount===10).id,small:s.ledger.find(l=>l.amount===3).id};}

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
test('一金只配一首；未滿 10 首或別人的存歌不能當金牌',()=>{
 let {s,gold,small}=base();
 s=run(s,'wishAdmin',{id:'w1',status:'收到',gold});
 assert.throws(()=>run(s,'wishAdmin',{id:'w2',status:'收到',gold}),/已經配給/);
 assert.throws(()=>run(s,'wishAdmin',{id:'w2',status:'收到',gold:small}),/10 首/);
 s.wishes[1].playerId='someone-else';
 assert.throws(()=>run(s,'wishAdmin',{id:'w2',status:'收到',gold}),/找不到/);
});
