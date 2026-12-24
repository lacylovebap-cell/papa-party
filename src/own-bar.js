// 12.25-BAR.1 玩家「排隊中」浮窗：有點歌／提歌才出現，跟著頁首固定在最上面，每一頁都看得到。
// 目前主播的歌用頁面本來就有的資料（免費、即時）；其他主播的歌才另外讀一次自己的待播。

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
export function ownBarHtml(rows,{h,now,open=false,busy=false}){
 if(!rows.length)return '';
 const off=busy?' disabled':'';
 const actions=r=>'<span class="ob-act">'+(r.active?'<button type="button" data-ob="swap" data-id="'+h(r.id)+'"'+off+'>換歌</button>':'')+'<button type="button" class="ob-x" data-ob="cancel" data-id="'+h(r.id)+'"'+off+'>取消</button></span>';
 const line=r=>'<span class="ob-text"><b>'+h(ownRowTitle(r))+'</b><small>'+h(r.name)+' · '+(r.kind==='saved'?'提歌':'現點')+' · '+h(ownRowStage(r,now))+'</small></span>';
 if(rows.length===1)return '<section class="own-bar" role="status" aria-label="我正在排的歌"><span class="ob-tag"><i></i>排隊中</span>'+line(rows[0])+actions(rows[0])+'</section>';
 return '<section class="own-bar is-many'+(open?' is-open':'')+'" aria-label="我正在排的歌"><button type="button" class="ob-sum" data-ob="toggle" aria-expanded="'+open+'"><span class="ob-tag"><i></i>排隊中 '+rows.length+' 首</span><span class="ob-names">'+h(rows.map(ownRowTitle).join('、'))+'</span><span class="ob-caret">'+(open?'收起':'換歌／取消')+' <i aria-hidden="true">'+(open?'▴':'▾')+'</i></span></button>'+(open?'<div class="ob-list">'+rows.map(r=>'<div class="ob-row">'+line(r)+actions(r)+'</div>').join('')+'</div>':'')+'</section>';
}
// 首頁「我的存歌」卡片裡的待播：直接換歌／取消；最多先列 3 首，其他點「全部」看。
export function ownCardQueueHtml(rows,{h,now,limit=3}){
 if(!rows.length)return '<small class="muted mc-none">目前沒有待播的歌</small>';
 return '<div class="mc-queue"><button type="button" class="mc-queue-t" data-ob="all"><span class="ob-tag"><i></i>待播 '+rows.length+' 首</span><span>全部 ›</span></button>'+rows.slice(0,limit).map(r=>'<div class="mc-row"><span class="ob-text"><b>'+h(ownRowTitle(r))+'</b><small>'+h(r.name)+' · '+h(ownRowStage(r,now))+'</small></span><span class="ob-act">'+(r.active?'<button type="button" data-ob="swap" data-id="'+h(r.id)+'">換歌</button>':'')+'<button type="button" class="ob-x" data-ob="cancel" data-id="'+h(r.id)+'">取消</button></span></div>').join('')+'</div>';
}
