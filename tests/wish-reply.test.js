import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../src/core.js';
const at='2026-12-04T12:00:00Z';
function base(){let s=core.empty();s=core.mutate(s,{streamer:'papa',type:'player',data:{name:'Seed'}},{role:'admin'},at);s.wishes=[{id:'w1',streamer_id:'papa',playerId:'P1',title:'晴天',artist:'周杰倫',note:'',url:'',at,status:'收到'}];return s;}
test('streamer reply is stored with time and can be cleared; status change still logs an event',()=>{
 let s=core.mutate(base(),{streamer:'papa',type:'wishAdmin',data:{id:'w1',status:'學習中',reply:'  這週練起來 💪 '}},{role:'admin'},at);
 const w=s.wishes.find(x=>x.id==='w1');assert.equal(w.reply,'這週練起來 💪');assert.equal(w.replyAt,at);assert.equal(w.events.at(-1).to,'學習中');
 s=core.mutate(s,{streamer:'papa',type:'wishAdmin',data:{id:'w1',status:'學習中',reply:''}},{role:'admin'},at);
 assert.equal(s.wishes[0].reply,'');assert.equal(s.wishes[0].replyAt,'');
});
test('status-only update keeps the existing reply; overly long reply is rejected',()=>{
 let s=core.mutate(base(),{streamer:'papa',type:'wishAdmin',data:{id:'w1',status:'考慮中',reply:'好喔'}},{role:'admin'},at);
 s=core.mutate(s,{streamer:'papa',type:'wishAdmin',data:{id:'w1',status:'學習中'}},{role:'admin'},at);
 assert.equal(s.wishes[0].reply,'好喔');
 assert.throws(()=>core.mutate(s,{streamer:'papa',type:'wishAdmin',data:{id:'w1',status:'學習中',reply:'a'.repeat(201)}},{role:'admin'},at),/200/);
});
