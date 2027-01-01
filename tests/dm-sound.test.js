// 1.2-SND.1 私訊響專用的人聲，其他通知照舊；同一台同一件事只響一次；關掉音效就不響。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createNotifications} from '../src/notifications.js';
import {cleanNoticePrefs} from '../src/notification-rules.js';

const tick=()=>new Promise(setImmediate);
function device(t){
 const names=['document','window','Audio','localStorage','navigator','setInterval'],saved=new Map(names.map(n=>[n,Object.getOwnPropertyDescriptor(globalThis,n)]));
 t.after(()=>{for(const [n,d] of saved)if(d)Object.defineProperty(globalThis,n,d);else delete globalThis[n];});
 const put=(n,value)=>Object.defineProperty(globalThis,n,{value,configurable:true,writable:true});
 const store=new Map(),heard=[],warmed=[],broken=new Set(),host=[];const tails=new Map(),pointer=[];
 const short=src=>/notice-dm\.m4a/.test(src)?'dm':/notification\.m4a/.test(src)?'party':src;
 const dialog={open:false,close(){},addEventListener(){},querySelector(){return null;}};
 put('document',{hidden:false,defaultView:{setTimeout:()=>0,clearTimeout(){},matchMedia:()=>({matches:true})},getElementById:()=>({}),body:{append(){}},head:{append(){}},createElement:()=>({...dialog,style:{},classList:{add(){},remove(){}},append(){},remove(){},setAttribute(){},querySelectorAll:()=>[]}),querySelectorAll:()=>[],addEventListener(type,fn){if(type==='pointerdown')pointer.push(fn);}});
 put('window',{addEventListener(){},setTimeout:()=>0,clearTimeout(){},matchMedia:()=>({matches:true}),__papaHostRing:async n=>{host.push(n.id);}});
 put('localStorage',{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)});
 put('navigator',{locks:{request:(name,a,b)=>{const run=(tails.get(name)||Promise.resolve()).then(b||a);tails.set(name,run.catch(()=>{}));return run;}}});
 put('setInterval',()=>0);
 put('Audio',class{constructor(src){this.src=String(src);}pause(){}play(){const s=short(this.src);if(broken.has(s))return Promise.reject(Object.assign(Error('no file'),{name:'NotSupportedError'}));(this.muted?warmed:heard).push(s);return Promise.resolve();}});
 return {store,heard,warmed,broken,host,tap(){for(const fn of pointer)fn();},clear(){heard.length=0;host.length=0;},
  tab({role='player',recipient='P1',prefs={}}={}){
   let rows=[];const n=createNotifications({api:async()=>({rows,unread:{},preferences:{...cleanNoticePrefs(),...prefs},playerSoundVersion:''}),context:()=>({demo:false,role,streamer:'papa',recipient,streamerName:'測試主播',spaceId:'space-001',deviceSessionId:'d1'}),toast(){},onUpdate(){},apiUrl:'https://example.test/functions/v1/party-api',apiKey:'test'});
   return {refresh:()=>n.refresh(),async arrive(...list){rows=[...list,...rows];await n.refresh();await tick();}};
  }};
}
let seq=0;const notice=(type,entity_id='e'+(++seq),extra={})=>({id:'n'+(++seq),type,entity_id,streamer_id:'papa',streamer_name:'測試主播',body:'測試人員'+seq+'：哈囉',read_at:null,created_at:new Date().toISOString(),...extra});

for(const who of [{role:'player',recipient:'P1'},{role:'streamer_admin',recipient:'__admin__'},{role:'super_admin',recipient:'__super__'}])
 test('私訊響人聲、其他響原本的音效：'+who.role,async t=>{
  const d=device(t),tab=d.tab(who);await tab.refresh();d.tap();await tick();await tick();
  assert.deepEqual([...d.warmed].sort(),['dm','party'],'點畫面那一下兩個音效都要先開好（iPhone 要這樣）');
  await tab.arrive(notice('message'));assert.deepEqual(d.heard,['dm']);d.clear();
  await tab.arrive(notice('message','bc:123'));assert.deepEqual(d.heard,['dm'],'群發私訊也是私訊');d.clear();
  for(const type of ['live','saved','call','achievement','wish','system']){await tab.arrive(notice(type));assert.deepEqual(d.heard,['party'],type);d.clear();}
  for(const type of ['cancel','accepted','completed','ready','comment','announcement']){await tab.arrive(notice(type));assert.deepEqual(d.heard,[],type+' 預設不響，照舊');}
  await tab.refresh();await tab.refresh();assert.deepEqual(d.heard,[],'同一則重抓不會再響');
 });

test('主持和主播互傳不是私訊：照舊響原本的',async t=>{
 const d=device(t),tab=d.tab({role:'streamer_admin',recipient:'__admin__'});await tab.refresh();d.tap();await tick();await tick();
 await tab.arrive(notice('message','host:say:1'));assert.deepEqual(d.heard,[]);assert.equal(d.host.length,1,'交給主持音效');d.clear();
 await tab.arrive(notice('message','pre:say:2'));assert.deepEqual(d.heard,['party']);
});

test('同一台開兩個分頁，同一則私訊只響一次',async t=>{
 const d=device(t),a=d.tab(),b=d.tab();await a.refresh();await b.refresh();d.tap();await tick();await tick();
 const n=notice('message');await Promise.all([a.arrive(n),b.arrive(n)]);await tick();assert.deepEqual(d.heard,['dm']);d.clear();
 const m=notice('message','e-other',{body:'別人：嗨'}),s=notice('saved');await a.arrive(m,s);assert.equal(d.heard.length,1,'一次來兩件也只響一聲');
});

test('關掉音效、靜音、連發不響、放在後面，都照原本的設定',async t=>{
 for(const prefs of [{muteSound:true},{muteAll:true},{types:{...cleanNoticePrefs().types,message:{center:true,popup:true,sound:false,push:true,badge:true}}}]){
  const d=device(t),tab=d.tab({prefs});await tab.refresh();d.tap();await tick();await tick();await tab.arrive(notice('message'));assert.deepEqual(d.heard,[]);
 }
 {const d=device(t);d.store.set('pa-notice-device-preferences-v1',JSON.stringify({soundEnabled:false}));const tab=d.tab();await tab.refresh();d.tap();await tick();await tick();await tab.arrive(notice('message'));assert.deepEqual([...d.heard,...d.warmed],[]);}
 {const d=device(t),tab=d.tab();await tab.refresh();d.tap();await tick();await tick();await tab.arrive(notice('message','x1',{body:'小明：一'}));await tab.arrive(notice('message','x2',{body:'小明：二',created_at:new Date(Date.now()+5).toISOString()}));assert.deepEqual(d.heard,['dm'],'5 分鐘內同一人第二則不響');}
 {const d=device(t),tab=d.tab();await tab.refresh();d.tap();await tick();await tick();document.hidden=true;await tab.arrive(notice('message'));assert.deepEqual(d.heard,[],'放在後面由裝置的通知出聲');}
});

test('人聲檔抓不到時改響原本的，只響一次，不會沒聲音',async t=>{
 const d=device(t);d.broken.add('dm');const tab=d.tab();await tab.refresh();d.tap();await tick();await tick();
 await tab.arrive(notice('message'));assert.deepEqual(d.heard,['party']);
});

test('兩個音檔都在、都小於 20 KB，程式裡沒有第二份',()=>{
 const src=fs.readFileSync('src/notifications.js','utf8');
 for(const f of ['notification.m4a','notice-dm.m4a']){assert.ok(src.includes("soundFile('"+f+"')"));assert.ok(fs.statSync('assets/'+f).size<20480,f);}
 assert.equal(src.split('notification.m4a').length-1,2,'一份在說明、一份在設定');
});
