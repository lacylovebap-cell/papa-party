// 公告：看得到、找得到。發公告在「發通知」（notice-send.js），這裡只管看。
//   - 新公告阿碧講一次，按那句就打開；沒有阿碧的地方才用上面那一條。
//   - 舊的都收在「訊息」第一排「📌 公告」。
//   - 點推播進來（網址帶 openAnn）直接打開那一則，或帶去當初選的地方。
//   - 主播、總裁：「誰看過」名單，可以再提醒一次。
// 讀取只在進站、打開訊息、有新公告的通知、回到畫面（最多 5 分鐘一次）時發生，不輪詢。
export const GO_NAME={home:'首頁',songs:'歌本',game:'小遊戲',snow:'玩雪',zodiac:'星座運勢'};
const SAID='pa-ann-said';
export function createAnnouncements({document,window=globalThis,api,context,toast=()=>{},onChange=()=>{},go=null}){
 const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const when=t=>{if(!t)return '';const d=new Date(t),n=new Date(),same=d.toDateString()===n.toDateString();return (same?'今天 ':(d.getMonth()+1)+'/'+d.getDate()+' ')+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
 const dialog=document.createElement('dialog');dialog.className='ann-dialog';document.body.append(dialog);
 const banner=document.createElement('div');banner.className='ann-banner';banner.hidden=true;banner.setAttribute('role','status');
 let feed=[],feedKey='',loadedAt=0,loading=null,view='',readers=null,sayTimer=0;
 const ctx=()=>context()||{};
 const call=b=>{const c=ctx();return api({...b,streamer:c.streamer,management:!!c.manager});};
 const identity=()=>{const c=ctx();return [c.streamer,c.manager?'m':'p',c.playerId||'',c.super?'s':''].join(':');};
 const canFeed=()=>{const c=ctx();return !!(!c.demo&&(c.playerId||c.manager)&&c.streamer);};
 const read=(s,k)=>{try{return JSON.parse(s.getItem(k)||'[]');}catch{return [];}};
 const keep=(s,k,list)=>{try{s.setItem(k,JSON.stringify(list.slice(-80)));}catch{}};
 // 點推播進來的那一則會直接打開，阿碧不用再講一次。
 {const id=new URLSearchParams(window.location?.search||'').get('openAnn');if(id&&!read(localStorage,SAID).includes(id))keep(localStorage,SAID,[...read(localStorage,SAID),id]);}
 const due=a=>!a.read_at||a.requireAck&&!a.acked_at;
 // ===== 阿碧講一次；阿碧不在才放上面那一條 =====
 function mountBanner(){if(banner.isConnected)return;const header=document.getElementById('header');if(header)header.after(banner);else document.body.prepend(banner);}
 function paintBanner(a){
  if(!a){banner.hidden=true;banner.innerHTML='';return;}
  mountBanner();banner.hidden=false;banner.innerHTML=`<span class="ann-banner-ico">📌</span><button type="button" class="ann-banner-text" data-ann="view" data-id="${h(a.id)}"><b>${h(a.author)}的公告</b>${h(a.title)}</button><button type="button" class="ann-banner-x" data-ann="hide" data-id="${h(a.id)}" aria-label="先收起這則公告">✕</button>`;
 }
 // 一台講過就不再講（同一台有玩家又有主播身分也只講一次）；要按「我知道了」的，沒按之前每次打開講一次。
 const said=a=>read(localStorage,SAID).includes(a.id)&&!(a.requireAck&&!a.acked_at)||read(sessionStorage,SAID).includes(a.id);
 function next(){return feed.filter(a=>due(a)&&!said(a)&&(a.requireAck||Date.now()-Date.parse(a.created_at)<14*864e5)).slice(0,2).reverse()[0];}
 function speak(tries=5){
  clearTimeout(sayTimer);const a=next();
  if(!a||document.hidden){if(!a)paintBanner(null);return;}
  let ok=false;try{ok=!!window.__abiSay?.({id:'ann:'+a.id,type:'announcement',entity_id:'ann:'+a.id,streamer_name:a.author,body:'📌 '+a.title,open:()=>run(a)});}catch{}
  if(ok){
   // 一次最多講兩則，再舊的收在「訊息」裡，不一則一則唸
   const list=read(localStorage,SAID),here=read(sessionStorage,SAID);const old=feed.filter(x=>due(x)&&!said(x)).slice(2).map(x=>x.id);
   keep(localStorage,SAID,[...list,...old,a.id]);keep(sessionStorage,SAID,[...here,a.id]);paintBanner(null);
   if(next())sayTimer=setTimeout(()=>speak(tries),1000);return;
  }
  if(tries>0)sayTimer=setTimeout(()=>speak(tries-1),2000);else paintBanner(a);
 }
 async function load(force=false,id=''){
  if(!canFeed()){if(feed.length||feedKey){feed=[];feedKey='';paintBanner(null);onChange();}return {rows:feed};}
  const key=identity();if(!force&&key===feedKey&&Date.now()-loadedAt<300000)return {rows:feed};
  if(loading&&!id)return loading;
  const job=(async()=>{try{const r=await call({op:'annFeed',...(id?{id}:{})});if(identity()!==key)return {rows:feed};feed=r.rows||[];feedKey=key;loadedAt=Date.now();onChange();if(!id)speak();return r;}catch(e){if(id)throw e;return {rows:feed};/* 公告讀不到不影響其他功能 */}finally{loading=null;}})();
  if(!id)loading=job;return job;
 }
 // ===== 「訊息」第一排 =====
 const unread=()=>feed.filter(a=>!a.read_at);
 function pinnedHtml(){
  const a=feed[0];if(!a)return '';const n=unread().length;
  return `<button type="button" class="pm-item pm-open${n?' unread':''}" data-ann="list"><span class="pm-ico">📌</span><span class="pm-body"><b>公告</b><small>${h(a.title)}</small></span>${n?'<i class="pm-dot" aria-label="有新公告"></i>':''}<i class="pm-go">›</i></button>`;
 }
 const frame=(title,body,foot='',back='')=>`<div class="ann-head"><h2>${title}</h2><button type="button" data-ann="${back||'close'}" aria-label="${back?'返回':'關閉'}">${back?'‹':'✕'}</button></div><div class="ann-body">${body}</div>${foot?`<div class="ann-foot">${foot}</div>`:''}`;
 const paint=html=>{dialog.innerHTML=html;if(!dialog.open)dialog.showModal();};
 function list(){
  view='list';paint(frame('📌 公告',feed.length?`<div class="ann-list">${feed.map(a=>`<button type="button" class="ann-li${a.read_at?'':' new'}" data-ann="view" data-id="${h(a.id)}"><b>${h(a.title)}</b><small>${h(a.author)}・${h(when(a.created_at))}${a.requireAck&&!a.acked_at?'・還沒按我知道了':''}</small></button>`).join('')}</div>`:'<p class="ann-muted">還沒有公告</p>'));
 }
 async function mark(a,ack){try{const r=await call({op:'annRead',id:a.id,ack});a.read_at=a.read_at||r?.read_at||new Date().toISOString();a.noticed=false;if(ack)a.acked_at=r?.acked_at||new Date().toISOString();}catch(e){toast(e.message);}onChange();}
 const host=u=>{try{return new URL(u).hostname;}catch{return '';}};
 function show(a,back=''){
  view='one';shown=a;const link=a.go==='url'&&/^https:\/\//.test(a.url||'')?`<a class="ann-link" href="${h(a.url)}" target="_blank" rel="noopener noreferrer">打開 ${h(host(a.url))} ↗</a>`:go&&GO_NAME[a.go]&&a.go!=='home'?`<button type="button" class="ann-link" data-ann="go" data-id="${h(a.id)}">打開${GO_NAME[a.go]}</button>`:'';
  paint(frame(`📌 ${h(a.author)}的公告`,`<h3>${h(a.title)}</h3><small class="ann-time">${h(when(a.created_at))}${a.expires_at?' · '+h(when(a.expires_at))+' 下架':''}</small>${a.body?`<p class="ann-text">${h(a.body)}</p>`:''}${link}`,a.requireAck&&!a.acked_at?`<button type="button" class="primary" data-ann="ack" data-id="${h(a.id)}">我知道了</button>`:'',back));
  if(!a.read_at)mark(a,false);
 }
 let shown=null;
 const find=id=>feed.find(x=>x.id===id)||(shown?.id===id?shown:null);
 // 按下去：公告、網址、有寫細節、要按「我知道了」的就打開那一則；其他直接帶去選的地方。
 function run(a){
  if(a.go==='ann'||a.go==='url'||a.body||a.requireAck&&!a.acked_at||!go)return show(a);
  if(!a.read_at)mark(a,false);if(dialog.open)dialog.close();return go(a.go);
 }
 async function open(id){
  let r;try{r=await load(true,id);}catch(e){toast(e.message);return;}
  const a=find(id)||r.one;if(!a){toast('這則已經下架了');return;}
  const list=read(localStorage,SAID);if(!list.includes(id))keep(localStorage,SAID,[...list,id]);
  run(a);
 }
 // ===== 主播、總裁：誰看過 =====
 async function openReaders(id){
  view='readers';paint(frame('誰看過','<p class="ann-muted">讀取中…</p>'));
  try{readers={id,...await call({op:'annReaders',id,people:true})};}catch(e){paint(frame('誰看過',`<p class="ann-err">${h(e.message)}</p>`));return;}
  renderReaders('read');
 }
 function renderReaders(which){
  const x=readers,yes=x.people.filter(p=>p.read_at),no=x.people.filter(p=>!p.read_at);
  const row=(p,small,button='')=>`<li><span class="ann-av">${h([...p.name][0]||'?')}</span><span class="ann-who"><b>${h(p.name)}</b>${small?`<small>${h(small)}</small>`:''}</span>${button}</li>`;
  const rows=which==='read'?yes.map(p=>row(p,when(p.read_at)+(x.requireAck?p.acked_at?' · 按了我知道了':' · 還沒按我知道了':''))):
   no.map(p=>row(p,p.push?'':'手機不會跳',!x.active?'':x.scope==='platform'?(p.push?`<button type="button" data-ann="remind" data-key="${h(p.key)}">再提醒</button>`:''):`<button type="button" data-ann="dm" data-key="${h(p.key)}">私訊提醒</button>`));
  paint(frame(h(x.title),`<div class="ann-tabs"><button type="button" data-ann="rtab" data-which="read" aria-pressed="${which==='read'}">看過 ${yes.length}</button><button type="button" data-ann="rtab" data-which="unread" aria-pressed="${which!=='read'}">還沒 ${no.length}</button></div><ul class="ann-people">${rows.join('')||'<li class="ann-muted">'+(which==='read'?'還沒有人看過':'大家都看過了 ♡')+'</li>'}</ul>`));
 }
 async function onClick(e){
  const b=e.target.closest('[data-ann]');if(!b)return;const act=b.dataset.ann,id=b.dataset.id;
  try{
   if(act==='close'){dialog.close();return;}
   if(act==='hide'){keep(sessionStorage,SAID,[...read(sessionStorage,SAID),id]);keep(localStorage,SAID,[...read(localStorage,SAID),id]);paintBanner(null);speak(0);return;}
   if(act==='list'){list();return;}
   if(act==='view'){const a=find(id);if(!a)return;paintBanner(null);view==='list'&&dialog.open?show(a,'list'):run(a);return;}
   if(act==='go'){const a=find(id);if(a){dialog.close();await go(a.go);}return;}
   if(act==='ack'){const a=find(id);if(!a)return;b.disabled=true;await mark(a,true);if(a.acked_at){dialog.close();toast('已收到 ♡');}else b.disabled=false;return;}
   if(act==='rtab'){renderReaders(b.dataset.which);return;}
   if(act==='remind'){b.disabled=true;await call({op:'annRemind',id:readers.id,target:b.dataset.key,platform:true});b.textContent='提醒了';toast('再提醒一次了');return;}
   if(act==='dm'){b.disabled=true;await api({op:'chatSend',management:true,streamer:ctx().streamer,playerId:b.dataset.key.slice(7),body:'📌 提醒你看一下公告「'+readers.title+'」，按阿碧、打開「訊息」，第一排就是 ♡',clientId:crypto.randomUUID()});b.textContent='私訊了';toast('已私訊提醒');return;}
  }catch(x){b.disabled=false;toast(x.message||String(x));}
 }
 // 單一監聽：對話框重繪後，按鈕已不在畫面上，不能再被處理第二次。
 document.addEventListener('click',onClick);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)load().then(()=>speak()).catch(()=>{});});
 return {load,open,openReaders,pinnedHtml,
  // 阿碧和「訊息」的紅點：通知裡已經算過的不再加一次
  extraUnread:()=>unread().filter(a=>!a.noticed).length};
}
