// 1.01-EASY.1 主播後台的分頁：第一排六個（總裁多一個「總裁」），第二排寫出這一組裡有什麼，不用再按「更多」。
// 分頁代號（網址的 adminTab=）完全沒改，舊網址、通知連結都照舊。
export const ADMIN_GROUPS=[
 {id:'queue',label:'🎤 待播',items:[['queue','待播']]},
 {id:'songs',label:'🎵 歌本',items:[['songs','我的歌'],['catalog','共同曲庫'],['practice','待練區'],['wishes','許願池']]},
 {id:'players',label:'👤 玩家',items:[['players','名單'],['crowns','冠歌'],['cards','卡片'],['medals','勳章']]},
 {id:'ledger',label:'💾 存歌',items:[['ledger','存歌']]},
 {id:'stats',label:'📈 統計',items:[['stats','統計'],['ranking','熱門榜']]},
 {id:'settings',label:'⚙️ 設定',items:[['settings','設定']]}
];
// 只有總裁看得到。後面三個是打開視窗，不是分頁（第三格＝按鈕動作）。
export const BOSS_GROUP={id:'platform',label:'👑 總裁',items:[['platform','主播和帳號'],['activity','最近活動'],['','大廳網址','publicHallSettings'],['','會員方案','themePlans'],['','下載備份','backup']]};
export const adminGroups=boss=>boss?[...ADMIN_GROUPS,BOSS_GROUP]:ADMIN_GROUPS;
export const adminGroupOf=(tab,boss=true)=>adminGroups(boss).find(g=>g.items.some(([id])=>id&&id===tab))||ADMIN_GROUPS[0];
export function adminTabsHtml({tab,boss=false,button,count=()=>0,badge=()=>''}){
 const now=adminGroupOf(tab,boss),sum=group=>group.items.reduce((n,[id])=>n+(id?Number(count(id))||0:0),0);
 // 第一排：圖示和字分開，手機放不下時先收圖示，字一定看得到
 const label=group=>{const [icon,...text]=group.label.split(' ');return '<span class="tab-ic" aria-hidden="true">'+icon+'</span><span>'+text.join(' ')+'</span>';};
 const top='<div class="tabs admin-section-tabs'+(boss?' has-boss':'')+'" aria-label="管理功能">'+adminGroups(boss).map(group=>button(label(group)+badge(sum(group)),'adminTab',group.id,group===now?'active':'',group===now?'aria-current="page"':'')).join('')+'</div>';
 const sub=now.items.length<2?'':'<div class="tabs admin-sub-tabs" aria-label="'+now.label.split(' ').slice(1).join(' ')+'裡面的功能">'+now.items.map(([id,name,act])=>button(name+(id&&id!==now.id?badge(Number(count(id))||0):''),act||'adminTab',id,id&&id===tab?'active':'')).join('')+'</div>';
 return top+sub;
}
