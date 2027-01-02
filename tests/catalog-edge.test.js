import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {stripTypeScriptTypes} from './support/ask-once-off.js';
import {execFileSync} from 'node:child_process';
import {empty,mutate} from '../src/core.js';
import {createRoomDraft,recordRoomDraftAction,recordRoomDraftImport} from '../src/room-draft.js';
import {stateEntries} from '../src/state-patch.js';

import {edgeRoute} from './support/edge-imports.js';
let edgeSource;
function edge(allowRead=false){
 if(!edgeSource){
  execFileSync(process.execPath,['build-edge.mjs'],{cwd:new URL('../',import.meta.url)});
  const code=fs.readFileSync(new URL('../deploy-function.txt',import.meta.url),'utf8').replace(/^import webpush .*;\r?\n/m,'const webpush={};');
  edgeSource=stripTypeScriptTypes(code);
 }
 let handler;
 const calls=[];
 const meta={data:{streamers:[{id:'papa',slug:'papa',active:true,display_name:'怕怕'},{id:'michelle',slug:'michelle',active:true,display_name:'米雪'}],streamerSettings:{}}};
 const context=vm.createContext({URL,crypto,structuredClone,TextEncoder,console,Date,Response,Deno:{env:{get:k=>k==='SUPABASE_URL'?'https://example.test':'test'},serve:h=>handler=h},EdgeRuntime:{waitUntil:()=>{}},fetch:()=>{throw Error('unexpected network');}});
 vm.runInContext(edgeSource,context);
 context.testActor=null;
 context.mockApi=async(path,body)=>{
  // 場館定價（12 月起每次讀主播資料都會一起讀）不算進「做了幾次查詢」。
  // 主播帳號的權限檢查也是 12 月新增的前置讀取，同樣不算；這裡一律有權限。
  if(path.endsWith('/papa_management_room_permission'))return true;
  if(!path.includes('papa_space_policies?'))calls.push({path,body});
  if(path.includes('papa_accounting_summary'))return {day:body.requested_day||'2026-10-13',timezone:'Asia/Taipei',rolloverHour:19,stored:0,scope:{spaceId:body.requested_space,roomId:body.requested_room},received:0,sung:0,saved:0,reserved:0,available:0,revision:7};
  if(path.includes('papa_streamer_directory'))return meta.data.streamers;
  if(path.includes('papa_v2_revision?'))return [{revision:7}];
  // Hall pricing (10.29-PRICE.2) is read alongside the room snapshot; none here.
  if(path.includes('papa_space_policies?'))return [];
  if(path.includes('papa_v2_scoped_read_snapshot'))return {revision:7,rows:[{kind:'meta',id:'1',data:{schemaVersion:3,...meta.data}},{kind:'settings',id:'1',data:{}}]};
  if(path.endsWith('/papa_catalog_song_metadata_conditional'))return {spaceId:'space-001',roomId:body.room_id,signature:'a'.repeat(64),unchanged:false,rows:[]};
  if(path.includes('papa_catalog_song_metadata'))return [];
  if(path.includes('papa_song_search_room'))return {songIds:['local-song'],total:1,hasMore:false};
  if(path.includes('papa_catalog_search'))return {rows:[{id:'variant-id',title:'公開歌名',artist:'歌手'}],total:1,hasMore:false};
  if(path.includes('papa_catalog_song_links?'))return [{variant_id:'11111111-1111-4111-8111-111111111111'}];
  if(path.includes('papa_catalog_get_lyrics'))return {body:'只供主播看的完整歌詞',revision:2,mode:'shared',privateNote:'換氣',variantId:'11111111-1111-4111-8111-111111111111'};
  if(path.includes('papa_catalog_governance')||path.includes('papa_catalog_language_filter_save'))return {ok:true,revision:8};
  if(path.includes('papa_catalog_language_filter'))return {mode:'auto',languageIds:['zh'],languages:[{id:'zh',name:'國語',active:true,sortOrder:0}]};
  if(path.includes('papa_notice_inbox'))return {rows:[],unread:{},preferences:{},topic:null};
  if(path.includes('papa_notice_sound_version'))return 'v1';
  if(path.includes('papa_notice_config?id=eq.player_sound'))return [{value:{data:'data:audio/mp4;base64,YQ=='}}];
  if(path.endsWith('/papa_room_read'))throw Object.assign(Error('missing'),{roomReadUnavailable:true});
  throw Error('unexpected database path: '+path);
 };
 context.edgeRoute=edgeRoute;vm.runInContext('actor=async()=>testActor;api=async(path,body)=>{[path,body]=edgeRoute(path,body);return mockApi(path,body);};'+(allowRead?'':'load=async()=>{throw Error("full snapshot was loaded")};'),context);
 const request=async body=>{
  const response=await handler({method:'POST',json:async()=>body});
  return {status:response.status,data:JSON.parse(await response.text())};
 };
 return {context,calls,request};
}

test('draft source is a canonical room-only lean read, without full backup or lyric hydration',async()=>{
 const {context,calls,request}=edge(true),old=context.mockApi;
 context.testActor={role:'super_admin',accountId:'verified-president',spaceId:null};
 let state=mutate(empty(),{type:'song',data:{title:'Own song',artist:'Artist',lyrics:'unrequested private body'}},{role:'admin'},'2026-10-01T04:00:00.000Z');state.revision=7;
 const rows=stateEntries(state).map(row=>row.kind==='songs'?{...row,data:{...row.data,lyrics:undefined}}:row);
 context.mockApi=async(path,body)=>{if(path.endsWith('papa_v2_scoped_read_snapshot_in_space')){calls.push({path,body});assert.deepEqual(JSON.parse(JSON.stringify(body)),{requested_room:'papa',allowed_space:'space-001'});return {revision:7,rows};}return old(path,body);};
 const result=await request({op:'draftStart',streamer:'papa'});assert.equal(result.status,200,JSON.stringify(result.data));
 assert.equal(result.data.draft.baseRevision,7);assert.equal(result.data.draft.journal.baseRevision,7);assert.equal(result.data.draft.journal.streamerId,'papa');assert.equal(result.data.draft.journal.spaceId,'space-001');
 assert.equal(JSON.stringify(result.data).includes('unrequested private body'),false);assert.equal(calls.length,2);
 assert.equal(calls.some(call=>/papa_v2_snapshot|backup|commit|catalog_song_metadata|room_write_snapshot/.test(call.path)),false);
 for(const actor of [null,{role:'player',playerId:'P1'},{role:'streamer_admin',streamer_id:'papa'}]){context.testActor=actor;const before=calls.length;assert.equal((await request({op:'draftStart',streamer:'papa'})).status,400);assert.equal(calls.length,before);}
});

test('publish ignores a replacement state and replays dependent new rows through one original scoped transaction',async()=>{
 const {context,calls,request}=edge(true),old=context.mockApi,at='2026-10-01T04:00:00.000Z';
 context.testActor={role:'super_admin',accountId:'verified-president',spaceId:null};
 let source=mutate(empty(),{type:'song',data:{title:'Existing',artist:'Artist'}},{role:'admin'},at);source.revision=7;delete source.songs[0].lyrics;
 let state=source,journal=createRoomDraft(source,'papa');
 ({state,journal}=recordRoomDraftAction(state,journal,{type:'player',data:{name:'Created',balance:3}},{role:'admin'},at));const player=state.players.at(-1);
 ({state,journal}=recordRoomDraftAction(state,journal,{type:'song',data:{title:'Created song',artist:'Artist'}},{role:'admin'},at));const song=state.songs.at(-1);
 ({state,journal}=recordRoomDraftAction(state,journal,{type:'onBehalf',data:{songId:song.songId,playerId:player.playerId,kind:'saved',completed:true}},{role:'admin'},at));
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_v2_scoped_read_snapshot_in_space')){calls.push({path,body});return {revision:7,rows:stateEntries(source)};}
  if(path.endsWith('papa_room_admin_commit')){calls.push({path,body});assert.equal(body.expected,7);assert.equal(body.requested_room,'papa');assert.equal(body.actor_context.account_id,'verified-president');assert.equal(body.actor_context.space_id,'space-001');assert.equal(body.actor_context.action,'publish');
   assert.equal(body.changes.find(row=>row.kind==='players').id,player.playerId);assert.equal(body.changes.find(row=>row.kind==='songs').id,song.songId);
   const queue=body.changes.find(row=>row.kind==='queue');assert.equal(queue.data.playerId,player.playerId);assert.equal(queue.data.songId,song.songId);assert.equal(queue.data.status,'completed');
   assert.equal(body.removed.length,0);assert.equal(JSON.stringify(body).includes('ATTACKER'),false);return 8;
  }return old(path,body);
 };
 const result=await request({op:'publish',revision:7,baseRevision:7,streamer:'papa',journal,state:{revision:7,schemaVersion:3,streamerSettings:{},players:[],songs:[{songId:'ATTACKER'}]}});
 assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.state.revision,8);
 assert.equal(calls.filter(call=>call.path.endsWith('papa_room_admin_commit')).length,1);assert.equal(calls.filter(call=>call.path.endsWith('papa_v2_scoped_read_snapshot_in_space')).length,1);
 assert.equal(calls.some(call=>/papa_v2_snapshot|papa_release_b_commit|backup|room_write_snapshot/.test(call.path)),false);
});

test('native commit adapter passes explicit profile bindings once, strips legacy password and avoids duplicating bindings in audit context',async()=>{
 const {context,calls}=edge(),old=context.mockApi,room='native-room',space='space-native';
 const before=mutate(empty(),{type:'settings',data:{}},{role:'admin'},'2026-10-01T04:00:00.000Z');
 before.streamers=[{id:room,slug:room,display_name:'Native',active:true,spaceId:space}];before.streamerSettings={[room]:structuredClone(before.settings)};before.revision=7;
 const after=mutate(before,{streamer:room,type:'player',data:{name:'New native',balance:2}},{role:'admin'},'2026-10-01T04:00:00.000Z'),id=after.players.at(-1).playerId;
 const bindings=[{player_id:id,account_id:'11111111-1111-4111-8111-111111111111',membership_id:'22222222-2222-4222-8222-222222222222'}];
 context.mockApi=async(path,body)=>{if(path.endsWith('papa_room_admin_commit_with_player_bindings')){calls.push({path,body});assert.equal(body.expected,7);assert.equal(body.requested_room,room);assert.deepEqual(JSON.parse(JSON.stringify(body.player_bindings)),bindings);assert.equal(Object.hasOwn(body.actor_context,'player_bindings'),false);assert.equal(body.actor_context.space_id,space);
  const profile=body.changes.find(row=>row.kind==='players');assert.equal(profile.id,id);assert.equal(Object.hasOwn(profile.data,'password'),false);assert.equal(body.changes.find(row=>row.kind==='ledger').data.playerId,id);return 8;}return old(path,body);};
 context.nativeBefore=before;context.nativeAfter=after;context.nativeContext={role:'super_admin',account_id:'verified-president',space_id:space,streamer_id:room,roomWriteScoped:true,player_bindings:bindings,action:'import'};
 const result=await vm.runInContext('commit(nativeBefore,nativeAfter,nativeContext)',context);assert.equal(result.revision,8);assert.equal(calls.filter(row=>row.path.endsWith('papa_room_admin_commit_with_player_bindings')).length,1);assert.equal(calls.some(row=>row.path.endsWith('papa_release_b_commit')||row.path.endsWith('papa_room_admin_commit')),false);
});

test('publish denies stale/unlogged/foreign drafts, UID tampering and normalized grants without writes',async()=>{
 const {context,calls,request}=edge(true),old=context.mockApi,at='2026-10-01T04:00:00.000Z';context.testActor={role:'super_admin',accountId:'verified-president',spaceId:null};
 const source=mutate(empty(),{type:'song',data:{title:'Existing',artist:'Artist'}},{role:'admin'},at);source.revision=7;
 context.mockApi=async(path,body)=>{if(path.endsWith('papa_v2_scoped_read_snapshot_in_space')){calls.push({path,body});return {revision:7,rows:stateEntries(source)};}return old(path,body);};
 const recorded=recordRoomDraftAction(source,createRoomDraft(source,'papa'),{type:'song',data:{title:'New',artist:'Artist'}},{role:'admin'},at).journal;
 const body={op:'publish',streamer:'papa',revision:7,baseRevision:7,journal:recorded};
 for(const patch of [{journal:undefined},{baseRevision:6,journal:{...recorded,baseRevision:6}},{journal:{...recorded,spaceId:'space-002'}},{journal:{...recorded,streamerId:'michelle'}},{journal:{...recorded,actions:[{...recorded.actions[0],ids:[source.songs[0].songId]}]}},{journal:{...recorded,actions:[{kind:'mutate',action:{type:'extraQuota',data:{}},time:at,ids:[]}]}},{journal:{...recorded,actions:[{kind:'mutate',action:{type:'song',data:{songId:'foreign-song',title:'Foreign',artist:'Artist'}},time:at,ids:[crypto.randomUUID()]}]}}])assert.equal((await request({...body,...patch})).status,400);
 assert.equal(calls.some(call=>/commit|papa_v2_snapshot/.test(call.path)),false);
});

test('legacy migration requires an empty initial platform and rechecks the reviewed revision/source before one audited commit',async()=>{
 const {context,calls,request}=edge(true),old=context.mockApi;
 context.testActor={role:'super_admin',accountId:'verified-president',spaceId:null};
 let source=mutate(empty(),{type:'settings',data:{}},{role:'admin'},'2026-10-01T04:00:00.000Z');source.revision=7;
 let legacy={songs:[{id:1,title:'Legacy song',artist:'Artist',lyrics:'legacy custom'}],users:[{id:1,name:'Legacy player',ids:['Legacy ID'],credits:2,playerPassword:'keep source password'}]};
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_v2_snapshot')){calls.push({path,body});return {revision:7,rows:stateEntries(source)};}
  if(path==='/rest/v1/party_state?id=eq.1&select=data&limit=1'){calls.push({path,body});return [{data:structuredClone(legacy)}];}
  if(path.endsWith('papa_release_b_commit')){calls.push({path,body});assert.equal(body.expected,7);assert.equal(body.actor_context.role,'super_admin');assert.equal(body.actor_context.account_id,'verified-president');assert.equal(body.actor_context.space_id,'space-001');assert.equal(body.actor_context.action,'migrate');
   const player=body.changes.find(row=>row.kind==='players');assert.equal(player.data.password,'keep source password');assert.equal(body.changes.find(row=>row.kind==='songs').data.lyrics,'legacy custom');return 8;
  }return old(path,body);
 };
 const preview=await request({op:'migrate',streamer:'papa'});assert.equal(preview.status,200,JSON.stringify(preview.data));assert.equal(preview.data.baseRevision,7);assert.equal(preview.data.counts.players,1);assert.equal(preview.data.backup.users[0].credits,2);
 const confirm={op:'migrate',streamer:'papa',confirm:true,revision:7,sourceHash:preview.data.sourceHash};
 assert.equal((await request({...confirm,revision:6})).status,400);assert.equal((await request({...confirm,sourceHash:'forged'})).status,400);
 legacy={...legacy,status:{status:'準備中'}};assert.equal((await request(confirm)).status,400);legacy={songs:legacy.songs,users:legacy.users};
 const saved=await request(confirm);assert.equal(saved.status,200,JSON.stringify(saved.data));assert.equal(saved.data.state.revision,8);assert.equal(calls.filter(row=>row.path.endsWith('papa_release_b_commit')).length,1);
 source.players=[{playerId:'Existing',name:'Existing',ids:[],names:[]}];assert.equal((await request({op:'migrate',streamer:'papa'})).status,400);
 source.players=[];source.streamers.push({id:'foreign',slug:'foreign',display_name:'Foreign',active:true,spaceId:'space-002'});assert.equal((await request({op:'migrate',streamer:'papa'})).status,400);
 for(const actor of [null,{role:'player',playerId:'P1'},{role:'streamer_admin',streamer_id:'papa'}]){context.testActor=actor;const before=calls.length;assert.equal((await request({op:'migrate',streamer:'papa'})).status,400);assert.equal(calls.length,before);}
});

test('president legacy player import is bounded and room-scoped with the original opening-credit flow',async()=>{
 const {context,calls,request}=edge(true),old=context.mockApi,at='2026-10-01T04:00:00.000Z';context.testActor={role:'super_admin',accountId:'verified-president',spaceId:null};
 const source=mutate(empty(),{type:'song',data:{title:'Existing',artist:'Artist'}},{role:'admin'},at);source.revision=7;
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_v2_room_write_snapshot_in_space')){calls.push({path,body});assert.deepEqual(JSON.parse(JSON.stringify(body.selected_song_ids)),[]);return {revision:7,rows:stateEntries(source)};}
  if(path.endsWith('papa_room_admin_commit')){calls.push({path,body});assert.equal(body.removed.length,0);const player=body.changes.find(row=>row.kind==='players'),ledger=body.changes.find(row=>row.kind==='ledger');assert.equal(player.data.name,'Created');assert.equal(ledger.data.playerId,player.id);assert.equal(ledger.data.streamer_id,'papa');assert.equal(ledger.data.amount,2);return 8;}return old(path,body);
 };
 const result=await request({op:'import',streamer:'papa',revision:7,kind:'players',text:'Created｜ID｜｜Alias｜2',choices:['add']});assert.equal(result.status,200,JSON.stringify(result.data));
 assert.equal(calls.filter(call=>call.path.endsWith('papa_room_admin_commit')).length,1);assert.equal(calls.some(call=>/papa_v2_snapshot|papa_release_b_commit/.test(call.path)),false);
});

test('president streamer creation uses one metadata snapshot and one atomic registry commit in the canonical Space',async()=>{
 const {context,calls,request}=edge(),old=context.mockApi,scope='native-space',room='native-room';
 context.testActor={role:'super_admin',accountId:'11111111-1111-4111-8111-111111111111',spaceId:null};
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_streamer_registry_snapshot')){
   calls.push({path,body});assert.equal(body.requested_room,room);assert.equal(body.subject,context.testActor.accountId);
   return {revision:7,canonicalSpace:{id:scope},canonicalRoom:room,rows:[{kind:'meta',id:'1',data:{schemaVersion:3,
    streamers:[{id:room,slug:room,display_name:'Native Room',active:true,spaceId:scope,privateDescriptor:'private-native'},
     {id:'papa',slug:'papa',display_name:'Legacy',active:true,spaceId:'space-001'}],
    streamerSettings:{[room]:{manual:'private native settings'}}}},{kind:'settings',id:'1',data:{manual:'private native settings'}}]};
  }
  if(path.endsWith('papa_streamer_registry_commit')){
   calls.push({path,body});assert.equal(body.requested_space,scope);assert.equal(body.replacement_room.spaceId,scope);
   assert.equal(body.actor_context.account_id,context.testActor.accountId);assert.equal(body.actor_context.space_id,scope);
   assert.deepEqual(Array.from(body.room_settings.tags),[]);assert.notEqual(body.room_settings.manual,'private native settings');return 8;
  }return old(path,body);
 };
 const result=await request({op:'mutate',revision:7,streamer:room,action:{type:'streamer',data:{slug:'new-room',display_name:'New Room',active:true}}});
 assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.state.revision,8);
 assert.equal(result.data.state.streamers.length,2);assert.ok(result.data.state.streamers.every(r=>r.spaceId===scope));
 assert.equal(result.data.state.currentStreamer.id,room);
 for(const secret of ['private-native','private native settings','Legacy'])assert.equal(JSON.stringify(result.data).includes(secret),false);
 assert.equal(calls.length,2);assert.equal(calls.some(c=>c.path.includes('papa_v2_snapshot')||c.path.includes('papa_catalog_song_metadata')||c.path.includes('papa_release_b_commit')),false);
});

test('registry requests reject non-presidents and malformed or cross-Space edits before any write',async()=>{
 const {context,calls,request}=edge(),old=context.mockApi;
 const body={op:'mutate',revision:7,streamer:'papa',action:{type:'streamer',data:{slug:'new-room',display_name:'New'}}};
 for(const who of [null,{role:'player',playerId:'P1'},{role:'streamer_admin',streamer_id:'papa'}]){
  context.testActor=who;assert.equal((await request(body)).status,400);
 }
 assert.equal(calls.length,0);
 context.testActor={role:'super_admin',accountId:'11111111-1111-4111-8111-111111111111',spaceId:null};
 for(const data of [{...body.action.data,spaceId:'forged'},{...body.action.data,active:'false'}])
  assert.equal((await request({...body,action:{type:'streamer',data}})).status,400);
 assert.equal(calls.length,0);
 context.mockApi=async(path,params)=>{
  if(path.endsWith('papa_streamer_registry_snapshot')){calls.push({path,body:params});return {revision:7,canonicalSpace:{id:'space-001'},canonicalRoom:'papa',
   rows:[{kind:'meta',id:'1',data:{schemaVersion:3,streamers:[{id:'papa',slug:'papa',display_name:'Papa',spaceId:'space-001'},
    {id:'foreign',slug:'foreign',display_name:'Foreign',spaceId:'native-space'}],streamerSettings:{papa:{}}}},{kind:'settings',id:'1',data:{}}]};}
  return old(path,params);
 };
 for(const data of [{...body.action.data,id:'foreign'},{...body.action.data,id:'missing'}])
  assert.equal((await request({...body,action:{type:'streamer',data}})).status,400);
 assert.equal((await request({...body,revision:6})).status,400);
 assert.equal(calls.length,3);assert.ok(calls.every(c=>c.path.endsWith('papa_streamer_registry_snapshot')));
});

test('explicit president backup uses one complete export and retains business data plus native recovery metadata',async()=>{
 const {context,calls,request}=edge(),old=context.mockApi;
 const state=mutate(empty(),{type:'song',data:{title:'Private source',artist:'Artist',lyrics:'source lyric'}},{role:'admin'});
 state.players=[{playerId:'P1',name:'Legacy Player',password:'existing legacy secret',ids:[]}];
 const architecture={formatVersion:1,tables:{papa_space_player_profiles:[{space_id:'native-space',player_id:'P1',data:{name:'Independent native'}}],
  papa_player_extra_quotas:[{streamer_id:'native-room',player_id:'P1',extra_quota:3}]},manifest:{excluded:['device sessions']}};
 context.testActor={role:'super_admin',accountId:'11111111-1111-4111-8111-111111111111',spaceId:null};
 context.mockApi=async(path,body)=>{if(path.endsWith('papa_president_full_backup')){calls.push({path,body});assert.equal(body.subject,context.testActor.accountId);return {revision:7,rows:stateEntries(state),architecture};}return old(path,body);};
 const result=await request({op:'backup',streamer:'native-room'});
 assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.backup.players[0].password,'existing legacy secret');
 assert.equal(result.data.backup.songs[0].lyrics,'source lyric');assert.deepEqual(result.data.backup.architecture,architecture);
 assert.equal(calls.length,1);assert.equal(calls[0].path,'/rest/v1/rpc/papa_president_full_backup');
 for(const who of [null,{role:'player',playerId:'P1'},{role:'streamer_admin',streamer_id:'papa'},{role:'super_admin'}]){
  context.testActor=who;assert.equal((await request({op:'backup'})).status,400);
 }
 assert.equal(calls.length,1);
});

test('legacy player search and password login use a room-only source and never a platform snapshot',async()=>{
 const {context,calls,request}=edge(true),old=context.mockApi;
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_v2_scoped_read_snapshot_in_space')){
   calls.push({path,body});assert.equal(body.allowed_space,'space-001');
   return {revision:7,rows:[{kind:'meta',id:'1',data:{schemaVersion:3,streamers:[{id:'papa',slug:'papa',display_name:'怕怕',active:true}],streamerSettings:{papa:{}}}},
    {kind:'settings',id:'1',data:{}},{kind:'players',id:'P1',data:{playerId:'P1',name:'Player One',ids:['001'],names:[],password:'private password'}}]};
  }
  if(path==='/rest/v1/papa_v2_sessions'){calls.push({path,body});return null;}
  if(path.endsWith('papa_bind_verified_legacy_session')){calls.push({path,body});return {role:'player',accountId:'bound-account',spaceId:'space-001'};}
  return old(path,body);
 };
 const found=await request({op:'search',streamer:'papa',query:'Player'});
 assert.equal(found.status,200,JSON.stringify(found.data));assert.equal(found.data.players[0].hasPassword,true);
 assert.equal(JSON.stringify(found.data).includes('private password'),false);
 const login=await request({op:'login',streamer:'papa',playerId:'P1',password:'private password'});
 assert.equal(login.status,200,JSON.stringify(login.data));assert.ok(login.data.token.startsWith('player:'));
 assert.equal(calls.filter(c=>c.path.endsWith('papa_v2_scoped_read_snapshot_in_space')).length,2);
 assert.equal(calls.some(c=>c.path.endsWith('papa_v2_snapshot')||c.path.includes('papa_catalog_get_lyrics')),false);
});

test('queue completion uses one room snapshot and the existing notification transaction without reading lyrics/full history',async()=>{
 const {context,calls,request}=edge(true);const now=new Date().toISOString();
 let state=mutate(empty(),{type:'song',data:{title:'Song',artist:'Artist',lyrics:'private source lyric'}},{role:'admin'},now);
 state=mutate(state,{type:'streamerDraw',data:{songId:state.songs[0].songId}},{role:'admin'},now);
 state=mutate(state,{type:'queue',data:{id:state.queue[0].id,operation:'stage',preparationMinutes:0}},{role:'admin'},now);
 const rows=stateEntries(state).map(row=>row.kind==='songs'?{...row,data:{...row.data,lyrics:undefined}}:row);
 const old=context.mockApi;context.testActor={role:'streamer_admin',streamer_id:'papa',spaceId:'space-001'};
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_v2_scoped_read_snapshot_in_space')){calls.push({path,body});return {revision:7,rows};}
  if(path.endsWith('papa_room_operational_commit')){calls.push({path,body});assert.equal(body.requested_room,'papa');assert.ok(body.changes.every(r=>['queue','ledger','wishes'].includes(r.kind)));return 8;}
  return old(path,body);
 };
 const result=await request({op:'mutate',revision:7,streamer:'papa',action:{type:'queue',data:{id:state.queue[0].id,operation:'complete'}}});
 assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.state.queue[0].status,'completed');
 assert.equal(calls.filter(c=>c.path.endsWith('papa_v2_scoped_read_snapshot_in_space')).length,1);
 assert.equal(calls.filter(c=>c.path.endsWith('papa_room_operational_commit')).length,1);
 assert.equal(calls.some(c=>c.path.endsWith('papa_v2_snapshot')),false);
 assert.equal(JSON.stringify(result.data).includes('private source lyric'),false);
});

test('song import reuses a single scoped source and atomic commit without hydrating or erasing custom lyrics',async()=>{
 const {context,calls,request}=edge(true),now=new Date().toISOString();
 let state=mutate(empty(),{type:'song',data:{title:'Existing',artist:'Artist',lyrics:'private custom source'}},{role:'admin'},now);
 const own=state.songs[0].songId;state=mutate(state,{type:'streamer',data:{slug:'michelle',display_name:'米雪'}},{role:'admin'},now);
 const rows=stateEntries(state).map(row=>row.kind==='songs'?{...row,data:{...row.data,lyrics:undefined}}:row);
 const old=context.mockApi;context.testActor={role:'streamer_admin',streamer_id:'papa',spaceId:'space-001'};
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_v2_room_write_snapshot_in_space')){calls.push({path,body});assert.deepEqual(JSON.parse(JSON.stringify(body)),{requested_room:'papa',selected_song_ids:[],allowed_space:'space-001'});return {revision:7,rows:JSON.parse(JSON.stringify(rows))};}
  if(path.endsWith('papa_room_admin_commit')){calls.push({path,body});assert.equal(body.actor_context.action,'import');assert.equal(body.requested_room,'papa');const changed=body.changes.find(r=>r.kind==='songs'&&r.id===own);assert.ok(changed);assert.equal(Object.hasOwn(changed.data,'lyrics'),false);assert.equal(body.removed.length,0);return 8;}
  return old(path,body);
 };
 const result=await request({op:'import',revision:7,streamer:'papa',kind:'songs',text:'Existing|Artist|日語|男歌手|抒情|是|new note',choices:['update']});
 assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.state.songs[0].cat,'日語');
 assert.equal(calls.filter(c=>c.path.endsWith('papa_v2_room_write_snapshot_in_space')).length,1);assert.equal(calls.filter(c=>c.path.endsWith('papa_room_admin_commit')).length,1);
 assert.equal(calls.some(c=>c.path.endsWith('papa_v2_snapshot')||c.path.includes('papa_catalog_get_lyrics')),false);assert.equal(JSON.stringify(result.data).includes('private custom source'),false);
});

test('version relation filters are bounded and ordinary streamers cannot query adoptable lyrics or another room',async()=>{
 const {context,calls,request}=edge(),original=context.mockApi;
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_catalog_families_page_v4_in_space')){calls.push({path,body});return {rows:[],total:0,filters:{languages:['華語'],versionKinds:['cover']}};}
  if(path.endsWith('papa_catalog_variant_rooms_v3_in_space')){calls.push({path,body});return {items:[{streamerName:'怕怕'}],total:1};}
  return original(path,body);
 };
 context.testActor={role:'streamer_admin',streamer_id:'michelle'};
 const r=await request({op:'catalogReviewList',status:'families',streamer:'michelle',q:'Honey',language:'華語',versionKind:'cover',lyricsFilter:'proposals',limit:1000,offset:2});
 assert.equal(r.status,200);assert.equal(calls.at(-1).body.viewer_room,'michelle');assert.equal(calls.at(-1).body.page_limit,50);assert.equal(calls.at(-1).body.language_filter,'華語');assert.equal(calls.at(-1).body.version_filter,'cover');assert.equal(calls.at(-1).body.lyrics_filter,'all');assert.deepEqual(r.data.filters.languages,['華語']);
 assert.equal((await request({op:'catalogReviewList',status:'families',streamer:'papa'})).status,400);
 assert.equal((await request({op:'catalogRooms',variantId:'11111111-1111-4111-8111-111111111111'})).data.items[0].streamerName,'怕怕');
 assert.equal(calls.some(c=>c.path.includes('papa_v2_snapshot')),false);
});

test('public lobby lists only active public rooms, paginates on server and coalesces directory reads',async()=>{
 const {context,calls,request}=edge(),old=context.mockApi;
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_streamer_directory_in_space')){calls.push({path,body});return [
   ...Array.from({length:23},(_,i)=>({id:'r'+i,slug:'host-'+i,active:true,spaceId:'space-001',display_name:'主播'+i,password:'private',settings:{private:'hidden'}})),
   {id:'inactive',slug:'inactive',active:false,display_name:'未公開'},
   {id:'private',slug:'private',active:true,spaceId:'space-private',display_name:'私人空間'}];}
  if(path.includes('/papa_v2_entities?kind=in.(meta,settings)')){calls.push({path,body});return [];}
  return old(path,body);
 };
 context.testActor={role:'streamer_admin',streamer_id:'not-public',spaceId:'space-private'};
 const [a,b]=await Promise.all([request({op:'publicLobbyRooms',page:0,spaceId:'space-private'}),request({op:'publicLobbyRooms',page:1})]);
 assert.equal(a.status,200);assert.equal(a.data.rows.length,20);assert.equal(a.data.total,23);assert.equal(b.data.rows.length,3);
 assert.equal(calls.length,3);assert.deepEqual({...calls[0].body},{chosen_space:'space-001'});
 assert.equal(calls.filter(call=>call.path.endsWith('papa_streamer_directory_in_space')).length,1);
 assert.deepEqual(Object.keys(a.data.rows[0]).sort(),['display_name','heroImage','id','slug']);
 assert.doesNotMatch(JSON.stringify(a.data),/private|未公開|settings|password/);
 const found=await request({op:'publicLobbyRooms',q:'主播22',page:0});assert.equal(found.data.rows[0].slug,'host-22');assert.equal(calls.length,4);
 for(const bad of [{page:-1},{page:0.5},{page:501},{q:[]},{q:'x'.repeat(101)},{limit:0},{limit:21},{limit:1.5},{limit:'3'}])assert.equal((await request({op:'publicLobbyRooms',...bad})).status,400);
 assert.equal(calls.length,4);
 const small=await request({op:'publicLobbyRooms',page:2,limit:3});assert.equal(small.status,200);assert.equal(small.data.pageSize,3);assert.equal(small.data.rows.length,3);assert.equal(small.data.rows[0].slug,'host-6');assert.equal(small.data.total,23);
});

test('public lobby song search reuses the private-lyric-safe RPC in the public Space regardless of caller hints',async()=>{
 const {context,calls,request}=edge(),old=context.mockApi;
 context.mockApi=async(path,body)=>{if(path.endsWith('papa_catalog_public_page_filtered_v2_in_space')){calls.push({path,body});return {rows:[],total:0,filters:{}};}return old(path,body);};
 context.testActor={role:'super_admin',accountId:'president'};
 const r=await request({op:'publicLobbySongs',q:'愛你',language:'華語',performerType:'合唱',versionKind:'live',sort:'oldest',offset:24,limit:1000,spaceId:'private',streamer:'private',management:true});
 assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(calls.length,1);
 assert.deepEqual({...calls[0].body},{query_text:'愛你',language_filter:'華語',performer_filter:'合唱',version_filter:'live',page_limit:12,page_offset:24,requested_space:'space-001',sort_order:'oldest',version_label_filter:''});
});

test('public common-book classification uses one bounded RPC and no business snapshot',async()=>{
 const {context,calls,request}=edge(),old=context.mockApi;
 context.mockApi=async(path,body)=>{if(path.endsWith('papa_catalog_public_page_filtered_v2_in_space')){calls.push({path,body});return {rows:[],total:0,filters:{languages:['英語'],performerTypes:['團體'],versionKinds:['cover']}};}return old(path,body);};
 const response=await request({op:'catalogSongbook',q:'Honey',language:'英語',performerType:'團體',versionKind:'cover',limit:1000,offset:12});
 assert.equal(response.status,200,JSON.stringify(response.data));assert.equal(calls.filter(c=>c.path.includes('public_page_filtered')).length,1);assert.deepEqual(JSON.parse(JSON.stringify(calls.at(-1).body)),{query_text:'Honey',language_filter:'英語',performer_filter:'團體',version_filter:'cover',page_limit:20,page_offset:12,requested_space:'space-001',sort_order:'default',version_label_filter:''});
 assert.equal((await request({op:'catalogSongbook',language:'x'.repeat(101)})).status,200);assert.equal(calls.filter(c=>c.path.includes('public_page_filtered')).length,1);
});

test('issue inbox maps paginated rows and binds scope to the authenticated streamer',async()=>{
 const {request,calls,context}=edge(),original=context.mockApi;
 context.mockApi=async(path,body)=>{
  if(path.includes('papa_catalog_issue_page')){calls.push({path,body});return {rows:[{id:'report',description:'check'}],total:1,hasMore:false};}
  return original(path,body);
 };
 context.testActor={role:'streamer_admin',streamer_id:'papa'};
 const r=await request({op:'catalogIssues',streamer:'michelle',limit:10});
 assert.equal(r.status,200);assert.equal(r.data.items[0].id,'report');assert.equal(calls.at(-1).body.room_id,'papa');
 assert.equal((await request({op:'catalogVariantInfo',variantId:'11111111-1111-4111-8111-111111111111'})).status,400);
 context.testActor={role:'super_admin'};
 assert.equal((await request({op:'catalogIssues'})).status,200);assert.equal(calls.at(-1).body.room_id,null);
 context.testActor={role:'player',playerId:'P1'};
 const before=calls.length;assert.equal((await request({op:'catalogIssues'})).status,400);assert.equal(calls.length,before);
});

test('room lyric search returns only IDs without a full snapshot or cross-room results',async()=>{
 const {request,calls}=edge();
 const r=await request({op:'songSearchRoom',streamer:'papa',q:'某句歌詞',tags:['情歌'],limit:20,offset:0});
 assert.equal(r.status,200);
 assert.deepEqual(r.data.songIds,['local-song']);
 assert.equal(JSON.stringify(r.data).includes('歌詞'),false);
 const search=calls.find(c=>c.path.includes('papa_song_search_room'));
 assert.equal(search.body.room_id,'papa');
 assert.deepEqual(Array.from(search.body.tags),['情歌']);
 assert.equal(calls.some(c=>c.path.includes('papa_v2_snapshot')),false);
});

test('catalog governance requires president, complete optimistic locks and safe metadata',async()=>{
 const {request,calls,context}=edge(),variant='11111111-1111-4111-8111-111111111111',candidate='22222222-2222-4222-8222-222222222222';
 const body={op:'catalogGovernance',action:'update_variant',variantIds:[variant],metadata:{title:'更正歌名'},expectedVersions:{[variant]:'2026-10-04T01:00:00.123456+00:00'}};
 context.testActor={role:'streamer_admin',streamer_id:'papa'};
 assert.equal((await request(body)).status,400);assert.equal(calls.length,0);
 context.testActor={role:'super_admin'};
 assert.equal((await request({...body,expectedVersions:{}})).status,400);
 assert.equal((await request({...body,metadata:{lyrics:'secret'}})).status,400);
 assert.equal((await request({...body,action:'split_variant',candidateIds:[candidate]})).status,400);
 assert.equal((await request(body)).status,200);
 const write=calls.at(-1);assert.equal(write.body.actor_id,'president');
 assert.equal(write.body.expected_versions[variant],body.expectedVersions[variant],'preserve timestamp precision for database equality');
 assert.equal((await request({...body,action:'split_variant',candidateIds:[candidate],expectedSources:{[candidate]:'a'.repeat(32)}})).status,200);
 assert.equal(calls.at(-1).body.expected_sources[candidate],'a'.repeat(32));
 assert.equal((await request({...body,action:'merge_family',targetFamilyId:variant})).status,200);
 assert.equal(calls.at(-1).body.target_family,variant);
});

test('language preferences read publicly but can only be changed for an authorized room',async()=>{
 const {request,calls,context}=edge();
 assert.equal((await request({op:'catalogLanguageFilter',streamer:'papa'})).status,200);
 const body={op:'catalogLanguageFilterSave',streamer:'papa',mode:'custom',languageIds:['zh']};
 assert.equal((await request(body)).status,400);
 context.testActor={role:'streamer_admin',streamer_id:'papa'};
 assert.equal((await request({...body,streamer:'michelle'})).status,400);
 assert.equal((await request({...body,languageIds:['zh','zh']})).status,400);
 assert.equal((await request(body)).status,200);
 assert.equal(calls.at(-1).body.room_id,'papa');
 assert.equal(calls.at(-1).body.actor_id,'streamer:papa');
 await request({op:'songSearchRoom',streamer:'papa',q:'歌詞',language:'國語'});
 assert.equal(calls.at(-1).body.language_name,'華語');
});

test('common metadata projection never mutates original song data or private fields',()=>{
 const {context}=edge();
 context.fixture={songs:[{songId:'S1',streamer_id:'papa',title:'原名稱',artist:'原歌手',tags:['本地'],lyrics:'私有歌詞'}]};
 context.common=[{songId:'S1',title:'正式名稱',artist:'正式歌手',cat:'國語',lyrics:'不應覆蓋',privateNote:'不應出現'}];
 const projected=vm.runInContext('catalogMetadataView(fixture,common)',context);
 assert.equal(projected.songs[0].title,'正式名稱');assert.equal(context.fixture.songs[0].title,'原名稱');
 assert.equal(projected.songs[0].lyrics,'私有歌詞');assert.equal(projected.songs[0].privateNote,undefined);
 context.action={type:'song',data:{songId:'S1',title:'正式名稱',artist:'正式歌手',cat:'國語',tags:['新標籤']}};
 const saved=vm.runInContext('catalogPreserveSource(action,fixture,"papa",common)',context);
 assert.equal(saved.data.title,'原名稱');assert.equal(saved.data.artist,'原歌手');assert.equal('cat' in saved.data,false);
 assert.deepEqual(saved.data.tags,['新標籤']);assert.equal(context.action.data.title,'正式名稱');
 context.action.data.title='主播更改歌名';
 assert.equal(vm.runInContext('catalogPreserveSource(action,fixture,"papa",common)',context).data.title,'主播更改歌名');
});

test('streamer catalog access is room-bound; players cannot inspect shared management or lyrics',async()=>{
 const {request,calls,context}=edge();
 context.testActor={role:'streamer_admin',streamer_id:'papa'};
 const ok=await request({op:'catalogSearch',streamer:'papa',q:'公開',limit:20});
 assert.equal(ok.status,200);assert.equal(ok.data.items[0].variantId,'variant-id');
 const count=calls.length;
 assert.equal((await request({op:'catalogSearch',streamer:'michelle',q:'公開'})).status,400);
 assert.equal(calls.length,count+1,'cross-room lookup reads only shared room metadata before denial');
 const lyrics=await request({op:'catalogLyrics',streamer:'papa',streamerSongId:'local-song'});
 assert.equal(lyrics.status,200);assert.equal(lyrics.data.body,'只供主播看的完整歌詞');
 assert.equal(lyrics.data.variantId,'11111111-1111-4111-8111-111111111111');
 assert.equal((await request({op:'catalogLyrics',streamer:'papa',streamerSongId:'local-song',includeHistory:true})).status,400);
 context.testActor={role:'player',playerId:'P1'};
 assert.equal((await request({op:'catalogSearch',streamer:'papa',q:'公開'})).status,400);
 assert.equal((await request({op:'catalogLyrics',streamer:'papa',streamerSongId:'local-song'})).status,400);
 assert.equal(calls.some(c=>c.path.includes('papa_v2_snapshot')),false);
});

test('room lyric response uses the validated database link without a redundant link fetch',async()=>{
 const {request,calls,context}=edge(),original=context.mockApi;
 context.testActor={role:'super_admin'};
 context.mockApi=async(path,body)=>path.includes('papa_catalog_get_lyrics')?{body:'原有歌詞',mode:'own',variantId:null}:original(path,body);
 const r=await request({op:'catalogLyrics',streamer:'papa',streamerSongId:'local-song',variantId:'11111111-1111-4111-8111-111111111111'});
 assert.equal(r.status,200);assert.equal(r.data.linked,false);assert.equal(r.data.variantId,null);
 assert.equal(calls.some(c=>c.path.includes('papa_catalog_song_links?')),false);
 assert.equal((await request({op:'catalogLyrics',streamer:'papa',streamerSongId:'local-song',includeHistory:true})).status,400);
});

test('notification fallback keeps full audio out of repeated replies and managers skip it',async()=>{
 const {request,calls,context}=edge();
 context.testActor={role:'player',playerId:'P1'};
 const first=await request({op:'notifications',streamer:'papa',page:0});
 assert.equal(first.status,200);assert.equal(first.data.playerSoundVersion,'v1');
 assert.match(first.data.playerSound,/^data:audio/);
 const cached=await request({op:'notifications',streamer:'papa',page:0,soundVersion:'v1'});
 assert.equal(cached.status,200);assert.equal('playerSound' in cached.data,false);
 assert.equal(calls.filter(c=>c.path.includes('papa_notice_config?id=eq.player_sound')).length,1);
 context.testActor={role:'super_admin'};
 const manager=await request({op:'notifications',streamer:'papa',page:0});
 assert.equal(manager.status,200);assert.equal(manager.data.playerSoundVersion,null);
 assert.equal(calls.filter(c=>c.path.includes('papa_notice_sound_version')).length,2);
 assert.equal(calls.some(c=>c.path.includes('papa_v2_snapshot')),false);
});

test('unchanged read uses small revision and room metadata, while forced read keeps full path',async()=>{
 const {request,calls,context}=edge();
 const same=await request({op:'read',streamer:'papa',revision:7,signatures:{songs:'known'}});
 assert.equal(same.status,200);assert.deepEqual(Object.keys(same.data.state),[]);
 assert.equal(calls.some(c=>c.path.includes('papa_v2_snapshot')),false);
 assert.equal((await request({op:'read',streamer:'papa',revision:-1,signatures:{songs:'known'}})).status,400,'forced refresh must continue to the full read path');
 context.testActor={role:'streamer_admin',streamer_id:'michelle'};
 assert.equal((await request({op:'read',streamer:'papa',revision:7,signatures:{songs:'known'}})).status,400,'cached reads still enforce streamer scope');
});

test('forced ordinary read requests only its room from the scoped snapshot RPC',async()=>{
 const {request,calls}=edge(true);
 const result=await request({op:'read',streamer:'michelle',revision:-1});
 assert.equal(result.status,200,JSON.stringify(result.data));
 const read=calls.find(c=>c.path.includes('papa_v2_scoped_read_snapshot'));
 assert.equal(read.body.requested_room,'michelle');
 assert.equal(calls.some(c=>c.path.includes('papa_v2_snapshot')),false);
});

test('catalog singer relationships use server-resolved Space and cannot accept caller-selected scope',async()=>{
 const {context,calls,request}=edge(),old=context.mockApi;
 context.mockApi=async(path,body)=>{
  if(path.includes('papa_streamer_directory')){calls.push({path,body});return [{id:'papa',slug:'papa',active:true,spaceId:'space-001'},{id:'other',slug:'other',active:true,spaceId:'space-002'}];}
  if(path.includes('papa_catalog_public_page_filtered_v2_in_space')||path.includes('papa_catalog_family_singers_in_space')||path.includes('papa_catalog_variant_rooms_v3_in_space')||path.includes('papa_catalog_families_page_v4_in_space')){calls.push({path,body});return {rows:[],items:[],total:0,hasMore:false};}
  return old(path,body);
 };
 const family='11111111-1111-4111-8111-111111111111';
 context.testActor={role:'player',playerId:'P1',spaceId:'space-001'};
 let result=await request({op:'catalogSongbook',streamer:'papa',spaceId:'space-002',requested_space:'space-002'});
 assert.equal(result.status,200);assert.equal(calls.at(-1).body.requested_space,'space-001');
 const before=calls.filter(c=>c.path.includes('papa_catalog_public_page_filtered_v2_in_space')).length;
 assert.equal((await request({op:'catalogSongbook',streamer:'other'})).status,400);
 assert.equal(calls.filter(c=>c.path.includes('papa_catalog_public_page_filtered_v2_in_space')).length,before);
 context.testActor=null;assert.equal((await request({op:'catalogSongbook',streamer:'other'})).status,400);
 context.testActor={role:'streamer_admin',streamer_id:'papa',spaceId:'space-001'};
 for(const body of [{op:'catalogFamilySingers',familyId:family},{op:'catalogRooms',variantId:family},{op:'catalogReviewList',status:'families'}]){
  result=await request({...body,spaceId:'space-002'});assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(calls.at(-1).body.requested_space,'space-001');
 }
 context.testActor={role:'super_admin',accountId:'president'};
 assert.equal((await request({op:'catalogRooms',variantId:family})).status,200);assert.equal(calls.at(-1).body.requested_space,null,'only global president review may request all Spaces');
 assert.equal((await request({op:'catalogSongbook',streamer:'other'})).status,200);assert.equal(calls.at(-1).body.requested_space,'space-002');
 assert.equal(calls.some(c=>c.path.endsWith('papa_v2_snapshot')),false);
});

test('communication directory binds server Space and lightweight manager paths never load business snapshots',async()=>{
 const {context,calls,request}=edge(),original=context.mockApi;
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_manager_login')){calls.push({path,body});return true;}
  if(path.endsWith('papa_bind_verified_legacy_session')){calls.push({path,body});return {role:'streamer_admin',streamerId:'papa'};}
  if(path.endsWith('papa_manage_streamer_login')){calls.push({path,body});return {ok:true};}
  return original(path,body);
 };
 context.allowedFixtureSpace='space-002';
 await vm.runInContext('loadCommunicationState(allowedFixtureSpace)',context);
 assert.equal(calls.at(-1).body.chosen_space,'space-002');calls.length=0;
 const login=await request({op:'streamerLogin',streamer:'papa',password:'fixture-only',spaceId:'space-002'});
 assert.equal(login.status,200,JSON.stringify(login.data));
 assert.equal(calls.find(c=>c.path.endsWith('papa_streamer_directory_in_space')).body.chosen_space,'space-001');
 context.testActor={role:'super_admin'};
 assert.equal((await request({op:'setStreamerAccount',streamer:'papa',password:'fixture-only',enabled:true})).status,200);
 let uploads=0;context.atob=atob;context.fetch=async()=>{uploads++;return new Response('',{status:200});};
 context.testActor={role:'streamer_admin',streamer_id:'papa',spaceId:'space-001'};
 assert.equal((await request({op:'upload',streamer:'michelle',mime:'image/webp',image:'YQ=='})).status,400);
 assert.equal(uploads,0,'cross-room upload never writes storage');
 assert.equal((await request({op:'upload',streamer:'papa',mime:'image/webp',image:'YQ=='})).status,200);assert.equal(uploads,1);
 context.testActor={role:'player',playerId:'P1',spaceId:'space-002'};
 const count=calls.length;
 assert.equal((await request({op:'notifications',streamer:'other'})).status,400);
 assert.equal(calls.length,count,'Space 002 barrier remains before communication access');
 assert.equal(calls.some(c=>c.path.includes('papa_v2_snapshot')),false);
});

test('president credential/media routing uses canonical directory identity; new-Space logins stay in the management centre',async()=>{
 const {context,calls,request}=edge(),old=context.mockApi;
 const legacy={id:'legacy-uuid',slug:'legacy-slug',display_name:'Legacy',active:true,spaceId:'space-001'},native={id:'native-uuid',slug:'native-slug',display_name:'Native',active:true,spaceId:'space-002'};
 context.testActor={role:'super_admin',spaceId:null,accountId:'verified-president'};
 context.mockApi=async(path,body)=>{if(path.endsWith('papa_streamer_directory')){calls.push({path,body});return [legacy,native];}if(path.endsWith('papa_manage_streamer_login')){calls.push({path,body});assert.equal(body.room,legacy.id);return {ok:true};}return old(path,body);};
 const changed=await request({op:'setStreamerAccount',streamer:legacy.slug,password:'fixture-only',enabled:true,spaceId:'forged-space'});assert.equal(changed.status,200,JSON.stringify(changed.data));
 assert.equal(calls.filter(row=>row.path.endsWith('papa_streamer_directory')).length,1);assert.equal(calls.some(row=>/snapshot|directory_in_space/.test(row.path)),false);
 let uploads=0;context.atob=atob;context.fetch=async()=>{uploads++;return new Response('',{status:200});};
 assert.equal((await request({op:'upload',streamer:legacy.slug,mime:'image/webp',image:'YQ=='})).status,200);assert.equal(uploads,1);
 const count=calls.filter(row=>row.path.endsWith('papa_manage_streamer_login')).length;
 const denied=await request({op:'setStreamerAccount',streamer:native.slug,password:'fixture-only',enabled:true});assert.equal(denied.status,400);assert.match(denied.data.error,/管理中心/);
 assert.equal(calls.filter(row=>row.path.endsWith('papa_manage_streamer_login')).length,count,'no legacy login change for a new Space');
 // Media for an open Space's room is served like any other room (10.29-SPACE.1).
 assert.equal((await request({op:'upload',streamer:native.slug,mime:'image/webp',image:'YQ=='})).status,200);assert.equal(uploads,2);
});

test('catalog audit actor is the verified Account and Space, never caller-provided identity',async()=>{
 const {context,calls,request}=edge();
 context.testActor={role:'streamer_admin',streamer_id:'papa',spaceId:'space-001',accountId:'22222222-2222-4222-8222-222222222222'};
 const result=await request({op:'catalogLanguageFilterSave',streamer:'papa',mode:'auto',languageIds:[],actor_id:'president',accountId:'forged',spaceId:'space-002'});
 assert.equal(result.status,200,JSON.stringify(result.data));
 const key=calls.at(-1).body.actor_id;assert.ok(key.startsWith('verified:'));
 assert.deepEqual(JSON.parse(key.slice(9)),{account_id:context.testActor.accountId,role:'streamer_admin',space_id:'space-001',actor_streamer_id:'papa',player_id:null});
});

test('legacy cross-room song search uses a bounded authorized-Space RPC instead of a platform snapshot',async()=>{
 const {context,calls,request}=edge(),old=context.mockApi;
 context.mockApi=async(path,body)=>{if(path.endsWith('papa_song_search_in_space')){calls.push({path,body});return [{songId:'S1',title:'Honey',artist:'Artist',streamer:'怕怕',slug:'papa'}];}return old(path,body);};
 context.testActor={role:'player',playerId:'P1',spaceId:'space-001'};
 const result=await request({op:'songSearch',streamer:'papa',query:'Honey',spaceId:'space-002'});
 assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.songs[0].songId,'S1');
 assert.deepEqual(JSON.parse(JSON.stringify(calls.at(-1).body)),{query_text:'Honey',requested_space:'space-001',page_limit:100});
 assert.equal(calls.some(c=>c.path.includes('snapshot')),false);
 const count=calls.filter(c=>c.path.endsWith('papa_song_search_in_space')).length;
 await request({op:'songSearch',query:''});assert.equal(calls.filter(c=>c.path.endsWith('papa_song_search_in_space')).length,count);
 assert.equal((await request({op:'songSearch',query:'x'.repeat(101)})).status,400);
});

test('song editing and learned wishes use one guarded room snapshot and never hydrate unrelated lyric bodies',async()=>{
 const {context,calls,request}=edge(true),now=new Date().toISOString();
 let state=mutate(empty(),{type:'song',data:{title:'Song',artist:'Artist',lyrics:'original-private-body',tags:['甜歌']}},{role:'admin'},now);
 const id=state.songs[0].songId;state.wishes=[{id:'W1',streamer_id:'papa',title:'Learned',artist:'Artist',status:'收到',playerId:'P1'}];
 const original=context.mockApi;context.testActor={role:'streamer_admin',streamer_id:'papa',spaceId:'space-001'};
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_v2_room_write_snapshot_in_space')){calls.push({path,body});return {revision:7,rows:stateEntries(state).map(row=>row.kind==='songs'&&!body.selected_song_ids.includes(row.id)?{...row,data:{...row.data,lyrics:undefined}}:row)};}
  if(path.endsWith('papa_room_admin_commit')){calls.push({path,body});assert.equal(body.requested_room,'papa');assert.equal(body.actor_context.roomWriteScoped,true);return 8;}
  return original(path,body);
 };
 for(const action of [{type:'song',data:{songId:id,title:'Edited',artist:'Artist',tags:['甜歌']}},{type:'songsBulk',data:{songIds:[id],new:true}},{type:'wishAdmin',data:{id:'W1',status:'已學會',addSong:true}}]){
  const from=calls.length,result=await request({op:'mutate',revision:7,streamer:'papa',action});
  assert.equal(result.status,200,JSON.stringify(result.data));
  const current=calls.slice(from),snapshot=current.find(c=>c.path.endsWith('papa_v2_room_write_snapshot_in_space'));
  assert.deepEqual(Array.from(snapshot.body.selected_song_ids),action.type==='song'?[id]:[]);
  assert.equal(current.filter(c=>c.path.endsWith('papa_v2_room_write_snapshot_in_space')).length,1);
  assert.equal(current.filter(c=>c.path.endsWith('papa_room_admin_commit')).length,1);
  assert.equal(current.some(c=>c.path.endsWith('papa_v2_snapshot')),false);
  assert.equal(JSON.stringify(result.data).includes('original-private-body'),false);
  if(action.type==='song')assert.equal(current.find(c=>c.path.endsWith('papa_room_admin_commit')).body.changes.find(c=>c.kind==='songs').data.lyrics,'original-private-body');
  if(action.type==='wishAdmin')assert.equal(result.data.state.songs.some(song=>song.title==='Learned'),true);
 }
});

test('extra quota writes use one scoped metadata read and one atomic quota RPC with no business or lyric write',async()=>{
 const {context,calls,request}=edge(true),now=new Date().toISOString();
 const s=mutate(empty(),{type:'player',data:{name:'Quota Player',ids:['Q'],balance:10}},{role:'admin'},now),id=s.players[0].playerId;
 const rows=stateEntries(s),old=context.mockApi;context.testActor={role:'streamer_admin',streamer_id:'papa',spaceId:'space-001',accountId:'verified-manager'};
 context.mockApi=async(path,body)=>{
  if(path.endsWith('papa_v2_room_write_snapshot_with_quota')){calls.push({path,body});return {revision:7,rows,extraQuotas:[],extraQuotaRights:{[id]:[{streamer_id:'michelle',streamer_name:'米雪',extra_quota:1}]}};}
  if(path.endsWith('papa_manage_player_extra_quota')){calls.push({path,body});return 8;}
  return old(path,body);
 };
 const result=await request({op:'mutate',revision:7,streamer:'papa',action:{type:'extraQuota',data:{player_id:id,extra_quota:3,enabled:true}}});
 assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.state.revision,8);assert.deepEqual(result.data.state.players[0].quotaRights.map(x=>x.extra_quota),[1,3]);
 const read=calls.find(c=>c.path.endsWith('papa_v2_room_write_snapshot_with_quota'));assert.deepEqual(JSON.parse(JSON.stringify(read.body)),{requested_room:'papa',selected_song_ids:[],allowed_space:'space-001',quota_player:id});
 const write=calls.find(c=>c.path.endsWith('papa_manage_player_extra_quota'));assert.equal(write.body.actor_context.account_id,'verified-manager');assert.equal(write.body.requested_room,'papa');assert.equal(write.body.requested_extra,3);assert.equal(write.body.expected,7);
 assert.equal(calls.filter(c=>c.path.endsWith('papa_manage_player_extra_quota')).length,1);assert.equal(calls.some(c=>/papa_v2_snapshot|papa_room_admin_commit|papa_catalog_get_lyrics|papa_release_b_commit/.test(c.path)),false);
 const count=calls.filter(c=>c.path.endsWith('papa_manage_player_extra_quota')).length;
 assert.equal((await request({op:'mutate',revision:6,streamer:'papa',action:{type:'extraQuota',data:{player_id:id,extra_quota:9,enabled:true}}})).status,400);assert.equal(calls.filter(c=>c.path.endsWith('papa_manage_player_extra_quota')).length,count);
});
test('player profile rights lookup ignores a forged player and failed-request logging uses personal capacity',async()=>{
 const {context,calls,request}=edge(true),now=new Date().toISOString();let s=empty();
 for(const name of ['A','B'])s=mutate(s,{type:'player',data:{name,ids:[name],balance:10}},{role:'admin'},now);
 s=mutate(s,{type:'song',data:{title:'Quota song',artist:'Singer'}},{role:'admin'},now);const a=s.players[0].playerId,b=s.players[1].playerId,songId=s.songs[0].songId;
 s=mutate(s,{type:'onBehalf',data:{playerId:b,songId,kind:'saved'}},{role:'admin'},now);s=mutate(s,{type:'onBehalf',data:{playerId:b,songId,kind:'saved'}},{role:'admin'},now);
 const rows=stateEntries(s),old=context.mockApi;context.testActor={role:'player',playerId:a,accountId:'verified-player',spaceId:'space-001'};
 context.mockApi=async(path,body)=>{
  if(path.includes('papa_v2_scoped_read_snapshot')){calls.push({path,body});return {revision:7,rows,extraQuotas:[{streamer_id:'papa',player_id:a,extra_quota:2,enabled:true}],extraQuotaRights:{[a]:[{streamer_id:'papa',streamer_name:'怕怕',extra_quota:2}]}};}
  return old(path,body);
 };
 const profile=await request({op:'read',streamer:'papa',profilePlayerId:b});assert.equal(profile.status,200,JSON.stringify(profile.data));assert.equal(calls.find(c=>c.path.endsWith('papa_v2_scoped_read_snapshot_with_quota')).body.quota_player,a);
 assert.equal(profile.data.state.hourlyPersonal.totalRemaining,2);assert.equal(profile.data.state.players.length,1);
 const failure=await request({op:'failedRequest',streamer:'papa',songId});assert.equal(failure.status,200);assert.equal(failure.data.counted,false);assert.equal(calls.some(c=>c.path.endsWith('papa_record_failed_request')),false);
});


test('room search forces public visibility and passes manager filters to one bounded scoped indexed query',async()=>{
 const {context,calls,request}=edge();
 for(const who of [null,{role:'player',playerId:'P1',spaceId:'space-001'}]){
  context.testActor=who;calls.length=0;
  const result=await request({op:'songSearchRoom',streamer:'michelle',q:'共同歌詞',visibility:'hidden',catalogStatus:'pending',limit:20,offset:40});
  assert.equal(result.status,200,JSON.stringify(result.data));
  const query=calls.find(c=>c.path.endsWith('papa_song_search_room_v4'));assert.ok(query);
  assert.deepEqual(JSON.parse(JSON.stringify(query.body)),{room_id:'michelle',requested_space:'space-001',query_text:'共同歌詞',tags:[],page_limit:20,page_offset:40,language_name:null,visibility:'visible',catalog_status:'all',sort_order:'default',tag_match:'any'});
  assert.equal(calls.length,2);assert.equal(calls.some(c=>/snapshot|get_lyrics/.test(c.path)),false);
 }
 context.testActor={role:'streamer_admin',streamer_id:'michelle',spaceId:'space-001'};calls.length=0;
 const manager=await request({op:'songSearchRoom',streamer:'michelle',q:'',visibility:'hidden',catalogStatus:'linked',language:'台語',tags:['古風'],limit:20});
 assert.equal(manager.status,200,JSON.stringify(manager.data));
 const query=calls.find(c=>c.path.endsWith('papa_song_search_room_v4'));assert.equal(query.body.visibility,'hidden');assert.equal(query.body.catalog_status,'linked');assert.equal(query.body.language_name,'台語');assert.equal(query.body.query_text,'');assert.equal(query.body.page_limit,20);assert.equal(query.body.sort_order,'default');assert.equal(query.body.tag_match,'any');
 for(const extra of [{visibility:'wrong'},{catalogStatus:'wrong'},{streamer:'papa'}]){
  calls.length=0;assert.equal((await request({op:'songSearchRoom',streamer:'michelle',visibility:'hidden',...extra})).status,400);assert.equal(calls.some(c=>c.path.endsWith('papa_song_search_room_v4')),false);
 }
});
