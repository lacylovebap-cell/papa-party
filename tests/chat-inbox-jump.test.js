// 12.24-DM.3 主播私訊列表跳頁：頁碼輸入＋「跳頁」＋Enter，只向伺服器讀那一頁，知道總頁數就限制頁碼，空清單回第 1 頁。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createChat} from '../src/chat.js';

function ui(server){
 const original={document:globalThis.document,setInterval:globalThis.setInterval};
 const events={},calls=[];let html='';
 const nodes={};
 const fresh=()=>{
  nodes.threads={innerHTML:''};nodes.error={textContent:''};nodes.title={textContent:''};
  nodes.input={value:(html.match(/data-chat-page min="1"[^>]*value="(\d+)"/)||[])[1]||'1',max:(html.match(/data-chat-page min="1" max="(\d+)"/)||[])[1]||''};
  nodes.pages={textContent:''};nodes.prev={disabled:/data-chat="prev" disabled/.test(html)};nodes.next={hidden:true};
  nodes.pager={hidden:/data-chat-pager hidden/.test(html),querySelector:s=>({'[data-chat-page]':nodes.input,'[data-chat-pages]':nodes.pages,'[data-chat="prev"]':nodes.prev,'[data-chat="next"]':nodes.next})[s]};
 };
 const dialog={open:false,addEventListener(type,cb){const prev=events[type];events[type]=prev?e=>{prev(e);return cb(e);}:cb;},showModal(){this.open=true;},close(){this.open=false;},
  set innerHTML(v){html=v;fresh();},get innerHTML(){return html;},
  querySelector:s=>({'h2':nodes.title,'[data-chat-error]':nodes.error,'[data-chat-threads]':nodes.threads,'[data-chat-pager]':nodes.pager,'[data-chat-page]':nodes.input})[s]||null,querySelectorAll:()=>[]};
 globalThis.document={hidden:false,body:{append(){}},createElement:()=>dialog,addEventListener(){}};
 globalThis.setInterval=()=>0;
 const state={manager:true,role:'streamer_admin',streamer:'papa',streamerName:'怕怕',accountId:'A',demo:false};
 const chat=createChat({api:async b=>{calls.push(b);return server(b);},context:()=>state,toast(){}});
 return {chat,nodes,calls,html:()=>html,click:(action,extra={})=>{const el={dataset:{chat:action,...extra}};return events.click({target:{closest:s=>s==='[data-chat]'||s==='[data-chat="'+action+'"]'?el:null}});},keydown:e=>events.keydown(e),restore(){globalThis.document=original.document;globalThis.setInterval=original.setInterval;}};
}
const people=n=>Array.from({length:n},(_,i)=>({player_id:'P'+i,player_name:'玩家'+i,body:'hi',created_at:'2026-12-24T00:00:00Z',unread:0}));
const pages=(total,withTotal=true)=>b=>{const all=people(total),rows=all.slice((b.page||0)*50,(b.page||0)*50+50);return {rows,hasMore:all.length>((b.page||0)+1)*50,...(withTotal?{total,pages:Math.max(1,Math.ceil(total/50))}:{})};};

test('跳頁只讀那一頁、限制在總頁數內；Enter 也能跳頁',async()=>{
 const u=ui(pages(160));
 try{
  await u.chat.open();
  assert.equal(u.calls.at(-1).page,0);assert.equal(u.nodes.pager.hidden,false,'超過一頁才顯示換頁');assert.equal(u.nodes.pages.textContent,' / 共 4 頁');assert.equal(u.nodes.input.max,'4');
  u.nodes.input.value='3';await u.click('jump');
  assert.equal(u.calls.at(-1).op,'chatInbox');assert.equal(u.calls.at(-1).page,2,'第 3 頁＝page 2，只讀這一頁');assert.equal(u.nodes.input.value,'3');assert.equal(u.nodes.prev.disabled,false);
  u.nodes.input.value='99';let prevented=0;await u.keydown({key:'Enter',target:{matches:s=>s==='[data-chat-page]',value:'99'},preventDefault(){prevented++;}});await new Promise(r=>setTimeout(r,0));
  assert.equal(prevented,1);assert.equal(u.calls.at(-1).page,3,'超過總頁數就停在最後一頁');assert.equal(u.nodes.next.hidden,true);
  const before=u.calls.length;u.nodes.input.value='abc';await u.click('jump');assert.equal(u.calls.length,before,'亂打的頁碼不送出');assert.equal(u.nodes.input.value,'4');
 }finally{u.restore();}
});

test('只有一頁就不顯示換頁；舊伺服器沒給總數時跳到空頁會回到第 1 頁',async()=>{
 const one=ui(pages(12));
 try{await one.chat.open();assert.equal(one.nodes.pager.hidden,true);}finally{one.restore();}
 const old=ui(pages(60,false));
 try{
  await old.chat.open();assert.equal(old.nodes.pager.hidden,false);assert.equal(old.nodes.pages.textContent,'');
  old.nodes.input.value='9';await old.click('jump');
  assert.deepEqual(old.calls.filter(c=>c.op==='chatInbox').map(c=>c.page),[0,8,0],'空頁就回第 1 頁');assert.equal(old.nodes.input.value,'1');
 }finally{old.restore();}
});
