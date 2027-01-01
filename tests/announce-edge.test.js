import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../supabase/functions/party-api/announce.js',import.meta.url),'utf8');
function harness(rows=[],subs=[]){
 const calls=[],pushes=[],ctx={console,Date,Map,Set,JSON,Number,String,Array,Error,encodeURIComponent,
  isSuper:w=>['admin','super_admin'].includes(w?.role),
  requireRoom:(w,r)=>{if(w?.role==='streamer_admin'&&w.streamer_id!==r)throw Error('只能管理自己的主播空間');},
  scopeState:()=>({currentStreamer:{id:'papa',display_name:'怕怕',active:true,spaceId:'space-001'}}),
  schedulePush:(room,rec)=>pushes.push([room,rec]),
  loadCommunicationState:async()=>({streamers:[{id:'papa',display_name:'怕怕',active:true},{id:'mimi',display_name:'咪醬',active:true}]}),
  api:async(path,body,method)=>{calls.push({path,body,method});
   if(path.startsWith('/rest/v1/papa_announcements?'))return rows.filter(r=>path.includes('streamer_id=eq.'+encodeURIComponent(r.streamer_id))||path.includes('streamer_id.eq.'+encodeURIComponent(r.streamer_id)+')')||path.includes('scope'+(path.includes('or=(')?'.eq.':'=eq.')+'platform')&&r.scope==='platform'||path.includes('id=eq.'+r.id));
   if(path.startsWith('/rest/v1/papa_announcement_reads'))return [];
   if(path.startsWith('/rest/v1/papa_push_subscriptions'))return subs;
   if(path.startsWith('/rest/v1/papa_notifications?')&&!method)return [];
   if(path==='/rest/v1/rpc/papa_announcement_create')return {id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
   if(path==='/rest/v1/rpc/papa_announcement_mark')return {read_at:'x',acked_at:body.ack?'y':null};
   return null;}};
 vm.createContext(ctx);vm.runInContext(code+';globalThis.op=announceOperation;',ctx);
 return {op:(b,who)=>ctx.op(b,who,{}),calls,pushes};
}
const base={scope:'room',streamer_id:'papa',author_name:'怕怕',title:'t',body:'b',audience:'all',targets:[],pinned:true,require_ack:true,push:false,created_at:new Date().toISOString(),expires_at:null,removed_at:null};
const player={role:'player',playerId:'P1',spaceId:'space-001'};
test('player sees active room announcements only, targeted ones only when chosen',async()=>{
 const rows=[{...base,id:'11111111-1111-4111-8111-111111111111'},{...base,id:'22222222-2222-4222-8222-222222222222',audience:'targets',targets:['P2']},{...base,id:'33333333-3333-4333-8333-333333333333',expires_at:new Date(Date.now()-1000).toISOString()}];
 const r=await harness(rows).op({op:'annFeed'},player);
 assert.deepEqual(r.rows.map(x=>x.id),['11111111-1111-4111-8111-111111111111']);
});
test('發通知：平台公告照對象給人看，舊的平台公告照舊只有主播',async()=>{
 const plat={...base,scope:'platform',streamer_id:'__global__'},id=n=>String(n).repeat(8)+'-1111-4111-8111-111111111111';
 const rows=[{...plat,id:id(1),reach:'all',people:[]},{...plat,id:id(2),reach:'player',people:[]},{...plat,id:id(3)},{...plat,id:id(4),reach:'pick',people:['player:P1']},{...plat,id:id(5),reach:'all',keep:false,people:[]},{...plat,id:id(6),reach:'all',status:'later',people:[]}];
 const see=async who=>(await harness(rows).op({op:'annFeed'},who)).rows.map(r=>r.id[0]).join('');
 assert.equal(await see(player),'124');assert.equal(await see({role:'streamer_admin',streamer_id:'papa'}),'13');assert.equal(await see({role:'super_admin'}),'1234');
});
test('player cannot create; streamer of another room cannot manage',async()=>{
 await assert.rejects(harness().op({op:'annCreate',title:'a',body:'b'},player),/只有主播/);
 await assert.rejects(harness().op({op:'annManage'},{role:'streamer_admin',streamer_id:'mimi'}),/自己的主播空間/);
 await assert.rejects(harness().op({op:'annCreate',platform:true,title:'a',body:'b'},{role:'streamer_admin',streamer_id:'papa'}),/總裁/);
});
test('daily limit of 2 room announcements',async()=>{
 const today=[{...base,id:'11111111-1111-4111-8111-111111111111'},{...base,id:'22222222-2222-4222-8222-222222222222'}];
 await assert.rejects(harness(today).op({op:'annCreate',title:'a',body:'b'},{role:'streamer_admin',streamer_id:'papa'}),/2 則上限/);
});
test('push goes only to subscribed players in the audience, once each',async()=>{
 const h=harness([],[{recipient:'P1'},{recipient:'P1'},{recipient:'P2'},{recipient:'__admin__'}]);
 const r=await h.op({op:'annCreate',title:'本週調整',body:'內容',push:true,audience:'targets',targets:['P1','P9']},{role:'streamer_admin',streamer_id:'papa'});
 assert.equal(r.pushed,1);
 const insert=h.calls.find(c=>c.path==='/rest/v1/papa_notifications');
 assert.equal(JSON.stringify(insert.body.map(n=>n.recipient)),'["P1"]');
 assert.equal(insert.body[0].type,'announcement');
});
test('platform announcement pushes each subscribed streamer account once',async()=>{
 const h=harness([],[{streamer_id:'papa'},{streamer_id:'papa'},{streamer_id:'mimi'}]);
 const r=await h.op({op:'annCreate',platform:true,title:'維護',body:'內容',push:true},{role:'super_admin'});
 assert.equal(r.pushed,2);
 assert.deepEqual(h.calls.find(c=>c.path==='/rest/v1/papa_notifications').body.map(n=>n.streamer_id+':'+n.recipient),['papa:__admin__','mimi:__admin__']);
});
test('ack is only recorded for announcements that ask for it',async()=>{
 const id='11111111-1111-4111-8111-111111111111',h=harness([{...base,id,require_ack:false}]);
 await h.op({op:'annRead',id,ack:true},player);
 assert.equal(h.calls.find(c=>c.path==='/rest/v1/rpc/papa_announcement_mark').body.ack,false);
});
