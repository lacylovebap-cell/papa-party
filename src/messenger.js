// 右下角浮動訊息泡泡：可拖曳、未讀紅點、私訊／留言板入口、玩家中心直通、一鍵靜音。
// 未讀數與鈴鐺共用 notifications.badges()（同一份伺服器分類計數），不另外輪詢（0 額外流量）。
const KEY='pa-messenger-pos';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function quietModeOf(p){if(p?.muteAll)return 'all';const m=p?.types?.message;return m&&m.push===false&&m.sound===false&&m.popup===false?'dm':'on';}
export function withQuietMode(p,mode){const next=JSON.parse(JSON.stringify(p||{}));next.types||={};const msg={...(next.types.message||{})};
 if(mode==='all'){next.muteAll=true;}
 else{next.muteAll=false;if(mode==='dm')Object.assign(msg,{push:false,sound:false,popup:false});else Object.assign(msg,{push:true,sound:true,popup:true});}
 next.types.message=msg;return next;}
export function createMessenger({document,window=globalThis,context,notifications,openChat,openBoard,openCenter,openHub=()=>notifications?.openCenter?.(),toast=()=>{},birthdays=()=>'',pinned=()=>'',onOpen=()=>{},dmRooms=()=>'',openZodiac=null,openGames=null}){
 let fab,panel,menu,dragging=null,moved=false,funOpen=false;
 const signedIn=()=>{const c=context();return !c.demo&&(c.manager||c.playerId);};
 function counts(){return notifications?.badges?.()||{system:0,message:0,board:0,total:0};}
 function unread(){return counts().total;}
 const pill=n=>n?`<em class="pm-badge">${n>99?'99+':n}</em>`:'<i>›</i>';
 function mount(){
  if(fab)return;
  const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./messenger.css?v=12.24-DM.3',import.meta.url).href;document.head.append(css);
  fab=document.createElement('button');fab.type='button';fab.className='pm-fab';fab.setAttribute('aria-label','訊息');fab.innerHTML='<span aria-hidden="true">💬</span><em hidden></em>';document.body.append(fab);
  panel=document.createElement('section');panel.className='pm-panel';panel.hidden=true;panel.setAttribute('aria-label','訊息');document.body.append(panel);
  try{const p=JSON.parse(localStorage.getItem(KEY)||'null');if(p)place(p.x,p.y);}catch{}
  fab.addEventListener('pointerdown',e=>{dragging={dx:e.clientX-fab.getBoundingClientRect().left,dy:e.clientY-fab.getBoundingClientRect().top,sx:e.clientX,sy:e.clientY};moved=false;fab.setPointerCapture(e.pointerId);});
  fab.addEventListener('pointermove',e=>{if(!dragging)return;if(Math.hypot(e.clientX-dragging.sx,e.clientY-dragging.sy)>6)moved=true;if(moved){fab.classList.add('pm-dragging');place(e.clientX-dragging.dx,e.clientY-dragging.dy);if(!panel.hidden)placePanel();}});
  fab.addEventListener('pointerup',()=>{if(!dragging)return;dragging=null;fab.classList.remove('pm-dragging');if(moved){snap();if(!panel.hidden)placePanel();return;}toggle();});
  panel.addEventListener('click',onPanel);
  panel.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches?.('[data-pm-page]')){e.preventDefault();jump().catch(err=>toast(err.message||'跳頁失敗'));}});
  // 鈴鐺點擊時按鈕會因未讀數更新被換掉，改用事件當下的路徑判斷是否點到鈴鐺
  document.addEventListener('click',e=>{const path=e.composedPath();if(path.includes(panel)||path.includes(fab)||path.some(el=>el?.matches?.('[data-notice="open"]')))return;closeMenu();if(!panel.hidden)close();});
  window.addEventListener('resize',()=>{snap(true);if(!panel.hidden)placePanel();});
 }
 function place(x,y){const w=window.innerWidth,h=window.innerHeight,s=56;x=Math.max(8,Math.min(w-s-8,x));y=Math.max(70,Math.min(h-s-8,y));fab.style.left=x+'px';fab.style.top=y+'px';fab.style.right='auto';fab.style.bottom='auto';}
 function snap(keepSide){const r=fab.getBoundingClientRect(),w=window.innerWidth;const left=keepSide?(r.left+r.width/2<w/2):(r.left+r.width/2<w/2);place(left?12:w-56-12,r.top);try{localStorage.setItem(KEY,JSON.stringify({x:parseFloat(fab.style.left),y:parseFloat(fab.style.top)}));}catch{}}
 const speaker=m=>m==='all'?'🔇':m==='dm'?'🔕':'🔊';
 function quietLabel(m){return m==='all'?'🔇':m==='dm'?'🔕':'🔔';}
 // 泡泡就是訊息中心（參考怕怕提供的設計稿）：上方圓形分類列、下方通知列，點一列就打開。
 // 資料、未讀、已讀、權限全部走 notifications.hub（與鈴鐺同一個訊息中心），不另建資料來源。
 const TABS=()=>[['all','🔔','全部'],['message','✉️','私訊'],['board','💬','留言'],['activity','🎤','動態'],['wish','💗','許願']];
 const ICON={system:'⭐',activity:'🎤',catalog:'🎵',message:'✉️',board:'💬',wish:'💗'},LABEL={system:'動態',activity:'動態',catalog:'共同曲庫',message:'私訊',board:'留言',wish:'許願池'};
 let tab='all',unsub=null;
 const hub=()=>notifications?.hub,useHub=()=>!!hub()?.enabled?.();
 const ago=t=>{const d=(Date.now()-Date.parse(t))/1000;if(!Number.isFinite(d))return '';if(d<60)return '剛剛';if(d<3600)return Math.floor(d/60)+' 分鐘前';if(d<86400)return Math.floor(d/3600)+' 小時前';if(d<86400*7)return Math.floor(d/86400)+' 天前';try{return new Date(t).toLocaleDateString('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric'});}catch{return '';}};
 // 通知內文開頭若是「主播名 | 」或「主播名｜」就去掉（下方已顯示主播名）
 const stripName=n=>{const b=String(n.body||''),name=String(n.streamer_name||'');if(!name)return b;const m=b.match(/^(.+?)\s*[|｜]\s*/);return m&&m[1].trim()===name?b.slice(m[0].length):b;};
 const num=n=>n>99?'99+':String(n);
 function tabsHtml(c,k){const by=k.byCategory||{};return `<nav class="pm-tabs" role="tablist" aria-label="訊息分類">${TABS(c).map(([id,ico,label])=>{const n=id==='all'?k.total:Number(by[id])||0;return `<button type="button" role="tab" class="pm-tab${tab===id?' on':''}" data-pm="tab" data-tab="${id}" aria-selected="${tab===id}"><span class="pm-tab-ico">${ico}${n?`<em>${num(n)}</em>`:''}</span><span class="pm-tab-label">${label}</span></button>`;}).join('')}</nav>`;}
 function rowsHtml(c){const h=hub(),v=h.state(),busy=v.loading||v.writeBusy;
  const dmList=tab==='message'&&!c.manager?(()=>{try{return dmRooms();}catch{return '';}})():'';
  const convo=dmList?dmList:tab==='message'?`<button type="button" class="pm-item pm-open" data-pm="chat"><span class="pm-ico">✉️</span><span class="pm-body"><b>${c.manager?'開啟玩家私訊':'和'+esc(c.streamerName||'主播')+'私訊'}</b><small>${c.manager?'查看所有玩家的對話':'有問題、想說的話都可以傳給主播'}</small></span><i class="pm-go">›</i></button>`:tab==='board'?`<button type="button" class="pm-item pm-open" data-pm="board"><span class="pm-ico">💬</span><span class="pm-body"><b>開啟留言板</b><small>${esc(c.streamerName||'主播')}台與全站的公開留言</small></span><i class="pm-go">›</i></button>`:'';
  const bday=tab==='all'&&c.manager?(()=>{const b=birthdays();return b?`<div class="pm-bday"><b>🎂 最近要生日的玩家</b><ul>${b}</ul></div>`:'';})():'';
  const me=tab==='all'&&!c.manager?`<button type="button" class="pm-item pm-open" data-pm="center"><span class="pm-ico">👤</span><span class="pm-body"><b>玩家中心</b><small>存歌・點歌紀錄・勳章</small></span><i class="pm-go">›</i></button>`:'';
  const list=v.rows.map(n=>{const cat=n.category||tab;return `<button type="button" class="pm-item${n.read_at?'':' unread'}" data-pm="item" data-id="${esc(n.id)}" ${busy?'disabled':''}><span class="pm-ico pm-ico-${esc(cat)}">${ICON[cat]||'🔔'}</span><span class="pm-body"><b>${esc(stripName(n))}</b><small>${esc(LABEL[cat]||'通知')}${n.streamer_name?' · '+esc(n.streamer_name):''} · ${esc(ago(n.created_at))}</small></span>${n.read_at?'':'<i class="pm-dot" aria-label="未讀"></i>'}<i class="pm-go">›</i></button>`;}).join('');
  const zd=tab==='activity'&&openZodiac&&!c.demo?funHtml(c):'';
  const empty=!v.rows.length&&!v.loading&&!v.error?'<p class="pm-empty">目前沒有通知 ♡</p>':'';
  const pin=tab==='all'?(()=>{try{return pinned();}catch{return '';}})():'';
  return `<div class="pm-list" aria-live="polite">${pin}${zd}${convo}${me}${bday}${v.loading&&!v.rows.length?'<p class="pm-empty">讀取中…</p>':''}${v.error?`<p class="pm-err">${esc(v.error)}</p>`:''}${list}${empty}</div>`;}
 function pagerHtml(){const v=hub().state(),max=Math.max(1,Math.ceil((v.total||0)/50)),busy=v.loading||v.writeBusy;if(max<=1)return '';
  return `<div class="pm-more">${v.page+1<max?`<button type="button" class="pm-more-btn" data-pm="next" ${busy?'disabled':''}>查看更多消息 ›</button>`:'<span class="pm-more-end">已經是最後一頁</span>'}<div class="pm-pager">${v.page?`<button type="button" data-pm="prev" ${busy?'disabled':''} aria-label="上一頁">‹</button>`:''}<label>第<input type="number" data-pm-page min="1" max="${max}" value="${v.page+1}" ${busy?'disabled':''} aria-label="頁碼">/ ${max} 頁</label><button type="button" data-pm="jump" ${busy?'disabled':''}>跳頁</button></div></div>`;}
 // 12.25-GAME.1 「娛樂」：有小遊戲時點開選星座運勢或小遊戲；沒有小遊戲的廳維持原本一列星座運勢。
 function funHtml(c){
  const zodiac=`<button type="button" class="pm-item pm-open pm-zodiac" data-pm="zodiac"><span class="pm-ico">🔮</span><span class="pm-body"><b>查看每日星座運勢</b><small>${c.manager?'十二星座運勢 × 音樂指南':'今天的運勢 × 專屬抽歌'}</small></span><i class="pm-go">›</i></button>`;
  if(!openGames||c.games===false)return zodiac;
  return `<button type="button" class="pm-item pm-open pm-zodiac" data-pm="fun" aria-expanded="${funOpen}"><span class="pm-ico">🎠</span><span class="pm-body"><b>娛樂</b><small>星座運勢・小遊戲</small></span><i class="pm-go">${funOpen?'⌄':'›'}</i></button>${funOpen?zodiac+`<button type="button" class="pm-item pm-open pm-zodiac" data-pm="games"><span class="pm-ico">🐾</span><span class="pm-body"><b>小遊戲</b><small>歌歌躲貓貓・猜歌賺小魚</small></span><i class="pm-go">›</i></button>`:''}`;
 }
 let lastHtml='';function setPanel(html){if(html===lastHtml&&panel.childElementCount)return;lastHtml=html;const keep=panel.querySelector('.pm-list')?.scrollTop||0,menuOpen=menu&&panel.contains(menu);panel.innerHTML=html;if(menuOpen)panel.append(menu);const list=panel.querySelector('.pm-list');if(list)list.scrollTop=keep;}
 function render(){
  const c=context(),k=counts();
  if(!useHub()){panel.innerHTML=`<header class="pm-head"><b>✨ 訊息中心</b><span class="pm-tools"><button type="button" class="pm-x" data-pm="close" aria-label="關閉">✕</button></span></header><div class="pm-list"><button type="button" class="pm-item pm-open" data-pm="hub"><span class="pm-ico">🔔</span><span class="pm-body"><b>系統通知</b><small>點歌、許願與管理事件</small></span><i class="pm-go">›</i></button><button type="button" class="pm-item pm-open" data-pm="chat"><span class="pm-ico">✉️</span><span class="pm-body"><b>私訊</b></span><i class="pm-go">›</i></button><button type="button" class="pm-item pm-open" data-pm="board"><span class="pm-ico">💬</span><span class="pm-body"><b>留言板</b></span><i class="pm-go">›</i></button>${openZodiac&&!c.demo?funHtml(c):''}</div>`;return;}
  const v=hub().state(),busy=v.loading||v.writeBusy,here=tab==='all'?k.total:Number(k.byCategory?.[tab])||0,pageUnread=v.rows.some(n=>!n.read_at);
  // 「全部」只能本頁已讀（不整批清除私訊等提醒）；單一分類可整類已讀
  const readBtn=tab==='all'?(pageUnread?`<button type="button" class="pm-readall" data-pm="readpage" ${busy?'disabled':''}>本頁已讀</button>`:''):(here?`<button type="button" class="pm-readall" data-pm="readall" ${busy?'disabled':''}>全部已讀</button>`:'');
  setPanel(`<header class="pm-head"><b><span class="pm-spark" aria-hidden="true">✦</span>訊息中心</b><span class="pm-tools">${readBtn}<button type="button" class="pm-icon" data-pm="more" aria-label="通知聲音與設定">${speaker(quietModeOf(notifications?.currentPrefs?.()))}</button><button type="button" class="pm-x" data-pm="close" aria-label="關閉">✕</button></span></header>${tabsHtml(c,k)}${rowsHtml(c)}${pagerHtml()}`);
 }
 async function showTab(id){if(tab!==id)panel.querySelector('.pm-list')?.scrollTo?.(0,0);tab=id;unsub||=hub().subscribe(()=>{if(!panel.hidden&&!panel.contains(document.activeElement?.matches?.('[data-pm-page]')?document.activeElement:null))render();});render();try{await hub().show(id);}catch(e){toast(e.message||'讀取失敗');}render();panel.querySelector('.pm-tab.on')?.scrollIntoView?.({block:'nearest',inline:'nearest'});}
 function placePanel(){const r=fab.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;if(r.left+r.width/2<w/2){panel.style.left='12px';panel.style.right='auto';}else{panel.style.right='12px';panel.style.left='auto';}const above=r.top>h/2,room=Math.min(480,Math.round(h*0.6),above?r.top-10-64:h-r.bottom-10-12);panel.style.removeProperty('max-height');if(room<320){panel.style.top='64px';panel.style.bottom='auto';panel.style.setProperty('max-height',Math.min(480,h-76)+'px','important');}else if(above){panel.style.bottom=(h-r.top+10)+'px';panel.style.top='auto';panel.style.setProperty('max-height',room+'px','important');}else{panel.style.top=(r.bottom+10)+'px';panel.style.bottom='auto';panel.style.setProperty('max-height',room+'px','important');}}
 function open(){try{onOpen();}catch{}placePanel();panel.hidden=false;fab.classList.add('pm-on');if(useHub())showTab('all');else render();}
 function close(){panel.hidden=true;fab.classList.remove('pm-on');closeMenu();if(useHub())hub()?.cancel?.();}
 function toggle(){panel.hidden?open():close();}
 function closeMenu(){menu?.remove();menu=null;}
 async function setQuiet(mode){try{const p=withQuietMode(notifications.currentPrefs(),mode);await notifications.savePrefs(p);toast(mode==='all'?'已全部靜音':mode==='dm'?'私訊已靜音，點歌通知照常':'通知已全部開啟');render();}catch(e){toast(e.message||'設定失敗');}}
 async function jump(){const v=hub().state(),max=Math.max(1,Math.ceil((v.total||0)/50)),input=panel.querySelector('[data-pm-page]'),n=Math.floor(Number(input?.value));if(!Number.isFinite(n)||n<1||n>max){toast('請輸入 1～'+max+' 的頁碼');return;}if(n-1!==v.page)await hub().page(n-1);}
 function moreMenu(){if(menu)return closeMenu();const mode=quietModeOf(notifications?.currentPrefs?.());menu=document.createElement('div');menu.className='pm-menu';
  menu.innerHTML=[['dm','🔕','私訊靜音','私訊不響、不推播；點歌通知照常'],['all','🔇','全部靜音','所有通知都先不響'],['on','🔔','全部開啟','']].map(([k,i,t,s])=>`<button type="button" data-q="${k}" class="${mode===k?'on':''}">${i}<span>${t}${s?`<small>${s}</small>`:''}</span>${mode===k?'<i>✓</i>':''}</button>`).join('')+'<button type="button" data-q="settings">⚙️<span>通知設定<small>推播、音效與顯示</small></span></button>';
  panel.append(menu);menu.addEventListener('click',ev=>{const q=ev.target.closest('[data-q]');if(!q)return;closeMenu();if(q.dataset.q==='settings'){close();hub()?.openSettings?.();}else setQuiet(q.dataset.q);});}
 async function onPanel(e){const b=e.target.closest('[data-pm]');if(!b)return;const a=b.dataset.pm;
  if(a==='close')return close();
  if(a==='more')return moreMenu();
  if(a==='center'){close();return openCenter();}
  if(a==='zodiac'){close();return openZodiac?.();}
  if(a==='games'){close();return openGames?.();}
  if(a==='fun'){funOpen=!funOpen;return render();}
  if(a==='hub'){close();return openHub();}
  if(a==='chat'){close();return openChat();}
  if(a==='board'){close();return openBoard();}
  if(a==='tab')return showTab(b.dataset.tab);
  try{const h=hub(),v=h?.state?.();
   if(a==='item'){const n=v.rows.find(x=>x.id===b.dataset.id);if(!n)return;if(!n.read_at)await h.mark([n.id]);if(h.canView(n)){close();await h.view(n.id);}return;}
   if(a==='readpage'){const ids=v.rows.filter(n=>!n.read_at).map(n=>n.id);if(ids.length)await h.mark(ids);return;}
   if(a==='readall'){if(tab!=='all')await h.readAll();return;}
   if(a==='prev'){await h.page(Math.max(0,v.page-1));return;}
   if(a==='next'){await h.page(v.page+1);panel.querySelector('.pm-list')?.scrollTo?.(0,0);return;}
   if(a==='jump'){await jump();return;}
  }catch(err){toast(err.message||'操作失敗');}
 }
 function sync(){if(!signedIn()){if(fab){fab.hidden=true;close();}return;}mount();fab.hidden=false;const n=unread(),em=fab.querySelector('em');fab.classList.toggle('pm-idle',!n);em.hidden=!n;em.textContent=n>99?'99+':String(n);if(!panel.hidden&&!(document.activeElement?.matches?.('[data-pm-page]')))render();}
 setInterval(sync,4000);
 notifications?.hub?.setOpener?.(()=>{if(!signedIn())return openHub();mount();fab.hidden=false;if(panel.hidden)open();});
 return {sync,open,close,refresh(){if(panel&&!panel.hidden)render();}};
}
