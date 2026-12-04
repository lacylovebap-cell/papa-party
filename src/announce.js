// 12.04-ANN.1 公告：主播→自己玩家、總裁→所有主播。
// 讀取只在進站、打開訊息泡泡、回到頁面（最多 5 分鐘一次）時發生，不輪詢。
export function createAnnouncements({document,window=globalThis,api,context,toast=()=>{},onChange=()=>{}}){
 const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const when=t=>{if(!t)return '';const d=new Date(t),n=new Date(),same=d.toDateString()===n.toDateString();return (same?'今天 ':(d.getMonth()+1)+'/'+d.getDate()+' ')+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
 const dialog=document.createElement('dialog');dialog.className='ann-dialog';document.body.append(dialog);
 const banner=document.createElement('div');banner.className='ann-banner';banner.hidden=true;banner.setAttribute('role','status');
 let feed=[],feedKey='',loadedAt=0,loading=null,manage=null,view='list',platform=false,readers=null,current=null,picked=new Set(),pickQuery='';
 const DRAFT='pa-ann-draft:';
 const ctx=()=>context()||{};
 const call=b=>{const c=ctx();return api({op:b.op,...b,streamer:c.streamer,management:!!c.manager});};
 const identity=()=>{const c=ctx();return [c.streamer,c.manager?'m':'p',c.playerId||'',c.super?'s':''].join(':');};
 const canFeed=()=>{const c=ctx();return !c.demo&&(c.playerId||c.manager&&!c.super)&&c.streamer;};
 const dismissed=()=>{try{return JSON.parse(sessionStorage.getItem('pa-ann-hide')||'[]');}catch{return [];}};
 function mountBanner(){if(banner.isConnected)return;const header=document.getElementById('header');if(header)header.after(banner);else document.body.prepend(banner);}
 function renderBanner(){
  mountBanner();const hide=dismissed(),u=feed.find(a=>!a.read_at&&!hide.includes(a.id))||feed.find(a=>a.requireAck&&!a.acked_at&&!hide.includes(a.id));
  if(!u){banner.hidden=true;banner.innerHTML='';return;}
  banner.hidden=false;banner.innerHTML=`<span class="ann-banner-ico">📌</span><button type="button" class="ann-banner-text" data-ann="view" data-id="${h(u.id)}"><b>${h(u.author)}的公告</b>${h(u.title)}</button><button type="button" class="ann-banner-x" data-ann="hide" data-id="${h(u.id)}" aria-label="先收起這則公告">✕</button>`;
 }
 async function load(force=false){
  if(!canFeed()){feed=[];feedKey='';renderBanner();return feed;}
  const key=identity();if(!force&&key===feedKey&&Date.now()-loadedAt<300000)return feed;
  if(loading)return loading;
  loading=(async()=>{try{const r=await call({op:'annFeed'});if(identity()!==key)return feed;feed=r.rows||[];feedKey=key;loadedAt=Date.now();renderBanner();onChange();}catch{/* 公告讀不到不影響其他功能 */}finally{loading=null;}return feed;})();
  return loading;
 }
 // 訊息泡泡最上面：置頂公告，沒有置頂就放還沒按「我知道了」的最新一則。
 function pinnedHtml(){
  const a=feed.find(x=>x.pinned)||feed.find(x=>x.requireAck&&!x.acked_at);if(!a)return '';
  const done=!a.requireAck||a.acked_at;
  return `<div class="ann-card${a.read_at?'':' unread'}"><div class="ann-card-head"><b>📌 ${h(a.author)}的公告</b><small>${h(when(a.created_at))}</small></div><button type="button" class="ann-card-title" data-ann="view" data-id="${h(a.id)}">${h(a.title)}</button><p>${h(a.body)}</p>${done?'':`<button type="button" class="ann-ack" data-ann="ack" data-id="${h(a.id)}">我知道了</button>`}</div>`;
 }
 async function mark(id,ack){const a=feed.find(x=>x.id===id);try{const r=await call({op:'annRead',id,ack});if(a){a.read_at=a.read_at||r?.read_at||new Date().toISOString();if(ack)a.acked_at=r?.acked_at||new Date().toISOString();}}catch(e){toast(e.message);}renderBanner();onChange();}
 function show(a){
  current=a;view='one';
  dialog.innerHTML=`<div class="ann-head"><h2>📌 ${h(a.author)}的公告</h2><button type="button" data-ann="close" aria-label="關閉">✕</button></div><div class="ann-body"><h3>${h(a.title)}</h3><small class="ann-time">${h(when(a.created_at))}${a.expires_at?' · '+h(when(a.expires_at))+' 下架':''}</small><p class="ann-text">${h(a.body)}</p></div><div class="ann-foot">${a.requireAck&&!a.acked_at?`<button type="button" class="primary" data-ann="ack" data-id="${h(a.id)}">我知道了</button>`:`<button type="button" data-ann="close">關閉</button>`}</div>`;
  if(!dialog.open)dialog.showModal();
  if(!a.read_at)mark(a.id,false);
 }
 async function open(id){
  await load(true);let a=feed.find(x=>x.id===id);
  if(!a&&ctx().manager){await openManage({focus:id});return;}
  if(!a){toast('這則公告已下架或無法查看');return;}
  show(a);
 }
 // ===== 主播／總裁：管理 =====
 async function openManage({platform:p=false,focus=null}={}){
  const c=ctx();if(c.demo)return toast('公告請在正式登入後使用');if(!c.manager)return;
  platform=!!p&&!!c.super;view='list';readers=null;
  dialog.innerHTML='<div class="ann-head"><h2>📌 公告</h2><button type="button" data-ann="close" aria-label="關閉">✕</button></div><div class="ann-body"><p class="ann-muted">讀取中…</p></div>';
  if(!dialog.open)dialog.showModal();
  try{manage=await call({op:'annManage',platform});}catch(e){dialog.querySelector('.ann-body').innerHTML=`<p class="ann-err">${h(e.message)}</p>`;return;}
  if(focus&&manage.rows.some(r=>r.id===focus)){await openReaders(focus);return;}
  renderList();
 }
 function statusOf(r){return r.removed?'已下架':!r.active?'已到期':[r.pinned?'置頂':'',r.requireAck?'需確認':'',r.push?'有推播':''].filter(Boolean).join('・')||'公開中';}
 function renderList(){
  const c=ctx(),m=manage;view='list';
  const tabs=c.super?`<div class="ann-tabs"><button type="button" data-ann="scope" data-platform="0" aria-pressed="${!platform}">${h(c.hostName||'本台')}公告</button><button type="button" data-ann="scope" data-platform="1" aria-pressed="${platform}">平台公告（發給所有主播）</button></div>`:'';
  const limit=platform?'':`<small class="ann-muted">今天已發 ${m.today} / ${m.dailyLimit} 則</small>`;
  const list=m.rows.map(r=>`<article class="ann-row${r.active?'':' off'}"><div><b>${h(r.title)}</b><small>${h(when(r.created_at))} · ${h(statusOf(r))}</small></div><div class="ann-row-actions"><button type="button" data-ann="readers" data-id="${h(r.id)}">已讀 ${r.read}${r.requireAck?'（確認 '+r.acked+'）':''}</button>${r.active?`<button type="button" class="danger" data-ann="remove" data-id="${h(r.id)}">下架</button>`:''}</div></article>`).join('')||'<p class="ann-muted">還沒有發過公告。</p>';
  dialog.innerHTML=`<div class="ann-head"><h2>📌 ${platform?'平台公告':'公告'}</h2><button type="button" data-ann="close" aria-label="關閉">✕</button></div><div class="ann-body">${tabs}<div class="ann-bar"><button type="button" class="primary" data-ann="compose" ${!platform&&m.today>=m.dailyLimit?'disabled':''}>＋ 發公告</button>${limit}</div><div class="ann-list">${list}</div></div>`;
 }
 function draftKey(){const c=ctx();return DRAFT+(platform?'platform':c.streamer||'');}
 function renderCompose(){
  const c=ctx(),m=manage;view='compose';let d={};try{d=JSON.parse(localStorage.getItem(draftKey())||'{}');}catch{}
  picked=new Set(Array.isArray(d.targets)?d.targets:[]);pickQuery='';
  const total=platform?m.streamers.length:(c.players||[]).length;
  dialog.innerHTML=`<div class="ann-head"><h2>📌 發${platform?'平台':''}公告</h2><button type="button" data-ann="back" aria-label="返回">‹</button></div>
  <form class="ann-body ann-form" data-ann-form>
   <fieldset><legend>發給誰</legend>
    <label class="ann-radio"><input type="radio" name="audience" value="all" ${d.audience!=='targets'?'checked':''}><span><b>${platform?'所有主播':'我的玩家'}</b><small>${platform?'目前 '+total+' 位主播':'全部 '+total+' 位'}</small></span></label>
    <label class="ann-radio"><input type="radio" name="audience" value="targets" ${d.audience==='targets'?'checked':''}><span><b>${platform?'自己挑主播':'自己挑人'}</b><small>搜尋加入</small></span></label>
    <div class="ann-pick" data-ann-pick ${d.audience==='targets'?'':'hidden'}><input type="search" placeholder="${platform?'搜尋主播':'搜尋玩家名稱'}" data-ann-search autocomplete="off"><div class="ann-picked" data-ann-picked></div><div class="ann-results" data-ann-results></div></div>
   </fieldset>
   <label>標題<input name="title" maxlength="40" required value="${h(d.title||'')}" placeholder="例如：本週直播時間調整"></label>
   <label>內容<textarea name="body" maxlength="500" rows="4" required placeholder="想告訴${platform?'主播':'玩家'}的事">${h(d.body||'')}</textarea></label>
   <fieldset><legend>選項</legend>
    <label class="ann-check"><input type="checkbox" name="pinned" ${d.pinned?'checked':''}>置頂在訊息浮窗最上面</label>
    <label class="ann-check"><input type="checkbox" name="requireAck" ${d.requireAck?'checked':''}>需要${platform?'主播':'玩家'}按「我知道了」</label>
    <label class="ann-check"><input type="checkbox" name="push" ${d.push?'checked':''}>同時發推播（有開通知的 ${m.pushCount} ${platform?'位主播':'位'}）</label>
    <label>自動下架<select name="days">${[[0,'不自動下架'],[1,'1 天後'],[3,'3 天後'],[7,'7 天後'],[14,'14 天後'],[30,'30 天後']].map(([v,t])=>`<option value="${v}" ${Number(d.days||0)===v?'selected':''}>${t}</option>`).join('')}</select></label>
   </fieldset>
   <p class="ann-err" data-ann-error></p>
   <div class="ann-foot"><button type="button" data-ann="draft">存草稿</button><button type="submit" class="primary">發布公告</button></div>
  </form>`;
  renderPicked();renderResults();
 }
 function pool(){const c=ctx();return platform?manage.streamers.map(s=>({id:s.id,name:s.name})):(c.players||[]).map(p=>({id:p.id,name:p.name||p.id}));}
 function renderPicked(){const box=dialog.querySelector('[data-ann-picked]');if(!box)return;const names=new Map(pool().map(p=>[p.id,p.name]));box.innerHTML=[...picked].map(id=>`<button type="button" data-ann="unpick" data-id="${h(id)}">${h(names.get(id)||id)} ×</button>`).join('')||'<small class="ann-muted">還沒選人</small>';}
 function renderResults(){const box=dialog.querySelector('[data-ann-results]');if(!box)return;const q=pickQuery.trim().toLowerCase();const rows=pool().filter(p=>!picked.has(p.id)&&(!q||String(p.name).toLowerCase().includes(q))).slice(0,30);box.innerHTML=rows.map(p=>`<button type="button" data-ann="pick" data-id="${h(p.id)}">＋ ${h(p.name)}</button>`).join('')||'<small class="ann-muted">找不到</small>';}
 function formData(){const f=new FormData(dialog.querySelector('[data-ann-form]'));return {audience:f.get('audience')==='targets'?'targets':'all',targets:[...picked],title:String(f.get('title')||''),body:String(f.get('body')||''),pinned:f.get('pinned')==='on',requireAck:f.get('requireAck')==='on',push:f.get('push')==='on',days:Number(f.get('days')||0)};}
 async function openReaders(id){
  const r=manage.rows.find(x=>x.id===id);if(!r)return;view='readers';current=r;
  dialog.innerHTML=`<div class="ann-head"><h2>${h(r.title)}</h2><button type="button" data-ann="back" aria-label="返回">‹</button></div><div class="ann-body"><p class="ann-muted">讀取中…</p></div>`;
  try{readers=await call({op:'annReaders',id,platform:r.scope==='platform'});}catch(e){dialog.querySelector('.ann-body').innerHTML=`<p class="ann-err">${h(e.message)}</p>`;return;}
  renderReaders('read');
 }
 function renderReaders(which){
  const c=ctx(),r=current,x=readers,readMap=new Map(x.reads.map(v=>[v.reader,v]));
  let audience;
  if(x.scope==='platform')audience=x.audience;
  else{const names=new Map((c.players||[]).map(p=>['player:'+p.id,p.name||p.id])),push=new Set(x.push||[]);const keys=x.audience||[...names.keys()];audience=keys.map(k=>({key:k,name:names.get(k)||'玩家 '+k.slice(7),push:push.has(k)}));for(const v of x.reads)if(!keys.includes(v.reader))audience.push({key:v.reader,name:names.get(v.reader)||'玩家 '+v.reader.slice(7),push:push.has(v.reader)});}
  const read=audience.filter(a=>readMap.has(a.key)).sort((a,b)=>Date.parse(readMap.get(b.key).read_at)-Date.parse(readMap.get(a.key).read_at)),unread=audience.filter(a=>!readMap.has(a.key));
  const who=x.scope==='platform'?'主播':'';
  const rows=which==='read'?read.map(a=>{const v=readMap.get(a.key);return `<li><span class="ann-av">${h([...a.name][0]||'?')}</span><span class="ann-who"><b>${h(a.name)}</b><small>${h(when(v.read_at))}${r.requireAck?(v.acked_at?' · ✓ 已按我知道了':' · 還沒按我知道了'):''}</small></span></li>`;}).join(''):
   unread.map(a=>`<li><span class="ann-av">${h([...a.name][0]||'?')}</span><span class="ann-who"><b>${h(a.name)}</b>${a.push?'<small>🔔 有推播</small>':''}</span>${r.active?(x.scope==='platform'?`<button type="button" data-ann="remind" data-key="${h(a.key)}">再提醒一次</button>`:`<button type="button" data-ann="dm" data-key="${h(a.key)}">私訊提醒</button>`):''}</li>`).join('');
  dialog.querySelector('.ann-body').innerHTML=`<div class="ann-stats"><div><b>${read.length}</b><small>${who}已讀</small></div><div><b>${unread.length}</b><small>${who}未讀</small></div></div><div class="ann-tabs"><button type="button" data-ann="rtab" data-which="read" aria-pressed="${which==='read'}">已讀 ${read.length}</button><button type="button" data-ann="rtab" data-which="unread" aria-pressed="${which==='unread'}">未讀 ${unread.length}</button></div><ul class="ann-people">${rows||'<li class="ann-muted">'+(which==='read'?'還沒有人看過':'大家都看過了 ♡')+'</li>'}</ul>${which==='read'?'<p class="ann-muted">已讀名單會顯示幾點看的。</p>':''}`;
 }
 dialog.addEventListener('input',e=>{if(e.target.matches('[data-ann-search]')){pickQuery=e.target.value;renderResults();}});
 dialog.addEventListener('change',e=>{if(e.target.name==='audience'){const p=dialog.querySelector('[data-ann-pick]');if(p)p.hidden=e.target.value!=='targets';}});
 dialog.addEventListener('submit',async e=>{
  if(!e.target.matches('[data-ann-form]'))return;e.preventDefault();const btn=e.target.querySelector('[type="submit"]'),err=dialog.querySelector('[data-ann-error]');
  const d=formData();if(d.audience==='targets'&&!d.targets.length){err.textContent='請至少選 1 位';return;}
  if(!confirm('確定發布這則公告？'+(d.push?'\n會同時發推播給有開通知的人。':'')))return;
  btn.disabled=true;err.textContent='';
  try{const r=await call({op:'annCreate',platform,...d});try{localStorage.removeItem(draftKey());}catch{}toast('公告已發布'+(d.push?'，推播 '+r.pushed+' 則':''));manage=await call({op:'annManage',platform});renderList();}
  catch(x){err.textContent=x.message;}finally{btn.disabled=false;}
 });
 async function onClick(e){
  const b=e.target.closest('[data-ann]');if(!b)return;const act=b.dataset.ann,id=b.dataset.id;
  try{
   if(act==='close'){dialog.close();return;}
   if(act==='hide'){const list=dismissed();list.push(id);try{sessionStorage.setItem('pa-ann-hide',JSON.stringify(list));}catch{}renderBanner();return;}
   if(act==='view'){const a=feed.find(x=>x.id===id);if(a)show(a);return;}
   if(act==='ack'){b.disabled=true;await mark(id,true);if(dialog.open&&view==='one'){const a=feed.find(x=>x.id===id);if(a)show(a);}toast('已收到 ♡');return;}
   if(act==='manage'){await openManage({platform:b.dataset.platform==='1'});return;}
   if(act==='scope'){await openManage({platform:b.dataset.platform==='1'});return;}
   if(act==='compose'){renderCompose();return;}
   if(act==='back'){if(view==='compose'||view==='readers'){manage=await call({op:'annManage',platform});renderList();}else dialog.close();return;}
   if(act==='draft'){try{localStorage.setItem(draftKey(),JSON.stringify(formData()));toast('草稿已存在這台裝置');}catch{toast('無法存草稿');}return;}
   if(act==='pick'){if(picked.size>=300)throw Error('最多選 300 位');picked.add(id);renderPicked();renderResults();return;}
   if(act==='unpick'){picked.delete(id);renderPicked();renderResults();return;}
   if(act==='readers'){await openReaders(id);return;}
   if(act==='rtab'){renderReaders(b.dataset.which);return;}
   if(act==='remove'){if(!confirm('確定下架這則公告？下架後玩家就看不到了。'))return;b.disabled=true;await call({op:'annRemove',id,platform});manage=await call({op:'annManage',platform});renderList();toast('已下架');return;}
   if(act==='remind'){b.disabled=true;await call({op:'annRemind',id:current.id,target:b.dataset.key,platform:true});b.textContent='已提醒';toast('已再提醒一次');return;}
   if(act==='dm'){b.disabled=true;const player=b.dataset.key.slice(7);await api({op:'chatSend',management:true,streamer:ctx().streamer,playerId:player,body:'📌 提醒你看一下公告「'+current.title+'」，打開右下角訊息泡泡就能看到 ♡',clientId:crypto.randomUUID()});b.textContent='已私訊';toast('已私訊提醒');return;}
  }catch(x){b.disabled=false;toast(x.message||String(x));}
 }
 // 單一監聽：對話框重繪後，按鈕已不在畫面上，不能再被處理第二次。
 document.addEventListener('click',onClick);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)load().catch(()=>{});});
 return {load,open,openManage,pinnedHtml,unreadCount:()=>feed.filter(a=>!a.read_at).length};
}
