import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';

// 「還沒開通」的主播：真的跑遷移檔，看登入、雪人名單、看板名單、開通跟改回來、還原。
const migration=name=>fs.readFileSync('supabase/migrations/'+name,'utf8'),TRIAL='202612290002_streamer_trial.sql',SPACE='space-001',hash='a'.repeat(64);
const hour=n=>new Date(Math.floor(Date.now()/3600e3)*3600e3+n*3600e3).toISOString();
async function fixture(t){
 const db=new PGlite({extensions:{pg_trgm,pgcrypto}});t.after(()=>db.close());
 const q=async(sql,args=[])=>(await db.query(sql,args)).rows,rpc=async(name,...args)=>(await q('select '+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') r',args))[0].r;
 await db.exec('create role anon;create role authenticated;create role service_role;create extension if not exists pgcrypto;create table party_state(id int primary key,data jsonb);');
 const base=migration('202609170001_party_v2.sql');await db.exec(base.slice(0,base.indexOf('insert into storage.buckets')));
 for(const name of ['202609240001_release_a.sql','202609240003_notifications.sql','202609250001_roles_and_notification_scope.sql','202609280001_manager_passwords.sql','202609250002_private_chat.sql','202609260001_board.sql','202609260002_board_integrity.sql'])await db.exec(migration(name));
 const rooms=[{id:'papa',slug:'papa',display_name:'怕怕',active:true},{id:'open1',slug:'open1',display_name:'已開通',active:true},{id:'new1',slug:'new1',display_name:'新人',active:false,trial:true},{id:'gone',slug:'gone',display_name:'停用',active:false}];
 await q("insert into papa_v2_entities(kind,id,data) values('meta','1',$1)",[{schemaVersion:3,keep:'x',streamers:rooms,streamerSettings:Object.fromEntries(rooms.map(r=>[r.id,{status:'open'}]))}]);
 await q("insert into papa_v2_entities(kind,id,data) values('players','P1',$1)",[{playerId:'P1',name:'小魚',ids:['L1'],names:['小魚'],password:'x'}]);
 const files=(...re)=>fs.readdirSync('supabase/migrations').filter(f=>re.some(r=>r.test(f))).sort();
 for(const f of files(/^2026100100\d\d_/,/^20261005000[123]_/,/^2026100800(?:0[1-9]|10)_/))await db.exec(migration(f));
 for(const f of files(/^2026100700\d\d_/,/^20261008001[1-4]_/,/^20261009000[1-9]_/))await db.exec(migration(f));
 await db.exec(migration('202610190001_public_routes.sql'));await db.exec(fs.readFileSync('ops/platform-management-approved-release.sql','utf8'));
 for(const name of ['20261024222350_platform_management_empty_halls_and_grouped_roles.sql','20261025213142_platform_space_center_directory.sql','20261028041500_management_accounts_and_deletion.sql','20261029120100_space_player_logins.sql'])await db.exec(migration(name));
 await db.exec(migration('202612110001_catalog_moods.sql'));await db.exec("alter table papa_catalog_moods add column if not exists status text not null default 'ok'");
 await db.exec(migration('202612250003_song_game.sql'));await db.exec(migration('202612280004_snow.sql'));
 await db.exec(migration('202612140009_host_board_baseline.sql'));await db.exec(migration('202612280009_host_board_alert_by.sql'));
 const before=await functions(q);await db.exec(migration(TRIAL));
 const account=async()=>(await q('insert into papa_accounts default values returning id'))[0].id,boss=await account(),player=await account(),who={};
 await q("insert into papa_manager_account_links(manager_key,account_id) values('president',$1)",[boss]);await q("insert into papa_platform_roles(account_id,role) values($1,'president')",[boss]);
 for(const id of ['open1','new1','gone']){who[id]=await account();await q('insert into papa_manager_account_links(manager_key,account_id) values($1,$2)',['streamer:'+id,who[id]]);
  await q("insert into papa_space_memberships(account_id,space_id,role,streamer_id) values($1,$2,'streamer_admin',$3)",[who[id],SPACE,id]);
  await q('insert into papa_streamer_accounts(streamer_id,password_hash,enabled) values($1,$2,true)',[id,'h']).catch(async()=>{throw Error(JSON.stringify(await q("select column_name,is_nullable,column_default from information_schema.columns where table_name='papa_streamer_accounts'")));});}
 await q("insert into papa_account_legacy_players(account_id,legacy_player_id) values($1,'P1')",[player]);await q("insert into papa_space_memberships(account_id,space_id,role) values($1,$2,'player')",[player,SPACE]);
 const room=async id=>(await q("select data from papa_v2_entities where kind='meta'"))[0].data.streamers.find(r=>r.id===id);
 return {db,q,rpc,boss,player,who,room,before};
}
const functions=async q=>Object.fromEntries((await q("select p.oid::regprocedure::text sig,replace(p.prosrc,chr(13),'') src from pg_proc p where pronamespace='public'::regnamespace and proname like 'papa_%' order by 1")).map(r=>[r.sig,r.src]));

test('三種狀態：開通、還沒開通、停用；沒寫就是開通',async t=>{
 const {rpc}=await fixture(t);
 for(const [room,want] of [[{active:true},'open'],[{},'open'],[{active:true,trial:true},'open'],[{active:false,trial:true},'trial'],[{active:false},'closed'],[{active:false,trial:false},'closed']])assert.equal(await rpc('papa_room_state',room),want);
});

test('登入：還沒開通的主播本人可以，玩家跟停用的都不行',async t=>{
 const {rpc,who,player,boss}=await fixture(t),ok=(subject,role,room)=>rpc('papa_device_space_scope_allowed',subject,role,SPACE,room);
 assert.equal(await ok(who.new1,'streamer_admin','new1'),true);assert.equal(await ok(who.open1,'streamer_admin','open1'),true);
 assert.equal(await ok(who.gone,'streamer_admin','gone'),false);assert.equal(await ok(who.open1,'streamer_admin','new1'),false,'別人的帳號不行');
 assert.equal(await ok(player,'player','new1'),false);assert.equal(await ok(player,'player','open1'),true);assert.equal(await ok(boss,'president','new1'),false,'總裁的畫面用總裁自己的後台看');
 const entry=(subject,role,room)=>rpc('papa_account_space_entry',subject,role,room,null,null,50,0);
 assert.equal((await entry(who.new1,'streamer_admin','new1')).spaces[0].streamerId,'new1');assert.equal((await entry(who.gone,'streamer_admin','gone')).total,0);
 assert.equal((await entry(player,'player',null)).spaces[0].streamerCount,2,'玩家只算開通的');
});

test('驗身分：還沒開通的主播帶著記號，開通後下一次就沒有；玩家、總裁、開通的主播都沒有',async t=>{
 const {rpc,q,who,boss}=await fixture(t),token={};
 for(const [i,id] of ['open1','new1','gone'].entries()){token[id]=String(i).repeat(64);await q("insert into papa_v2_sessions(token_hash,player_id,role,streamer_id,account_id,expires_at) values($1,$2,'streamer_admin',$3,$4,now()+interval '1 hour')",[token[id],'__streamer__:'+id,id,who[id]]);}
 const actor=(id,room=null)=>rpc('papa_verified_session_actor',token[id],room);
 assert.equal((await actor('new1')).trial,true);assert.equal((await actor('new1','new1')).trial,true);assert.equal('trial' in await actor('open1'),false);assert.equal('trial' in await actor('gone'),false,'停用的跟以前一樣');
 assert.equal(await actor('new1','open1'),null,'不能拿去別人的房間');
 await rpc('papa_streamer_open_level',boss,'new1','open');const now=await actor('new1');assert.equal('trial' in now,false);assert.equal(now.streamerId,'new1');
});

test('換裝置登入：還沒開通的主播可以一直登入著',async t=>{
 const {rpc,q,who}=await fixture(t),install='00000000-0000-4000-8000-000000000001';
 const s=await rpc('papa_start_device_session',who.new1,install,'web','t','streamer_admin',SPACE,'new1',hash,'');
 assert.ok(await rpc('papa_read_device_space_preferences',s.sessionId,hash));
 const next='b'.repeat(64),slug=(await q('select slug from papa_spaces where id=$1',[SPACE]))[0].slug;
 assert.equal((await rpc('papa_switch_device_space',s.sessionId,hash,slug,'new1',next)).selectedStreamerId,'new1');
});

test('雪人名單：還沒開通的主播看得到名字、沒有主頁可以去；停用的不出現',async t=>{
 const {rpc,q,boss,who}=await fixture(t);
 for(const id of ['open1','new1','gone'])await q("insert into papa_snow_people(space_id,kind,owner_id) values($1,'streamer',$2)",[SPACE,id]);
 const names=async()=>Object.fromEntries((await q('select name,slug from papa_snow_names($1)',[SPACE])).map(r=>[r.name,r.slug]));
 assert.deepEqual(await names(),{'已開通':'open1','新人':null});
 await rpc('papa_streamer_open_level',boss,'new1','open');assert.deepEqual(await names(),{'已開通':'open1','新人':'new1'},'開通後就能去主頁，雪人還是同一個');
 assert.ok(who.new1);
});

test('開通：只有總裁可以；其他主播跟設定都不動；改回來也一樣',async t=>{
 const {rpc,q,boss,who,player,room}=await fixture(t),level=(subject,id,to)=>rpc('papa_streamer_open_level',subject,id,to);
 for(const who1 of [who.new1,who.open1,player,null])await assert.rejects(level(who1,'new1','open'),/MANAGEMENT_ACCESS_DENIED/);
 await assert.rejects(level(boss,'new1','vip'),/STREAMER_LEVEL_INVALID/);await assert.rejects(level(boss,'nobody','open'),/STREAMER_NOT_FOUND/);await assert.rejects(level(boss,'papa','trial'),/STREAMER_PROTECTED/);
 const others=async()=>JSON.stringify((await q("select data from papa_v2_entities where kind='meta'"))[0].data,(k,v)=>k==='streamers'?v.filter(r=>r.id!=='new1'):v),same=await others(),rev=async()=>(await q('select revision from papa_v2_revision'))[0].revision,r0=await rev();
 const opened=await level(boss,'new1','open');assert.deepEqual([opened.before,opened.level,opened.name],['trial','open','新人']);
 assert.equal((await room('new1')).active,true);assert.equal('trial' in await room('new1'),false);assert.equal(await others(),same);assert.equal(await rev(),r0+1);assert.equal(opened.revision,r0+1);
 await level(boss,'new1','open');assert.equal(await rev(),r0+1,'重按不會多記一次');
 await level(boss,'new1','trial');assert.equal((await room('new1')).active,false);assert.equal((await room('new1')).trial,true);assert.equal(await others(),same);
 await level(boss,'new1','closed');assert.equal(await rpc('papa_room_state',await room('new1')),'closed');
 await q("update papa_space_streamers set archived_at=now() where streamer_id='new1'");await assert.rejects(level(boss,'new1','open'),/STREAMER_ARCHIVED/);
 assert.equal((await q("select actor_role,action from papa_events where entity_kind='meta' order by id desc limit 1"))[0].action,'streamer');
});

test('主持看板：開通後同一個人換成自動算的那一筆，之前的紀錄不動；改回來再換回手動',async t=>{
 const {rpc,q,boss}=await fixture(t),ext=(await q("insert into papa_host_ext(space_id,name) values($1,'新人') returning id",[SPACE]))[0].id;
 for(const n of [-2,0,1])await q('insert into papa_host_schedule(space_id,hour,host,lineup) values($1,$2,$3,$4)',[SPACE,hour(n),'主持',['open1',ext]]);
 await q('insert into papa_host_shift(space_id,host,hour,lineup,unassigned) values($1,$2,$3,$4,$5)',[SPACE,'主持',hour(1),['open1'],[ext]]);
 await q('insert into papa_host_schedule(space_id,hour,host,lineup) values($1,$2,$3,$4)',[SPACE,hour(2),'主持',['new1',ext]]);
 const rows=async()=>(await q('select lineup from papa_host_schedule order by hour')).map(r=>r.lineup),un=async()=>(await q('select unassigned from papa_host_shift'))[0].unassigned;
 let board=await rpc('papa_host_board',SPACE,hour(0));assert.deepEqual(board.locked,[{id:'new1',name:'新人'}]);assert.deepEqual(board.streamers.map(s=>s.id).sort(),['open1','papa']);
 await rpc('papa_streamer_open_level',boss,'new1','open');
 assert.deepEqual(await rows(),[['open1',ext],['open1','new1'],['open1','new1'],['new1']],'過去的不動、不會重複兩個');assert.deepEqual(await un(),['new1']);
 board=await rpc('papa_host_board',SPACE,hour(0));assert.deepEqual(board.locked,[]);assert.ok(board.streamers.some(s=>s.id==='new1'));
 await rpc('papa_streamer_open_level',boss,'new1','trial');assert.deepEqual(await rows(),[['open1',ext],['open1',ext],['open1',ext],[ext]]);
 await q('insert into papa_host_hourly(space_id,hour,subject,live) values($1,$2,$3,2)',[SPACE,hour(0),ext]);
 await rpc('papa_streamer_open_level',boss,'new1','open');assert.deepEqual((await rows()).slice(1,3),[['open1',ext],['open1','new1']],'這個小時已經手動記了數字，下一個小時才換');
 // 看板上沒有手動那一筆的主播，改成還沒開通時會自己補一筆
 await q('insert into papa_host_schedule(space_id,hour,host,lineup) values($1,$2,$3,$4)',[SPACE,hour(5),'主持',['open1']]);
 await rpc('papa_streamer_open_level',boss,'open1','trial');const made=(await q("select id from papa_host_ext where name='已開通'"))[0].id;assert.deepEqual((await rows()).at(-1),[made]);
});

test('權限和還原：新加的只有伺服器能用；還原後跟原本一模一樣',async t=>{
 const {db,q,before}=await fixture(t);
 for(const role of ['anon','authenticated'])for(const f of ['papa_room_state(jsonb)','papa_streamer_open_level(uuid,text,text)','papa_device_space_scope_allowed(uuid,text,text,text)','papa_snow_names(text)','papa_verified_session_actor(text,text)'])assert.equal((await q('select has_function_privilege($1,$2,$3) ok',[role,f,'execute']))[0].ok,false,role+' '+f);
 await db.exec(fs.readFileSync('ops/streamer-trial-rollback-20261229.sql','utf8'));assert.deepEqual(await functions(q),before);
});
