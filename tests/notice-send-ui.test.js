import test from 'node:test';import assert from 'node:assert/strict';
import {createNoticeSend,NOTICE_TEXT_MAX} from '../src/notice-send.js';
import {createAnnouncements} from '../src/announce.js';
// 發通知視窗、看公告：畫面這一層（後台在 notice-send.test.js）。
const memory=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),m};};
const settle=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
function element(){const on={};return {innerHTML:'',hidden:false,open:false,isConnected:true,dataset:{},classList:{add(){}},setAttribute(){},addEventListener:(k,f)=>(on[k]||=[]).push(f),querySelector:()=>null,contains:()=>true,showModal(){this.open=true;},close(){this.open=false;for(const f of on.close||[])f();},after(){},on};}
function sender({boss=true,api,store=memory()}={}){
 const box=element(),calls=[],toasts=[];
 const info={audiences:boss?[['all','全部',9],['player','玩家',6],['streamer','主播',2],['host','主持',1],['pick','自己挑',9]].map(([id,label,people])=>({id,label,people})):[['mine','我的玩家',4],['asked','點過歌的',2],['pick','自己挑',4]].map(([id,label,people])=>({id,label,people})),people:[{key:'player:P1',kind:'player',name:'阿明',push:true},{key:'streamer:s1',kind:'streamer',name:'米雪',push:false}],limits:boss?{}:{ann:[0,2],dm:[2,2]},review:boss?[]:['mine:dm']};
 const n=createNoticeSend({document:{createElement:()=>box,body:{append(){}}},store,toast:t=>toasts.push(t),context:()=>({manager:true,super:boss,streamer:boss?'papa':'michelle',name:'米雪'}),
  api:async b=>{calls.push(b);const r=await api?.(b);if(r)return r;return b.op==='ntOpen'?info:b.op==='ntCount'?{people:3,pushPeople:2,devices:2}:b.op==='ntTwin'?{twin:null}:b.op==='ntSend'?{id:'n1',status:'sent',text:b.text,people:3,read:0,sent:2,push:true,at:new Date().toISOString()}:{rows:[]};}});
 const press=async(ntx,v)=>{for(const f of box.on.click)f({target:{closest:()=>({dataset:{ntx,v},setAttribute(){},disabled:false})}});await settle();};
 const type=async t=>{n.set({text:t});};
 return {n,box,calls,toasts,store,press,type};
}
test('發通知：總裁五種對象都有；主播只有自己的玩家，沒有「不留」',async()=>{
 const a=sender();await a.n.open();await settle();for(const x of ['全部','玩家','主播','主持','自己挑','不留'])assert.match(a.box.innerHTML,new RegExp('<b>'+x+'</b>'));
 const b=sender({boss:false});await b.n.open();await settle();for(const x of ['全部','主播','主持','不留'])assert.doesNotMatch(b.box.innerHTML,new RegExp('<b>'+x+'</b>'));assert.match(b.box.innerHTML,/我的玩家/);
});
test('發通知：一定先看樣子才發；連按只送一次；送失敗再按還是同一張單',async()=>{
 let fail=true;const a=sender({api:async b=>{if(b.op==='ntSend'&&fail){fail=false;throw Error('網路斷了');}}});await a.n.open();await settle();
 await a.press('check');assert.equal(a.toasts.at(-1),'先打一句話');
 await a.type('字'.repeat(NOTICE_TEXT_MAX+1));await a.press('check');assert.match(a.toasts.at(-1),/太長了/);assert.equal(a.calls.filter(b=>b.op==='ntSend').length,0);
 await a.type('晚上八點開唱');await a.press('check');assert.match(a.box.innerHTML,/再看一次/);assert.match(a.box.innerHTML,/晚上八點開唱/);
 await a.press('send');await Promise.all([a.press('send'),a.press('send')]);
 const sent=a.calls.filter(b=>b.op==='ntSend');assert.equal(sent.length,2,'失敗一次＋成功一次');assert.equal(sent[0].clientId,sent[1].clientId);assert.match(a.box.innerHTML,/發出去了/);
 assert.deepEqual([sent[1].audience,sent[1].keep,sent[1].go,sent[1].push],['all','ann','ann',true]);
});
test('發通知：私訊只能給玩家；選到有主播的名單會自己換回公告',async()=>{
 const a=sender();await a.n.open();await settle();await a.press('aud','player');await a.press('keep','dm');assert.equal(a.n.draft.keep,'dm');assert.equal(a.n.draft.go,'dm');
 await a.press('aud','all');assert.equal(a.n.draft.keep,'ann');assert.equal(a.n.draft.go,'ann');
 a.n.set({aud:'pick',picks:['player:P1'],keep:'dm',go:'dm',text:'嗨'});await a.press('write');assert.equal(a.n.draft.keep,'dm');
 a.n.set({picks:['player:P1','streamer:s1']});await a.press('write');assert.equal(a.n.draft.keep,'ann');
});
test('發通知：主播每天的上限用完就按不下去，發給全部玩家的私訊要先給總裁看',async()=>{
 const a=sender({boss:false});await a.n.open();await settle();await a.press('keep','dm');await a.type('學會新歌');await a.press('check');assert.match(a.toasts.at(-1),/今天私訊已經發 2 則了/);
 await a.press('keep','ann');await a.press('check');assert.match(a.box.innerHTML,/再看一次/);
});
test('發通知：沒有人收得到就不能發',async()=>{const a=sender({api:async b=>b.op==='ntCount'?{people:0,pushPeople:0,devices:0}:null});await a.n.open();await settle();await a.type('嗨');await a.press('check');assert.equal(a.toasts.at(-1),'現在沒有人收得到');});

const ID=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0');
const row=(n,x={})=>({id:ID(n),scope:'platform',author:'PA Party',title:'第'+n+'則',body:'',requireAck:false,created_at:new Date(Date.now()-n*6e4).toISOString(),go:'ann',url:'',keep:true,read_at:null,acked_at:null,noticed:false,...x});
function reader({rows,abi=true,search='',local=memory(),session=memory(),go=[]}){
 globalThis.localStorage=local;globalThis.sessionStorage=session;const said=[],calls=[],parts=[],listeners={};
 const document={hidden:false,createElement:()=>{const e=element();parts.push(e);return e;},body:{append(){},prepend(){}},getElementById:()=>null,addEventListener:(k,f)=>listeners[k]=f};
 const a=createAnnouncements({document,window:{location:{search},__abiSay:abi?n=>{said.push(n);return true;}:()=>false},context:()=>({playerId:'P1',streamer:'papa'}),go:k=>go.push(k),toast:t=>calls.push({toast:t}),
  api:async b=>{calls.push(b);if(b.op==='annFeed'){const hit=rows.find(r=>r.id===b.id);return {rows:rows.filter(r=>r.keep),one:hit&&!hit.keep?hit:null};}return {read_at:new Date().toISOString()};}});
 return {a,said,calls,dialog:parts[0],banner:parts[1],local,session,go};
}
test('公告：阿碧講一次，重開不再講；要按「我知道了」的每次打開再講一次',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const rows=[row(1),row(2,{requireAck:true})];
 const x=reader({rows});await x.a.load();t.mock.timers.tick(1000);assert.deepEqual(x.said.map(n=>n.body).sort(),['📌 第1則','📌 第2則']);
 const y=reader({rows,local:x.local});await y.a.load();t.mock.timers.tick(5000);assert.deepEqual(y.said.map(n=>n.body),['📌 第2則']);
 y.said[0].open();assert.match(y.dialog.innerHTML,/我知道了/);
});
test('公告：一次最多講兩則，更舊的只收在「訊息」裡',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const x=reader({rows:[1,2,3,4].map(n=>row(n))});await x.a.load();t.mock.timers.tick(20000);assert.equal(x.said.length,2);assert.match(x.a.pinnedHtml(),/第1則/);
});
test('公告：點推播進來的那一則直接打開，阿碧不重複講；選了別的地方就帶過去',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const rows=[row(1),row(2,{go:'snow'}),row(3,{keep:false,go:'home'})];
 const x=reader({rows:[rows[0]],search:'?streamer=papa&openAnn='+ID(1)});await x.a.load();t.mock.timers.tick(9000);assert.equal(x.said.length,0);await x.a.open(ID(1));assert.match(x.dialog.innerHTML,/第1則/);
 const y=reader({rows});await y.a.open(ID(2));assert.deepEqual(y.go,['snow']);assert.equal(y.dialog.open,false);await y.a.open(ID(3));assert.deepEqual(y.go,['snow','home'],'不留的也打得開');
 await y.a.open(ID(9));assert.equal(y.calls.at(-1).toast,'這則已經下架了');
});
test('公告：沒有阿碧的地方才用上面那一條；紅點不重複算',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const x=reader({rows:[row(1,{noticed:true}),row(2)],abi:false});await x.a.load();assert.equal(x.banner.innerHTML,'');for(let i=0;i<6;i++)t.mock.timers.tick(2000);assert.match(x.banner.innerHTML,/第2則/);assert.equal(x.a.extraUnread(),1);
});
