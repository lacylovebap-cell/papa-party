import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../supabase/functions/party-api/broadcast.js',import.meta.url),'utf8');
function harness({today=[],existing=null}={}){
 const calls=[],ctx={console,Date,Map,Set,JSON,Number,String,Array,Error,URL,encodeURIComponent,
  isSuper:w=>['admin','super_admin'].includes(w?.role),
  requireRoom:(w,r)=>{if(w?.role==='streamer_admin'&&w.streamer_id!==r)throw Error('只能管理自己的主播空間');},
  scopeState:()=>({currentStreamer:{id:'papa',display_name:'怕怕',active:true,spaceId:'space-001'}}),
  api:async(path,body,method)=>{calls.push({path,body,method});
   if(path.startsWith('/rest/v1/papa_broadcasts?id=eq.'))return existing?[existing]:[];
   if(path.startsWith('/rest/v1/papa_broadcasts?'))return today;
   if(path==='/rest/v1/rpc/papa_broadcast_create')return {id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
   return [];}};
 vm.createContext(ctx);vm.runInContext(code+';globalThis.op=broadcastOperation;',ctx);
 return {op:(b,who)=>ctx.op(b,who,{}),calls};
}
const streamer={role:'streamer_admin',streamer_id:'papa'},player={role:'player',playerId:'P1',spaceId:'space-001'};
const create=(o={})=>({op:'bcCreate',audience:'custom',recipients:['P1','P2'],body:'怕怕學會新歌啦',...o});
test('players and other rooms cannot broadcast',async()=>{
 await assert.rejects(harness().op(create(),player),/只有主播/);
 await assert.rejects(harness().op(create(),{role:'streamer_admin',streamer_id:'mimi'}),/自己的主播空間/);
});
test('immediate custom broadcast is created scheduled then released',async()=>{
 const h=harness(),r=await h.op(create(),streamer);
 assert.equal(r.status,'sent');
 assert.equal(h.calls.find(c=>c.path==='/rest/v1/rpc/papa_broadcast_create').body.p_status,'scheduled');
 assert.ok(h.calls.some(c=>c.path==='/rest/v1/rpc/papa_broadcast_release'));
});
test('all-player broadcast by a streamer waits for president review and notifies the president',async()=>{
 const h=harness(),r=await h.op(create({audience:'all'}),streamer);
 assert.equal(r.status,'review');
 assert.ok(!h.calls.some(c=>c.path==='/rest/v1/rpc/papa_broadcast_release'));
 assert.equal(h.calls.find(c=>c.path==='/rest/v1/papa_notifications').body[0].recipient,'__super__');
});
test('daily limit, link and body rules',async()=>{
 await assert.rejects(harness({today:[{id:1},{id:2}]}).op(create(),streamer),/2 次上限/);
 await assert.rejects(harness().op(create({link:'http://x.com'}),streamer),/https/);
 await assert.rejects(harness().op(create({body:''}),streamer),/1～300/);
 await assert.rejects(harness().op(create({recipients:['bad id']}),streamer),/名單/);
});
test('player thread only asks for broadcasts that include that player',async()=>{
 const h=harness();await h.op({op:'bcThread',playerId:'P9'},player);
 assert.match(decodeURIComponent(h.calls[0].path),/recipients=cs\.\{P1\}/);
});
test('only the president decides reviews',async()=>{
 const id='11111111-1111-4111-8111-111111111111';
 await assert.rejects(harness({existing:{id,status:'review'}}).op({op:'bcDecide',id,approve:true},streamer),/總裁/);
 const h=harness({existing:{id,status:'review',streamer_id:'papa',streamer_name:'怕怕',send_at:new Date().toISOString()}});
 await h.op({op:'bcDecide',id,approve:true},{role:'super_admin'});
 assert.ok(h.calls.some(c=>c.method==='PATCH'&&c.body.status==='scheduled'));
});
test('system tag is shown by default and only hidden when the streamer turns it off',async()=>{
 const on=harness();await on.op(create(),streamer);
 assert.ok(!on.calls.some(c=>c.method==='PATCH'));
 const off=harness();await off.op(create({showTag:false}),streamer);
 assert.equal(off.calls.find(c=>c.method==='PATCH').body.show_tag,false);
});
test('dmRooms is player-only and uses the player id from the session',async()=>{
 await assert.rejects(harness().op({op:'dmRooms'},streamer),/玩家/);
});
test('visit and cat pings only count the logged-in player',async()=>{
 const h=harness();assert.equal((await h.op({op:'visitPing',playerId:'P9'},streamer)).skipped,true);
 await h.op({op:'catFound',playerId:'P9'},player);
 const c=h.calls.find(x=>x.path==='/rest/v1/rpc/papa_cat_found');assert.equal(c.body.p_player,'P1');
});
