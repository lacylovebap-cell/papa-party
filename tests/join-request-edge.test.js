// 12.29-JOIN.1 登入畫面「找不到我，通知總裁」：真的 party-api＋整份資料庫跑一遍。
import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeFixture} from './support/native-space-fixture.js';

const ask=(o={})=>({op:'joinCreate',streamer:'papa',kind:'player',name:'小白',birthday:'03-05',...o});
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r.body));return r.body;};
const bad=(r,pattern)=>{assert.equal(r.status,400,JSON.stringify(r.body));assert.match(r.body.error,pattern);};

test('玩家送申請、總裁審核通過：檔案直接建好，打名字就能登入',async t=>{
 const f=await nativeFixture(t),boss=f.president.token;
 await f.q("update papa_v2_entities set data=data||'{\"names\":[]}' where kind='players' and id='P1'"); // 登入搜尋會看曾用名，測試資料補上
 const sent=ok(await f.call(ask({name:' 小白 ',platformId:'6104751849'})));
 assert.equal(sent.status,'pending');
 assert.deepEqual(ok(await f.call({op:'joinStatus',id:sent.id})),{kind:'player',name:'小白',status:'pending',note:'',playerId:null});
 const [notice]=await f.q("select streamer_id,recipient,type,level,body,entity_id,read_at from papa_notifications where entity_id=$1",['join:'+sent.id]);
 assert.equal(notice.recipient,'__super__');assert.equal(notice.type,'system');assert.equal(notice.level,2);assert.equal(notice.read_at,null);
 assert.match(notice.body,/^🙋 玩家「小白」/);
 const list=ok(await f.call({op:'joinPending'},boss)).rows;
 assert.equal(list.length,1);assert.equal(list[0].birthday,'03-05');assert.equal(list[0].platformId,'6104751849');assert.equal(list[0].canCreate,true);
 assert.equal((await f.q("select count(*)::int n from papa_v2_entities where kind='players' and data->>'name'='小白'"))[0].n,0,'還沒審核不能先建檔');
 assert.deepEqual(ok(await f.call({op:'joinDecide',id:sent.id,action:'approve'},boss)),{ok:true,status:'approved'});
 // 連按兩次不會建出兩份。
 assert.deepEqual(ok(await f.call({op:'joinDecide',id:sent.id,action:'approve'},boss)),{ok:true,status:'approved'});
 const rows=await f.q("select id,space_id,data from papa_v2_entities where kind='players' and data->>'name'='小白'");
 assert.equal(rows.length,1);assert.equal(rows[0].id,sent.id);assert.equal(rows[0].data.playerId,sent.id);
 assert.equal(rows[0].data.birthday,'03-05');assert.deepEqual(rows[0].data.ids,['6104751849']);assert.equal(rows[0].data.password,'');assert.equal(rows[0].data.test,false);
 assert.equal((await f.q("select count(*)::int n from papa_v2_entities where kind='players' and id='P1' and data->>'name'='聲瑪玩家'"))[0].n,1,'原本的玩家不受影響');
 // 審核完：申請表裡的個人資料清掉、通知變已讀。
 const [row]=await f.q('select * from papa_join_requests where id=$1',[sent.id]);
 assert.equal(row.birthday,null);assert.equal(row.platform_id,null);assert.equal(row.sender_hash,null);assert.equal(row.player_id,sent.id);
 assert.ok((await f.q("select read_at from papa_notifications where entity_id=$1",['join:'+sent.id]))[0].read_at);
 assert.equal(ok(await f.call({op:'joinPending'},boss)).rows.length,0);
 // 本人：看得到結果，跟平常一樣找名字登入，生日不用再填。
 const done=ok(await f.call({op:'joinStatus',id:sent.id}));assert.equal(done.status,'approved');assert.equal(done.playerId,sent.id);
 const found=ok(await f.call({op:'search',streamer:'papa',query:'小白'})).players;assert.deepEqual(found.map(p=>[p.playerId,p.hasPassword]),[[sent.id,false]]);
 const login=ok(await f.call({op:'login',streamer:'papa',playerId:sent.id,loginId:'6104751849',password:''}));
 const me=ok(await f.call({op:'read',streamer:'papa'},login.token)).state.players.find(p=>p.playerId===sent.id);
 assert.equal(me.birthday,'03-05');
});

test('沒填探探 ID 也能建檔；不通過會帶原因，不建檔',async t=>{
 const f=await nativeFixture(t),boss=f.president.token;
 const a=ok(await f.call(ask()));ok(await f.call({op:'joinDecide',id:a.id,action:'approve'},boss));
 assert.deepEqual((await f.q("select data->'ids' ids from papa_v2_entities where kind='players' and id=$1",[a.id]))[0].ids,[]);
 const b=ok(await f.call(ask({name:'小黑'})));
 ok(await f.call({op:'joinDecide',id:b.id,action:'reject',note:'你的名字是「小黑黑」'},boss));
 const s=ok(await f.call({op:'joinStatus',id:b.id}));assert.equal(s.status,'rejected');assert.equal(s.note,'你的名字是「小黑黑」');assert.equal(s.playerId,null);
 assert.equal((await f.q("select count(*)::int n from papa_v2_entities where kind='players' and data->>'name'='小黑'"))[0].n,0);
 bad(await f.call({op:'joinDecide',id:b.id,action:'approve'},boss),/已經處理過/);
});

test('名字很像會先問本人；同一個探探 ID 一定是同一個人，不能再建',async t=>{
 const f=await nativeFixture(t),boss=f.president.token;
 let r=ok(await f.call(ask({name:'声玛玩家✨'})));
 assert.deepEqual(r.similar.map(p=>[p.playerId,p.name]),[['P1','聲瑪玩家']],'簡體、表情符號不算差別');assert.equal(r.id,undefined);
 assert.equal((await f.q('select count(*)::int n from papa_join_requests'))[0].n,0,'還沒確認前不送出');
 const sent=ok(await f.call(ask({name:'声玛玩家✨',confirm:true})));assert.ok(sent.id);
 const [row]=ok(await f.call({op:'joinPending'},boss)).rows;assert.equal(row.similar[0].name,'聲瑪玩家');assert.equal(row.similar[0].same,true);
 r=ok(await f.call(ask({name:'完全不同',platformId:'SM-1',confirm:true})));assert.equal(r.sameId,true);assert.equal(r.similar[0].playerId,'P1');
 // 送出以後，別人才把這個 ID 建好：審核時一樣擋下來。
 const late=ok(await f.call(ask({name:'晚到的',platformId:'777'})));
 const other=ok(await f.call(ask({name:'先建好',platformId:'777'})));ok(await f.call({op:'joinDecide',id:other.id,action:'approve'},boss));
 bad(await f.call({op:'joinDecide',id:late.id,action:'approve'},boss),/已經是「先建好」/);
 assert.equal(ok(await f.call({op:'joinPending'},boss)).rows.find(x=>x.id===late.id).similar[0].sameId,true);
});

test('主播只填名字、只通知；不會建檔也不會開帳號',async t=>{
 const f=await nativeFixture(t),boss=f.president.token,before=await f.fingerprint();
 const sent=ok(await f.call({op:'joinCreate',kind:'streamer',name:'小新'}));
 const [notice]=await f.q("select body from papa_notifications where entity_id=$1",['join:'+sent.id]);assert.match(notice.body,/主播「小新」.*平台/);
 const [row]=ok(await f.call({op:'joinPending'},boss)).rows;assert.equal(row.kind,'streamer');assert.equal(row.birthday,null);assert.equal(row.canCreate,false);
 bad(await f.call({op:'joinDecide',id:sent.id,action:'approve'},boss),/平台自己開/);
 ok(await f.call({op:'joinDecide',id:sent.id,action:'done'},boss));
 assert.equal(ok(await f.call({op:'joinStatus',id:sent.id})).status,'done');
 assert.equal(await f.fingerprint(),before,'玩家、主播資料都沒動');
});

test('主播忘記密碼：只通知一次是哪一位；總裁換好密碼就自動變成處理好了',async t=>{
 const f=await nativeFixture(t),boss=f.president.token,made=await f.provision({name:'仙女',slug:'fairy',password:'fairy-pass-1'});ok(await f.setSpaceStatus(made.spaceId,'restore'));
 const forgot=target=>f.call({op:'joinCreate',streamer:'papa',kind:'password',target});
 const sent=ok(await forgot('fairy'));assert.equal(sent.status,'pending');assert.equal(ok(await forgot('fairy')).id,sent.id,'連按只算一次');
 const notices=await f.q("select body,recipient from papa_notifications where entity_id=$1",['join:'+sent.id]);
 assert.deepEqual(notices,[{body:'🔑 主播「仙女」忘記密碼，等妳幫忙換一組',recipient:'__super__'}]);
 // 沒有這位主播：回的話一模一樣，但不會吵到總裁。
 const ghost=ok(await forgot('nobody-here'));assert.deepEqual(Object.keys(ghost),Object.keys(sent));assert.equal(ghost.status,'pending');
 assert.equal((await f.q('select count(*)::int n from papa_join_requests'))[0].n,1);bad(await forgot(''),/選你的名字/);
 const [row]=ok(await f.call({op:'joinPending'},boss)).rows;assert.equal(row.kind,'password');assert.equal(row.canCreate,false);
 assert.deepEqual([row.room.name,row.room.slug,row.room.spaceId],['仙女','fairy',made.spaceId]);assert.doesNotMatch(JSON.stringify(row),/fairy-pass/);
 for(const action of ['approve'])bad(await f.call({op:'joinDecide',id:sent.id,action},boss),/自己換/);
 // 通知送出去，舊密碼照樣能用；總裁換好才變。
 ok(await f.call({op:'streamerLogin',streamer:'fairy',password:'fairy-pass-1'}));
 const {randomUUID}=await import('node:crypto');
 ok(await f.call({op:'platformStreamerLogin',operationId:randomUUID(),spaceId:row.room.spaceId,streamerId:row.room.id,password:'',enabled:true},boss));
 assert.equal(ok(await f.call({op:'joinStatus',id:sent.id})).status,'pending','只改開關、沒換密碼，不算處理好');
 ok(await f.call({op:'platformStreamerLogin',operationId:randomUUID(),spaceId:row.room.spaceId,streamerId:row.room.id,password:'fairy-pass-2',enabled:true},boss));
 assert.deepEqual(ok(await f.call({op:'joinStatus',id:sent.id})),{kind:'password',name:'仙女',status:'done',note:'',playerId:null});
 assert.ok((await f.q("select read_at from papa_notifications where entity_id=$1",['join:'+sent.id]))[0].read_at);
 ok(await f.call({op:'streamerLogin',streamer:'fairy',password:'fairy-pass-2'}));
 // 又忘記一次：是新的一筆，會再通知；總裁也可以直接按「處理好了」。
 const again=ok(await forgot('fairy'));assert.notEqual(again.id,sent.id);ok(await f.call({op:'joinDecide',id:again.id,action:'done'},boss));
 // 首頁還沒公開的主播一樣找得到總裁。
 await f.q("update papa_v2_entities set data=jsonb_set(data,'{streamers}',(select jsonb_agg(case when r->>'slug'='fairy' then r||'{\"active\":false}' else r end) from jsonb_array_elements(data->'streamers') r)) where kind='meta' and id='1'");
 const closed=ok(await forgot('fairy'));assert.equal((await f.q("select status from papa_join_requests where id=$1",[closed.id]))[0]?.status,'pending');
});

test('只有總裁看得到、審得了',async t=>{
 const f=await nativeFixture(t);
 const sent=ok(await f.call(ask()));
 const player=ok(await f.call({op:'login',streamer:'papa',playerId:'P1',loginId:'sm-1',password:'p1-pass'})).token;
 const other=await f.provision({name:'仙女',slug:'fairy',password:'fairy-pass-1'});ok(await f.setSpaceStatus(other.spaceId,'restore'));
 const streamer=ok(await f.call({op:'streamerLogin',streamer:'fairy',password:'fairy-pass-1'})).token;
 for(const [token,streamerSlug] of [[undefined,'papa'],[player,'papa'],[streamer,'fairy']]){
  bad(await f.call({op:'joinPending',streamer:streamerSlug},token),/總裁/);
  bad(await f.call({op:'joinDecide',id:sent.id,action:'approve',streamer:streamerSlug},token),/總裁/);
 }
 for(const role of ['anon','authenticated']){
  await f.q('begin');await f.q('set local role '+role);
  await assert.rejects(f.q('select * from papa_join_requests'),/permission denied/);await f.q('rollback');
  for(const call of ['papa_join_player_names()',"papa_join_request_decide(gen_random_uuid(),'approved','','x')","papa_join_request_add('player','x','x','01-01',null,'space-001','',null)","papa_join_password_done('papa')"]){
   await f.q('begin');await f.q('set local role '+role);await assert.rejects(f.q('select '+call),/permission denied/);await f.q('rollback');}
 }
 // 別的空間（要登入代碼和密碼）送來的：只通知，不能一鍵建到聲瑪。
 const fairy=ok(await f.call(ask({streamer:'fairy',name:'仙女的玩家'})));
 const row=ok(await f.call({op:'joinPending'},f.president.token)).rows.find(x=>x.id===fairy.id);assert.equal(row.canCreate,false);assert.equal(row.roomName,'仙女');
 bad(await f.call({op:'joinDecide',id:fairy.id,action:'approve'},f.president.token),/平台自己開/);
 ok(await f.call({op:'joinDecide',id:fairy.id,action:'done'},f.president.token));
});

test('必填、格式、重複送、亂灌都擋得住',async t=>{
 const f=await nativeFixture(t);
 bad(await f.call(ask({name:' \u200b '})),/填名字/);bad(await f.call(ask({name:'一'.repeat(21)})),/20 個字/);
 for(const birthday of [undefined,'','02-30','13-01','3-5','1999-03-05'])bad(await f.call(ask({birthday})),/生日/);
 bad(await f.call(ask({platformId:'1,2'})),/只填一個/);bad(await f.call(ask({kind:'boss'})),/不正確/);bad(await f.call({op:'joinStatus',id:'1 or 1=1'}),/不正確/);
 assert.equal(ok(await f.call({op:'joinStatus',id:'11111111-1111-4111-8111-111111111111'})).status,'missing');
 const first=ok(await f.call(ask())),again=ok(await f.call(ask({name:'小 白'})));assert.equal(again.id,first.id,'同名同生日還沒審核＝同一筆');
 assert.equal((await f.q("select count(*)::int n from papa_notifications where entity_id like 'join:%'"))[0].n,1,'重複送不會再通知一次');
 const add=(name,sender)=>f.q("select papa_join_request_add('player',$1,$1,'01-01',null,'space-001','',$2)",[name,sender]);
 for(let i=0;i<5;i++)await add('洗版'+i,'same');
 await assert.rejects(add('洗版5','same'),/JOIN_TOO_MANY/);
 for(let i=6;i<20;i++)await add('洗版'+i,'s'+i);
 await assert.rejects(add('洗版20','s20'),/JOIN_BUSY/);
 bad(await f.call(ask({name:'排隊的人'})),/申請的人比較多/);
});

test('退回用的指令：拿掉這個功能，已經建好的玩家檔案留著',async t=>{
 const fs=await import('node:fs'),f=await nativeFixture(t);
 const a=ok(await f.call(ask()));ok(await f.call({op:'joinDecide',id:a.id,action:'approve'},f.president.token));
 await f.db.exec(fs.readFileSync(new URL('../ops/join-requests-rollback-20261229.sql',import.meta.url),'utf8'));
 assert.equal((await f.q("select to_regclass('public.papa_join_requests') t"))[0].t,null);
 assert.equal((await f.q("select count(*)::int n from papa_v2_entities where kind='players' and id=$1",[a.id]))[0].n,1);
});
