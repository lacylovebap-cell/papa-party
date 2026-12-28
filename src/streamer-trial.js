// 還沒開通的主播：只開待播頁（堆雪人、小遊戲、星座運勢、主持端、活動），其他看得到、一點就跳「請找總裁開通」。
// 這裡只管畫面，真正的鎖在後端 supabase/functions/party-api/streamer-level.js。
export const isTrialRoom=room=>!!room&&room.active===false&&room.trial===true;
export const roomLevelOf=row=>row?.level||(row?.active===false?row?.trial===true?'trial':'closed':'open');
export const LEVEL_LABEL={open:'已開通',trial:'還沒開通',closed:'停用'};
// 後台、選單、右邊的小阿碧和訊息泡泡：沒列在 OPEN 的一律鎖。
const ZONE='#app,#header,.abi-fab,.abi-panel,.pm-fab,.pm-panel';
const OPEN=['.admin-banner-menu>summary','.admin-more-tabs>summary','.header-menu>summary','[data-act="changeManagerPassword"]','[data-act="adminLogout"]','[data-act="tutorialCenter"]','[data-act="whatsNew"]','[data-act="appInstallHelp"]',
 '[data-act="adminTab"][data-id="queue"]','[data-act="queueMode"]','[data-act="admin"]','.host-toggle','[data-host-toggle]','[data-host-web]','[data-host-event]','[data-host-show]','[data-host-push-on]','[data-zodiac]','[data-games]','[data-trial]',
 '.pa-hint','.action-help','[data-notice]','[data-keysound-toggle]','[data-pwa-start]','.lobby-button','[data-streamer-admin]','.header-streamer','#header-streamer'].join(',');
// 彈窗裡面（訊息中心、教學、更新日誌…）只擋會跳去別的功能的按鈕。
const JUMP='[data-act="adminTab"]:not([data-id="queue"]),[data-act="home"],[data-act="book"],[data-act="common-book"],[data-act="center"],[data-act="gallery"],[data-act="onBehalf"],[data-act="addLedger"],[data-ann="manage"],[data-bc],[data-open-chat],[data-open-board],[data-dm-room]';
const CONTROL='button,a[href],summary,select,input,label,[role="button"],[data-act]';
export function lockedControl(target){
 const el=target?.closest?.(CONTROL);if(!el)return null;
 if(el.matches(JUMP))return el;
 const zone=el.closest(ZONE);if(!zone||el.closest(OPEN))return null;
 return el;
}
export function lockedName(el){
 if(el.closest?.('.abi-fab,.abi-panel'))return '小阿碧';if(el.closest?.('.pm-fab,.pm-panel'))return '私訊';if(el.matches?.('.brand'))return '主頁';
 const text=(el.getAttribute?.('aria-label')||el.textContent||'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D✦＋+↗?🔒]/gu,'').replace(/\s+/g,' ').trim();
 return text&&text.length<=12?text:'';
}
const CSS=`.trial-note{margin:0 0 14px;padding:14px;border:1px solid color-mix(in srgb,currentColor 16%,transparent);border-radius:16px;background:color-mix(in srgb,currentColor 5%,transparent)}.trial-note b{font-size:1.05em}.trial-note p{margin:6px 0 12px;line-height:1.6}.trial-note .actions{display:flex;flex-wrap:wrap;gap:8px}
.trial-room .is-trial-locked{opacity:.5!important}.trial-room .is-trial-locked:not(summary)::after{content:"🔒";font-size:.7em;margin-inline-start:3px}.trial-room .admin-section-tabs>.is-trial-locked,.trial-room .queue-shortcuts .is-trial-locked,.trial-room .header-actions .is-trial-locked{gap:3px}.trial-room .is-trial-locked .countbadge{display:none}
.trial-room .quota-hold,.trial-room .live-shortcuts,.trial-room .venue-switch{opacity:.5}.trial-room .quota-hold .is-trial-locked,.trial-room .live-shortcuts .is-trial-locked,.trial-room .venue-switch .is-trial-locked{opacity:1!important;filter:grayscale(1)}.trial-room .quota-hold .is-trial-locked::after,.trial-room .live-shortcuts .is-trial-locked::after,.trial-room .venue-switch .is-trial-locked::after{content:none}
.trial-room .brand.is-trial-locked,.trial-room .abi-fab.is-trial-locked,.trial-room .pm-fab.is-trial-locked{opacity:1!important}.trial-room .pm-fab.is-trial-locked.pm-idle{opacity:.45!important}.trial-room .brand.is-trial-locked::after,.trial-room .abi-fab.is-trial-locked::after,.trial-room .pm-fab.is-trial-locked::after{content:none}
.closed-lobby{display:inline-flex;align-items:center;min-height:34px;padding:0 18px;border-radius:999px;background:linear-gradient(135deg,#7a4fb5,#b8579a);color:#fff!important;font-weight:700;text-decoration:none}.header-streamer:has(select:empty){display:none}
.trial-lock{text-align:center;padding:4px 4px 2px}.trial-lock i{display:block;font-size:40px;font-style:normal;line-height:1.2}.trial-lock strong{display:block;margin:8px 0;font-size:1.35em}.trial-lock p{margin:0 0 16px;line-height:1.7}`;
export const lockDialogHtml=(name,escape)=>'<div class="trial-lock"><i aria-hidden="true">🔒</i><strong>請找總裁開通</strong><p>'+(name?'「'+escape(name)+'」':'這個功能')+'開通後就能用。<br>現在可以先堆雪人、玩小遊戲、看星座運勢，紀錄都會留著。</p><button type="button" class="primary" data-act="close">知道了</button></div>';
export const trialNoteHtml=({snow=true,games=true}={})=>'<div class="trial-note" role="note"><b>'+(snow?'⛄':'🎮')+' 還沒開通，先來玩</b><p>'+(snow?'雪就在這一頁最下面，直接拖就能堆，存好大家都看得到。<br>':'')+'其他功能要開通才能用，請找總裁開通。</p><div class="actions">'+(games?'<button type="button" class="tiny primary" data-games="manager">🐾 小遊戲</button>':'')+'<button type="button" class="tiny" data-zodiac="manager">🔮 星座運勢</button></div></div>';
export function createStreamerTrial({document,window=globalThis,active,show}){
 let styled=false,was=false;
 const on=()=>{try{return !!active();}catch{return false;}};
 const style=()=>{if(styled)return;styled=true;const s=document.createElement('style');s.dataset.streamerTrial='';s.textContent=CSS;document.head.append(s);};
 // 私訊泡泡在手指放開時就會打開，所以按下去的時候先擋，點的時候才跳說明。
 const press=e=>{if(!on()||!e.target?.closest?.('.pm-fab,.abi-fab'))return;e.stopImmediatePropagation();};
 const click=e=>{if(!on())return;const el=lockedControl(e.target);if(!el)return;e.preventDefault();e.stopImmediatePropagation();show(lockedName(el));};
 try{style();}catch{}
 for(const type of ['pointerdown','pointerup'])window.addEventListener(type,press,true);
 window.addEventListener('click',click,true);
 // 每次重畫之後補上鎖的樣子；開通了就整個拿掉。回傳剛剛是不是「開通」了。
 function sync(){
  const now=on(),opened=was&&!now;was=now;
  document.documentElement.classList.toggle('trial-room',now);
  if(!now){for(const el of document.querySelectorAll('.is-trial-locked'))el.classList.remove('is-trial-locked');return opened;}
  for(const el of document.querySelectorAll('#app button,#app summary,#app a[href],#app label,#header button,#header a[href],.abi-fab,.pm-fab'))el.classList.toggle('is-trial-locked',!!lockedControl(el));
  return false;
 }
 return {active:on,sync};
}
