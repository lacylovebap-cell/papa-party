// 12.25-BAR.1 玩家「排隊中」浮窗：有點歌／提歌才出現，跟著頁首固定在最上面，每一頁都看得到。
// 目前主播的歌用頁面本來就有的資料（免費、即時）；其他主播的歌才另外讀一次自己的待播。
// 排再多首，平常都只有一行（歌名跑馬燈），展開最多列 3 首，其他到玩家中心處理。
export const OWN_BAR_SHOW=3;
export const ownRowTitle=row=>Array.isArray(row.items)&&row.items.length?row.items.map(i=>i.title+(i.performances>1?' ×'+i.performances:'')).join(' ＋ '):row.title;
// 小字狀態：一眼看得懂現在排到哪。
export function ownRowStage(row,now=Date.now()){
 if(row.awaitingAcknowledgment)return row.kind==='saved'?'等主播回應':'等確認禮物';
 if(row.awaitingPreparation)return '主播收到了';
 const left=row.preparationEndsAt?Math.ceil((Date.parse(row.preparationEndsAt)-now)/60000):0;
 return left>0?'準備中 約 '+left+' 分':'快輪到你了';
}
// 合併兩邊：目前主播以頁面資料為準，其他主播用伺服器讀到的；先點的排前面。
export function ownBarRows({queue=[],playerId,room,away=[]}){
 if(!playerId)return [];
 const here=room?queue.filter(q=>q.playerId===playerId&&['pending','waiting'].includes(q.status)&&['saved','live'].includes(q.kind)&&!q.voided_at).map(q=>({...q,streamerId:room.id,slug:room.slug,name:room.display_name,active:room.active!==false})):[];
 const rows=[...here,...away.filter(r=>r.streamerId!==room?.id)];
 const at=r=>{const n=Date.parse(r.at);return Number.isFinite(n)?n:0;};
 return rows.sort((a,b)=>at(a)-at(b)||String(a.id).localeCompare(String(b.id)));
}
export const ownRowActions=(r,{h,busy=false})=>'<span class="ob-act">'+(r.active?'<button type="button" data-ob="swap" data-id="'+h(r.id)+'"'+(busy?' disabled':'')+'>換歌</button>':'')+'<button type="button" class="ob-x" data-ob="cancel" data-id="'+h(r.id)+'"'+(busy?' disabled':'')+'>取消</button></span>';
export const ownRowText=(r,{h,now})=>'<span class="ob-text"><b>'+h(ownRowTitle(r))+'</b><small>'+h(r.name)+' · '+(r.kind==='saved'?'提歌':'現點')+' · '+h(ownRowStage(r,now))+'</small></span>';
export function ownBarHtml(rows,{h,now,open=false,busy=false}){
 if(!rows.length)return '';
 if(rows.length===1)return '<section class="own-bar" role="status" aria-label="我正在排的歌"><span class="ob-tag"><i></i>排隊中</span>'+ownRowText(rows[0],{h,now})+ownRowActions(rows[0],{h,busy})+'</section>';
 const names=rows.map(r=>'<em>'+h(ownRowTitle(r))+'</em>').join(''),more=rows.length-OWN_BAR_SHOW;
 return '<section class="own-bar is-many'+(open?' is-open':'')+'" aria-label="我正在排的歌"><button type="button" class="ob-sum" data-ob="toggle" aria-expanded="'+open+'"><span class="ob-tag"><i></i>排隊中 '+rows.length+' 首</span><span class="ob-run"><span class="ob-roll">'+names+'</span></span><span class="ob-caret">'+(open?'收起':'展開')+' <i aria-hidden="true">'+(open?'▴':'▾')+'</i></span></button>'
  +(open?'<div class="ob-list">'+rows.slice(0,OWN_BAR_SHOW).map(r=>'<div class="ob-row">'+ownRowText(r,{h,now})+ownRowActions(r,{h,busy})+'</div>').join('')+'</div><button type="button" class="ob-all" data-ob="all">'+(more>0?'還有 '+more+' 首，':'')+'到玩家中心管理 ›</button>':'')+'</section>';
}
// 跑馬燈：歌名放不下才跑，放得下就靜靜排著；頁面重畫時接著原本的位置跑，不會一直從頭。
export function rollOwnBar(root,now=Date.now()){
 const box=root?.querySelector?.('.ob-run'),roll=box?.querySelector('.ob-roll');if(!roll||roll.dataset.rolling)return;
 if(roll.scrollWidth<=box.clientWidth+2)return;
 const seconds=Math.max(6,Math.round(roll.scrollWidth/38));roll.dataset.rolling='1';box.classList.add('is-rolling');
 for(const em of [...roll.children]){const copy=em.cloneNode(true);copy.setAttribute('aria-hidden','true');roll.append(copy);}
 roll.style.animationDuration=seconds+'s';roll.style.animationDelay='-'+(now/1000%seconds).toFixed(2)+'s';
}
