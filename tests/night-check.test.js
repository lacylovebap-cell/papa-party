import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';
import {nativeFixture} from './support/native-space-fixture.js';

// 12.29-CHECK.1 今晚幾個改動放在一起用：還沒開通的主播 × 玩雪通知 × 找不到我 × 公告 × 自動換新版。
const read=f=>fs.readFileSync(f,'utf8');
async function setup(t){
 const f=await nativeFixture(t),boss=f.president.token,must=async(b,token)=>{const r=await f.call(b,token);assert.equal(r.status,200,b.op+' '+JSON.stringify(r.body));return r.body;},rooms={};
 for(const [name,slug] of [['米雪','michelle'],['貝殼','bk'],['小楓','lm']])rooms[slug]=(await must({op:'platformProvisionStreamer',operationId:randomUUID(),mode:'streamer',spaceId:'space-001',descriptor:{display_name:name,slug,active:false},password:'pw-'+slug,loginEnabled:true},boss)).streamerId;
 const level=(slug,to)=>must({op:'platformStreamerLevel',streamerId:rooms[slug],level:to,management:true},boss);
 await level('michelle','open');await level('bk','trial');
 await f.q("insert into papa_v2_entities(kind,id,data) values('players','P2',$1)",[{playerId:'P2',name:'阿明',ids:['ming'],names:['阿明'],password:'',createdAt:new Date().toISOString()}]);
 const streamer=async slug=>(await must({op:'streamerLogin',streamer:slug,password:'pw-'+slug})).token,player=async()=>(await must({op:'login',streamer:'papa',playerId:'P2',loginId:'ming',password:''})).token;
 return {...f,boss,must,rooms,level,streamer,player};
}

test('雪人被砸的通知：最近待的主播頁還沒開通或停用，就帶去怕怕那邊；開通的照舊',async t=>{
 const f=await setup(t),{P1}={P1:(await f.must({op:'login',streamer:'papa',playerId:'P1',loginId:(await f.q("select data from papa_v2_entities where kind='players' and id='P1'"))[0].data.ids[0],password:(await f.q("select data from papa_v2_entities where kind='players' and id='P1'"))[0].data.password||''})).token},me=await f.player();
 const mine=await f.must({op:'snowSave',saveId:randomUUID(),work:{v:3,p:[['b',-1,0,-41,46],['b',0,2,-105,34]]},words:'',made:2,kg:300},me);
 const visit=slug=>f.q("insert into papa_player_activity(space_id,streamer_id,player_id,actor_key,page,visible,last_seen) values('space-001',$1,'P2',repeat('a',64),'home',false,now()) on conflict(space_id,streamer_id,player_id,actor_key) do update set last_seen=now()",[f.rooms[slug]]);
 const told=async()=>{await f.q("delete from papa_notifications where entity_id like 'snow:%'");await f.q("update papa_snow_people set told_at=null,tell_at=null,toward=499 where id=$1",[mine.id]);await f.must({op:'snowHit',id:mine.id,times:1},P1);const rows=await f.q("select streamer_id,recipient from papa_notifications where entity_id like 'snow:%'");assert.equal(rows.length,1);assert.equal(rows[0].recipient,'P2');return rows[0].streamer_id;};
 const again=async()=>{await f.q("update papa_snow_people set work=$2,lost_n=0 where id=$1",[mine.id,{v:3,p:[['b',-1,0,-41,46],['b',0,2,-105,34]]}]);};
 await visit('bk');assert.equal(await told(),'papa','還沒開通');
 await again();await f.q("update papa_player_activity set last_seen=now()-interval '1 hour'");await visit('michelle');assert.equal(await told(),f.rooms.michelle,'開通的照舊去最近那位');
 await again();await f.q("update papa_player_activity set last_seen=now()-interval '1 hour'");await visit('lm');assert.equal(await told(),f.rooms.michelle,'停用的跳過，去上一位開通的');
 await f.db.exec(read('ops/snow-tell-open-home-rollback-20261229.sql'));await again();assert.equal(await told(),f.rooms.lm,'還原檔會回到原本的挑法');
});

test('找不到我：還沒開通的主播也會被提醒名單上有自己；停用的照樣送出；玩家跟主播同名會提醒總裁',async t=>{
 const f=await setup(t);
 for(const name of ['貝殼','貝 殼','米雪'])assert.equal((await f.must({op:'joinCreate',kind:'streamer',name})).similar?.[0]?.name,name.replace(' ',''),name);
 assert.ok((await f.must({op:'joinCreate',kind:'streamer',name:'小楓'})).id,'停用的不在登入名單，要通知總裁');
 const same=await f.must({op:'joinCreate',kind:'player',name:'貝殼',birthday:'03-04'}),other=await f.must({op:'joinCreate',kind:'player',name:'新來的',birthday:'03-04'});
 const rows=(await f.must({op:'joinPending',management:true},f.boss)).rows,of=id=>rows.find(r=>r.id===id);
 assert.equal(of(same.id).sameStreamer,'貝殼');assert.equal(of(other.id).sameStreamer,'');assert.equal(of(same.id).canCreate,true,'只是提醒，總裁還是可以通過');
 assert.match(read('src/join-request.js'),/主播名單裡也有「\$\{h\(r\.sameStreamer\)\}」，先問是不是主播本人/);
});

test('還沒開通的主播：查得到自己送的申請；不能發公告、不能審申請',async t=>{
 const f=await setup(t),bk=await f.streamer('bk');
 for(const op of ['annCreate','annManage','joinPending','joinDecide'])assert.match((await f.call({op,streamer:'bk',management:true,title:'a',body:'b'},bk)).body.error,/請找總裁開通/,op);
 const asked=await f.must({op:'joinCreate',kind:'password',target:'bk'});assert.equal((await f.must({op:'joinStatus',id:asked.id},bk)).status,'pending');
});

test('公告：還沒開通的主播看得到總裁發的；停用的看不到；玩家在還沒開通的主播頁也看不到',async()=>{
 const id='11111111-1111-4111-8111-111111111111',row={id,scope:'platform',streamer_id:'__global__',author_name:'總裁',title:'t',body:'b',audience:'all',targets:[],pinned:true,require_ack:true,push:false,created_at:new Date().toISOString(),expires_at:null,removed_at:null},marks=[];
 const op=(room,b,who)=>{const ctx={console,Date,Map,Set,JSON,Number,String,Array,Error,encodeURIComponent,isSuper:()=>false,requireRoom:()=>{},scopeState:()=>({currentStreamer:{id:'bk',display_name:'貝殼',spaceId:'space-001',...room}}),schedulePush:()=>{},loadCommunicationState:async()=>({streamers:[]}),
  api:async(path,body)=>{if(path.startsWith('/rest/v1/papa_announcements?'))return [row];if(path.startsWith('/rest/v1/papa_announcement_reads')||path.startsWith('/rest/v1/papa_notifications?'))return [];marks.push([path,body]);return {read_at:'x'};}};
  vm.createContext(ctx);vm.runInContext(read('supabase/functions/party-api/announce.js')+';globalThis.op=announceOperation;',ctx);return ctx.op(b,who,{});};
 const me={role:'streamer_admin',streamer_id:'bk'},player={role:'player',playerId:'P1',spaceId:'space-001'},trial={active:false,trial:true};
 assert.deepEqual((await op(trial,{op:'annFeed'},me)).rows.map(r=>r.id),[id]);await op(trial,{op:'annRead',id},me);assert.equal(marks.length,1);
 for(const b of [{op:'annManage'},{op:'annCreate',title:'a',body:'b'}])await assert.rejects(op(trial,b,me),/暫未開放/,b.op);
 await assert.rejects(op({active:false},{op:'annFeed'},me),/暫未開放/);await assert.rejects(op(trial,{op:'annFeed'},player),/暫未開放/);
});

test('自動換新版：雪人存檔視窗開著、正在打想說的話，都先不換',()=>{
 const src=read('src/auto-update.js'),code=src.slice(src.indexOf('  const busy = () => {'),src.indexOf('  async function check() {'));
 const run=({active=null,sheet=false,idle=true})=>{const shadow={querySelector:s=>s==='dialog[open]'&&sheet?{}:null},host={shadowRoot:{...shadow,activeElement:active}};
  return vm.runInNewContext('(()=>{'+code+';return busy();})()',{document:{activeElement:active?host:null,querySelector:()=>null,getElementById:id=>id==='pa-snow'?host:null},Date,lastAct:idle?0:Date.now(),IDLE_MS:60e3});};
 assert.equal(run({}),false,'沒在用就換');assert.equal(run({sheet:true}),true);assert.equal(run({active:{matches:()=>true}}),true);assert.equal(run({idle:false}),true);
});
