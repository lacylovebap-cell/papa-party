// 12.25-CENTER.1 玩家中心：上面一張名片（名字、存歌），下面四個分頁：總覽、愛聽、紀錄、收藏。
// 只負責畫面；資料和按鈕動作都沿用原本的。
export const CENTER_COLLECTION=[['achievements','🏅','勳章'],['crowns','👑','冠歌'],['cards','🖼️','卡片'],['wishes','🌟','許願']];
const TABS=[['overview','總覽'],['favorites','愛聽'],['queue','紀錄'],['collection','收藏']];
export const centerTab=subtab=>CENTER_COLLECTION.some(([k])=>k===subtab)?'collection':subtab==='ledger'?'queue':TABS.some(([k])=>k===subtab)?subtab:'overview';
export const centerInitial=name=>[...String(name||'').replace(/[\p{P}\p{S}\s]/gu,'')][0]||[...String(name||'？')][0];
export function centerHeroHtml({h,button,name,ids,streak,balances,held='',certification,rights=[]}){
 const facts=[ids.length?'ID '+ids.join('、'):'還沒填 ID',streak?'連續來聽 '+streak.streak+' 天'+(streak.best>streak.streak?'（最佳 '+streak.best+' 天）':''):''].filter(Boolean);
 return '<section class="pc-hero"><div class="pc-id"><span class="pc-av" aria-hidden="true">'+h(centerInitial(name))+'</span><div><h2 class="player-profile-title">'+h(name)+'</h2><small>'+facts.map(h).join(' · ')+'</small></div></div>'
  +'<div class="pc-money">'+balances.map(b=>'<button type="button" data-act="myLedger"><small>'+h(b.name)+'</small><span><b>'+h(b.amount)+'</b> 首</span></button>').join('')+'</div>'
  +(held?'<p class="pc-held">'+h(held)+'</p>':'')
  +((certification||rights.length)?'<div class="pc-tags">'+(certification?'<span>🐯 平台認證：'+h(certification)+'</span>':'')+rights.map(r=>'<span class="exclusive-quota">👑 專屬'+h(r.streamer_name)+'提歌權 +'+h(r.extra_quota)+'</span>').join('')+'</div>':'')+'</section>';
}
export function centerNavHtml({button,subtab}){const on=centerTab(subtab);return '<nav class="pc-tabs" aria-label="玩家中心">'+TABS.map(([k,name])=>button(name,'subtab',k,on===k?'active':'',on===k?'aria-current="page"':'')).join('')+'</nav>';}
export function centerStatsHtml({button,sung,medals,crowns,cards}){
 return '<div class="pc-stats">'+[['queue',sung,'已唱'],['achievements',medals,'勳章'],['crowns',crowns,'冠歌'],['cards',cards,'卡片']].map(([k,n,name])=>button('<b>'+n+'</b><small>'+name+'</small>','subtab',k)).join('')+'</div>';
}
export function centerProfileHtml({h,button,ids,names,birthday}){
 const rows=[['ID',ids.join('、')||'還沒填'],['生日',/^\d{2}-\d{2}$/.test(birthday||'')?Number(birthday.slice(0,2))+' 月 '+Number(birthday.slice(3))+' 日':'還沒填'],...(names.length?[['曾用名',names.join('、')]]:[])];
 return '<section class="card pc-card"><div class="section-head"><h2>我的資料</h2>'+button('修改名稱、密碼','self','','tiny')+'</div><dl class="pc-facts">'+rows.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+h(v)+'</dd></div>').join('')+'</dl></section>';
}
export function centerCollectionHtml({button,counts}){
 return '<section class="card pc-card"><div class="section-head"><h2>收藏</h2></div><div class="pc-shelf">'+CENTER_COLLECTION.map(([k,icon,name])=>button('<i aria-hidden="true">'+icon+'</i><span><b>'+name+'</b><small>'+counts[k]+'</small></span><em aria-hidden="true">›</em>','subtab',k)).join('')+'</div></section>';
}
export const centerShelfHead=(button,subtab)=>{const item=CENTER_COLLECTION.find(([k])=>k===subtab);return item?'<div class="pc-back">'+button('‹ 收藏','subtab','collection','tiny')+'<h2>'+item[1]+' '+item[2]+'</h2></div>':'';};
