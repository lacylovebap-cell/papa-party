// 右下角浮動訊息泡泡：可拖曳、未讀紅點、私訊／留言板入口、玩家中心直通、一鍵靜音。
// 未讀數與鈴鐺共用 notifications.badges()（同一份伺服器分類計數），不另外輪詢（0 額外流量）。
const KEY='pa-messenger-pos';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function quietModeOf(p){if(p?.muteAll)return 'all';const m=p?.types?.message;return m&&m.push===false&&m.sound===false&&m.popup===false?'dm':'on';}
export function withQuietMode(p,mode){const next=JSON.parse(JSON.stringify(p||{}));next.types||={};const msg={...(next.types.message||{})};
 if(mode==='all'){next.muteAll=true;}
 else{next.muteAll=false;if(mode==='dm')Object.assign(msg,{push:false,sound:false,popup:false});else Object.assign(msg,{push:true,sound:true,popup:true});}
 next.types.message=msg;return next;}
export function createMessenger({document,window=globalThis,context,notifications,openChat,openBoard,openCenter,openHub=()=>notifications?.openCenter?.(),toast=()=>{},birthdays=()=>''}){
 let fab,panel,menu,dragging=null,moved=false;
 const signedIn=()=>{const c=context();return !c.demo&&(c.manager||c.playerId);};
 function counts(){return notifications?.badges?.()||{system:0,message:0,board:0,total:0};}
 function unread(){return counts().total;}
 const pill=n=>n?`<em class="pm-badge">${n>99?'99+':n}</em>`:'<i>›</i>';
 function mount(){
  if(fab)return;
  const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./messenger.css?v=11.30-HUB.4',import.meta.url).href;document.head.append(css);
  fab=document.createElement('button');fab.type='button';fab.className='pm-fab';fab.setAttribute('aria-label','訊息');fab.innerHTML='<span aria-hidden="true">💬</span><em hidden></em>';document.body.append(fab);
  panel=document.createElement('section');panel.className='pm-panel';panel.hidden=true;panel.setAttribute('aria-label','訊息');document.body.append(panel);
  try{const p=JSON.parse(localStorage.getItem(KEY)||'null');if(p)place(p.x,p.y);}catch{}
  fab.addEventListener('pointerdown',e=>{dragging={dx:e.clientX-fab.getBoundingClientRect().left,dy:e.clientY-fab.getBoundingClientRect().top,sx:e.clientX,sy:e.clientY};moved=false;fab.setPointerCapture(e.pointerId);});
  fab.addEventListener('pointermove',e=>{if(!dragging)return;if(Math.hypot(e.clientX-dragging.sx,e.clientY-dragging.sy)>6)moved=true;if(moved){fab.classList.add('pm-dragging');place(e.clientX-dragging.dx,e.clientY-dragging.dy);}});
  fab.addEventListener('pointerup',()=>{if(!dragging)return;dragging=null;fab.classList.remove('pm-dragging');if(moved){snap();return;}toggle();});
  panel.addEventListener('click',onPanel);
  panel.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches?.('[data-pm-page]')){e.preventDefault();jump().catch(err=>toast(err.message||'跳頁失敗'));}});
  document.addEventListener('click',e=>{const path=e.composedPath();if(path.includes(panel)||path.includes(fab)||e.target?.closest?.('header [data-notice="open"]'))return;closeMenu();if(!panel.hidden)close();});
  window.addEventListener('resize',()=>snap(true));
 }
 function place(x,y){const w=window.innerWidth,h=window.innerHeight,s=56;x=Math.max(8,Math.min(w-s-8,x));y=Math.max(70,Math.min(h-s-8,y));fab.style.left=x+'px';fab.style.top=y+'px';fab.style.right='auto';fab.style.bottom='auto';}
 function snap(keepSide){const r=fab.getBoundingClientRect(),w=window.innerWidth;const left=keepSide?(r.left+r.width/2<w/2):(r.left+r.width/2<w/2);place(left?12:w-56-12,r.top);try{localStorage.setItem(KEY,JSON.stringify({x:parseFloat(fab.style.left),y:parseFloat(fab.style.top)}));}catch{}}
 function quietLabel(m){return m==='all'?'🔇':m==='dm'?'🔕':'🔔';}
 // 泡泡就是訊息中心：第一層是分類卡片，點進通知分類在同一個面板看通知卡片；私訊、留言開原本的對話與留言板。
 // 資料、未讀、已讀、權限全部走 notifications.hub（與鈴鐺同一個訊息中心），不另建資料來源。
 const CATS=c=>[
  ['system','🔔','系統通知','公告、功能更新與管理事件'],
  ['activity','🎤',c.manager?'空間與主播動態':'點歌動態',c.manager?'點歌、存歌、主播狀況':'你的點歌、存歌與勳章'],
  ...(c.manager?[['catalog','📚','共同曲庫','待審核、審核結果與問題回報']]:[]),
  ['wish','🌟','許願池',c.manager?'新許願與處理狀態':'你的許願進度']];
 let view={name:'home'},unsub=null;
 const hub=()=>notifications?.hub;
 const when=t=>{try{return new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});}catch{return '';}};
 function homeHtml(c,k){const by=k.byCategory||{};return `${CATS(c).map(([id,ico,title,sub])=>`<button type="button" class="pm-row" data-pm="cat" data-cat="${id}"><span class="pm-ini">${ico}</span><span class="pm-txt"><b>${title}</b><small>${sub}</small></span>${pill(Number(by[id])||0)}</button>`).join('')}
  ${c.manager?'':`<button type="button" class="pm-center" data-pm="center">👤 玩家中心<small>存歌・點歌紀錄・勳章</small><i>前往 ›</i></button>`}
  <p class="pm-sec">對話</p>
  <button type="button" class="pm-row" data-pm="chat"><span class="pm-ini">💬</span><span class="pm-txt"><b>${c.manager?'玩家私訊':'與'+esc(c.streamerName||'主播')+'私訊'}</b><small>${c.manager?'查看所有玩家的對話':'有問題、想說的話都可以傳給主播'}</small></span>${pill(k.message)}</button>
  <button type="button" class="pm-row" data-pm="board"><span class="pm-ini">💭</span><span class="pm-txt"><b>留言板</b><small>${esc(c.streamerName||'主播')}台與全站的公開留言</small></span>${pill(k.board)}</button>
  ${(()=>{const b=c.manager?birthdays():'';return b?`<div class="pm-bday"><b>🎂 最近要生日的玩家</b><ul>${b}</ul></div>`:'';})()}
  <div class="pm-foot"><button type="button" class="pm-link" data-pm="settings">⚙️ 通知設定</button><span class="pm-tip">泡泡可以按住拖到任何位置</span></div>`;}
 function listHtml(c){const h=hub(),v=h.state(),meta=CATS(c).find(x=>x[0]===view.cat)||['', '🔔','通知',''],max=Math.max(1,Math.ceil((v.total||0)/50)),busy=v.loading||v.writeBusy,unreadHere=v.rows.some(n=>!n.read_at);
  return `<div class="pm-list-head"><button type="button" class="pm-back" data-pm="back" aria-label="返回">‹</button><b>${meta[1]} ${meta[2]}</b>${unreadHere?`<button type="button" class="pm-link" data-pm="readpage" ${busy?'disabled':''}>本頁已讀</button>`:''}</div>
  <div class="pm-list" aria-live="polite">${v.loading&&!v.rows.length?'<p class="pm-empty">讀取中…</p>':''}${v.error?`<p class="pm-err">${esc(v.error)}</p>`:''}
  ${v.rows.map(n=>`<article class="pm-card${n.read_at?'':' unread'}"><div class="pm-card-top"><span class="pm-chip">${esc(n.streamer_name||'')}</span><time>${esc(when(n.created_at))}</time>${n.read_at?'':'<i class="pm-dot" aria-label="未讀"></i>'}</div><p>${esc(n.body)}</p><div class="pm-card-act">${h.canView(n)?`<button type="button" data-pm="view" data-id="${esc(n.id)}" ${busy?'disabled':''}>查看 ›</button>`:''}${n.read_at?'':`<button type="button" class="pm-soft" data-pm="read" data-id="${esc(n.id)}" ${busy?'disabled':''}>標為已讀</button>`}</div></article>`).join('')}
  ${!v.rows.length&&!v.loading&&!v.error?'<p class="pm-empty">目前沒有通知 ♡</p>':''}</div>
  ${max>1?`<div class="pm-pager"><button type="button" data-pm="prev" ${busy||!v.page?'disabled':''}>‹</button><label>第<input type="number" data-pm-page min="1" max="${max}" value="${v.page+1}" ${busy?'disabled':''} aria-label="頁碼">/ ${max} 頁</label><button type="button" data-pm="jump" ${busy?'disabled':''}>跳頁</button><button type="button" data-pm="next" ${busy||v.page+1>=max?'disabled':''}>›</button></div>`:''}`;}
 function render(){
  const c=context(),mode=quietModeOf(notifications?.currentPrefs?.()),k=counts(),useHub=!!hub()?.enabled?.();
  if(!useHub&&view.name==='list')view={name:'home'};
  panel.classList.toggle('pm-listing',view.name==='list');
  panel.innerHTML=`<header class="pm-head"><b>💬 訊息</b><span class="pm-tools"><button type="button" class="pm-icon" data-pm="quiet" aria-label="通知聲音">${quietLabel(mode)}</button><button type="button" class="pm-ghost" data-pm="close">收起</button></span></header>`+(view.name==='list'?listHtml(c):useHub?homeHtml(c,k):`<button type="button" class="pm-row pm-hub" data-pm="hub"><span class="pm-ini">🔔</span><span class="pm-txt"><b>訊息中心</b><small>系統通知、點歌與許願動態</small></span>${pill(k.system)}</button>`+homeHtml({...c,legacy:true},k).replace(/<button type="button" class="pm-row" data-pm="cat"[\s\S]*?<\/button>/g,''));
 }
 async function showCategory(cat){view={name:'list',cat};unsub||=hub().subscribe(()=>{if(!panel.hidden&&view.name==='list')render();});render();try{await hub().show(cat);}catch(e){toast(e.message||'讀取失敗');}render();}
 function open(){view={name:'home'};render();const r=fab.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;if(r.left+r.width/2<w/2){panel.style.left='12px';panel.style.right='auto';}else{panel.style.right='12px';panel.style.left='auto';}if(r.top>h/2){panel.style.bottom=(h-r.top+10)+'px';panel.style.top='auto';}else{panel.style.top=(r.bottom+10)+'px';panel.style.bottom='auto';}panel.hidden=false;fab.classList.add('pm-on');}
 function close(){panel.hidden=true;fab.classList.remove('pm-on');closeMenu();if(view.name==='list')hub()?.cancel?.();view={name:'home'};}
 function toggle(){panel.hidden?open():close();}
 function closeMenu(){menu?.remove();menu=null;}
 async function setQuiet(mode){try{const p=withQuietMode(notifications.currentPrefs(),mode);await notifications.savePrefs(p);toast(mode==='all'?'已全部靜音':mode==='dm'?'私訊已靜音，點歌通知照常':'通知已全部開啟');render();}catch(e){toast(e.message||'設定失敗');}}
 async function jump(){const v=hub().state(),max=Math.max(1,Math.ceil((v.total||0)/50)),input=panel.querySelector('[data-pm-page]'),n=Math.floor(Number(input?.value));if(!Number.isFinite(n)||n<1||n>max){toast('請輸入 1～'+max+' 的頁碼');return;}if(n-1!==v.page)await hub().page(n-1);}
 async function onPanel(e){const b=e.target.closest('[data-pm]');if(!b)return;const a=b.dataset.pm;
  if(a==='close')return close();
  if(a==='center'){close();return openCenter();}
  if(a==='hub'){close();return openHub();}
  if(a==='cat')return showCategory(b.dataset.cat);
  if(a==='back'){hub()?.cancel?.();view={name:'home'};return render();}
  if(a==='settings'){close();return hub()?.openSettings?.();}
  try{const h=hub(),v=h?.state?.();
   if(a==='view'){close();await h.view(b.dataset.id);return;}
   if(a==='read'){await h.mark([b.dataset.id]);return;}
   if(a==='readpage'){const ids=v.rows.filter(n=>!n.read_at).map(n=>n.id);if(ids.length)await h.mark(ids);return;}
   if(a==='prev'){await h.page(Math.max(0,v.page-1));return;}
   if(a==='next'){await h.page(v.page+1);return;}
   if(a==='jump'){await jump();return;}
  }catch(err){toast(err.message||'操作失敗');}
  if(a==='chat'){close();return openChat();}
  if(a==='board'){close();return openBoard();}
  if(a==='quiet'){if(menu)return closeMenu();const mode=quietModeOf(notifications?.currentPrefs?.());menu=document.createElement('div');menu.className='pm-menu';
   menu.innerHTML=[['dm','🔕','私訊靜音','私訊不響、不推播；點歌通知照常'],['all','🔇','全部靜音','所有通知都先不響'],['on','🔔','全部開啟','']].map(([k,i,t,s])=>`<button type="button" data-q="${k}" class="${mode===k?'on':''}">${i}<span>${t}${s?`<small>${s}</small>`:''}</span>${mode===k?'<i>✓</i>':''}</button>`).join('');
   panel.append(menu);menu.addEventListener('click',ev=>{const q=ev.target.closest('[data-q]');if(q){closeMenu();setQuiet(q.dataset.q);}});}
 }
 function sync(){if(!signedIn()){if(fab){fab.hidden=true;close();}return;}mount();fab.hidden=false;const n=unread(),em=fab.querySelector('em');fab.classList.toggle('pm-idle',!n);em.hidden=!n;em.textContent=n>99?'99+':String(n);if(!panel.hidden&&view.name==='home')render();}
 setInterval(sync,4000);
 notifications?.hub?.setOpener?.(()=>{if(!signedIn())return openHub();mount();fab.hidden=false;if(panel.hidden)open();});
 return {sync,open,close};
}
