import {attachEmojiPanel} from './emoji-panel.js?v=12.05-CHAT.5';
import {STICKERS,stickerToken,stickerFromBody} from './stickers.js?v=12.05-STICKER.1';
import {installImeSubmitGuard} from './search-ime.js';
import {prepareFiles,uploadAll,mediaHtml,trayHtml,revokeSel} from './chat-media.js?v=12.05-MEDIA.1';
import {communicationIdentity} from './communication-context.js?v=10.19-WEB.1';
import {communicationTarget} from './communication-target.js?v=10.19-WEB.1';
export function createChat({api,context,toast,onRead,realtimeAvailable=()=>false,pushHint=()=>'',broadcasts=false,onBack=null,onCasts=null}){
 const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const dialog=document.createElement('dialog');dialog.id='chat-dialog';dialog.className='chat-dialog';document.body.append(dialog);
 let peer=null,manager=false,identity='',generation=0,page=0,oldest=null,loading=null,sending=false,pending=null,lastRead=0,lastSyncAt=0,anchor=null;
 let messages=new Map(),latest=null,recipientRead=0,hasOlder=false;
 // 12.05-MEDIA.1 附件（尚未送出的選檔）、上傳中的取消控制、正在回覆的訊息、置頂（每 60 秒更新一次）。
 let attach=null,uploadCtl=null,uploadProgress=null,replyTo=null,pins=[],pinsAt=0;
 const active=()=>dialog.open&&identity===key(),key=()=>{const c=context();return communicationIdentity(c,[c.streamer,c.manager?(c.role||'manager'):c.playerId,c.accountId||'',c.deviceSessionId||'',c.demo].join(':'));};
 const call=b=>api({...b,management:manager});
 const error=e=>{const el=dialog.querySelector('[data-chat-error]');if(el)el.textContent=e.message||String(e);};
 function shell(title,body){dialog.innerHTML=`<div class="dialog-head">${onBack?'<button type="button" class="chat-back" data-chat="back" aria-label="回到訊息泡泡">‹</button>':''}<h2>${h(title)}</h2><button data-chat="close" aria-label="關閉私訊">✕</button></div><div class="dialog-body">${body}<p class="error" data-chat-error role="status"></p></div>`;if(!dialog.open)dialog.showModal();}
 async function inbox(){peer=null;generation++;lastSyncAt=0;shell('💬 '+context().streamerName+'的私訊',`<form data-chat-search><label>找玩家開啟對話<input name="query" placeholder="玩家名稱或 ID" maxlength="80" required></label><button type="submit">搜尋玩家</button></form><div data-chat-peers></div><div class="chat-filters"><button type="button" data-chat="filter" data-f="all" aria-pressed="${inboxFilter!=='unread'}">全部</button><button type="button" data-chat="filter" data-f="unread" aria-pressed="${inboxFilter==='unread'}">未讀</button>${onCasts?'<button type="button" data-chat="casts">📢 群發紀錄</button>':''}</div><div data-chat-threads>載入對話中…</div><div class="pagination chat-pager" data-chat-pager ${page===0?'hidden':''}><button type="button" class="tiny" data-chat="prev" ${page===0?'disabled':''}>上一頁</button><label class="page-jump">第 <input type="number" data-chat-page min="1" ${inboxPages?'max="'+inboxPages+'"':''} value="${page+1}" inputmode="numeric" enterkeyhint="go" aria-label="輸入頁碼"> 頁<span data-chat-pages>${inboxPages?' / 共 '+inboxPages+' 頁':''}</span></label><button type="button" class="tiny" data-chat="jump">跳頁</button><button type="button" class="tiny" data-chat="next" hidden>下一頁</button></div>`);await refresh();}
 // 12.24-DM.3 私訊列表跳頁：輸入頁碼按「跳頁」或 Enter；知道總頁數就限制在合法範圍，篩選（全部／未讀）照舊。
 async function jumpToPage(raw){const n=Math.floor(Number(raw));if(!Number.isFinite(n)||n<1){const i=dialog.querySelector('[data-chat-page]');if(i)i.value=String(page+1);return;}const next=Math.min(n,inboxPages||n)-1;if(next===page){const i=dialog.querySelector('[data-chat-page]');if(i)i.value=String(page+1);return;}page=next;await inbox();}
 async function thread(playerId,target=null){peer=playerId;anchor=target;generation++;revokeSel(attach);attach=null;uploadCtl?.abort();uploadCtl=null;uploadProgress=null;replyTo=null;pins=[];pinsAt=0;casts=[];lastSyncAt=0;oldest=null;lastRead=0;pending=null;messages=new Map();latest=null;recipientRead=0;hasOlder=false;shell(manager?'💬 玩家私訊':'💬 與'+context().streamerName+'私訊',`<div class="chat-top">${manager?'<button type="button" class="chat-pill" data-chat="inbox">‹ 對話列表</button>':''}<div class="chat-tools" data-chat-tools></div></div>${manager?'':pushHint()}<div class="chat-pins" data-chat-pins hidden></div><button data-chat="older" hidden>載入較早訊息</button><div class="chat-messages" data-chat-messages aria-label="對話紀錄" aria-live="polite">載入中…</div><div class="chat-replybar" data-chat-replybar hidden></div><div class="chat-tray" data-chat-tray hidden></div><form data-chat-compose class="chat-compose"><button type="button" class="chat-attach" data-chat="attach" aria-label="傳圖片或影片">📎</button><input type="file" data-chat-file accept="image/*,video/*" multiple hidden><textarea name="body" placeholder="輸入訊息…" maxlength="2000" rows="1" aria-label="訊息"></textarea><button class="primary chat-send" type="submit" aria-label="送出訊息">➤</button></form>`);blockMode=null;confirmBlock=false;renderTools();{const f=dialog.querySelector('[data-chat-compose]');attachEmojiPanel(f,f?.querySelector('textarea'),{stickers:STICKERS,onSticker:st=>sendSticker(stickerToken(st))});}if(broadcasts)loadCasts(playerId,generation);await refresh();if(anchor)await revealAnchor(generation);}
 // 往回載入直到看得到通知裡那則（最多 20 頁），捲到中間並標示；找不到就提示，聊天照常可用。
 async function revealAnchor(g){for(let i=0,pages=0;i<80&&pages<20&&g===generation&&active();i++){if(messages.has(anchor.seq)||!hasOlder||oldest===null||oldest<=anchor.seq)break;if(loading){await new Promise(r=>setTimeout(r,250));continue;}pages++;await refresh(true);}
  if(g!==generation||!active())return;const row=messages.get(anchor.seq);const el=row&&row.id===anchor.messageId?dialog.querySelector('[data-chat-seq="'+anchor.seq+'"]'):null;
  if(el){el.scrollIntoView({block:'center'});}else error(Error('原訊息目前無法查看，已為你打開最新對話。'));}
 // 群發卡片只是顯示時依時間插進對話，不參與 seq、分頁或已讀。
 let casts=[];
 function castHtml(c){let host='';try{host=c.link?new URL(c.link).hostname:'';}catch{}return `<article class="chat-bubble chat-cast">${c.show_tag===false?'':'<span class="chat-cast-tag">📢 系統群發</span>'}<p>${h(c.body)}</p>${c.link?`<a class="chat-cast-link" href="${h(c.link)}" target="_blank" rel="noopener noreferrer">🔗 ${h(host||c.link)}</a>`:''}<small class="chat-meta">${h(new Date(c.sent_at).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}))}</small></article>`;}
 function rowsHtml(rows,recipientRead){const first=rows.length?Date.parse(rows[0].created_at):Infinity;const items=rows.map(m=>({t:Date.parse(m.created_at),html:messageHtml([m],recipientRead)})).concat(casts.filter(c=>!hasOlder||Date.parse(c.sent_at)>=first).map(c=>({t:Date.parse(c.sent_at),html:castHtml(c)})));items.sort((a,b)=>a.t-b.t);return items.map(x=>x.html).join('');}
 async function loadCasts(p,g){try{const r=await call({op:'bcThread',playerId:p});if(g!==generation||!active())return;casts=r.rows||[];if(!casts.length)return;const box=dialog.querySelector('[data-chat-messages]');if(!box)return;const nearBottom=box.scrollHeight-box.scrollTop-box.clientHeight<80;const rows=[...messages.entries()].sort((a,b)=>a[0]-b[0]).map(([,row])=>row);box.innerHTML=rowsHtml(rows,recipientRead);if(nearBottom)box.scrollTop=box.scrollHeight;}catch{}}
 function messageHtml(rows,recipientRead){return rows.map(m=>`<article class="chat-bubble ${m.sender_side===(manager?'manager':'player')?'own':''}${stickerFromBody(m.body)?' chat-sticker-bubble':''}${anchor&&m.id===anchor.messageId&&m.seq===anchor.seq?' notification-target':''}" data-chat-seq="${m.seq}"><small class="chat-meta">${pins.some(x=>Number(x.seq)===Number(m.seq))?'📌 ':''}${m.sender_side==='player'?'玩家':h(context().streamerName)+'管理'} · ${h(new Date(m.created_at).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}))}</small>${m.reply?`<button type="button" class="chat-quote" data-chat-jump="${h(m.reply.seq)}"><b>↩ ${m.reply.side==='player'?'玩家':h(context().streamerName)}</b><span>${h(String(m.reply.preview||'').replace(/^\[貼圖:([^\]\n]{1,10})\]$/,'貼圖「$1」'))}</span></button>`:''}${mediaHtml(m.media)}${(st=>st?`<img class="chat-sticker" src="${h(st.url)}" alt="${h('貼圖：'+st.name)}" loading="lazy" decoding="async">`:m.media?.length&&/^\[(圖片|影片)\]$/.test(m.body)?'':`<p>${h(m.body)}</p>`)(stickerFromBody(m.body))}${m.sender_side===(manager?'manager':'player')?`<small class="chat-receipt">${m.seq<=recipientRead?'已讀':'已送出'}</small>`:''}</article>`).join('');}
 async function refresh(older=false){if(!active()||loading?.generation===generation||document.hidden)return;const job={generation},g=generation,p=peer;loading=job;try{
  if(p){
   // 12.05-CHAT.1 從通知點進來也直接是最新對話、可以馬上回覆；被點的那則由 revealAnchor 往回載入並標示。
   // The cursor advances only after each ascending page arrives, never from a
   // send response. A burst of messages therefore cannot skip an unseen page.
   for(let batch=0;batch<10;batch++){
    const initial=latest===null,cursor=latest;
    const wantPins=!older&&(initial||Date.now()-pinsAt>60000);const result=await call({op:'chatMessages',playerId:p,...(older&&oldest?{before:oldest}:initial?{}:{after:latest}),...(wantPins?{withPins:true}:{})});if(g!==generation||!active())return;
    if(Array.isArray(result.pins)){const changed=JSON.stringify(result.pins)!==JSON.stringify(pins);pins=result.pins;pinsAt=Date.now();renderPins();if(changed&&!initial){const b2=dialog.querySelector('[data-chat-messages]');const rs=[...messages.entries()].sort((a,b)=>a[0]-b[0]).map(([,row])=>row);if(b2&&rs.length)b2.innerHTML=rowsHtml(rs,recipientRead);}}
    dialog.querySelector('h2').textContent='💬 '+(manager?result.playerName:'與'+result.streamerName+'私訊');
    const box=dialog.querySelector('[data-chat-messages]'),nearBottom=box.scrollHeight-box.scrollTop-box.clientHeight<80,height=box.scrollHeight;
    for(const row of result.rows){const seq=Number(row.seq);if(Number.isSafeInteger(seq)&&seq>0)messages.set(seq,row);}
    if(initial&&result.blockMode!==undefined){blockMode=result.blockMode||null;renderTools();}
    const previousReceipt=recipientRead;recipientRead=Math.max(recipientRead,Number(result.recipientRead)||0);
    const rows=[...messages.entries()].sort((a,b)=>a[0]-b[0]).map(([,row])=>row);
    if(initial||result.rows.length||recipientRead!==previousReceipt)box.innerHTML=rowsHtml(rows,recipientRead)||'<p class="empty">還沒有訊息，打聲招呼吧 ♡</p>';
    oldest=rows.length?Number(rows[0].seq):null;
    if(older)box.scrollTop+=box.scrollHeight-height;else if(nearBottom)box.scrollTop=box.scrollHeight;
    if(older||initial)hasOlder=result.hasMore;
    dialog.querySelector('[data-chat="older"]').hidden=!hasOlder;
    if(!older)latest=Math.max(latest||0,...result.rows.map(row=>Number(row.seq)).filter(Number.isSafeInteger));
    if(older||initial||!result.hasMore||latest<=cursor||document.hidden)break;
   }
   const through=latest;if(!older&&through&&through>lastRead&&!document.hidden){await call({op:'chatRead',playerId:p,through});if(g!==generation||!active())return;lastRead=through;onRead?.();}
  }else if(manager){const result=await call({op:'chatInbox',page});if(g!==generation||!active())return;inboxRows=result.rows;dialog.querySelector('[data-chat-threads]').innerHTML=(result.rows.some(r=>Number(r.unread)>0)?'<button type="button" class="tiny" data-chat="readall">✓ 全部標為已讀</button>':'')+result.rows.filter(r=>inboxFilter!=='unread'||Number(r.unread)>0).map(r=>`<button class="chat-thread" data-chat="thread" data-player="${h(r.player_id)}"><b>${h(r.player_name)} ${r.unread?`<span class="notice-count">${r.unread}</span>`:''}</b><span>${h(String(r.body||'').replace(/^\[貼圖:([^\]\n]{1,10})\]$/,'傳了貼圖「$1」'))}</span><small>${h(new Date(r.created_at).toLocaleString('zh-TW'))}</small></button>`).join('')||'<p class="empty">還沒有對話，可搜尋玩家開始私訊。</p>';if(!result.rows.length&&page>0){page=Number.isSafeInteger(result.pages)?Math.max(0,result.pages-1):0;return inbox();}
   if(Number.isSafeInteger(result.pages))inboxPages=result.pages;const many=page>0||result.hasMore||inboxPages>1,pager=dialog.querySelector('[data-chat-pager]');
   if(pager){pager.hidden=!many;const i=pager.querySelector('[data-chat-page]');if(i){i.value=String(page+1);if(inboxPages)i.max=String(inboxPages);}const t=pager.querySelector('[data-chat-pages]');if(t)t.textContent=inboxPages?' / 共 '+inboxPages+' 頁':'';pager.querySelector('[data-chat="prev"]').disabled=page===0;pager.querySelector('[data-chat="next"]').hidden=!result.hasMore;}}
  if(g===generation&&active())lastSyncAt=Date.now();
 }catch(e){if(g===generation&&active())error(e);}finally{if(loading===job)loading=null;}}
 // 靜音／封鎖（雙方對等，各管各的）：靜音＝訊息照收但不通知；封鎖＝雙方都不能再傳，解除即恢復。只在開啟對話時查一次。
 let blockMode=null,confirmBlock=false,inboxRows=[],inboxFilter='all',inboxPages=0;
 function renderTools(){const box=dialog.querySelector('[data-chat-tools]');if(!box)return;
  const form=dialog.querySelector('[data-chat-compose]');if(form)form.querySelectorAll('textarea,button[type="submit"],.chat-attach').forEach(el=>{el.disabled=blockMode==='block';});
  const note=blockMode==='block'?'🚫 已封鎖此對話，解除後才能傳訊':blockMode==='mute'?'🔕 已靜音：訊息照收，不再通知你':'';
  box.innerHTML=`${note?'<small class="subtle">'+note+'</small>':''}<span class="chat-tool-btns">${blockMode==='mute'?'<button type="button" class="tiny" data-chat="unmute">取消靜音</button>':blockMode===null?'<button type="button" class="tiny" data-chat="mute">🔕 靜音</button>':''}${blockMode==='block'?'<button type="button" class="tiny" data-chat="unblock">解除封鎖</button>':'<button type="button" class="tiny" data-chat="block">'+(confirmBlock?'再按一次確認封鎖':'🚫 封鎖')+'</button>'}</span>`;}
 async function setBlock(mode){const g=generation;const r=await call({op:'chatBlockSet',playerId:peer,mode});if(g!==generation||!active())return;blockMode=r?.mode||null;confirmBlock=false;renderTools();toast(mode==='none'?'已恢復':mode==='mute'?'已靜音此對話':'已封鎖此對話');}
 async function open(target=null){const c=context();if(c.demo){toast('私訊請在正式登入後使用；預覽不會發送訊息');return;}if(!c.manager&&!c.playerId){toast('請先登入玩家');return;}const selected=target?communicationTarget(target,c,'chat'):null;if(target&&!selected)throw Error('這則通知的私訊目前無法查看');manager=c.manager;if(identity!==key())inboxPages=0;identity=key();page=0;anchor=null;await (selected?thread(selected.playerId,selected):manager?inbox():thread(c.playerId));}
 // ── 12.05-MEDIA.1 附件、回覆、置頂、訊息選單、看大圖 ──
 const shortText=m=>{const st=stickerFromBody(m?.body);return st?'貼圖「'+st.name+'」':m?.media?.length&&/^\[(圖片|影片)\]$/.test(m.body)?m.body:String(m?.body||'').replace(/\s+/g,' ').slice(0,40);};
 const sideName=side=>side==='player'?(manager?'玩家':'你'):(manager?'你':context().streamerName);
 function renderTray(){const t=dialog.querySelector('[data-chat-tray]');if(!t)return;t.hidden=!attach;t.innerHTML=trayHtml(attach,uploadProgress);}
 function renderReply(){const r=dialog.querySelector('[data-chat-replybar]');if(!r)return;const m=replyTo&&messages.get(replyTo.seq);r.hidden=!replyTo;r.innerHTML=replyTo?`<span>↩ 回覆 <b>${h(sideName(replyTo.side))}</b>：${h(replyTo.preview)}</span><button type="button" data-chat="replyCancel" aria-label="取消回覆">✕</button>`:'';}
 function renderPins(){const p=dialog.querySelector('[data-chat-pins]');if(!p)return;p.hidden=!pins.length;p.innerHTML=pins.map(x=>`<div class="chat-pin"><button type="button" class="chat-pin-go" data-chat-jump="${h(x.seq)}">📌 <span>${h(String(x.preview||'').replace(/^\[貼圖:([^\]\n]{1,10})\]$/,'貼圖「$1」'))}</span></button><button type="button" class="chat-pin-x" data-chat-unpin="${h(x.seq)}" aria-label="取消置頂">✕</button></div>`).join('');}
 function jumpTo(seq){const el=dialog.querySelector('[data-chat-seq="'+Number(seq)+'"]');if(!el){toast('這則比較早，請先按「載入較早訊息」');return;}el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.add('chat-flash');setTimeout(()=>el.classList.remove('chat-flash'),1600);}
 function closeMenu(){dialog.querySelector('.chat-menu')?.remove();}
 function openMenu(bubble){closeMenu();const seq=Number(bubble.dataset.chatSeq),m=messages.get(seq);if(!m)return;const pinned=pins.some(x=>Number(x.seq)===seq);
  const menu=document.createElement('div');menu.className='chat-menu';menu.innerHTML=`<button type="button" data-chat-act="reply">↩ 回覆</button>${stickerFromBody(m.body)||(m.media?.length&&/^\[(圖片|影片)\]$/.test(m.body))?'':'<button type="button" data-chat-act="copy">📋 複製</button>'}<button type="button" data-chat-act="${pinned?'unpin':'pin'}">${pinned?'取消置頂':'📌 置頂'}</button>`;menu.dataset.seq=String(seq);
  bubble.after(menu);}
 async function setPin(seq,on){const g=generation;const r=await call({op:'chatPin',playerId:peer,seq,pinned:on});if(g!==generation||!active())return;pins=r.pins||[];pinsAt=Date.now();renderPins();const box=dialog.querySelector('[data-chat-messages]');const rows=[...messages.entries()].sort((a,b)=>a[0]-b[0]).map(([,row])=>row);if(box)box.innerHTML=rowsHtml(rows,recipientRead);toast(on?'已置頂':'已取消置頂');}
 function lightbox(src){const box=document.createElement('div');box.className='chat-lightbox';box.innerHTML=`<img src="${h(src)}" alt="圖片"><button type="button" aria-label="關閉">✕</button>`;box.addEventListener('click',()=>box.remove());dialog.append(box);}
 dialog.addEventListener('click',async e=>{try{
  const t=e.target;
  if(t.closest('[data-chat="attach"]')){if(!sending)dialog.querySelector('[data-chat-file]')?.click();return;}
  const full=t.closest('[data-chat-full]');if(full){lightbox(full.dataset.chatFull);return;}
  const tx=t.closest('[data-chat-tray-x]');if(tx&&attach&&!sending){const i=Number(tx.dataset.chatTrayX);try{URL.revokeObjectURL(attach.items[i].url);}catch{}attach.items.splice(i,1);if(!attach.items.length)attach=null;pending=null;renderTray();return;}
  if(t.closest('[data-chat="cancelUpload"]')){uploadCtl?.abort();return;}
  if(t.closest('[data-chat="replyCancel"]')){replyTo=null;renderReply();return;}
  const jump=t.closest('[data-chat-jump]');if(jump){jumpTo(jump.dataset.chatJump);return;}
  const un=t.closest('[data-chat-unpin]');if(un){await setPin(Number(un.dataset.chatUnpin),false);return;}
  const act=t.closest('[data-chat-act]');if(act){const menu=act.closest('.chat-menu'),seq=Number(menu.dataset.seq),m=messages.get(seq);closeMenu();if(!m)return;
   if(act.dataset.chatAct==='reply'){replyTo={seq,side:m.sender_side,preview:shortText(m)};renderReply();dialog.querySelector('[data-chat-compose] textarea')?.focus();}
   else if(act.dataset.chatAct==='copy'){try{await navigator.clipboard.writeText(m.body);toast('已複製');}catch{toast('這台裝置不允許複製');}}
   else await setPin(seq,act.dataset.chatAct==='pin');return;}
  const bubble=t.closest('.chat-bubble[data-chat-seq]');
  if(bubble&&!t.closest('a,video,button,img.chat-sticker')){const already=bubble.nextElementSibling?.classList.contains('chat-menu');closeMenu();if(!already)openMenu(bubble);return;}
  if(!t.closest('.chat-menu'))closeMenu();
 }catch(err){error(err);}});
 dialog.addEventListener('change',async e=>{const input=e.target.closest?.('[data-chat-file]');if(!input)return;try{const sel=await prepareFiles(input.files);input.value='';if(!sel)return;revokeSel(attach);attach=sel;pending=null;renderTray();dialog.querySelector('[data-chat-error]').textContent='';}catch(err){input.value='';error(err);}});
 dialog.addEventListener('click',async e=>{const b=e.target.closest('[data-chat]');if(!b)return;try{switch(b.dataset.chat){case'close':dialog.close();break;case'back':dialog.close();onBack?.();break;case'filter':inboxFilter=b.dataset.f==='unread'?'unread':'all';for(const x of dialog.querySelectorAll('[data-chat="filter"]'))x.setAttribute('aria-pressed',String(x.dataset.f===inboxFilter));lastSyncAt=0;await refresh();break;case'casts':dialog.close();onCasts?.();break;case'inbox':anchor=null;await inbox();break;case'thread':await thread(b.dataset.player);break;case'latest':await thread(peer);break;case'readall':{b.disabled=true;const g=generation,rows=inboxRows.filter(r=>Number(r.unread)>0&&Number(r.seq)>0);for(const r of rows){await call({op:'chatRead',playerId:r.player_id,through:Number(r.seq)});if(g!==generation||!active())return;}onRead?.();toast('已全部標為已讀');await refresh();break;}case'mute':await setBlock('mute');break;case'unmute':case'unblock':await setBlock('none');break;case'block':if(!confirmBlock){confirmBlock=true;renderTools();break;}await setBlock('block');break;case'older':await refresh(true);break;case'prev':page=Math.max(0,page-1);await inbox();break;case'next':page++;await inbox();break;case'jump':await jumpToPage(dialog.querySelector('[data-chat-page]')?.value);break;}}catch(err){error(err);}});
 dialog.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing&&e.target?.matches?.('[data-chat-page]')){e.preventDefault();jumpToPage(e.target.value).catch(error);return;}
  if(e.key!=='Enter'||e.shiftKey||e.isComposing||e.keyCode===229)return;
  const form=e.target.closest('textarea[name="body"]')?.closest('[data-chat-compose]');if(!form)return;
  e.preventDefault();if(!e.repeat&&!sending&&active())form.requestSubmit();
 });
 const imeSubmit=installImeSubmitGuard(dialog);
 dialog.addEventListener('submit',async e=>{e.preventDefault();if(e.target.hasAttribute('data-chat-search')&&imeSubmit(e.target))return;if(!active()){dialog.close();return;}const form=e.target,f=new FormData(form),g=generation;try{
  if(form.hasAttribute('data-chat-search')){const r=await call({op:'search',query:String(f.get('query')||'')});if(g!==generation||!active())return;dialog.querySelector('[data-chat-peers]').innerHTML=r.players.map(p=>`<button data-chat="thread" data-player="${h(p.playerId)}">${h(p.name)}</button>`).join('')||'<p>找不到玩家</p>';return;}
  if(!form.hasAttribute('data-chat-compose')||sending)return;const text=String(f.get('body')||'').trim(),sel=attach;if(!text&&!sel)return;
  const body=text||(sel?.kind==='video'?'[影片]':'[圖片]'),replySeq=replyTo?.seq??null;
  // 同一批內容重送時沿用同一個 clientId 與已上傳好的附件，不會重複上傳或重複發送。
  if(!pending||pending.body!==body||pending.sel!==sel||pending.replySeq!==replySeq)pending={body,clientId:crypto.randomUUID(),sel,replySeq,uploaded:null};sending=true;const button=form.querySelector('[type="submit"]');button.disabled=true;
  try{
   if(sel&&!pending.uploaded){uploadCtl=new AbortController();uploadProgress=0;renderTray();
    pending.uploaded=await uploadAll(sel,{sign:(kind,count)=>call({op:'chatMediaSign',playerId:peer,kind,count}),onProgress:x=>{uploadProgress=x;const bar=dialog.querySelector('.chat-tray-progress i');if(bar)bar.style.width=Math.round(x*100)+'%';},signal:uploadCtl.signal});
    if(g!==generation||!active())return;}
   await call({op:'chatSend',playerId:peer,body:pending.body,clientId:pending.clientId,...(pending.uploaded?{attachments:pending.uploaded}:{}),...(pending.replySeq!=null?{replySeq:pending.replySeq}:{})});if(g!==generation||!active())return;
   form.reset();pending=null;revokeSel(attach);attach=null;replyTo=null;renderTray();renderReply();toast('訊息已送出');dialog.querySelector('[data-chat-error]').textContent='';await refresh();const box=dialog.querySelector('[data-chat-messages]');box.scrollTop=box.scrollHeight;
  }finally{sending=false;button.disabled=false;uploadCtl=null;uploadProgress=null;if(g===generation)renderTray();}
 }catch(err){error(err);}});
 // 12.05-STICKER.1 點貼圖直接送出，不動輸入框裡打到一半的字。
 async function sendSticker(body){const form=dialog.querySelector('[data-chat-compose]'),ta=form?.querySelector('textarea'),button=form?.querySelector('[type="submit"]');if(sending||!peer||!active()||ta?.disabled)return;const g=generation;sending=true;if(button)button.disabled=true;
  try{const replySeq=replyTo?.seq??null;await call({op:'chatSend',playerId:peer,body,clientId:crypto.randomUUID(),...(replySeq!=null?{replySeq}:{})});if(g!==generation||!active())return;replyTo=null;renderReply();dialog.querySelector('[data-chat-error]').textContent='';await refresh();const box=dialog.querySelector('[data-chat-messages]');if(box)box.scrollTop=box.scrollHeight;}
  catch(err){error(err);}finally{sending=false;if(button)button.disabled=false;}}
 dialog.addEventListener('close',()=>{generation++;identity='';peer=null;uploadCtl?.abort();revokeSel(attach);attach=null;replyTo=null;});
 // A new-message notice triggers refresh immediately. While Realtime is
 // healthy, only catch up read receipts once per minute; disconnected clients
 // keep the original four-second fallback.
 setInterval(()=>{if(dialog.open&&!active())dialog.close();else if(!realtimeAvailable()||Date.now()-lastSyncAt>=60000)refresh().catch(()=>{});},4000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh().catch(()=>{});});
 return {open,refresh,button:()=>context().manager||context().playerId?'<button type="button" data-open-chat>💬 私訊</button>':''};
}
