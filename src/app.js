import {installImeSubmitGuard} from './search-ime.js';
import {openSongPosterViewer,posterConfig,cleanPosterSettings,POSTER_SIZES} from './song-poster.js?v=11.30-UI.1';
import {createPracticeZone} from './practice-zone.js?v=12.25-ADD.2';
import {createSongRanking} from './song-ranking.js?v=11.30-UI.1';
import {createMonthStats} from './month-stats.js?v=11.03-MS.3';
import {createTutorialCenter} from './tutorial-center.js?v=11.30-UI.1';
import {createMessenger} from './messenger.js?v=12.25-GAME.1';
import {createHostMode} from './host-mode.js?v=12.25-ADD.2';
import {createWhoNow} from './who-now.js?v=12.15-WHO.3';
import {createEdgeDock} from './edge-dock.js?v=12.13-HOST.7';
import {createAnnouncements} from './announce.js?v=12.04-CAST.1';
import {createBroadcasts} from './broadcast.js?v=12.05-TAGS.6';
import {createZodiac} from './zodiac.js?v=12.25-DICE.1';
import {createAbi,abiMuted} from './abi.js?v=12.25-DICE.1';
import {installFunFx} from './fun-fx.js?v=12.26-FATE.1';
import {diceHtml,createDiceSound,ROLL_MS} from './dice-cat.js?v=12.25-DICE.1';
import {startDraw,runDraw,drawCardClass,drawCardInner,noteChips} from './draw-card.js?v=12.26-FATE.1';
import {createWhatsNew} from './whats-new.js?v=12.25-GAME.6';
import {upcomingBirthdays,birthdayListHtml,adminBannerHtml,celebrateBirthday} from './birthday.js?v=11.30-UI.1';
import {showCongrats} from './congrats.js?v=12.20-CONGRATS.1';
import {createWelcome} from './welcome.js?v=12.06-WELCOME.1';
import {createTutorialHints} from './tutorial-hints.js?v=12.25-ADD.2';
import {installMedalReplay,animateUnlockedMedals} from './medal-animation.js';
installMedalReplay(document);

import {installCompactMenu} from './application-menu.js?v=11.02-TUTORIAL.46';
import {createPlatformManagement} from './platform-management.js?v=11.30-UI.1';
import {createManagementEntry} from './management-entry.js?v=10.21-WEB.4';
import {installOverlayFeedback} from './overlay-feedback.js?v=10.21-WEB.4';
import {streamerWriteData} from './streamer-write-data.js';
import {appStartButton,updateAppStart} from './pwa-start-ui.js?v=10.20-PWA.1';
import {supportsOperationReceipt,sendReceiptedOperation} from './operation-recovery.js?v=12.25-ADD.2';
import {accountingDay,accountingRollover} from './accounting.js?v=11.01-VOID.1';
import {installPageJumps} from './ui-page-jumps.js?v=10.20-WEB.1';
import {createWebAppInstall} from './web-app-install.js?v=10.20-WEB.1';
import {refreshView,rememberView} from './view-refresh.js?v=10.20-WEB.1';
import {createWebSyncRecovery} from './web-sync-recovery.js?v=10.20-WEB.1';
import {webApiFailure} from './web-api-errors.js?v=10.20-WEB.1';
import {canonicalNoticeLink} from './notification-rules.js?v=12.06-NOTIFY.1';
import {validateNotificationTarget,parseNotificationTarget,notificationTargetPath,notificationTargetView} from './notification-target.js?v=10.31-CALL.1';
import {noticeTargetMatchesRoom,planNotificationLanding} from './notification-landing.js?v=10.20-WEB.1';
import {canonicalLanguage,catalogGroupKey,eventDescription,installActionHints,installSearchShortcuts} from './catalog-tools.js?v=12.25-DICE.1';
import {fateCategories,drawSong} from './fate.js?v=12.11-DICE.4';
import {createBoard} from './board.js?v=11.30-UI.1';
import {createChat} from './chat.js?v=12.24-DM.3';
import {requestSourceLabel} from './request-source.js?v=10.20-WEB.1';
import {normalizeHome,themePalette} from './home-settings.js?v=10.20-WEB.1';
import {openHomeEditor} from './home-editor.js?v=10.20-WEB.1';
import {themeApply,themeClear,themeBannerImageStyle,themeBannerUrl,themeDecorHtml,themeDecorMotion} from './theme-render.js?v=10.31-THEME.1';
import {streamerName,streamerText,streamerDestination,publicStreamerDestination,pageLocation,pageDestination} from './streamer-navigation.js?v=12.25-ADD.2';
import {publicPageDestination} from './public-route-location.js?v=12.25-ADD.2';
import {readPublicRouteContext,publicApplicationHref,publicApplicationPage,createPublicLinkClient} from './public-links.js?v=12.25-ADD.2';
import {createPublicShare} from './share-dialog.js';
import {createPublicLinkSettings} from './public-link-settings.js';
import {createNotifications} from './notifications.js?v=12.06-NOTIFY.1';
import {createRoomDraft,recordRoomDraftAction,recordRoomDraftImport} from './room-draft.js?v=12.25-ADD.2';
import {venuePolicySettings,venuePolicyHistoryVenue,venuePolicyLedgerPool,venuePolicyConsumedPool,venuePolicySavedSnapshot} from './venue-policy.js?v=10.20-WEB.1';
import {createPlayerManager} from './player-manager.js?v=10.20-WEB.1';
import {createNativePlayerProvisioner} from './native-player-provisioning.js?v=10.20-WEB.1';
import {newPracticeSongs,isNewPracticeSong,newPracticeDate,newPracticeSongTags,NEW_PRACTICE_TAG} from './new-practice.js?v=10.20-WEB.1';
import {createSongFavorites} from './song-favorites.js?v=10.20-WEB.1';
import {ownBarRows,ownBarHtml,ownRowTitle,ownRowStage,rollOwnBar} from './own-bar.js?v=12.25-ADD.2';
import {centerTab,centerHeroHtml,centerNavHtml,centerStatsHtml,centerProfileHtml,centerCollectionHtml,centerShelfHead} from './player-center.js?v=12.25-ADD.2';
import {createPlayerLoves,createLovesPanel,loveMatches} from './player-loves.js?v=12.25-FIND.1';
import {createQueueAdd,queueAddNotes} from './queue-add.js?v=12.26-FATE.1';
import {createOwnQueue,ownQueueCancelJobs} from './player-own-queue.js?v=10.20-WEB.1';
import {listenedSongs} from './listening-history.js?v=10.20-WEB.1';
import {API,PUBLISHABLE_KEY} from './config.js?v=10.20-WEB.1';
import {createWebDeviceLogin} from './web-device-login.js?v=12.05-AUTH.1';
import {roomStorageKey} from './communication-context.js?v=10.20-WEB.1';
import {createWebSpaceEntry} from './web-space-entry.js?v=10.20-WEB.1&pwa=1';
import {requestedSpace,requiresSpaceEntry,chooseSpaceEntry,spaceDestination} from './space-entry.js?v=10.20-WEB.1&pwa=1';
import {activityPageHtml,createActivityPage} from './activity-view.js?v=10.20-WEB.1';
import {CARD_FIELDS,cardDisplay,orderedCards} from './card-media.js?v=10.20-WEB.1';
import {achievementPanelHtml,achievementDetailsHtml,createAchievementPanel} from './achievements-view.js?v=10.29-THEME.2';
import {createMedalManagement} from './medal-management.js?v=11.30-UI.1';
import {quotaHoldLeft,wishGoldReceipts,roomPricing,roomRollover,queueConfirmed,queuePrepared,queuePreparation,empty,TIERS,TABLES,mutate,publicView,migrateLegacy,balance,stats,liveDay,timeValue,stamp,usedHour,hourKey,queueCrossedHour,matchesSong,crownFor,isActive,songPlays,playerSearch,achievements,previewImport,applyImport,list,upgradePlatform,scopeState,quoteSong,requestFees,reservedCredits,reservedHour,savedQuota,songSelection,cancelRecovery,carryPendingQuota,CARRY_PENDING_MESSAGE} from './core.js?v=12.25-ADD.2';
import {formatGift} from './pricing-engine.js?v=10.29-SPACE.1';
import {feeColumns,giftReveal,priceGuide,crownGuide} from './pricing-ui.js?v=10.29-SPACE.1';
// Gift value displays follow the page theme; the sheet is small and loaded once.
if(!document.getElementById('pricing-ui-styles')){const css=document.createElement('link');css.id='pricing-ui-styles';css.rel='stylesheet';css.href=new URL('./pricing-ui.css?v=11.30-UI.1',import.meta.url).href;document.head.append(css);}
const $=s=>document.querySelector(s),h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let appInstallMessage='';
const appInstall=createWebAppInstall({onChange:syncAppInstall});
function appInstallPlatform(){const ua=navigator.userAgent||'';return /iPad|iPhone|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1)?'ios':/Android/i.test(ua)?'android':'desktop';}
function appInstallGuide(platform){
 if(platform==='ios')return '<ol class="app-install-steps"><li>使用 Safari 開啟 PA Party。</li><li>按瀏覽器的分享按鈕，選「加入主畫面」。</li><li>確認名稱為 PA Party，再按「加入」。</li></ol>';
 if(platform==='android')return '<ol class="app-install-steps"><li>使用 Chrome 開啟 PA Party。</li><li>開啟瀏覽器選單，選「安裝應用程式」或「加到主畫面」。</li><li>依畫面提示確認，之後從主畫面開啟。</li></ol>';
 return '<ol class="app-install-steps"><li>使用 Chrome 或 Edge 開啟 PA Party。</li><li>按網址列的安裝圖示，或在瀏覽器選單中找「安裝 PA Party」。</li><li>依畫面提示確認，之後從應用程式清單開啟。</li></ol>';
}
function appInstallPanelHtml(){
 const view=appInstall.snapshot(),platform=appInstallPlatform(),status=view.installed?'PA Party App 已安裝，可從主畫面或應用程式清單開啟。':view.prompting?'請在瀏覽器的安裝視窗中確認。':view.error||appInstallMessage;
 return '<div class="app-install-brand"><img src="assets/app-icon-192.png" width="56" height="56" alt=""><div><b>PA Party</b><small>把歌本放進主畫面</small></div></div><p>使用原本的帳號登入，歌曲、存歌與點歌紀錄都會保留。</p><p id="app-install-status" class="muted" role="status" aria-live="polite">'+h(status)+'</p>'+(view.installed?'':view.canPrompt||view.prompting?'<div class="actions">'+button(view.prompting?'等待安裝確認…':'安裝 PA Party App','appInstallPrompt','','primary',view.prompting?'disabled':'')+'</div>':'')+(view.installed?'':'<h3>'+({ios:'iPhone／iPad 加入主畫面',android:'Android 安裝方式',desktop:'電腦安裝方式'}[platform])+'</h3>'+appInstallGuide(platform)+'<p class="muted app-install-note">若找不到安裝選項，請先離開 Facebook／LINE 內建瀏覽器，改用上面的瀏覽器開啟。安裝選項依瀏覽器與裝置而異。</p><details class="app-install-other"><summary>其他裝置的安裝方式</summary>'+['ios','android','desktop'].filter(value=>value!==platform).map(value=>'<h3>'+({ios:'iPhone／iPad',android:'Android',desktop:'電腦'}[value])+'</h3>'+appInstallGuide(value)).join('')+'</details>')+'<div class="actions app-install-dismiss">'+button('知道了','close')+'</div>';
}
function syncAppInstall(){
 const view=appInstall.snapshot();for(const entry of document.querySelectorAll('[data-act=appInstallHelp]'))entry.textContent=view.installed?'App 已安裝':'安裝 PA Party App';
 const panel=$('#app-install-panel');if(!panel)return;
 const focused=document.activeElement,restoreFocus=panel.contains(focused),action=focused?.dataset?.act,expanded=panel.querySelector('.app-install-other')?.open,body=panel.closest('.dialog-body'),scroll=body?.scrollTop;
 panel.innerHTML=appInstallPanelHtml();const other=panel.querySelector('.app-install-other');if(other)other.open=!!expanded;
 if(restoreFocus){const control=[...panel.querySelectorAll('[data-act]')].find(el=>el.dataset.act===action&&!el.disabled)||panel.querySelector('.app-install-other>summary')||panel.querySelector('[data-act=close]');control?.focus({preventScroll:true});}
 if(body)body.scrollTop=scroll;
}
function showAppInstall(){appInstallMessage='';modal('安裝 PA Party App','<div id="app-install-panel">'+appInstallPanelHtml()+'</div>');const menu=$('.header-menu');if(menu&&window.matchMedia('(max-width:650px)').matches)menu.open=false;}
async function promptAppInstall(){
 const result=await appInstall.prompt();
 appInstallMessage=result.outcome==='accepted'?'已送出安裝要求，請完成瀏覽器的安裝步驟。':result.outcome==='dismissed'?'這次已取消。也可以依下方步驟，稍後再安裝。':result.outcome==='unavailable'?'目前請使用下方的瀏覽器安裝步驟。':'';syncAppInstall();
}
// A new Space has no 聲瑪／電台 venues; its own requests show no venue label.
// New Spaces open favorites, the message centre, chat and the board in a later
// batch; until then those entry points stay hidden there (the president keeps
// the global message centre).
const inNativeSpace=()=>{const space=state.currentStreamer?.spaceId;return !!space&&space!=='space-001';};
// Also true while a saved new-Space sign-in is restoring, before the room loads.
const nativeNoticesOff=()=>!isSuperAdmin()&&(inNativeSpace()||[admin?.spaceId,session?.spaceId].some(space=>space&&space!=='space-001'));
const venueName=venue=>venue==='radio'?'電台':inNativeSpace()?'':'聲瑪';
function venueSelector(name='venue',value=venuePolicySettings(state.settings).current_space){return venuePolicySettings(state.settings).radio_enabled?select(name,name==='storage_pool'?'存歌池':'場域',[['shengma','聲瑪'],['radio','電台']],value):'';}
function venueSwitch(){const settings=venuePolicySettings(state.settings);return settings.radio_enabled?'<div class="venue-switch" aria-label="目前場域">'+['shengma','radio'].map(venue=>button(venueName(venue),'venue',venue,settings.current_space===venue?'tiny active':'tiny')).join('')+'</div>':'';}
// 首頁卡片用的小數字：有開電台就聲瑪、電台並排。
// 12.25-HOLD.1 「提1／提滿」：口頭被提走、還沒空輸入時先占住這小時額度；亮著的再按一次就取消。
function quotaHoldControl(){const limit=Number(state.settings.hourlyLimit);if(!(limit>0)||draft)return '';const t=clock(),hold=quotaHoldLeft(state,t),q=savedQuota(state,t),on=mode=>hold.units>0&&hold.mode===mode,off=!hold.units&&q.commonRemaining<=0;
 return '<div class="quota-hold" role="group" aria-label="這小時提歌先占位">'+[['one','提1','先占 1 首，歌名之後再補'],['full','提滿','這小時剩下的全部占住']].map(([mode,label,tip])=>button(label,'quotaHold',on(mode)?'off':mode,on(mode)?'tiny active':'tiny','aria-pressed="'+on(mode)+'" title="'+(on(mode)?'再按一次取消占位':tip)+'"'+(off?' disabled':''))).join('')+'</div>';}
async function setQuotaHold(mode){await dispatch('quotaHold',{mode});const left=quotaHoldLeft(state,clock()).units;toast(mode==='off'?'已取消占位，玩家可以提歌了':'已先占 '+creditText(left)+' 首，補輸入待播後會自動抵掉');}
function storedBalanceHtml(id){const settings=venuePolicySettings(state.settings);return settings.radio_enabled?'聲瑪 '+balance(state,id,'shengma')+' 首 · 電台 '+balance(state,id,'radio')+' 首':balance(state,id)+' 首';}
let deviceLogin=null;
const spaceMount=new URL('../',import.meta.url).href;
let publicRouteContext=readPublicRouteContext({href:location.href,mountUrl:spaceMount});
const roomContextHref=()=>publicApplicationHref(location.href,publicRouteContext,spaceMount);
const demo=new URLSearchParams(location.search).has('demo')||location.pathname.endsWith('/preview.html'),roomCacheKey=k=>roomStorageKey(k,{spaceId:publicRouteContext?.spaceId||new URLSearchParams(location.search).get('spaceId'),streamerSlug:publicRouteContext?.streamerSlug||new URLSearchParams(location.search).get('streamer')}),get=k=>{try{return JSON.parse(localStorage.getItem('papa-v2-'+(demo?'preview-':'')+roomCacheKey(k)));}catch{return null;}},put=(k,v)=>localStorage.setItem('papa-v2-'+(demo?'preview-':'')+roomCacheKey(k),JSON.stringify(['player','admin'].includes(k)&&deviceLogin?deviceLogin.persisted(v):v));
const initialPage=publicApplicationPage(location.href,publicRouteContext,spaceMount,get('adminTab'));
let state=empty(),full=null,session=get('player'),admin=get('admin'),draft=get('draft'),offset=0,busy=false,route=initialPage.route,tab=initialPage.tab,subtab=initialPage.subtab,selectedPlayer=initialPage.selectedPlayer,photoIndex=0,fateId=null,fateDraw=null,fateSeen=[],fateCategory='all',importRows=[],importKind='players',importText='',migrationPreview=null;
const streamerSlug=publicRouteContext?.streamerSlug||new URLSearchParams(location.search).get('streamer')||'papa';
let pendingNoticeTarget=parseNotificationTarget(location.href,{baseUrl:location.href,mountUrl:spaceMount}),noticeLanding=null;
let entryPending=!demo&&requiresSpaceEntry(roomContextHref(),spaceMount),
 entryController=null,entryChoices=[],entryOffset=0,entryTotal=0,entryMembershipCount=0,entryIdentity=null,legacyEntryRoomsLoaded=false;
const nativePlayerView={open:false,space:null,mode:'single',form:null,generation:0};
const nativePlayerProvisioner=createNativePlayerProvisioner({api,context:nativePlayerProvisionContext,onChange:renderNativePlayerProvision});
const publicLinks=createPublicLinkClient({api:deviceTransport});
const publicShare=createPublicShare({modal,toast});
const publicLinkSettings=createPublicLinkSettings({api,context:publicLinkSettingsContext,modal,toast,share:publicShare,onSaved:publicLinkSaved});
let tagsExpanded=false,drawnStreamerSong=null,eventPage=0,proxyDraft=null;let signatures={};let queueHistory=initialPage.queueHistory;const selectedQueue=new Set();
let lastFullRefreshAt=0;
const selectedSongs=new Set(),selectedFavorites=new Set(),selectedFavoriteRows=new Map(),selectedPlayers=new Set();
let favoriteSelectionIdentity='',playerSelectionIdentity='';
const listSorts={songs:'newest',book:'newest',queueCurrent:'newest',queueHistory:'newest',common:'newest',catalog:'newest',shared:'newest',players:'newest'};
function sortControl(key){const untagged=key==='songs'&&isAdmin()?state.songs.filter(x=>!songHasTag(x)&&(songVisibilityFilter==='all'||(songVisibilityFilter==='hidden')===!!x.hidden)).length:0;return '<div class="list-sort-rail" data-sort-list="'+h(key)+'">'+(key==='songs'&&isAdmin()?'<button type="button" class="untagged-toggle'+(songUntaggedOnly?' active':'')+'" data-act="songUntagged" aria-pressed="'+songUntaggedOnly+'" title="只顯示還沒有任何標籤的歌曲">無標籤（'+untagged+'）</button>':'')+'<span class="list-sort compact-sort" role="group" aria-label="排序">'+[['newest','最新'],['oldest','最舊']].map(([id,label],index)=>(index?'<span aria-hidden="true">｜</span>':'')+'<button type="button" data-list-sort="'+key+'" data-sort="'+id+'" aria-pressed="'+((listSorts[key]||'newest')===id)+'" class="'+((listSorts[key]||'newest')===id?'active':'')+'">'+label+'</button>').join('')+'</span></div>';}

let songUndo=null,songUndoTimer;
let filters={q:'',tags:[],language:''},pages={},adminQuery='',ledgerQuery='',galleryFilter='current';
// Player center: stored-song records live under 點歌歷史; the old player 存歌 tab redirects there.
let ledgerFilter='all',historyView='all',scrollToPlayerLedger=false;
const playerInputs={stored:'',all:''};
function playerManagementContext(){return {spaceId:state.currentStreamer?.spaceId||admin?.spaceId||'space-001',roomId:state.currentStreamer?.id||streamerSlug,revision:state.revision,actorKey:JSON.stringify([!!admin,admin?.role||null,admin?.accountId||null,admin?.streamer_id||null])};}
const playerManagement=createPlayerManager({api,initialSort:'newest',context:playerManagementContext,onChange:()=>{if(route==='admin'&&tab==='players'&&!selectedPlayer&&!playerArchiveView.open){const panel=$('#player-management');if(panel)panel.innerHTML=playerManagementPanel();}}});
const playerArchiveView={open:false,pending:new Set(),identity:''};
const archivedPlayers=createPlayerManager({api:body=>{if(!playerArchiveView.open||!isSuperAdmin())throw Error('請先登入 PA Party總裁');return api({...body,archived:true,management:true});},context:playerManagementContext,onChange:()=>{if(playerArchiveView.open&&isSuperAdmin()){const panel=$('#player-archive-panel');if(panel)panel.innerHTML=archivedPlayersPanel();}}});
const localPlayerManagement=()=>demo||!!(draft&&isAdmin());
const songFavorites=createSongFavorites({api,context:()=>({accountId:session?.accountId||null,playerId:session?.playerId||'__signed_out__',spaceId:state.currentStreamer?.spaceId||'space-001',roomId:state.currentStreamer?.id||streamerSlug,revision:state.revision}),onChange:()=>{syncFavoriteButtons();const panel=$('#favorites-panel');if(panel&&route==='center'&&session&&subtab==='favorites')panel.innerHTML=favoritesPanelHtml();paintElsewhere();paintMineCard();}});
function favoriteButton(id){if(!session||route==='admin'||demo||inNativeSpace())return '';const view=songFavorites.state(),active=view.flags[id]===true,pending=view.pendingSongIds.includes(id);return button(active?'♥':'♡','favoriteSet',id,'tiny favorite-song','aria-label="'+(active?'取消收藏':'加入收藏')+'" title="'+(active?'取消收藏':'加入收藏')+'" data-favorite="'+(!active)+'" aria-pressed="'+active+'" '+(pending?'disabled':''));}
function syncFavoriteButtons(){if(!session||route==='admin'||demo||inNativeSpace())return;const view=songFavorites.state();for(const el of document.querySelectorAll('[data-act=favoriteSet]')){const active=view.flags[el.dataset.id]===true;el.textContent=active?'♥':'♡';el.setAttribute('aria-label',active?'取消收藏':'加入收藏');el.title=active?'取消收藏':'加入收藏';el.dataset.favorite=String(!active);el.setAttribute('aria-pressed',String(active));el.disabled=view.pendingSongIds.includes(el.dataset.id);}}
function loadVisibleFavoriteFlags(){if(!session||route==='admin'||demo||inNativeSpace())return;const ids=[...new Set([...document.querySelectorAll('[data-act=favoriteSet]')].map(el=>el.dataset.id))].slice(0,50);if(ids.length)songFavorites.loadFlags(ids).catch(()=>{});}
function favoritesPanelHtml(){if(!session)return blank('請先登入');if(demo)return blank('收藏會儲存在你的正式玩家帳號。');const identity=favoritesIdentity();if(identity!==favoriteSelectionIdentity){selectedFavorites.clear();selectedFavoriteRows.clear();favoriteSelectionIdentity=identity;}const view=songFavorites.state(),n=selectedFavorites.size;return (favoritePicking?'<div class="batch-toolbar">'+button('本頁全選','favoriteSelectPage')+button('取消選取','favoriteClear')+'<small>已選 '+n+' 首</small>'+button('提歌','favoritesRequest','saved','tiny primary',n?'':'disabled')+button('現點','favoritesRequest','live','tiny',n?'':'disabled')+button('移除收藏','favoritesRemove','','tiny danger',n?'':'disabled')+'</div>':'')+(view.loading?blank('讀取收藏中…'):view.error?'<p class="error">'+h(view.error)+'</p>'+button('重新讀取','favoritesRetry'):view.rows.map(row=>loveSongHtml({...row,...song(row.songId)},{pick:favoritePicking})).join('')||'<p class="pc-none">還沒有最愛，按歌名旁的 ♡ 就會收在這裡。</p>')+(view.total>20||view.page?'<div class="pagination">'+button('上一頁','favoritesPage','-1','tiny',view.page&&!view.loading?'':'disabled')+'<small>第 '+(view.page+1)+' 頁 · 共 '+view.total+' 首收藏</small>'+button('下一頁','favoritesPage','1','tiny',(view.page+1)*20<view.total&&!view.loading?'':'disabled')+'</div>':'');}
let favoritePicking=false,loveTab='often',mineTab='often';
function loadFavorites(force=false){if(session&&!demo&&!inNativeSpace()&&(route==='center'&&subtab==='favorites'&&loveTab==='fav'||route==='home'&&mineTab==='fav'))songFavorites.load({force}).catch(()=>{});}
// 12.25-CENTER.1 一首歌一列：愛心、歌名、右邊直接提歌／現點。首頁「我的存歌」和玩家中心共用。
function loveSongHtml(s,{note='',pick=false,rank=0}={}){const c=crownFor(state,s.songId,clock());return '<div class="song pc-song">'+(pick?'<input type="checkbox" data-favorite-select="'+h(s.songId)+'" aria-label="選取 '+h(s.title)+'" '+(selectedFavorites.has(s.songId)?'checked':'')+'>':rank?'<span class="lv-no">'+rank+'</span>':favoriteButton(s.songId))+'<span class="pc-t"><b>'+h(s.title)+(c?' 👑':'')+'</b><small>'+h(songArtistLabel(s))+note+'</small></span><span class="actions song-actions">'+button('提歌','request',s.songId,'tiny','data-kind="saved"')+button('現點','request',s.songId,'tiny','data-kind="live"')+'</span></div>';}
const oftenSongs=id=>{try{return listenedSongs(state,id).filter(r=>r.requestable&&song(r.songId));}catch{return [];}};
// 首頁「我的存歌」：最常聽、最愛前三首，紀錄最近三筆；全部都用頁面本來就有的資料，最愛按了才讀。
function minePills(id){return '<span class="mc-pills">'+(venuePolicySettings(state.settings).radio_enabled?[['聲瑪','shengma'],['電台','radio']]:[['','']]).map(([name,pool])=>'<span>'+(name?name+' ':'')+'<b>'+balance(state,id,pool||undefined)+'</b> 首</span>').join('')+'</span>';}
function mineCardHtml(id){
 const reserved=reservedCredits(state,id),native=inNativeSpace(),tabs=[['often','最常聽'],...(native||demo?[]:[['fav','最愛']]),['log','紀錄']],tab=tabs.some(([k])=>k===mineTab)?mineTab:'often';let body='';
 if(tab==='often')body=oftenSongs(id).slice(0,3).map((r,i)=>loveSongHtml(song(r.songId),{rank:i+1})).join('')||'<p class="pc-none">還沒有唱過的歌，去歌本點一首吧 ♡</p>';
 else if(tab==='fav'){const view=songFavorites.state();body=view.rows.slice(0,3).map(r=>loveSongHtml(song(r.songId)||r)).join('')||'<p class="pc-none">'+(view.error?h(view.error):view.loading?'讀取中…':'還沒有最愛，按歌名旁的 ♡ 就會收在這裡。')+'</p>';}
 else body=playerTimeline(id).slice(0,3).map(x=>x.q?queueRowOnly(x.q,x.credits):ledgerItemHtml(x.l,false)).join('')||'<p class="pc-none">還沒有紀錄</p>';
 return (reserved?'<small class="mc-held">'+venueName(venuePolicySettings(state.settings).current_space)+'待唱保留 '+creditText(reserved)+' 首，唱完才扣</small>':'')+'<div class="pc-seg" role="group" aria-label="我的存歌">'+tabs.map(([k,name])=>button(name,'mineTab',k,tab===k?'active':'','aria-pressed="'+(tab===k)+'"')).join('')+'</div><div class="mc-list">'+body+'</div>'+button('看全部 ›','mineAll',tab,'mc-all');
}
function paintMineCard(){const box=$('#mine-card');if(box&&route==='home'&&me())box.innerHTML=mineCardHtml(me().playerId);}
// 12.25-LOVE.1 在別的主播收藏過／聽過、這位也會唱的歌。愛心收藏的永遠是「這位主播唱的這首」，這裡只提醒、不會自動按。
const elsewhere={key:'',at:0,data:null,loading:false,error:'',open:false};
const elsewhereKey=()=>JSON.stringify([session?.accountId,session?.playerId,state.currentStreamer?.spaceId,state.currentStreamer?.id]);
async function loadElsewhere(force=false){
 if(!session||demo||draft||inNativeSpace()||route!=='center'||subtab!=='favorites'||!crossRoomsOpen())return;const key=elsewhereKey(),v=elsewhere;
 if(v.key!==key)Object.assign(v,{key,at:0,data:null,error:'',open:false,loading:false});if(v.loading||!force&&v.data&&Date.now()-v.at<300000){paintElsewhere();return;}
 v.loading=true;v.error='';paintElsewhere();
 try{const result=await api({op:'lovedElsewhere'}),ok=(rows,check)=>Array.isArray(rows)&&rows.length<=20&&rows.every(r=>r&&typeof r.songId==='string'&&r.songId&&check(r));if(v.key!==key)return;
  if(!ok(result?.favs,r=>Array.isArray(r.rooms)&&r.rooms.every(n=>typeof n==='string'))||!ok(result?.heard,r=>Number.isSafeInteger(r.times)&&r.times>0))throw Error('跨主播的歌資料不正確');Object.assign(v,{data:{favs:result.favs,heard:result.heard},at:Date.now()});
 }catch(error){if(v.key===key)v.error=error.message||'讀取失敗';}finally{if(v.key===key){v.loading=false;paintElsewhere();}}
}
function elsewhereHtml(){
 const v=elsewhere;if(v.key!==elsewhereKey()||!v.data)return '';const flags=songFavorites.state().flags,fav=loveTab==='fav',rows=(fav?v.data.favs.filter(r=>flags[r.songId]!==true):v.data.heard).filter(r=>song(r.songId));if(!rows.length)return '';
 const shown=v.open?rows:rows.slice(0,5);
 return '<div class="pc-else"><h3>'+(fav?'你在別的主播收藏過':'在別的主播聽過')+'，'+h(hostName())+'也會唱</h3>'+shown.map(r=>loveSongHtml(song(r.songId),{note:fav?(r.rooms.length?' · 收藏了'+h(r.rooms.slice(0,3).join('、'))+'唱的':''):' · 聽過 '+r.times+' 次'})).join('')+(rows.length>5?button(v.open?'收起':'看全部 '+rows.length+' 首','elseMore','','mc-all'):'')+'</div>';
}
function paintElsewhere(){const box=$('#elsewhere-panel');if(!box)return;box.innerHTML=elsewhereHtml();loadVisibleFavoriteFlags();}
function lovedTabHtml(id){
 const native=inNativeSpace()||demo,tab=native?'often':loveTab;Object.assign(listeningView,{open:tab==='often',playerId:id,management:false});
 return '<section class="card pc-card"><div class="section-head"><h2>愛聽的歌</h2>'+(tab==='fav'?button(favoritePicking?'完成':'選多首','favoritePick','','tiny','aria-pressed="'+favoritePicking+'"'):'')+'</div>'+(native?'':'<div class="pc-chips" role="group" aria-label="愛聽的歌分類">'+[['often','最常聽'],['fav','♥ 最愛']].map(([k,name])=>button(name,'loveTab',k,tab===k?'active':'','aria-pressed="'+(tab===k)+'"')).join('')+'</div>')+(tab==='fav'?'<div id="favorites-panel">'+favoritesPanelHtml()+'</div>':'<div id="listening-panel">'+listeningPanelHtml()+'</div>')+'<div id="elsewhere-panel">'+elsewhereHtml()+'</div></section>';
}
function loadLovedTab(){if(route!=='center'||subtab!=='favorites'||!session)return;if($('#listening-panel')&&!listeningView.management)loadListeningPage(session.playerId,false,listeningView.page).catch(()=>{});loadElsewhere().catch(()=>{});}
async function setSongFavorite(id,favorite){if(!session)return loginDialog();if(demo)return toast('收藏會儲存在你的正式玩家帳號。');const result=await songFavorites.setFavorite(id,favorite);if(result?.favorite!==undefined)toast(result.favorite?'已加入我的最愛':'已取消收藏');if(result?.favorite!==undefined)loadFavorites(true);}

const listeningView={scope:'',cache:new Map(),open:false,playerId:null,management:false,page:0};
function listeningScope(id,management=false){const actor=management?admin:session;if(!actor||!id||management&&!isAdmin()||!management&&actor.playerId!==id)return '';return JSON.stringify([actor.role||'player',actor.accountId||null,actor.playerId||null,actor.streamer_id||null,state.currentStreamer?.spaceId||actor.spaceId||'space-001',state.currentStreamer?.id||streamerSlug,state.revision,id,management]);}
function listeningKey(id,management,page,limit){return listeningScope(id,management)+':'+limit+':'+page;}
function listeningRowsHtml(rows,management=false){return rows.map(row=>!management&&row.requestable?loveSongHtml(song(row.songId)||row,{note:' · 聽過 '+row.listenedCount+' 次'}):'<div class="song pc-song"><span class="pc-t"><b>'+h(row.title)+'</b><small>'+h(row.artist)+' · 聽過 '+row.listenedCount+' 次'+(row.requestable?'':' · 目前無法點歌')+'</small></span></div>').join('')||'<p class="pc-none">還沒有唱完的歌，點一首來聽吧 ♡</p>';}
function listeningPanelHtml(){const view=listeningView,entry=view.cache.get(listeningKey(view.playerId,view.management,view.page,20));return (entry?.loading?'<p class="pc-none" role="status">讀取中…</p>':entry?.error?'<p class="error">'+h(entry.error)+'</p>'+button('重新讀取','listeningRetry'):listeningRowsHtml(entry?.rows||[],view.management))+((entry?.total||0)>20||view.page?'<div class="pagination">'+button('上一頁','listeningPage','-1','tiny',view.page&&!entry?.loading?'':'disabled')+'<small>第 '+(view.page+1)+' 頁 · 共 '+(entry?.total||0)+' 首</small>'+button('下一頁','listeningPage','1','tiny',(view.page+1)*20<(entry?.total||0)&&!entry?.loading?'':'disabled')+'</div>':'');}
function renderListeningPanels(){const panel=$('#listening-panel');if(listeningView.open&&panel){panel.innerHTML=listeningPanelHtml();loadVisibleFavoriteFlags();}}
function loadListeningPage(id,management=false,page=0,limit=20,force=false){
 if(!Number.isSafeInteger(page)||page<0||page*limit>10000000||limit!==20)throw Error('常聽歌單頁碼不正確');
 const scope=listeningScope(id,management);if(!scope)return Promise.resolve();
 const view=listeningView;if(scope!==view.scope){view.scope=scope;view.cache.clear();}
 const key=listeningKey(id,management,page,limit),existing=view.cache.get(key);if(existing?.pending)return existing.pending;if(!force&&existing){renderListeningPanels();return Promise.resolve();}
 const entry={rows:[],total:0,loading:true,error:'',pending:null},visible=()=>view.open&&!!$('#listening-panel')&&view.playerId===id&&view.management===management&&view.page===page;
 const active=()=>scope===listeningScope(id,management)&&scope===view.scope&&view.cache.get(key)===entry;
 view.cache.set(key,entry);while(view.cache.size>4)view.cache.delete(view.cache.keys().next().value);renderListeningPanels();
 const pending=Promise.resolve().then(()=>{if(!active()||!visible())return null;if(demo||draft&&management){const rows=listenedSongs(state,id);return {rows:rows.slice(page*limit,(page+1)*limit),total:rows.length};}return api({op:'listeningHistoryPage',playerId:id,page,limit});}).then(result=>{
  if(!active())return;if(!result){view.cache.delete(key);return;}
  if(!Array.isArray(result.rows)||result.rows.length>limit||!Number.isSafeInteger(result.total)||result.total<result.rows.length)throw Error('常聽歌單資料不正確');
  const ids=new Set(),rows=result.rows.map(row=>{if(!row||typeof row.songId!=='string'||!row.songId||row.songId.length>128||ids.has(row.songId)||typeof row.title!=='string'||!row.title||row.title.length>1000||typeof row.artist!=='string'||row.artist.length>1000||!Number.isSafeInteger(row.listenedCount)||row.listenedCount<1||typeof row.requestable!=='boolean')throw Error('常聽歌曲資料不正確');ids.add(row.songId);return {songId:row.songId,title:row.title,artist:row.artist,listenedCount:row.listenedCount,requestable:row.requestable};});
  Object.assign(entry,{rows,total:result.total,loading:false,pending:null});renderListeningPanels();
 }).catch(error=>{if(!active())return;Object.assign(entry,{rows:[],total:0,loading:false,error:error.message||'讀取失敗',pending:null});renderListeningPanels();});entry.pending=pending;return pending;
}

function playerManagementPanel(){if(inNativeSpace())void loadNativeLogins();const identity=playerArchiveIdentity();if(identity!==playerSelectionIdentity){selectedPlayers.clear();playerSelectionIdentity=identity;}const view=playerManagement.state(),mode=view.mode,q=localPlayerManagement()?playerInputs[mode]:view.q;let content;if(localPlayerManagement()){adminQuery=q;content=playerResults(mode);}else{content=view.loading?blank('讀取玩家中…'):view.error?'<p class="error">'+h(view.error)+'</p>'+button('重新讀取','playersRetry'):playerRowsHtml(view.rows)+'<div class="pagination">'+button('上一頁','playersPage','-1','tiny',view.page?'':'disabled')+'<small>第 '+(view.page+1)+' 頁 · 共 '+view.total+' 位</small>'+button('下一頁','playersPage','1','tiny',(view.page+1)*20<view.total?'':'disabled')+'</div>';}return '<div class="pl-head"><div class="catalog-membership-tabs">'+button('有存歌的玩家','playersMode','stored',mode==='stored'?'tiny active':'tiny')+button('全部玩家','playersMode','all',mode==='all'?'tiny active':'tiny')+'</div>'+(inNativeSpace()?(nativeLogins.canManage?button('＋ 新增玩家','nativePlayerAdd','','tiny primary'):''):button('＋ 新增玩家','editPlayer','','tiny primary'))+'</div><div class="toolbar player-search-toolbar catalog-search-row">'+'<input id="player-query" type="search" maxlength="100" placeholder="🔍 名稱、ID、曾用名都可以" aria-label="搜尋玩家" value="'+h(q)+'">'+button('搜尋','playersSearch')+'</div><div class="sb-tools">'+(inNativeSpace()?'':button('📥 批量匯入玩家','import','players','tiny cf-link'))+(isSuperAdmin()?button('已封存玩家','playerArchives','','tiny cf-link')+button('本頁全選','playersSelectPage','','tiny cf-link')+button('取消選取','playersClear','','tiny cf-link')+button('封存已選 '+selectedPlayers.size+' 位','playersArchiveBatch','','tiny danger',selectedPlayers.size?'':'disabled'):'')+'</div>'+sortControl('players')+'<div id="player-results">'+content+'</div>';}
// New-Space player logins (codes only, never passwords), read once per room and manager.
const nativeLogins={key:'',loading:false,canManage:false,codes:new Map(),error:''};
function nativeLoginsKey(){return JSON.stringify([state.currentStreamer?.spaceId,state.currentStreamer?.id,admin?.accountId,admin?.sessionId||admin?.token]);}
async function loadNativeLogins(force=false){
 if(!inNativeSpace()||!isAdmin()||demo)return;const key=nativeLoginsKey();if(!force&&(nativeLogins.key===key||nativeLogins.loading))return;
 Object.assign(nativeLogins,{key,loading:true,error:''});
 try{const r=await api({op:'spacePlayerLogins',management:true});if(nativeLogins.key!==key)return;nativeLogins.canManage=r.canManage===true;nativeLogins.codes=new Map((r.logins||[]).map(x=>[x.playerId,x]));}
 catch(error){if(nativeLogins.key===key)nativeLogins.error=error.message;}
 finally{if(nativeLogins.key===key){nativeLogins.loading=false;const panel=$('#player-management');if(panel&&route==='admin'&&tab==='players'&&!selectedPlayer)panel.innerHTML=playerManagementPanel();}}
}
function nativeLoginText(p){if(!inNativeSpace())return '';const login=nativeLogins.codes.get(p.playerId);return login?' · 🔑 '+h(login.loginCode)+(login.enabled?'':'（已停止登入）'):nativeLogins.canManage?' · 🔑 尚未設定登入':'';}
function nativePlayerAdd(){modal('新增玩家',`<div class="form-grid">${field('name','玩家名稱','','text','required maxlength="200"')}${field('ids','平台 ID（選填，多個用逗號分開）','')}${field('loginCode','玩家登入代碼','','text','required maxlength="40" autocapitalize="none" autocomplete="off" spellcheck="false"')}${field('password','玩家密碼（4～72 字）','','text','required minlength="4" maxlength="72" autocomplete="off"')}${area('note','備註（選填）','')}</div><p class="muted">登入代碼用小寫英文、數字、- 或 _（2～40 字），在你的空間裡不能重複。請把登入代碼和密碼交給玩家，玩家只能登入你的空間。</p>`,async f=>{
 // Adding a player is independent of other edits: read the latest revision first.
 await refresh(true);const r=await api({op:'spacePlayerCreate',management:true,revision:state.revision,name:String(f.get('name')||'').trim(),ids:String(f.get('ids')||''),loginCode:String(f.get('loginCode')||'').trim(),password:String(f.get('password')||''),note:String(f.get('note')||'')});
 // A new player has no stored songs yet, so show 全部玩家 where they appear.
 await refresh(true);if(playerManagement.state().mode!=='all')playerManagement.setMode('all');await loadNativeLogins(true);render();toast('已新增玩家「'+r.name+'」，登入代碼 '+r.loginCode);
});}
function nativePlayerLogin(id){const p=state.players.find(x=>x.playerId===id)||playerManagement.state().rows?.find(x=>x.playerId===id)||{playerId:id,name:'玩家'},login=nativeLogins.codes.get(id);
 modal('登入設定・'+p.name,`${field('loginCode','玩家登入代碼',login?.loginCode||'','text','required maxlength="40" autocapitalize="none" autocomplete="off" spellcheck="false"')}${field('password',login?'設定新密碼（不改請留空）':'玩家密碼（4～72 字）','','text',(login?'':'required ')+'maxlength="72" autocomplete="off"')}${check('enabled','允許這位玩家登入',login?login.enabled:true)}<p class="muted">改登入代碼、改密碼或停止登入後，這位玩家目前的登入會失效，需要用新的資料重新登入。</p><hr>${button('移除玩家','nativePlayerRemove',id,'tiny danger')}<p class="muted">移除後玩家無法再登入，點歌與存歌紀錄會保留。</p>`,async f=>{
  const password=String(f.get('password')||'');
  await api({op:'spacePlayerAccess',management:true,playerId:id,loginCode:String(f.get('loginCode')||'').trim(),...(password?{password}:{}),enabled:f.has('enabled')});
  await loadNativeLogins(true);toast('已儲存「'+p.name+'」的登入設定');
 });}
async function nativePlayerRemove(id){const p=state.players.find(x=>x.playerId===id)||{name:'這位玩家'};if(!confirm('確定移除「'+p.name+'」？移除後無法再登入，紀錄會保留。'))return;
 await refresh(true);await api({op:'spacePlayerAccess',management:true,playerId:id,remove:true,revision:state.revision});$('#dialog')?.close();await refresh(true);await loadNativeLogins(true);toast('已移除「'+p.name+'」');}
function playerRowsHtml(rows){return rows.map(p=>'<div class="song pl-row">'+(isSuperAdmin()?'<input type="checkbox" data-player-select="'+h(p.playerId)+'" aria-label="選取 '+h(p.name)+'" '+(selectedPlayers.has(p.playerId)?'checked':'')+'>':'')+'<div class="info" data-act="playerDetail" data-id="'+h(p.playerId)+'"><b>'+h(p.name)+(p.test?' 🧪':'')+'</b><small>ID '+h((p.ids||[]).join('、')||'—')+nativeLoginText(p)+'</small><div class="pl-stats"><span title="存歌">💾 '+(p.storedCredits??balance(state,p.playerId))+'</span><span title="冠歌">👑 '+state.crowns.filter(c=>c.playerId===p.playerId).length+'</span><span title="卡片">🖼️ '+state.cards.filter(c=>c.playerId===p.playerId).length+'</span><span title="已唱">🎤 '+state.queue.filter(q=>q.playerId===p.playerId&&q.status==='completed'&&!q.test).length+'</span></div></div>'+(inNativeSpace()&&nativeLogins.canManage?button('登入設定','nativePlayerLogin',p.playerId,'tiny'):'')+button('查看 ›','playerDetail',p.playerId,'tiny cf-link')+'</div>').join('')||blank('沒有符合的玩家');}
function loadPlayerManagement(force=false){if(!localPlayerManagement()&&!playerArchiveView.open)playerManagement.load({force}).catch(()=>{});}
function playerArchiveIdentity(){const c=playerManagementContext();return JSON.stringify([c.spaceId,c.roomId,c.actorKey]);}
function archivedPlayersPanel(){const view=archivedPlayers.state();return '<div class="toolbar player-search-toolbar"><input id="player-archive-query" type="search" maxlength="100" aria-label="搜尋已封存玩家" placeholder="名稱、ID、曾用名" value="'+h(view.q)+'">'+button('搜尋','playerArchivesSearch')+'</div>'+(view.loading?blank('讀取已封存玩家中…'):view.error?'<p class="error">'+h(view.error)+'</p>'+button('重新讀取','playerArchivesRetry'):view.rows.map(p=>'<div class="song"><div class="info"><b>'+h(p.name)+'</b><small>'+h(p.ids.join('、'))+'</small></div>'+button('恢復玩家','playerRestore',p.playerId,'tiny',playerArchiveView.pending.size?'disabled':'')+'</div>').join('')||blank('沒有已封存玩家'))+'<div class="pagination">'+button('上一頁','playerArchivesPage','-1','tiny',view.page&&!view.loading?'':'disabled')+'<small>第 '+(view.page+1)+' 頁 · 共 '+view.total+' 位</small>'+button('下一頁','playerArchivesPage','1','tiny',(view.page+1)*20<view.total&&!view.loading?'':'disabled')+'</div>';}
async function openPlayerArchives(){if(!isSuperAdmin())throw Error('請先登入 PA Party總裁');if(localPlayerManagement())throw Error('封存管理請使用正式連線');playerArchiveView.open=true;playerArchiveView.identity=playerArchiveIdentity();archivedPlayers.setMode('all');modal('已封存玩家','<p class="muted">玩家的存歌與歷史都保留，恢復後即可再次點歌。</p><div id="player-archive-panel">'+archivedPlayersPanel()+'</div>');$('#dialog').addEventListener('close',()=>{playerArchiveView.open=false;render();},{once:true});await archivedPlayers.load();}
async function changePlayerArchived(id,archived){
 if(!isSuperAdmin()||!admin.accountId)throw Error('請先登入 PA Party總裁');if(localPlayerManagement())throw Error('封存管理請使用正式連線');
 if(typeof id!=='string'||!id||id.length>128||typeof archived!=='boolean')throw Error('玩家資料不正確');
 if(playerArchiveView.pending.size)return;
 const context=playerManagementContext(),identity=JSON.stringify([context.spaceId,context.roomId,context.actorKey]),revision=context.revision;
 const active=()=>isSuperAdmin()&&JSON.stringify([playerManagementContext().spaceId,playerManagementContext().roomId,playerManagementContext().actorKey])===identity;
 if(!confirm(archived?'封存此玩家？存歌、點歌與歷史都會保留；恢復前不能新增點歌。':'恢復此玩家的點歌使用權？既有存歌與歷史保持不變。'))return;
 if(!active())return;playerArchiveView.pending.add(id);
 try{
  const result=await api({op:'playerArchive',playerId:id,archived,revision,management:true});
  if(!active())return;
  if(!result||result.playerId!==id||result.archived!==archived||typeof result.changed!=='boolean'||!Number.isSafeInteger(result.revision)||result.revision<revision)throw Error('玩家封存結果不正確');
  if(state.revision>result.revision){toast('玩家資料已再次更新，請查看最新列表');return;}
  const target=state.players.find(p=>p.playerId===id);if(target)target.archived=archived;state.revision=result.revision;
  toast(archived?'玩家已封存，存歌與歷史保留':'玩家已恢復');
  if(playerArchiveView.open)await archivedPlayers.load({force:true});else render();
 }finally{playerArchiveView.pending.delete(id);if(playerArchiveView.open&&active()){const panel=$('#player-archive-panel');if(panel)panel.innerHTML=archivedPlayersPanel();}}
}

let songCatalogStatusFilter='all',songVisibilityFilter='visible',songUntaggedOnly=false;
const songHasTag=s=>(s.tags||[]).some(t=>t!=='新練');
const catalogView={membership:'all',membershipViews:new Map(),sort:'newest',versionLabel:'',section:'singles',groups:[],counts:{},language:'',versionKind:'',filterOptions:{},versionSelected:new Set(),versionRows:new Map(),lyricsFilter:'all',issueStatus:'pending',page:0,pageSize:20,selectedRows:new Map(),items:[],total:0,hasMore:false,loaded:false,loading:false,error:'',selected:new Set(),selectedSources:new Map(),selectedVariants:new Map(),search:'',templates:null,scanCursor:'',scanTotal:0,scanning:false,scanComplete:false};
const catalogTabStates=new Map();
const sharedBrowse={membership:'missing',membershipViews:new Map(),sort:'newest',versionKind:'',versionLabel:'',filterOptions:{},inactive:false,q:'',language:'',performerType:'',searchMode:'metadata',page:0,pageSize:20,items:[],total:0,hasMore:false,loading:false,error:'',selected:new Set(),selectedRows:new Map(),generation:0,reviewIds:null,linkSongId:null};
const crossView={key:'',generation:0,page:0,rows:[],total:0,loading:false,error:'',open:false,selected:new Map(),drafts:new Map(),submitted:false};
const ownQueue=createOwnQueue({identity:ownQueueIdentity,read:body=>api({op:'ownQueuePage',...body}),onChange:renderOwnQueue});let ownReplacement=null;
// 12.25-BAR.1 玩家「排隊中」浮窗與首頁「我的存歌」卡片共用的待播資料（跟玩家中心的清單分開，不影響那邊的頁碼和勾選）。
const ownBar=createOwnQueue({identity:ownQueueIdentity,read:body=>api({op:'ownQueuePage',...body}),onChange:()=>paintOwnBar()});const ownBarView={open:false,busy:false,at:0,key:'',sig:''};
const commonBook={sort:'newest',versionLabel:'',q:'',language:'',performerType:'',versionKind:'',options:{languages:[],performerTypes:[],versionKinds:[]},page:0,rows:[],total:0,loading:false,error:'',generation:0,timer:null};let pendingCommonRequest=null;
let sharedLyricHistory={variantId:null,rows:[]};
const roomLanguages={data:null,loadedAt:0,loading:false};
const roomSearch={book:null,home:null,songs:null,unsupported:false,generation:0,timer:null,cache:new Map()};
if(!admin?.device&&admin?.until<Date.now()){admin=null;put('admin',null);}if(!admin)draft=null;
const isSuperAdmin=()=>!!admin&&['admin','super_admin'].includes(admin.role);
const clock=()=>stamp(Date.now()+offset),me=()=>state.players.find(p=>p.playerId===session?.playerId),isAdmin=()=>!!admin&&route==='admin',actor=()=>isAdmin()?{role:'admin'}:session?{role:'player',playerId:session.playerId,loginId:session.loginId}:null;
const button=(label,act,id='',cls='tiny',extra='')=>`<button type="button" class="${cls}" data-act="${act}" data-id="${h(id)}" ${extra}>${label}</button>`;
const blank=(text='還沒有紀錄，先留個位置 ♡')=>`<div class="empty">${h(text)}</div>`;
const money=n=>Number(n||0).toLocaleString('zh-TW');
const time=x=>x&&Number.isFinite(timeValue(x))?new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(timeValue(x))):'舊時間待核對';
const dateInput=x=>x?new Date(timeValue(x)+8*3600000).toISOString().slice(0,16):'';
const isoInput=x=>x?stamp(timeValue(x)):null;
const dayLabel=x=>{const d=liveDay(x,roomRollover(state)).split('-');return `${+d[1]}/${+d[2]} 場`;};
const playerName=id=>state.players.find(p=>p.playerId===id)?.name||state.crowns.find(c=>c.playerId===id)?.ownerName||'玩家';
const song=id=>state.songs.find(s=>s.songId===id);
const songArtistLabel=s=>{const version=s.version||(s.catalogVariantId?'原版':'');return String(s.artist||'')+(version?'（'+version+'）':'');};
const songLabel=s=>s.title+'－'+songArtistLabel(s);
const plays=s=>isAdmin()?songPlays(state,s.songId):s.plays||0;
const statusName={pending:'🎁 待確認禮物',waiting:'⏳ 待唱',completed:'🎤 已完成',cancelled:'已取消',stored:'💾 已轉存歌'};
const chatter={success:['收到啦～等等唱 🎤','聲帶收到通知啦 ♡','歌已排好，耳朵準備～'],empty:['歌本翻爛了，真的沒有 🥹','這首還沒住進歌本～','找不到耶，去許願池試試 ♡'],cancel:['先讓這首休息一下～','好，這次先跳過 ♡','已取消，下首見～'],center:['你的點歌小天地 ♡','耳朵的快樂都在這裡～','看看今天累積了什麼 ✨'],full:['本小時滿啦，整點再來 ♡','先住手，歌單真的滿了～','額度休息中，現點還可以～'],paused:['{streamer}休息一下，等等再來 ♡','聲帶放風中，稍等一下～','先陪我休息一小下 ♡'],noCredit:['存歌袋空空，風吹進去都有回音。','存歌用完啦，補一點再來 ♡','口袋沒有歌了耶～'],busy:['歌單熱鬧中，慢慢唱給你聽～','待播有點多，先坐好 ♡','聲帶努力趕路中 🎤']};
const hostName=()=>streamerName(state.currentStreamer),hostText=text=>streamerText(text,state.currentStreamer);
const say=k=>hostText(chatter[k][Math.floor(Math.random()*chatter[k].length)]);
const overlayFeedback=installOverlayFeedback({document,window});
function toast(text){overlayFeedback.notify(text);}
function modal(title,body,submit,submitLabel){const okText=submitLabel||(/登入/.test(title)&&!/設定/.test(title)?'登入':'儲存');$('#dialog').innerHTML=`<div class="dialog-head"><h2>${h(title)}</h2>${button('✕','close','','','aria-label="關閉"')}</div><div class="dialog-body ${submit?'dialog-form-body':''}">${submit?'<form id="modal-form"><div class="dialog-fields">':''}${body}<p class="error" id="dialog-error"></p>${submit?'</div><div class="actions dialog-actions"><button type="button" data-act="close">取消</button><button class="primary" type="submit">'+h(okText)+'</button></div></form>':''}</div>`;const launch=$('#dialog').querySelector?.('.allocation-launch-row'),footer=$('#dialog').querySelector?.('.dialog-actions');if(launch&&footer?.prepend)footer.prepend(launch);if(!$('#dialog').open)$('#dialog').showModal();if(submit){let sending=false,uncertain=false;$('#modal-form').onsubmit=async e=>{e.preventDefault();if(sending||uncertain)return;sending=true;const form=e.currentTarget,submitButton=form.querySelector('[type=submit]'),active=()=>$('#modal-form')===form&&$('#dialog').open;submitButton.disabled=true;const idleText=submitButton.textContent;submitButton.textContent='⏳ '+idleText+'中…';submitButton.classList?.add('is-busy');try{await submit(new FormData(form),form);if(active())$('#dialog').close();}catch(e){uncertain=!!e.outcomeUnknown;if(!active())return;$('#dialog-error').textContent=e.message;if(e.liveSongId)$('#dialog-error').insertAdjacentHTML('beforeend','<div class="actions">'+button('前往現點','request',e.liveSongId,'primary','data-kind="live"')+'</div>');}finally{sending=false;submitButton.classList?.remove('is-busy');submitButton.disabled=uncertain;submitButton.textContent=uncertain?'請先確認最新紀錄':idleText;}};}}
const field=(name,label,value='',type='text',extra='')=>`<label>${h(label)}<input name="${name}" type="${type}" value="${h(value)}" ${extra}></label>`;
const area=(name,label,value='')=>`<label class="full">${h(label)}<textarea name="${name}">${h(value)}</textarea></label>`;
const nativeSelect=(name,label,values,value)=>`<label>${h(label)}<select name="${name}">${values.map(v=>{const [id,text]=Array.isArray(v)?v:[v,v];return `<option value="${h(id)}" ${String(value)===String(id)?'selected':''}>${h(text)}</option>`;}).join('')}</select></label>`;
const check=(name,label,on=false)=>`<label class="check-row"><input type="checkbox" name="${name}" ${on?'checked':''}>${h(label)}</label>`;
const formData=f=>Object.fromEntries(f.entries());
function paginate(items,key,size=10){const max=Math.max(1,Math.ceil(items.length/size));pages[key]=Math.min(Math.max(1,pages[key]||1),max);return {rows:items.slice((pages[key]-1)*size,pages[key]*size),nav:`<div class="pagination">${button('上一頁','page',key,'tiny',`data-step="-1" ${pages[key]===1?'disabled':''}`)}<label class="page-jump">第 <input type="number" min="1" max="${max}" value="${pages[key]}" data-page-key="${h(key)}" aria-label="輸入頁碼"> 頁 / 共 ${max} 頁</label>${button('跳頁','jumpPage',key)}${button('下一頁','page',key,'tiny',`data-step="1" ${pages[key]===max?'disabled':''}`)}</div>`};}
function managerSessionExpired(response,data){return response.status===401||data?.code==='AUTH_EXPIRED'||['登入已到期，請重新登入','請重新登入管理','請使用總裁密碼重新登入','請先登入管理','請先登入'].includes(data?.error);}
function discardManagerSession(token){
 if(typeof token==='object'?(!token||admin!==token):(!token||admin?.token!==token))return false;
 const rooms=state.streamers,currentRoom=state.currentStreamer;
 admin=null;draft=null;full=null;signatures={};selectedPlayer=null;state=empty();state.streamers=rooms;state.currentStreamer=currentRoom;
 put('admin',null);put('draft',null);
 // Drafts contain management data and must not reappear under a later manager identity.
 for(const key of Object.keys(localStorage))if(key.startsWith('papa-v2-'+(demo?'preview-':'')+'draft-'))localStorage.removeItem(key);
 if(route==='admin'){route='home';location.hash='home';}
 document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());header();$('#app').innerHTML=card('請重新登入管理','<p>管理登入已失效，請重新輸入密碼。</p>'+button('主播後台','admin'),true);
 return true;
}
async function deviceTransport(body){
 const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json',apikey:PUBLISHABLE_KEY},body:JSON.stringify({streamer:streamerSlug,...body})}),data=await r.json();
 if(!r.ok||data.error)throw Object.assign(new Error(data.error||'連線失敗'),{authExpired:r.status===401||data.code==='AUTH_EXPIRED'||/(?:裝置)?登入已到期|MEMBERSHIP_|ACCOUNT_DISABLED|SESSION_ACCOUNT_MISMATCH/.test(data.error||'')});
 return data;
}
function acceptSessionIdentity(identity,verified){
 if(!identity||identity.device||!verified)return;
 const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
 const role=identity.role||(identity.token?.startsWith('player:')?'player':null);
 if(Object.keys(verified).some(key=>!['role','accountId','spaceId','playerId','streamerId'].includes(key))
  ||verified.role!==role||!uuid.test(verified.accountId||'')
  ||identity.accountId&&identity.accountId!==verified.accountId
  ||role==='player'&&(verified.playerId!==identity.playerId||typeof verified.spaceId!=='string'||!verified.spaceId||verified.streamerId!==null)
  ||role==='streamer_admin'&&(!(identity.streamer_id||identity.streamerId)||verified.streamerId!==(identity.streamer_id||identity.streamerId)||typeof verified.spaceId!=='string'||!verified.spaceId||verified.playerId!==null)
  ||role==='super_admin'&&(verified.spaceId!==null||verified.playerId!==null||verified.streamerId!==null)
  ||!['player','streamer_admin','super_admin'].includes(role)
  ||identity.spaceId&&verified.spaceId&&identity.spaceId!==verified.spaceId)throw Error('登入身分已變更，請重新登入');
 identity.accountId=verified.accountId;
 if(verified.spaceId)identity.spaceId=verified.spaceId;
 if(identity===admin)put('admin',identity);else if(identity===session)put('player',identity);
}
if(!demo)deviceLogin=createWebDeviceLogin({transport:deviceTransport,appVersion:'space-foundation-1008'});
function saveEntryIdentity(identity){
 if(identity?.role==='player'){session=identity;put('player',session);}
 else {admin=identity;put('admin',admin);}
}
function showSpaceEntry(result=null){
 if(!state.currentStreamer)state=publicView(upgradePlatform(empty()),null,clock(),'papa');
 header();entryChoices=result?.spaces||[];entryTotal=Number.isSafeInteger(result?.total)&&result.total>=entryChoices.length?result.total:entryChoices.length;if(!entryTotal)entryOffset=0;
 if(nativePlayerView.open&&!nativePlayerProvisionContext().active){const form=nativePlayerView.form;closeNativePlayerProvision();if(form&&$('#native-player-form')===form)$('#dialog').close();}
 const choices=entryChoices.map(space=>'<span class="actions">'+button(h(space.name),'enterSpace',space.id,'tiny')+(admin?.role==='super_admin'&&entryIdentity?.accountId===admin.accountId?button('大廳網址','entryHallLink',space.id,'tiny')+button('主播網址','entryStreamerLink',space.id,'tiny'):'')+(nativePlayerEntryAuthority()&&space.id!=='space-001'?button('新增玩家','nativePlayerPrepare',space.id,'tiny')+button('批量匯入玩家','nativePlayerBatchPrepare',space.id,'tiny'):'')+'</span>').join('');
 $('#app').innerHTML=card('PA Party',!entryIdentity
  ?'<p>登入後進入你已加入的空間。</p><div class="actions">'+button('登入','login','','primary')+button('管理登入','admin')+'</div>'
  :choices?'<p>選擇你的空間。</p><div class="actions">'+choices+'</div>'+((entryOffset||result.hasMore)?'<div class="pagination" data-jump-ready="true">'+button('上一頁','entryPage','-1','tiny',entryOffset?'':'disabled')+'<small>第 '+(Math.floor(entryOffset/50)+1)+' 頁 · 共 '+entryTotal+' 個空間</small>'+button('下一頁','entryPage','1','tiny',result.hasMore?'':'disabled')+'<label class="page-jump">頁碼<input type="number" min="1" max="'+Math.max(1,Math.ceil(entryTotal/50))+'" value="'+(Math.floor(entryOffset/50)+1)+'" aria-label="跳至空間頁碼" data-remote-page="entryPage"></label><button type="button" data-remote-jump="entryPage">跳頁</button></div>':'')
  :'<p>目前沒有可進入的空間。請聯絡管理者確認使用權限。</p><div class="actions">'+button('登出',entryIdentity.role==='player'?'logout':'adminLogout')+'</div>',true);
}
async function enterSpace(space){
 if(!entryIdentity)throw Error('請先登入');
 let next;
 if(entryIdentity.device)next=await entryController.enter(space);
 else {if(space.id!=='space-001')throw Error('此瀏覽器尚不支援跨空間登入，請使用支援安全裝置登入的瀏覽器');next={identity:entryIdentity,url:spaceDestination(location.href,spaceMount,space,{page:route==='admin'?'admin':'home'})};}
 saveEntryIdentity(next.identity);draft=null;signatures={};roomSearch.generation++;clearTimeout(roomSearch.timer);
 if(new URL(next.url).href!==location.href){location.replace(next.url);return false;}
 entryPending=false;return true;
}
async function openSpaceEntry({list=false,offset=0}={}){
 entryPending=true;entryOffset=offset;entryIdentity=route==='admin'?admin:session||admin;
 if(!entryIdentity){showSpaceEntry();return false;}
 let result;
 if(entryIdentity.device){
  if(!deviceLogin)throw Error('請使用原本登入裝置');
  entryController=createWebSpaceEntry({deviceLogin,transport:deviceTransport,identity:entryIdentity,url:roomContextHref(),mountUrl:spaceMount});
  result=await entryController.resolve({list,offset});entryIdentity={...entryIdentity,...result.identity};saveEntryIdentity(entryIdentity);
 }else {
  const current=entryIdentity,slug=list?null:requestedSpace(roomContextHref(),spaceMount),response=await deviceTransport({op:'spaceEntry',token:current.token,slug,streamer:current.streamerSlug||streamerSlug,limit:50,offset});
  if(current!==entryIdentity||current!==admin&&current!==session)throw Error('登入身分已變更，請重新操作');
  acceptSessionIdentity(current,response.sessionIdentity);
  result={...response,...chooseSpaceEntry(response,list?{}:entryIdentity,slug)};
 }
 entryMembershipCount=result.membershipCount||0;
 if(result.kind==='destination')return enterSpace(result.space);
 showSpaceEntry(result);return false;
}
function nativePlayerProvisionContext(){
 const space=nativePlayerView.space;
 return {active:!!(nativePlayerView.open&&nativePlayerEntryAuthority()&&entryChoices.includes(space)&&(!nativePlayerView.form||nativePlayerView.form.isConnected&&$('#native-player-form')===nativePlayerView.form&&$('#dialog')?.open)),
  role:admin?.role,accountId:admin?.accountId,spaceId:space?.id,roomId:space?.streamerId};
}
function closeNativePlayerProvision(){nativePlayerView.open=false;nativePlayerView.space=null;nativePlayerView.mode='single';nativePlayerView.form=null;nativePlayerView.generation++;nativePlayerProvisioner.reset();}
function nativePlayerEntryAuthority(){return !!(entryPending&&!demo&&!draft&&admin?.role==='super_admin'&&admin.accountId&&entryIdentity?.role==='super_admin'&&entryIdentity.accountId===admin.accountId);}
function nativePlayerProvisionPanel(){
 const view=nativePlayerProvisioner.state();
 const batch=nativePlayerView.mode==='batch',target=batch?view.batch.rows[view.batch.activeIndex]:null;
 const selected=batch?target?.binding:view.rows.find(row=>row.accountId===view.selectedAccountId),pages=Math.max(1,Math.ceil(view.total/20)),locked=view.loading||view.saving;
 return '<div class="toolbar native-player-search-toolbar"><input id="native-player-query" type="search" maxlength="100" aria-label="搜尋可建檔玩家" placeholder="搜尋已加入空間的玩家" value="'+h(view.q)+'" '+(view.saving?'disabled':'')+'>'+button('搜尋','nativePlayerSearch','','tiny',view.loading||view.saving?'disabled':'')+'</div>'+
  '<div class="native-player-candidate-list">'+(view.loading?blank('讀取玩家中…'):view.error?'<p class="error">'+h(view.error)+'</p>'+button('重新讀取','nativePlayerRetry'):view.rows.map(row=>{const boundElsewhere=batch&&view.batch.rows.some(item=>!item.skip&&item!==target&&item.binding?.accountId===row.accountId);return '<div class="song native-player-candidate"><div class="info"><b>'+h(row.displayLabel)+'</b></div>'+button(boundElsewhere?'已綁定其他筆':row.accountId===selected?.accountId?'已選取':batch?'綁定此帳號':'選取',batch?'nativePlayerBatchBind':'nativePlayerSelect',row.accountId,row.accountId===selected?.accountId?'tiny active':'tiny',view.saving||boundElsewhere||batch&&(!target||target.skip||target.error)?'disabled':'')+'</div>';}).join('')||blank('沒有尚未建檔的玩家'))+'</div>'+
  '<div class="pagination" data-jump-ready="true">'+button('上一頁','nativePlayerPage','-1','tiny',view.page&&!locked?'':'disabled')+'<small>第 '+(view.page+1)+' 頁 · 共 '+view.total+' 位</small>'+button('下一頁','nativePlayerPage','1','tiny',(view.page+1)*20<view.total&&!locked?'':'disabled')+'<label class="page-jump">頁碼<input type="number" min="1" max="'+pages+'" value="'+(view.page+1)+'" aria-label="跳至可綁定玩家頁碼" data-remote-page="nativePlayerPage" '+(locked?'disabled':'')+'></label><button type="button" data-remote-jump="nativePlayerPage" '+(locked?'disabled':'')+'>跳頁</button></div>'+
  '<p class="muted">'+(batch?(target?'正在綁定第 '+target.line+' 筆：'+h(target.fields.name)+(selected?' · 已選取 '+h(selected.displayLabel):''):'先檢查資料，再選擇要綁定的一筆。'):selected?'已選取：'+h(selected.displayLabel):'先選擇一位已加入此空間的玩家，再填寫資料。')+'</p>';
}
function nativePlayerBatchPreviewPanel(){
 const view=nativePlayerProvisioner.state(),rows=view.batch.rows,chosen=rows.filter(row=>!row.skip),bound=chosen.filter(row=>row.binding&&!row.error).length;
 if(!rows.length)return blank('先貼上資料並按「檢查資料」。');
 return '<p class="muted">待匯入 '+chosen.length+' 位 · 已綁定 '+bound+' 位。請逐筆選擇對應的玩家帳號。</p>'+rows.map((row,index)=>'<div class="song native-player-import-row" '+(view.batch.activeIndex===index?'aria-current="true"':'')+'><div class="info"><b>第 '+row.line+' 筆 · '+h(row.fields.name||'缺玩家名稱')+'</b>'+(row.skip?'<small>已跳過</small>':row.error?'<small class="error">'+h(row.error)+'</small>':row.binding?'<small>已綁定：'+h(row.binding.displayLabel)+'</small>':'<small>尚未綁定帳號</small>')+'<details><summary>查看資料</summary><dl>'+[['ids','平台 ID、其他 ID'],['names','曾用名'],['certification','平台認證'],['note','備註']].map(([key,label])=>'<dt>'+label+'</dt><dd>'+h(row.fields[key]||'—')+'</dd>').join('')+'</dl></details></div><div class="actions">'+button(view.batch.activeIndex===index?'正在選帳號':row.binding?'變更綁定':'選擇帳號','nativePlayerBatchRow',String(index),view.batch.activeIndex===index?'tiny active':'tiny',view.saving||row.skip||row.error?'disabled':'')+'<label><input type="checkbox" data-native-player-skip="'+index+'" aria-label="跳過第 '+row.line+' 筆" '+(row.skip?'checked ':'')+(view.saving?'disabled':'')+'> 跳過</label></div></div>').join('');
}
function renderNativePlayerProvision(){
 const form=$('#native-player-form');if(!nativePlayerView.open||!form)return;
 if(!nativePlayerProvisionContext().active){const owned=form===nativePlayerView.form;closeNativePlayerProvision();if(owned)$('#dialog').close();return;}
 const view=nativePlayerProvisioner.state(),panel=$('#native-player-candidates');if(panel)panel.innerHTML=nativePlayerProvisionPanel();
 const query=$('#native-player-query');if(query)query.onkeydown=async event=>{if(event.key!=='Enter'||event.isComposing||event.keyCode===229||composingInputs.has(event.target))return;event.preventDefault();event.stopPropagation();try{nativePlayerProvisioner.setQuery(query.value);await nativePlayerProvisioner.load();}catch(error){toast(error.message);}};
 const batch=nativePlayerView.mode==='batch',preview=$('#native-player-batch-preview');if(batch&&preview)preview.innerHTML=nativePlayerBatchPreviewPanel();
 form.querySelector('fieldset').disabled=view.saving;
 const rows=batch?view.batch.rows.filter(row=>!row.skip):[];
 form.querySelector('[type=submit]').disabled=view.saving||view.loading||!Number.isSafeInteger(view.revision)||(batch?!rows.length||view.batch.revision!==view.revision||rows.some(row=>row.error||!row.binding):!view.selectedAccountId);
}
async function openNativePlayerProvision(id,{batch=false}={}){
 const space=entryChoices.find(row=>row.id===id);
 if(!nativePlayerEntryAuthority()||!space||space.id==='space-001')throw Error('請先以 PA Party總裁選擇可管理的空間');
 closeNativePlayerProvision();nativePlayerView.open=true;nativePlayerView.space=space;nativePlayerView.mode=batch?'batch':'single';const generation=nativePlayerView.generation;
 const batchFields='<p class="notice">玩家名稱｜平台ID、其他ID｜曾用名｜平台認證｜備註<br>一行一位，最多 100 位。空白欄位也保留分隔符號，或直接貼上試算表的以上 5 欄。</p><textarea id="native-player-import" aria-label="批量玩家資料" placeholder="小明｜ID-1｜｜｜" rows="6" maxlength="500000"></textarea><div class="actions">'+button('檢查資料','nativePlayerBatchPreview','','tiny')+'</div><div class="native-player-binding-grid"><div id="native-player-batch-preview">'+nativePlayerBatchPreviewPanel()+'</div><div id="native-player-candidates">'+nativePlayerProvisionPanel()+'</div></div>';
 modal((batch?'批量匯入玩家｜':'新增玩家｜')+space.name,'<form id="native-player-form"><fieldset class="dialog-fields" style="border:0;margin:0;min-width:0">'+(batch?'':'<div id="native-player-candidates">'+nativePlayerProvisionPanel()+'</div>')+(batch?batchFields:'<div class="form-grid">'+field('name','玩家名稱','','text','required maxlength="200"')+field('ids','平台 ID、其他 ID（逗號分開）','','text','maxlength="1000"')+field('names','曾用名／相關名','','text','maxlength="1000"')+field('certification','平台認證','','text','maxlength="1000"')+area('note','備註').replace('<textarea','<textarea maxlength="1000"')+'</div>')+'<p class="muted">玩家資料只屬於這個空間，登入方式沿用所選玩家的帳號。'+(batch?'整批一次送出，任何一筆檢查失敗都不會部分匯入。':'')+'</p><p class="error" id="native-player-error"></p></fieldset><div class="actions dialog-actions">'+button('取消','close')+'<button type="submit" class="primary" disabled>'+(batch?'確認批量匯入':'建立玩家資料')+'</button></div></form>');
 const dialog=$('#dialog'),form=$('#native-player-form');nativePlayerView.form=form;dialog.addEventListener('close',()=>{if(nativePlayerView.generation===generation)closeNativePlayerProvision();},{once:true});
 const imeSubmit=installImeSubmitGuard(form);
 form.onsubmit=async event=>{event.preventDefault();if(imeSubmit(form)||!form.isConnected||!nativePlayerProvisionContext().active)return;const data=new FormData(form);
  try{if(batch&&$('#native-player-import').value!==nativePlayerProvisioner.state().batch.text)throw Error('匯入資料已修改，請重新檢查並選擇帳號');const result=batch?await nativePlayerProvisioner.provisionBatch():await nativePlayerProvisioner.provision({name:data.get('name'),ids:data.get('ids'),names:data.get('names'),certification:data.get('certification'),note:data.get('note')});if(result&&form.isConnected&&nativePlayerView.generation===generation){toast('已建立 '+result.created.length+' 位玩家資料');dialog.close();}}
  catch(error){if(form.isConnected&&nativePlayerView.generation===generation)$('#native-player-error').textContent=error.message;}
 };
 if(batch){form.oninput=event=>{if(event.target?.id==='native-player-import'&&event.target.value!==nativePlayerProvisioner.state().batch.text)nativePlayerProvisioner.clearBatch();};form.onchange=event=>{const index=event.target?.dataset?.nativePlayerSkip;if(index!==undefined)try{nativePlayerProvisioner.skipBatchRow(Number(index),event.target.checked);}catch(error){toast(error.message);}};}
 await nativePlayerProvisioner.load();
}
// A room of a new (non-聲瑪) Space: its Space id goes with each request so a
// visitor's or the president's page reads that Space. 聲瑪 requests are unchanged.
function nativeRoomSpace(){const room=state.currentStreamer,space=room?.spaceId;return space&&space!=='space-001'&&(room.slug===streamerSlug||room.id===streamerSlug)?space:null;}
async function api(body,retried=false){
 const platformRequest=body.platformSession===true;
 const playerRequest=body.playerSession===true&&!!session;
 const chosenIdentity=()=>playerRequest?session:platformRequest?(admin||session):(isAdmin()||body.management)?admin:session;
 const identity=chosenIdentity();
 if(identity?.device){
  if(!deviceLogin)throw Error('此瀏覽器無法恢復裝置登入，請使用原本登入裝置');
  try{const token=await deviceLogin.access(identity);if(!token)throw Object.assign(Error('登入已到期，請重新登入'),{authExpired:true});
   if(chosenIdentity()!==identity)throw Error('登入身分已變更，請重新操作');identity.token=token;
  }catch(error){if(error.authExpired){if(identity===admin)discardManagerSession(identity);else if(identity===session){session=null;put('player',null);}}throw error;}
 }
 if(admin&&(isAdmin()||body.management||platformRequest)&&!admin.legacy&&admin.accessUntil<Date.now()&&body.op!=='refreshAdmin'){
  const previousToken=admin.token,r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json',apikey:PUBLISHABLE_KEY},body:JSON.stringify({op:'refreshAdmin',refreshToken:admin.refreshToken})}),v=await r.json();
  if(!r.ok||v.error){if(managerSessionExpired(r,v))discardManagerSession(previousToken);throw new Error(v.error||'請重新登入管理');}
  if(admin?.token!==previousToken)throw new Error('登入身分已變更，請重新操作');
  admin={...admin,...v,accessUntil:Date.now()+(v.expiresIn-60)*1000};put('admin',admin);
 }
 const requestManager=playerRequest?false:platformRequest?!!admin:isAdmin()||!!body.management,requestIdentity=chosenIdentity(),requestScope=syncReadIdentity();
 const managerToken=requestManager?admin?.token:null,payload={streamer:streamerSlug,token:requestIdentity?.token,signatures,...(nativeRoomSpace()?{spaceId:nativeRoomSpace()}:{}),...(!requestManager&&requestIdentity?{activityPage:route,activityVisible:!globalThis.document?.hidden}:{}),...body};
 let r,data;
 if(supportsOperationReceipt(body)){
  const current=()=>requestIdentity===(requestManager?admin:session)&&requestScope===syncReadIdentity();
  const send=async request=>{const response=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json',apikey:PUBLISHABLE_KEY},body:JSON.stringify(request),signal:AbortSignal.timeout(request.op==='operationReceipt'?12000:30000)});return {response,data:await response.json()};};
  try{const result=await sendReceiptedOperation({...payload,...((payload.profilePlayerId||(requestManager?selectedPlayer:requestIdentity?.playerId))?{profilePlayerId:payload.profilePlayerId||(requestManager?selectedPlayer:requestIdentity.playerId)}:{})},{send,isCurrent:current});r=result.response;data=result.data;
   if(data.operationRecovered)syncRecovery.invalidate('operation-receipt');
  }catch(error){if(error.outcomeUnknown&&current())syncRecovery.invalidate('unknown-operation');throw error;}
 }else{r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json',apikey:PUBLISHABLE_KEY},body:JSON.stringify(payload)});data=await r.json();}
 // 12.05-AUTH.1 裝置登入遇到「請重新登入」類錯誤時，先丟掉手上的通行證、換新的再試一次；仍失敗才真的登出（避免一次偶發錯誤就把主播踢出去）。
 if(!r.ok||data.error){if(!retried&&managerSessionExpired(r,data)&&identity?.device&&deviceLogin?.forgetAccess){deviceLogin.forgetAccess();return api(body,true);}if(managerSessionExpired(r,data)&&identity?.device){await deviceLogin.logout(identity).catch(()=>{});if(identity===session){session=null;put('player',null);}}if(managerToken&&payload.token===managerToken&&managerSessionExpired(r,data))discardManagerSession(managerToken);const error=webApiFailure(r.status,data);if(error.staleRevision&&requestIdentity===(requestManager?admin:session)&&requestScope===syncReadIdentity())syncRecovery.invalidate('revision-conflict');throw error;}
 if(managerToken&&admin?.token!==managerToken)throw new Error('登入身分已變更，請重新操作');
 const current=chosenIdentity();
 if(current!==requestIdentity||requestScope!==syncReadIdentity())throw Object.assign(Error('登入身分或頁面範圍已變更，請重新操作'),{staleResponse:true});
 if(current&&current.token===payload.token)acceptSessionIdentity(current,data.sessionIdentity);
 if(body.op!=='read'&&data.signatures&&(!Number.isSafeInteger(data.state?.revision)||data.state.revision>=state.revision))signatures=data.signatures;if(data.now)offset=timeValue(data.now)-Date.now();return data;
}
function syncReadIdentity(){const manager=isAdmin(),identity=manager?admin:session;return JSON.stringify([demo,!!(draft&&manager),entryPending,manager?'manager':'player',identity?.sessionId||identity?.token||null,identity?.playerId||null,identity?.role||null,publicRouteContext?.spaceId||new URL(location.href).searchParams.get('spaceId')||identity?.spaceId||'space-001',streamerSlug,manager?selectedPlayer:null]);}
function pageViewKey(){return JSON.stringify([syncReadIdentity(),route,tab,subtab,selectedPlayer,queueHistory]);}
function syncCanRender(){return !document.querySelector('dialog[open]')&&!document.querySelector('video[data-card-playing]')&&!document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');}
function updateLiveSyncStatus(){const holder=document.querySelector('#header .login-status');if(!holder)return;const view=syncRecovery.snapshot(),message=view.error?'同步暫未完成，請檢查連線或登入':view.renderPending?'資料已更新，編輯內容保留':'';let status=holder.querySelector('[data-sync-status]');if(!message){status?.remove();return;}if(!status){status=document.createElement('small');status.dataset.syncStatus='';status.className='live-sync-status';status.setAttribute('role','status');holder.append(status);}status.textContent=message;}
async function readLatestState(force=false){
  if(demo||draft&&isAdmin()){full=(draft&&isAdmin()?draft.state:null)||get('demo')||full;return {state:publicView(full,actor(),clock(),streamerSlug),local:true};}
  const requestedRevision=state.revision;
  const sourceChanged=appliedReadScope!==syncReadIdentity();
  const fullRead=force||sourceChanged||Date.now()-lastFullRefreshAt>=300000;
  const r=await api({op:'read',accountingDay:state.summary?.day,accountingRolloverHour:state.summary?.rolloverHour,revision:fullRead?-1:state.revision,...(sourceChanged?{signatures:{}}:{}),...((isAdmin()?selectedPlayer:session?.playerId)?{profilePlayerId:isAdmin()?selectedPlayer:session.playerId}:{})});
  return {...r,fullRead,requestedRevision};
}
let unavailableReadScope=null;
let appliedReadScope=syncReadIdentity();
// Traffic saver: remember the last song list on this device (keyed by sign-in scope and content
// fingerprint) so reopening the page only downloads it again when it actually changed.
const songsCacheKey='papa-v2-songs-cache';
function songsCacheScope(){const text=syncReadIdentity();let x=5381;for(let i=0;i<text.length;i++)x=(x*33^text.charCodeAt(i))>>>0;return x+':'+text.length;}
function seedSongsCache(){if(demo||draft||entryPending)return;try{const c=JSON.parse(localStorage.getItem(songsCacheKey)||'null');if(c&&c.scope===songsCacheScope()&&typeof c.sig==='string'&&Array.isArray(c.songs)){state={...state,songs:c.songs};signatures={...signatures,songs:c.sig};}}catch{}}
function saveSongsCache(r){if(demo||draft||!r.state?.songs||!r.signatures?.songs)return;try{localStorage.setItem(songsCacheKey,JSON.stringify({scope:songsCacheScope(),sig:r.signatures.songs,songs:r.state.songs}));}catch{try{localStorage.removeItem(songsCacheKey);}catch{}}}
const syncRecovery=createWebSyncRecovery({contextKey:syncReadIdentity,canRead:()=>!managementPage()&&!busy&&!entryPending&&!document.hidden&&(demo||draft&&isAdmin()||navigator.onLine!==false),canRender:syncCanRender,read:readLatestState,apply:r=>{
 queueMicrotask(updateLiveSyncStatus);
 const scope=syncReadIdentity(),sameScope=appliedReadScope===scope;
 if(!r.state||sameScope&&(Number.isSafeInteger(r.state.revision)&&r.state.revision<state.revision||!Number.isSafeInteger(r.state.revision)&&r.requestedRevision<state.revision))return false;
 const wasUnavailable=unavailableReadScope===scope;
 if(r.ready===false&&!isAdmin()){unavailableReadScope=scope;return !wasUnavailable;}
 if(r.ready===true||r.local)unavailableReadScope=null;
 if(r.signatures)signatures=r.signatures;
 if(r.fullRead)lastFullRefreshAt=Date.now();
 if(!Object.keys(r.state).length)return wasUnavailable&&unavailableReadScope!==scope;
 state=sameScope?{...state,...r.state}:{...r.state};
 appliedReadScope=scope;
 saveSongsCache(r);
 return true;
},render:()=>refreshView(render,{document,window,viewKey:pageViewKey}),onError:updateLiveSyncStatus});
function refresh(force=false){return syncRecovery.refresh(force);}
async function dispatch(type,data){if(busy)throw new Error('上一筆還在處理');busy=true;try{if(demo||draft&&isAdmin()){const before=structuredClone(full);if(draft&&isAdmin()){if(!draft.journal)throw Error('舊草稿請先下載備份，再重新建立');const recorded=recordRoomDraftAction(full,draft.journal,{type,data},actor(),clock());full=recorded.state;draft.journal=recorded.journal;}else full=mutate(full,{type,data,streamer:streamerSlug},actor(),clock());notifications.localChange(before,full,{type,data,streamer:streamerSlug},actor());if(draft&&isAdmin()){draft.state=full;put('draft',draft);}else put('demo',full);state=publicView(full,actor(),clock(),streamerSlug);}else{const r=await api({op:'mutate',revision:state.revision,action:{type,data}});state={...state,...r.state};}appliedReadScope=syncReadIdentity();if(['song','songsBulk'].includes(type))invalidateCatalogTabs();render();notifications.refresh().catch(()=>{});}finally{busy=false;syncRecovery.resume();}}
function roomDestination(slug){return publicStreamerDestination(typeof publicRouteContext!=='undefined'&&publicRouteContext?publicApplicationHref(location.href,publicRouteContext,spaceMount):location.href,slug,{currentRoom:state.currentStreamer,rooms:state.streamers,mountUrl:spaceMount,role:admin?.role,managedSlug:admin?.streamerSlug,subtab,adminTab:tab});}
function switchStreamer(slug){if(slug===streamerSlug)return;if(typeof publicRouteContext!=='undefined'&&publicRouteContext){switchPublicStreamer(slug).catch(e=>toast(e.message));return;}location.href=roomDestination(slug);}
async function switchPublicStreamer(slug){
 const target=state.streamers?.find(room=>room.slug===slug&&room.id&&room.active!==false),fallback=roomDestination(slug),source=location.href;
 if(!target){location.href=fallback;return;}
 try{const info=await publicLinks.info({spaceId:target.spaceId||'space-001',streamerId:target.id});if(source!==location.href)return;
  const view=pageLocation(fallback),home=info.configured&&new URL(info.canonicalPath,location.origin).href;
  location.href=home&&publicPageDestination(source,home,view)||fallback;
 }catch{if(source===location.href)location.href=fallback;}
}
function publicLinkSettingsContext(){return {role:admin?.role,actorKey:JSON.stringify([admin?.accountId,admin?.sessionId||admin?.token,entryPending]),spaceId:state.currentStreamer?.spaceId||admin?.spaceId||'space-001',streamerId:state.currentStreamer?.id||admin?.streamer_id||streamerSlug,name:hostName(),spaceName:(state.currentStreamer?.spaceId||'space-001')==='space-001'?'聲瑪':''};}
function publicLinkSaved(value){
 publicLinks.invalidate();
 if(publicRouteContext?.kind!=='streamer'||value.kind!=='streamer'||value.spaceId!==publicRouteContext.spaceId||value.streamerId!==publicRouteContext.streamerId||!value.canonicalPath)return;
 publicRouteContext=Object.freeze({...publicRouteContext,canonicalPath:value.canonicalPath,canonicalHome:new URL(value.canonicalPath,location.origin).href});
 syncPageLocation();const data=$('#public-route-data');if(data)data.textContent=JSON.stringify({...value,section:route});
}
async function openPublicShare(){
 if(demo||entryPending||!state.currentStreamer?.id)throw Error('請先開啟主播的公開首頁');
 const room=state.currentStreamer,target={spaceId:room.spaceId||'space-001',streamerId:room.id},source=location.href;
 const value=await publicLinks.info(target);
 if(source!==location.href||state.currentStreamer?.id!==target.streamerId||(state.currentStreamer?.spaceId||'space-001')!==target.spaceId)return;
 await publicShare.open({name:room.display_name||'主播',url:publicLinks.shareUrl(value),kind:'streamer'});
}
document.addEventListener('change',e=>{if(e.target.id==='header-streamer')switchStreamer(e.target.value);if(e.target.id==='fate-category'){fateCategory=e.target.value;fateSeen=[];fateId=null;fateDraw=null;$('#fate-result').innerHTML=fateResultHtml();}});
function syncPageLocation(push=false){const view={route,tab,subtab,selectedPlayer,queueHistory},href=(publicRouteContext&&publicPageDestination(location.href,publicRouteContext.canonicalHome,view))||pageDestination(location.href,view);if(href!==location.href)history[push?'pushState':'replaceState'](history.state,'',href);}
async function restorePageLocation(){const next=publicApplicationPage(location.href,publicRouteContext,spaceMount);if(next.route===route&&next.tab===tab&&next.subtab===subtab&&next.selectedPlayer===selectedPlayer&&next.queueHistory===queueHistory)return;tab=next.tab;subtab=next.subtab;selectedPlayer=next.selectedPlayer;queueHistory=next.queueHistory;await go(next.route);}
async function go(next){if(entryPending){if(next==='admin'&&!admin){await adminLogin();return;}await openSpaceEntry();return;}if(next==='admin'&&admin?.role==='streamer_admin'&&admin.streamerSlug!==streamerSlug){const u=new URL(roomDestination(admin.streamerSlug));u.hash='admin';location.href=u.href;return;}signatures=signatures.songs?{songs:signatures.songs}:{};route=next;syncPageLocation(true);filters={q:'',tags:[],language:''};pages={};roomSearch.generation++;clearTimeout(roomSearch.timer);if(next==='admin'&&!admin){route='home';await adminLogin();return;}if(next==='center'&&!session){route='home';await loginDialog();return;}await refresh(true);if(next==='common-book')await loadCommonBook(0);if(pendingCommonRequest&&session){const item=pendingCommonRequest;pendingCommonRequest=null;await requestSong(item.songId,item.kind);}}
// Searchable dropdowns everywhere (loaded on its own so a failure never blocks the page).
import('./select-search.js?v=11.30-UI.1').then(m=>m.installSelectSearch(document)).catch(()=>{});
const notifications=createNotifications({messageCenterV2:true,companion:()=>admin&&session&&!demo&&!entryPending&&!inNativeSpace()&&!nativeNoticesOff()&&!(session.spaceId&&session.spaceId!=='space-001')?{role:'player',recipient:session.playerId,streamer:streamerSlug,spaceId:session.spaceId||'space-001',deviceSessionId:session.sessionId,accountId:session.accountId}:null,companionApi:b=>api({...b,playerSession:true}),api:b=>api({...b,management:!!admin,streamer:admin?.role==='streamer_admin'?admin.streamerSlug:streamerSlug}),apiUrl:API,apiKey:PUBLISHABLE_KEY,context:()=>({accountId:(admin||session)?.accountId,streamerId:state.currentStreamer?.id,selectedStreamer:admin?.role==='streamer_admin'?admin.streamerSlug:streamerSlug,selectedStreamerName:state.currentStreamer?.display_name,spaceStreamers:(state.streamers||[]).filter(r=>r.active!==false&&(r.spaceId||'space-001')===(session?.spaceId||state.currentStreamer?.spaceId||'space-001')).map(r=>({slug:r.slug,id:r.id,name:r.display_name})),spaceId:admin?.spaceId||session?.spaceId||state.currentStreamer?.spaceId||'space-001',deviceSessionId:(admin||session)?.sessionId,demo:demo||entryPending||!!(draft&&isAdmin()),role:admin?(admin.role||'super_admin'):'player',recipient:nativeNoticesOff()?null:admin?(isSuperAdmin()?'__super__':'__admin__'):session?.playerId,streamer:admin?(isSuperAdmin()?'__global__':admin.streamerSlug):streamerSlug,streamerName:admin&&isSuperAdmin()?'全部主播':state.currentStreamer?.display_name}),toast,onOpenCategory:category=>category==='message'?chat.open():board.open(),onNavigate:navigateNotice,onUpdate:notices=>{if(notices.some(notice=>notice.type==='achievement'))achievementPanel.load(true).catch(()=>{});if(notices.some(notice=>notice.type==='message'))chat.refresh().catch(()=>{});if(notices.some(notice=>['live','saved','cancel','ready','accepted','completed','credit','status','wish'].includes(notice.type)))syncRecovery.invalidate('notification');}});
// 12.05-CHAT.5 私訊列表點別的主播：不換首頁，直接用那位主播的身分開聊天；關掉聊天視窗就還原。
let chatRoom=null;
const chat=createChat({broadcasts:true,onBack:()=>{setTimeout(()=>{try{messenger.open();}catch{}},0);},onCasts:()=>broadcasts.openHistory().catch(e=>toast(e.message)),api:b=>api(chatRoom?{...b,streamer:chatRoom.slug}:b),pushHint:()=>{try{return notifications.pushHint();}catch{return '';}},context:()=>({spaceId:admin?.spaceId||session?.spaceId||state.currentStreamer?.spaceId||'space-001',manager:!!admin,role:admin?.role||'player',accountId:(admin||session)?.accountId,deviceSessionId:(admin||session)?.sessionId,playerId:session?.playerId,streamer:chatRoom?chatRoom.slug:streamerSlug,streamerId:chatRoom?chatRoom.id:state.currentStreamer?.id,streamerName:chatRoom?chatRoom.name:hostName(),demo:demo||entryPending||!!draft}),toast,onRead:()=>notifications.refresh().catch(()=>{}),realtimeAvailable:()=>notifications.realtimeAvailable()});
document.addEventListener('click',e=>{if(e.target.closest('[data-open-chat]'))chat.open().catch(e=>toast(e.message));});
const board=createBoard({api,context:()=>({spaceId:(isAdmin()?admin?.spaceId:session?.spaceId)||state.currentStreamer?.spaceId||'space-001',manager:isAdmin(),role:isAdmin()?admin?.role:'player',playerId:session?.playerId,streamer:streamerSlug,streamerId:state.currentStreamer?.id,streamerName:hostName(),demo:demo||entryPending||!!draft}),toast});
document.addEventListener('click',e=>{if(e.target.closest('[data-open-board]'))board.open().catch(e=>toast(e.message));});
const tutorials=createTutorialCenter({document,getAudience:()=>isAdmin()?'streamer':'player',review:()=>isSuperAdmin()});
installFunFx({document,toast:t=>toast(t),muted:()=>abiMuted(window,isAdmin())});
// 首頁抽歌的喵聲，跟著小阿碧的靜音。
const fateSound=createDiceSound({window,muted:()=>abiMuted(window,isAdmin())});
const welcome=createWelcome({document,getMe:()=>me(),getPlayerId:()=>session?.playerId||'',isPlayer:()=>!demo&&!!session&&!admin,notifications:{pushStatus:()=>notifications.pushStatus(),enablePush:()=>notifications.enablePush()},saveSelf:data=>dispatch('self',data),reportDiag:t=>{api({op:'pushDiagnostic',diagnostic:{error:String(t).slice(0,40),app:'WELCOME'}}).catch(()=>{});},toast:t=>toast(t)});
{const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./welcome.css?v=12.06-WELCOME.1',import.meta.url).href;document.head.append(css);}
const whatsNew=createWhatsNew({document,getAudience:()=>isAdmin()?'streamer':'player',getAccount:()=>isAdmin()?('m-'+(admin?.accountId||admin?.streamerSlug||'')):('p-'+(session?.accountId||session?.loginId||session?.playerId||'guest'))});
{const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./announce.css?v=12.04-WISH.1',import.meta.url).href;document.head.append(css);}
{const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./wish-gold.css?v=12.25-DICE.1',import.meta.url).href;document.head.append(css);}
{const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./dice-cat.css?v=12.26-FATE.1',import.meta.url).href;document.head.append(css);}
{const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./slim-dialog.css?v=12.25-DICE.1',import.meta.url).href;document.head.append(css);}
{const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./queue-plus.css?v=12.26-FATE.1',import.meta.url).href;document.head.append(css);}
const announcements=createAnnouncements({document,api,toast:t=>toast(t),context:()=>({demo:demo||entryPending||!!draft,manager:isAdmin(),super:isAdmin()&&isSuperAdmin(),playerId:isAdmin()?'':session?.playerId||'',streamer:streamerSlug,hostName:hostName(),players:isAdmin()?(state.players||[]).map(p=>({id:p.playerId||p.id,name:p.name})).filter(p=>p.id):[]}),onChange:()=>{try{messenger.refresh();}catch{}}});
const broadcasts=createBroadcasts({document,api,toast:t=>toast(t),context:()=>({demo:demo||entryPending||!!draft,manager:isAdmin(),super:isAdmin()&&isSuperAdmin(),streamer:streamerSlug,players:isAdmin()?(state.players||[]).map(p=>({id:p.playerId||p.id,name:p.name})).filter(p=>p.id):[],requested:isAdmin()?requestedPlayers():[]}),onChange:()=>{try{messenger.refresh();}catch{}}});
const zodiac=createZodiac({document,api,toast:t=>toast(t),context:()=>({demo:demo||entryPending||!!draft,manager:isAdmin(),loggedIn:!!session,login:()=>loginDialog(),identity:crossIdentity()+(isAdmin()?':m:'+(admin?.accountId||''):'')}),saveSelf:data=>dispatch('self',data),songSelection,revision:()=>state.revision,refresh:()=>refresh(true),liveFeeText});
// 12.24-ABI.6 小阿碧回答「這小時還能點幾首」：跟首頁額度卡片同一份數字，馬上回答。
function abiLocal(kind){if(kind!=='quota'||!state.currentStreamer)return null;const n=hourNumbers(),name=hostName()||'主播';
 if(!n.limit)return name+'這裡目前沒有開放每小時提歌喵。';
 return n.available?'這小時'+name+'這裡還可以提 '+n.available+' 首喵（'+n.occupied+' / '+n.limit+'），'+n.remaining+' 分鐘後重置～':'這小時'+name+'這裡已經提滿了喵（'+n.occupied+' / '+n.limit+'），'+n.remaining+' 分鐘後重置再來～';}
const abi=createAbi({document,api:b=>api({...b,streamer:streamerSlug}),toast:t=>toast(t),song:id=>{const x=song(id);return x&&!x.hidden&&!x.deleted&&!x.disabled&&x.active!==false&&x.available!==false?x:null;},addToQueue:id=>onBehalf(id),local:kind=>abiLocal(kind),context:()=>({hidden:!!draft||entryPending||managementPage()||inNativeSpace()||!state.currentStreamer,demo,manager:isAdmin(),owner:isAdmin()&&isSuperAdmin(),loggedIn:!!session,login:()=>loginDialog(),hostName:hostName(),slug:state.currentStreamer?.slug||streamerSlug,identity:[crossIdentity(),isAdmin()?'m:'+(admin?.accountId||'')+':'+(state.currentStreamer?.id||''):'p'].join('|')})});
{const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./zodiac.css?v=12.25-GAME.1',import.meta.url).href;document.head.append(css);}
// 12.25-GAME.3 阿碧遊戲屋：第一次點「小遊戲」才下載遊戲檔案，平常不多抓。
let gamesReady=null;
function loadGames(){return gamesReady||=import('./games.js?v=12.26-FATE.1').then(m=>m.createGames({document,api,toast:t=>toast(t),
 context:()=>({demo:demo||entryPending||!!draft,player:!!session,manager:!!admin,login:()=>loginDialog(),playerIdentity:crossIdentity(),managerIdentity:String(admin?.accountId||'')}),
 revision:()=>state.revision,refresh:()=>refresh(true),songSelection,liveFeeText,
 onRequested:()=>reloadOwnBar().catch(()=>{}),
 onFavorite:(room,songId)=>{if(session&&!isAdmin()&&room.id===state.currentStreamer?.id){songFavorites.loadFlags([songId],{force:true}).catch(()=>{});loadFavorites(true);}},
 // 別的主播的許願：送完清掉暫存簽章再重讀，避免目前頁面混到那一台的資料。
 onWish:async(room,data)=>{const send=()=>api({op:'mutate',streamer:room.slug,revision:state.revision,action:{type:'wish',data:{title:data.title,artist:data.artist,note:'',url:''}},signatures:{},playerSession:true});try{await send();}catch(error){if(!error.staleRevision)throw error;await refresh(true);await send();}signatures={};await refresh(true);}
})).catch(error=>{gamesReady=null;throw error;});}
function openGames(kind){return loadGames().then(games=>games.open(kind)).catch(()=>toast('小遊戲開不起來，請再試一次'));}
// 「娛樂」小選單：按按鈕開／關，選了項目或點旁邊就收起來。
function setFunMenu(button,open){const menu=button.parentElement.querySelector('.gm-fun-menu');if(!menu)return;menu.hidden=!open;button.setAttribute('aria-expanded',String(open));}
document.addEventListener('click',e=>{
 const toggle=e.target.closest?.('[data-gm-fun]'),menu=e.target.closest?.('.gm-fun-menu'),picked=menu&&e.target.closest('button');
 for(const button of document.querySelectorAll('[data-gm-fun]')){const open=button.getAttribute('aria-expanded')==='true';setFunMenu(button,button===toggle?!open:open&&!picked&&menu?.parentElement===button.parentElement);}
 const game=e.target.closest?.('[data-games]');if(!game)return;e.preventDefault();openGames(game.dataset.games);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const button of document.querySelectorAll('[data-gm-fun]'))setFunMenu(button,false);});
// 點過我歌的玩家：這個主播台待播／歷史裡出現過的玩家（不含測試單），附目前剩幾首存歌。
function requestedPlayers(){const names=new Map((state.players||[]).map(p=>[p.playerId||p.id,p.name]));const seen=new Set();for(const q of state.queue||[])if(q.playerId&&!q.test)seen.add(q.playerId);return [...seen].filter(id=>names.has(id)).map(id=>({id,name:names.get(id),left:creditText(balanceMaps().get(id)?.at(-1)?.after||0)}));}
// 12.04-DM.1 玩家的跨主播私訊列表（訊息泡泡「私訊」分頁）。打開泡泡時讀一次，1 分鐘內不重讀。
let dmRooms=null,dmRoomsKey='',dmRoomsAt=0;
async function loadDmRooms(force=false){const key=[session?.playerId,state.currentStreamer?.spaceId].join(':');if(isAdmin()||!session?.playerId||demo||draft||entryPending){dmRooms=null;return;}if(!force&&key===dmRoomsKey&&Date.now()-dmRoomsAt<60000)return;dmRoomsKey=key;dmRoomsAt=Date.now();try{const r=await api({op:'dmRooms',streamer:streamerSlug,playerSession:true});if(dmRoomsKey!==key)return;dmRooms=r.rows||[];try{messenger.refresh();}catch{}}catch{dmRooms=null;}}
function dmRoomsHtml(){if(isAdmin()||!session?.playerId||!dmRooms)return '';const cur=state.currentStreamer,rows=[...dmRooms];if(cur&&!rows.some(r=>r.id===cur.id))rows.unshift({id:cur.id,slug:cur.slug,name:cur.display_name,body:'',at:null,unread:0});
 const when=t=>{if(!t)return '';const d=new Date(t),n=new Date();return d.toDateString()===n.toDateString()?String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'):(d.getMonth()+1)+'/'+d.getDate();};
 return '<div class="pm-dm-list">'+rows.map(r=>`<button type="button" class="pm-item pm-dm" data-dm-room="${h(r.slug||r.id)}"><span class="pm-av">${h([...(r.name||'?')][0])}</span><span class="pm-body"><b>${h(r.name)} <span class="pm-role">主播</span>${r.id===cur?.id?' <span class="pm-here">目前</span>':''}</b><small>${r.body?(r.side==='player'?'你：':'')+h(String(r.body).replace(/^\[貼圖:([^\]\n]{1,10})\]$/,'傳了貼圖「$1」')):'有問題、想說的話都可以傳給主播'}</small></span><span class="pm-dm-meta"><small>${h(when(r.at))}</small>${r.unread?`<i class="pm-dm-badge">${r.unread>99?'99+':r.unread}</i>`:''}</span></button>`).join('')+'</div>';}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-dm-room]');if(!b)return;const slug=b.dataset.dmRoom;if(slug===streamerSlug||slug===state.currentStreamer?.id){try{messenger.close();}catch{}chat.open().catch(x=>toast(x.message));return;}// 12.05-CHAT.5 在哪個主播首頁，跟要跟哪位主播聊天是兩件事：點誰就直接在原地開誰的私訊，不換首頁。
 const room=(dmRooms||[]).find(r=>(r.slug||r.id)===slug);chatRoom={slug:room?.slug||slug,id:room?.id,name:room?.name||slug};try{messenger.close();}catch{}
 const d=document.getElementById('chat-dialog');d?.addEventListener('close',()=>{chatRoom=null;},{once:true});
 chat.open().catch(x=>{chatRoom=null;toast(x.message);});});
// 12.05-STREAK.1 連續來聽天數：每台裝置每天最多送一次；小貓：點到時回報，第 3 個不同日子得到隱藏勳章。
const taipeiDay=()=>new Date(Date.now()+8*3600e3).toISOString().slice(0,10);
let visitPinging=false;
function visitPing(){const pid=session?.playerId;if(!pid||demo||draft||entryPending||route==='admin'||visitPinging)return;const k='pa-visit:'+pid,today=taipeiDay();try{if(localStorage.getItem(k)===today)return;}catch{return;}visitPinging=true;
 api({op:'visitPing',streamer:streamerSlug,playerSession:true}).then(r=>{if(!r||r.skipped)return;try{localStorage.setItem(k,today);localStorage.setItem('pa-streak:'+pid,JSON.stringify({streak:r.streak,best:r.best,day:today}));}catch{}if(r.counted&&r.streak>=2)setTimeout(()=>{try{window.__paStreak?.(r.streak,r.best);}catch{}},1200);}).catch(()=>{}).finally(()=>{visitPinging=false;});}
function streakOf(pid){try{const v=JSON.parse(localStorage.getItem('pa-streak:'+pid)||'null');if(!v)return null;const y=new Date(Date.now()+8*3600e3-86400e3).toISOString().slice(0,10);return {streak:v.day===taipeiDay()||v.day===y?v.streak:0,best:v.best};}catch{return null;}}
window.addEventListener('pa-cat-found',()=>{if(!session?.playerId||demo||draft||entryPending||route==='admin')return;api({op:'catFound',streamer:streamerSlug,playerSession:true}).then(r=>{if(r?.awarded)setTimeout(()=>toast('🐾 解鎖全站隱藏勳章「小貓知己」！到勳章頁看看吧'),900);}).catch(()=>{});});
let openChatOnLoad=new URLSearchParams(location.search).get('openChat')==='1';let openZodiacOnLoad=new URLSearchParams(location.search).get('openZodiac')==='1';
const edgeDock=createEdgeDock({document,active:()=>!!admin&&isAdmin()&&!demo});
const hostMode=createHostMode({document,apikey:PUBLISHABLE_KEY,toast:t=>toast(t),active:()=>!!admin&&isAdmin()&&!demo,token:async()=>{const id=admin;if(!id)return null;if(id.device){try{return await deviceLogin.access(id);}catch{return null;}}return id.token;}});
const whoNow=createWhoNow({document,apikey:PUBLISHABLE_KEY,active:()=>isSuperAdmin()&&!demo&&!draft,playerName:id=>playerName(id),roomName:id=>state.streamers.find(r=>r.id===id)?.display_name||'主播',token:async()=>{const id=admin;if(!id)return null;if(id.device){try{return await deviceLogin.access(id);}catch{return null;}}return id.token;}});
const messenger=createMessenger({document,context:()=>({demo:demo&&!window.__pmPreview,manager:!!admin,playerId:session?.playerId||'',streamerName:hostName(),games:!inNativeSpace()}),notifications,openChat:()=>chat.open().catch(e=>toast(e.message)),openBoard:()=>board.open().catch(e=>toast(e.message)),openCenter:()=>go('center'),birthdays:()=>{try{return birthdayListHtml(upcomingBirthdays(state.players));}catch{return '';}},pinned:()=>broadcasts.pendingHtml()+announcements.pinnedHtml(),dmRooms:()=>dmRoomsHtml(),openZodiac:()=>admin?zodiac.openManager():zodiac.openPlayer(),openGames:()=>openGames(isAdmin()?'manager':'auto'),onOpen:()=>{announcements.load().catch(()=>{});broadcasts.load().catch(()=>{});loadDmRooms().catch(()=>{});},toast:t=>toast(t)});
createTutorialHints({document,tutorials,getAudience:()=>isAdmin()?'streamer':'player'});
function header(){const p=me();$('#header').innerHTML=`${demo?'<div class="offline">預覽測試模式 · 資料只在這台裝置，未連正式資料庫</div>':''}<div class="header-inner">${button('<span class="brand-logo" role="img" aria-label="PA • PARTY"></span>','home','','brand')}<div class="login-status">${p?`<b title="${h(p.name)}">👤 ${h(p.name)}${session.loginId?'｜ID '+h(session.loginId):''}</b><small>可以開始點歌嚕 ♡</small>`:''}</div><div class="header-tools"><label class="header-streamer"><span>主播</span><select id="header-streamer" aria-label="切換主播">${state.streamers?.filter(r=>r.active||isAdmin()&&isSuperAdmin()).map(r=>`<option value="${h(r.slug)}" ${r.slug===streamerSlug?'selected':''}>${h(r.display_name)}</option>`).join('')||''}</select></label><div class="header-notice">${nativeNoticesOff()?'':notifications.button(true)}</div><details class="header-menu" data-manager-signed-in="${!!admin}" data-player-signed-in="${!!session}" data-platform-president="${managementEntry.state().capabilities?.president===true}" ${window.matchMedia('(min-width:651px)').matches?'open':''}><summary>選單</summary><div class="header-actions">${button(h('回'+hostName()+'首頁'),'home')}${button('歌本','book')}${button('共同歌本','common-book')}${inNativeSpace()?'':'<a class="lobby-button" href="https://paparty.app/sm">聲瑪大廳</a>'}${p?button('玩家中心','center')+button('玩家登出','logout'):button('玩家登入','login')}${entryMembershipCount>1?button('切換空間','switchSpace'):''}${!p||isAdmin()?button('主播後台','admin'):''}${managementEntry.state().capabilities?.president?button('平台管理中心','platformOpen'):''}${button('操作教學','tutorialCenter')}${button('更新日誌','whatsNew')}${button('分享','publicShare')}${appStartButton()}${inNativeSpace()?'':chat.button()+board.button()}${notifications.audioButton?.()||''}${button(appInstall.snapshot().installed?'App 已安裝':'安裝 PA Party App','appInstallHelp','','tiny')}</div></details></div></div><div id="own-bar-slot">${ownBarMarkup()}</div>`;installCompactMenu({document,window,route});}
function card(title,body,wide=false,action=''){return `<section class="card ${wide?'wide':''}">${title||action?`<div class="section-head"><h2>${title}</h2>${action}</div>`:''}${body}</section>`;}
function songRows(rows){return rows.map((s,i)=>{const c=crownFor(state,s.songId,clock());return `<div class="song"><span class="song-gutter"><span class="number">${i+1}</span>${route==='center'&&subtab==='favorites'?'<input type="checkbox" data-favorite-select="'+h(s.songId)+'" aria-label="選取 '+h(s.title)+'" '+(selectedFavorites.has(s.songId)?'checked':'')+'>':''}</span><div class="info"><b>${h(s.title)}${c?' 👑':''}</b><small>${h(songArtistLabel(s))} · ${plays(s)} 次</small>${s.murmur?`<div class="subtle">💬 ${h(hostName())}碎碎念：${h(s.murmur)}</div>`:''}<div>${(s.tags||[]).map(t=>`<span class="tag">${h(t)}</span>`).join('')}</div></div><div class="actions song-actions">${favoriteButton(s.songId)}${button('提歌','request',s.songId,'tiny','data-kind="saved"')}${button('現點','request',s.songId,'tiny','data-kind="live"')}</div></div>`;}).join('')||blank(say('empty'));}
// 12.24-ABI.6 額度卡片和小阿碧回答用同一份數字。
function hourNumbers(){const current=state.hourBucket===hourKey(clock()),grant=(me()?.quotaRights||[]).find(x=>x.streamer_id===state.currentStreamer?.id),quota=isAdmin()?savedQuota(state,clock()):current?(state.hourlyPersonal||{used:state.hourlyUsed||0,reserved:state.hourlyReserved||0,extraQuota:0,personalUsed:0,extraRemaining:0,commonRemaining:Math.max(0,state.settings.hourlyLimit-(state.hourlyUsed||0)-(state.hourlyReserved||0))}):{used:0,reserved:0,extraQuota:grant?.extra_quota||0,personalUsed:0,extraRemaining:grant?.extra_quota||0,commonRemaining:Number(state.settings.hourlyLimit)},carry=current?carryInfo():null,available=Math.min(quota.commonRemaining+quota.extraRemaining,carry?Math.max(0,carry.totalRemaining):Infinity),limit=Number(state.settings.hourlyLimit)+quota.extraQuota,occupied=Math.max(quota.used+quota.reserved+quota.personalUsed,limit-available),remaining=Math.ceil((3600000-(Date.now()+offset)%3600000)/60000);return {current,quota,carry,available,limit,occupied,remaining};}
function hour(){const {current,quota,carry,available,limit,occupied,remaining}=hourNumbers();return '<small>🕒 本小時提歌額度</small><strong>'+occupied+' / '+limit+(!available?' <span class="quota-full">提滿了</span>':'')+'</strong>'+(carry?carryLine(current):'<small>還可使用 '+available+' 首額度'+(quota.extraQuota?'（共用 '+quota.commonRemaining+' ＋ 專屬 '+quota.extraRemaining+'）':'；待唱保留 '+quota.reserved+' 首')+'</small>')+'<small>距離下一次提歌重置還有 '+remaining+' 分鐘</small>';}
// 過檔待定: shown on the quota card for everyone; managers compute it from the full queue.
function carryInfo(){if(isAdmin()){const c=carryPendingQuota(state,clock());return c.count?{count:c.count,cost:c.cost,totalRemaining:c.quota.totalRemaining}:null;}return state.hourBucket===hourKey(clock())?state.hourlyCarry:null;}
function carryLine(current=true){const c=current?carryInfo():null;return c?'<small class="carry-pending-line">⏳ 含 '+c.count+' 首過檔待確認'+(c.totalRemaining<=0?'・暫停提歌':'')+'</small>':'';}
function currentAccounting(){if(state.summary&&(state.summary.day===accountingDay(clock(),accountingRollover(state))||demo&&!state.summary.day))return state.summary;return demo||draft&&isAdmin()?stats(state,clock()):null;}
function statsHtml(s){if(!s)return blank('帳務摘要尚未確認');return `<p class="accounting-line">收到新歌 ${s.received} 首 ｜ 存歌 ${s.stored} 首 ｜ 已唱 ${s.sung} 首</p>`;}
// Same card frame and title as every other homepage card, so default and themed pages match.
function homeAccounting(s){if(!s)return card('🌙 本晚回顧',blank('帳務摘要尚未確認'));const hour=accountingRollover(state);return card('🌙 本晚回顧','<div class="home-accounting" aria-label="本場統計"><div class="home-accounting-values">'+[['收到新歌',s.received],['存歌',s.stored],['已唱',s.sung]].map(([label,value])=>'<div class="home-accounting-item"><span>'+label+'</span><strong>'+h(value)+' <span>首</span></strong></div>').join('')+'</div><small>'+accountingDay(clock(),hour)+' 場<br>每天 '+String(hour).padStart(2,'0')+':00 換場</small></div>');}
function crownsHtml(rows,adminMode=false){return `<div class="crown-grid">${rows.map(c=>{const remaining=c.expiresAt?(timeValue(c.expiresAt)-Date.now()-offset)/86400000:Infinity,status=!c.activatedAt?'⏳ 待確認':!isActive(c,clock())?'🕒 已過期':remaining<=7?'⚠️ 即將到期':!c.expiresAt?'♾️ 永久':'👑 生效中';return `<div class="crown"><h3>${h(song(c.songId)?.title||c.title||'歌曲待核對')} 👑</h3><p>${h(c.tier)} · ${h(c.ownerName||playerName(c.playerId))}</p>${adminMode||c.activatedAt?`<p>${h(status)}${c.expiresAt?' · '+time(c.expiresAt):''}</p>`:''}<p>其他玩家現點每首<br><span>${h(liveFeeText(requestFees(state,c,'__other__',1)))}</span></p>${adminMode?button('編輯／生效','editCrown',c.id)+button('時間','recordTime',c.id,'tiny','data-table="crowns"'):button('👑 點冠歌','requestCrown',c.id,'tiny primary')}</div>`;}).join('')||blank('還沒有冠歌，王冠等你戴 ♡')}</div>`;}
function currentCards(){return state.cards.filter(c=>timeValue(c.startsAt)<=Date.now()+offset&&(!c.expiresAt||timeValue(c.expiresAt)>Date.now()+offset));}
function photoHtml(c){const fields=cardDisplay(c),image='<img src="'+h(c.thumbnail||c.url)+'" alt="'+h(c.description||'卡片')+'" loading="lazy">',media=c.mediaType==='video'?'<video controls playsinline preload="none" src="'+h(c.url)+'"></video>':'<button type="button" class="photo-media-button" data-act="cardMedia" data-id="'+h(c.id)+'" aria-label="放大查看卡片">'+image+'</button>';return '<div class="photo">'+media+(c.mediaType==='video'?button('放大觀看','cardMedia',c.id,'tiny'):'')+(fields.description?'<p>'+h(c.description)+'</p>':'')+(fields.player?'<small>'+h(c.playerName||playerName(c.playerId))+'</small>':'')+(fields.time?'<small>'+time(c.startsAt)+' ～ '+(c.expiresAt?time(c.expiresAt):'永久')+'</small>':'')+(fields.id?'<small>ID：'+h(c.id)+'</small>':'')+'</div>';}
function photoCarousel(){const rows=orderedCards(currentCards());if(!rows.length)return blank('照片還在路上，先想像一下 ♡');photoIndex=(photoIndex+rows.length)%rows.length;return photoHtml(rows[photoIndex]).replace('class="photo"','class="photo" data-carousel-card="'+h(rows[photoIndex].id)+'"')+`<div class="photo-controls">${button('←','photoPrev')}<small>${photoIndex+1} / ${rows.length}</small>${button('→','photoNext')}</div>`;}
let photoCarouselTimer=null,photoCarouselKey=null;
const photoCarouselVideos=new Set();
function homeCardVideo(video){return video.tagName==='VIDEO'&&!!(video.closest('#photo-carousel')||video.dataset.homeCardVideo&&video.closest('#dialog')?.open);}
function syncPhotoCarousel(restart=false){
 for(const video of photoCarouselVideos)if(!video.isConnected||!homeCardVideo(video)){
  photoCarouselVideos.delete(video);delete video.dataset.cardPlaying;video.pause();
 }
 const node=$('#photo-carousel'),photo=node?.querySelector('.photo'),video=node?.querySelector('video'),key=photo?.dataset.carouselCard;
 // Also check native playback state before a queued play event is delivered.
 if(video&&!video.paused&&!video.ended&&!video.error){photoCarouselVideos.add(video);video.dataset.cardPlaying='1';}
 const enabled=route==='home'&&photo&&!document.hidden&&!photoCarouselVideos.size;
 if(!enabled||restart||photoCarouselKey!==key){clearTimeout(photoCarouselTimer);photoCarouselTimer=null;}
 photoCarouselKey=key;
 if(!enabled||photoCarouselTimer!==null)return;
 const timer=setTimeout(()=>{
  if(photoCarouselTimer!==timer)return;photoCarouselTimer=null;
  const currentNode=$('#photo-carousel'),current=currentNode?.querySelector('video');
  if(route!=='home'||document.hidden||!currentNode||photoCarouselVideos.size||current&&!current.paused&&!current.ended&&!current.error){syncPhotoCarousel();return;}
  photoIndex++;currentNode.innerHTML=photoCarousel();syncPhotoCarousel(true);
 },video?11000:8000);
 photoCarouselTimer=timer;
}
function fateResultHtml(){const chosen=state.songs.find(s=>s.songId===fateId);if(!chosen||fateCategory.startsWith('tag:')&&!newPracticeSongTags(chosen).includes(fateCategory.slice(4)))return '<small>讓命運幫你選一首 ♡</small>';if(fateDraw?.songId!==fateId)fateDraw=startDraw({songId:fateId,still:true});const actions=button('🎤 提歌','request',fateId,'tiny','data-kind="saved" data-self="true"')+button('🎁 現點','request',fateId,'tiny','data-kind="live" data-self="true"')+button('這命我不要','fate');
 return '<div class="'+drawCardClass(fateDraw)+'">'+drawCardInner(fateDraw,{title:chosen.title,by:songArtistLabel(chosen),chips:fateChips(chosen),note:chosen.murmur?'💬 '+h(chosen.murmur):'',actions,actionsClass:'actions qd-act'})+'</div>';}
// 12.26-FATE.1 抽到的歌旁邊的小標籤：半首／占幾首、冠歌、幾天前唱過、標籤。sungAt 是記錄「骰到這首」時伺服器順便回的，不用另外連線。
function fateChips(item){
 const own=(state.queue||[]).filter(q=>q?.songId===item.songId),sung=fateDraw?.sungAt?[{songId:item.songId,status:'completed',completedAt:fateDraw.sungAt}]:[],mine=session?.playerId;
 return noteChips([...(songFavorites?.state?.().flags?.[item.songId]===true?[['love','♥ 你的最愛']]:[]),...queueAddNotes(item,{queue:[...own,...sung],crown:crownFor(state,item.songId,clock()),playerName:id=>id===mine?'你':playerName(id),now:Date.parse(clock())||Date.now()}),...newPracticeSongTags(item).slice(0,4).map(t=>['tag',t])]);
}
// 歌已經決定好了（fateId），這裡只管動畫：骰子滾、歌名一直換，停下來才看得到是哪一首。
function rollFate(){
 const paint=()=>{const box=$('#fate-result');if(box)box.innerHTML=fateResultHtml();},still=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,titles=state.songs.filter(s=>!s.hidden).map(s=>s.title);
 const draw=fateDraw=startDraw({songId:fateId,from:fateDraw?.face||1,still,names:Array.from({length:14},()=>titles[Math.floor(Math.random()*titles.length)])});
 fateSound.roll(draw.face===1?1:0,{ms:still?0:ROLL_MS});paint();
 Promise.resolve(globalThis.__drawRecord?.(draw.songId)).then(r=>{if(!r?.sungAt)return;draw.sungAt=r.sungAt;const sub=fateDraw===draw&&!draw.rolling?$('#fate-result .qd-t'):null,item=sub&&song(draw.songId);if(!item)return;const chips=fateChips(item),line=sub.querySelector('.qa-sub');if(line)line.innerHTML=chips;else sub.querySelector('.qd-by').insertAdjacentHTML('afterend','<small class="qa-sub">'+chips+'</small>');}).catch(()=>{});
 if(!still)runDraw(draw,{window,alive:()=>fateDraw===draw,name:()=>$('#fate-result .qd-name'),done:()=>{paint();if(draw.face===1){const die=$('#fate-result .ad');if(die)window.__paHearts?.(die);}}});
}
const newPracticeView={mode:'current',q:'',selected:new Set(),open:false,management:false,page:0,rows:[],total:0,loading:false,error:'',generation:0,scope:null,selectionScope:null,cache:new Map(),pending:null};
function newPracticeIdentity(){return JSON.stringify([state.currentStreamer?.spaceId||'space-001',state.currentStreamer?.id||streamerSlug,streamerSlug,newPracticeView.management,newPracticeView.management?[admin?.accountId,admin?.role,admin?.spaceId,admin?.streamer_id,admin?.device]:[session?.accountId,session?.role,session?.spaceId,session?.playerId,session?.device],!!demo,!!draft]);}
function songTagVocabulary(){return [...new Set([...fateCategories(state.settings,state.songs),NEW_PRACTICE_TAG])];}
function syncSinglePracticeForm(form,target){
 const member=form.querySelector('[name=new]'),reserved=form.querySelector('[name=tags][value="'+NEW_PRACTICE_TAG+'"]'),custom=form.querySelector('[name=customTags]');if(!member||!reserved||!target)return;
 if(target.name==='new'){reserved.checked=member.checked;if(!member.checked&&custom)custom.value=list(custom.value).filter(tag=>tag!==NEW_PRACTICE_TAG).join(',');}
 else if(target.name==='tags'&&target.value===NEW_PRACTICE_TAG){member.checked=reserved.checked;if(!reserved.checked&&custom)custom.value=list(custom.value).filter(tag=>tag!==NEW_PRACTICE_TAG).join(',');}
 else if(target.name==='customTags'&&list(target.value).includes(NEW_PRACTICE_TAG)){member.checked=true;reserved.checked=true;}
}
function syncBulkPracticeForm(form,target){
 const member=form.querySelector('[name=new]'),reserved=form.querySelector('[name=tags][value="'+NEW_PRACTICE_TAG+'"]'),mode=form.elements.tagMode?.value,custom=form.querySelector('[name=customTags]');if(!member||!reserved||!target)return;
 if(!['new','tagMode','tags','customTags'].includes(target.name))return;
 if(target.name==='new'){
  if(member.value){const enabled=member.value==='true';reserved.checked=mode==='remove'?!enabled:enabled;if(custom&&(mode==='remove'?enabled:!enabled))custom.value=list(custom.value).filter(tag=>tag!==NEW_PRACTICE_TAG).join(',');}
  else if(mode==='add'||mode==='remove'){reserved.checked=false;if(custom)custom.value=list(custom.value).filter(tag=>tag!==NEW_PRACTICE_TAG).join(',');}
  else if(mode==='replace'||mode==='clear')member.value=mode==='replace'&&reserved.checked?'true':'false';
  return;
 }
 const hasReserved=reserved.checked||list(custom?.value).includes(NEW_PRACTICE_TAG);
 if(target.name==='customTags'&&hasReserved)reserved.checked=true;
 if(mode==='clear'){if(target.name==='tagMode')member.value='false';return;}
 else if(mode==='replace')member.value=hasReserved?'true':'false';
 else if(mode==='add'&&hasReserved)member.value='true';
 else if(mode==='remove'&&hasReserved)member.value='false';
 else if(target.name==='tags'&&target.value===NEW_PRACTICE_TAG||target.name==='tagMode')member.value='';
}
function newPracticeScope(){return JSON.stringify([newPracticeIdentity(),state.revision,newPracticeView.mode,newPracticeView.q]);}
function newPracticeSelectionScope(){return JSON.stringify([newPracticeIdentity(),state.revision,newPracticeView.mode]);}
function newPracticeReady(){const view=newPracticeView;return view.open&&!!$('#new-practice-panel')&&view.management&&isAdmin()&&!view.loading&&!view.error&&view.scope===newPracticeScope();}
function selectNewPractice(songId,checked){const view=newPracticeView;if(!newPracticeReady()||!view.rows.some(s=>s.songId===songId))return;if(checked&&view.selected.size>=100&&!view.selected.has(songId))return toast('一次最多選取 100 首新練歌曲');checked?view.selected.add(songId):view.selected.delete(songId);renderNewPractice();}
function selectNewPracticePage(){const view=newPracticeView;if(!newPracticeReady())return;const selected=new Set([...view.selected,...view.rows.map(s=>s.songId)]);if(selected.size>100)return toast('一次最多選取 100 首新練歌曲');view.selected=selected;renderNewPractice();}
async function setSelectedNewPractice(enabled){const view=newPracticeView;if(!newPracticeReady())throw Error('新練設定已異動，請重新讀取');const ids=[...view.selected];if(typeof enabled!=='boolean'||!ids.length||ids.length>100||ids.some(id=>{const s=song(id);return !s||s.streamer_id&&s.streamer_id!==state.currentStreamer?.id;}))throw Error('請重新選取本主播的歌曲（一次最多 100 首）');const identity=newPracticeIdentity(),generation=view.generation,page=view.mode==='current'?Math.min(view.page,Math.max(0,Math.ceil((view.total-ids.length)/20)-1)):view.page;await dispatch('newPracticeSet',{songIds:ids,enabled});if(enabled){const titles=ids.map(id=>song(id)?.title).filter(Boolean).slice(0,3);if(titles.length)Promise.resolve().then(()=>broadcasts.suggest('📢 '+hostName()+'學會新歌啦！'+titles.map(t=>'《'+t+'》').join('')+(ids.length>3?'等 '+ids.length+' 首':'')+'已經上架，快來點歌吧 🎤'));}if(!view.open||generation!==view.generation||identity!==newPracticeIdentity()||!$('#new-practice-panel'))return;view.selected.clear();view.cache.clear();await loadNewPractice(page,true);}
function newPracticePanelHtml(){
 const view=newPracticeView,ready=newPracticeReady();
 const controls=view.management?'<div class="tabs">'+button('新練歌曲','practiceMode','current',view.mode==='current'?'active':'')+button('加入新練','practiceMode','add',view.mode==='add'?'active':'')+'</div>'+(view.mode==='add'?'<div class="toolbar"><input id="practice-query" type="search" value="'+h(view.q)+'" placeholder="搜尋本主播歌曲">'+button('搜尋','practiceSearch')+'</div>':'<p class="muted">拖曳調整順序，或按上移／下移。</p>')+'<div class="batch-toolbar">'+button('本頁全選','practiceSelectPage','','',ready?'':'disabled')+button('取消選取','practiceClear')+'<small>已選 '+view.selected.size+' 首</small>'+button(view.mode==='add'?'加入新練':'移除新練','practiceSet',String(view.mode==='add'),'tiny primary',ready&&view.selected.size&&view.selected.size<=100?'':'disabled')+'</div>':'';
 const rows=view.management?view.rows.map(s=>{const date=newPracticeDate(s);return '<article class="song new-practice-row" draggable="'+(view.mode==='current')+'" data-practice-song="'+h(s.songId)+'"><input type="checkbox" data-practice-select="'+h(s.songId)+'" aria-label="選取 '+h(s.title)+'" '+(view.selected.has(s.songId)?'checked':'')+'><div class="info"><b>'+h(s.title)+(s.hidden?' <span class="tag" title="隱藏歌曲" aria-label="隱藏歌曲"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 3l18 18M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12"/><circle cx="12" cy="12" r="3"/></svg></span>':'')+'</b><small>'+h(s.artist)+'</small><small class="practice-date">'+(date?'新練日期：'+time(date):isNewPracticeSong(s)?'新練日期尚未記錄':'尚未設為新練')+'</small></div>'+(view.mode==='current'?'<div class="actions">'+button('上移','newPracticeMove',s.songId,'tiny','data-target="'+h(s.previousSongId||'')+'" data-position="before" '+(s.previousSongId?'':'disabled'))+button('下移','newPracticeMove',s.songId,'tiny','data-target="'+h(s.nextSongId||'')+'" data-position="after" '+(s.nextSongId?'':'disabled'))+'</div>':'')+'</article>';}).join('')||blank('目前沒有符合的歌曲'):songRows(view.rows);
 return controls+(view.loading?blank('讀取新練歌曲中…'):view.error?'<p class="error">'+h(view.error)+'</p>'+button('重新讀取','newPracticeRetry'):rows)+'<div class="pagination">'+button('上一頁','newPracticePage','-1','tiny',view.page&&!view.loading?'':'disabled')+'<small>第 '+(view.page+1)+' 頁 · 共 '+view.total+' 首</small>'+button('下一頁','newPracticePage','1','tiny',(view.page+1)*20<view.total&&!view.loading?'':'disabled')+'</div>';
}
function renderNewPractice(){const panel=$('#new-practice-panel');if(newPracticeView.open&&panel)panel.innerHTML=newPracticePanelHtml();}
async function openNewPractice(management=false){if(management&&!isAdmin())throw Error('請先登入管理');const view=newPracticeView;view.generation++;view.open=true;view.management=management;view.mode='current';view.q='';view.selected.clear();view.pending=null;view.loading=false;view.error='';view.rows=[];view.total=0;view.scope=null;view.selectionScope=null;modal(management?'新練設定':'✨ 新練歌曲','<div id="new-practice-panel"></div>');const dialog=$('#dialog'),panel=$('#new-practice-panel');dialog.addEventListener('close',()=>{view.open=false;view.generation++;view.pending=null;view.selected.clear();view.rows=[];view.total=0;view.cache.clear();view.loading=false;},{once:true});if(management){let dragged=null;panel.addEventListener('dragstart',e=>{const row=e.target.closest('[data-practice-song]');if(!row||view.mode!=='current'||!newPracticeReady())return;dragged={id:row.dataset.practiceSong,scope:newPracticeScope()};e.dataTransfer.setData('text/plain',dragged.id);e.dataTransfer.effectAllowed='move';});panel.addEventListener('dragover',e=>{if(dragged&&e.target.closest('[data-practice-song]')){e.preventDefault();e.dataTransfer.dropEffect='move';}});panel.addEventListener('dragend',()=>{dragged=null;});panel.addEventListener('drop',e=>{const row=e.target.closest('[data-practice-song]'),source=dragged;dragged=null;if(!row||!source||source.scope!==newPracticeScope())return;e.preventDefault();if(source.id!==row.dataset.practiceSong){const r=row.getBoundingClientRect(),position=e.clientY<r.top+r.height/2?'before':'after';moveNewPractice(source.id,row.dataset.practiceSong,position).catch(error=>toast(error.message));}});}await loadNewPractice(0);}
function loadNewPractice(page=0,force=false){
 const view=newPracticeView;if(!view.open||!$('#new-practice-panel'))return Promise.resolve();
 if(view.management&&!isAdmin()){view.selected.clear();view.rows=[];view.total=0;view.cache.clear();view.pending=null;view.generation++;view.loading=false;view.error='請先登入管理';renderNewPractice();return Promise.resolve();}
 if(!Number.isSafeInteger(page)||page<0||page*20>10000000)throw Error('新練歌曲頁碼不正確');
 const scope=newPracticeScope(),selectionScope=newPracticeSelectionScope();
 if(selectionScope!==view.selectionScope){view.selected.clear();view.rows=[];view.total=0;view.selectionScope=selectionScope;}
 if(scope!==view.scope){view.scope=scope;view.cache.clear();view.pending=null;view.generation++;}
 const key=scope+':'+page;view.page=page;
 if(!force&&view.pending?.key===key)return view.pending.promise;
 if(!force&&view.cache.has(key)){view.generation++;view.pending=null;Object.assign(view,view.cache.get(key),{loading:false,error:''});renderNewPractice();return Promise.resolve();}
 const generation=++view.generation,active=()=>view.open&&!!$('#new-practice-panel')&&generation===view.generation&&scope===newPracticeScope()&&(!view.management||isAdmin());
 view.loading=true;view.error='';renderNewPractice();
 const promise=Promise.resolve().then(()=>{
  if(!active())return null;
  if(demo||draft&&isAdmin()){
   const rows=(view.management&&view.mode==='add'?state.songs.filter(s=>(!s.streamer_id||s.streamer_id===state.currentStreamer?.id)&&matchesSong(s,view.q)):newPracticeSongs(state.songs)).filter(s=>view.management||!s.hidden);
   return {rows:rows.slice(page*20,(page+1)*20).map((s,i)=>({...s,previousSongId:view.mode==='current'?rows[page*20+i-1]?.songId||null:null,nextSongId:view.mode==='current'?rows[page*20+i+1]?.songId||null:null})),total:rows.length};
  }
  if(view.management&&view.mode==='add')return api({op:'songSearchRoom',q:view.q,tags:[],visibility:'all',catalogStatus:'all',limit:20,offset:page*20,management:true}).then(r=>{
   if(!Array.isArray(r?.songIds)||r.songIds.length>20||r.songIds.some(id=>typeof id!=='string'||!id)||new Set(r.songIds).size!==r.songIds.length||!Number.isSafeInteger(r.total)||r.total<r.songIds.length)throw Error('新練歌曲資料不正確');
   return {rows:r.songIds.map(id=>{const s=song(id);if(!s)throw Error('歌曲資料已異動，請重新讀取');return s;}),total:r.total};
  });
  return api({op:'newPracticePage',management:view.management,page,limit:20});
 }).then(result=>{
  if(!active())return;
  if(!Array.isArray(result?.rows)||result.rows.length>20||!Number.isSafeInteger(result.total)||result.total<result.rows.length||new Set(result.rows.map(s=>s?.songId)).size!==result.rows.length||result.rows.some(s=>!s||typeof s.songId!=='string'||!s.songId||s.streamer_id&&s.streamer_id!==state.currentStreamer?.id||typeof s.title!=='string'||typeof s.artist!=='string'))throw Error('新練歌曲資料不正確');
  const rows=result.rows.map(s=>({...s,plays:song(s.songId)?.plays??s.plays??0}));Object.assign(view,{rows,total:result.total,loading:false,pending:null});view.cache.set(key,{rows,total:result.total});if(view.cache.size>4)view.cache.delete(view.cache.keys().next().value);renderNewPractice();
 }).catch(error=>{if(!active())return;Object.assign(view,{rows:[],total:0,loading:false,pending:null,error:error.message||'讀取失敗'});renderNewPractice();});
 view.pending={key,promise};return promise;
}
async function moveNewPractice(songId,targetId,position){if(!newPracticeReady()||newPracticeView.mode!=='current')throw Error('新練設定已異動，請重新讀取');if(!targetId||songId===targetId)return;const view=newPracticeView,identity=newPracticeIdentity(),generation=view.generation;await dispatch('newPracticeOrder',{songId,targetId,position});if(!view.open||identity!==newPracticeIdentity()||generation!==view.generation||!$('#new-practice-panel'))return;view.cache.clear();await loadNewPractice(view.page,true);}
// 同一個廳有兩位以上主播才需要跨主播點歌。
const crossRoomsOpen=()=>!inNativeSpace()&&(state.streamers||[]).filter(r=>r.active!==false).length>1;
function renderHome(){
 const st=state.settings.status,c=({'空閒中':['🟢','#79d5b0','歡迎點歌提歌 ♡'],'忙碌中':['🔴','#f299ab','{streamer}忙碌中～'],'準備中':['🟠','#e9b975','暖嗓準備中～'],'暫停點歌':['🟣','#c4a5ed','{streamer}休息一下～']})[st],p=me(),rank=state.rank||[],mine=rank.find(x=>x.mine),popular=[...state.songs].sort((a,b)=>plays(b)-plays(a)).slice(0,5),reco=recommendSongs(state,p?.playerId);
 const home=normalizeHome(state.settings.home),summary=currentAccounting();
 const defaultImage=state.currentStreamer?.banner_url||(streamerSlug==='papa'?'assets/papa-singer-hero.jpg':'');
 const publishedTheme=state.settings.theme||null,heroImage=themeBannerUrl(publishedTheme)||(home.imageMode==='none'?'':home.imageMode==='custom'?home.imageUrl:defaultImage);
 const heroFields={title:'<h2>'+h(home.title||state.currentStreamer?.home_title||hostName()+' PARTY')+'</h2>',subtitle:'<small>'+h(home.subtitle||state.currentStreamer?.subtitle||'')+'</small>',status:'<div class="state-label" style="color:'+c[1]+'">'+c[0]+' '+h(home.statusText||st)+'</div>',message:'<p class="status-note">'+h(home.message||hostText(c[2]))+'</p>',nowPlaying:'<p class="now-playing">目前待播：<strong>'+h(state.nowPlaying?.title||'尚無')+'</strong></p>',preparation:state.nowPlaying?'<p class="preparation-note">'+(state.nowPlaying.preparationMinutes>0?'準備中，請稍後 '+state.nowPlaying.preparationMinutes+' 分鐘':'準備好了，即將開唱 ♡')+'</p>':'',hour:'<div class="hour" id="hour">'+hour()+'</div>',sung:'<p>本場已唱：'+summary.sung+' 次</p>',queue:'<p>待播：'+(state.waitingCount??state.queue.filter(q=>q.status==='waiting').length)+' 首</p>'};
 const banner='<section class="hero integrated-hero">'+(heroImage?'<img src="'+h(heroImage)+'" alt="'+h(state.currentStreamer?.home_title||'音樂時光')+'" fetchpriority="high"'+(publishedTheme?' style="'+themeBannerImageStyle(publishedTheme)+'"':'')+'>':'<div class="hero-placeholder" aria-hidden="true"></div>')+'<div class="hero-overlay">'+home.fieldOrder.filter(k=>home.fields[k]).map(k=>heroFields[k]).join('')+'</div>'+(isAdmin()?'':'<div class="hero-entries">'+(crossRoomsOpen()?'<button type="button" class="hero-entry" data-act="crossStreamers" aria-label="跨主播點歌">跨主播點歌</button>':'')+(inNativeSpace()?'<button type="button" class="zd-hero-entry" data-zodiac="player" aria-label="查看我的今日星座運勢"><i aria-hidden="true">✦</i><i aria-hidden="true">✧</i><span>🔮 今日星座</span></button>':'<button type="button" class="zd-hero-entry" data-gm-fun aria-expanded="false" aria-label="娛樂：星座運勢和小遊戲"><i aria-hidden="true">✦</i><i aria-hidden="true">✧</i><span>🎠 娛樂</span></button><div class="gm-fun-menu" hidden><button type="button" data-zodiac="player">🔮 今日星座</button><button type="button" data-games="auto">🐾 小遊戲</button></div>')+'</div>')+'</section>';
 const search=card('找找'+h(hostName())+'會唱的歌👀','<input id="home-search" aria-label="搜尋歌曲" placeholder="歌名、歌手、語言、標籤都可以…"><div id="home-results">'+homeSearchIdle()+'</div>',true).replace('card wide','card wide home-search-card');
 const fresh=card('✨ 新練歌曲',songRows(newPracticeSongs(state.songs).filter(s=>!s.hidden).slice(0,5)),true,button('查看更多','newPractice'));
 globalThis.__drawPrefetch?.();
 const fate=card('🎲 今天聽什麼？','<div class="fate-toolbar"><select id="fate-category" aria-label="命運分類">'+[['all','完全交給命運'],...fateCategories(state.settings,state.songs).map(t=>['tag:'+t,t])].map(([v,label])=>'<option value="'+h(v)+'" '+(v===fateCategory?'selected':'')+'>'+h(label)+'</option>').join('')+'</select>'+button(diceHtml(),'fate','','tiny dice-button','aria-label="抽一首" title="抽一首"')+'</div><div id="fate-result" class="fate">'+fateResultHtml()+'</div>');
 // 12.25-MINE.2 我的存歌：數字縮在標題旁，下面切換最常聽／最愛／紀錄，歌的右邊直接提歌、現點。
 const credits=card('💾 我的存歌',p?'<div class="mc" id="mine-card">'+mineCardHtml(p.playerId)+'</div>':blank('登入後才可查看 ♡')+button('玩家登入','login'),false,p?minePills(p.playerId):'');
 const ranking=card('🏆 '+(venuePolicySettings(state.settings).radio_enabled?venueName(venuePolicySettings(state.settings).current_space):'')+'存歌排行榜','<small>匿名 Top 5</small>'+ (rank.filter(x=>x.rank<=5).map(x=>'<div class="song"><div class="info">第 '+x.rank+' 名</div><b>'+x.amount+' 首</b></div>').join('')||blank())+'<div class="notice">'+(p?mine?'你的排名：第 '+mine.rank+' 名　存歌：'+mine.amount+' 首':'測試玩家不列入排行':'請登入查看自己的名次')+'</div>');
 const cards=card('🖼️ 展示牆','<div id="photo-carousel">'+photoCarousel()+'</div>',false,button('全部卡片','gallery'));
 const recommendations=card('為你推薦','<p class="subtle">'+(p&&state.queue.some(q=>q.playerId===p.playerId&&q.status==='completed'&&!q.selfProvided)?'依你親自點過的歌手與標籤推薦':'還沒有聆聽偏好，先隨機選幾首 ♡')+'</p>'+songRows(reco));
 if(state.settings.home){const modules={hero:banner,search,fresh,fate,credits,popular:card('🔥 熱門點歌',songRows(popular)),recommendations,crowns:card('👑 冠歌',crownsHtml(state.crowns.filter(c=>isActive(c,clock())||c.legacyDisplay)),true,button('如何冠歌？','crownHelp')),ranking,cards,wishes:card('🌟 許願池','<p>希望'+h(hostName())+'可以學會這首</p>'+button('＋ 許一個新願望','wish','','primary')+(session?button('我的許願','myWishes'):'')+'<small class="wish-gold-tip">🏅 一面金牌學一首歌</small>'),recap:homeAccounting(summary),manual:card('📖 說明書','<div class="manual">'+h(hostText(state.settings.manual).replace('提歌扣存歌','完成演唱才扣存歌'))+'</div>',false,button('價格表','prices'))};const paired=home.visible.wishes&&home.visible.recap,pairKey=home.order.find(k=>['wishes','recap'].includes(k));$('#app').innerHTML='<div class="grid custom-home">'+home.order.filter(k=>home.visible[k]&&(!paired||!['wishes','recap'].includes(k)||k===pairKey)).map(k=>paired&&k===pairKey?'<div class="compact-pair home-bottom-pair wide"><div class="home-module home-module-wishes" data-home-module="wishes">'+modules.wishes+'</div><div class="home-module home-module-recap" data-home-module="recap">'+modules.recap+'</div></div>':'<div class="home-module home-module-'+k+(['hero','search','fresh','crowns'].includes(k)?' wide':'')+'" data-home-module="'+k+'">'+modules[k]+'</div>').join('')+'</div>';return;}
 $('#app').innerHTML=banner+'<div class="grid">'+search+fresh+'<div class="compact-pair mini-pair">'+fate+credits+'</div>'+card('🔥 熱門點歌',songRows(popular))+recommendations+card('👑 冠歌',crownsHtml(state.crowns.filter(c=>isActive(c,clock())||c.legacyDisplay)),true,button('如何冠歌？','crownHelp'))+'<div class="home-stack">'+ranking+cards+'</div><div class="compact-pair home-bottom-pair">'+card('🌟 許願池','<p class="muted">希望'+h(hostName())+'可以學會這首<br>需要使用玩家身分投遞</p>'+button('＋ 許一個新願望','wish','','primary')+(session?button('我的許願','myWishes'):'')+'<small class="wish-gold-tip">🏅 一面金牌學一首歌</small>')+homeAccounting(currentAccounting())+'</div>'+card('📖 說明書','<div class="manual">'+h(hostText(state.settings.manual).replace('提歌扣存歌','完成演唱才扣存歌'))+'</div>',false,button('價格表','prices'))+'</div>';
}
function recommendSongs(s,id){const history=s.queue.flatMap(q=>q.items?q.items.map(i=>({...q,songId:i.songId})):q).filter(q=>q.playerId===id&&q.status==='completed'&&!q.selfProvided&&!q.test),artists=new Set(),tags=new Set();for(const q of history){const item=s.songs.find(x=>x.songId===q.songId);if(item){item.artist.split(/[／/,，]/).forEach(x=>artists.add(x.trim()));item.tags.forEach(x=>tags.add(x));}}const seed=id||'guest',hash=str=>{let n=2166136261;for(const char of str)n=Math.imul(n^char.charCodeAt(0),16777619);return n>>>0;};return [...s.songs].sort((a,b)=>{const score=x=>x.artist.split(/[／/,，]/).filter(y=>artists.has(y.trim())).length*3+x.tags.filter(y=>tags.has(y)).length*2;return score(b)-score(a)||hash(seed+liveDay(clock(),roomRollover(state))+a.songId)-hash(seed+liveDay(clock(),roomRollover(state))+b.songId);}).slice(0,5);}

function filteredSongs(){return state.songs.filter(s=>(!filters.language||s.cat===filters.language)&&matchesSong(s,filters.q,filters.tags)&&(!isAdmin()||(songCatalogStatusFilter==='all'||(s.catalogStatus||'unlinked')===songCatalogStatusFilter)&&(songVisibilityFilter==='all'||(songVisibilityFilter==='hidden')===!!s.hidden))&&(!(isAdmin()&&songUntaggedOnly)||!songHasTag(s)));}
function roomSearchKey(q,tags,page,view='book'){return JSON.stringify([state.currentStreamer?.spaceId||'space-001',state.currentStreamer?.id||streamerSlug,view==='songs'?[!!admin,admin?.role||null,admin?.accountId||null,admin?.streamer_id||null]:[!!session,session?.role||null,session?.accountId||null,session?.playerId||null],streamerSlug,state.revision,view,String(q).trim(),[...tags].sort(),page,view==='home'?'':filters.language||'',view==='songs'?songVisibilityFilter:'visible',view==='songs'?songCatalogStatusFilter:'all',listSorts[view]||'default']);}
function bookSearchResult(){
 if(!filters.q.trim()&&!isAdmin()&&listSorts.book==='default'||demo||draft)return null;
 const view=isAdmin()?'songs':'book',current=roomSearch[view];
 const page=current?.key===roomSearchKey(filters.q,filters.tags,current?.page||0,view)?current.page:0;
 const result=current,key=roomSearchKey(filters.q,filters.tags,page,view);
 if(!result||result.key!==key){scheduleMissingRoomSearch(view,key);return {rows:[],nav:'',loading:true};}
 if(result.localFallback){const local=paginate(filteredSongs(),view,20);return {...local,loading:false,nav:'<p class="muted">歌詞搜尋暫時無法連線，以下僅搜尋歌名、歌手與標籤。</p>'+local.nav};}
 const rows=result.songIds.map(id=>song(id)).filter(Boolean);
 return {rows,loading:false,nav:`<div class="pagination">${button('上一頁','roomSearchPage','-1','tiny',page?'':'disabled')}<small>第 ${page+1} 頁 · 共 ${result.total||0} 首</small>${button('下一頁','roomSearchPage','1','tiny',result.hasMore?'':'disabled')}</div>`};
}
function scheduleMissingRoomSearch(view,key){
 if(roomSearch.pendingKey===key||roomSearch.scheduledKey===key)return;
 roomSearch.scheduledKey=key;setTimeout(()=>{if(roomSearch.scheduledKey!==key)return;roomSearch.scheduledKey=null;const currentView=isAdmin()?'songs':'book';if((view==='songs'?route==='admin'&&tab==='songs':route==='book')&&currentView===view&&roomSearchKey(filters.q,filters.tags,0,view)===key)loadRoomSongSearch(view,filters.q,filters.tags,0);},350);
}
async function loadRoomSongSearch(view,q,tags=[],page=0){
 const text=String(q||'').trim();if(!text&&view!=='songs'&&listSorts[view]==='default'||demo||draft)return;
 page=Math.max(0,page);const key=roomSearchKey(text,tags,page,view);if(roomSearch.pendingKey===key)return;const generation=++roomSearch.generation,cached=roomSearch.cache.get(key);roomSearch.pendingKey=key;
 let response;
 if(cached&&Date.now()-cached.at<30000)response=cached.data;
 else if(roomSearch.unsupported)response={localFallback:true};
 else try{response=await api({op:'songSearchRoom',q:text,tags,tagMatch:'all',sort:listSorts[view]||'default',limit:view==='home'?5:20,offset:page*(view==='home'?5:20),...(view!=='home'&&filters.language?{language:filters.language}:{}),...(view==='songs'?{visibility:songVisibilityFilter,catalogStatus:songCatalogStatusFilter}:{})});
  if(roomSearch.cache.size>50)roomSearch.cache.clear();roomSearch.cache.set(key,{at:Date.now(),data:response});
 }catch(err){response={localFallback:true};if(/未知操作|不支援|unsupported|unknown op/i.test(err.message))roomSearch.unsupported=true;}
 if(roomSearch.pendingKey===key)roomSearch.pendingKey=null;
 if(key!==roomSearchKey(view==='home'?text:filters.q,view==='home'?tags:filters.tags,page,view)||generation!==roomSearch.generation||view!=='home'&&((view==='songs'?(route!=='admin'||tab!=='songs'):route!=='book')||filters.q.trim()!==text)||view==='home'&&(route!=='home'||$('#home-search')?.value.trim()!==text))return;
 const result={key,page,songIds:response.songIds||[],total:response.total||0,hasMore:!!response.hasMore,localFallback:!!response.localFallback};roomSearch[view]=result;
 if(view==='home'){const holder=$('#home-results');if(holder)holder.innerHTML=songRows(result.localFallback?state.songs.filter(s=>matchesSong(s,text)).slice(0,5):result.songIds.map(id=>song(id)).filter(Boolean));}
 else renderSongResults();
}
function visibleLanguages(){
 if(roomLanguages.data?.mode==='custom')return roomLanguages.data.languages||[];
 const used=[...new Set(state.songs.map(row=>String(row.cat||'')).filter(Boolean))],listed=roomLanguages.data?.languages||[];
 return used.map(name=>listed.find(row=>row.name===name)||{name,sortOrder:9999}).sort((a,b)=>(a.sortOrder??9999)-(b.sortOrder??9999)||a.name.localeCompare(b.name,'zh-TW'));
}
function languageOptionsHtml(){return '<option value="">全部語言</option>'+visibleLanguages().map(row=>'<option value="'+h(row.name)+'" '+(filters.language===row.name?'selected':'')+'>'+h(row.name)+'</option>').join('');}
function scheduleRoomLanguages(){
 if(demo||draft||roomLanguages.loading||Date.now()-roomLanguages.loadedAt<300000)return;
 roomLanguages.loading=true;setTimeout(async()=>{
  try{roomLanguages.data=await api({op:'catalogLanguageFilter'});}catch{ /* Metadata-only local filters keep older deployments usable. */ }
  finally{roomLanguages.loadedAt=Date.now();roomLanguages.loading=false;const select=$('#song-language');if(select){if(filters.language&&!visibleLanguages().some(row=>row.name===filters.language)){filters.language='';roomSearch.generation++;renderSongResults();}select.innerHTML=languageOptionsHtml();}}
 },0);
}
async function editLanguageFilters(){
 if(!isAdmin())return;
 if(demo||draft)return toast('語言篩選設定請在正式主播後台使用');
 const [settings,templates]=await Promise.all([api({op:'catalogLanguageFilter',management:true}),api({op:'catalogTemplates',management:true})]);
 const selected=new Set(settings.languageIds||[]),choices=(templates.languages||[]).filter(row=>row.active!==false||selected.has(row.id));
 modal('本主播歌本的語言篩選',nativeSelect('mode','顯示方式',[['auto','只顯示本主播已有的語言'],['custom','自行選擇要顯示的語言']],settings.mode||'auto')+'<p class="muted">只調整歌本篩選選項，不會刪除歌曲或修改歌曲語言。</p><div class="chips">'+choices.map(row=>check('languageIds',row.name+(row.active===false?'（已停用）':''),selected.has(row.id)).replace('name="languageIds"','name="languageIds" value="'+h(row.id)+'"')).join('')+'</div>',async f=>{
  const data=await api({op:'catalogLanguageFilterSave',mode:f.get('mode'),languageIds:f.get('mode')==='custom'?f.getAll('languageIds'):[],management:true});
  roomLanguages.data=data;roomLanguages.loadedAt=Date.now();filters.language='';roomSearch.generation++;render();toast('語言篩選已更新');
 });
}

function posterPick(s){if(route==='admin'){onBehalf(s.songId);return;}const c=crownFor(state,s.songId,clock());modal(h(s.title)+(c?' 👑':''),`<p class="muted full">${h(songArtistLabel(s))}${(s.tags||[]).length?' · '+s.tags.map(t=>'#'+h(t)).join(' '):''}</p><div class="actions full poster-pick-actions">${button('提歌','request',s.songId,'primary','data-kind="saved"')}${button('現點','request',s.songId,'','data-kind="live"')}</div><div class="full poster-back-row">${button('‹ 回圖片歌單','songPosterBack','','poster-back')}</div>`);}
let posterLastAll=false;function openSongPoster(all=false){posterLastAll=all;const songs=state.songs.filter(s=>!s.hidden&&!s.deleted);if(!songs.length){toast('歌本還沒有歌曲可以做成圖片');return;}let count;const langs=[...new Set(songs.map(s=>s.cat).filter(Boolean))];count=new Map();for(const s of songs)for(const t of s.tags||[])count.set(t,(count.get(t)||0)+1);const vocab=songTagVocabulary(),tags=[...vocab.filter(t=>count.has(t)),...[...count.keys()].filter(t=>!vocab.includes(t)).sort((a,b)=>count.get(b)-count.get(a))];openSongPosterViewer({modal,h,toast,songs,onPick:posterPick,pickHint:route==='admin'?'直接點擊圖中歌名可加入待播':'直接點擊圖中歌名可點歌',name:state.currentStreamer?.display_name||'',config:posterConfig(state.settings),languages:langs,tags,initial:all?{}:{language:filters.language,tag:filters.tags.length===1?filters.tags[0]:''}}).catch(e=>toast(e.message||'圖片歌單產生失敗'));}
function homeSearchIdle(){return '<div class="home-search-actions home-search-idle">'+button('🖼️ 圖片歌單','songPosterAll','','tiny song-poster-btn')+button('完整歌本 ↗','book','','tiny')+'</div>';}
function songPosterSettings(){const c=posterConfig(state.settings);let bgUrl=c.customBg;modal('🖼️ 圖片歌單設定',`<p class="muted full">玩家在歌本按「🖼️ 圖片歌單」時，會用這裡的設定把歌單畫成圖片。圖片在玩家手機上產生，不會多用伺服器流量。</p>${nativeSelect('perPage','每張幾首',Object.keys(POSTER_SIZES).map(n=>[n,n+' 首']),String(c.perPage))}${nativeSelect('tone','底色',[['auto','自動（跟主題深淺）'],['light','淺色'],['dark','深色']],c.toneSetting)}<div class="full"><span>歌單顏色</span><label class="poster-color-row"><input type="radio" name="colorMode" value="theme" ${c.customColor?'':'checked'}> 跟著主題色 <i class="poster-swatch" style="background:${h(c.themeColor)}"></i></label><label class="poster-color-row"><input type="radio" name="colorMode" value="custom" ${c.customColor?'checked':''}> 自己選 <input type="color" name="color" value="${h(c.customColor||c.themeColor)}" aria-label="選擇歌單顏色"></label></div><div class="full"><span>歌單底圖（可不上傳）</span><p class="muted">沒上傳就用主題背景；沒有主題就用公版（顏色跟著上面的歌單顏色）。</p><div data-poster-bg>${bgUrl?'<img class="poster-bg-preview" src="'+h(bgUrl)+'" alt="目前的歌單底圖">':'<small>目前沒有上傳</small>'}</div><input type="file" name="bg" accept="image/*">${bgUrl?'<label><input type="checkbox" name="removeBg"> 移除目前底圖</label>':''}</div>`,async f=>{const file=f.get('bg');if(f.get('removeBg'))bgUrl='';if(file&&file.size){if(demo)throw Error('預覽測試模式不能上傳圖片');bgUrl=(await api({op:'upload',image:await compress(file,1440),mime:'image/webp'})).url;}await dispatch('settings',{songPoster:cleanPosterSettings({tone:f.get('tone'),perPage:f.get('perPage'),color:f.get('colorMode')==='custom'?f.get('color'):'',bgUrl})});toast('圖片歌單設定已儲存');});}
function songToolbar(adminMode=false){scheduleRoomLanguages();return `<div class="toolbar song-search-toolbar${adminMode?' sb-search':''}"><input type="search" id="song-q" aria-label="搜尋歌曲" placeholder="🔍 歌名、歌手、語言、歌詞、標籤都能搜…" value="${h(filters.q)}"><label>${adminMode?'':'語言'}<select id="song-language" aria-label="篩選歌曲語言">${languageOptionsHtml()}</select></label>${button('清除','clearFilters')}${button('🖼️ 圖片歌單','songPoster','','tiny song-poster-btn')}</div>${adminMode?'<div class="song-create-actions sb-create">'+button('＋ 新增歌曲','newSong','','primary')+button('📚 從共同曲庫挑歌','catalogBrowse')+button('批量匯入','import','songs')+'</div><div class="sb-tools">'+button('⚙ 新練設定','newPracticeManage','','tiny cf-link')+button('🌐 語言篩選','languageFilterSettings','','tiny cf-link')+button('🏷 管理標籤','songTagManage','','tiny cf-link')+'</div>':''}<details data-tags ${tagsExpanded?'open':''}><summary>標籤篩選（已選 ${filters.tags.length} 個）${filters.tags.length?' · '+h(filters.tags.slice(0,3).join('、')):' · 展開'}</summary><input type="search" data-tag-search placeholder="搜尋標籤" aria-label="搜尋標籤"><div class="chips search-tags" role="group" aria-label="標籤多選">${songTagVocabulary().map(t=>`<label><input type="checkbox" data-filter-tag="${h(t)}" ${filters.tags.includes(t)?'checked':''}>${h(t)}</label>`).join('')}<small>可多選，需同時符合全部標籤</small></div></details>`;}
let hideMgr={mode:'all',q:'',sel:new Set()},hideMgrTimer=null,hideUndoTimer=null;
function hideMgrSongs(){return state.songs.filter(s=>!s.deleted&&(!s.streamer_id||s.streamer_id===state.currentStreamer?.id));}
function hideMgrBody(){const all=hideMgrSongs(),hiddenAll=all.filter(s=>s.hidden),q=hideMgr.q.trim(),tabs='<div class="tabs hide-mgr-tabs">'+button('搜尋隱藏','hideMgrMode','all',hideMgr.mode==='all'?'tiny active':'tiny')+button('已隱藏 '+hiddenAll.length+' 首','hideMgrMode','hidden',hideMgr.mode==='hidden'?'tiny active':'tiny')+'</div>',search='<input type="search" id="hide-mgr-q" maxlength="60" placeholder="輸入歌名或歌手" aria-label="搜尋歌曲" autocomplete="off" value="'+h(hideMgr.q)+'">';
 if(hideMgr.mode==='all'){const rows=q?all.filter(s=>matchesSong(s,q)).slice(0,8):[];const row=s=>'<div class="hide-mgr-row"><div class="hide-mgr-info"><b>'+h(s.title)+(s.version?' <span class="hide-mgr-ver">'+h(s.version)+'</span>':'')+'</b><small>'+h(s.artist)+(s.hidden?' · 🙈 已隱藏':'')+'</small></div>'+button(s.hidden?'恢復':'隱藏','hideMgrToggle',s.songId,'hide-mgr-btn'+(s.hidden?' primary':''))+'</div>';
  return tabs+search+(q?'<div class="hide-mgr-list">'+(rows.map(row).join('')||'<p class="muted hide-mgr-empty">找不到這首歌</p>')+'</div>'+(all.filter(s=>matchesSong(s,q)).length>8?'<small class="muted">還有更多，請多輸入幾個字。</small>':''):'');}
 const rows=(q?hiddenAll.filter(s=>matchesSong(s,q)):hiddenAll),n=hideMgr.sel.size;
 const row=s=>'<label class="hide-mgr-row hide-mgr-pick"><input type="checkbox" data-hide-sel="'+h(s.songId)+'" '+(hideMgr.sel.has(s.songId)?'checked':'')+'><span class="hide-mgr-info"><b>'+h(s.title)+(s.version?' <span class="hide-mgr-ver">'+h(s.version)+'</span>':'')+'</b><small>'+h(s.artist)+'</small></span></label>';
 return tabs+(hiddenAll.length>6?search:'')+(rows.length?'<div class="hide-mgr-list">'+rows.map(row).join('')+'</div><div class="hide-mgr-bar">'+button(n===rows.length?'取消全選':'全選','hideMgrAll','','tiny')+button('恢復顯示'+(n?'（'+n+'）':''),'hideMgrRestore','','tiny primary',n?'':'disabled')+'</div>':'<p class="muted hide-mgr-empty">'+(q?'沒有符合的隱藏歌曲':'目前沒有隱藏的歌曲 ✨')+'</p>');}
function hideMgrRefresh(){const box=$('#hide-mgr');if(box){const had=document.activeElement?.id==='hide-mgr-q',pos=had?document.activeElement.selectionStart:0;box.innerHTML=hideMgrBody();if(had){const el=$('#hide-mgr-q');el.focus();try{el.setSelectionRange(pos,pos);}catch{}}}}
function hideMgrOpen(){hideMgr={mode:'all',q:'',sel:new Set()};modal('隱藏管理','<div id="hide-mgr">'+hideMgrBody()+'</div>');}
function hideUndoBar(text,fn){document.querySelector('.undo-bar')?.remove();clearTimeout(hideUndoTimer);const bar=document.createElement('div');bar.className='undo-bar';bar.setAttribute('role','status');bar.innerHTML='<span></span><button type="button">復原</button>';bar.firstChild.textContent=text;bar.lastChild.onclick=async()=>{bar.remove();clearTimeout(hideUndoTimer);try{await fn();}catch(err){toast(err.message||'復原失敗');}};($('#dialog[open]')||document.body).append(bar);hideUndoTimer=setTimeout(()=>bar.remove(),8000);}
async function hideMgrRestore(){const ids=[...hideMgr.sel].filter(id=>song(id)?.hidden);if(!ids.length)return;for(const id of ids){const cur=song(id);if(cur)await dispatch('song',{...cur,hidden:false,plays:plays(cur)});}hideMgr.sel.clear();hideMgrRefresh();hideUndoBar('已恢復 '+ids.length+' 首',async()=>{for(const id of ids){const now=song(id);if(now&&!now.hidden)await dispatch('song',{...now,hidden:true,plays:plays(now)});}hideMgrRefresh();});}
async function hideMgrToggle(id){const cur=song(id);if(!cur)return;const to=!cur.hidden;await dispatch('song',{...cur,hidden:to,plays:plays(cur)});hideMgrRefresh();hideUndoBar((to?'已隱藏：':'已恢復顯示：')+cur.title,async()=>{const now=song(id);if(!now||!!now.hidden===!to)return;await dispatch('song',{...now,hidden:!to,plays:plays(now)});hideMgrRefresh();});}
document.addEventListener('change',e=>{const el=e.target;if(!el?.matches?.('[data-hide-sel]'))return;if(el.checked)hideMgr.sel.add(el.dataset.hideSel);else hideMgr.sel.delete(el.dataset.hideSel);hideMgrRefresh();});
document.addEventListener('input',e=>{if(e.target?.id!=='hide-mgr-q'||e.isComposing)return;clearTimeout(hideMgrTimer);const v=e.target.value;hideMgrTimer=setTimeout(()=>{hideMgr.q=v;hideMgrRefresh();},250);});
document.addEventListener('compositionend',e=>{if(e.target?.id!=='hide-mgr-q')return;clearTimeout(hideMgrTimer);hideMgr.q=e.target.value;hideMgrRefresh();});
function songStatusToolbar(){return '<div class="tabs song-visibility-tabs">'+button('歌曲','songVisibilityMode','visible',songVisibilityFilter==='visible'?'active':'')+button('隱藏歌曲','songVisibilityMode','hidden',songVisibilityFilter==='hidden'?'active':'')+'</div><div class="song-catalog-options catalog-membership-tabs"><small>共同曲庫</small>'+[['all','全部'],['linked','已綁定'],['unlinked','未綁定']].map(([id,label])=>button(label,'songCatalogStatus',id,songCatalogStatusFilter===id?'tiny active':'tiny','aria-pressed="'+(songCatalogStatusFilter===id)+'"')).join('')+'</div>';}
function renderBook(){const found=bookSearchResult(),p=found||paginate(filteredSongs(),'book',20);$('#app').innerHTML=card('🎵 歌本',`<div class="actions">${button('共同歌本','common-book','','tiny')}${session&&!inNativeSpace()?button('♥ 我的最愛','myFavorites'):''}</div>`+songToolbar()+`<div id="song-list">${sortControl('book')}${found?.loading?blank('搜尋中…'):songRows(p.rows)}${p.nav||''}</div>`,true);}
function renderCommonBook(){const rows=commonBook.rows||[];$('#app').innerHTML=`<section class="card common-book"><div class="section-head"><div><small>PA • PARTY</small><h1>共同歌本</h1><p class="muted">找一首歌，看看哪位主播、哪個版本會唱。</p></div>${button('回'+h(hostName())+'歌本','book')}</div><div class="toolbar common-book-filters"><input id="common-book-q" type="search" value="${h(commonBook.q)}" placeholder="搜尋歌名或歌手" aria-label="搜尋共同歌本">${nativeSelect('common-language','語言',[['','全部語言'],...commonBook.options.languages],commonBook.language)}${nativeSelect('common-performer','演唱類型',[['','全部類型'],...commonBook.options.performerTypes],commonBook.performerType)}<label>版本類型<select name="common-version" aria-label="版本類型">${versionOptions(commonBook.options,commonBook)}</select></label></div>${commonRankHtml()}${commonBook.error?'<p class="error">'+h(commonBook.error)+'</p>':''}<div id="common-book-results">${sortControl('common')}${commonBook.loading?blank('搜尋中…'):rows.map(f=>`<article class="common-family"><h2>《${h(f.title)}》</h2>${(f.variants||[]).map(v=>`<div class="common-variant"><b>${h(v.versionLabel||'原版')} · ${h(v.artist)}</b>${(v.streamers||[]).map(r=>`<div class="common-streamer"><div>${button(h(r.name),'commonStreamer',r.slug,'tiny')}</div><div class="actions">${button('現點','commonRequest',r.songId,'tiny','data-slug="'+h(r.slug)+'" data-kind="live"')}${button('提歌','commonRequest',r.songId,'tiny','data-slug="'+h(r.slug)+'" data-kind="saved"')}</div></div>`).join('')}</div>`).join('')}</article>`).join('')||blank('沒有符合的共同歌曲')}</div><div class="pagination">${button('上一頁','commonBookPage','-1','tiny',commonBook.page?'':'disabled')}<small>第 ${commonBook.page+1} 頁 · 共 ${commonBook.total} 首共同歌曲</small>${button('下一頁','commonBookPage','1','tiny',(commonBook.page+1)*12<commonBook.total?'':'disabled')}</div></section>`;}
let commonRank={period:'week',cache:{}};
async function loadCommonRank(){if(demo)return;const k=commonRank.period,hit=commonRank.cache[k];if(hit&&Date.now()-hit.at<300000)return;try{const r=await api({op:'publicSongRanking',period:k});commonRank.cache[k]={at:Date.now(),rows:r.rows||[]};}catch{commonRank.cache[k]={at:Date.now(),rows:[]};}if(route==='common-book')renderCommonBook();}
function commonRankHtml(){const hit=commonRank.cache[commonRank.period],medal=r=>r===1?'🥇':r===2?'🥈':r===3?'🥉':r;return '<details class="common-rank" open><summary>🏆 大家常聽 TOP 10</summary><div class="tabs">'+button('本週','commonRankPeriod','week',commonRank.period==='week'?'tiny active':'tiny')+button('本月','commonRankPeriod','month',commonRank.period==='month'?'tiny active':'tiny')+'</div>'+(!hit?'<small class="muted">讀取中…</small>':hit.rows.length?'<ol class="common-rank-list">'+hit.rows.map(r=>'<li><span class="common-rank-no">'+medal(r.rank)+'</span><span class="common-rank-song"><b>'+h(r.title)+(r.versionLabel?' <small>（'+h(r.versionLabel)+'）</small>':'')+'</b><small>'+h(r.artist)+'</small></span><span class="common-rank-n">'+r.count+' 次</span></li>').join('')+'</ol>':'<small class="muted">這段期間還沒有足夠的點歌紀錄 🎶</small>')+'</details>';}
async function loadCommonBook(page=0){if(route!=='common-book')return;void loadCommonRank();const generation=++commonBook.generation;commonBook.page=Math.max(0,page);commonBook.loading=true;renderCommonBook();if(demo){commonBook.rows=[];commonBook.total=0;commonBook.loading=false;renderCommonBook();return;}try{const response=await api({op:'catalogSongbook',q:commonBook.q,language:commonBook.language,performerType:commonBook.performerType,versionKind:commonBook.versionKind,versionLabel:commonBook.versionLabel,sort:commonBook.sort,limit:12,offset:commonBook.page*12});if(generation!==commonBook.generation)return;commonBook.rows=response.rows||[];commonBook.total=response.total||0;if(response.filters)commonBook.options={languages:response.filters.languages||[],performerTypes:response.filters.performerTypes||[],versionKinds:response.filters.versionKinds||[],versionLabels:response.filters.versionLabels||[]};commonBook.error='';}catch(err){if(generation!==commonBook.generation)return;commonBook.error=err.message;commonBook.rows=[];}finally{if(generation===commonBook.generation){commonBook.loading=false;renderCommonBook();}}}
function commonBookDestination(slug,songId=null,kind=null){const u=new URL(roomDestination(slug));for(const key of ['adminTab','tab','player','queue'])u.searchParams.delete(key);if(songId){u.searchParams.set('commonRequest',songId);u.searchParams.set('commonKind',kind);}u.hash=songId?'book':'home';location.href=u.href;}
async function commonBookRequest(slug,songId,kind){if(slug!==streamerSlug){commonBookDestination(slug,songId,kind);return;}await go('book');await requestSong(songId,kind);}
function renderGallery(){const rows=state.cards.filter(c=>galleryFilter==='history'||galleryFilter==='current'&&currentCards().includes(c)||galleryFilter==='expired'&&c.expiresAt&&timeValue(c.expiresAt)<=Date.now()+offset);$('#app').innerHTML=card('🖼️ 卡片牆',`<div class="tabs">${[['current','目前卡片'],['history','歷史卡片'],['expired','已過期']].map(([id,label])=>button(label,'galleryFilter',id,galleryFilter===id?'active':'')).join('')}</div><div class="gallery">${orderedCards(rows).map(photoHtml).join('')||blank()}</div>`,true);}
function playerTabs(id,manager=false){const p=state.players.find(x=>x.playerId===id);if(!p)return blank('找不到玩家');const qs=state.queue.filter(q=>q.playerId===id),done=qs.filter(q=>q.status==='completed'&&!q.test&&!q.selfProvided),cs=state.crowns.filter(c=>c.playerId===id),cards=state.cards.filter(c=>c.playerId===id),wishes=state.wishes.filter(w=>w.playerId===id),names=[['overview','基本資料'],['loves','愛聽的歌'],['queue','點歌歷史'],['achievements','勳章'],['crowns','冠歌'],['cards','卡片'],['wishes','許願'],['ledger','存歌']];if(!manager)return playerCenterHtml(p,{qs,cs,cards,wishes});let body='';if(subtab==='overview'){body=`${(p.quotaRights||[]).map(right=>'<p class="exclusive-quota" style="color:#ffd45c">👑 專屬'+h(right.streamer_name)+'提歌權 +'+right.extra_quota+'</p>').join('')}<div class="stats player-small-stats ps-grid"><div class="stat ps-wide"><span class="ps-ic">💾</span><span class="ps-txt"><small>存歌</small><b>${storedBalanceHtml(id)}</b></span></div><div class="stat"><span class="ps-ic">🎤</span><b>${qs.filter(q=>q.status==='completed'&&!q.test&&!q.selfProvided).length}</b><small>已唱</small></div><div class="stat"><span class="ps-ic">👑</span><b>${cs.length}</b><small>冠歌</small></div><div class="stat"><span class="ps-ic">🖼️</span><b>${cards.length}</b><small>卡片</small></div></div><div class="notice">${h(p.certification?'🐯 平台認證：'+p.certification:say('center'))}</div><div class="center-quick">${button('🏅 查看勳章','subtab','achievements','tiny')}</div><div class="notice">ID：${h(p.ids.join('、')||'尚未填寫')}<br>曾用名：${h(p.names.join('、'))}${/^\d{2}-\d{2}$/.test(p.birthday||'')?'<br>🎂 生日：'+Number(p.birthday.slice(0,2))+'/'+Number(p.birthday.slice(3)):'<br>🎂 生日：玩家還沒填'}</div>${button('編輯玩家／密碼','editPlayer',id)+button('專屬提歌權','editExtraQuota',id)+(isSuperAdmin()?button(p.archived?'恢復玩家':'封存玩家',p.archived?'playerRestore':'playerArchive',id,'tiny danger',playerArchiveView.pending.size?'disabled':''):'')}`;}if(subtab==='loves')body='<div id="loves-panel" data-player="'+h(id)+'"></div>';if(subtab==='achievements')body='<div id="achievement-panel" data-player="'+h(id)+'" data-management="'+manager+'">'+blank(demo?'預覽模式不讀取正式勳章':'讀取勳章中…')+'</div>';if(subtab==='ledger')body=ledgerRows(id,manager);if(subtab==='queue')body=playerHistoryHtml(id,qs,()=>'<div class="player-record-heading"><h3>目前操作</h3></div>'+queueRows(qs.filter(q=>['pending','waiting'].includes(q.status)),true,true,false,false,true));if(subtab==='crowns')body=crownsHtml(cs,manager);if(subtab==='cards')body=`<div class="gallery">${orderedCards(cards).map(photoHtml).join('')||blank()}</div>`;if(subtab==='wishes')body=wishes.length?wishRows(wishes,manager):blank('這位玩家還沒有許願');return `<h2 class="player-profile-title">${h(p.name)}</h2><div class="tabs player-center-tabs">${names.map(([k,n])=>button(n,'subtab',k,subtab===k?'active':'')).join('')}</div>${body}`;}
// 12.25-CENTER.1 玩家中心：名片＋總覽／愛聽／紀錄／收藏。每一頁的資料與動作都沿用原本的，只重新排。
const medalCountKey=id=>'pa-medals:'+id+':'+(state.currentStreamer?.id||'');
function rememberMedals(value){if(!value?.rows||value.manager||!session?.playerId)return;try{localStorage.setItem(medalCountKey(session.playerId),String(value.rows.filter(r=>r.currentActive).length));}catch{}}
function playerCenterHtml(p,{qs,cs,cards,wishes}){
 const id=p.playerId,settings=venuePolicySettings(state.settings),radio=settings.radio_enabled,reserved=reservedCredits(state,id),mine=session?.playerId===id;let body='',medals='';try{medals=localStorage.getItem(medalCountKey(id))||'';}catch{}
 const sung=qs.filter(q=>q.status==='completed'&&!q.test&&!q.selfProvided).length;
 if(subtab==='favorites'&&mine)body=lovedTabHtml(id);
 else if(subtab==='queue')body='<section class="card pc-card"><div class="section-head"><h2>紀錄</h2></div>'+playerRecordsHtml(id,qs)+'</section>';
 else if(subtab==='collection')body=centerCollectionHtml({button,counts:{achievements:/^\d+$/.test(medals)?'持有 '+Number(medals)+' 枚':'看我拿到哪些',crowns:cs.length?cs.length+' 首':'目前沒有',cards:cards.length?cards.length+' 張':'目前沒有',wishes:wishes.length?wishes.length+' 個':'還沒有許願'}});
 else if(centerTab(subtab)==='collection')body='<section class="card pc-card">'+centerShelfHead(button,subtab)+(subtab==='achievements'?'<div id="achievement-panel" data-player="'+h(id)+'" data-management="false">'+blank(demo?'預覽模式不讀取正式勳章':'讀取勳章中…')+'</div>':subtab==='crowns'?crownsHtml(cs,false):subtab==='cards'?'<div class="gallery">'+(orderedCards(cards).map(photoHtml).join('')||blank())+'</div>':wishes.length?wishRows(wishes,false):blank('還沒有許願，到首頁的「許願池」投一個吧 ♡'))+'</section>';
 else{
  const often=oftenSongs(id).slice(0,3);
  body=centerStatsHtml({button,sung,medals:/^\d+$/.test(medals)?Number(medals):'🏅',crowns:cs.length,cards:cards.length})+centerWaitingHtml()
   +(mine?'<section class="card pc-card"><div class="section-head"><h2>愛聽的歌</h2>'+button('全部 ›','subtab','favorites','tiny pc-link')+'</div>'+(often.map(r=>loveSongHtml(song(r.songId),{note:' · 聽過 '+r.listenedCount+' 次'})).join('')||'<p class="pc-none">還沒有唱完的歌，點一首來聽吧 ♡</p>')+'</section>':'')
   +centerProfileHtml({h,button,ids:p.ids||[],names:(p.names||[]).filter(n=>n&&n!==p.name),birthday:p.birthday});
 }
 return centerHeroHtml({h,button,name:p.name,ids:p.ids||[],streak:mine&&typeof streakOf==='function'?streakOf(id):null,balances:radio?[{name:'聲瑪存歌',amount:balance(state,id,'shengma')},{name:'電台存歌',amount:balance(state,id,'radio')}]:[{name:'存歌',amount:balance(state,id)}],held:reserved?venueName(settings.current_space)+'待唱保留 '+creditText(reserved)+' 首，唱完才扣':'',certification:p.certification,rights:p.quotaRights||[]})+centerNavHtml({button,subtab})+body;
}
// 每筆紀錄右下角的小字：這筆之後這位玩家（目前空間）還剩幾首存歌。純畫面計算，不打 API。
let balCache={led:null,len:-1,pool:null,map:new Map()};
function balanceMaps(){const pool=venuePolicySettings(state.settings).current_space;if(balCache.led===state.ledger&&balCache.len===state.ledger.length&&balCache.pool===pool)return balCache.map;const by=new Map();state.ledger.forEach((l,i)=>{if(venuePolicyLedgerPool(l)!==pool)return;const a=by.get(l.playerId)||[];a.push({l,i,t:timeValue(l.at)||0});by.set(l.playerId,a);});const map=new Map();for(const [pid,arr] of by){arr.sort((a,b)=>a.t-b.t||a.i-b.i);let run=0;const pts=arr.map(x=>({t:x.t,id:x.l.id,after:(run+=Number(x.l.amount||0),Math.round(run*100)/100)}));map.set(pid,pts);}balCache={led:state.ledger,len:state.ledger.length,pool,map};return map;}
const balText=n=>'<span class="bal-tag">剩 '+creditText(n)+' 首</span>';
function balAfterLedger(l){const pts=balanceMaps().get(l.playerId),x=pts?.find(p=>p.id===l.id);return x?balText(x.after):'';}
function balAtTime(playerId,t,ledgerIds=[]){const pts=balanceMaps().get(playerId)||[];let v=0;const own=pts.filter(p=>ledgerIds.includes(p.id));if(own.length)return balText(own.at(-1).after);for(const p of pts){if(p.t<=t)v=p.after;else break;}return balText(v);}
// 待播中的列：這位玩家目前（此空間）還剩幾首存歌。
const balNow=playerId=>balText(balanceMaps().get(playerId)?.at(-1)?.after||0);
const queueBal=(q,credits=[])=>q.status==='completed'||q.status==='stored'?balAtTime(q.playerId,timeValue(q.effective_at||q.completedAt||q.at)||0,credits.map(l=>l.id)):'';
// One existing-format history row, without the single-row pager queueRows appends.
// In 全部紀錄 a song's own stored-song deduction is shown on that song's row (right side) instead of as a second entry.
// Manager view of the merged 最近紀錄 timeline: the full manager row (更多 menu)
// plus the song's own stored-song movement, exactly as the player sees it.
function managerHistoryRow(q,credits=[]){const total=credits.filter(l=>!l.voided_at).reduce((n,l)=>n+Number(l.amount||0),0),row=queueRowHtml(q,true,true,true);const bal=queueBal(q,credits);return total?row.replace(/<\/article>$/,`<span class="player-record-amount ${total>0?'positive':'negative'}" style="display:block;margin:2px 0 0 28px;font-size:.9em">${total>0?'+':''}${total} 首</span>${bal}</article>`):bal?row.replace(/<\/article>$/,bal+'</article>'):row;}
function queueRowOnly(q,credits=[]){const title=q.items?.map(i=>i.title+(i.performances>1?' ×'+i.performances:'')).join(' ＋ ')||q.title,kind=q.kind==='self'?'主播自帶':q.kind==='saved'?'提歌':'現點',state_=q.status==='completed'?'':(statusName[q.status]||'').replace(/^\S+\s/,''),total=credits.filter(l=>!l.voided_at).reduce((n,l)=>n+Number(l.amount||0),0),only=Array.isArray(q.items)&&q.items.length?q.items.length===1?q.items[0].songId:'':q.songId,again=!!only&&!!song(only),left=queueBal(q,credits).replace(/<[^>]+>/g,'').trim();
 return `<div data-queue-id="${h(q.id)}" class="song pc-song player-record-row"><span class="pc-t info"><b class="player-record-title">${h(title)}</b><small class="player-record-time">${shortTime(q.effective_at||q.completedAt||q.at)} · ${[kind,state_].filter(Boolean).join(' · ')}</small>${total||left?`<small>${[total?`<span class="player-record-amount ${total>0?'positive':'negative'}">${total>0?'加 '+creditText(total):'扣 '+creditText(Math.abs(total))} 首</span>`:'',left].filter(Boolean).join('，')}</small>`:''}</span>${again?'<span class="actions song-actions">'+button('提歌','request',only,'tiny','data-kind="saved"')+button('現點','request',only,'tiny','data-kind="live"')+'</span>':''}</div>`;}
// 今年的紀錄不用寫年份，手機一行才放得下。
const shortTime=v=>{const full=time(v),year=time(clock()).slice(0,5);return full.startsWith(year)?full.slice(5):full;};
// 點歌和存歌合在同一條時間軸：一首歌自己扣的存歌直接寫在那一列，不另外多一筆。
function playerTimeline(id,qs=state.queue.filter(q=>q.playerId===id)){
 const pool=venuePolicySettings(state.settings).current_space,when=x=>{const v=timeValue(x);return Number.isFinite(v)?v:-Infinity;},hist=qs.filter(q=>!['pending','waiting'].includes(q.status)),shown=new Set(hist.map(q=>q.id)),linked=new Map(),own=state.ledger.filter(l=>l.playerId===id&&venuePolicyLedgerPool(l)===pool);
 for(const l of own)if(l.queueId&&shown.has(l.queueId))linked.set(l.queueId,[...(linked.get(l.queueId)||[]),l]);
 return [...hist.map(q=>({at:when(q.effective_at||q.completedAt||q.at),q,credits:linked.get(q.id)})),...own.filter(l=>!(l.queueId&&shown.has(l.queueId))).map(l=>({at:when(l.at),l}))].sort((a,b)=>b.at-a.at);
}
const RECORD_VIEWS=[['all','全部'],['songs','點歌'],['ledger','存歌明細'],['in','存入'],['out','扣除']];
const recordView=()=>historyView==='ledger'?ledgerFilter==='all'?'ledger':ledgerFilter:historyView==='songs'?'songs':'all';
function playerRecordsHtml(id,qs){
 const view=recordView(),chips='<div class="pc-chips" role="group" aria-label="紀錄分類">'+RECORD_VIEWS.map(([k,name])=>button(name,'recordView',k,view===k?'active':'','aria-pressed="'+(view===k)+'"')).join('')+'</div>';
 // 從通知點進來找一首還在排的歌：先列目前排隊的，才能標出是哪一首。
 const current=noticeLanding||demo||draft?'<div class="player-record-heading"><h3>目前排隊</h3></div>'+queueRows(qs.filter(q=>['pending','waiting'].includes(q.status)),false,true,false,false,true):'';
 let body;if(['ledger','in','out'].includes(view))body=ledgerRows(id,false,ledgerFilter);
 else{const p=paginate(playerTimeline(id,qs).filter(x=>view==='all'||x.q),'history-all');body=current+'<div class="player-history-all">'+(p.rows.map(x=>x.q?queueRowOnly(x.q,x.credits):ledgerItemHtml(x.l,false)).join('')||blank())+'</div>'+p.nav;}
 return '<section id="player-history" class="player-history">'+chips+body+'</section>';
}
// 點歌歷史 (player): balance on top, then 全部紀錄 (requests and stored-song records on one timeline),
// 點歌紀錄 (the original lists, unchanged) and 存歌明細 (stored-song records with ＋／− filter).
function playerHistoryHtml(id,qs,currentHtml){const view=historyView==='ledger'?'ledger':'all';let body='';if(view==='ledger')body=`<div class="tabs player-ledger-filter" role="group" aria-label="存歌明細分類">${[['all','全部'],['in','存入 ＋'],['out','扣除 −']].map(([k,n])=>button(n,'ledgerFilter',k,ledgerFilter===k?'active':'','aria-pressed="'+(ledgerFilter===k)+'"')).join('')}</div>${ledgerRows(id,true,ledgerFilter)}`;else{const p=paginate(playerTimeline(id,qs),'history-all'),keep=pages['queue-history']; body=currentHtml()+'<div class="player-record-heading"><h3>最近紀錄</h3></div><div class="player-history-all">'+(p.rows.map(x=>x.q?managerHistoryRow(x.q,x.credits):ledgerItemHtml(x.l,true)).join('')||blank())+'</div>'+p.nav;pages['queue-history']=keep;}return `<section id="player-history" class="player-history"><div class="stat player-ledger-balance">目前剩餘存歌<b>${storedBalanceHtml(id)}</b></div><div class="tabs player-history-tabs" role="group" aria-label="點歌歷史分類">${[['all','全部紀錄'],['ledger','存歌明細']].map(([k,n])=>button(n,'historyView',k,view===k?'active':'','aria-pressed="'+(view===k)+'"')).join('')}</div>${body}</section>`;}
const activityPage=createActivityPage({api,context:()=>({active:route==='admin'&&isSuperAdmin()&&tab==='activity'&&!demo&&!draft,spaceId:state.currentStreamer?.spaceId||'space-001',key:[admin?.deviceSessionId||admin?.sessionId||(admin?.until?[admin.accountId,admin.until].join(':'):admin?.token),state.currentStreamer?.spaceId,state.currentStreamer?.id].join('|')}),render:value=>{const panel=$('#activity-panel');if(!panel)return;panel.innerHTML=value.loading?blank('讀取活動中…'):value.error?'<p class="error">'+h(value.error)+'</p>'+button('重新讀取','activityRefresh'):activityPageHtml(value,{playerName,roomName:id=>state.streamers.find(r=>r.id===id)?.display_name||'主播'});}});
document.addEventListener('keydown',e=>{if(e.target.id==='activity-page'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();activityPage.jump(Number(e.target.value)).catch(error=>toast(error.message));}});
let medalDisplay={rows:[],manager:false},medalFilters={category:"all",status:"all",scope:"all"};
let medalRanking='global_total';
let medalLastIdentity='',medalPublicSelection=null;let medalMode='mine',medalCollection={rows:[],page:0,total:0},medalQuery='',medalRoom='',medalOther=false,medalOwnRoomId='',medalCollectionGeneration=0,medalCollectionCache=new Map(),medalCollectionPending=new Map();
function medalIdentity(){const panel=$('#achievement-panel'),identity=panel?.dataset.management==='true'?admin:session;return [panel?.dataset.player,panel?.dataset.management,identity?.accountId,identity?.token,state.currentStreamer?.spaceId,state.currentStreamer?.id].join('|');}
const medalManagement=createMedalManagement({api,modal,toast,context:()=>({active:route==='admin'&&isAdmin()&&!demo&&!draft,spaceId:state.currentStreamer?.spaceId||'space-001',room:state.currentStreamer?.id,playerId:selectedPlayer,revision:state.revision,actorKey:JSON.stringify([admin?.role,admin?.accountId,admin?.deviceSessionId||admin?.sessionId||admin?.until])}),onChange:async()=>{medalCollectionCache.clear();await achievementPanel.load(true);return medalDisplay;}});
function medalNav(){return '<div class="tabs medal-navigation">'+[['mine','我的勳章'],['room','主播勳章榜'],['global','全站勳章榜']].map(([key,name])=>button(name,'medalView',key,medalMode===key?'active':'')).join('')+'</div>';}
// 目前主播／其他主播 switch in one spaced group; the shown view is marked active.
function medalRoomSwitch(current){return '<div class="actions medal-room-switch">'+button('目前主播','medalOwnRoom','',current==='current'?'tiny active':'tiny','aria-pressed="'+(current==='current')+'"')+button('其他主播','medalOtherRooms','',current==='current'?'tiny':'tiny active','aria-pressed="'+(current!=='current')+'"')+'</div>';}
function paintMedals(content){const panel=$('#achievement-panel');if(panel)panel.innerHTML=medalNav()+content;}
function medalPager(total,page,action){const max=Math.max(1,Math.ceil(total/20));return '<div class="pagination">'+button('上一頁',action,page-1,'',page===0?'disabled':'')+'<span>共 '+max+' 頁 · '+total+' 筆</span><input id="medal-page" type="number" min="1" max="'+max+'" value="'+(page+1)+'" aria-label="勳章列表頁碼">'+button('跳頁','medalJump')+button('下一頁',action,page+1,'',page+1>=max?'disabled':'')+'</div>';}
function paintMedalCollection(){
 if(medalMode==='mine'){paintMedals(medalRoomSwitch('other')+'<p class="subtle">全站勳章跨主播累積，主播勳章各自累積；以下為目前持有數量。</p>'+(medalCollection.rows.length?'<div class="medal-room-list">'+medalCollection.rows.map(r=>button(h(r.name)+' · '+r.total+' 枚','medalOwnRoom',r.streamer_id)).join('')+'</div>':'')+medalPager(medalCollection.total,medalCollection.page,'medalPage'));return;}
 const rooms=(state.streamers||[]).filter(r=>r.active!==false&&(r.spaceId||'space-001')===(state.currentStreamer?.spaceId||'space-001'));
 paintMedals((medalMode==='global'?'<div class="medal-filters">'+[['global_single','單一主播最高勳章數'],['global_streamers','擁有最多位主播'],['global_total','跨主播累積勳章'],['global','全站勳章']].map(([id,name])=>button(name,'medalRanking',id,medalRanking===id?'active':'')).join('')+'</div>':'')+'<div class="medal-filters">'+(['room','songs_room'].includes(medalMode)?'<label>主播<select id="medal-room">'+rooms.map(r=>'<option value="'+h(r.id)+'" '+((medalRoom||state.currentStreamer?.id)===r.id?'selected':'')+'>'+h(r.display_name)+'</option>').join('')+'</select></label>':'')+'<input id="medal-search" type="search" maxlength="100" value="'+h(medalQuery)+'" placeholder="搜尋名稱">'+button('搜尋','medalSearch')+'</div><p class="subtle">'+(medalMode.startsWith('songs_')?'全部歷史完成演唱次數；排除骰子與自帶，同名不同歌手分開。':'依目前持有的不同勳章數排名；未公開者也計入數量，同枚續期不重複加分。')+'</p>'+medalCollection.rows.map(r=>'<div class="song"><span>'+r.rank+'</span><div class="info"><b>'+h(r.name)+'</b><small>'+h(medalMode.startsWith('songs_')?r.artist:(medalRanking==='global_single'&&medalMode==='global'?(r.bestrooms||[]).map(x=>state.streamers.find(s=>s.id===x.streamerId)?.display_name||x.streamerId):(r.preview||[])).join(' · '))+'</small></div>'+(medalMode.startsWith('songs_')?'<span>'+r.total+' 次</span>':button(r.total+(medalMode==='global'&&medalRanking==='global_streamers'?' 位主播 · 查看':' 枚 · 查看'),'medalPlayer',r.player_key))+'</div>').join('')+(medalCollection.rows.length?'':blank('尚無符合的排行榜紀錄'))+medalPager(medalCollection.total,medalCollection.page,'medalPage'));
}
async function loadMedalCollection(page=0){
 const identity=medalIdentity(),generation=++medalCollectionGeneration,request={op:'achievementCollection',view:medalMode==='global'?medalRanking:medalMode==='mine'?'mine':medalMode,query:medalQuery,page,room:medalRoom||state.currentStreamer?.id},key=identity+'|'+JSON.stringify(request);paintMedals(blank('讀取中…'));
 try{const cached=medalCollectionCache.get(key),result=cached&&Date.now()-cached.at<60000?cached.value:await (medalCollectionPending.get(key)||(()=>{const pending=api(request).finally(()=>medalCollectionPending.delete(key));medalCollectionPending.set(key,pending);return pending;})());if(generation!==medalCollectionGeneration||identity!==medalIdentity()||!$('#achievement-panel'))return;
 if(result?.version!==1||!Array.isArray(result.rows)||result.rows.length>20||!Number.isSafeInteger(result.total)||result.total<0||result.page!==page)throw Error('勳章列表尚未確認');medalCollectionCache.set(key,{at:Date.now(),value:result});if(medalCollectionCache.size>20)medalCollectionCache.delete(medalCollectionCache.keys().next().value);
 const max=Math.max(1,Math.ceil(result.total/20));if(page>=max)return loadMedalCollection(max-1);medalCollection=result;paintMedalCollection();
 }catch(error){if(generation===medalCollectionGeneration&&identity===medalIdentity())paintMedals('<p class="error">'+h(error.message)+'</p>'+button('重新讀取','medalPage',page));}
}
async function showMedalPlayer(playerKey,room=null,page=0){
 const identity=medalIdentity(),generation=++medalCollectionGeneration;modal('公開勳章',blank('讀取中…'));
 try{const result=await api({op:'achievementCollection',view:room?'gallery':'rooms',playerKey,...(room?{room}:{}),page});if(identity!==medalIdentity()||generation!==medalCollectionGeneration||!$('#dialog').open)return;
 if(result?.version!==1||!Array.isArray(result.rows))throw Error('公開勳章尚未確認');
 if(room){modal('公開勳章','<p class="subtle">僅顯示曾取得且可公開的勳章。</p>'+achievementPanelHtml(result.rows,{totalDefinitions:result.totalDefinitions}));$('#dialog').querySelector('.medal-filters')?.remove();$('#dialog').querySelectorAll('[data-medal-detail]').forEach(b=>b.onclick=e=>{e.stopPropagation();modal('勳章說明',achievementDetailsHtml(result.rows[Number(b.dataset.medalDetail)]));});}
 else{medalPublicSelection={playerKey,total:result.total};modal('各主播勳章',(result.rows.length?'<div class="medal-room-list">'+result.rows.map(r=>button(h(r.name)+' · '+r.total+' 枚','medalPublicRoom',playerKey,'','data-room="'+h(r.streamer_id)+'"')).join('')+'</div>':'')+(result.rows.length?'':blank('尚無公開紀錄'))+'<div class="pagination"><span>共 '+Math.max(1,Math.ceil(result.total/20))+' 頁</span><input id="medal-public-page" type="number" min="1" max="'+Math.max(1,Math.ceil(result.total/20))+'" value="'+(page+1)+'" aria-label="公開勳章頁碼">'+button('跳頁','medalPublicJump')+button('上一頁','medalPlayerRooms',playerKey,'',page===0?'disabled':'data-page="'+(page-1)+'"')+button('下一頁','medalPlayerRooms',playerKey,'',(page+1)*20>=result.total?'disabled':'data-page="'+(page+1)+'"')+'</div>');}
 }catch(error){if(identity===medalIdentity()&&generation===medalCollectionGeneration&&$('#dialog').open)modal('公開勳章','<p class="error">'+h(error.message)+'</p>');}
}
async function showOwnMedalRoom(room){
 medalMode='mine';medalOther=false;++medalCollectionGeneration;
 if(!room||room===state.currentStreamer?.id){medalOwnRoomId='';await achievementPanel.load();return;}
 medalOther=true;medalOwnRoomId=room;medalCollection={rows:[],page:0,total:0,mode:'ownRoom'};const identity=medalIdentity();paintMedals(blank('讀取中…'));try{const result=await api({op:'achievements',streamer:room});if(identity!==medalIdentity())return;if(result?.scope?.streamerId!==room||result.scope.playerId!==session?.playerId||!Array.isArray(result.rows))throw Error('勳章範圍尚未確認');medalDisplay={rows:result.rows,totalDefinitions:result.totalDefinitions,unlocked:result.unlocked,manager:false};paintMedals(medalRoomSwitch('room')+'<h3>'+h(state.streamers.find(r=>r.id===room)?.display_name||'所選主播')+'</h3>'+achievementPanelHtml(result.rows,{...medalFilters,totalDefinitions:result.totalDefinitions,unlocked:result.unlocked}));}catch(error){if(identity===medalIdentity())paintMedals('<p class="error">'+h(error.message)+'</p><div class="actions">'+button('返回目前主播','medalOwnRoom')+'</div>');}
}
document.addEventListener('change',e=>{if(e.target.id==='medal-room'){medalRoom=e.target.value;loadMedalCollection();}});
document.addEventListener('keydown',e=>{if(!e.isComposing&&e.keyCode!==229&&!composingInputs.has(e.target)&&e.key==='Enter'&&['medal-search','medal-page','medal-public-page'].includes(e.target.id)){e.preventDefault();if(e.target.id==='medal-public-page'){if(medalPublicSelection)showMedalPlayer(medalPublicSelection.playerKey,null,Math.max(0,Math.min(Number(e.target.max)-1,Math.floor(Number(e.target.value)||1)-1)));}else if(e.target.id==='medal-search'){medalQuery=e.target.value;loadMedalCollection();}else loadMedalCollection(Math.max(0,Math.min(Number(e.target.max)-1,Math.floor(Number(e.target.value)||1)-1)));}});
const achievementPanel=createAchievementPanel({api,onUnlocked:codes=>{const panel=$('#achievement-panel');if(panel&&medalMode==='mine'&&!medalOther)animateUnlockedMedals(panel,codes);},context:()=>{
 const panel=$('#achievement-panel'),manager=panel?.dataset.management==='true',identity=manager?admin:session;const current=medalIdentity();if(panel&&current!==medalLastIdentity){medalLastIdentity=current;medalMode='mine';medalOther=false;medalOwnRoomId='';medalRoom='';medalQuery='';medalFilters={category:'all',status:'all'};medalCollectionGeneration++;}
 return {active:!!panel&&!demo&&!draft&&!!identity,manager,playerId:panel?.dataset.player,room:state.currentStreamer?.id,
  spaceId:state.currentStreamer?.spaceId||'space-001',revision:state.revision,day:state.summary?.day,
  key:[identity?.deviceSessionId||identity?.sessionId||(manager&&identity?.until?[identity.accountId,identity.until].join(':'):identity?.token),state.currentStreamer?.spaceId,state.currentStreamer?.id,panel?.dataset.player,manager].join('|')};
},render:value=>{const panel=$('#achievement-panel');if(!panel)return;if(medalMode!=='mine'||medalOther){if(!medalOther||medalCollection.mode==='mine')loadMedalCollection(medalCollection.page||0);return;}if(value.rows){medalDisplay=value;rememberMedals(value);}panel.innerHTML=medalNav()+(value.loading?blank('讀取勳章中…'):value.error?'<p class="error">'+h(value.error)+'</p>'+button('重新讀取','achievementRetry'):(value.manager?'<p class="subtle">點擊勳章 ! 可授予目前玩家。</p>':medalRoomSwitch('current'))+achievementPanelHtml(value.rows,{manager:value.manager,totalDefinitions:value.totalDefinitions,unlocked:value.unlocked,...medalFilters}));}});
document.addEventListener('click',e=>{const target=e.target.closest('[data-medal-detail]');if(!target)return;e.preventDefault();e.stopPropagation();const row=medalDisplay.rows[Number(target.dataset.medalDetail)];if(row){if(medalDisplay.manager)medalManagement.openPlayer(row,{id:selectedPlayer,name:playerName(selectedPlayer)});else modal('勳章說明',achievementDetailsHtml(row));}});
document.addEventListener('change',e=>{const target=e.target.closest('[data-medal-filter]');if(!target)return;medalFilters[target.dataset.medalFilter]=target.value;const panel=$('#achievement-panel');if(panel)paintMedals((medalDisplay.manager?'<p class="subtle">點擊勳章 ! 可授予目前玩家。</p>':medalRoomSwitch('current'))+achievementPanelHtml(medalDisplay.rows,{manager:medalDisplay.manager,totalDefinitions:medalDisplay.totalDefinitions,unlocked:medalDisplay.unlocked,...medalFilters}));});
function renderCenter(){const p=me();if(subtab==='ledger'){subtab='queue';historyView='ledger';ledgerFilter='all';scrollToPlayerLedger=true;syncPageLocation();}$('#app').innerHTML=p?'<div class="pc">'+playerTabs(p.playerId)+'</div>':card('👤 玩家中心',blank('請先登入'),true);if(p&&!demo&&!draft&&$('#own-queue-panel'))loadOwnQueue().catch(()=>{});if(scrollToPlayerLedger){scrollToPlayerLedger=false;requestAnimationFrame(()=>$('#player-history')?.scrollIntoView({block:'start',behavior:'smooth'}));}}
// 12.24-WISH.6 金牌月統計：最近 6 個月每月收到幾面、誰給最多（用台灣日期算月份）。
function goldMonthsHtml(list){const by=new Map(),month=t=>{const v=timeValue(t);return v?new Date(v+8*3600000).toISOString().slice(0,7):'';},thisYear=month(Date.now()).slice(0,4);
 for(const l of list){const k=month(l.at);if(!k)continue;const m=by.get(k)||{n:0,who:new Map()};m.n++;m.who.set(l.playerId,(m.who.get(l.playerId)||0)+1);by.set(k,m);}
 const months=[...by.entries()].sort((a,b)=>b[0].localeCompare(a[0])).slice(0,6);if(!months.length)return '';
 return '<div class="ledger-gold-months" role="list" aria-label="每月金牌統計">'+months.map(([k,m])=>{const [top,n]=[...m.who.entries()].sort((a,b)=>b[1]-a[1])[0],[y,mo]=k.split('-'),who=n>1?'最多 '+h(playerName(top))+' ×'+n:m.who.size>1?m.who.size+' 位玩家':h(playerName(top));
  return '<div class="ledger-gold-month" role="listitem"><small>'+(y===thisYear?'':y+' 年 ')+Number(mo)+' 月</small><strong>'+m.n+' <i>面</i></strong><span>'+who+'</span></div>';}).join('')+'</div>';}
function ledgerRows(id,manager,filter='all'){let rows=state.ledger.filter(l=>(!id||l.playerId===id)&&venuePolicyLedgerPool(l)===venuePolicySettings(state.settings).current_space);if(filter==='in')rows=rows.filter(l=>Number(l.amount)>0);else if(filter==='out')rows=rows.filter(l=>Number(l.amount)<0);const goldAll=manager&&!id?rows.filter(l=>l.gold===true&&!l.voided_at):[];if(manager&&!id&&adminLedgerFilter==='gold')rows=goldAll;if(!id&&ledgerQuery){const ids=playerSearch(state,ledgerQuery,true).map(x=>x.playerId);rows=rows.filter(l=>ids.includes(l.playerId));}rows.sort((a,b)=>(timeValue(b.at)||0)-(timeValue(a.at)||0));const p=paginate(rows,'ledger');return `${manager?`<div class="toolbar">${venueSwitch()}${!id?button(adminLedgerFilter==='gold'?'← 全部存歌':'🥇 金牌','ledgerKind',adminLedgerFilter==='gold'?'all':'gold','ledger-gold-btn'+(adminLedgerFilter==='gold'?' on':''),`aria-pressed="${adminLedgerFilter==='gold'}" aria-label="${adminLedgerFilter==='gold'?'回到全部存歌':'查看所有金牌紀錄'}"`):''}${!id?`<input id="ledger-query" value="${h(ledgerQuery)}" placeholder="搜尋玩家名稱、ID、曾用名" aria-label="存歌玩家搜尋">`:''}${button('新增存歌','addLedger',id||'')}</div>${!id&&adminLedgerFilter==='gold'?`<div class="ledger-gold-head"><b>🥇 所有金牌</b><small>共 ${goldAll.length} 面 · 收到時間、玩家、備註</small></div>${goldMonthsHtml(goldAll)}`:''}<small>${!id&&adminLedgerFilter==='gold'?'新到舊':'最近'} · 每頁 10 筆</small>`:''}<div id="ledger-results">${p.rows.map(l=>ledgerItemHtml(l,manager)).join('')||blank(!id&&manager&&adminLedgerFilter==='gold'?'還沒有金牌紀錄':undefined)}${p.nav}</div>`;}
// Player view: three lines — 💾 存歌 ±N 首 / note (and linked song, status) / time.
function playerLedgerItemHtml(l){const extra=[ledgerSongName(l).replace(/^ · /,''),l.voided_at?'僅保留紀錄':l.reversal_of?'關聯回補':l.accounting_adjustment?'人工補正':'',venuePolicySettings(state.settings).radio_enabled?venueName(venuePolicyLedgerPool(l)):''].filter(Boolean).join(' · ');return `<div data-ledger-id="${h(l.id)}" class="song player-record-row"><div class="info"><b class="player-record-title">${h(l.note||'存歌紀錄')}${extra?` <small>· ${extra}</small>`:''}</b><small class="player-record-time">${time(l.at)}</small></div><span class="player-record-amount ${l.amount>=0?'positive':'negative'}">${l.amount>=0?'+':''}${l.amount} 首</span>${balAfterLedger(l)}</div>`;}
function ledgerItemHtml(l,manager){if(!manager)return playerLedgerItemHtml(l);return `<div data-ledger-id="${h(l.id)}" class="song admin-row${l.gold===true&&!l.voided_at?' is-gold':''}"><div class="info"><b>${manager?h(playerName(l.playerId))+' · ':'💾 存歌 '}<span class="${l.amount>=0?'positive':'negative'}">${l.amount>=0?'+':''}${l.amount} 首</span>${l.gold===true?' <span class="wish-gold-tag">🥇 金牌</span>':''}${(()=>{const w=l.gold===true&&state.wishes.find(x=>x.gold?.ledgerId===l.id);return w?' <span class="ledger-gold-wish">學《'+h(w.title)+'》</span>':'';})()}</b><small>${time(l.at)} · ${h(l.note)}${!manager?ledgerSongName(l):''}${l.voided_at?' · 僅保留紀錄':l.reversal_of?' · 關聯回補':l.accounting_adjustment?' · 人工補正':''}${venuePolicySettings(state.settings).radio_enabled?' · '+venueName(venuePolicyLedgerPool(l)):''}</small></div>${manager?`<div class="actions">${(l.allocationSettlement||l.queueId||l.reversal_of||l.voided_at)?'':button('編輯','editLedger',l.id)}${l.amount>0&&!l.queueId&&!l.conversion&&!l.voided_at&&!l.allocation_id&&!l.accounting_adjustment?button('分配','allocate',l.id):''}${l.allocationSettlement||l.queueId||l.reversal_of||l.voided_at?'':button('撤銷','deleteLedger',l.id,'tiny danger')}</div>`:''}${balAfterLedger(l)}</div>`;}
// Song title only when the record is linked to a queue row we actually hold.
function ledgerSongName(l){const q=l.queueId&&state.queue.find(x=>x.id===l.queueId);if(!q)return '';const title=q.items?.map(i=>i.title).filter(Boolean).join(' ＋ ')||q.title;return title&&!String(l.note||'').includes(title)?' · 🎵 '+h(title):'';}
function queueRows(rows,manager,compact=true,history=false,showSort=true,sortCurrent=!manager){const sortKey=history?'queueHistory':'queueCurrent';if(history||sortCurrent){/* A record without a valid time counts as oldest instead of breaking the order. */const when=q=>{const v=timeValue(history?q.effective_at||q.completedAt||q.at:q.at);return Number.isFinite(v)?v:-Infinity;},dir=listSorts[sortKey]==='oldest'?1:-1;rows=[...rows].sort((a,b)=>{const x=when(a),y=when(b);return x===y?0:(x<y?-dir:dir);});}const p=paginate(rows,history?'queue-history':'queue');return (showSort&&history?sortControl(sortKey):'')+p.rows.map(q=>queueRowHtml(q,manager,compact,history)).join('')+p.nav;}
function queueRowHtml(q,manager,compact=true,history=false){const active=['waiting','pending'].includes(q.status),confirmed=queueConfirmed(q),prepared=queuePrepared(q),title=q.items?.map(i=>i.title+(i.performances>1?' ×'+i.performances:'')).join(' ＋ ')||q.title,artist=q.items?.length?[...new Set(q.items.map(i=>songArtistLabel({...song(i.songId),...i,version:i.version??song(i.songId)?.version})).filter(Boolean))].join('／'):songArtistLabel({...song(q.songId),...q,artist:q.artist||song(q.songId)?.artist||'',version:q.version??song(q.songId)?.version});const lyricItems=q.items?.length?q.items:[q],hasLyrics=lyricItems.some(i=>{const row=song(i.songId);return !!(row?.hasLyrics??String(row?.lyrics||'').trim());});const primary=!active?'':q.status==='pending'?button('確認','queueOp',q.id,'primary','data-op="approve" aria-label="確認禮物"'):q.awaitingAcknowledgment?button('收到','queueOp',q.id,'primary','data-op="acknowledge" aria-label="確認收到"'):q.awaitingPreparation?button('準備時間','stage',q.id,'primary'):q.status==='waiting'?button('完成','queueOp',q.id,'primary','data-op="complete" aria-label="完成演唱"'):'';return `<article data-queue-id="${h(q.id)}" class="song admin-row queue-row ${manager?'queue-manager-view':'queue-player-view'} ${compact?'queue-compact':''}">${manager?'<input type="checkbox" aria-label="選取 '+h(q.title)+'" data-queue-select="'+h(q.id)+'" '+(selectedQueue.has(q.id)?'checked':'')+'>':''}<div class="info"><div class="queue-track queue-stack"><b class="queue-title">${h(title)}</b><span class="queue-artist">${artist?h(artist):''}</span></div><small class="queue-meta queue-meta-line" title="${h(q.requestNote||'')}"><span class="queue-state" data-preparation="${h(q.id)}">${active?h(queuePreparation(q,clock())):statusName[q.status]}</span>${q.status==='cancelled'?cancelRecoveryMark(q):''} · ${q.kind==='self'?'主播自帶':q.kind==='saved'?'提歌':'現點'}${venuePolicyHistoryVenue(q)&&venueName(q.venue)?' · '+venueName(q.venue):''}</small><small class="queue-meta queue-meta-line queue-meta-who"><time class="queue-time">${time(q.effective_at||q.completedAt||q.at)}</time> · <strong class="queue-player">${h(q.kind==='self'?'主播自帶':playerName(q.playerId))}</strong></small>${manager?queueHostNoteLine(q):''}${queueNoteLine(q)}${q.status==='cancelled'?cancelRecoveryDetail(q):''}</div>${queueTags(q)}${manager?'<div class="queue-controls"><div class="queue-primary">'+primary+'</div>'+(q.status==='waiting'&&q.playerId&&!q.awaitingAcknowledgment&&!q.awaitingPreparation?'<div class="queue-call-row">'+button('📣 呼叫玩家','queueCall',q.id,'tiny queue-call','aria-label="呼叫'+h(playerName(q.playerId))+'"'+(q.calledAt?' title="已呼叫 '+Number(q.callCount||1)+' 次"':''))+'</div>':'')+'<details class="queue-more"><summary>更多</summary><div class="queue-more-content"><div class="queue-more-group">'+(hasLyrics?button('歌詞','queueLyrics',q.id,'tiny'):'')+(active?button('編輯換歌','editQueue',q.id,'tiny'):button('修改時間','recordTime',q.id,'tiny','data-table="queue"'))+(confirmed?button('準備時間','stage',q.id,'tiny'):'')+(prepared?button('↑','move',q.id,'tiny','data-step="-1" aria-label="上移"')+button('↓','move',q.id,'tiny','data-step="1" aria-label="下移"')+(q.kind==='live'?button('未唱→存歌','queueOp',q.id,'tiny','data-op="store"'):''):'')+(active?button('取消','queueOp',q.id,'tiny danger','data-op="cancel"'):'')+(!active&&!q.archived_at?button('封存歷史','queueOp',q.id,'tiny','data-op="archive"'):'')+(q.status==='completed'&&!q.allocation_id&&!q.source_transaction_id?button('刪除紀錄','queueVoid',q.id,'tiny danger'):'')+(queueKindChangeable(q)?button(q.kind==='saved'?'改成現點':'改成提歌','queueKind',q.id,'tiny'):'')+(queueLinkable(q)?button('連動存歌','queueLink',q.id,'tiny'):'')+'</div>'+(q.kind==='saved'&&venueName(venuePolicyConsumedPool(q))?'<small>扣存歌來源：'+venueName(venuePolicyConsumedPool(q))+'</small>':q.allocation_id?'<small>分配存歌來源：'+venueName(q.allocation_storage_pool||'shengma')+'</small>':'')+(q.kind_corrections?.length?'<small>點歌方式更正：'+q.kind_corrections.map(c=>(c.from==='saved'?'提歌':'現點')+'→'+(c.to==='saved'?'提歌':'現點')+'（'+time(c.at)+'）').join('、')+'</small>':'')+(q.requestNote?'<p>玩家留言：'+h(q.requestNote)+'</p>':'')+(q.note?'<p>備註：'+h(q.note)+'</p>':'')+'</div></details></div>':active&&q.playerId===session?.playerId?'<div class="queue-own-actions">'+button('取消','cancelOwn',q.id,'tiny queue-own-cancel')+'</div>':''}${manager&&q.playerId&&['pending','waiting'].includes(q.status)?balNow(q.playerId):''}</article>`;}
// 提歌⇄現點 correction for a row keyed the wrong way; the server settles stored songs.
function queueKindChangeable(q){return ['saved','live'].includes(q.kind)&&!!q.playerId&&!q.linked_receipt_id&&!q.allocation_id&&!q.source_transaction_id&&['pending','waiting','completed'].includes(q.status);}
function voidQueueDialog(id){const q=state.queue.find(x=>x.id===id);if(!q||q.status!=='completed')return toast('只有已完成的紀錄可以刪除');
 const credits=-state.ledger.filter(l=>l.queueId===q.id&&!l.voided_at).reduce((n,l)=>n+Number(l.amount||0),0),who=playerName(q.playerId)||'玩家';
 modal('刪除演唱紀錄','<h3>'+h(q.items?.map(i=>i.title).join(' ＋ ')||q.title)+'</h3><p class="subtle">'+h(who)+' · '+h(time(q.completedAt||q.at))+'</p><ul class="muted"><li>這筆紀錄會從待播歷史、玩家點歌歷史、點歌次數與統計中消失。</li>'+(credits>0?'<li>退回 '+h(who)+' <b>'+credits+' 首存歌</b>。</li>':'<li>這筆沒有扣存歌，不需要退回。</li>')+(q.kind==='saved'?'<li>這首佔用的當小時提歌額度一併釋放。</li>':'')+'<li>原始紀錄仍保留在操作紀錄中，無法從畫面復原。</li></ul>'+field('reason','刪除原因（選填）','','text','maxlength="200" placeholder="例：重複輸入"'),async f=>{if(!confirm('確定刪除這筆演唱紀錄？'))return;await dispatch('queue',{id,operation:'void',reason:String(f.get('reason')||'')});toast(credits>0?'已刪除，退回 '+credits+' 首存歌':'已刪除這筆紀錄');});const submit=$('#modal-form [type=submit]');if(submit){submit.textContent='確認刪除';submit.classList.add('danger');}}
function changeQueueKindDialog(id){const q=state.queue.find(x=>x.id===id);if(!q||!queueKindChangeable(q))return toast('這筆紀錄不能更改點歌方式');const to=q.kind==='saved'?'live':'saved',cost=Number(q.creditCost??1),who=h(playerName(q.playerId)),pool=q.kind==='saved'?venuePolicyConsumedPool(q):'shengma',have=balance(state,q.playerId,pool),done=q.status==='completed';
 const effect=to==='live'?(done?`會退回 <b>${cost} 首</b>存歌給 ${who}（${who} 目前存歌 ${have} 首 → ${have+cost} 首）。`:`這首還沒唱，不會扣 ${who} 的存歌，改成現點後會照現點計算。`):(done?`會從 ${who} 的存歌扣 <b>${cost} 首</b>（目前 ${have} 首 → ${have-cost} 首）。存歌不夠時無法更改。`:`這首還沒唱，完成演唱時才會扣 ${who} 的存歌 ${cost} 首。`);
 modal(to==='live'?'提歌改成現點':'現點改成提歌','<h3>'+h(q.title)+'</h3><p>'+effect+'</p><p class="muted">歌曲、時間與演唱紀錄都不變，只更正點歌方式；更正會留下紀錄。</p>',async()=>dispatch('queue',{id,operation:'changeKind',kind:to}));}
function prepareQueue(id,operation,noted=false,linkAsked=false){const q=state.queue.find(q=>q.id===id);if(!q)return;
 const notes=noted||operation==='stage'?[]:queueHostNotes(q);
 if(notes.length){modal('📝 此歌備註','<div class="host-note-alert">'+notes.map(n=>'<p><b>'+h(n.title)+'</b></p><p class="host-note-text">此歌備註：'+h(n.note)+'</p>').join('')+'</div>',async()=>{prepareQueue(id,operation,true,linkAsked);return false;});const ok=$('#modal-form [type=submit]');if(ok)ok.textContent='我知道了';$('#modal-form [data-act=close]')?.remove();return;}
 if(!linkAsked&&operation==='acknowledge'&&q.kind==='saved'&&q.playerId&&queueLinkable(q)){const cost=Number(q.creditCost??1),receipt=linkReceiptsFor(q).filter(l=>receiptRemaining(l)>=cost).sort((a,b)=>Date.parse(b.effective_at||b.at)-Date.parse(a.effective_at||a.at))[0];if(receipt){const who=h(playerName(q.playerId)||'玩家'),at=String(receipt.effective_at||receipt.at),hh=new Date(at).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false});
  modal('這首是剛存的歌之一嗎？','<h3>'+h(q.title)+'－'+h(q.artist)+'</h3><p>'+who+' 這個整點小時內剛存了 <b>'+creditText(receipt.receipt_quantity??receipt.amount)+' 首</b>（'+h(hh)+'，還剩 '+creditText(receiptRemaining(receipt))+' 首可連動）。</p><ul class="muted"><li>選「是」：這首算<b>現點</b>，<b>不佔</b>每小時提歌額度；唱完照樣從存歌扣 '+creditText(cost)+' 首。</li><li>選「不是」：照一般提歌處理，會佔這個小時的提歌額度。</li></ul>',async()=>{await dispatch('queue',{id,operation:'link',receiptId:receipt.id,ids:[id]});toast('已連動，這首算現點');prepareQueue(id,operation,noted,true);return false;});
  const ok=$('#modal-form [type=submit]');if(ok){ok.textContent='是，算現點';const no=document.createElement('button');no.type='button';no.textContent='不是，照提歌';no.addEventListener('click',()=>prepareQueue(id,operation,noted,true));ok.before(no);}return;}}
 modal(operation==='approve'?'確認禮物 · 準備時間':operation==='acknowledge'?'確認收到 · 準備時間':'設定準備時間','<h3>'+h(q.title)+'－'+h(q.artist)+'</h3>'+field('preparationMinutes','準備時間（分鐘）',q.preparationMinutes??0,'number','min="0" max="120" step="1" required')+'<p>0 分鐘＝已準備好，立即通知玩家；1～120 分鐘會顯示倒數，到時通知玩家。</p>',async f=>dispatch('queue',{id,operation,preparationMinutes:f.get('preparationMinutes')}));}

// 紅色數字：只看「還沒處理」的事項，點開頁面不會自己消失，處理掉才會減少。
const adminCount=id=>id==='wishes'?state.wishes.filter(w=>w.status==='收到').length:id==='queue'?state.queue.filter(q=>q.status==='pending'||q.status==='waiting'&&q.awaitingAcknowledgment).length:0;
const countBadge=n=>n?' <span class="notice-count">'+Math.min(99,n)+'</span>':'';
// 12.04-WISH.1 許願池：玩家看四段進度與主播回覆；主播依狀態分頁、一鍵改狀態、回覆並私訊。
const wishNorm=x=>String(x??'').trim().toLocaleLowerCase();
const WISH_STEPS=['收到','考慮中','學習中','已學會'],WISH_ALL=['收到','考慮中','學習中','已學會','暫不學'];
let wishFilter='all',wishTab='收到',wishTabChosen=false,adminLedgerFilter='all';
const wishDay=t=>{const d=new Date(timeValue(t)||0);return d.getMonth()+1+'/'+d.getDate();};
const wishLearnedAt=w=>[...(w.events||[])].reverse().find(e=>e.to==='已學會')?.at;
// 12.24-WISH.6 學會日期：從許願到學會花了幾天（用台灣日期算）。
const wishSpent=(from,to)=>{const day=t=>Math.floor(((timeValue(t)||0)+8*3600000)/86400000),n=day(to)-day(from);return n>0?'花了 '+n+' 天':'當天就學會';};
function wishRows(rows,manager,{tabs=false}={}){
 if(!manager){
  const groups={all:rows,doing:rows.filter(w=>['收到','考慮中','學習中'].includes(w.status)),done:rows.filter(w=>w.status==='已學會'),gold:rows.filter(w=>w.gold)};
  if(!groups[wishFilter])wishFilter='all';
  const sorted=[...groups[wishFilter]].sort((a,b)=>(timeValue(b.at)||0)-(timeValue(a.at)||0)),p=paginate(sorted,'wishes');
  const chips=`<div class="wish-filters">${[['all','全部'],['doing','進行中'],['done','已實現'],...(groups.gold.length?[['gold','🥇 金牌學歌']]:[])].map(([k,n])=>button(n+' '+groups[k].length,'wishFilter',k,'wish-filter'+(wishFilter===k?' on':''),`aria-pressed="${wishFilter===k}"`)).join('')}</div>`;
  return chips+p.rows.map(w=>{const step=WISH_STEPS.indexOf(w.status),inCatalog=w.songId&&state.songs.some(x=>x.songId===w.songId),learned=w.status==='已學會'?wishLearnedAt(w):null;
   const bar=w.status==='暫不學'?`<p class="wish-paused">${h(hostName())}這首暫時不學了，謝謝你的願望 ♡</p>`:`<div class="wish-steps">${WISH_STEPS.map((x,i)=>`<span class="${i<=step?'on':''}${i===step?' now':''}"><i></i>${x}</span>`).join('')}</div>`;
   return `<article class="wish-card${w.gold?' is-gold':''}" data-wish-id="${h(w.id)}"><div class="wish-head"><b>《${h(w.title)}》－ ${h(w.artist)}</b><span class="wish-head-tags">${w.gold?'<span class="wish-gold-tag">🥇 金牌學歌</span>':''}<span class="wish-badge s-${WISH_ALL.indexOf(w.status)}">${h(w.status)}</span></span></div><small class="wish-sub">${wishDay(w.at)} 許願${learned?' · '+wishDay(learned)+' 實現（'+wishSpent(w.at,learned)+'）':''}</small>${bar}${w.reply?`<div class="wish-reply"><b>${h(hostName())}：</b>${h(w.reply)}</div>`:''}${w.note?`<small class="wish-note">你說：${h(w.note)}</small>`:''}<div class="wish-actions">${inCatalog&&w.status==='已學會'?button('🎤 去點這首歌','request',w.songId,'wish-link','data-kind="live"'):''}${session&&session.playerId===w.playerId?button('💬 看私訊','wishChat','','wish-link'):''}${w.url?`<a class="wish-link" href="${h(w.url)}" target="_blank" rel="noopener">🔗 歌曲連結</a>`:''}</div></article>`;}).join('')+(p.rows.length?'':blank(wishFilter==='done'?'還沒有實現的願望':'這裡還沒有願望'))+p.nav;
 }
 const counts=Object.fromEntries(WISH_ALL.map(x=>[x,rows.filter(w=>w.status===x).length]));
 if(tabs&&wishTab!=='all'&&wishTab!=='gold'&&!WISH_ALL.includes(wishTab))wishTab='收到';
 if(tabs&&!wishTabChosen)wishTab=counts['收到']?'收到':'all';
 const goldCount=rows.filter(w=>w.gold).length,shown=tabs&&wishTab==='gold'?rows.filter(w=>w.gold):tabs&&wishTab!=='all'?rows.filter(w=>w.status===wishTab):rows;
 const sorted=[...shown].sort((a,b)=>(timeValue(b.at)||0)-(timeValue(a.at)||0)),p=paginate(sorted,'wishes');
 const head=tabs?`<div class="wish-filters">${[...WISH_ALL.map(x=>[x,x==='收到'?'待回覆':x]),['all','全部'],['gold','🥇 金牌學歌']].map(([k,n])=>button(n+' '+(k==='all'?rows.length:k==='gold'?goldCount:counts[k])+(k==='收到'&&counts[k]?'<i class="wish-dot"></i>':''),'wishTab',k,'wish-filter'+(wishTab===k?' on':''),`aria-pressed="${wishTab===k}"`)).join('')}</div>`:'';
 const help=tabs?`<p class="muted wish-help">點狀態就直接更新；改成「學習中」會問要不要加入待練區，「已學會」會問要不要上架到歌本。「🥇」可標記這首有附金牌（一面金牌＝照常存 10 首，另外標記學這首）。「⋯」裡有改時間、刪除。</p>`:'';
 return head+p.rows.map(w=>{const inCatalog=w.songId&&state.songs.some(x=>x.songId===w.songId),learned=w.status==='已學會'?wishLearnedAt(w):null;
  return `<article class="wish-card manage${w.gold?' is-gold':''}" data-wish-id="${h(w.id)}"><div class="wish-head"><b>《${h(w.title)}》－ ${h(w.artist)}</b><span class="wish-head-tags">${w.gold?'<span class="wish-gold-tag">🥇 金牌學歌</span>':''}<small>${time(w.at)}</small></span></div><small class="wish-sub">${h(playerName(w.playerId))}${w.note?' · '+h(w.note):''}</small>${learned?`<small class="wish-learned">✅ ${wishDay(learned)} 學會 · ${wishSpent(w.at,learned)}</small>`:''}<div class="wish-chips">${WISH_ALL.map(x=>button(x,'wishStatus',w.id,'wish-chip'+(w.status===x?' on':''),`data-status="${x}" aria-pressed="${w.status===x}"`)).join('')}</div>${w.reply?`<div class="wish-reply"><b>已回覆：</b>${h(w.reply)}</div>`:''}${inCatalog?'<small class="positive">🎵 已在歌本</small>':''}<div class="wish-actions">${button(w.gold?'🥇 金牌 '+wishDay(w.gold.receivedAt||w.gold.at):'🥇 附金牌','wishGold',w.id,'wish-link wish-gold-link')}${button('💬 '+(w.reply?'再次回覆':'回覆並私訊'),'wishReply',w.id,'wish-link')}${w.url?`<a class="wish-link" href="${h(w.url)}" target="_blank" rel="noopener">🔗 歌曲連結</a>`:''}<details class="wish-more"><summary aria-label="更多">⋯</summary>${button('改時間','recordTime',w.id,'tiny','data-table="wishes"')}${button('刪除','deleteWish',w.id,'tiny danger')}</details></div></article>`;}).join('')+(p.rows.length?'':blank('這個分類沒有許願'))+p.nav+help;
}
async function setWishStatus(id,to){const w=state.wishes.find(x=>x.id===id);if(!w||w.status===to||!WISH_ALL.includes(to))return;
 const inCatalog=w.songId&&state.songs.some(x=>x.songId===w.songId);
 // 12.05-WISH.2 「已學會」要上架時，先打開跟「新增歌曲」一樣的設定框（歌名、歌手、標籤、首數…都能改），存好才上架；並私訊許願的玩家。
 const addSong=to==='已學會'&&!inCatalog&&confirm('要不要把《'+w.title+'》上架到歌本？\n（會打開新增歌曲設定，可以先改歌名、歌手、標籤等）');
 const before=w.status,title=w.title,artist=w.artist,who=playerName(w.playerId),player=w.playerId;
 await dispatch('wishAdmin',{id,status:to,addSong:false});toast('已改成「'+to+'」');
 if(to==='學習中'&&confirm('要不要把《'+title+'》加入待練區？')){const items=state.settings?.practiceZone||[];if(items.some(x=>wishNorm(x.title)===wishNorm(title)&&wishNorm(x.artist)===wishNorm(artist)))toast('待練區已經有這首了');else{await dispatch('settings',{practiceZone:[{id:('w'+id).slice(0,40),source:'manual',addedAt:new Date().toISOString(),title,artist,lang:'華語',stage:'want',tags:[],due:'',lyrics:'',note:'許願：'+who},...items]});toast('已加入待練區');}}
 if(to==='已學會'&&before!=='已學會'&&player)api({op:'chatSend',management:true,streamer:streamerSlug,playerId:player,body:'🌟 我已經學會你許願的歌囉！《'+title+'》',clientId:crypto.randomUUID()}).catch(e=>toast('私訊許願玩家沒送出：'+e.message));
 if(addSong){await editSong(null,{title,artist,new:true},async p=>{if(wishNorm(p.title)===wishNorm(title)&&wishNorm(p.artist)===wishNorm(artist))await dispatch('wishAdmin',{id,status:'已學會',addSong:true});});return;}
 if(to==='已學會'&&before!=='已學會')Promise.resolve().then(()=>broadcasts.suggest('📢 '+hostName()+'學會新歌啦！《'+title+'》已經上架，快來點歌吧 🎤'));
}
// 12.24-WISH.3 金牌學歌：一面金牌＝照常存 10 首（照樣可點歌），另外標記一首許願學歌；學不學主播決定，一金只配一首。
const goldReceiptLabel=l=>wishDay(l.at)+' · 存 '+Number(l.amount)+' 首'+(l.note&&!/^手動存歌$/.test(l.note)?' · '+l.note:'');
function goldWish(id){const w=state.wishes.find(x=>x.id===id);if(!w)return;const options=wishGoldReceipts(state,w.playerId,w.id),cur=w.gold?.ledgerId||'';
 const known=options.some(l=>l.id===cur),opt=(value,title,sub,on)=>`<label class="wish-gold-opt"><input type="radio" name="gold" value="${h(value)}"${on?' checked':''}><span class="wish-gold-dot" aria-hidden="true"></span><span class="wish-gold-text"><b>${h(title)}</b>${sub?`<small>${h(sub)}</small>`:''}</span></label>`;
 const list=options.map(l=>opt(l.id,'🥇 '+goldReceiptLabel(l),l.id===cur?'目前配的金牌':'',l.id===cur)).join('')+(cur&&!known?opt(cur,'🥇 '+wishDay(w.gold.receivedAt||w.gold.at)+' 的金牌','原本那筆存歌已撤銷或改少了，仍保留標記',true):'');
 modal('🥇 金牌學歌',`<div class="wish-gold-intro"><b>《${h(w.title)}》－ ${h(w.artist)}</b><small>${h(playerName(w.playerId))} · 目前「${h(w.status)}」</small></div><p class="muted wish-gold-hint">一面金牌＝照常存 10 首，照樣可以點歌；這裡只是標記這首是用金牌許願學的。學不學還是你決定。</p><div class="wish-gold-list" role="radiogroup" aria-label="用哪一面金牌">${list||'<p class="muted wish-gold-empty">這位玩家目前沒有可以配的金牌。到「💾 存歌」把那筆存歌編輯、勾「🥇 這筆是金牌」，就能在這裡選。</p>'}${opt('','沒有附金牌','',!cur)}</div>`,async f=>{const gold=String(f.get('gold')||'');if(gold===cur)return;await dispatch('wishAdmin',{id:w.id,status:w.status,gold:gold||null});toast(gold?'已標記為金牌學歌 🥇':'已取消金牌標記');},'儲存');}
function promptGoldLink(playerId,ledgerId){const l=state.ledger.find(x=>x.id===ledgerId);if(!l||l.gold!==true)return;const wishes=state.wishes.filter(w=>w.playerId===playerId&&!w.gold&&w.status!=='已學會').sort((a,b)=>(timeValue(b.at)||0)-(timeValue(a.at)||0));if(!wishes.length)return;
 const opt=(value,title,sub,on)=>`<label class="wish-gold-opt"><input type="radio" name="wish" value="${h(value)}"${on?' checked':''}><span class="wish-gold-dot" aria-hidden="true"></span><span class="wish-gold-text"><b>${h(title)}</b>${sub?`<small>${h(sub)}</small>`:''}</span></label>`;
 modal('🥇 已收到金牌',`<div class="wish-gold-intro"><span class="wish-gold-tag">存 ${Number(l.amount)} 首</span><b>要用在${h(playerName(playerId))}的許願嗎？</b><small>${h(playerName(playerId))}有 ${wishes.length} 首還沒附金牌的許願。選一首就會標成「金牌學歌」，不選就當一般存歌。</small></div><div class="wish-gold-list" role="radiogroup" aria-label="選一首許願">${wishes.map((w,i)=>opt(w.id,'《'+w.title+'》－ '+w.artist,wishDay(w.at)+' 許願 · '+w.status,i===0)).join('')}${opt('','都不是，當一般存歌','這面金牌之後還能在許願裡再配',false)}</div>`,async f=>{const id=String(f.get('wish')||'');if(!id)return;const w=state.wishes.find(x=>x.id===id);if(!w)throw Error('找不到這個許願');await dispatch('wishAdmin',{id,status:w.status,gold:ledgerId});toast('已標記《'+w.title+'》為金牌學歌 🥇');},'標記金牌學歌');}
function replyWish(id){const w=state.wishes.find(x=>x.id===id);if(!w)return;modal('💬 回覆並私訊',`<h3>《${h(w.title)}》－ ${h(w.artist)}</h3><p class="muted">${h(playerName(w.playerId))} · 目前「${h(w.status)}」</p>${area('reply','想對玩家說',w.reply||'','maxlength="200" required')}<p class="muted">回覆會顯示在玩家的許願池，也會傳一則私訊給玩家。</p>`,async f=>{const reply=String(f.get('reply')||'').trim();if(!reply)throw Error('請填回覆');await dispatch('wishAdmin',{id,status:w.status,reply});try{await api({op:'chatSend',management:true,streamer:streamerSlug,playerId:w.playerId,body:'🌟 關於你許的《'+w.title+'》（'+w.status+'）：'+reply,clientId:crypto.randomUUID()});toast('已回覆並私訊玩家');}catch(e){toast('回覆已存，但私訊沒送出：'+e.message);}});}
const adminTabs=[['queue','🎤 待播'],['songs','🎵 歌本'],['players','👤 玩家'],['ledger','💾 存歌'],['crowns','👑 冠歌'],['cards','🖼️ 卡片'],['wishes','🌟 許願池'],['practice','🎓 待練區'],['stats','📈 統計'],['ranking','🏆 熱門榜'],['medals','🏅 勳章管理'],['settings','⚙️ 設定']];

function managementPage(){return route==='admin'&&tab==='platform'||route==='center'&&subtab==='platform';}
const managementEntry=createManagementEntry({api:b=>api({...b,platformSession:true}),identity:()=>admin||session,changed:()=>{if(managementPage())render();else if(managementEntry.state().ready)header();}});
const platformDirectory=createPlatformManagement({api:b=>api({...b,platformSession:true}),identity:()=>managementEntry.identity(),capabilities:()=>managementEntry.state().capabilities||{},escape:h,changed:()=>{if(managementPage())render();},openStreamerAdmin:row=>{if(!row?.slug)return;const target=new URL(roomDestination(row.slug));target.searchParams.set('adminTab','queue');target.hash='admin';location.href=target.href;},streamerHome:row=>{if(!row?.slug)return;const target=new URL(roomDestination(row.slug));for(const key of ['adminTab','tab'])target.searchParams.delete(key);target.hash='home';location.href=target.href;}});
function renderPlatformManagement(){
 if(!document.getElementById('platform-management-styles')){const css=document.createElement('link');css.id='platform-management-styles';css.rel='stylesheet';css.href=new URL('./platform-management.css?v=11.30-UI.1',import.meta.url).href;document.head.append(css);}
 const access=managementEntry.state();
 if(!access.ready){$('#app').innerHTML=card('平台管理中心',access.error?'<p role="alert">'+h(access.error)+'</p>'+button('重新確認權限','platformOpen'):'<p role="status">確認管理權限中…</p>',true);if(!access.loading&&!access.error)void managementEntry.load();return;}
 if(!access.capabilities?.president){$('#app').innerHTML=card('平台管理中心','<p>此頁僅供總裁帳號使用，主播請使用自己的後台。</p>'+button('返回首頁','home'),true);return;}
 $('#app').innerHTML=button('返回首頁','home')+platformDirectory.html();platformDirectory.bind($('#app'));const p=platformDirectory.state();if(!p.loaded&&!p.loading&&!p.error)void platformDirectory.load();
}
async function openPlatformManagement(){if(!admin&&!session)throw Error('請先登入');const capabilities=await managementEntry.load({force:true});if(!capabilities?.president)throw Error(managementEntry.state().error||'平台管理中心僅供總裁帳號使用');if(isSuperAdmin()){route='admin';tab='platform';}else{route='center';subtab='platform';}syncPageLocation(true);render();}

// 操作歷史 was withdrawn on 2026-10-28 (user request); a remembered tab falls back to 待播.
const monthStats=createMonthStats({title:()=>state.currentStreamer?.display_name||hostName(),scope:()=>String(syncReadIdentity()),today:()=>accountingDay(clock(),accountingRollover(state)),onChange:()=>{if(route==='admin'&&admin&&tab==='stats')render();},fetchMonth:async(m,force)=>{if(demo||draft&&isAdmin()){const days=[],[y,mo]=m.split('-').map(Number),last=new Date(Date.UTC(y,mo,0)).getUTCDate(),today=accountingDay(clock(),accountingRollover(state));for(let d=1;d<=last;d++){const day=m+'-'+String(d).padStart(2,'0');if(day>today)break;const v=stats(state,day+'T'+String(accountingRollover(state)).padStart(2,'0')+':00:00+08:00');days.push({day,received:v.received,sung:v.sung});}return {days};}return (await api({op:'accountingMonth',month:m,refresh:!!force,management:true})).month;}});
const songRanking=createSongRanking({h,api:b=>api(b),render:()=>render(),toast});
const practiceZone=createPracticeZone({h,modal,field,select,area,toast,render:()=>render(),
 getItems:()=>state.settings?.practiceZone||[],
 save:items=>dispatch('settings',{practiceZone:items}),
 publish:async it=>{
  // 12.05-TAGS.5 共同曲庫來的待練歌：上架前一樣先選標籤（建議標籤＋我的標籤），上架後詢問是否群發新歌通知。
  const types=await catalogTemplateChoices('performerTypes','',['女歌手','男歌手','團體','合唱','其他']);
  if(it.source==='catalog'){
   if(!it.variantId)throw Error('這首待練歌缺少共同版本，請重新從共同曲庫選擇版本再上架');
   let sug=Array.isArray(it.suggestedTags)?it.suggestedTags:null;
   if(!sug){try{const r=await api({op:'catalogSearch',q:it.title,limit:20,offset:0,membership:'all',management:true});sug=((r?.items||[]).find(x=>String(x.variantId||x.id)===String(it.variantId))||{}).suggestedTags||[];}catch{sug=[];}}
   await new Promise(resolve=>catalogAddDialog([{variantId:it.variantId,title:it.title,artist:it.artist,suggestedTags:sug}],{preset:it.tags||[],submitLabel:'上架',heading:'上架到歌本',artistTypes:types},async({tagsById,artistType})=>{
    const r=await api({op:'catalogBatchAdd',variantIds:[it.variantId],lyricsMode:'shared',management:true});
    invalidateCatalogTabs();
    // 已經在歌本裡（added=0）就不動那首原本的標籤，只把待練標成已上架。
    if(Number(r?.added))await applyCatalogAddTags(r.songIds,tagsById,{new:true,artistType});else await refresh(true);
    resolve();
   }));
  }else{
   // 自行新增的待練歌：上架前一樣先勾自己的標籤（沒有建議標籤）。
   const key='pz-'+it.id;
   await new Promise(resolve=>catalogAddDialog([{variantId:key,title:it.title,artist:it.artist}],{preset:it.tags||[],noSuggest:true,submitLabel:'上架',heading:'上架到歌本',artistTypes:types},async({tagsById,artistType})=>{
    await dispatch('song',{title:it.title,artist:it.artist,cat:it.lang||'華語',artistType,tags:tagsById.get(key)||[],lyrics:it.lyrics||'',murmur:'',new:true,hidden:false});resolve();
   }));
  }
  await movePracticeNotes(it);
  await dispatch('settings',{practiceZone:(state.settings?.practiceZone||[]).map(x=>x.id===it.id?{...x,learnedAt:x.learnedAt||new Date().toISOString(),published:true}:x)});
  Promise.resolve().then(()=>broadcasts.suggest('📢 '+hostName()+'學會新歌啦！《'+it.title+'》已經上架，快來點歌吧 🎤'));
 },
 openNotes:it=>editStreamerLyrics('pz:'+it.id,'notes',it),
 getLangs:()=>{try{const l=visibleLanguages().map(x=>x.name).filter(Boolean);return l.length?l:['華語','台語','粵語','日語','韓語','英語','其他'];}catch{return ['華語','台語','其他'];}},getTags:()=>(state.settings?.tags||[]).filter(x=>x&&x!=='新練'),});
function renderAdmin(){if(tab==='events')tab='queue';if(tab==='platform'){if(!document.getElementById('platform-management-styles')){const css=document.createElement('link');css.id='platform-management-styles';css.rel='stylesheet';css.href=new URL('./platform-management.css?v=11.30-UI.1',import.meta.url).href;document.head.append(css);}if(!isSuperAdmin()){tab='queue';}else{$('#app').innerHTML=button('返回主播管理','adminTab','queue')+platformDirectory.html();platformDirectory.bind($('#app'));const p=platformDirectory.state();if(!p.loaded&&!p.loading&&!p.error)void platformDirectory.load();return;}}if(tab==='dashboard')tab='queue';let body='';
 if(tab==='queue')body=`<div class="queue-heading"><h2>🎤 待播</h2><div class="queue-live-tools">${quotaHoldControl()}${venueSwitch()||button('啟用電台','editVenue')}</div></div>${(()=>{const c=carryInfo();return c?'<p class="notice carry-pending-banner" role="status">⏳ 有 '+c.count+' 首歌已跨到這個小時、還沒確認是否過檔。'+(c.totalRemaining<=0?'確認前玩家暫時不能提歌。':'確認前會先保留這個小時的額度。')+'按「完成」時選擇是否過檔就會解除。</p>':'';})()}<div class="queue-toolbar"><div class="queue-add-row">${button('＋ 加入待播','onBehalf','','tiny primary queue-add')}<div class="live-shortcuts">${[['空閒','空閒中','#79d5b0'],['忙碌','忙碌中','#f299ab'],['準備','準備中','#e9b975'],['暫停','暫停點歌','#c4a5ed']].map(([label,value,color])=>button('<span class="queue-status-dot" aria-hidden="true" style="background:'+color+'"></span>'+label,'status',value,state.settings.status===value?'tiny active':'tiny')).join('')}</div></div><div class="tabs">${button('待播','queueMode','active',!queueHistory?'active':'')}${button('歷史','queueMode','history',queueHistory?'active':'')}<label class="host-toggle" title="勾選後出現主持氣泡，看同廳每位主播這小時的麥序與通知"><input type="checkbox" data-host-toggle ${hostMode.hosting?'checked':''}>主持</label><button type="button" class="host-show host-open-web" data-host-web title="另外開一個主持端（網頁版）">↗ 另開主持端</button></div></div><details class="queue-bulk"><summary>批次操作</summary>${button('全選目前列表','selectQueue')}${button('取消選取','clearQueueSelection')}${button('連動所選歌曲','linkSelectedQueue','','tiny')}${button(queueHistory?'封存已選歷史':'取消已選歌曲','deleteSelectedQueue','','tiny danger')}</details>${queueRows(state.queue.filter(q=>queueHistory?!['pending','waiting'].includes(q.status):['pending','waiting'].includes(q.status)),true,true,queueHistory)}<footer class="queue-summary">${(()=>{const totals=currentAccounting();if(!totals)return blank('帳務摘要尚未確認');return `<div class="queue-totals">收到新歌 ${totals.received} 首 ｜ 存歌 ${totals.stored} 首 ｜ 已唱 ${totals.sung} 首</div>`;})()}<small>歌曲 ${state.songs.length} · 玩家 ${state.players.length} · 冠歌 ${state.crowns.length}</small></footer><nav class="queue-shortcuts" aria-label="快速入口">${button('隱藏管理','hideMgrOpen','','tiny qs-btn')}${button('新增存歌','addLedger','','tiny qs-btn')}${button('待練區','adminTab','practice','tiny qs-btn')}${button('圖片歌單','songPosterAll','','tiny qs-btn')}<button type="button" class="tiny qs-btn" data-ann="manage">📌 公告</button><button type="button" class="tiny qs-btn" data-zodiac="manager">🔮 星座運勢</button>${inNativeSpace()?'':'<button type="button" class="tiny qs-btn" data-games="manager">🐾 小遊戲</button>'}<button type="button" class="tiny qs-btn" data-bc="open">💬 群發私訊</button>${button('設定','adminTab','settings','tiny qs-btn')}</nav>${isSuperAdmin()&&!demo&&!draft?'<section id="who-now" class="who-now">'+whoNow.html()+'</section>':''}`;

 if(tab==='songs')body=songToolbar(true)+songStatusToolbar()+`<details class="tag-management" id="tag-management"><summary>管理本主播標籤</summary><div class="chips">${state.settings.tags.map(t=>button(h(t)+' ×','deleteTag',t)).join('')}${button('＋標籤','addTag')}</div></details><div id="song-batch-bar">${songBatchBar()}</div><div id="song-list">${adminSongList()}</div>`;
 if(tab==='players'){if(selectedPlayer)body=button('← 玩家列表','backPlayers')+playerTabs(selectedPlayer,true);else body='<div id="player-management">'+playerManagementPanel()+'</div>';}
 if(tab==='medals')body='<div id="medal-management">讀取勳章管理中…</div>';
 if(tab==='ledger')body=ledgerRows(null,true);
 if(tab==='crowns')body=`<div class="toolbar">${button('新增冠歌','editCrown')}${button('批量匯入','import','crowns')}${button('如何冠歌？','crownHelp')}</div>${crownsHtml(state.crowns,true)}`;
 if(tab==='cards')body=`<div class="toolbar">${button('上傳卡片','editCard')}</div><div class="gallery">${orderedCards(state.cards).map(c=>`<div>${photoHtml(c)}${button('↑','cardMove',c.id,'tiny','data-direction="-1" aria-label="卡片上移"')}${button('↓','cardMove',c.id,'tiny','data-direction="1" aria-label="卡片下移"')}${button('編輯','editCard',c.id)}${button('刪除','deleteCard',c.id,'tiny danger')}</div>`).join('')||blank()}</div>`;
 if(tab==='wishes')body=wishRows(state.wishes,true,{tabs:true});
 if(tab==='practice')body=practiceZone.html();
 if(tab==='ranking')body=songRanking.html();
 if(tab==='activity')body=isSuperAdmin()?'<h2>玩家最近活動</h2><div id="activity-panel">讀取中…</div>':blank('只有 PA Party總裁可查看');
 if(tab==='stats')body=monthStats.html()+`<label>帳務日期<input id="stats-day" type="date" value="${accountingDay(clock(),accountingRollover(state))}"></label><div id="stats-result">${statsHtml(currentAccounting())}</div><p class="muted">依本 Space 設定換場。收到新歌不含分配退回；存歌為本場收到後未分配、未唱掉的首數；已唱包含提歌、現點及已過檔演唱。測試資料不列入。</p>`;
 if(tab==='settings')body=settingsHtml();
 if(tab==='catalog'&&admin){if(!isSuperAdmin()&&!['approved','issues'].includes(catalogView.section))catalogView.section='approved';body=catalogReviewHtml();}
 $('#app').innerHTML=`<div class="admin-banner"><b>🔐 ${isSuperAdmin()?'PA Party總裁 · ':''}${h(hostName())}的管理後台</b><details class="admin-banner-menu"><summary aria-label="管理帳號選單">⋯</summary><div class="actions">${button(h('回'+hostName()+'首頁'),'home')}${button('修改密碼','changeManagerPassword')}${button('登出管理','adminLogout')}</div></details></div><div class="streamer-toolbar"><details class="room-picker"><summary>目前管理主播：${h(state.currentStreamer.display_name)}</summary><input type="search" data-room-filter placeholder="搜尋主播"><div class="room-options">${state.streamers.map(r=>button(h(r.display_name)+(r.active?'':'（未開放）'),'switchStreamer',r.slug)).join('')}</div></details>${isSuperAdmin()?button('平台管理','adminTab','platform','streamer-management-tools'):''}</div><div class="tabs admin-section-tabs" aria-label="管理功能">${adminTabs.slice(0,4).map(([id,label])=>button(label+countBadge(adminCount(id)),'adminTab',id,tab===id?'active':'')).join('')}${button('共同曲庫'+catalogDotHtml(),'adminTab','catalog',tab==='catalog'?'active':'')}<details class="admin-more-tabs ${adminTabs.slice(0,4).some(([id])=>id===tab)||tab==='catalog'?'':'active'}"><summary>更多<span class="menu-pending-dot" data-admin-more-alert data-local-pending="${state.wishes.filter(w=>w.status==='收到').length}" ${(state.wishes.some(w=>w.status==='收到')||notifications.systemUnread?.())?'':'hidden'} aria-label="有待處理或未讀事件"></span></summary><div class="admin-more-options">${[...adminTabs.slice(4),...(isSuperAdmin()?[['platform','平台總管理'],['activity','最近活動']]:[])].map(([id,label])=>button(label+countBadge(adminCount(id)),'adminTab',id,tab===id?'active':'')).join('')}${button('📖 操作教學','tutorialCenter')}</div></details></div><section class="card">${body}</section>`;if(!isSuperAdmin()){for(const el of document.querySelectorAll('[data-act=editStreamer],[data-act=draft],[data-act=publish],[data-act=backup],[data-act=migrate],[data-act=import][data-id=players]'))el.remove();document.querySelector('.room-picker')?.remove();}if(tab==='catalog'&&!catalogView.loaded&&!catalogView.loading)setTimeout(loadCatalogReview,0);probeCatalogPending();
}
function editHome(){openHomeEditor({home:state.settings.home,room:state.currentStreamer,modal,dispatch,demo,toast,upload:async file=>(await api({op:'upload',image:await compress(file,1800),mime:'image/webp'})).url});}
// A published theme (首頁主題設計) wins; otherwise the earlier home colour settings apply unchanged.
function applyHomeTheme(){const root=document.documentElement;if(state.settings.theme){themeApply(root,state.settings.theme);return;}themeClear(root);if(!state.settings.home){delete root.dataset.homeTheme;return;}root.dataset.homeTheme='custom';for(const [k,v] of Object.entries(themePalette(state.settings.home.color,state.settings.home.themeColors)))root.style.setProperty('--home-'+k,v);}
// Decorations only on the streamer homepage; other pages inherit colours and images only.
// Decorations belong to the streamer's theme, so they show on every page that uses
// it (home, songbook, admin, player centre), never on the platform management view.
// Page-anchored decorations keep the home layout: on other pages their layer is as
// tall as that streamer's home page (capped by the current page), so they neither
// spread down a long list nor get cut off on a short page.
const themeDecorHomeKey=()=> 'papa-theme-decor-home-'+(state.currentStreamer?.id||streamerSlug);
function syncThemeDecor(){const app=$('#app'),theme=state.settings.theme;if(!app)return;app.querySelectorAll(':scope>.theme-decor-layer').forEach(el=>el.remove());const html=theme&&!managementPage()?themeDecorHtml(theme,{escape:h}):'';app.classList.toggle('theme-home-host',!!html);if(html){app.insertAdjacentHTML('beforeend',html);const layer=app.querySelector(':scope>.theme-decor-layer:not(.theme-decor-screen)');if(layer){const home=!['admin','common-book','book','center','gallery'].includes(route);if(home){try{localStorage.setItem(themeDecorHomeKey(),String(app.offsetHeight));}catch{}}else{let homeHeight=0;try{homeHeight=Number(localStorage.getItem(themeDecorHomeKey()))||0;}catch{}if(homeHeight>0){layer.style.bottom='auto';layer.style.height=Math.min(app.offsetHeight,homeHeight)+'px';}}}}themeDecorMotion(document,html?theme:null,{host:app});}
async function loadThemeStudio(){if(!document.querySelector('link[data-theme-studio-css]')){const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./theme-studio.css?v=11.30-UI.1',import.meta.url).href;link.dataset.themeStudioCss='';document.head.append(link);}return import('./theme-studio.js?v=11.02-TUTORIAL.46');}
async function openThemeDesigner(){
 if(demo||draft)throw Error('首頁主題設計請在正式同步模式使用');if(!admin)throw Error('請先登入管理');
 const {openThemeStudio}=await loadThemeStudio();const room=state.currentStreamer,space=state.streamers.find(r=>r.id===room.id)?.spaceId||room.spaceId||'space-001';
 openThemeStudio({api,room,settings:state.settings,toast,songs:state.songs.filter(s=>!s.hidden).slice(0,6),hallName:inNativeSpace()?'這個廳':'聲瑪',
  defaultBanner:state.settings.home?.imageMode==='custom'?state.settings.home.imageUrl:state.settings.home?.imageMode==='none'?'':room.banner_url||(streamerSlug==='papa'?'assets/papa-singer-hero.jpg':''),
  streamerNames:state.streamers.filter(r=>r.active&&(r.spaceId||'space-001')===space).map(r=>r.display_name),
  saveStreamer:payload=>dispatch('settings',payload),onClose:()=>render()});
}
async function openThemePlans(){
 if(!isSuperAdmin())throw Error('僅限 PA Party總裁');
 const {THEME_PLANS,THEME_STREAMER_FEATURES,THEME_HALL_FEATURES,THEME_FEATURE_LABELS}=await import('./theme-access.js?v=10.28-UI.2');
 const r=await api({op:'themePlans',streamer:state.currentStreamer.id,management:true}),plan=r.plan||{},checks=(name,keys,on)=>keys.map(k=>`<label class="check-row"><input type="checkbox" name="${name}" value="${k}" ${on.includes(k)?'checked':''}> ${h(THEME_FEATURE_LABELS[k])}</label>`).join('');
 modal('會員方案與主題授權・'+state.currentStreamer.display_name,`<p class="muted">由總裁手動設定；不顯示、不儲存任何價格。主題功能目前生效：${r.effective.length?r.effective.map(k=>h(THEME_FEATURE_LABELS[k])).join('、'):'未開放'}</p>
 <label>會員方案<select name="plan"><option value="" ${plan.plan?'':'selected'} disabled>尚未設定（主題功能不開放）</option>${THEME_PLANS.map(([id,label])=>`<option value="${id}" ${plan.plan===id?'selected':''}>${h(label)}</option>`).join('')}</select></label>
 <label>狀態<select name="status"><option value="active" ${plan.status!=='suspended'?'selected':''}>啟用</option><option value="suspended" ${plan.status==='suspended'?'selected':''}>暫停</option></select></label>
 <label>有效期限（留空為不限期）<input type="date" name="validUntil" value="${h(plan.valid_until?String(plan.valid_until).slice(0,10):'')}"></label>
 <fieldset><legend>單項授權（「基本免費＋單項」與「免費歌本」方案才需要勾選）</legend>${checks('features',THEME_STREAMER_FEATURES,plan.features||[])}</fieldset>
 <fieldset><legend>此主播所屬廳的廳首頁主題授權</legend>${checks('hall',THEME_HALL_FEATURES,r.hallFeatures||[])}</fieldset>
 <p class="subtle">六位永久免費全功能主播請設為「終身免費全功能」；以複製主播建立的新主播不會自動繼承。</p>`,async f=>{
  await api({op:'themePlans',streamer:state.currentStreamer.id,save:true,management:true,plan:{plan:f.get('plan'),status:f.get('status'),validUntil:f.get('validUntil')||null,features:f.getAll('features')},hallFeatures:f.getAll('hall')});toast('會員方案與主題授權已儲存');
 });
}
function settingsHtml(){const card=(icon,title,desc,btns,help='')=>`<section class="st-card"><div class="st-ic">${icon}</div><div class="st-body"><h3>${title}${help}</h3><p class="muted">${desc}</p><div class="st-btns">${btns}</div></div></section>`;  return `${draft?`<div class="notice warning">📝 草稿模式：只存在這台裝置 ${button('正式同步','publish','','tiny primary')}${button('離開草稿','leaveDraft','','tiny')}</div>`:demo?'<div class="notice">預覽測試：資料只存在這台裝置</div>':''}<div class="st-grid">`  +card('🎨','首頁外觀','主題配色、背景與主圖、首頁卡片顯示與排序、本日狀態欄位。'+(state.settings.theme?'目前已發布主題，配色以主題為準。':''),button('主題設計','themeStudio','','tiny primary')+button('首頁區塊與內容','editHome','','tiny'))  +card('🔗','專屬網址與 QR Code','設定公開首頁網址，複製連結或下載 LOGO QR Code。',button('設定網址','publicLinkSettings','','tiny primary')+(isSuperAdmin()?button('大廳網址','publicHallSettings','','tiny'):''))  +card('🖼️','圖片歌單',`玩家可把歌單存成圖片分享。每張 ${posterConfig(state.settings).perPage} 首 · ${state.settings.songPoster?.color?'自選顏色':'跟著主題色'} · ${state.settings.songPoster?.bgUrl?'自訂底圖':'主題／公版底圖'}`,button('圖片歌單設定','songPosterSettings','','tiny')+(isSuperAdmin()?button('會員方案與主題授權','themePlans','','tiny'):''))  +(inNativeSpace()?'':card('📻','電台',state.settings.radio_enabled===true?'已啟用 · 目前場域：'+h(venueName(venuePolicySettings(state.settings).current_space)):'尚未啟用',button('電台開關與場域','editVenue','','tiny')))  +card('💰','直播與價格',h(state.settings.opening)+' · 試音 '+money(state.settings.audition)+' · 一般現點 '+(state.hallPricing?h(perSongText()):money(state.settings.livePrice)+'＋雙費 '+money(state.settings.liveDouble))+(state.hallPricing?'<br>'+(isSuperAdmin()?'由廳統一設定，到「平台管理中心」的「價目設定」修改。':'由廳統一設定，需要調整請聯絡廳管理員。'):''),button('編輯設定與說明書','editSettings','','tiny')+(state.hallPricing?button('查看價目表','prices','','tiny'):button('存歌方案','editPlans','','tiny')+button('冠歌卡別價格','editTiers','','tiny')))  +card('📰','更新日誌','查看最近的新功能。',button('更新日誌','whatsNew','','tiny'))  +'</div>'+(isSuperAdmin()?'<details class="st-adv"><summary>🛠 進階工具（總裁）</summary><p class="muted">把既有歌本的歌送進共同曲庫待審。已檢查 '+catalogView.scanTotal+' 首'+(catalogView.scanComplete?'，本輪完成。':'；每批最多 100 首。')+'</p>'+button(catalogView.scanning?'掃描中…':catalogView.scanComplete?'重新掃描既有歌本':catalogView.scanCursor?'掃描下一批 100 首':'掃描既有歌本','catalogScan','','tiny',catalogView.scanning?'disabled':'')+button('下載資料備份','backup','','tiny')+(state.schemaVersion<3?button('讀取舊版資料並核對','migrate','','tiny'):'')+'</details>':'');}
function render(){document.documentElement.classList.toggle('skin-a',route!=='admin'&&!managementPage());try{abi.sync();}catch{}try{hostMode.sync();}catch{}try{whoNow.sync();}catch{}try{edgeDock.sync();}catch{}try{visitPing();}catch{}try{if(openChatOnLoad&&session?.playerId&&state.currentStreamer&&!isAdmin()){openChatOnLoad=false;try{const u=new URL(location.href);u.searchParams.delete('openChat');history.replaceState(null,'',u.href);}catch{}setTimeout(()=>{try{chat.open().catch(()=>{});}catch{}},400);}}catch{}try{if(openZodiacOnLoad&&(session||admin)&&state.currentStreamer){openZodiacOnLoad=false;try{const u=new URL(location.href);u.searchParams.delete('openZodiac');history.replaceState(null,'',u.href);}catch{}setTimeout(()=>{try{(isAdmin()?zodiac.openManager():zodiac.openPlayer());}catch{}},500);}}catch{}try{announcements.load().catch(()=>{});}catch{}managementEntry.sync();platformDirectory.sync();if(!demo&&(admin||session)){const entry=managementEntry.state();if(!entry.ready&&!entry.loading&&!entry.error)void managementEntry.load();}if(!managementPage())platformDirectory.clear();if(managementPage()){header();renderPlatformManagement();return;}const landing=prepareNoticeLanding();if(nativePlayerView.open&&!nativePlayerProvisionContext().active){const form=nativePlayerView.form;closeNativePlayerProvision();if(form&&$('#native-player-form')===form)$('#dialog')?.close();}if(playerArchiveView.open&&(!isSuperAdmin()||playerArchiveIdentity()!==playerArchiveView.identity)){playerArchiveView.open=false;$('#dialog')?.close();}applyHomeTheme();header();if(!isAdmin()&&unavailableReadScope===syncReadIdentity()){$('#app').innerHTML='<section class="card"><h2>歌本整理中 ♡</h2><p>管理員完成資料移轉後就能開始點歌。</p>'+button('主播後台','admin')+'</section>';return;}if(route==='admin'&&admin)renderAdmin();else if(route==='common-book')renderCommonBook();else if(route==='book')renderBook();else if(route==='center'&&session)renderCenter();else if(route==='gallery')renderGallery();else renderHome();syncThemeDecor();try{syncOwnBar();}catch{}if(route==='admin'&&admin&&tab==='players'&&!selectedPlayer)loadPlayerManagement();if(route==='admin'&&admin&&tab==='stats')monthStats.ensure();loadVisibleFavoriteFlags();loadFavoriteAudience();loadFavorites();loadLovedTab();mountLovesPage();achievementPanel.load().catch(()=>{});medalManagement.load().catch(()=>{});activityPage.load().catch(()=>{});if($('#app')?.dataset)rememberView(document,pageViewKey());for(const pager of document.querySelectorAll?.('#app .pagination')||[]){if(typeof pager?.querySelectorAll!=='function'||!pager.style)continue;const steps=[...pager.querySelectorAll('button')].filter(b=>!/跳頁/.test(b.textContent||''));const idle=steps.length>0&&steps.every(b=>b.disabled);pager.hidden=idle;pager.style.display=idle?'none':'';}renderNoticeLanding(landing);syncPhotoCarousel();updateAppStart(state.currentStreamer,roomContextHref(),{enabled:!demo,prepareSource:source=>appInstall.prepareSource(source)});try{if(route==='admin'&&admin){document.querySelector('#app .admin-banner')?.insertAdjacentHTML('afterend',adminBannerHtml(upcomingBirthdays(state.players)));}else if(!demo&&session&&!admin){const b=me()?.birthday;if(b)celebrateBirthday({document,playerId:session.playerId,birthday:b,toast:t=>toast(t)});try{showCongrats({document,playerId:session.playerId});}catch{}}}catch{}setTimeout(()=>welcome.check(),900);setTimeout(()=>whatsNew.check(),1800);setTimeout(()=>messenger.sync(),0);}

function noticeLandingIdentity(){return JSON.stringify([admin?.accountId,admin?.sessionId||admin?.token,admin?.role,admin?.streamerSlug,session?.accountId,session?.sessionId||session?.token,session?.playerId,state.currentStreamer?.spaceId,state.currentStreamer?.id]);}
function prepareNoticeLanding(){
 const target=pendingNoticeTarget;if(!target||entryPending||!state.currentStreamer||target.section==='admin'&&!admin||target.section==='center'&&!session)return null;
 pendingNoticeTarget=null;noticeLanding=null;
 if(!noticeTargetMatchesRoom(target,{spaceId:state.currentStreamer.spaceId||'space-001',roomId:state.currentStreamer.id,streamerSlug})){toast('這則通知的主播或空間與目前頁面不同，請從原通知重新開啟。');return null;}
 const management=target.section==='admin',kind=notificationTargetView(target),plan=planNotificationLanding(target,{kind,queue:state.queue,ledger:state.ledger,wishes:state.wishes,playerId:session?.playerId,management,roomId:state.currentStreamer.id,currentPool:venuePolicySettings(state.settings).current_space,ledgerPool:venuePolicyLedgerPool,timeValue,historyOrder:listSorts.queueHistory,currentOrder:listSorts.queueCurrent});
 route=management?'admin':'center';if(management){selectedPlayer=null;tab=kind==='credit'?'ledger':kind==='queue'?'queue':kind==='wish'?'wishes':tab;if(kind==='queue')queueHistory=plan.history;if(kind==='credit')ledgerQuery='';}else subtab=target.entityType==='achievement'?'achievements':kind==='credit'?'ledger':kind==='queue'?'queue':kind==='wish'?'wishes':'overview';
 if(!management&&kind==='queue'){
  historyView='all';
  if(plan.history){
   const hist=state.queue.filter(q=>q.playerId===session.playerId&&!['pending','waiting'].includes(q.status)),shown=new Set(hist.map(q=>q.id)),pool=venuePolicySettings(state.settings).current_space;
   const timeline=[...hist.map(q=>({id:q.id,at:timeValue(q.effective_at||q.completedAt||q.at)})),...state.ledger.filter(l=>l.playerId===session.playerId&&venuePolicyLedgerPool(l)===pool&&!(l.queueId&&shown.has(l.queueId))).map(l=>({id:null,at:timeValue(l.at)}))].sort((a,b)=>(Number.isFinite(b.at)?b.at:-Infinity)-(Number.isFinite(a.at)?a.at:-Infinity));
   plan.pageKey='history-all';plan.page=Math.max(1,Math.floor(timeline.findIndex(x=>x.id===plan.id)/10)+1);
  }
 }
 if(plan.pageKey)pages[plan.pageKey]=plan.page;
 const current=new URL(location.href);current.hash=route;history.replaceState(null,'',current.href);
 noticeLanding={...plan,target,route,tab:management?tab:subtab,account:noticeLandingIdentity()};return noticeLanding;
}
function renderNoticeLanding(landing){
 const waiting=pendingNoticeTarget&&(!admin&&pendingNoticeTarget.section==='admin'||!session&&pendingNoticeTarget.section==='center');
 if(waiting){$('#app').insertAdjacentHTML('afterbegin','<div class="notice notice-target-banner">請先登入，查看這則通知的紀錄。 '+button('登入查看','noticeTargetLogin','','tiny')+'</div>');return;}
 const current=noticeLanding;if(!current||current.route!==route||current.tab!==(route==='admin'?tab:subtab)||current.account!==noticeLandingIdentity()||current.found&&!current.detail&&current.pageKey&&pages[current.pageKey]!==current.page)return;
 const text=current.found?'已定位到這則通知的'+(current.kind==='credit'?'存歌紀錄':current.kind==='wish'?'許願紀錄':'點歌紀錄')+'。':current.kind==='queue'||current.kind==='credit'?'這筆紀錄已移除或目前無法查看，已開啟對應列表。':current.kind==='chat'?'已開啟私訊；較早的訊息請在對話中查看。':current.kind==='board'?'已開啟留言板；原留言或回覆請在列表中查看。':'已開啟通知對應的頁面。';
 $('#app').insertAdjacentHTML('afterbegin','<div class="notice notice-target-banner" role="status">'+h(text)+' '+button('收起','noticeTargetDismiss','','tiny')+'</div>');
 const selector=current.kind==='credit'?'[data-ledger-id]':current.kind==='wish'?'[data-wish-id]':'[data-queue-id]',row=[...document.querySelectorAll(selector)].find(el=>(el.dataset.ledgerId||el.dataset.queueId||el.dataset.wishId)===current.id);if(row){row.classList.add('notification-target');row.tabIndex=-1;}
 if(!landing)return;
 requestAnimationFrame(()=>{if(noticeLanding!==current||current.account!==noticeLandingIdentity()||current.route!==route||current.tab!==(route==='admin'?tab:subtab)||$('#dialog').open)return;if(current.detail){const record=current.row;modal('通知中的存歌紀錄','<p>'+h(playerName(record.playerId))+'</p><b>'+h(record.amount)+' 首 · '+h(venueName(venuePolicyLedgerPool(record)))+'</b><p>'+h(time(record.at))+'</p><p>'+h(record.note)+'</p>'+button('知道了','close'));}else if(row){row.scrollIntoView({block:'center',behavior:'auto'});row.focus({preventScroll:true});}else if(current.kind==='chat'||current.kind==='board')openCommunicationNotice(current).catch(e=>toast(e.message));});
}
async function openCommunicationNotice(landing){
 const valid=()=>noticeLanding===landing&&landing.account===noticeLandingIdentity()&&landing.route===route&&landing.tab===(route==='admin'?tab:subtab)&&!document.querySelector('dialog[open]');
 if(!valid())return;
 const controller=landing.kind==='chat'?chat:board;
 if(!landing.target.notificationId){await controller.open();return;}
 let target;
 try{target=await api({op:'noticeTarget',notificationId:landing.target.notificationId,management:landing.target.section==='admin'});}
 catch(error){if(!valid()||error.staleResponse)return;toast('原內容目前無法查看，已開啟對應列表。');await controller.open();return;}
 if(!valid())return;
 if(target.found===true){await controller.open(target);return;}
 toast('原內容目前無法查看，已開啟對應列表。');await controller.open();
}
async function navigateNotice(notice){
 if(notice?.entity_id==='zodiac:today'){await (isAdmin()?zodiac.openManager():zodiac.openPlayer());return;}
 if(notice?.type==='announcement'&&String(notice.entity_id||'').startsWith('ann:')){await announcements.open(String(notice.entity_id).slice(4));return;}
 if(String(notice?.entity_id||'').startsWith('bc:')){if(isAdmin()){if(notice.recipient==='__super__'){await broadcasts.load(true);messenger.open();return;}await broadcasts.open();return;}if(notice.streamer_id===state.currentStreamer?.id){await chat.open();return;}}
 if($('#dialog').open)throw Error('請先關閉目前的編輯視窗，再查看通知。');
 const room=state.streamers?.find(row=>row.id===notice.streamer_id);if(!room)throw Error('目前無法查看這則通知的主播，請重新開啟通知。');
 const target=validateNotificationTarget({...canonicalNoticeLink(notice,room.slug),spaceId:notice.space_id||room.spaceId||admin?.spaceId||session?.spaceId||'space-001'});if(!target)throw Error('這則通知沒有可開啟的目標。');
 if(target.streamerSlug!==streamerSlug||target.spaceId!==(state.currentStreamer?.spaceId||'space-001')){const destination=new URL(notificationTargetPath(target),spaceMount);if(demo)destination.searchParams.set('demo','1');location.href=destination.href;return;}
 const current=new URL(location.href),params=new URL(notificationTargetPath(target),spaceMount).searchParams;for(const key of ['streamer','streamerId','spaceId','entityType','entityId','notificationId'])current.searchParams.delete(key);for(const [key,value]of params)current.searchParams.set(key,value);current.hash=target.section;history.replaceState(null,'',current.href);pendingNoticeTarget=target;render();
}

async function loginDialog(){if(inNativeSpace()&&!demo)return spaceLoginDialog();modal('👤 玩家登入','<label>名稱、ID 或曾用名<input id="login-query" placeholder="找找自己"></label><div id="login-results"></div>');}
async function chooseLogin(id){const result=demo?full.players.find(p=>p.playerId===id):(await api({op:'search',query:id})).players.find(p=>p.playerId===id);if(!result)return;modal('登入 '+result.name,`${select('loginId','本次使用的 ID',result.ids.length?result.ids.map(x=>[x,x]):[['','沒有平台 ID']],result.ids[0])}${result.hasPassword||result.password?field('password','玩家密碼','','password','autocomplete="current-password"'):''}`,async f=>{let token='demo';if(!demo)token=(await api({op:'login',playerId:id,loginId:f.get('loginId'),password:f.get('password')||''})).token;else if(String(result.password||'')!==String(f.get('password')||''))throw new Error('玩家密碼不正確');const identity={playerId:id,loginId:f.get('loginId')||'',role:'player',token};session=deviceLogin?await deviceLogin.remember(identity,{streamer:streamerSlug}):identity;put('player',session);if(entryPending){route='home';await openSpaceEntry();return;}const destination=typeof publicRouteContext!=='undefined'&&publicRouteContext?publicApplicationPage(location.href,publicRouteContext,spaceMount).route:'home';await go(['home','book','common-book','center','gallery'].includes(destination)?destination:'home');});}
// Players of a new Space sign in with the login code their streamer gave them.
function spaceLoginDialog(){modal('👤 玩家登入',`<p class="muted">請輸入${h(hostName())}給你的玩家登入代碼與密碼。</p>${field('loginCode','玩家登入代碼','','text','required maxlength="40" autocapitalize="none" autocomplete="username" spellcheck="false"')}${field('password','密碼','','password','required autocomplete="current-password"')}`,async f=>{
 const result=await api({op:'spacePlayerLogin',loginCode:String(f.get('loginCode')||'').trim(),password:String(f.get('password')||'')});
 const identity={playerId:result.playerId,loginId:result.loginId||'',role:'player',token:result.token,spaceId:result.spaceId,accountId:result.accountId};
 session=deviceLogin?await deviceLogin.remember(identity,{streamer:streamerSlug}):identity;put('player',session);await go('home');toast('已登入，可以開始點歌嚕 ♡');
});const submit=$('#modal-form [type=submit]');if(submit)submit.textContent='登入';}
async function openStreamerAdmin(){tab='queue';selectedPlayer=null;queueHistory=false;if(admin)await go('admin');else await adminLogin();}
async function adminLogin(){
 if(entryPending&&!demo&&!legacyEntryRoomsLoaded){const response=await deviceTransport({op:'entryLegacyRooms'});state.streamers=response.rooms;legacyEntryRoomsLoaded=true;}
 modal('🔐 主播後台登入',nativeSelect('mode','登入身分',[['streamer','主播管理'],['super','PA Party總裁']],'streamer')+'<div data-login-room>'+nativeSelect('streamer','選擇主播',state.streamers.map(r=>[r.slug,r.display_name]),streamerSlug)+'</div>'+(demo?'<p>本機測試模式</p>':field('password','密碼','','password','required autocomplete="current-password"')),async f=>{
 const mode=f.get('mode'),slug=mode==='streamer'?f.get('streamer'):undefined;
 const auth=demo?{token:'demo',role:mode==='super'?'super_admin':'streamer_admin',streamerSlug:slug,expiresIn:43200,legacy:true}:await api({op:mode==='super'?'adminLogin':'streamerLogin',streamer:slug,password:f.get('password')});
 const identity={...auth,until:Date.now()+43200000,accessUntil:Date.now()+(auth.expiresIn-60)*1000};admin=deviceLogin?await deviceLogin.remember(identity,{streamer:slug||streamerSlug}):identity;draft=null;put('admin',admin);
 if(entryPending){route='admin';await openSpaceEntry();return;}
 if(admin.role==='streamer_admin'&&admin.streamerSlug!==streamerSlug){const u=new URL(roomDestination(admin.streamerSlug));u.hash='admin';location.href=u.href;return;}
 await go('admin');toast(nativeNoticesOff()?'已登入':'已登入，點「啟用通知音效」開始提醒');
 });
 $('#modal-form [name=mode]').addEventListener('change',e=>{const superMode=e.target.value==='super';$('#dialog [data-login-room]').hidden=superMode;$('#dialog [name=streamer]').disabled=superMode;const password=$('#dialog [name=password]');if(password)password.value='';});
}
function changeManagerPassword(){
 const min=isSuperAdmin()?8:4;
 modal('修改'+(isSuperAdmin()?'PA Party總裁':'主播')+'密碼',field('currentPassword','目前密碼','','password','required autocomplete="current-password"')+field('newPassword','新密碼（至少 '+min+' 字）','','password','required minlength="'+min+'" maxlength="72" autocomplete="new-password"')+field('confirmPassword','再輸入一次新密碼','','password','required autocomplete="new-password"')+'<p class="muted">儲存後，此管理身分需重新登入。</p>',async f=>{
 if(f.get('newPassword')!==f.get('confirmPassword'))throw Error('兩次新密碼不一致');if(demo)throw Error('請在正式登入後修改密碼');
 await api({op:'changeManagerPassword',management:true,currentPassword:f.get('currentPassword'),newPassword:f.get('newPassword')});admin=null;draft=null;put('admin',null);await go('home');toast('密碼已更新，請重新登入管理');
 });
}
function shortSongOptions(item){const cost=Number(item.creditCost??1);if(cost===1)return '';const hint='<p class="notice">ⓘ 此首占 '+(cost===0.5?'半':cost+' ')+'首歌單</p>';if(cost!==0.5)return hint;const mode=item.shortMode||'repeat';return hint+nativeSelect('pairSongId','演唱方式',[['','請選擇：唱兩次或搭配半首歌'],...(mode!=='pair'?[[item.songId,'本首唱兩次（1 首）']]:[]),...(item.pairSongIds||[]).map(id=>song(id)).filter(x=>x&&(isAdmin()||!x.hidden)).map(x=>[x.songId,'搭配：'+songLabel(x)])],'');}
async function requestSong(id,kind,selfProvided=false){if(!session)return loginDialog();const item=song(id);if(!item)return toast('歌曲已更新');const c=crownFor(state,id,clock()),other=c&&c.playerId!==session.playerId;if(other)kind='live';const cost=Number(item.creditCost??1);let insufficient=false;if(kind==='saved')try{venuePolicySavedSnapshot(state,session.playerId,cost);}catch{insufficient=true;}const carry=kind==='saved'&&state.hourlyCarry&&state.hourBucket===hourKey(clock())?state.hourlyCarry:null;if(carry&&cost>carry.totalRemaining){modal('⏳ 過檔歌曲確認中','<p class="carry-pending-note">'+h(CARRY_PENDING_MESSAGE)+'</p><p class="muted">上一個小時還有 '+carry.count+' 首歌已經跨到這個小時，主播還沒確認是否過檔。確認完就可以提歌，也可以先改用現點。</p><div class="actions">'+button('改用現點','request',id,'primary','data-kind="live"')+'</div>');return;}if(insufficient){modal('沒有可提的存歌','<p>目前沒有足夠的存歌可提這首歌。</p><div class="actions">'+button('前往現點','request',id,'primary','data-kind="live"')+'</div>');return;}const expectedSong=songSelection(item),pairSelections=new Map([item.songId,...(item.pairSongIds||[])].map(id=>song(id)).filter(Boolean).map(row=>[row.songId,songSelection(row)]));const visibleRevision=state.revision;const liveHelp=button('點歌教學','prices','','tiny');modal(kind==='saved'?'🎤 確認提歌':'🎁 確認現點','<h3>'+h(songLabel(item))+'</h3>'+shortSongOptions(item)+'<div id="request-cost-summary"></div>'+(kind==='live'?'<div class="pf-help-row">'+liveHelp+'</div>':'')+field('requestNote','想說的話（選填，最多 30 字）','','text','maxlength="60" autocomplete="off"'),async f=>{if(state.revision!==visibleRevision)throw Error('歌曲或價格已更新，請重新開啟確認視窗');const data={songId:id,expectedSong,...(f.get('pairSongId')?{expectedPair:pairSelections.get(f.get('pairSongId'))}:{}),kind,selfProvided,source:selfProvided?'draw':'manual',pairSongId:f.get('pairSongId')||'',giftConfirmed:true,requestNote:f.get('requestNote')||''};try{await dispatch('request',data);window.__paHearts?.(document.querySelector('#modal-form [type=submit]'));toast(say('success'));}catch(e){if(kind==='saved'){if((e.message.includes('本小時真的滿')||e.message.includes('提歌額度不足'))&&!demo)try{await api({op:'failedRequest',songId:id,expectedSong,...(data.expectedPair?{expectedPair:data.expectedPair}:{}),pairSongId:data.pairSongId});}catch{}if((e.message.includes('本小時真的滿')||e.message.includes('提歌額度不足'))||e.message.includes('存歌袋空空')||e.message.includes('可用存歌不足'))e.liveSongId=id;}throw e;}});const refreshCost=()=>{const pairSongId=$('#modal-form [name=pairSongId]')?.value||'',target=$('#request-cost-summary'),submit=$('#modal-form [type=submit]');let q;try{q=quoteSong(state,id,{pairSongId},session.playerId,clock());}catch(error){target.innerHTML='<p class="notice warning">'+h(error.message)+'</p>';if(submit)submit.disabled=true;return;}if(submit)submit.disabled=false;const fees=requestFees(state,c,session.playerId,q.creditCost),open=!!target.querySelector('details[open]');target.innerHTML=kind==='saved'?'<p>此歌曲占 '+q.creditCost+' 首存歌及本小時提歌額度，完成演唱才扣存歌。</p>':liveFeeHtml(fees,open);};refreshCost();$('#modal-form').addEventListener('change',refreshCost);}

function liveFeeQuote(fees){const f=fees.fees||{};return {units:f.units??1,source:f.source||'base',pieces:f.plans||[],card:null,singer:f.singer??fees.price,host:f.host??fees.double,hall:f.hall??fees.double};}
// One line for the per-song price, in the hall's own words: 歌手 2,990＋雙費 500 探鑽.
function perSongText(){const p=roomPricing(state);return feeColumns(p).columns.map(c=>c.label+' '+formatGift(c.value(p.perUnit))).join('＋')+(p.unit?' '+p.unit:'');}
function liveFeeText(fees){const p=roomPricing(state),q=liveFeeQuote(fees);return feeColumns(p).columns.map(c=>c.label+' '+formatGift(c.value(q))).join('＋')+(p.unit?' '+p.unit:'');}
function liveFeeHtml(fees,open=false){return giftReveal(roomPricing(state),liveFeeQuote(fees),{open});}
function crownHelp(){modal('👑 如何冠歌？',crownGuide(roomPricing(state)));tutorials.appendRelated(document.querySelector('#dialog .dialog-body')||document.querySelector('#dialog'),isAdmin()?'S06':'P03');}
function prices(){modal('點歌教學・價目表',priceGuide(roomPricing(state)));}
function wish(){if(!session)return loginDialog();modal('🌟 許一個新願望','<p class="wish-gold-tip">🏅 一面金牌學一首歌</p>'+field('title','歌名','','text','required maxlength="80"')+field('artist','歌手','','text','required maxlength="60"')+area('note','想對'+h(hostName())+'說（選填）','','maxlength="200"')+field('url','歌曲連結（選填）','','url','placeholder="https://youtu.be/…"')+'<p class="muted">送出後，'+h(hostName())+'的回覆會出現在「我的許願」，也會傳到你們的私訊。</p>',async f=>{await dispatch('wish',formData(f));toast('收到你的許願啦～ 願望想快點實現可考慮一首學歌費一個金牌😍');});}
function editPlayer(id){const p=state.players.find(p=>p.playerId===id)||{},superMode=isSuperAdmin();modal(p.playerId?'編輯玩家':'新增玩家',`<div class="form-grid">${field('name','主要名稱',p.name||'','text','required')}${field('ids','平台 ID、其他 ID（逗號分開）',(p.ids||[]).join(','))}${field('names','曾用名／相關名',(p.names||[]).join(','))}${field('certification','🐯 平台認證',p.certification||'')}${superMode?field('password','玩家密碼（留空即清除）',p.password||'')+(!p.playerId?field('balance','初始存歌',0,'number','min="0"'):'')+area('note','備註',p.note||'')+check('test','測試玩家（不列正式統計）',p.test):'<p class="muted">玩家基本資料全站共用；本主播存歌請在存歌頁管理。</p>'}</div>`,async f=>dispatch('player',{...formData(f),...(p.playerId?{playerId:p.playerId}:{}),...(superMode?{test:f.has('test')}:{})}));}
function playerOptions(currentPlayerId=''){return [['','請選玩家'],...state.players.filter(p=>!p.archived||p.playerId===currentPlayerId).map(p=>[p.playerId,p.name+' · '+(p.ids.join('、')||'無平台 ID')])];}
// 快捷鍵只寫首數：名字只是把首數再講一次的（2 首、一般 2 首）不寫；10 首就是金牌；自己另外取的名字才留著。
const planExtra=p=>Number(p.units)===10?'🥇 金牌':String(p.name||'').replace(/一般/g,'').replace(/[\d.]+\s*首/g,'').trim();
// 平常用不到的兩個勾選收在這裡：以前就有的存歌（openingBalance）、更正（accounting_adjustment），都不算當天收到、也不算勳章。
function notTodayHtml(p){const opening=!!p.openingBalance||p.note==='初始存歌',fix=p.accounting_adjustment===true;return '<details class="ld-more"'+(opening||fix?' open':'')+'><summary>不是今天收到的？</summary><div>'+check('openingBalance','以前就有的存歌',opening)+check('accounting_adjustment','更正之前記錯的',fix)+'<small>勾了就不算當天收到的，也不算勳章。</small></div></details>';}
// 存歌都是整數；只有以前留下來的半首紀錄，編輯時才照舊給 0.5。
const creditStep=n=>Number.isInteger(Number(n))?1:.5;
function addLedger(id,old){const p=old||{};modal(old?'編輯存歌紀錄':'新增存歌',`${select('playerId','玩家',playerOptions(old?.playerId||id),old?.playerId||id)}${!old?`<div class="actions">${roomPricing(state).plans.map((p,i)=>button('+'+p.units+' 首'+(planExtra(p)?' '+h(planExtra(p)):''),'plan',String(i))).join('')}</div>`:''}${!old?venueSelector('storage_pool'):''}${field('amount','數量',p.amount??1,'number','required step="'+creditStep(p.amount??1)+'"')}${field('note','備註',p.note||'手動存歌')}${field('at','台北時間',dateInput(p.at||clock()),'datetime-local','required')}<label class="check-row"><input type="checkbox" name="gold"${p.gold===true?' checked':''}${typeof p.gold==='boolean'?' data-asked="1"':''}>🥇 這筆是金牌（按「+10 首」會自動勾；金牌會列在存歌的「🥇 金牌」分類，也能配給許願學歌）</label>${notTodayHtml(p)}${!old?'<div class="allocation-launch-row">'+button('分配歌單','allocate','','allocation-launch','data-new-ledger="true"')+'</div>':''}`,async f=>{const known=new Set(state.ledger.map(l=>l.id)),pid=String(f.get('playerId')||''),box=$('#dialog [name=gold]'),amount=Number(f.get('amount'));let gold=f.has('gold');
 // 12.24-WISH.4 存滿 10 首但沒按金牌鍵，也沒勾過：問一次是不是金牌。
 if(!gold&&amount>=10&&!box?.dataset.asked&&!(old&&typeof old.gold==='boolean'))gold=confirm('這筆存了 '+amount+' 首，是金牌嗎？\n（按「確定」會標成 🥇 金牌；按「取消」就當一般存歌）');
 const {gold:_g,...rest}=formData(f);await dispatch('ledger',{...rest,id:old?.id,at:isoInput(f.get('at')),openingBalance:f.has('openingBalance'),accounting_adjustment:f.has('accounting_adjustment'),gold});
 if(!old&&gold){const made=state.ledger.find(l=>!known.has(l.id)&&l.playerId===pid&&l.gold===true);if(made)promptGoldLink(pid,made.id);}});
 $('#modal-form')?.classList?.add('pa-slim','ld-form');}
async function catalogTemplateChoices(kind,current,fallback){
 if(!catalogView.templates&&!demo&&!draft)try{catalogView.templates=await api({op:'catalogTemplates',management:true});}catch{ /* An older backend keeps the existing choices. */ }
 const rows=catalogView.templates?.[kind]||[],names=rows.filter(row=>row.active!==false).map(row=>row.name);
 return [...new Set([...names,...(current?[current]:[]),...(names.length?[]:fallback)])];
}
function catalogSongEditStatus(s){const status=s.catalogStatus||'unlinked';return `<div class="full notice">共同曲庫：${h(({linked:'已綁定',pending:'待審核',unlinked:'未綁定'})[status])}${status==='linked'?' · '+h(s.title)+' · '+h(s.version||'原版'):''}<div class="actions">${button(status==='linked'?'更換共同歌曲／版本':'搜尋並綁定共同歌曲','songLink',s.songId)}${status==='linked'?button('回報問題','catalogReportSong',s.songId):''}</div><small>變更關聯會立即生效；表單中尚未儲存的修改請先儲存。</small></div>`;}
// 12.05-ART.1 歌手記憶：別名／錯字提醒，並比對共同曲庫裡同歌名的歌手與男女分類（只提醒，不自動改）。
const ARTIST_ALIASES={'張紹涵':'張韶涵','瘐澄慶':'庾澄慶','郭書搖':'郭書瑤','鞠靖禕':'鞠婧禕','aMEI張惠妹':'張惠妹','aMEI':'張惠妹','阿妹':'張惠妹','阿密特':'張惠妹','F.I.R':'飛兒樂團','F.I.R.':'飛兒樂團','F.I.R飛兒樂團':'飛兒樂團','F.I.R.飛兒樂團':'飛兒樂團','飛兒樂團F.I.R':'飛兒樂團','李千娜':'李千那','吳克羣':'吳克群','一只白羊':'一隻白羊','Selina':'任家萱','哈林':'庾澄慶'};
function artistDistance(a,b){a=[...a];b=[...b];if(Math.abs(a.length-b.length)>1)return 9;const d=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);for(let j=1;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length];}
function installArtistMemory(form){
 const input=form.querySelector('[name=artist]'),typeSel=form.querySelector('[name=artistType]'),titleIn=form.querySelector('[name=title]');if(!input)return;
 const box=document.createElement('div');box.className='full art-hint';box.hidden=true;input.closest('label').after(box);
 let timer,gen=0;
 const show=items=>{box.innerHTML=items.join('');box.hidden=!items.length;};
 const check=async()=>{const my=++gen,raw=input.value.trim();if(!raw){show([]);return;}
  const parts=raw.split(/[\/|、]/).map(x=>x.trim()).filter(Boolean),tips=[];
  parts.forEach(p=>{if(ARTIST_ALIASES[p])tips.push('<p>💡 「'+h(p)+'」的正式名稱是「<b>'+h(ARTIST_ALIASES[p])+'</b>」 <button type="button" class="tiny cf-link" data-art-fix="'+h(p)+'" data-art-to="'+h(ARTIST_ALIASES[p])+'">改成 '+h(ARTIST_ALIASES[p])+'</button></p>');});
  show(tips);if(demo||draft)return;
  let rows=[];try{const qs=[raw,titleIn?.value.trim()].filter(q=>q&&q.length>=2);for(const q of qs){const r=await api({op:'catalogSearch',q,limit:20,offset:0,membership:'all',management:true});rows.push(...(r.items||[]));}}catch{return;}
  if(my!==gen)return;
  const known=[...new Set(rows.flatMap(r=>String(r.artist||'').split('/').map(x=>x.trim())).filter(Boolean))];
  parts.forEach(p=>{if(known.includes(p)||ARTIST_ALIASES[p])return;const near=known.find(k=>artistDistance(p,k)===1&&k.length>=2);if(near)tips.push('<p>🔎 共同曲庫有「<b>'+h(near)+'</b>」，是不是打錯了？ <button type="button" class="tiny cf-link" data-art-fix="'+h(p)+'" data-art-to="'+h(near)+'">改成 '+h(near)+'</button></p>');});
  const same=rows.find(r=>String(r.artist||'').split('/').map(x=>x.trim()).includes(parts[0])&&r.performerType);
  if(same&&typeSel&&typeSel.value&&same.performerType!==typeSel.value)tips.push('<p>🎤 共同曲庫裡「'+h(parts[0])+'」是<b>'+h(same.performerType)+'</b>，你選的是「'+h(typeSel.value)+'」 <button type="button" class="tiny cf-link" data-art-type="'+h(same.performerType)+'">改成'+h(same.performerType)+'</button></p>');
  show(tips);};
 const later=()=>{clearTimeout(timer);timer=setTimeout(check,600);};
 input.addEventListener('input',e=>{if(!e.isComposing)later();});input.addEventListener('blur',check);typeSel?.addEventListener('change',later);
 box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.artFix!==undefined){input.value=input.value.split(/([\/|、])/).map(x=>x.trim()===b.dataset.artFix?b.dataset.artTo:x).join('').replace(/\|/g,'/');}if(b.dataset.artType&&typeSel){if(![...typeSel.options].some(o=>o.value===b.dataset.artType))typeSel.add(new Option(b.dataset.artType,b.dataset.artType));typeSel.value=b.dataset.artType;}check();});
 if(input.value)later();
}
async function editSong(id,prefill=null,onSaved=null){
 const s=song(id)||prefill||{},languages=await catalogTemplateChoices('languages',s.cat,['華語','韓語','台語','其他']);
 const types=await catalogTemplateChoices('performerTypes',s.artistType,['女歌手','男歌手','團體','合唱','其他']);
 modal(s.songId?'編輯歌曲':'新增歌曲',`${s.songId?'<p class="muted">修改已關聯歌曲的歌名、歌手、版本、語言或演唱類型將重新送審。私人設定可照常編輯。</p>':''}<div class="form-grid">${field('title','歌名',s.title||'','text','required')}${s.songId?'':'<div class="full" id="song-catalog-candidates"></div><input type="hidden" name="catalogCandidateFamily" value="">'}${field('artist','歌手（多位以／分隔）',s.artist||'','text','required')}${field('version','版本（原版可留空）',s.version||'','text','maxlength="120"')}${nativeSelect('cat','語言',languages,s.cat||languages[0])}${select('artistType','歌手分類',types,s.artistType||types[0])}${field('creditCost','扣歌首數（半首填 0.5）',s.creditCost??1,'number','min="0.5" step="0.5" required')}<div class="full song-short-options" ${Number(s.creditCost??1)===0.5?'':'hidden'}><div class="form-grid">${nativeSelect('shortMode','半首演唱方式',[['repeat','唱兩次，扣 1 首'],['pair','搭配另一半首，合扣 1 首'],['both','玩家可選唱兩次或搭配']],s.shortMode||'repeat')}<div class="full"><p>允許搭配的半首歌曲（可搜尋）</p><input type="search" data-pair-filter placeholder="搜尋搭配歌曲"><div class="pair-options">${state.songs.filter(x=>x.songId!==s.songId&&Number(x.creditCost)===0.5).map(x=>check('pairSongIds',songLabel(x),(s.pairSongIds||[]).includes(x.songId)).replace('name="pairSongIds"',`name="pairSongIds" value="${h(x.songId)}"`)).join('')}</div></div></div></div>${field('plays','完成次數（手動修正）',s.songId?plays(s):0,'number','min="0"')}${field('murmur','💬 '+hostName()+'碎碎念（約 20 字）',s.murmur||'','text','maxlength="40"')}${field('hostNote','📝 主播註記（只有主播看得到，被點時會提醒；例：升3KEY）',s.hostNote||'','text','maxlength="60"')}${check('new','新練歌曲',isNewPracticeSong(s))}<div class="full chips song-tag-options">${songTagVocabulary().map(t=>check('tags',t,newPracticeSongTags(s).includes(t)).replace('name="tags"',`name="tags" value="${h(t)}"`)).join('')}</div>${field('customTags','自訂標籤（逗號分開）')}${s.songId?'<p class="muted full">歌詞與私人註記請在歌曲列表按「歌詞／註記」單獨編輯。</p>':area('lyrics','歌詞（選填）','')}</div>`,async(f,form)=>{
  const payload={...formData(f),songId:s.songId,new:f.has('new'),pairSongIds:f.getAll('pairSongIds'),tags:[...f.getAll('tags'),...list(f.get('customTags'))]};
  if(!s.songId&&!payload.tags.some(t=>t&&t!==NEW_PRACTICE_TAG))throw Error('請至少選 1 個標籤（可勾選或自己輸入）');
  if(!s.songId&&!payload.catalogCandidateFamily){
   const found=form.querySelectorAll('[data-add-variant]');
   const normalize=value=>String(value||'').normalize('NFKC').trim().toLocaleLowerCase();
   const sameSong=[...found].some(button=>
    normalize(button.dataset.catalogTitle)===normalize(payload.title)
    &&normalize(button.dataset.catalogArtist)===normalize(payload.artist));
   if(sameSong&&!confirm('共同曲庫已有同歌名、同歌手的歌曲。另建會新增一筆待審歌。確定要另建嗎？\n取消後可按候選旁的「加入我的歌本」。'))throw Error('請選既有共同版本，或確認另建待審歌曲');
  }
  const beforeIds=proxyDraft?new Set(state.songs.map(x=>x.songId)):null;
  await dispatch('song',payload);if(payload.new&&!(s.songId&&isNewPracticeSong(s)))Promise.resolve().then(()=>broadcasts.suggest('📢 '+hostName()+'學會新歌啦！《'+payload.title+'》已經上架，快來點歌吧 🎤'));toast(s.songId?'歌曲已儲存，標籤與碎碎念已更新':payload.catalogCandidateFamily?'已送審：主播指定同一首、不同版本':'新歌曲已加入歌本並送審');
  if(typeof onSaved==='function')try{await onSaved(payload);}catch(e){toast(e.message);}
  if(proxyDraft&&!s.songId){const added=state.songs.find(x=>!beforeIds.has(x.songId));proxyDraft.created=true;setTimeout(()=>{const draft=proxyDraft;proxyDraft=null;queueAdd.open({draft,songId:added?.songId||''});},0);}
 });
 const form=$('#modal-form'),tags=form?.querySelector('.song-tag-options');if(tags){const details=document.createElement('details');details.className='full song-tags';details.innerHTML='<summary>標籤（已選 '+newPracticeSongTags(s).length+' 個）</summary>';tags.replaceWith(details);details.append(tags);const refreshTagCount=()=>{const n=tags.querySelectorAll('input[type=checkbox]:checked').length,sum=details.querySelector('summary');if(sum)sum.textContent='標籤（已選 '+n+' 個）';};tags.addEventListener('change',refreshTagCount);}
 form?.addEventListener('change',e=>{syncSinglePracticeForm(form,e.target);if(e.target.name==='creditCost'){const options=form.querySelector('.song-short-options');if(options)options.hidden=Number(e.target.value)!==0.5;}});form?.addEventListener('input',e=>{if(!e.isComposing&&e.target.name==='customTags')syncSinglePracticeForm(form,e.target);if(e.target.name==='creditCost'){const options=form.querySelector('.song-short-options');if(options)options.hidden=Number(e.target.value)!==0.5;}});
 if(form){form.classList.add('ns-form','pa-slim');const grid=form.querySelector('.form-grid');const lab=n=>form.querySelector('[name='+n+']')?.closest('label');
  ['title','artist','customTags'].forEach(n=>lab(n)?.classList.add('full'));
  const tagBox=form.querySelector('details.song-tags');if(tagBox){tagBox.classList.add('ns-box');tagBox.open=true;const ct=lab('customTags');if(ct)tagBox.append(ct);}
  const nw=lab('new');if(nw){nw.classList.add('ns-switch');lab('artistType')?.after(nw);}}
 if(form){const more=document.createElement('details');more.className='full ns-more';more.innerHTML='<summary>更多設定<small class="ns-more-hint">：設定首數．碎碎念．主播註記．歌詞</small></summary><div class="form-grid"></div>';const box=more.firstElementChild.nextElementSibling;const pick=n=>form.querySelector('[name='+n+']')?.closest('label');const first=pick('creditCost');if(first){first.before(more);for(const el of [pick('creditCost'),form.querySelector('.song-short-options'),pick('plays'),pick('murmur'),pick('hostNote'),pick('lyrics')])if(el)box.append(el);if(Number(s.creditCost??1)!==1||s.murmur||s.hostNote)more.open=true;}}
 if(s.songId){form.querySelector('[name=title]').closest('label').insertAdjacentHTML('afterend',catalogSongEditStatus(s));}
 else installSongAutocomplete();
 if(form)installArtistMemory(form);
}
function editCrown(id){const pricing=roomPricing(state),n=pricing.names,tiers=[...pricing.tiers].reverse(),c=state.crowns.find(c=>c.id===id)||{},tier=tiers.find(t=>t.name===c.tier)||tiers[0];if(!tier)return modal('👑 冠歌管理','<p class="notice">這個廳還沒有設定冠歌卡。請總裁到管理中心的「價目設定」新增卡別。</p>');
 // Extra fees follow the hall's billing mode: 雙費 both, 單費 one, 無雙費 none.
 const extra=pricing.mode==='none'?[]:pricing.mode==='single'?[pricing.singleFee]:['hall','host'],opening=t=>pricing.mode==='single'?t[pricing.singleFee]:t.host;
 modal('👑 冠歌管理',`<div class="form-grid">${select('playerId','冠歌主人',playerOptions(c.playerId),c.playerId)}${select('songId','歌曲',state.songs.map(s=>[s.songId,songLabel(s)]),c.songId)}${select('tier','卡別',tiers.map(t=>t.name),tier.name)}${field('fee','辦卡給'+h(n.singer),c.fee??tier.fee,'number','min="0"')}${field('price','其他玩家現點（給'+h(n.singer)+'）',c.price??tier.price,'number','min="0"')}${extra.length?field('double',pricing.mode==='single'?'辦卡單費（給'+h(n[pricing.singleFee])+'）':'辦卡雙費（每人）',c.double??opening(tier),'number','min="0"'):''}${field('months','期限月數（0＝永久）',c.months??tier.months,'number','min="0"')}${area('note','備註',c.note||'')}</div>${c.activatedAt?`<div class="notice">生效：${time(c.activatedAt)}<br>到期：${c.expiresAt?time(c.expiresAt):'永久'}</div>`:`<div class="notice">先存為待確認；${extra.length?(extra.length+1)+' 筆款項':'款項'}齊了，再勾選生效。</div>${check('singerPaid','已收到辦卡給'+h(n.singer)+'費用')}${extra.includes('hall')?check('bandPaid','已收到'+h(n.hall)+'費用'):''}${extra.includes('host')?check('hostPaid','已收到'+h(n.host)+'費用'):''}${check('activate','確認現在生效，從現在開始計算期限')}`}${c.id?button('刪除冠歌','deleteCrown',c.id,'tiny danger'):''}`,async f=>dispatch('crown',{...formData(f),...(extra.length?{}:{double:0}),id:c.id,activate:f.has('activate'),singerPaid:f.has('singerPaid'),bandPaid:extra.includes('hall')?f.has('bandPaid'):true,hostPaid:extra.includes('host')?f.has('hostPaid'):true}));$('#dialog select[name=tier]').onchange=e=>{const t=tiers.find(t=>t.name===e.target.value);if(!t)return;for(const k of ['fee','price','months'])$('#dialog [name='+k+']').value=t[k];const d=$('#dialog [name=double]');if(d)d.value=opening(t);};}
async function sniffVideo(file){try{const t=file.type;if(t==='video/mp4'||t==='video/webm')return t;const h=new Uint8Array(await file.slice(0,12).arrayBuffer()),tx=Array.from(h.subarray(4,12),c=>String.fromCharCode(c)).join('');if(h[0]===26&&h[1]===69&&h[2]===223&&h[3]===163)return 'video/webm';if(tx.startsWith('ftyp')&&!tx.endsWith('qt  '))return 'video/mp4';}catch{}return '';}
async function decodeImage(file){try{return await createImageBitmap(file);}catch{}const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();return img;}catch{throw new Error('這張圖片格式讀不出來，請改用 JPG／PNG（或在手機截圖後再選）');}finally{URL.revokeObjectURL(url);}}
async function compress(file,max=1400){if(!file)throw new Error('請選圖片');if(file.type&&!file.type.startsWith('image/'))throw new Error('這不是圖片檔，請選 JPG／PNG／HEIC 等照片');const bitmap=await decodeImage(file),canvas=document.createElement('canvas'),ratio=Math.min(1,max/Math.max(bitmap.width,bitmap.height));canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();const LIMIT=3600000;let out=canvas.toDataURL('image/webp',.82);if(!out.startsWith('data:image/webp')||out.length>LIMIT){const png=canvas.toDataURL('image/png');out=!out.startsWith('data:image/webp')&&png.length<=LIMIT?png:out;}for(let n=0;out.length>LIMIT&&n<6;n++){if(!out.startsWith('data:image/webp')||n>1){out=canvas.toDataURL('image/jpeg',Math.max(.5,.86-n*.08));}if(out.length>LIMIT){const w=Math.round(canvas.width*.8),h=Math.round(canvas.height*.8),c2=document.createElement('canvas');c2.width=w;c2.height=h;c2.getContext('2d').drawImage(canvas,0,0,w,h);canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(c2,0,0);out=canvas.toDataURL('image/webp',.8);}}if(out.length>LIMIT)throw new Error('圖片太大，請先縮小再上傳');return out.split(',')[1];}
function editCard(id){const c=state.cards.find(c=>c.id===id)||{},fields=cardDisplay(c);modal('🖼️ 卡片管理',`${field('file','上傳照片／影片（影片最多 20 MB）','','file','accept="image/*,video/mp4,video/webm"')}${select('playerId','綁定玩家（選填）',[['','不綁定'],...playerOptions(c.playerId).slice(1)],c.playerId)}${area('description','簡述',c.description||'')}${field('startsAt','開始時間',dateInput(c.startsAt||clock()),'datetime-local','required')}${field('expiresAt','到期時間（留空永久）',dateInput(c.expiresAt),'datetime-local')}<fieldset><legend>前台顯示欄位</legend>${Object.entries(CARD_FIELDS).map(([key,label])=>check('show.'+key,label,fields[key])).join('')}</fieldset>`,async f=>{let url=c.url,thumbnail=c.thumbnail,mediaType=c.mediaType||'image';const file=f.get('file');if(file?.size){if(demo)throw Error('卡片上傳需連接正式後台');const vmime=await sniffVideo(file);if(vmime){if(file.size>20*1024*1024)throw Error('影片最多 20 MB');const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('影片讀取失敗'));reader.readAsDataURL(file);});url=(await api({op:'uploadVideo',video:encoded,mime:vmime})).url;thumbnail=url;mediaType='video';}else if(file.type.startsWith('video/')||/\.(mov|m4v|avi|mkv|hevc)$/i.test(file.name||'')){throw Error('這支影片格式不支援（iPhone 錄影常見的 .mov 不行），請轉成 MP4 或 WebM、20 MB 內再上傳')}else{url=(await api({op:'upload',image:await compress(file),mime:'image/webp'})).url;thumbnail=(await api({op:'upload',image:await compress(file,480),mime:'image/webp'})).url;mediaType='image';}}await dispatch('card',{id:c.id,url,thumbnail,mediaType,displayFields:Object.fromEntries(Object.keys(CARD_FIELDS).map(k=>[k,f.has('show.'+k)])),playerId:f.get('playerId'),description:f.get('description'),startsAt:isoInput(f.get('startsAt')),expiresAt:isoInput(f.get('expiresAt'))});});}
function editWish(id){const w=state.wishes.find(w=>w.id===id);modal('處理許願',`<h3>${h(w.title)}－${h(w.artist)}</h3>${select('status','狀態',['收到','考慮中','學習中','已學會','暫不學'],w.status)}${check('addSong','選「已學會」時，同時加入曲庫（已有同歌則連動）',!w.songId)}`,async f=>{await dispatch('wishAdmin',{id,status:f.get('status'),addSong:f.get('status')==='已學會'&&f.has('addSong')});if(f.get('status')==='已學會'&&w.status!=='已學會')Promise.resolve().then(()=>broadcasts.suggest('📢 '+hostName()+'學會新歌啦！《'+w.title+'》已經上架，快來點歌吧 🎤'));});}
function editVenue(){const settings=venuePolicySettings(state.settings);modal('📻 電台設定',check('radio_enabled','啟用電台',settings.radio_enabled)+nativeSelect('current_space','目前場域',[['shengma','聲瑪'],['radio','電台']],settings.current_space)+'<p class="muted">啟用後可在待播頁切換場域。電台與聲瑪共用歌本及每小時提歌額度，存歌池分開；既有待播與演唱保留原場域。</p>',async f=>dispatch('settings',{radio_enabled:f.has('radio_enabled'),current_space:f.has('radio_enabled')?f.get('current_space'):'shengma'}));const enabled=$('#dialog [name=radio_enabled]'),current=$('#dialog [name=current_space]');const update=()=>{current.disabled=!enabled.checked;};enabled.addEventListener('change',update);update();}
function editSettings(){const s=state.settings,hall=!!state.hallPricing;modal('⚙️ 設定',`<div class="form-grid">${field('opening','開廳時間',s.opening)}${field('hourlyLimit','每小時提歌上限',s.hourlyLimit,'number','min="0"')}${field('audition','試音價格',s.audition,'number')}${hall?'':field('livePrice','一般現點給歌手',s.livePrice,'number')+field('liveDouble','點歌雙費（一般／冠歌共用）',s.liveDouble,'number')+field('crownDouble','辦卡雙費（每人）',s.crownDouble,'number')}${check('radio_enabled','啟用電台（與聲瑪共用歌本及提歌額度）',s.radio_enabled===true)}${area('manual','📖 說明書（支援換行、Emoji）',s.manual)}</div>`,async f=>dispatch('settings',{...formData(f),radio_enabled:f.has('radio_enabled')}));}
function editPrices(kind){const rows=state.settings[kind];modal(kind==='tiers'?'冠歌卡別價格':'存歌方案',rows.map((p,i)=>`<h3>${h(p.name)}</h3><div class="form-grid">${field('name'+i,'名稱',p.name)}${Object.keys(p).filter(k=>k!=='name').map(k=>field(k+i,({fee:'給歌手',price:'其他玩家現點',months:'期限月數（0永久）',amount:'首數',double:'雙費'})[k],p[k],'number','min="0"')).join('')}</div>`).join(''),async f=>dispatch('settings',{[kind]:rows.map((p,i)=>Object.fromEntries(Object.keys(p).map(k=>[k,k==='name'?f.get(k+i):Number(f.get(k+i))])))}));}
function importDialog(kind){importKind=kind;importPick={};modal('批量匯入',`<div class="notice">${kind==='players'?'主要名稱｜平台ID｜其他ID｜曾用名稱｜存歌｜密碼｜備註｜平台認證':kind==='songs'?'歌名｜歌手｜語言｜歌手類型｜標籤｜新練｜主播碎碎念':'歌曲｜歌手｜冠歌主人｜卡別｜生效時間｜備註'}<br>一行一筆。先檢查，再匯入。冠歌匯入一律待確認。</div><textarea id="import-text" aria-label="匯入資料" rows="8"></textarea><div class="actions">${button('檢查資料','previewImport','','primary')}</div><div id="import-preview"></div>`);}
document.addEventListener('change',e=>{if(e.target.matches?.('[data-import-mode],[data-import-version],[data-import-version-text]')){const key=e.target.dataset.importMode||e.target.dataset.importVersion||e.target.dataset.importVersionText,cur=importPick[key]||{mode:'catalog',version:''};if(e.target.matches('[data-import-mode]'))importPick[key]={mode:e.target.value,version:e.target.value==='new'?cur.version:''};else if(e.target.matches('[data-import-version]'))importPick[key]={mode:'new',version:e.target.value==='其他'?'其他':e.target.value};else importPick[key]={mode:'new',version:e.target.value.trim()||'其他'};preview().then(installImportReportButtons);return;}});
let importPick={};
const IMPORT_VERSIONS=['翻唱','DJ版','現場版','伴奏版','其他'];
const importKey=(title,artist)=>String(title??'').trim().toLowerCase()+'|'+String(artist??'').trim().toLowerCase();
function importTextWithVersions(raw){if(importKind!=='songs')return raw;const header=['主要名稱','歌名','歌曲'];return raw.split(/\r?\n/).map((line,n)=>{if(!line.trim())return line;const cells=line.split(/[｜|\t]/).map(x=>x.trim());if(n===0&&header.includes(cells[0]))return line;const pick=importPick[importKey(cells[0],cells[1])];if(pick?.mode!=='new'||!pick.version)return line;while(cells.length<7)cells.push('');cells[7]=pick.version;return cells.slice(0,8).join('｜');}).join('\n');}
function importHitHtml(r,i,m){if(!m?.total)return '<small>共同曲庫沒有相似的歌；匯入後會送審，通過後加入共同曲庫。</small>';const key=importKey(r.data.title,r.data.artist),pick=importPick[key]||{mode:'catalog',version:''},mode=pick.mode==='new'?'new':'catalog',one=m.matches.length===1,label=v=>h([v.title,v.artist,v.versionLabel||'原版'].join(' · '));const chosen=pick.version&&!IMPORT_VERSIONS.includes(pick.version)?pick.version:'';return `<div class="import-hit" data-import-hit="${i}"><b class="import-hit-title">共同曲庫已有</b>${one?`<small>${label(m.matches[0])}</small>`:`<label>請選曲庫版本<select data-import-variant="${i}">${m.matches.map(v=>`<option value="${h(v.variantId)}">${h([v.title,v.artist,v.versionLabel||'原版',v.language].join(' · '))}</option>`).join('')}</select></label>`}<label class="check-row"><input type="radio" name="import-mode-${i}" data-import-mode="${h(key)}" value="catalog" ${mode==='catalog'?'checked':''}> 改用共同曲庫這首（推薦，免審核）</label><label class="check-row"><input type="radio" name="import-mode-${i}" data-import-mode="${h(key)}" value="new" ${mode==='new'?'checked':''}> 這是不同版本，我要另外新增</label>${mode==='new'?`<label>這首的版本<select data-import-version="${h(key)}"><option value="">請選版本</option>${IMPORT_VERSIONS.map(v=>`<option ${(v==='其他'?chosen:pick.version===v)?'selected':''} value="${v}">${v}</option>`).join('')}</select></label>${pick.version==='其他'||chosen?`<label>版本名稱<input data-import-version-text="${h(key)}" maxlength="60" value="${h(chosen)}" placeholder="例如：吉他版"></label>`:''}<small class="muted">原版＝原唱；翻唱＝別人唱的同一首；DJ版＝混音／舞曲改編；現場版＝演唱會或直播錄音。選好後會自動填入「版本」。</small>${pick.version?'':'<small class="error">請先選版本，否則會當成重複歌曲。</small>'}`:''}</div>`;}
function importVariantFor(i){const row=importRows[i],m=row?.catalogMatches;if(!m?.matches?.length)return '';if((importPick[importKey(row.data.title,row.data.artist)]?.mode)==='new')return '';return m.matches.length===1?m.matches[0].variantId:$('#dialog [data-import-variant="'+i+'"]')?.value||'';}
async function preview(){importText=importTextWithVersions($('#import-text').value);importRows=previewImport(state,importKind,importText);if(importKind==='songs'&&!demo&&!draft){const rows=importRows.filter(r=>!r.error).map(r=>({line:r.line,title:r.data.title,artist:r.data.artist,cat:r.data.cat}));for(let i=0;i<rows.length;i+=100){const matches=await api({op:'catalogImportMatches',rows:rows.slice(i,i+100),management:true});for(const m of matches||[]){const r=importRows.find(x=>x.line===m.line);if(r)r.catalogMatches=m;}}}$('#import-preview').innerHTML=`<div class="notice">${importKind==='songs'?'系統已先比對共同曲庫：曲庫已有的歌建議直接用曲庫版本（免審核）；若是不同版本，請改選「另外新增」並選版本。':'更新玩家時保留原存歌餘額；數量異動請用存歌紀錄。'}</div>${importRows.map((r,i)=>{const m=r.catalogMatches,one=m?.total===1&&m.matches?.length===1&&(!r.data.cat||m.matches[0].language===r.data.cat);return `<div class="song import-review-row"><div class="info"><b>第 ${r.line} 筆 · ${h(r.data.name||r.data.title||song(r.data.songId)?.title||'冠歌')}</b><small class="${r.error?'error':''}">${h(r.error||(r.match?'疑似重複，請選更新或跳過':'可新增'))}</small>${importKind==='songs'&&!r.error?importHitHtml(r,i,m):''}</div><select data-import-row="${i}" aria-label="第 ${r.line} 筆處理">${r.error?'<option value="skip">跳過錯誤</option>':r.match?'<option value="skip">跳過</option><option value="update">更新</option>':'<option value="add">新增</option><option value="skip">跳過</option>'}</select></div>`;}).join('')}${button('確認匯入','applyImport','','primary')}`;}
async function executeImport(){const choices=importRows.map((_,i)=>$('#dialog [data-import-row="'+i+'"]').value),beforeIds=new Set(state.songs.map(s=>s.songId));let linked=0,linkError='';if(demo||draft){if(draft){if(!draft.journal)throw Error('舊草稿請先下載備份，再重新建立');const recorded=recordRoomDraftImport(full,draft.journal,importKind,importText,choices,{role:'admin'},clock());full=recorded.state;draft.journal=recorded.journal;}else full=applyImport(full,importKind,importRows,choices,{role:'admin'},clock(),streamerSlug);if(draft){draft.state=full;put('draft',draft);}else put('demo',full);state=publicView(full,actor(),clock(),streamerSlug);}else{const r=await api({op:'import',revision:state.revision,kind:importKind,text:importText,choices});state={...state,...r.state};if(importKind==='songs'){const selections=importRows.flatMap((row,i)=>{if(choices[i]==='skip')return [];const variantId=importVariantFor(i);if(!variantId)return [];const target=choices[i]==='update'?row.match:state.songs.find(s=>!beforeIds.has(s.songId)&&s.title===row.data.title&&s.artist===row.data.artist);return target?[{songId:target.songId,variantId,title:row.data.title,artist:row.data.artist}]:[];});if(selections.length)try{for(let i=0;i<selections.length;i+=100){const result=await api({op:'catalogImportLink',selections:selections.slice(i,i+100),management:true});linked+=Number(result.linked)||0;}await refresh(true);}catch(err){linkError=err.message;}}}$('#dialog').close();render();toast(linkError?'歌曲已匯入；部分共同關聯未完成，請在編輯歌曲補綁：'+linkError:'已匯入，並綁定 '+linked+' 首共同歌曲');}
function backup(data=state,name='backup'){if(demo&&location.origin==='http://127.0.0.1:4173')fetch('/__backup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}).catch(()=>{});const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download=`papa-party-${name}-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function migrate(){if(demo)return toast('預覽不讀正式資料');migrationPreview=await api({op:'migrate'});backup(migrationPreview.backup,'v1-before-migration');modal('舊資料移轉核對',`<p>舊資料備份已下載。請先保存。</p><div class="notice">${Object.entries(migrationPreview.counts).map(([k,v])=>`${h(k)}：${v}`).join('<br>')}</div><details><summary>待核對 ${migrationPreview.issues.length} 項</summary><div class="notice warning">${migrationPreview.issues.map(h).join('<br>')}</div></details>${button('保留舊資料，建立 V2','confirmMigration','','primary')}`);}

document.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id;try{switch(a){
case 'noticeTargetLogin':if(pendingNoticeTarget?.section==='admin')await adminLogin();else await loginDialog();break;
case 'noticeTargetDismiss':noticeLanding=null;syncPageLocation();render();break;
case 'appInstallHelp':showAppInstall();break;
case 'appInstallPrompt':await promptAppInstall();break;
case 'songUntagged':songUntaggedOnly=!songUntaggedOnly;pages.songs=1;roomSearch.generation++;renderSongResults();break;case 'songCatalogStatus':songCatalogStatusFilter=id;for(const control of document.querySelectorAll('[data-act=songCatalogStatus]')){const active=control.dataset.id===id;control.classList.toggle('active',active);control.setAttribute('aria-pressed',String(active));}pages.songs=1;roomSearch.generation++;renderSongResults();break;
case 'practiceMode':if(!newPracticeView.open||!newPracticeView.management||!isAdmin()||!['current','add'].includes(id))break;newPracticeView.mode=id;newPracticeView.selected.clear();newPracticeView.cache.clear();await loadNewPractice(0);break;case 'practiceSearch':if(!newPracticeView.open||!newPracticeView.management||!isAdmin()||newPracticeView.mode!=='add'||!$('#practice-query'))break;newPracticeView.q=$('#practice-query').value;await loadNewPractice(0);break;case 'practiceSelectPage':selectNewPracticePage();break;case 'practiceClear':newPracticeView.selected.clear();renderNewPractice();break;case 'practiceSet':await setSelectedNewPractice(newPracticeView.mode==='add');break;
case 'favoriteSelectPage':for(const row of songFavorites.state().rows){selectedFavorites.add(row.songId);selectedFavoriteRows.set(row.songId,row);}$('#favorites-panel').innerHTML=favoritesPanelHtml();break;case 'favoriteClear':selectedFavorites.clear();selectedFavoriteRows.clear();$('#favorites-panel').innerHTML=favoritesPanelHtml();break;case 'favoritesRemove':await removeSelectedFavorites();break;case 'favoritesRequest':await requestSelectedFavorites(id);break;case 'playersSelectPage':for(const row of playerManagement.state().rows)selectedPlayers.add(row.playerId);$('#player-management').innerHTML=playerManagementPanel();break;case 'playersClear':selectedPlayers.clear();$('#player-management').innerHTML=playerManagementPanel();break;case 'playersArchiveBatch':await archiveSelectedPlayers();break;case 'crossStreamers':await openCrossStreamers();break;case 'crossSelectPage':for(const row of crossView.rows)if(row.status!=='paused')crossView.selected.set(row.streamerId,row);renderCrossStreamers();break;case 'crossClear':crossView.selected.clear();renderCrossStreamers();break;case 'crossRequest':await openCrossRequest(id);break;case 'crossSummaryPage':await loadCrossSummary(crossView.page+Number(id));break;case 'crossSongSearch':await loadCrossSongs(id,false,0);break;case 'crossSongPage':await loadCrossSongs(id,false,Number(b.dataset.page));break;case 'crossSongDraw':await loadCrossSongs(id,true,0);break;case 'crossSongChoose':chooseCrossSong(id,b.dataset.song);break;
case 'catalogMembership':switchCatalogMembership(catalogView,id);catalogView.loaded=false;render();break;case 'sharedMembership':switchCatalogMembership(sharedBrowse,id);await loadSharedBrowse(sharedBrowse.page);break;
case 'archiveStreamer':{if(!isSuperAdmin())throw Error('僅限 PA Party總裁');const row=state.streamers.find(r=>r.id===id);if(!row)throw Error('主播已異動');if(row.active===false){toast('主播入口已停用，原資料保留');break;}if(confirm('停用主播「'+row.display_name+'」的開放入口？歌本、存歌、歷史均保留，可重新啟用。')){await dispatch('streamer',streamerWriteData(row,{active:false}));$('#dialog').close();toast('主播入口已移除，原資料保留');}break;}
case 'catalogProposalPage':await showLyricProposals(id,Number(b.dataset.offset)||0);break;
case 'pickEntity':{const box=b.closest('.entity-picker'),kind=box.dataset.entityKind,record=kind==='playerId'?state.players.find(p=>p.playerId===id):song(id);box.querySelector('[type=hidden]').value=id;box.querySelector('[data-entity-query]').value=kind==='playerId'?record.name+' · '+(record.ids.join('、')||'無平台 ID'):songLabel(record);box.querySelector('.entity-results').innerHTML='';break;}
case 'enterSpace':{const chosen=entryChoices.find(space=>space.id===id);if(!chosen)throw Error('請重新選擇空間');await enterSpace(chosen);break;}
case 'nativePlayerPrepare':await openNativePlayerProvision(id);break;
case 'nativePlayerBatchPrepare':await openNativePlayerProvision(id,{batch:true});break;
case 'nativePlayerBatchPreview':nativePlayerProvisioner.previewBatch($('#native-player-import')?.value||'');break;
case 'nativePlayerBatchRow':nativePlayerProvisioner.chooseBatchRow(Number(id));break;
case 'nativePlayerBatchBind':nativePlayerProvisioner.bindBatchAccount(id);break;
case 'nativePlayerSearch':nativePlayerProvisioner.setQuery($('#native-player-query')?.value||'');await nativePlayerProvisioner.load();break;
case 'nativePlayerRetry':await nativePlayerProvisioner.load({force:true});break;
case 'nativePlayerPage':nativePlayerProvisioner.setPage(nativePlayerProvisioner.state().page+Number(id));await nativePlayerProvisioner.load();break;
case 'nativePlayerSelect':nativePlayerProvisioner.selectAccount(id);break;
case 'switchSpace':await openSpaceEntry({list:true});break;case 'entryPage':await openSpaceEntry({list:true,offset:Math.max(0,entryOffset+Number(id)*50)});break;
case 'publicShare':await openPublicShare();break;
case 'publicLinkSettings':if(demo||draft)throw Error('專屬網址設定請在正式同步模式使用');await publicLinkSettings.open();break;
case 'publicHallSettings':if(demo||draft||!isSuperAdmin())throw Error('請先以總裁身分登入');await publicLinkSettings.open({kind:'hall'});break;
case 'entryHallLink':case 'entryStreamerLink':{const space=entryChoices.find(row=>row.id===id);if(!space||admin?.role!=='super_admin'||entryIdentity?.accountId!==admin.accountId)throw Error('空間管理權限尚未確認');await publicLinkSettings.open({kind:a==='entryHallLink'?'hall':'streamer',spaceId:space.id,streamerId:space.streamerId});break;}
case 'editHome':editHome();break;
case 'themeStudio':await openThemeDesigner();break;
case 'themePlans':await openThemePlans();break;
case 'close':$('#dialog').close();break;
case 'home':case 'book':case 'common-book':case 'center':case 'gallery':await go(a);break;
case 'commonBookPage':await loadCommonBook(commonBook.page+Number(id));break;case 'commonStreamer':commonBookDestination(id);break;case 'commonRequest':await commonBookRequest(b.dataset.slug,id,b.dataset.kind);break;
case 'login':await loginDialog();break;case 'nativePlayerAdd':nativePlayerAdd();break;case 'nativePlayerLogin':nativePlayerLogin(id);break;case 'nativePlayerRemove':await nativePlayerRemove(id);break;case 'chooseLogin':await chooseLogin(id);break;
case 'logout':if(session?.device){if(!deviceLogin)throw Error('請使用原本登入裝置登出');await deviceLogin.logout(session);}else if(!demo)await api({op:'logout'});session=null;put('player',null);await go('home');break;
case 'platformOpen':await openPlatformManagement();break;
case 'admin':await openStreamerAdmin();break;
case 'changeManagerPassword':changeManagerPassword();break;
case 'adminLogout':if(admin?.device){if(!deviceLogin)throw Error('請使用原本登入裝置登出');await deviceLogin.logout(admin);}else if(!demo)await api({op:'logout'});admin=null;draft=null;put('admin',null);await go('home');break;
 case 'playersMode':playerManagement.setMode(id);render();break;case 'playersSearch':{const mode=playerManagement.state().mode;playerInputs[mode]=$('#player-query').value;if(localPlayerManagement()){pages['players-'+mode]=1;render();}else{playerManagement.search(playerInputs[mode]);loadPlayerManagement();}break;}case 'playersPage':{const view=playerManagement.state();playerManagement.setPage(Math.max(0,view.page+Number(id)));loadPlayerManagement();break;}case 'playersRetry':loadPlayerManagement(true);break;case 'playerArchives':await openPlayerArchives();break;case 'playerArchivesSearch':archivedPlayers.search($('#player-archive-query').value);await archivedPlayers.load();break;case 'playerArchivesPage':archivedPlayers.setPage(Math.max(0,archivedPlayers.state().page+Number(id)));await archivedPlayers.load();break;case 'playerArchivesRetry':await archivedPlayers.load({force:true});break;case 'playerArchive':await changePlayerArchived(id,true);break;case 'playerRestore':await changePlayerArchived(id,false);break;case 'adminTab':tab=id;put('adminTab',tab);selectedPlayer=null;pages={};adminQuery='';syncPageLocation(true);render();break;
case 'activityRefresh':await activityPage.refresh();break;case 'activityPrevious':await activityPage.previous();break;case 'activityNext':await activityPage.next();break;case 'activityJump':await activityPage.jump(Number($('#activity-page')?.value));break;case 'medalRanking':medalRanking=id;await loadMedalCollection();break;case 'medalPublicJump':if(medalPublicSelection){const input=$('#medal-public-page');await showMedalPlayer(medalPublicSelection.playerKey,null,Math.max(0,Math.min(Number(input.max)-1,Math.floor(Number(input.value)||1)-1)));}break;case 'medalView':medalMode=id;medalOther=false;medalQuery='';medalCollectionGeneration++;if(id==='mine')await achievementPanel.load();else await loadMedalCollection();break;case 'medalOtherRooms':medalOther=true;await loadMedalCollection();break;case 'medalOwnRoom':await showOwnMedalRoom(id);break;case 'medalSearch':medalQuery=$('#medal-search').value;await loadMedalCollection();break;case 'medalPage':await loadMedalCollection(Number(id));break;case 'medalJump':{const input=$('#medal-page');await loadMedalCollection(Math.max(0,Math.min(Number(input.max)-1,Math.floor(Number(input.value)||1)-1)));break;}case 'medalPlayer':await showMedalPlayer(id,medalMode==='room'?(medalRoom||state.currentStreamer?.id):null);break;case 'medalPublicRoom':await showMedalPlayer(id,b.dataset.room);break;case 'medalPlayerRooms':await showMedalPlayer(id,null,Number(b.dataset.page)||0);break;case 'favoriteAudiencePage':if(favoriteAudienceDialog)await openFavoriteAudience(favoriteAudienceDialog.songId,Number(id));break;case 'favoriteAudienceJump':if(favoriteAudienceDialog){const input=$('#favorite-audience-page');await openFavoriteAudience(favoriteAudienceDialog.songId,Math.max(0,Math.min(Number(input.max)-1,Math.floor(Number(input.value)||1)-1)));}break;case 'achievementRetry':await achievementPanel.load(true);break;case 'ledgerFilter':ledgerFilter=['in','out'].includes(id)?id:'all';pages.ledger=1;render();break;
case 'historyView':historyView=id==='ledger'?'ledger':'all';pages['history-all']=1;pages.ledger=1;render();break;
case 'subtab':subtab=id;pages={};if(id==='queue')historyView='all';syncPageLocation(true);render();if(subtab==='favorites')loadFavorites(true);break;
case 'jumpPage':jumpPage(document.querySelector('[data-page-key="'+id+'"]'));break;
case 'page':pages[id]=(pages[id]||1)+Number(b.dataset.step);render();break;
case 'mineTab':mineTab=id;loadFavorites();paintMineCard();loadVisibleFavoriteFlags();break;case 'mineAll':if(id==='log'){subtab='queue';historyView='all';}else{subtab='favorites';loveTab=id==='fav'?'fav':'often';}await go('center');scrollTo(0,0);loadFavorites(true);break;case 'loveTab':loveTab=id==='fav'?'fav':'often';favoritePicking=false;elsewhere.open=false;listeningView.page=0;render();loadFavorites(true);break;case 'favoritePick':favoritePicking=!favoritePicking;if(!favoritePicking){selectedFavorites.clear();selectedFavoriteRows.clear();}render();break;case 'elseMore':elsewhere.open=!elsewhere.open;paintElsewhere();break;case 'recordView':if(['ledger','in','out'].includes(id)){historyView='ledger';ledgerFilter=id==='ledger'?'all':id;}else historyView=id==='songs'?'songs':'all';pages['history-all']=1;pages.ledger=1;render();break;case 'ownQueuePick':ownQueueView.picking=!ownQueueView.picking;if(!ownQueueView.picking)ownQueue.clear();renderOwnQueue();break;case 'ownQueueAll':ownQueueView.all=!ownQueueView.all;renderOwnQueue();break;case 'myFavorites':loveTab='fav';subtab='favorites';await go('center');loadFavorites(true);break;case 'favoritesPage':{const view=songFavorites.state();songFavorites.setPage(Math.max(0,view.page+Number(id)));loadFavorites();break;}case 'favoritesRetry':loadFavorites(true);break;case 'favoriteSet':{const on=b.dataset.favorite==='true',sid=id;await setSongFavorite(id,on);if(on)for(const el of document.querySelectorAll('[data-act=favoriteSet]'))if(el.dataset.id===sid){el.classList.remove('fav-burst');void el.offsetWidth;el.classList.add('fav-burst');setTimeout(()=>el.classList.remove('fav-burst'),900);}break;}case 'myLedger':subtab='ledger';await go('center');break;
case 'request':await requestSong(id,b.dataset.kind,b.dataset.self==='true');break;
case 'requestCrown':{const c=state.crowns.find(c=>c.id===id);if(!c)return;if(!c.songId||!isActive(c,clock())){modal('👑 '+(song(c.songId)?.title||c.title||'冠歌'),'<p>'+h(c.tier)+' · 其他玩家現點每首：'+h(liveFeeText(requestFees(state,c,'__other__',1)))+'</p><div class="notice">這首冠歌的歌曲綁定與生效資料還在核對中，確認後就能從這裡點歌 ♡</div>');}else await requestSong(c.songId,'saved');break;}
case 'tutorialCenter':tutorials.open();break;case 'whatsNew':whatsNew.open();break;
case 'crownHelp':crownHelp();break;case 'prices':prices();break;case 'wish':wish();break;
case 'photoPrev':photoIndex--;$('#photo-carousel').innerHTML=photoCarousel();syncPhotoCarousel(true);break;
case 'photoNext':photoIndex++;$('#photo-carousel').innerHTML=photoCarousel();syncPhotoCarousel(true);break;
case 'galleryFilter':galleryFilter=id;render();break;
case 'fate':{if(fateDraw?.rolling)break;globalThis.__drawPrefetch?.();const category=$('#fate-category').value;if(category!==fateCategory){fateSeen=[];fateId=null;}fateCategory=category;const result=drawSong(state.songs,category,fateSeen,fateId,Math.random,[...(globalThis.__drawAvoid||[]),...(state.queue||[]).filter(q=>q&&q.songId&&Date.parse(q.at||q.createdAt||q.created_at||0)>=Date.now()-1209600000).map(q=>q.songId)],globalThis.__drawBlock||[]),chosen=result.song;if(!chosen)return toast('這個標籤暫時沒有歌曲 ♡');fateId=chosen.songId;fateSeen=result.seen;rollFate();break;}
case 'listeningPage':{const view=listeningView;view.page+=Number(id);await loadListeningPage(view.playerId,view.management,view.page);break;}case 'listeningRetry':await loadListeningPage(listeningView.playerId,listeningView.management,listeningView.page,20,true);break;case 'newPractice':await openNewPractice(false);break;case 'newPracticeManage':await openNewPractice(true);break;case 'newPracticePage':await loadNewPractice(newPracticeView.page+Number(id));break;case 'newPracticeRetry':await loadNewPractice(newPracticeView.page,true);break;case 'newPracticeMove':await moveNewPractice(id,b.dataset.target,b.dataset.position);break;case 'proxyDraw':globalThis.__drawPrefetch?.();queueAdd.roll();break;case 'proxyNewSong':await openProxyNewSong();break;case 'newSong':await editSong();break;case 'songLink':await openSharedBrowse(null,id);break;case 'catalogReportSong':reportCatalogSong(id);break;case 'songVisibilityMode':if(['visible','hidden'].includes(id)&&isAdmin()){songVisibilityFilter=id;selectedSongs.clear();pages.songs=1;roomSearch.generation++;clearTimeout(roomSearch.timer);render();}break;case 'commonRankPeriod':commonRank.period=id;renderCommonBook();void loadCommonRank();break;case 'hideMgrOpen':hideMgrOpen();break;case 'hideMgrMode':hideMgr.mode=id;hideMgr.q='';hideMgr.sel.clear();hideMgrRefresh();break;case 'hideMgrAll':{const q=hideMgr.q.trim(),rows=hideMgrSongs().filter(s=>s.hidden&&(!q||matchesSong(s,q)));if(hideMgr.sel.size===rows.length)hideMgr.sel.clear();else rows.forEach(s=>hideMgr.sel.add(s.songId));hideMgrRefresh();break;}case 'hideMgrRestore':await hideMgrRestore();break;case 'hideMgrToggle':await hideMgrToggle(id);break;case 'songHide':{const current=song(id);if(current){await dispatch('song',{...current,hidden:!current.hidden,plays:plays(current)});toast(current.hidden?'已恢復顯示':'已隱藏，玩家不會看到這首歌');}break;}case 'songOtherSingers':await showOtherSingers(id);break;case 'status':await dispatch('settings',{status:id});break;case 'venue':await dispatch('settings',{current_space:id});pages.ledger=1;render();break;
case 'streamerAccounts':await streamerAccounts();break;case 'streamerCredentials':await streamerCredentials(id);break;case 'onBehalf':onBehalf();break;case 'quotaHold':await setQuotaHold(id);break;case 'editStreamer':editStreamer(id);break;case 'switchStreamer':switchStreamer(id);break;case 'queueMode':queueHistory=id==='history';selectedQueue.clear();pages.queue=1;syncPageLocation(true);render();break;case 'selectQueue':state.queue.filter(q=>queueHistory?!['pending','waiting'].includes(q.status):['pending','waiting'].includes(q.status)).forEach(q=>selectedQueue.add(q.id));render();break;case 'clearQueueSelection':selectedQueue.clear();render();break;case 'deleteSelectedQueue':if(selectedQueue.size&&confirm(queueHistory?'封存選取的 '+selectedQueue.size+' 筆歷史？只整理顯示，不會回補額度，也不會更動演唱或存歌帳。':'取消選取的 '+selectedQueue.size+' 首歌曲？依各首原額度來源恢復，取消紀錄保留。')){const ids=[...selectedQueue];await dispatch(queueHistory?'queueBulkArchive':'queueBulkDelete',{ids});selectedQueue.clear();if(!queueHistory)showCancelResult(ids);}break;
case 'queueKind':changeQueueKindDialog(id);break;case 'queueLink':linkQueueDialog([id]);break;case 'linkSelectedQueue':linkQueueDialog([...selectedQueue]);break;case 'queueVoid':voidQueueDialog(id);break;
case 'queueCall':{const q=state.queue.find(x=>x.id===id);await dispatch('queue',{id,operation:'call'});toast('📣 已呼叫 '+playerName(q?.playerId));break;}
case 'queueOp':{const op=b.dataset.op,q=state.queue.find(q=>q.id===id);if(['approve','acknowledge'].includes(op)){prepareQueue(id,op);break;}if(op==='complete'){completeQueue(id);break;}if(['approve','store','cancel'].includes(op)){modal(({approve:'確認收到禮物',complete:'完成演唱',store:'未唱轉存歌',cancel:'取消歌曲'})[op],'<h3>'+h(q.title)+'</h3>'+field('effective_at','實際發生時間',dateInput(q.recordedAt||clock()),'datetime-local','required')+'<p class="muted">'+h(op==='cancel'?queueRemovalHint(q):op==='store'?'未唱的首數轉回玩家存歌，保留原點歌與轉存紀錄。':op==='complete'?'依此時間記錄完成演唱；提歌會扣除保留的存歌。':'依此時間確認收到禮物，加入待播。')+'</p>',async f=>{await dispatch('queue',{id,operation:op,effective_at:isoInput(f.get('effective_at'))});if(op==='cancel')showCancelResult(id);});}else if(op==='archive'&&confirm('封存這筆歷史？只整理顯示，不會回補額度，也不會更動演唱或存歌帳。'))await dispatch('queue',{id,operation:'archive'});break;}
case 'queueNote':{const q=state.queue.find(q=>q.id===id);if(q)modal('💬 玩家留言','<p class="queue-note-full">'+h(q.requestNote||'')+'</p><div class="actions dialog-actions"><button class="primary" type="button" data-act="close">關閉</button></div>');break;}case 'cancelOwn':{const q=state.queue.find(q=>q.id===id);modal('取消歌曲','<p>取消《'+h(q.title)+'》？</p><p class="muted">'+h(queueRemovalHint(q))+'</p>',async()=>{await dispatch('cancelOwn',{id});showCancelResult(id);});break;}
case 'ownQueuePage':await loadOwnQueue(ownQueue.snapshot().page+Number(id));break;
case 'ownQueueRefresh':await loadOwnQueue(ownQueue.snapshot().page,true);break;
case 'ownQueueSelectPage':ownQueue.selectPage();break;
case 'ownQueueClear':ownQueue.clear();break;
case 'ownQueueCancel':await cancelOwnQueue(id?[ownQueue.snapshot().rows.find(row=>row.id===id)].filter(Boolean):[...ownQueue.snapshot().selected.values()]);break;
case 'ownQueueReplace':await openOwnReplacement(id);break;
case 'ownReplaceSearch':await searchOwnReplacement(0);break;
case 'ownReplacePage':await searchOwnReplacement((ownReplacement?.page||0)+Number(id));break;
case 'ownReplaceChoose':await chooseOwnReplacement(id);break;
case 'recordTime':recordTime(b.dataset.table,id);break;
 case 'queueLyrics':await queueLyrics(id);break;case 'editQueue':editQueue(id);break;case 'allocate':{const f=b.dataset.newLedger?new FormData($('#modal-form')):null;allocateDialog(id,f?Object.fromEntries(f):{});break;}
case 'allocationRow':addAllocationRow();break;
case 'removeAllocationRow':b.closest('.allocation-row').remove();updateAllocationRemaining();break;

case 'move':await dispatch('queue',{id,operation:'move',direction:Number(b.dataset.step)});break;
case 'stage':prepareQueue(id,'stage');break;
case 'editExtraQuota':editExtraQuota(id);break;case 'editPlayer':editPlayer(id);break;case 'playerDetail':selectedPlayer=id;subtab='overview';syncPageLocation(true);await refresh(true);break;case 'backPlayers':selectedPlayer=null;syncPageLocation(true);render();break;
case 'self':{const p=me();modal('我的名稱與密碼',field('name','顯示名稱',p.name)+field('currentPassword','目前密碼','','password')+field('password','新密碼（留空不修改）','','password'),async f=>{const data={name:f.get('name')};if(f.get('password'))Object.assign(data,{password:f.get('password'),currentPassword:f.get('currentPassword')});await dispatch('self',data);});break;}
case 'addLedger':addLedger(id);break;case 'editLedger':addLedger(null,state.ledger.find(l=>l.id===id));break;
case 'deleteLedger':{const l=state.ledger.find(l=>l.id===id);if(confirm('撤銷這筆存歌的有效帳務？原始紀錄及回補關聯會保留，已使用或保留的額度不可直接撤銷。'))await dispatch('ledger',{id,playerId:l.playerId,remove:true});break;}
case 'plan':{const plans=roomPricing(state).plans,p=plans[+id];if(!p)break;$('#dialog [name=amount]').value=p.units;
 // 備註也不重複寫首數；自己打的備註不蓋掉，只換掉之前自動帶的。
 const note=$('#dialog [name=note]');if(['','手動存歌',...plans.map(x=>x.name)].includes(note.value.trim()))note.value=planExtra(p)?p.name:'手動存歌';
 const g=$('#dialog [name=gold]');if(g){g.checked=Number(p.units)===10;g.dataset.asked=Number(p.units)===10?'1':'';}break;}
case 'editMurmur':{const chosen=song(id);modal('💬 '+hostName()+'碎碎念 · '+chosen.title,field('murmur','這首歌的小吐槽（約20字）',chosen.murmur||'','text','maxlength="40"'),async f=>{await dispatch('song',{...chosen,murmur:f.get('murmur')});toast('碎碎念已更新');});break;}
case 'selectFilteredSongs':(bookSearchResult()?.rows||filteredSongs()).forEach(s=>selectedSongs.add(s.songId));renderSongResults();break;
case 'clearSongSelection':selectedSongs.clear();renderSongResults();break;
case 'bulkEditSongs':await bulkEditSongs();break;case 'deleteSelectedSongs':await deleteSelectedSongs();break;
case 'undoSongBatch':await undoSongBatch();break;
 case 'editSong':await editSong(id);break;case 'streamerLyrics':await editStreamerLyrics(id);break;case 'deleteSong':if(confirm('刪除這首歌曲？既有點歌歷史會保留。'))await dispatch('song',{songId:id,remove:true});break;
 case 'catalogBrowse':await openSharedBrowse();break;case 'catalogLinkFromBrowse':await linkFromSharedBrowse(id);break;case 'catalogReport':reportCatalogIssue(id);break;case 'catalogBrowsePage':await loadSharedBrowse(id==='first'?0:id==='last'?Math.max(0,Math.ceil(sharedBrowse.total/(sharedBrowse.pageSize||20))-1):sharedBrowse.page+Number(id));break;
 case 'relationSelectPage':selectRelationRows(catalogView.items.flatMap(f=>f.variants||[]));render();break;case 'relationUnselectPage':for(const v of catalogView.items.flatMap(f=>f.variants||[])){const vid=String(v.variantId||v.id);catalogView.versionSelected.delete(vid);catalogView.versionRows.delete(vid);}render();break;case 'relationClear':catalogView.versionSelected.clear();catalogView.versionRows.clear();render();break;case 'relationAdd':await addRelationSongs();break;case 'songTagManage':{const d=$('#tag-management');if(d){d.open=true;d.scrollIntoView({block:'center',behavior:'smooth'});}break;}case 'relationAddOne':{let row=null;for(const f of catalogView.items)for(const v of f.variants||[])if(String(v.id)===String(id)){row=v;row.title=row.title||f.title;}if(row&&!row.alreadyAdded)catalogAddDialog([row],{},async({tagsById})=>{await quickAddVariant(id,row,tagsById);catalogView.versionSelected?.delete(String(id));render();});break;}case 'catalogAddOne':{const row=sharedBrowse.items.find(x=>String(x.variantId||x.id)===String(id));if(row&&!row.alreadyAdded)catalogAddDialog([row],{},async({tagsById})=>{await quickAddVariant(id,row,tagsById);sharedBrowse.selected.delete(String(id));sharedBrowse.selectedRows.delete(String(id));renderSharedBrowse();});break;}case 'catalogBatchAdd':await addSharedSongs();break;case 'catalogChooseTarget':await chooseCatalogTarget(id,b.dataset.mode);break;case 'catalogSuggestionTarget':await chooseCatalogSuggestion(id,b.dataset.mode);break;
 case 'catalogSection':if(isSuperAdmin()||['approved','issues'].includes(id))switchCatalogTab(id);break;
 case 'catalogPage':catalogView.page=Math.max(0,Math.min(Math.max(0,Math.ceil(catalogView.total/(catalogView.pageSize||20))-1),id==='last'?999999:id==='first'?0:catalogView.page+Number(id)));catalogView.loaded=false;render();break;
 case 'catalogDirectMatch':stageCatalogDirectMatch(id,b.dataset.variant);break;case 'catalogPagePreview':previewCatalogPage();break;case 'catalogPageChoice':if(!catalogPageBusy){catalogPageChoices.set(id,b.dataset.choice);render();}break;case 'catalogLater':for(const row of catalogView.groups.find(g=>g.id===id)?.rows||[])catalogPageChoices.set(row.id,'later');render();break;case 'catalogGroupLink':{const group=catalogView.groups.find(g=>g.id===id);const ids=[...catalogView.selected].filter(x=>catalogView.selectedRows.get(x)?.groupId===group?.id);if(!ids.length)toast('請勾選要關聯的來源');else await openSharedBrowse(ids);break;}case 'catalogGroupDecision':await selectedGroupDecision(id,b.dataset.decision);break;case 'catalogCandidateEdit':await editCandidate(id);break;case 'catalogGroupMore':await loadMoreGroup(id);break;case 'catalogLyricProposals':await showLyricProposals(id);break;case 'catalogReviewGroupVersion':await selectedGroupDecision(id,'different_versions');break;case 'catalogVersionSource':{const row=catalogView.selectedRows.get(id)||catalogView.items.find(r=>String(r.id)===id);if(!row)return;catalogView.selected.clear();catalogView.selectedRows.clear();catalogView.selectedSources.clear();catalogView.selectedVariants.clear();selectCatalogRows([row]);$('#dialog').close();await openSharedBrowse([id]);break;}case 'catalogReviewGroupReject':{const rows=await loadCandidateGroup(id);selectCatalogRows(rows);await catalogReviewAction('reject',rows.map(r=>r.id));break;}case 'catalogSelectPage':selectCatalogRows(catalogView.items);render();break;case 'catalogSelectAll':await selectAllCatalog();break;case 'catalogClear':catalogView.selected.clear();catalogView.selectedRows.clear();catalogView.selectedSources.clear();catalogView.selectedVariants.clear();render();break;case 'catalogReviewSame':await confirmSameCatalog(id);break;case 'relationRoomsPage':await relationRoomsPage(id,Number(b.dataset.offset)||0);break;case 'relationMove':moveRelation(id,b.dataset.variant,b.dataset.streamer,b.dataset.source);break;case 'catalogIssueStatus':if(isSuperAdmin()){await api({op:'catalogIssueStatus',issueId:id,status:b.dataset.status,management:true});catalogView.loaded=false;await loadCatalogReview();}break;case 'relationSplit':case 'relationUnlink':case 'relationEdit':case 'relationDelete':case 'relationRooms':await relationAction(a,id);break;case 'catalogConfirmed':await openSharedBrowse();break;case 'catalogSharedAll':await selectAllShared();break;case 'catalogSharedPage':for(const row of sharedBrowse.items){const id=String(row.variantId||row.id);if(!row.alreadyAdded||isSuperAdmin()&&!sharedBrowse.addMode){sharedBrowse.selected.add(id);sharedBrowse.selectedRows.set(id,row);}}renderSharedBrowse();break;case 'catalogSameVersions':await mergeSameVersions();break;case 'catalogRestore':{const row=sharedBrowse.items.find(r=>String(r.variantId||r.id)===id);if(!row)return;if(confirm('重新啟用《'+row.title+'》共同歌曲？')){await api({op:'catalogGovernance',action:'update_variant',variantIds:[id],metadata:{active:true},expectedVersions:catalogVersions([row]),management:true});await loadSharedBrowse(0);}break;}case 'catalogInactive':sharedBrowse.inactive=!sharedBrowse.inactive;sharedBrowse.selected.clear();sharedBrowse.selectedRows.clear();await loadSharedBrowse(0);break;case 'catalogDeactivate':await deactivateSharedSongs();break;case 'catalogReviewAction':await catalogReviewAction(id);break;case 'catalogReviewLink':await openSharedBrowse([...catalogView.selected]);break;
 case 'catalogIssueOpen':await openCatalogIssueTarget(id);break;case 'catalogMetadata':await editCatalogMetadata(id);break;case 'catalogMerge':await mergeCatalogFamilies();break;case 'catalogSplit':await splitCatalogVariant();break;case 'catalogLyricRestore':restoreSharedLyric(id,Number(b.dataset.revision));break;
 case 'catalogTemplateAdd':editCatalogTemplate(id);break;case 'catalogTemplateEdit':editCatalogTemplate(b.dataset.kind,id);break;
 case 'catalogSharedLyrics':await editSharedLyrics(id);break;case 'catalogLyricHistory':await showSharedLyricHistory(id,Number(b.dataset.page)||0);break;
 case 'languageFilterSettings':await editLanguageFilters();break;
 case 'catalogScan':await scanCatalogCandidates();break;
 case 'roomSearchPage':{const view=isAdmin()?'songs':'book';await loadRoomSongSearch(view,filters.q,filters.tags,(roomSearch[view]?.page||0)+Number(id));break;}
case 'songPoster':openSongPoster();break;case 'songPosterAll':openSongPoster(true);break;case 'songPosterBack':openSongPoster(posterLastAll);break;case 'songPosterSettings':songPosterSettings();break;case 'clearFilters':filters={q:'',tags:[],language:''};render();break;
case 'deleteTag':if(confirm('刪除標籤「'+id+'」並從歌曲移除？'))await dispatch('tag',{tag:id,remove:true});break;
case 'addTag':modal('新增標籤',field('tag','標籤名稱'),async f=>dispatch('tag',{tag:f.get('tag')}));break;
case 'editCrown':editCrown(id);break;case 'deleteCrown':if(confirm('刪除冠歌？')){await dispatch('crown',{id,remove:true});$('#dialog').close();}break;
case 'cardMedia':{const c=state.cards.find(c=>c.id===id);if(c)modal(c.description||'查看卡片',c.mediaType==='video'?'<video '+(route==='home'&&$('#photo-carousel')?'data-home-card-video="1" ':'')+'class="card-full-media" controls playsinline preload="none" src="'+h(c.url)+'"></video>':'<img class="card-full-media" src="'+h(c.url)+'" alt="'+h(c.description||'卡片')+'">');break;}case 'cardMove':await dispatch('card',{id,operation:'move',direction:Number(b.dataset.direction)});break;case 'editCard':editCard(id);break;case 'deleteCard':if(confirm('刪除這張照片卡片？'))await dispatch('card',{id,remove:true});break;
case 'editWish':editWish(id);break;case 'wishStatus':await setWishStatus(id,b.dataset.status);break;case 'wishReply':replyWish(id);break;case 'wishGold':goldWish(id);break;case 'wishTab':wishTab=id;wishTabChosen=true;pages.wishes=1;render();break;case 'wishFilter':wishFilter=id;pages.wishes=1;render();break;case 'ledgerKind':adminLedgerFilter=id==='gold'?'gold':'all';pages.ledger=1;render();break;case 'wishChat':await chat.open();break;case 'myWishes':subtab='wishes';await go('center');break;case 'relationPractice':{const rows=[...(catalogView.versionRows||new Map()).values()].filter(r=>!r.alreadyAdded).map(r=>({variantId:String(r.variantId||r.id),title:r.title,artist:r.artist,lang:r.language||'華語',suggestedTags:Array.isArray(r.suggestedTags)?r.suggestedTags:[]}));if(await practiceZone.addMany(rows)){catalogView.versionSelected.clear();catalogView.versionRows.clear();render();}break;}case 'catalogPractice':{const rows=[...(sharedBrowse.selectedRows||new Map()).values()].filter(r=>!r.alreadyAdded).map(r=>({variantId:String(r.variantId||r.id),title:r.title,artist:r.artist,lang:r.language||'華語',suggestedTags:Array.isArray(r.suggestedTags)?r.suggestedTags:[]}));if(await practiceZone.addMany(rows)){sharedBrowse.selected.clear();sharedBrowse.selectedRows.clear();render();}break;}case 'pzFromCatalog':{const r=sharedBrowse.items.find(x=>String(x.variantId||x.id)===id);if(r)practiceZone.addFromCatalog({variantId:id,title:r.title,artist:r.artist,lang:r.language||'華語',suggestedTags:Array.isArray(r.suggestedTags)?r.suggestedTags:[]});break;}case 'deleteWish':{const w=state.wishes.find(w=>w.id===id);if(w&&confirm('刪除這筆許願？刪除後無法復原。'))await dispatch('wishAdmin',{id,remove:true});break;}case 'editVenue':editVenue();break;case 'editSettings':editSettings();break;case 'editPlans':editPrices('plans');break;case 'editTiers':editPrices('tiers');break;
case 'import':importDialog(id);break;case 'previewImport':await preview();installImportReportButtons();break;case 'catalogImportReport':reportImportCandidate(Number(id));break;case 'selectAllImportMatches':document.querySelectorAll('[data-import-link]').forEach(x=>x.checked=true);break;case 'applyImport':await executeImport();invalidateCatalogTabs();break;
case 'backup':backup(draft?.state||full||(await api({op:'backup'})).backup);break;
case 'draft':if(!draft){if(demo){const source=structuredClone(full||state);draft={state:source,journal:createRoomDraft(source,streamerSlug),baseRevision:source.revision};}else draft=(await api({op:'draftStart'})).draft;full=draft.state;put('draft',draft);state=publicView(full,actor(),clock(),streamerSlug);appliedReadScope=syncReadIdentity();render();}break;
case 'leaveDraft':if(confirm('離開草稿？已存的草稿備份仍保留。')){backup(draft.state,'draft');draft=null;put('draft',null);await refresh(true);}break;
case 'publish':if(!draft)return;if(!draft.journal)throw Error('舊草稿請先下載備份，再重新建立');if(!confirm('將草稿同步到正式資料？若正式資料已有更新，會停止以免覆蓋。'))return;backup(draft.state,'before-publish');if(!demo){const r=await api({op:'publish',revision:draft.baseRevision,baseRevision:draft.baseRevision,journal:draft.journal});state={...state,...r.state};}else{full=draft.state;put('demo',full);}draft=null;put('draft',null);await refresh(true);toast('正式同步成功 ♡');break;
case 'migrate':await migrate();break;
case 'confirmMigration':if(confirm('已保存備份並接受待核對項目，建立 V2 資料？')){state=(await api({op:'migrate',confirm:true,revision:migrationPreview?.baseRevision,sourceHash:migrationPreview?.sourceHash})).state;$('#dialog').close();render();}break;

}}catch(err){if($('#dialog').open&&$('#dialog-error'))$('#dialog-error').textContent=err.message;else toast(err.message);}});
let querySequence=0;
const composingInputs=new WeakSet();
document.addEventListener('compositionstart',e=>{composingInputs.add(e.target);if(e.target.id==='login-query')querySequence++;});
document.addEventListener('compositionend',e=>{composingInputs.delete(e.target);updateSearch(e.target);});
document.addEventListener('input',e=>{if(!e.isComposing&&!composingInputs.has(e.target))updateSearch(e.target);});
async function updateSearch(input){const id=input.id;try{
 if(input.matches('[data-entity-query]')){const box=input.closest('.entity-picker');box.querySelector('[type=hidden]').value='';showEntityResults(box);}
 if(id==='login-query'){const seq=++querySequence,q=input.value;if(!demo&&q.trim()){await new Promise(r=>setTimeout(r,350));if(seq!==querySequence)return;}const rows=demo?playerSearch(full,q,true).slice(0,20):q.trim()?(await api({op:'search',query:q})).players:[];if(seq!==querySequence||!$('#login-results'))return;$('#login-results').innerHTML=q?rows.map(p=>`<div class="song"><div class="info"><b>${h(p.name)}</b><small>${h(p.ids.join('、'))}</small></div>${button('登入','chooseLogin',p.playerId)}</div>`).join('')||blank('找不到玩家'):'';}
  if(id==='home-search'){const q=input.value;roomSearch.generation++;clearTimeout(roomSearch.timer);$('#home-results').innerHTML=q?blank('搜尋中…'):homeSearchIdle();if(q)roomSearch.timer=setTimeout(()=>loadRoomSongSearch('home',q,[],0),350);}
  if(input.matches('[data-tag-search]')){for(const label of document.querySelectorAll('.search-tags label'))label.hidden=!label.textContent.toLocaleLowerCase().includes(input.value.toLocaleLowerCase());}
 if(id==='song-q'){filters.q=input.value;pages[isAdmin()?'songs':'book']=1;roomSearch.generation++;clearTimeout(roomSearch.timer);renderSongResults();if(filters.q.trim())roomSearch.timer=setTimeout(()=>loadRoomSongSearch(isAdmin()?'songs':'book',filters.q,filters.tags,0),350);}
 if(id==='player-query'){const mode=playerManagement.state().mode;playerInputs[mode]=input.value;if(localPlayerManagement()){adminQuery=input.value;pages['players-'+mode]=1;$('#player-results').innerHTML=playerResults(mode);}}
 if(id==='ledger-query'){ledgerQuery=input.value;pages.ledger=1;const holder=document.createElement('div');holder.innerHTML=ledgerRows(null,true);$('#ledger-results').replaceWith(holder.querySelector('#ledger-results'));}
 if(id==='stats-day'){
  const target=$('#stats-result'),day=input.value,scope=syncReadIdentity();target.innerHTML=blank('讀取帳務摘要…');
  try{const value=demo||draft&&isAdmin()?stats(state,day+'T'+String(accountingRollover(state)).padStart(2,'0')+':00:00+08:00'):(await api({op:'accountingSummary',day,management:true})).summary;
   if(scope===syncReadIdentity()&&input.isConnected&&input.value===day&&$('#stats-result')===target)target.innerHTML=statsHtml(value);
  }catch(error){if(scope===syncReadIdentity()&&input.isConnected&&input.value===day&&$('#stats-result')===target)target.innerHTML=blank('帳務摘要尚未確認：'+error.message);}
 }
}catch(err){toast(err.message);}}
// 12.11-DICE.2 骰子同步：向後端拿「這位主播 14 天內點過／唱過＋任何人 3 天內骰過」的歌，骰到的也回報給後端。
let drawAvoidAt=0,drawAvoidRoom='';
async function refreshDrawAvoid(){const room=state?.currentStreamer?.id;if(!room||demo)return;if(room===drawAvoidRoom&&Date.now()-drawAvoidAt<20000)return;try{const r=await api({op:'drawAvoid',room});if(Array.isArray(r?.avoid)){globalThis.__drawAvoid=r.avoid;globalThis.__drawBlock=Array.isArray(r.block)?r.block:[];drawAvoidAt=Date.now();drawAvoidRoom=room;}}catch{}}
// 骰子按下去要馬上有結果：避開清單在首頁、新增待播打開時就先抓好（20 秒內不重抓），按鈕不用等網路。
globalThis.__drawPrefetch=()=>{refreshDrawAvoid().catch(()=>{});};
globalThis.__drawRecord=id=>{const room=state?.currentStreamer?.id;if(!room||demo||!id)return;globalThis.__drawAvoid=[...(globalThis.__drawAvoid||[]),id];return api({op:'drawAvoid',room,record:String(id)}).catch(()=>null);};
async function start(){const requestedPage=route;if(demo){const catalog=await (await fetch('src/catalog.json')).json();full=get('demo')||migrateLegacy({songs:catalog,users:[],queue:[],crowns:[]});if(full.schemaVersion<3){put('before-v3',full);seedPreviewCrowns(full);full=upgradePlatform(full);}put('demo',full);}if(route==='admin'&&!admin)route='home';const incoming=new URL(location.href),songId=incoming.searchParams.get('commonRequest'),kind=incoming.searchParams.get('commonKind');if(songId&&songId.length<=200&&['saved','live'].includes(kind)){pendingCommonRequest={songId,kind};incoming.searchParams.delete('commonRequest');incoming.searchParams.delete('commonKind');history.replaceState(null,'',incoming.href);}try{
// The portal selects a login form only; membership and permissions stay server-verified.
const portalMode=incoming.searchParams.get('portalLogin');
if(!demo&&['player','admin'].includes(portalMode)){
 incoming.searchParams.delete('portalLogin');history.replaceState(history.state,'',incoming.href);
 route=portalMode==='admin'?'admin':'home';
 if(portalMode==='admin'?!admin:!session){
  // A selected room must load its scoped directory before opening login.
  // The global entry placeholder contains only the seeded papa descriptor.
  if(entryPending)showSpaceEntry();else {route='home';await refresh(true);}
  if(portalMode==='admin')await adminLogin();else await loginDialog();return;
 }
}
if(managementPage()&&(admin||session)){render();return;}if(entryPending&&!await openSpaceEntry())return;seedSongsCache();await refresh(true);if((admin||session)&&!demo)void managementEntry.load();if(route==='common-book')await loadCommonBook(0);if(typeof publicRouteContext!=='undefined'&&publicRouteContext){if(requestedPage==='admin'&&!admin)await adminLogin();else if(requestedPage==='center'&&!session)await loginDialog();}if(pendingCommonRequest){if(session){const item=pendingCommonRequest;pendingCommonRequest=null;await requestSong(item.songId,item.kind);}else await loginDialog();}}catch(e){header();$('#app').innerHTML=card('連線還沒準備好',`<p>${h(e.message)}</p><p class="muted">管理員完成 V2 部署設定後即可使用。現有正式資料沒有被改動。</p>${button('主播後台','admin')}`,true);}}
let lastHour=hourKey(clock());setInterval(()=>{const nextHour=hourKey(clock());if(!entryPending&&!document.hidden&&nextHour!==lastHour){lastHour=nextHour;refresh(true).catch(()=>{});}if($('#hour'))$('#hour').innerHTML=hour();},1000);
// Existing low-frequency revision recovery remains until every business write
// has a room invalidation. Editing delays DOM replacement, not version checks.
setInterval(()=>{if(entryPending||document.hidden||demo||draft)return;refresh().catch(()=>{});try{syncOwnBar();}catch{}},30000);
let lastForegroundCheck=0;
function resumeLiveState(reason){if(document.hidden||navigator.onLine===false){syncRecovery.resume();return;}if(Date.now()-lastForegroundCheck<1000){syncRecovery.resume();return;}lastForegroundCheck=Date.now();syncRecovery.invalidate(reason);}
document.addEventListener('visibilitychange',()=>{syncPhotoCarousel();resumeLiveState('foreground');});
window.addEventListener('focus',()=>resumeLiveState('foreground'));
window.addEventListener('online',()=>resumeLiveState('online'));
window.addEventListener('offline',()=>syncRecovery.resume());
document.addEventListener('focusout',()=>queueMicrotask(()=>syncRecovery.flushRender()));
document.addEventListener('play',e=>{if(e.target.tagName==='VIDEO'){e.target.dataset.cardPlaying='1';if(homeCardVideo(e.target)){photoCarouselVideos.add(e.target);syncPhotoCarousel();}}},true);
for(const event of ['pause','ended'])document.addEventListener(event,e=>{if(e.target.tagName==='VIDEO'){
 if(event==='ended'||e.target.ended||!photoCarouselVideos.has(e.target)||!homeCardVideo(e.target)){delete e.target.dataset.cardPlaying;photoCarouselVideos.delete(e.target);}
 syncPhotoCarousel();queueMicrotask(()=>syncRecovery.flushRender());
}},true);
for(const event of ['emptied','error'])document.addEventListener(event,e=>{if(homeCardVideo(e.target)||photoCarouselVideos.has(e.target)){delete e.target.dataset.cardPlaying;photoCarouselVideos.delete(e.target);syncPhotoCarousel();queueMicrotask(()=>syncRecovery.flushRender());}},true);
document.addEventListener('close',()=>queueMicrotask(()=>{syncPhotoCarousel();syncRecovery.flushRender();syncRecovery.resume();}),true);
syncPhotoCarousel();
for(const event of ['popstate','hashchange'])window.addEventListener(event,()=>restorePageLocation().catch(e=>toast(e.message)));

// Row tags sit at the top right; the player's note gets its own line under the date.
function queueSourceShort(q){if(!q.selfProvided||q.kind==='self')return '';return ['draw','cross_draw','proxy_draw','streamer_draw'].includes(q.source)?'🎲(不計熱門/常聽)':'自帶(不計熱門/常聽)';}
function queueTags(q){const tags=[queueSourceShort(q),q.quota_carried===true?'已過檔':'',q.archived_at?'已封存':'',q.performance_duplicate_of?'僅保留紀錄':'',q.test?'測試':'',q.quota_exempt?'同時段現點':''].filter(Boolean);return tags.length?'<small class="queue-tags">'+tags.map(h).join(' · ')+'</small>':'';}
function queueNoteLine(q){const note=String(q.requestNote||'').trim();if(!note)return '';const chars=[...note];return '<small class="queue-note-line" aria-label="玩家留言" title="'+h(note)+'"><span class="queue-note-text">💬：'+(chars.length>10?h(chars.slice(0,10).join(''))+'…':h(note))+'</span>'+(chars.length>10?button('展開','queueNote',q.id,'tiny queue-note-open'):'')+'</small>';}
// 主播註記：歌本裡這首歌的私人備註（玩家看不到），待播列多一行、按收到前先提醒。
function queueHostNotes(q){const ids=q.items?.length?q.items.map(i=>i.songId):[q.songId];return [...new Set(ids)].map(id=>state.songs.find(x=>x.songId===id)).filter(x=>x&&String(x.hostNote||'').trim()).map(x=>({title:x.title,note:String(x.hostNote).trim()}));}
function queueHostNoteLine(q){const notes=queueHostNotes(q);if(!notes.length)return '';const text=notes.map(n=>notes.length>1?n.title+'：'+n.note:n.note).join('；');return '<small class="queue-note-line queue-host-note" aria-label="主播註記" title="'+h(text)+'"><span class="queue-note-text">📝：'+h(text)+'</span></small>';}
function queueRemovalHint(q){if(q.kind==='saved')return '這首尚未演唱；取消後恢復保留的 '+creditText(q.creditCost??1)+' 首存歌與提歌名額，完成演唱前不扣存歌。';if(q.allocation_model==='reservation-v1')return '這首尚未演唱；取消後恢復分配保留的 '+creditText(q.creditCost??1)+' 首存歌，原始收歌與取消紀錄保留。';if(q.allocation_id)return '這首尚未演唱；取消後依原預扣分配回補 '+creditText(q.creditCost??1)+' 首存歌，保留回補與取消紀錄。';return '這首未使用歌單額度，取消後無額度變動。';}
const creditText=n=>{const v=Number(n);return Number.isFinite(v)?String(Math.round(v*2)/2):'0';};
function cancelSourceText(r){const pool=venueName(r.storage_pool||'shengma');if(r.kind==='saved-reservation'){const quota=[r.quota_common>0?'每小時名額 '+creditText(r.quota_common)+' 首':'',r.quota_personal>0?'專屬提歌權 '+creditText(r.quota_personal)+' 首':''].filter(Boolean).join('、');return pool+'存歌（提歌保留'+(quota?'；'+quota:'')+'）';}if(r.kind==='allocation-reservation')return pool+'存歌（收歌分配保留）';if(r.kind==='allocation-return')return pool+'存歌（預扣分配回補）';return '';}
function cancelRecoveryMark(q){const r=cancelRecovery(state,q);if(!r)return '';return r.state==='restored'?' <small class="cancel-recovery restored">✓ 已恢復</small>':r.state==='none'?' <small class="cancel-recovery none">無額度變動</small>':' <small class="cancel-recovery review" title="'+h(r.reason||'')+'">回補待核對</small>';}
function cancelRecoveryDetail(q){const r=cancelRecovery(state,q);if(!r)return '';const text=r.state==='restored'?'已恢復 '+creditText(r.credits)+' 首 · 來源：'+cancelSourceText(r):r.state==='none'?'未使用可回補額度，無額度變動':'回補待核對'+(r.reason?'：'+r.reason:'')+'，未自動補回';return '<small class="queue-cancel-detail cancel-'+h(r.state)+'">'+h(text)+'</small>';}
function showCancelResult(ids){const list=(Array.isArray(ids)?ids:[ids]).map(id=>state.queue.find(q=>q.id===id)).filter(q=>q?.status==='cancelled');if(!list.length){toast('已送出取消，請查看最新待播');return;}const rows=list.map(q=>({q,r:cancelRecovery(state,q)})),restored=rows.filter(x=>x.r?.state==='restored'),total=restored.reduce((n,x)=>n+Number(x.r.credits),0);
 const one=rows.length===1?rows[0]:null,st=one?.q.cancel_settlement,balanceLine=one&&one.r?.state==='restored'&&Number.isFinite(Number(st?.available_before))&&Number.isFinite(Number(st?.available_after))?'<p>'+(isAdmin()?'玩家':'')+'可用歌單：'+creditText(st.available_before)+' → '+creditText(st.available_after)+' 首</p>':'';
 const headline=restored.length?'<p><b>已成功補回 '+creditText(total)+' 首歌單額度</b></p>':rows.every(x=>x.r?.state==='none')?'<p>這'+(rows.length>1?'些':'首')+'歌曲未使用可回補額度，無額度變動。</p>':'<p>額度回補待核對，系統未自動補回。</p>';
 modal('✅ 歌曲已取消',(one?'<p>《'+h(one.q.title)+'》已從待播歌單移除。</p>':'<p>已取消 '+rows.length+' 首歌曲。</p>')+headline+balanceLine+(rows.length>1?'<div class="own-queue-review">'+rows.map(x=>'<p>《'+h(x.q.title)+'》 · '+h(x.r?.state==='restored'?'已恢復 '+creditText(x.r.credits)+' 首':x.r?.state==='none'?'無額度變動':'回補待核對')+'</p>').join('')+'</div>':'')+'<div class="actions dialog-actions"><button class="primary" type="button" data-act="close">確認</button></div>');}
function completeQueue(id){
 const q=state.queue.find(row=>row.id===id);if(!q||q.status!=='waiting')throw Error('待播已異動，請重新確認');
 modal('完成演唱','<h3>'+h(q.title)+'</h3>'+field('effective_at','實際完成時間',dateInput(q.recordedAt||clock()),'datetime-local','required')+'<div id="queue-carry-choice"></div><p class="muted">完成時依來源結算一次；過檔只調整提歌額度，不重複扣存歌。時間填錯可在歷史中修正。</p>',async f=>{
  const at=isoInput(f.get('effective_at')),crossed=['saved','live'].includes(q.kind)&&queueCrossedHour(q,at);
  if(crossed&&!['yes','no'].includes(f.get('carryOver')))throw Error('請選擇這首是否過檔');
  await dispatch('queue',{id,operation:'complete',effective_at:at,...(crossed?{carryOver:f.get('carryOver')==='yes'}:{})});
 });
 const input=$('#dialog [name=effective_at]'),choice=$('#queue-carry-choice');let shown=false;
 const update=()=>{const crossed=['saved','live'].includes(q.kind)&&Number.isFinite(timeValue(input.value))&&queueCrossedHour(q,input.value);if(crossed===shown)return;shown=crossed;choice.innerHTML=crossed?'<fieldset class="queue-carry-options"><legend>這首跨小時了，要過檔嗎？</legend><label class="check-row"><input type="radio" name="carryOver" value="no" required>否，保留原小時額度</label><label class="check-row"><input type="radio" name="carryOver" value="yes" required>是，計入實際完成的小時</label></fieldset>':'';};
 input.addEventListener('input',update);update();
}
async function queueLyrics(id){
 const q=state.queue.find(q=>q.id===id);if(!q)return toast('紀錄已更新');
 const items=q.items?.length?q.items:[{songId:q.songId,title:q.title,artist:q.artist}];
 const part=(item,body,note='')=>'<h3>'+h(song(item.songId)?.title||item.title||q.title)+'</h3><small>'+h(songArtistLabel(song(item.songId)||item))+'</small><div class="notice catalog-lyric-body">'+h(body||'這首尚未填入歌詞，可到歌曲管理補充。')+'</div>'+(note?'<small>演唱註記：'+h(note)+'</small>':'');
 if(demo||draft){modal('查看歌詞',items.map(item=>part(item,song(item.songId)?.lyrics)).join(''));return;}
 modal('查看歌詞','<div id="queue-lyrics-content">讀取歌詞中…</div>');
 const holder=$('#queue-lyrics-content'),pending=new Map();
 const result=await Promise.all(items.map(async item=>{try{if(!pending.has(item.songId))pending.set(item.songId,api({op:'catalogLyrics',streamerSongId:item.songId,management:true}));const row=await pending.get(item.songId);const body=row.body??row.lyrics??song(item.songId)?.lyrics;let extra='';if(isAdmin()&&song(item.songId))try{const {practiceQuick}=await practiceModule();extra=await practiceQuick(practiceCtx(),item.songId,body||'');}catch{}return part(item,body,row.privateNote)+extra+(isAdmin()&&song(item.songId)?'<div class="actions">'+button('🎵 開啟練歌筆記','streamerLyrics',item.songId)+'</div>':'');}catch(err){return part(item,'歌詞暫時無法載入：'+err.message);}}));
 if(holder&&holder===$('#queue-lyrics-content'))holder.innerHTML=result.join('');
}
function editQueue(id){
 const q=state.queue.find(q=>q.id===id);if(!q||!['waiting','pending'].includes(q.status))return toast('只能編輯尚未演唱的待播');
 const originalPair=q.items?.length>1?q.items[1].songId:(q.items?.[0]?.performances===2?q.songId:''),originalTime=dateInput(q.at),choices=state.songs.map(s=>[s.songId,songLabel(s)]);
 if(!choices.some(([id])=>id===q.songId))choices.push([q.songId,songLabel(q)]);
 modal('編輯待播／換歌','<p>'+h(playerName(q.playerId))+' · '+(q.kind==='saved'?'提歌':'現點')+'</p>'+select('songId','歌曲',choices,q.songId)+'<div id="queue-edit-options"></div>'+check('selfProvided','自帶／不計熱門與常聽',q.selfProvided)+field('at','實際提出時間',originalTime,'datetime-local','required')+area('note','備註',q.note||'')+'<div id="queue-edit-cost" class="notice" aria-live="polite"></div>',async f=>{
  const data={id,operation:'edit',songId:f.get('songId'),pairSongId:f.get('pairSongId')||'',selfProvided:f.has('selfProvided'),note:f.get('note')};
  if(f.get('at')!==originalTime)data.at=isoInput(f.get('at'));await dispatch('queue',data);toast('待播已更新');
 });
 let shown=null;const update=()=>{
  const current=$('#dialog [name=songId]').value,item=song(current);
  if(current!==shown){shown=current;$('#queue-edit-options').innerHTML=item?shortSongOptions(item):'';
   if(current===q.songId){const originalLabel=originalPair===q.songId?'保留本首唱兩次（1 首）':originalPair?'保留原搭配：'+(q.items?.[1]?.title||'半首歌曲'):'保留原演唱方式';let selectPair=$('#dialog [name=pairSongId]');if(!selectPair&&originalPair){$('#queue-edit-options').innerHTML+=nativeSelect('pairSongId','演唱方式',[[originalPair,originalLabel]],originalPair);selectPair=$('#dialog [name=pairSongId]');}
    if(selectPair){if(![...selectPair.options].some(o=>o.value===originalPair))selectPair.insertAdjacentHTML('beforeend','<option value="'+h(originalPair)+'">'+h(originalLabel)+'</option>');selectPair.value=originalPair;}
   }
  }
  const pair=$('#dialog [name=pairSongId]')?.value||'';try{
   const unchanged=current===q.songId&&pair===originalPair,cost=unchanged?(q.creditCost||1):quoteSong(state,current,{pairSongId:pair},q.playerId,clock()).creditCost,diff=cost-(q.creditCost||1);
   $('#queue-edit-cost').textContent=q.allocation_id?'本首分配 '+cost+' 首；'+(diff>0?'換歌需補用 '+diff+' 首存歌。':diff<0?'換歌退回 '+(-diff)+' 首存歌。':'存歌餘額不變。'):q.kind==='saved'?'完成演唱扣 '+cost+' 首存歌，並占 '+cost+' 首提歌額度。':'現點使用 '+cost+' 首，保留原點歌紀錄。';
  }catch(error){$('#queue-edit-cost').textContent=error.message;}
 };
 $('#modal-form').addEventListener('click',()=>setTimeout(update,0));$('#modal-form').addEventListener('change',update);update();
}

// 12.25-LOVE.1 這位玩家愛聽的歌：新增待播的「更多」和主播後台玩家頁共用同一份（src/player-loves.js）。
const localLoves=id=>{const rows=oftenSongs(id).map(r=>({songId:r.songId,title:r.title,artist:r.artist,times:r.listenedCount})),by=new Map();for(const r of rows)for(const name of r.artist.split(/[／/、,，&＆]/).map(x=>x.trim()).filter(Boolean))by.set(name,(by.get(name)||0)+r.times);return {favs:[],artists:[...by].map(([name,times])=>({name,times})).sort((a,b)=>b.times-a.times).slice(0,6),known:{rows:rows.slice(0,10),total:rows.length},unknown:{rows:[],total:0},all:{known:rows,unknown:[]}};};
const playerLoves=createPlayerLoves({api,identity:()=>JSON.stringify([admin?.accountId,admin?.sessionId||admin?.token,state.currentStreamer?.spaceId,state.currentStreamer?.id,demo,!!draft]),local:id=>demo||draft?localLoves(id):null,onChange:id=>{lovesDialogPanel.paint();lovesPagePanel.paint();queueAdd.refresh(id);}});
const lovesPractice={has:row=>practiceZone.items().some(x=>row.variantId&&x.variantId===row.variantId||wishNorm(x.title)===wishNorm(row.title)&&wishNorm(x.artist)===wishNorm(row.artist)),add:row=>practiceZone.addSong({...(row.variantId?{variantId:row.variantId}:{}),title:row.title,artist:row.artist,lang:row.lang||'華語'})};
const lovesDeps=pick=>({document,h,loves:playerLoves,song,search:q=>loveMatches(state.songs.filter(s=>!s.streamer_id||s.streamer_id===state.currentStreamer?.id),q,matchesSong),artistLabel:songArtistLabel,toast:t=>toast(t),practice:lovesPractice,pick});
const lovesDialogPanel=createLovesPanel(lovesDeps({has:(id,playerId)=>queueAdd.has(id,playerId),toggle:(id,playerId)=>queueAdd.toggle(id,playerId)}));
// 玩家頁按「加入」就直接打開新增待播，玩家和歌都帶好。
const lovesPagePanel=createLovesPanel(lovesDeps({has:()=>false,toggle:(id,playerId)=>queueAdd.open({draft:{playerId,rows:[]},songId:id})}));
function mountLovesPage(){const box=$('#loves-panel');if(box&&route==='admin'&&isAdmin()&&selectedPlayer)lovesPagePanel.mount(box,{playerId:selectedPlayer,keepQuery:true}).catch(()=>{});}
// 12.25-ADD.2 新增待播，照 1、2、3 做（src/queue-add.js）；多首整批一起成功或一起不成立。
const proxySongOptions=()=>state.songs.filter(s=>!s.deleted&&!s.disabled&&s.active!==false&&s.available!==false).map(s=>[s.songId,(s.hidden?'◉ 隱藏 · ':'')+songLabel(s)]);
function proxyCredits(playerId,venue){const left=pool=>Math.max(0,balance(state,playerId,pool)-reservedCredits(state,playerId,pool)),reserved=reservedCredits(state,playerId,venue);return venue==='radio'?{left:left('radio')+left('shengma'),reserved,text:'電台 '+left('radio')+'｜聲瑪 '+left('shengma')}:{left:left('shengma'),reserved,text:String(left('shengma'))};}
const queueAdd=createQueueAdd({document,h,button,modal,toast:t=>toast(t),select,playerOptions,songOptions:proxySongOptions,songLabel,artistLabel:songArtistLabel,song,playerName,playerIds:id=>(state.players.find(p=>p.playerId===id)?.ids||[]).join('、'),fateTags:()=>fateCategories(state.settings,state.songs),pick:drawForStreamer,queue:()=>state.queue||[],tagsOf:newPracticeSongTags,venue:()=>{const v=venuePolicySettings(state.settings);return {radio:!!v.radio_enabled,current:v.current_space};},credits:proxyCredits,quote:(songId,pairSongId,playerId)=>quoteSong(state,songId,{pairSongId},playerId,clock()).creditCost,crown:id=>crownFor(state,id,clock()),clock,isoInput,loves:playerLoves,lovesPanel:lovesDialogPanel,prefetch:()=>globalThis.__drawPrefetch?.(),send:rows=>rows.length===1?dispatch('onBehalf',rows[0]):dispatch('onBehalfBatch',{rows})});
function onBehalf(presetSong=''){queueAdd.open({songId:presetSong});}
async function openProxyNewSong(){const draft=queueAdd.draft();if(!draft)return;proxyDraft={...draft,created:false};await editSong();$('#dialog').addEventListener('close',()=>{if(proxyDraft&&!proxyDraft.created)proxyDraft=null;},{once:true});}

start();

function jumpPage(input){if(!input)return;const n=Number(input.value),max=Number(input.max);if(!Number.isInteger(n)||n<1||n>max){toast('請輸入 1～'+max+' 的頁碼');return;}pages[input.dataset.pageKey]=n;render();}
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-page-key]')){e.preventDefault();jumpPage(e.target);}});
document.addEventListener('change',e=>{if(e.target.id==='song-language'){filters.language=e.target.value;pages={};roomSearch.generation++;clearTimeout(roomSearch.timer);renderSongResults();if(filters.q.trim())loadRoomSongSearch(isAdmin()?'songs':'book',filters.q,filters.tags,0);}if(e.target.matches('[data-filter-tag]')){filters.tags=Array.from(document.querySelectorAll('[data-filter-tag]:checked'),x=>x.dataset.filterTag);pages={};roomSearch.generation++;render();if((route==='book'||isAdmin()&&tab==='songs')&&filters.q.trim())loadRoomSongSearch(isAdmin()?'songs':'book',filters.q,filters.tags,0);}});

function select(name,label,values,value){if(!['playerId','songId'].includes(name))return nativeSelect(name,label,values,value);const match=values.find(v=>String(v[0])===String(value)),optional=label.includes('選填');return `<div class="entity-picker" data-entity-kind="${name}"><label>${h(label)}<input type="search" data-entity-query autocomplete="off" placeholder="${name==='playerId'?'搜尋玩家名稱、ID、曾用名':'搜尋歌名、歌手、語言、標籤'}" value="${h(match?.[0]?match[1]:'')}" aria-label="${h(label)}搜尋" ${optional?'':'required'}></label><input type="hidden" name="${name}" value="${h(value||'')}"><div class="entity-results"></div></div>`;}
function showEntityResults(box){const input=box.querySelector('[data-entity-query]'),q=input.value.trim(),kind=box.dataset.entityKind,rows=q?(kind==='playerId'?playerSearch(state,q):state.songs.filter(s=>matchesSong(s,q))):[];box.querySelector('.entity-results').innerHTML=q?(rows.slice(0,12).map(r=>button(h(kind==='playerId'?r.name+' · '+(r.ids.join('、')||'無平台 ID'):songLabel(r)),'pickEntity',kind==='playerId'?r.playerId:r.songId,'entity-option')).join('')||'<small>沒有符合的資料</small>')+(rows.length>12?'<small>再輸入幾個字，縮小搜尋範圍 ♡</small>':''):'';}

document.addEventListener('submit',e=>{for(const box of e.target.querySelectorAll('.entity-picker')){const input=box.querySelector('[data-entity-query]');if((input.required||input.value.trim())&&!box.querySelector('[type=hidden]').value){e.preventDefault();e.stopImmediatePropagation();$('#dialog-error').textContent='請從搜尋結果點選正確的玩家或歌曲';input.focus();return;}}},true);
function seedPreviewCrowns(s){if(s.previewCrownsRestored)return;s.previewCrownsRestored=true;for(const [id,title,artist] of [['legacy-crown-1','三心愛意','不不玩家'],['legacy-crown-2','crazy 1 night','葵葵']]){if(!s.crowns.some(c=>c.id===id||c.title===title))s.crowns.push({id,title,artist,ownerName:'不不玩家',playerId:null,songId:null,tier:'至尊卡',fee:925000,price:55599,double:18188,months:0,activatedAt:null,expiresAt:null,legacyDisplay:true,note:'原網站冠歌：永久；生效時間未知。請核對綁定與款項，不自動設定生效時間。'});}}

function playerResults(mode='stored'){let rows=playerSearch(state,adminQuery);if(mode==='stored')rows=rows.filter(p=>balance(state,p.playerId)>0);const page=paginate(rows,'players-'+mode);return playerRowsHtml(page.rows)+page.nav;}

function adminSongPage(){return songUntaggedOnly?paginate(filteredSongs(),'songs',20):bookSearchResult()||paginate(filteredSongs(),'songs',20);}
function adminSongList(){const p=adminSongPage();return sortControl('songs')+(p.loading?blank('搜尋中…'):adminSongResults(p.rows)+(p.nav||''));}
const favoriteAudienceCache=new Map();let favoriteAudiencePending=null,favoriteAudienceDialog=null,favoriteAudienceGeneration=0;
function favoriteAudienceKey(){return [admin?.accountId,admin?.token,admin?.sessionId,state.currentStreamer?.spaceId,state.currentStreamer?.id].join('|');}
async function loadFavoriteAudience(){
 if(!isAdmin()||demo||draft||route!=='admin'||tab!=='songs')return;
 const buttons=[...document.querySelectorAll('[data-favorite-audience]')],ids=buttons.map(b=>b.dataset.favoriteAudience);if(!ids.length||ids.length>50)return;
 const key=favoriteAudienceKey(),cacheKey=key+'|'+ids.join('|'),cached=favoriteAudienceCache.get(cacheKey);
 const paint=counts=>{if(key!==favoriteAudienceKey())return;for(const b of document.querySelectorAll('[data-favorite-audience]')){const n=counts[b.dataset.favoriteAudience];if(Number.isSafeInteger(n)&&n>=0){b.textContent='❤️ '+n+'人';b.disabled=false;b.removeAttribute('title');}}};
 if(cached&&Date.now()-cached.at<60000){paint(cached.counts);return;}if(favoriteAudiencePending?.key===cacheKey)return favoriteAudiencePending.promise;
 const promise=api({op:'favoriteAudience',songIds:ids,management:true}).then(result=>{if(key!==favoriteAudienceKey())return;const counts=result?.counts;if(!counts||ids.some(id=>!Number.isSafeInteger(counts[id])||counts[id]<0))throw Error('收藏人數尚未確認');favoriteAudienceCache.set(cacheKey,{counts,at:Date.now()});if(favoriteAudienceCache.size>20)favoriteAudienceCache.delete(favoriteAudienceCache.keys().next().value);paint(counts);}).catch(()=>{if(key===favoriteAudienceKey())for(const b of buttons){b.title='尚未讀取，點擊重試';b.disabled=false;b.textContent='❤️ —人';}}).finally(()=>{if(favoriteAudiencePending?.key===cacheKey)favoriteAudiencePending=null;});
 favoriteAudiencePending={key:cacheKey,promise};return promise;
}
async function openFavoriteAudience(songId,page=0){
 if(!isAdmin()||demo||draft)return;const key=favoriteAudienceKey(),generation=++favoriteAudienceGeneration;
 favoriteAudienceDialog={songId,page,key};modal('收藏玩家',blank('讀取中…'));
 try{const result=await api({op:'favoriteAudience',songIds:[songId],songId,page,management:true});if(generation!==favoriteAudienceGeneration||key!==favoriteAudienceKey()||!$('#dialog').open)return;
 if(result?.songId!==songId||result.page!==page||!Number.isSafeInteger(result.total)||result.total<0||!Array.isArray(result.rows)||result.rows.length>20||result.rows.some(r=>typeof r.name!=='string'))throw Error('收藏名單尚未確認');
 for(const b of document.querySelectorAll('[data-favorite-audience]'))if(b.dataset.favoriteAudience===songId)b.textContent='❤️ '+result.total+'人';for(const entry of favoriteAudienceCache.values())if(Object.hasOwn(entry.counts,songId))entry.counts[songId]=result.total;
 const max=Math.max(1,Math.ceil(result.total/20));if(page>=max)return openFavoriteAudience(songId,max-1);
 modal('收藏玩家',result.rows.map(r=>'<p>'+h(r.name)+'</p>').join('')+(result.total?'':blank('目前沒有玩家收藏'))+'<div class="pagination">'+button('上一頁','favoriteAudiencePage',page-1,'',page===0?'disabled':'')+'<span>共 '+result.total+' 人 · 共 '+max+' 頁</span><input id="favorite-audience-page" type="number" min="1" max="'+max+'" value="'+(page+1)+'" aria-label="收藏名單頁碼">'+button('跳頁','favoriteAudienceJump')+button('下一頁','favoriteAudiencePage',page+1,'',page+1>=max?'disabled':'')+'</div>');
 }catch(error){if(generation===favoriteAudienceGeneration&&key===favoriteAudienceKey()&&$('#dialog').open)modal('收藏玩家','<p class="error">'+h(error.message)+'</p>');}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-favorite-audience]');if(b)openFavoriteAudience(b.dataset.favoriteAudience);});
document.addEventListener('keydown',e=>{if(e.target.id==='favorite-audience-page'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();if(favoriteAudienceDialog)openFavoriteAudience(favoriteAudienceDialog.songId,Math.max(0,Math.min(Number(e.target.max)-1,Math.floor(Number(e.target.value)||1)-1)));}});
function adminSongResults(rows=adminSongPage().rows){return rows.map(s=>{const status=s.catalogStatus||'unlinked';return `<div class="song selectable-song ${selectedSongs.has(s.songId)?'is-selected':''}"><label class="song-check"><input type="checkbox" data-song-select="${h(s.songId)}" aria-label="選取 ${h(s.title)}" ${selectedSongs.has(s.songId)?'checked':''}></label><div class="info"><b>${h(s.title)}${s.new?' <span class="tag">✨ 新練</span>':''}${s.hidden?' <span class="tag" title="隱藏歌曲" aria-label="隱藏歌曲"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 3l18 18M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12"/><circle cx="12" cy="12" r="3"/></svg></span>':''}</b><small>${h(s.artist)} · ${h(s.cat)} · ${plays(s)} 次</small><small>${h(({linked:'已綁定',pending:'待審核',unlinked:'未綁定'})[status])}${status==='linked'?' · '+h(s.version||'原版'):''}</small><div class="song-tags">${s.tags?.length?s.tags.map(t=>`<span class="tag">${h(t)}</span>`).join(''):'<small class="subtle">尚未貼標籤</small>'}</div>${s.murmur?`<div class="subtle">💬 ${h(s.murmur)}</div>`:''}</div><div class="actions song-primary-actions"><button type="button" class="tiny" data-favorite-audience="${h(s.songId)}" disabled aria-label="查看收藏玩家">❤️ —人</button>${s.hidden?button('恢復顯示','songHide',s.songId,'tiny'):''}${button('編輯','editSong',s.songId)}<details class="song-more"><summary>更多</summary><div class="actions">${button('刪除','deleteSong',s.songId,'tiny danger')}${status==='linked'?(Number(s.otherStreamerCount)>0?button('誰也會唱','songOtherSingers',s.songId):''):button('前往共同曲庫','songLink',s.songId)}${button(s.hidden?'解除隱藏':'隱藏','songHide',s.songId)}${button('💬 碎碎念','editMurmur',s.songId)}${button('歌詞／練歌筆記','streamerLyrics',s.songId)}</div></details></div></div>`;}).join('')||blank('沒有符合的歌曲');}
function songBatchBar(){for(const id of selectedSongs)if(!song(id))selectedSongs.delete(id);const found=bookSearchResult(),matches=found?found.rows:filteredSongs(),visible=found?found.rows:adminSongPage().rows,all=visible.length&&visible.every(s=>selectedSongs.has(s.songId));return `<details class="song-batch-tools" ${selectedSongs.size?'open':''}><summary>批次操作${selectedSongs.size?' · 已選 '+selectedSongs.size+' 首':''}</summary><div class="batch-toolbar"><label class="check-row"><input type="checkbox" data-select-song-page ${all?'checked':''} ${visible.length?'':'disabled'}>本頁全選</label><strong role="status" aria-live="polite">已選 ${selectedSongs.size} 首</strong>${button((found?'選取本頁搜尋結果（':'選取搜尋結果（')+matches.length+'）','selectFilteredSongs','', 'tiny', matches.length?'':'disabled')}${button('取消選取','clearSongSelection','','tiny',selectedSongs.size?'':'disabled')}${button('批次編輯／貼標籤','bulkEditSongs','','tiny primary',selectedSongs.size?'':'disabled')}${button('刪除已選','deleteSelectedSongs','','tiny danger',selectedSongs.size?'':'disabled')}${songUndo&&songUndo.until>Date.now()?button('復原剛才的批次修改','undoSongBatch'):''}</div><small>可跨頁選取；搜尋不會清除已選歌曲。</small></details>`;}
function renderSongResults(){queueMicrotask(loadFavoriteAudience);if(!$('#song-list'))return;const p=isAdmin()?adminSongPage():bookSearchResult()||paginate(filteredSongs(),'book',20);$('#song-list').innerHTML=sortControl(isAdmin()?'songs':'book')+(p.loading?blank('搜尋中…'):(isAdmin()?adminSongResults(p.rows):songRows(p.rows))+(p.nav||''));if($('#song-batch-bar')){$('#song-batch-bar').innerHTML=songBatchBar();const rows=p.rows,checked=rows.filter(s=>selectedSongs.has(s.songId)).length,all=$('[data-select-song-page]');if(all)all.indeterminate=checked>0&&checked<rows.length;}}
document.addEventListener('change',e=>{if(e.target.id==='song-catalog-status'){songCatalogStatusFilter=e.target.value;pages.songs=1;roomSearch.generation++;clearTimeout(roomSearch.timer);renderSongResults();}});
document.addEventListener('change',e=>{if(e.target.matches('[data-song-select]')){const id=e.target.dataset.songSelect;e.target.checked?selectedSongs.add(id):selectedSongs.delete(id);renderSongResults();}if(e.target.matches('[data-select-song-page]')){for(const s of adminSongPage().rows)e.target.checked?selectedSongs.add(s.songId):selectedSongs.delete(s.songId);renderSongResults();}});
const songEditFields=s=>({cat:s.cat,artistType:s.artistType,tags:s.tags||[],new:!!s.new,murmur:s.murmur||'',creditCost:s.creditCost??1,...(Object.hasOwn(s,'newPracticeAt')?{newPracticeAt:newPracticeDate(s)}:{})});
async function deleteSelectedSongs(){
 const ids=[...selectedSongs].filter(id=>song(id));if(!ids.length)return;
 if(!confirm('刪除已選 '+ids.length+' 首歌曲？既有演唱與點歌歷史保留。有待播、有效冠歌或半首搭配依賴時，整批不會刪除。'))return;
 await dispatch('songsBulk',{songIds:ids,remove:true});selectedSongs.clear();songUndo=null;renderSongResults();toast('已刪除 '+ids.length+' 首歌曲');
}
async function bulkEditSongs(){const ids=[...selectedSongs].filter(id=>song(id));if(!ids.length)return toast('先勾選要修改的歌曲');const languages=await catalogTemplateChoices('languages','',['華語','韓語','台語','其他']),types=await catalogTemplateChoices('performerTypes','',['女歌手','男歌手','團體','合唱','其他']);modal('批次編輯 '+ids.length+' 首歌曲',`<details class="notice"><summary>查看這次選取的 ${ids.length} 首</summary><div class="batch-selection">${ids.map(id=>h(song(id).title)+'－'+h(song(id).artist)).join('<br>')}</div></details><p class="muted">只改你指定的欄位，其餘資料保留。</p><div class="form-grid">${nativeSelect('tagMode','標籤處理',[['keep','不變'],['add','加上勾選標籤'],['remove','移除勾選標籤'],['replace','改成以下標籤'],['clear','清空標籤']],'keep')}${nativeSelect('cat','語言',[['','不變'],...languages],'')}<div class="full chips batch-tag-options">${songTagVocabulary().map(t=>check('tags',t).replace('name="tags"',`name="tags" value="${h(t)}"`)).join('')}</div>${field('customTags','其他標籤（逗號分開）')}${nativeSelect('artistType','歌手分類',[['','不變'],...types],'')}${nativeSelect('new','新練歌曲',[['','不變'],['true','設為新練'],['false','取消新練']],'')}${nativeSelect('murmurMode','碎碎念',[['keep','不變'],['set','統一填寫'],['clear','清空']],'keep')}${field('creditCost','統一扣歌首數（空白不變）','','number','min="0.5" step="0.5"')}${field('murmur','統一的碎碎念','','text','maxlength="40"')}</div><div id="batch-preview" class="notice" aria-live="polite">尚未指定修改項目</div>`,async f=>{const data=bulkSongData(f,ids),before=ids.map(id=>({songId:id,...songEditFields(song(id))}));await dispatch('songsBulk',data);songUndo={before,after:ids.map(id=>({songId:id,...songEditFields(song(id))})),until:Date.now()+10000};clearTimeout(songUndoTimer);songUndoTimer=setTimeout(()=>{songUndo=null;if($('#song-batch-bar'))$('#song-batch-bar').innerHTML=songBatchBar();},10000);renderSongResults();toast('已更新 '+ids.length+' 首歌曲，可在 10 秒內復原');});const form=$('#modal-form');form.addEventListener('change',e=>updateBulkPreview(form,ids,e.target));form.addEventListener('input',e=>{if(!e.isComposing)updateBulkPreview(form,ids,e.target);});}
function bulkSongData(f,ids){const data={songIds:ids,tagMode:f.get('tagMode'),tags:[...f.getAll('tags'),...list(f.get('customTags'))]};for(const k of ['cat','artistType'])if(f.get(k))data[k]=f.get(k);if(f.get('creditCost'))data.creditCost=Number(f.get('creditCost'));if(f.get('new'))data.new=f.get('new')==='true';if('new'in data&&!data.tags.length){if(['add','remove'].includes(data.tagMode))data.tagMode='keep';else if(data.tagMode==='replace')data.tagMode='clear';}if(f.get('murmurMode')!=='keep')data.murmur=f.get('murmurMode')==='clear'?'':f.get('murmur');return data;}
function updateBulkPreview(form,ids,target){let f=new FormData(form);if((f.getAll('tags').length||f.get('customTags').trim())&&f.get('tagMode')==='keep'){form.elements.tagMode.value='add';f.set('tagMode','add');}syncBulkPracticeForm(form,target);f=new FormData(form);const d=bulkSongData(f,ids),parts=[];if(d.tagMode!=='keep')parts.push(({add:'加上標籤：',remove:'移除標籤：',replace:'改成標籤：',clear:'清空一般標籤'})[d.tagMode]+(d.tagMode==='clear'?'':d.tags.join('、')));if(d.creditCost)parts.push('扣歌首數：'+d.creditCost);if(d.cat)parts.push('語言：'+d.cat);if(d.artistType)parts.push('歌手分類：'+d.artistType);if('new'in d)parts.push(d.new?'設為新練歌曲':'取消新練');if('murmur'in d)parts.push(d.murmur?'碎碎念：'+d.murmur:'清空碎碎念');$('#batch-preview').textContent=parts.length?'將修改 '+ids.length+' 首：'+parts.join('；'):'尚未指定修改項目';}
async function undoSongBatch(){if(!songUndo||songUndo.until<Date.now())return toast('復原時間已過');const undo=songUndo;await dispatch('restoreSongEdits',{before:undo.before,after:undo.after});songUndo=null;clearTimeout(songUndoTimer);renderSongResults();toast('已復原剛才的批次修改');}

function editStreamer(id){const r=state.streamers.find(r=>r.id===id)||{};modal(id?'編輯主播':'新增主播',field('display_name','主播名稱',r.display_name||'','text','required')+field('slug','網址名稱（英文）',r.slug||'','text','required')+field('home_title','首頁名稱',r.home_title||'')+field('subtitle','副標題',r.subtitle||'')+field('avatar_url','頭像網址',r.avatar_url||'')+field('banner_url','橫幅網址',r.banner_url||'')+area('description','介紹',r.description||'')+check('active','開放主播頁',r.active!==false)+(id&&isSuperAdmin()?'<div class="actions">'+button('停用主播入口','archiveStreamer',id,'tiny danger')+'</div>':''),async f=>dispatch('streamer',{...formData(f),id:r.id,active:f.has('active')}));}
document.addEventListener('change',e=>{if(e.target.name==='streamer-switch')switchStreamer(e.target.value);if(e.target.matches('[data-queue-select]')){e.target.checked?selectedQueue.add(e.target.dataset.queueSelect):selectedQueue.delete(e.target.dataset.queueSelect);}});
document.addEventListener('input',e=>{if(e.target.matches('[data-pair-filter]'))for(const label of document.querySelectorAll('.pair-options label'))label.hidden=!label.textContent.toLocaleLowerCase().includes(e.target.value.toLocaleLowerCase());});

document.addEventListener('input',e=>{if(e.target.matches('[data-short-filter]'))for(const option of document.querySelectorAll('[name=pairSongId] option'))option.hidden=!!option.value&&!option.textContent.toLocaleLowerCase().includes(e.target.value.toLocaleLowerCase());});

document.addEventListener('input',e=>{if(e.target.matches('[data-room-filter]'))for(const button of document.querySelectorAll('.room-options button'))button.hidden=!button.textContent.toLocaleLowerCase().includes(e.target.value.toLocaleLowerCase());});


function eventHtml(x){return '<article class="notice"><b>'+h(eventDescription(x,{playerName,songName:id=>song(id)?.title,roomName:id=>state.streamers.find(r=>r.id===id)?.display_name||'管理端'}))+'</b><small> · '+h(time(x.created_at||x.createdAt))+'</small><details><summary>技術詳情</summary><pre class="event-detail">'+h(JSON.stringify(x,null,2))+'</pre></details></article>';}
// 連動：把待播／歷史裡的現點歌接到同一位玩家的一筆存歌紀錄，避免同一份禮物算兩次。
const hourOf=x=>Math.floor(Date.parse(x||'')/3600000);
function linkReceiptsFor(q){return state.ledger.filter(l=>l.playerId===q.playerId&&l.amount>0&&!l.queueId&&!l.conversion&&!l.voided_at&&!l.allocation_id&&receiptRemaining(l)>0&&(q.kind!=='saved'||hourOf(l.effective_at||l.at)===hourOf(q.quota_effective_at||q.at)));}
function queueLinkable(q){return (q.kind==='live'||q.kind==='saved'&&linkReceiptsFor(q).length>0)&&!!q.playerId&&!q.allocation_id&&!q.source_transaction_id&&!q.linked_receipt_id&&!q.voided_at&&['pending','waiting','completed'].includes(q.status);}
function receiptRemaining(l){const used=state.queue.filter(q=>!['cancelled','stored'].includes(q.status)&&!q.voided_at&&(q.source_transaction_id===l.id||q.linked_receipt_id===l.id)).reduce((n,q)=>n+Number(q.creditCost??1),0);return Number(l.receipt_quantity??l.amount)-used;}
const RECENT_MS=2*3600*1000,olderRows=new Map();
const recentTime=x=>Date.parse(x.completedAt||x.at||'')||0;
function recentSplit(rows,render,key,pinned=[]){const sorted=[...rows].sort((a,b)=>recentTime(b)-recentTime(a)),cut=Date.now()-RECENT_MS,isRecent=x=>recentTime(x)>=cut||pinned.includes(x.id),recent=sorted.filter(isRecent),older=sorted.filter(x=>!isRecent(x));olderRows.set(key,()=>older.map(render).join(''));return recent.map(render).join('')+(recent.length?'':'<p class="muted">最近 2 小時內沒有紀錄。</p>')+(older.length?'<div id="older-'+key+'"></div><button type="button" class="ghost" data-older="'+key+'">更多（較早的 '+older.length+' 筆）</button>':'');}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-older]');if(!b)return;const box=document.getElementById('older-'+b.dataset.older),fn=olderRows.get(b.dataset.older);if(box&&fn){box.innerHTML=fn();b.remove();box.dispatchEvent(new Event('change',{bubbles:true}));}});
function linkQueueDialog(ids){const rows=ids.map(id=>state.queue.find(q=>q.id===id)).filter(Boolean);if(!rows.length)return toast('請先勾選要連動的歌曲');const pid=rows[0].playerId;if(rows.some(q=>q.playerId!==pid))return toast('一次只能連動同一位玩家的歌曲');if(rows.some(q=>!queueLinkable(q)))return toast('所選歌曲已連動或不能連動');
 const savedRows=rows.filter(q=>q.kind==='saved'),receipts=state.ledger.filter(l=>l.playerId===pid&&l.amount>0&&!l.queueId&&!l.conversion&&!l.voided_at&&!l.allocation_id&&receiptRemaining(l)>0&&savedRows.every(q=>hourOf(l.effective_at||l.at)===hourOf(q.quota_effective_at||q.at)));
 if(!receipts.length)return toast(savedRows.length?'提歌只能連動同一個整點小時內收到的存歌':'這位玩家沒有可連動的存歌紀錄');
 const pool=state.queue.filter(q=>q.playerId===pid&&queueLinkable(q)),stateText=q=>q.status==='completed'?'已完成':'待播';
 modal('連動存歌：'+playerName(pid),'<p>把這幾首歌接到下面選的一筆存歌，那份禮物就只算一次：待播的現點會用存歌保留，已完成的現點會補扣存歌；提歌照常扣存歌，但改算現點、不佔提歌額度（只能連動同一個整點小時收到的存歌）。連動的首數不能超過這筆存歌剩下的首數，沒連動的首數仍是存歌。</p><h4>① 選一筆存歌（最近 2 小時）</h4>'+recentSplit(receipts,(l)=>'<label class="check" style="display:flex;align-items:center;justify-content:flex-start;gap:8px;text-align:left;width:100%"><input style="flex:none;width:auto;margin:0" type="radio" name="receiptId" value="'+h(l.id)+'" data-remaining="'+receiptRemaining(l)+'" '+''+'> '+h(String(l.at).slice(0,16).replace('T',' '))+' · +'+creditText(l.amount)+' 首（剩 '+creditText(receiptRemaining(l))+' 首）'+(l.note?' · '+h(l.note):'')+'</label>','receipts')+'<h4>② 勾選要連動的歌曲（最近 2 小時）</h4>'+recentSplit(pool,q=>'<label class="check"><input type="checkbox" name="linkQueueId" value="'+h(q.id)+'" data-cost="'+Number(q.creditCost??1)+'" '+(ids.includes(q.id)?'checked':'')+'> '+h(q.title)+'（'+creditText(Number(q.creditCost??1))+' 首 · '+stateText(q)+'）</label>','songs',ids)+'<p id="link-sum" class="muted"></p>',async(f,form)=>{const receiptId=form.querySelector('[name=receiptId]:checked')?.value,picked=[...form.querySelectorAll('[name=linkQueueId]:checked')].map(x=>x.value);if(!receiptId||!picked.length)throw Error('請選一筆存歌並勾選歌曲');await dispatch('queue',{id:picked[0],operation:'link',receiptId,ids:picked});selectedQueue.clear();toast('已連動');});
 const sum=()=>{const left=Number($('#dialog [name=receiptId]:checked')?.dataset.remaining||0),used=[...document.querySelectorAll('#dialog [name=linkQueueId]:checked')].reduce((n,x)=>n+Number(x.dataset.cost),0),box=$('#link-sum'),submit=$('#dialog button[type=submit]');if(box)box.textContent='已選 '+creditText(used)+' 首／這筆存歌剩 '+creditText(left)+' 首'+(used>left?'（超過了，請取消幾首）':used<left?'；剩下 '+creditText(left-used)+' 首仍是存歌':'');if(submit)submit.disabled=used>left||!used;};
 $('#dialog').addEventListener('change',sum);setTimeout(()=>{if(!$('#dialog [name=receiptId]:checked')){const r=$('#dialog [name=receiptId]');if(r)r.checked=true;}sum();},0);}
function allocationConfirm({live,total,stored,received,player}){return new Promise(resolve=>{const now=dateInput(clock()),r=String(received||''),same=r.slice(0,13)===now.slice(0,13),rh=r.slice(11,16),nh=now.slice(11,16);const dlg=document.createElement('dialog');dlg.className='alloc-confirm';const n=x=>String(Math.round(x*2)/2);
 dlg.innerHTML=`<h3>${same?'這 '+h(n(live))+' 首是「現點」嗎？':'已跨過整點，請再確認'}</h3><p class="alloc-confirm-sub">${h(player)}${player?'　·　':''}收到時間 ${h(rh)}　·　現在 ${h(nh)}</p><span class="alloc-confirm-tag${same?'':' warn'}">${same?'同一個整點小時（'+h(r.slice(11,13))+':00–'+h(r.slice(11,13))+':59）→ 視為現點':'收到 '+h(r.slice(11,13))+' 點、現在 '+h(nh.slice(0,2))+' 點，已不是同一個整點小時'}</span><div class="alloc-confirm-box"><div><span>收到</span><b>${h(n(total))} 首</b></div><div class="hl"><span>這次排進待播（現點）</span><b>${h(n(live))} 首</b></div><div><span>存歌剩餘（送出後）</span><b>${h(n(stored))} 首</b></div></div><ul class="alloc-confirm-def"><li>現點：<b>不占</b>每小時提歌名額</li><li>現點：唱完<b>不會再另外扣存歌</b>（已從收到的 ${h(n(total))} 首中拿出來）</li>${same?'':'<li>跨整點的歌依規則算提歌；目前系統仍以現點處理，請確認是否正確。</li>'}</ul><div class="alloc-confirm-actions"><button type="button" data-v="0">取消</button><button type="button" class="primary" data-v="1">${same?'確認，這是現點':'仍以現點送出'}</button></div>`;
 const done=v=>{dlg.close();dlg.remove();resolve(v);};dlg.addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(b)done(b.dataset.v==='1');});dlg.addEventListener('cancel',e=>{e.preventDefault();done(false);});document.body.append(dlg);dlg.showModal();});}
function allocateDialog(id,initial={}){const old=state.ledger.find(l=>l.id===id);modal('收到歌單：分配現點／存歌',venueSelector('venue',old?venuePolicyLedgerPool(old):initial.storage_pool||venuePolicySettings(state.settings).current_space)+select('playerId','玩家',playerOptions(old?.playerId),old?.playerId||initial.playerId||'')+field('total','收到總首數',old?.amount||Number(initial.amount)||3,'number','min="1" step="1" required '+(old?'readonly':''))+field('stored','保留存歌首數',old?.amount||Number(initial.amount)||2,'number','min="0" step="0.5" readonly')+field('effective_at','實際收到時間',dateInput(old?.at||initial.at||clock()),'datetime-local','required')+area('note','備註',old?.note||initial.note||'')+check('openingBalance','以前就有的存歌（不算當天收到的，也不算勳章）',old?.openingBalance||old?.note==='初始存歌')+'<p class="muted">原始收歌總數會完整保留。下方待唱保留額度，完成演唱才扣除；未唱取消只釋放保留，不另外增加存歌。保留存歌首數＋歌曲用額必須等於收到總首數。</p><div id="allocation-rows"></div>'+button('＋加入現點歌曲','allocationRow')+'<div id="allocation-existing" class="notice" hidden></div>',async(f,form)=>{
 const allocation=readAllocation(form);
 if(!f.has('openingBalance')){const total=Number(f.get('total')),stored=Number(f.get('stored')),live=Math.round((total-stored)*2)/2;if(live>0&&!(await allocationConfirm({live,total,stored,received:f.get('effective_at'),player:state.players.find(x=>x.playerId===f.get('playerId'))?.name||''})))throw new Error('已取消，尚未送出');}
 await dispatch('allocate',{...formData(f),...allocation,ledgerId:old?.id,effective_at:isoInput(f.get('effective_at')),openingBalance:f.has('openingBalance')});
 });const form=$('#modal-form');
 const error=form.querySelector('#dialog-error');
 form.querySelector('.dialog-actions').before(error);
 setTimeout(()=>{if($('#modal-form')===form){allocationExistingRefresh();updateAllocationRemaining();}},0);}
function readAllocation(form){
 const existing=[...form.querySelectorAll('[name=existingQueueId]:checked')];
 const items=[...form.querySelectorAll('.allocation-row')].map(row=>({
  songId:row.querySelector('[name=songId]').value,
  pairSongId:row.querySelector('[name=pairSongId]')?.value||'',
  completed:row.querySelector('[name=completed]').checked,
  selfProvided:row.querySelector('[name=selfProvided]').checked,
  query:row.querySelector('[data-entity-query]')?.value?.trim()
 })).filter(item=>item.songId||item.completed||item.selfProvided||item.query).map(({query,...item})=>item);
 if(items.some(item=>!item.songId))throw Error('請替已勾選的列選擇歌曲，或移除該列');
 const playerId=form.elements.playerId.value;
 const at=isoInput(form.elements.effective_at.value);
 const used=existing.reduce((sum,input)=>sum+Number(input.dataset.cost),0)
  +items.reduce((sum,item)=>sum+quoteSong(state,item.songId,item,playerId,at).creditCost,0);
 const stored=Number(form.elements.total.value)-used;
 if(stored<0)throw Error('選取歌曲使用 '+used+' 首，超過收到的總首數');
 return {items,existingQueueIds:existing.map(input=>input.value),stored};
}
function updateAllocationRemaining(){
 const form=$('#modal-form');
 if(!form?.querySelector('#allocation-rows'))return;
 try{form.elements.stored.value=readAllocation(form).stored;}catch{form.elements.stored.value='';}
}
function allocationExistingRefresh(){const box=$('#allocation-existing'),pid=$('#dialog [name=playerId]')?.value;if(!box)return;const rows=state.queue.filter(q=>q.playerId===pid&&queueLinkable(q));box.hidden=!rows.length;box.innerHTML=rows.length?'<b>連動現有歌曲（最近 2 小時；更早的按「更多」）</b><p class="muted">勾選後，這幾首會算在這次收到的總首數裡，用存歌支付，同一份禮物只算一次。總首數＝保留存歌＋新增現點＋連動的歌。</p>'+recentSplit(rows,q=>'<label class="check"><input type="checkbox" name="existingQueueId" value="'+h(q.id)+'" data-cost="'+Number(q.creditCost??1)+'"> '+h(q.title)+'（'+creditText(Number(q.creditCost??1))+' 首 · '+(q.status==='completed'?'已完成':'待播')+'）</label>','alloc'):'';}
document.addEventListener('change',e=>{
 if(e.target.matches?.('#dialog [name=playerId]'))allocationExistingRefresh();
 if(e.target.closest?.('#modal-form'))updateAllocationRemaining();
});
function addAllocationRow(){const div=document.createElement('div');div.className='allocation-row notice';div.innerHTML=select('songId','現點歌曲（選填）',state.songs.map(s=>[s.songId,(s.hidden?'◉ 隱藏 · ':'')+songLabel(s)]),'')+'<div class="allocation-cost"></div>'+check('selfProvided','自帶／不計熱門與常聽')+check('completed','此首已完成演唱')+button('移除此列','removeAllocationRow');$('#allocation-rows').append(div);let previous='';const update=()=>{const id=div.querySelector('[name=songId]').value,s=song(id),holder=div.querySelector('.allocation-cost');if(id!==previous){previous=id;holder.innerHTML=s?shortSongOptions(s)+'<p class="allocation-cost-summary"></p>':'';}if(!s)return;const summary=holder.querySelector('.allocation-cost-summary');try{const q=quoteSong(state,id,{pairSongId:holder.querySelector('[name=pairSongId]')?.value||''},$('#dialog [name=playerId]')?.value,clock());summary.textContent='使用 '+q.creditCost+' 首額度';}catch(error){summary.textContent=error.message;}};div.addEventListener('click',()=>setTimeout(()=>{update();updateAllocationRemaining();},0));div.addEventListener('change',update);}


notifications.refresh().catch(()=>{});

async function streamerAccounts(){if(!isSuperAdmin())return;const r=demo?{accounts:[]} :await api({op:'streamerAccounts'});modal('主播帳號與密碼','<p>玩家帳號全站共用；主播登入只管理自己的資料。設定或停用後，該主播現有管理登入會失效。</p>'+state.streamers.map(room=>{const a=r.accounts.find(a=>a.streamer_id===room.id);return '<div class="notice"><b>'+h(room.display_name)+'</b> · '+(a?.enabled?'已啟用':'尚未啟用')+' '+button('設定密碼／啟用','streamerCredentials',room.id)+'</div>';}).join(''));}
async function streamerCredentials(id){if(!isSuperAdmin())return;const room=state.streamers.find(r=>r.id===id);if(!room)return;modal(room.display_name+' · 主播登入',field('password','新密碼（已設定者留空可保留）','','password','minlength="4" maxlength="72" autocomplete="new-password"')+check('enabled','啟用主播登入',true),async f=>{if(demo)throw Error('請在正式PA Party總裁設定');await api({op:'setStreamerAccount',streamer:room.slug,password:f.get('password'),enabled:f.has('enabled')});toast('主播登入設定已儲存');});}

function chooseDifferentVersion(id){
 const source=catalogView.items.find(row=>String(row.id)===id);if(!source)return;
 const picked=[...(catalogView.selectedRows?.values()||[])].filter(row=>catalogGroupKey(row)===catalogGroupKey(source));const rows=picked.length?picked:catalogView.items.filter(row=>catalogGroupKey(row)===catalogGroupKey(source));
 modal('選擇這次要建立的版本', '<p>不同演唱者或版本分開處理。先選一筆來源，再選共同作品並建立版本；其餘來源保留待審。</p><p class="muted">若還沒有共同作品，先核准其中一筆，再將其他版本歸到該作品。</p>'+rows.map(row=>'<div class="song"><div class="info"><b>'+h(row.title)+'－'+h(row.artist)+'</b><small>'+h([state.streamers.find(room=>room.id===row.streamerId)?.display_name||row.streamerId,row.language,row.versionLabel].filter(Boolean).join(' · '))+'</small></div>'+button('選擇此版本來源','catalogVersionSource',row.id)+'</div>').join(''));
}
const catalogPageChoices=new Map(),catalogPageCompleted=new Set();
let catalogPageBusy=false,catalogReviewTimer;
function catalogPageRows(){return catalogView.items.filter(row=>!catalogPageCompleted.has(row.id));}
function catalogCheckedPageRows(){return catalogPageRows().filter(row=>catalogView.selected.has(row.id));}
function catalogSuggestedTarget(row,group=catalogView.groups?.find(entry=>entry.rows.some(item=>item.id===row.id))){
 const matches=catalogVisibleMatches(group);
 if(matches.length!==1||row.previousVariant||row.preferredFamily)return '';
 const match=matches[0];
 if(Number(match.score)===1&&row.title===match.title&&row.artist===match.artist&&(row.versionLabel||'')===(match.versionLabel||''))return match.variantId;
 const source=group?.rows?.[0];
 // The group lookup is based on its first source. Reuse it only for identical source metadata.
 if(group?.matches?.length===1&&source&&catalogView.selected.has(row.id)
  &&['title','artist','versionLabel','language','performerType'].every(key=>(source[key]||'')===(row[key]||'')))return match.variantId;
 return '';
}
function catalogPageChoice(row){
 const choice=catalogPageChoices.get(row.id);
 return (typeof choice==='object'?'manual':choice) || (row.defaultTarget||catalogSuggestedTarget(row)?'default':'review');
}
function catalogPreviousVariantHtml(row){
 const original=row.previousVariant;
 if(!original)return '';
 const fields=[['title','歌名'],['artist','歌手'],['versionLabel','版本'],['language','語言'],['performerType','演唱類型']];
 const differences=fields.filter(([key])=>(original[key]||'')!==(row[key]||''));
 const summary=[original.title,original.artist,original.versionLabel||original.versionKind].filter(Boolean).join(' · ');
 return '<small>已關聯資料變更 · 原關聯 '+h(summary)+'</small>'
  +(differences.length?'<ul>'+differences.map(([key,label])=>'<li>'+h(label+' '+(original[key]||'未填')+' → '+(row[key]||'未填'))+'</li>').join('')+'</ul>':'');
}
function catalogPageRowStatus(row){
 const choice=catalogPageChoice(row);
 const labels={default:'預設通過',manual:'人工調整：已暫存',independent:'人工調整：獨立新增',review:'需要人工確認',later:'暫緩'};
 return catalogPreviousVariantHtml(row)+'<small>'+h(labels[choice])+'</small>';
}
function catalogPageRowActions(row){
 const choice=catalogPageChoice(row);
 return button('稍後處理','catalogPageChoice',row.id,'tiny','data-choice="later"')
  +(choice==='later'||choice==='independent'||choice==='manual'?button('恢復建議','catalogPageChoice',row.id,'tiny','data-choice=""'):'');
}
function catalogMatchPercent(score){return Number(score)===1?100:Math.min(99,Math.round(Number(score)*100));}
function catalogVisibleMatches(group){
 const matches=group?.matches||[];
 const exact=matches.filter(match=>Number(match.score)===1);
 return (exact.length?exact:matches).slice(0,3);
}
function stageCatalogDirectMatch(id,variantId){
 if(!isSuperAdmin()||catalogPageBusy||catalogView.section!=='duplicates')return;
 const group=catalogView.groups.find(entry=>entry.rows.some(row=>row.id===id));
 const row=group?.rows.find(row=>row.id===id);
 if(!row||catalogPageCompleted.has(id))return;
 let decision='link_variant',payload={variantId};
 if(variantId==='independent'){
  decision='independent';payload={};
 }else if(variantId.startsWith('new:')){
  const familyId=variantId.slice(4);
  const match=catalogVisibleMatches(group).find(item=>item.familyId===familyId);
  if(!match)return;
  const versionLabel=prompt('輸入《'+match.title+'》的新版本名稱',row.versionLabel||'')?.trim();
  if(!versionLabel||versionLabel.length>100){
   if(versionLabel)toast('版本名稱最多 100 字');
   render();return;
  }
  decision='create_variant';payload={familyId,variantLabel:versionLabel};
 }else if(!catalogVisibleMatches(group).some(match=>match.variantId===variantId))return;
 catalogPageChoices.set(id,{decision,ids:[id],payload,versions:{[id]:row.updatedAt}});
 render();
}
function catalogMatchRadio(row,group,match,label=''){
 const choice=catalogPageChoices.get(row.id);
 const selected=choice?.decision==='independent'||choice==='independent'?'independent'
  :choice?.decision==='create_variant'?'new:'+choice.payload.familyId
  :choice?.payload?.variantId||(!choice?(row.defaultTarget||catalogSuggestedTarget(row,group)):'');
 return '<label style="display:inline-flex;align-items:baseline;gap:.5em">'
  +'<input type="radio" style="width:auto;flex:none" name="catalog-match-'+h(row.id)+'" data-catalog-match="'+h(row.id)+'" value="'+h(match.variantId)+'" '+(selected===match.variantId?'checked':'')+'>'
  +'<span>'+label+'</span></label>';
}
function catalogGroupMatches(group){
 const matches=catalogVisibleMatches(group);
 const source=group.rows?.[0];
 const activeRows=(group.rows||[]).filter(row=>row.id&&!catalogPageCompleted.has(row.id));
 const kinds={original:'原版',cover:'翻唱版',live:'現場版',dj:'DJ 版',remix:'混音版'};
 const line=row=>{
  const differences=[];
  if(source&&source.title!==row.title)differences.push('歌名不同：'+source.title+' → '+row.title);
  if(source&&source.artist!==row.artist)differences.push('歌手不同：'+(source.artist||'未標示')+' → '+(row.artist||'未標示'));
  if(source&&(!source.versionLabel||!row.versionLabel))differences.push('版本名稱未完整標示');
  else if(source&&source.versionLabel!==row.versionLabel)differences.push('版本不同：'+source.versionLabel+' → '+row.versionLabel);
  const percent=catalogMatchPercent(row.score);
  const label=h([row.title,row.artist,row.versionLabel||kinds[row.versionKind]||row.versionKind||'版本未標示'].join(' · '))
   +' · 相似候選（'+percent+'%）'+(differences.length?'<small> · '+h(differences.join('；'))+'</small>':'');
  const pickers=activeRows.length>1?'<div class="actions">'+activeRows.map(item=>catalogMatchRadio(item,group,row,h((state.streamers.find(room=>room.id===item.streamerId)?.display_name||item.streamerId||'來源')+' · '+item.artist))).join('')+'</div>':'';
  return '<li>'+(activeRows.length===1?catalogMatchRadio(activeRows[0],group,row,label):label)+pickers+'</li>';
 };
 const families=[...new Map(matches.filter(match=>match.familyId).map(match=>[match.familyId,match])).values()];
 const decisions=activeRows.map(item=>{
  const choice=catalogPageChoices.get(item.id);
  const options=catalogMatchRadio(item,group,{variantId:'independent'},'獨立為一首')
   +families.map(match=>catalogMatchRadio(item,group,{variantId:'new:'+match.familyId},
    h('同一首，不同版本：'+match.title+(choice?.payload?.familyId===match.familyId?' · '+choice.payload.variantLabel:'')))).join('');
  return '<div class="actions">'+(activeRows.length>1?'<small>'+h(item.artist||item.title)+'</small>':'')+options+'</div>';
 }).join('');
 return '<div class="notice"><b>既有共同歌曲</b>'+ (matches.length>1?'<p>有多個比對候選，請用單選鈕選擇版本。</p>':'')
  +(matches.length?'<ul>'+matches.slice(0,3).map(line).join('')+'</ul>':'<p>目前沒有比對候選。</p>')+decisions
  +(matches.length===3&&group.rows?.[0]?button('查看其他比對候選','catalogVersionSource',group.rows[0].id,'tiny'):'')+'</div>';
}
function previewCatalogPage(){
 if(!isSuperAdmin()||catalogView.section!=='duplicates'||catalogPageBusy||catalogView.loading||!catalogView.loaded)return;
 const rows=catalogCheckedPageRows().map(row=>({id:row.id,title:row.title,sourceHash:row.sourceHash,updatedAt:row.updatedAt,target:row.defaultTarget||catalogSuggestedTarget(row),verified:!!row.defaultTarget,manual:catalogPageChoices.get(row.id),choice:catalogPageChoice(row)}));
 if(!rows.length)return toast('請先勾選本頁要通過的歌曲');
 const account=admin,room=state.currentStreamer?.id;
 const page=[catalogView.section,catalogView.page,catalogView.search,catalogView.language,catalogView.pageSize];
 const pending=rows.filter(row=>row.choice!=='later');
 const counts=Object.entries({default:'預設通過',independent:'人工調整',review:'需要人工確認',later:'暫緩'}).map(([key,label])=>label+' '+rows.filter(row=>row.choice===key||key==='independent'&&row.choice==='manual').length+' 筆');
 const waiting=rows.filter(row=>row.choice==='review');
 const list=items=>'<ul>'+items.map(row=>{
  const targetId=row.choice==='manual'?row.manual?.payload?.variantId:row.choice==='default'?row.target:null;
  const group=catalogView.groups?.find(entry=>entry.rows.some(item=>item.id===row.id));
  const match=group?.matches?.find(item=>item.variantId===targetId);
  const newVersion=row.manual?.decision==='create_variant'&&row.manual.payload;
  const family=newVersion&&group?.matches?.find(item=>item.familyId===newVersion.familyId);
  const label=newVersion?'同一首，不同版本：'+(family?.title||row.title)+' · '+newVersion.variantLabel
   :row.manual?.decision==='independent'||row.choice==='independent'?'獨立為一首'
   :match?[match.title,match.artist,match.versionLabel||match.versionKind].filter(Boolean).join(' · '):'';
  return '<li>'+h(row.title+(label?' → '+label:''))+'</li>';
 }).join('')+'</ul>';
 const summary='<p>'+h(counts.join(' · '))+'</p>'
  +(pending.length?'<h3>這次送審</h3>'+list(pending.filter(row=>row.choice!=='review')):'<p>勾選的歌曲都已暫緩。</p>')
  +(waiting.length?'<h3>未指定版本，確認後獨立新增（'+waiting.length+' 筆）</h3>'+list(waiting):'');
 modal('確認本頁審核',summary,pending.length?async()=>{
  if(catalogPageBusy||demo||draft||!isSuperAdmin())throw Error('請在正式管理端確認本頁');
  if(JSON.stringify(page)!==JSON.stringify([catalogView.section,catalogView.page,catalogView.search,catalogView.language,catalogView.pageSize]))throw Error('審核頁已切換，請重新預覽');
  catalogPageBusy=true;
  try{
   const groups=new Map();
   for(const row of pending){
    if(catalogPageCompleted.has(row.id))continue;
    const key=row.choice==='manual'?row.manual:row.choice==='default'?(row.verified?'verified:':'suggested:')+row.target:null;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(row);
   }
   for(const [key,remaining] of groups){
    const manual=typeof key==='object'&&key;
    const decision=manual?manual.decision:key?'link_variant':'independent';
    if(manual&&(remaining.length!==manual.ids.length||remaining.some(row=>manual.versions[row.id]!==row.updatedAt)))throw Error('人工群組已有部分來源變更，請重新選擇整組');
    for(let start=0;start<remaining.length;start+=50){
     if(admin!==account||state.currentStreamer?.id!==room||tab!=='catalog')throw Error('管理身分或頁面已切換，請重新預覽');
     const batch=remaining.slice(start,start+50);
     catalogView.reviewPageCache=null;
     await api({op:'catalogReview',decision,candidateIds:batch.map(row=>row.id),expectedSources:Object.fromEntries(batch.map(row=>[row.id,row.sourceHash])),expectedUpdates:Object.fromEntries(batch.map(row=>[row.id,row.updatedAt])),pageReview:true,...(manual?manual.payload:key?{variantId:key.slice(key.indexOf(':')+1),automatic:key.startsWith('verified:')}:{}),management:true});
     for(const row of batch){catalogPageCompleted.add(row.id);catalogPageChoices.delete(row.id);catalogView.selected.delete(row.id);catalogView.selectedRows.delete(row.id);catalogView.selectedSources.delete(row.id);catalogView.selectedVariants.delete(row.id);}
    }
   }
   invalidateCatalogTabs();await loadCatalogReview();toast('本頁審核完成');
  }finally{catalogPageBusy=false;}
 }:null);
 if(pending.length)$('#modal-form [type=submit]').textContent=waiting.length?'確認通過（含 '+waiting.length+' 筆獨立新增）':'確認本頁審核';
}
// 12.05-CAT.3 疑似重複：每個來源一個區塊，一排清楚的選擇（就是這首／同一首不同版本／獨立新歌／稍後）。
function catalogDupGroupHtml(group){
 const active=(group.rows||[]).filter(row=>row.id&&!catalogPageCompleted.has(row.id));if(!active.length)return '';
 const picked=[...catalogView.selectedRows.values()].filter(row=>row?.groupId===group.id).length;
 const room=id=>state.streamers.find(r=>r.id===id)?.display_name||id||'';
 const kinds={original:'原版',cover:'翻唱',live:'現場版',dj:'DJ 版',remix:'混音版'};
 const matches=catalogVisibleMatches(group),families=[...new Map(matches.filter(m=>m.familyId).map(m=>[m.familyId,m])).values()];
 const src=row=>{
  const checked=catalogView.selected.has(row.id)?'checked':'';
  const meta=[row.artist,row.language,row.performerType,row.versionLabel||'版本未標示'].filter(Boolean).join(' · ');
  const opts=matches.map(m=>catalogMatchRadio(row,group,m,'＝ 就是 '+h([m.artist,m.versionLabel||kinds[m.versionKind]||'原版'].filter(Boolean).join(' · '))+' <em>'+catalogMatchPercent(m.score)+'%</em>')).join('')
   +families.map(m=>catalogMatchRadio(row,group,{variantId:'new:'+m.familyId},'＋ 同一首・新版本')).join('')
   +catalogMatchRadio(row,group,{variantId:'independent'},'✦ 獨立新的一首');
  return '<div class="dup-src"><div class="dup-src-head"><label class="catalog-check"><input type="checkbox" data-catalog-review="'+h(row.id)+'" '+checked+' aria-label="選取 '+h(row.title)+'"></label><div class="dup-src-info"><b>'+h(room(row.streamerId))+'</b><small>'+h(meta)+'</small>'+catalogPageRowStatus(row)+'</div></div>'
   +'<div class="dup-opts">'+opts+'</div><div class="dup-links">'+button('編輯','catalogCandidateEdit',row.id,'tiny cf-link')+button('指定其他歌曲／版本','catalogVersionSource',row.id,'tiny cf-link')+catalogPageRowActions(row).replace(/class="tiny"/g,'class="tiny cf-link"')+'</div></div>';
 };
 return '<section class="catalog-candidate-group dup-card"><h3><label class="catalog-check"><input type="checkbox" data-catalog-group="'+h(group.id)+'" '+(picked>=group.total?'checked':'')+' aria-label="全選本組" aria-checked="'+(picked&&picked<group.total?'mixed':picked>=group.total?'true':'false')+'"></label>《'+h(active[0].title)+'》<span class="dup-count">'+group.total+' 筆</span></h3>'
  +(matches.length?'':'<p class="dup-none">共同曲庫還沒有這首，可直接獨立新增。</p>')
  +active.map(src).join('')
  +(group.rows.length<group.total?button('載入更多','catalogGroupMore',group.id,'tiny cf-link'):'')
  +(active.length>=2?'<div class="dup-group-acts"><small>勾選 2 筆以上：</small>'+button('合併為同一首','catalogGroupDecision',group.id,'tiny','data-decision="confirm_same" '+(picked<2?'disabled':''))+button('同一首・不同版本','catalogGroupDecision',group.id,'tiny','data-decision="different_versions" '+(picked<2?'disabled':''))+'</div>':'')
  +'</section>';
}
function catalogReviewHtml(){
 const sections=isSuperAdmin()?[['singles','單筆待審'],['duplicates','疑似重複'],['confirmed','已確認歌曲'],['approved','版本關係'],['issues','問題回報'],['templates','設定'],['history','變更紀錄']]:[['approved','瀏覽曲庫'],['issues','我的問題回報']];
 const status=catalogView.section,counts=catalogView.counts||{},tabs='<div class="tabs">'+sections.map(([key,label])=>button(label+(counts[key]!=null?'（'+counts[key]+'）':''),'catalogSection',key,status===key?'active':'')).join('')+'</div>';
 if(status==='templates')return tabs+catalogTemplateHtml();
 if(status==='confirmed')return tabs+button('查看／管理已確認歌曲','catalogConfirmed','','primary');
 const room=id=>state.streamers.find(r=>r.id===id)?.display_name||id||'';
 const rowHtml=row=>{
  if(catalogPageCompleted.has(row.id))return '';
  const duplicate=status==='duplicates';
  const checked=catalogView.selected.has(row.id)?'checked':'';
  const metadata=[room(row.streamerId),row.language,row.performerType,row.versionLabel||(duplicate?'版本未標示':'')].filter(Boolean).join(' · ');
  return '<div class="song catalog-row catalog-review-source">'
   +'<label class="catalog-check"><input type="checkbox" data-catalog-review="'+h(row.id)+'" '+checked+' aria-label="選取 '+h(row.title)+'"></label>'
   +'<div class="info"><b>'+h(row.title)+'｜'+h(row.artist)+'</b><small>'+h(metadata)+'</small>'
   +(row.preferredFamily?'<small>主播指定：同一首，但不同版本</small>':'')
   +(duplicate?catalogPageRowStatus(row):'')+'</div>'
   +'<div class="actions catalog-review-source-actions">'+button('編輯','catalogCandidateEdit',row.id,'tiny')
   +button(row.preferredFamily?'指定共同作品／版本':'關聯既有共同歌曲／版本','catalogVersionSource',row.id,'tiny')
   +(duplicate?catalogPageRowActions(row):'')+'</div></div>';
 };
 let entries='',actions='';
 if(status==='singles'){
  entries=catalogView.items.map(row=>'<section class="catalog-single-candidate">'+rowHtml(row)+'</section>').join('');
  actions=button('批次通過單筆待審','catalogReviewAction','approve_new','',catalogView.selected.size?'':'disabled')+button('人工指定同一首','catalogReviewSame','','',catalogView.selected.size>=2?'':'disabled');
 }else if(status==='duplicates'){
  entries=(catalogView.groups||[]).map(catalogDupGroupHtml).join('');
 }else if(status==='approved'){
  // 12.05-CAT.1 共同曲庫改版：每首直接「＋加入」、已在歌本用標記、勾選後底部浮出批次列。
  const nSel=catalogView.versionSelected?.size||0;
  // 12.16-BATCH.1 批次加入：列表上方固定顯示已選幾首與「一併加入」，底部浮動列避開右下角泡泡；可跨頁勾選。
  const pageRows=(catalogView.items||[]).flatMap(f=>f.variants||[]).filter(v=>!v.alreadyAdded),pageAll=pageRows.length&&pageRows.every(v=>catalogView.versionSelected?.has(String(v.variantId||v.id)));
  actions='<div class="cf-listhead"><span>共 '+(catalogView.total||0)+' 筆</span>'+(pageAll?button('取消本頁','relationUnselectPage','','tiny cf-link'):button('選取本頁'+(pageRows.length?'（'+pageRows.length+' 首）':''),'relationSelectPage','','tiny cf-link',pageRows.length?'':'disabled'))
   +(nSel?'<span class="cf-selcount" role="status" aria-live="polite">已選 '+nSel+' 首</span>'+button('一併加入歌本','relationAdd','','tiny primary cf-head-add'):'<small class="cf-selhint">勾選多首可一次加入，換頁也會保留勾選</small>')+'</div>'
   +(nSel?'<div class="cf-batchbar" role="region" aria-label="批次操作"><b>已選 '+nSel+' 首</b>'+button('一併加入歌本','relationAdd','','tiny primary')+button('加入待練','relationPractice','','tiny')+button('取消','relationClear','','tiny cf-link')+'</div>':'');
  const kindName={cover:'翻唱',original:'原版',live:'現場版',remix:'混音版',dj:'DJ版'};
  entries=catalogView.items.map(f=>{const vs=f.variants||[];return '<section class="catalog-family cf-card'+(vs.length>1?' cf-multi':'')+'"><h3>'+h(f.title)+(vs.length>1?'<small class="cf-count">'+vs.length+' 個版本</small>':'')+'</h3>'+vs.map(v=>{
   const ver=v.versionLabel||kindName[v.versionKind]||v.versionKind||'原版';
   const meta=[v.artist,v.performerDetail,v.language,v.performerType,v.versionNote].filter(Boolean).join(' · ');
   const more=isSuperAdmin()?'<details class="rel-more"><summary aria-label="更多">⋯</summary><div class="rel-more-pop">'+button('編輯','relationEdit',v.id,'tiny')+button('拆版本','relationSplit',v.id,'tiny')+button('解除關係','relationUnlink',v.id,'tiny')+button('刪除','relationDelete',v.id,'tiny danger')+button('回報問題','catalogReport',v.id,'tiny')+button(v.hasSharedLyrics?'查看／編輯共同歌詞':'建立共同歌詞','catalogSharedLyrics',v.id,'tiny')+(v.lyricProposalCount?button('有可採用歌詞（'+v.lyricProposalCount+'）','catalogLyricProposals',v.id,'tiny'):'')+'</div></details>':button('回報','catalogReport',v.id,'tiny cf-link','title="回報這首歌的資料問題"');
   const rooms=v.streamerCount>0&&!(v.streamerCount===1&&v.alreadyAdded)?button('👥 '+v.streamerCount+' 位主播','relationRooms',v.id,'tiny cf-link','title="查看哪些主播也有這首"'):'';
   return '<div class="song catalog-variant-row cf-row'+(v.alreadyAdded?' cf-added':'')+'"><label class="catalog-check"><input type="checkbox" data-relation-select="'+h(v.id)+'" '+(v.alreadyAdded?'disabled':catalogView.versionSelected?.has(v.id)?'checked':'')+' aria-label="選取 '+h(f.title)+' '+h(ver)+'"></label>'
    +'<div class="info"><span class="cf-ver">'+h(ver)+'</span><small>'+h(meta)+'</small>'+(tags=>{const list=Array.isArray(tags)?tags.filter(t=>typeof t==='string'&&t):[];return list.length?'<div class="cf-tags" title="加入歌本時會自動帶入這些標籤，之後可在歌曲編輯修改">'+list.map(t=>'<span class="cf-tag">'+h(t)+'</span>').join('')+'</div>':'';})(v.suggestedTags)+'<div class="cf-sub">'+rooms+more+'</div></div>'
    +'<div class="cf-act">'+(v.alreadyAdded?'<span class="cf-chip">✓ 已在歌本</span>':button('＋ 加入','relationAddOne',v.id,'tiny primary cf-add'))+'</div></div>';}).join('')+'</section>';}).join('');
 }else if(status==='issues'){
  const types={song_info:'歌曲資訊',artist_name:'歌手名稱',performer_type:'歌手分類',language:'語言',version_type:'版本類型',missing_version:'缺少版本',version_relation:'版本關係',duplicate:'疑似重複',other:'其他'};
  entries=catalogView.items.map(r=>'<div class="song"><div class="info"><b>'+h(r.title)+' · '+h(types[r.issueType]||r.issueType)+'</b><small>'+h([room(r.streamerId),({pending:'待處理',processing:'處理中',fixed:'已修正',declined:'不採用'})[r.status]||r.status,time(r.createdAt)].join(' · '))+'</small><p>'+h(r.description||'')+'</p>'+(r.suggestion?'<p>建議：'+h(r.suggestion)+'</p>':'')+'</div>'+(isSuperAdmin()?'<div class="actions">'+button('處理歌曲／版本','catalogIssueOpen',r.id,'tiny')+['pending','processing','fixed','declined'].map(s=>button(({pending:'待處理',processing:'處理中',fixed:'已修正',declined:'不採用'})[s],'catalogIssueStatus',r.id,'tiny','data-status="'+s+'"')).join('')+'</div>':'')+'</div>').join('');
 }else entries=catalogView.items.map(row=>'<div class="song"><div class="info"><b>'+h(eventDescription(row,{playerName,songName:id=>song(id)?.title,roomName:room}))+'</b><small>'+h(time(row.createdAt||row.created_at))+'</small><details><summary>技術詳情</summary><pre>'+h(JSON.stringify(row,null,2))+'</pre></details></div></div>').join('');
 if(status==='duplicates'&&typeof requestAnimationFrame==='function')requestAnimationFrame(()=>{document.querySelectorAll('[data-catalog-group]').forEach(box=>{box.indeterminate=box.getAttribute('aria-checked')==='mixed';});});
 const relationFilters=status==='approved'?membershipTabs(catalogView,'catalogMembership')+'<select id="catalog-review-language" aria-label="語言篩選">'+[['','全部語言'],...(catalogView.filterOptions?.languages||[]).map(x=>[x,x])].map(([key,label])=>'<option value="'+h(key)+'" '+(catalogView.language===key?'selected':'')+'>'+h(label)+'</option>').join('')+'</select><select id="catalog-review-version" aria-label="版本篩選">'+versionOptions(catalogView.filterOptions,catalogView)+'</select>':'';
 const lyricFilter=status==='approved'?'<select id="catalog-lyrics-filter" aria-label="共同歌詞篩選">'+[['all','歌詞：全部'],['with','有共同歌詞'],['without','沒有共同歌詞'],...(isSuperAdmin()?[['proposals','有可採用歌詞']]:[])].map(([key,label])=>'<option value="'+key+'" '+(catalogView.lyricsFilter===key?'selected':'')+'>'+label+'</option>').join('')+'</select>':'';
 const languageSelect='<select id="catalog-review-language" aria-label="語言篩選">'+[['','全部語言'],...(catalogView.filterOptions?.languages||[]).map(x=>[x,x])].map(([key,label])=>'<option value="'+h(key)+'" '+(catalogView.language===key?'selected':'')+'>'+h(label)+'</option>').join('')+'</select>';
 if(status==='duplicates'){
  const checked=catalogCheckedPageRows();
  actions=button('✓ 套用勾選的 '+checked.length+' 筆','catalogPagePreview','','tiny primary',!checked.length||catalogPageBusy||catalogView.loading?'disabled':'')
   +'<small>每筆照你點選的方式處理，按下後會先預覽</small>'+actions;
 }
 const toolbar=status==='issues'?'<div class="toolbar catalog-review-toolbar"><select id="catalog-issue-filter" aria-label="問題回報狀態">'+[['pending','待處理'],['processing','處理中'],['fixed','已修正'],['declined','不採用'],['all','全部']].map(([key,label])=>'<option value="'+key+'" '+(catalogView.issueStatus===key?'selected':'')+'>'+label+'</option>').join('')+'</select></div>':'<div class="toolbar catalog-review-toolbar catalog-compact-toolbar"><div class="catalog-search-row"><input id="catalog-review-search" type="search" aria-label="搜尋共同曲庫" placeholder="歌名、歌手、語言、演唱類型、版本、歌詞" value="'+h(catalogView.search||'')+'">'+button('搜尋','catalogFilter')+'</div>'+(['singles','duplicates'].includes(status)?'<div class="catalog-language-selection-row">'+languageSelect:relationFilters+lyricFilter)+(['singles','duplicates'].includes(status)?'<div class="catalog-selection-row">'+button('選取本頁','catalogSelectPage')+button('選取目前結果','catalogSelectAll')+button('取消選取','catalogClear')+'<small>已選 '+catalogView.selected.size+' 筆</small></div></div>':'')+'</div>';
 return tabs+toolbar+'<div class="actions catalog-batch-actions">'+actions+'</div>'+(catalogView.error?'<p class="error">'+h(catalogView.error)+'</p>':'')+(status==='approved'?sortControl('catalog'):'')+'<div id="catalog-review-list">'+(entries||blank(catalogView.loading?'正在讀取…':'沒有待處理資料'))+'</div>'+catalogPager(catalogView,'catalogPage');
}
async function scanCatalogCandidates(){
 if(!isSuperAdmin()||catalogView.scanning)return;
 if(demo||draft)return toast('預覽模式不會掃描正式歌本');
 if(catalogView.scanComplete){catalogView.scanCursor='';catalogView.scanTotal=0;catalogView.scanComplete=false;}
 catalogView.scanning=true;render();
 try{const r=await api({op:'catalogScan',afterSongId:catalogView.scanCursor,limit:100,management:true});
  catalogView.scanTotal+=Number(r.processed)||0;catalogView.scanCursor=r.nextCursor||'';catalogView.scanComplete=!r.nextCursor;
  catalogView.loaded=false;await loadCatalogReview();toast(catalogView.scanComplete?'候選掃描完成，等待總裁審核':'本批候選已完成，可繼續掃描下一批');
 }catch(err){toast(err.message);}finally{catalogView.scanning=false;if(['catalog','settings'].includes(tab))render();}
}
function catalogTemplateHtml(){
 const data=catalogView.templates;if(!data)return `<p>${catalogView.loading?'正在讀取模板…':h(catalogView.error||'尚未載入模板')}</p>`;
 return '<div class="cf-templates">'+[['language','語言',data.languages||[]],['performerType','演唱者類型',data.performerTypes||[]]].map(([kind,label,rows])=>`<section class="cf-tpl"><h3>${label}${button('＋ 新增','catalogTemplateAdd',kind,'tiny cf-link')}</h3><div class="cf-tpl-chips">${rows.map(row=>`<button type="button" class="cf-tpl-chip${row.active===false?' off':''}" data-act="catalogTemplateEdit" data-id="${h(row.id)}" data-kind="${kind}" title="點一下編輯">${h(row.name)}${row.active===false?' · 停用':''}</button>`).join('')||'<small>還沒有項目</small>'}</div></section>`).join('')+'<p class="muted"><small>點標籤可編輯或停用。</small></p></div>';
}
// 總裁號：共同曲庫有待審時，分頁旁顯示紅點（60 秒內不重複查，只拉 1 筆取計數）
const catalogPending={n:0,at:0,busy:false};
function catalogDotHtml(){return isSuperAdmin()&&catalogPending.n>0?' <span class="menu-pending-dot catalog-pending-dot" aria-label="共同曲庫有待審核"></span>':'';}
function catalogPendingSet(counts){if(!counts)return;const n=Number(counts.singles||0)+Number(counts.duplicates||0);if(n===catalogPending.n)return;catalogPending.n=n;const tabBtn=document.querySelector('.admin-section-tabs [data-act=adminTab][data-id=catalog]');if(tabBtn){tabBtn.querySelector('.catalog-pending-dot')?.remove();if(n>0&&isSuperAdmin())tabBtn.insertAdjacentHTML('beforeend',catalogDotHtml());}}
async function probeCatalogPending(){if(!admin||demo||draft||!isSuperAdmin()||catalogPending.busy||Date.now()-catalogPending.at<60000)return;catalogPending.busy=true;catalogPending.at=Date.now();try{const r=await api({op:'catalogReviewList',status:'singles',limit:1,offset:0,management:true});catalogPendingSet(r?.counts);}catch{}finally{catalogPending.busy=false;}}
async function loadCatalogReview(){
 if(!admin||tab!=='catalog'||catalogView.loading)return;
 if(catalogView.section==='confirmed'){catalogView.loaded=true;render();return;}
 if(demo||draft){catalogView.error='預覽模式不會寫入正式共同曲庫';catalogView.loaded=true;render();return;}
 catalogView.loading=true;catalogView.error='';
 const section=catalogView.section,page=catalogView.page,size=catalogView.pageSize||20,query=catalogView.search||'',language=catalogView.language||'',versionKind=catalogView.versionKind||'',versionLabel=catalogView.versionLabel||'',membership=catalogView.membership,sort=catalogView.sort,lyricsFilter=catalogView.lyricsFilter||'all',streamerId=state.currentStreamer?.id;
 const current=()=>!!admin&&tab==='catalog'&&catalogView.section===section&&catalogView.page===page&&(catalogView.pageSize||20)===size&&(catalogView.search||'')===query&&(catalogView.language||'')===language&&(catalogView.versionKind||'')===versionKind&&(catalogView.versionLabel||'')===versionLabel&&catalogView.membership===membership&&catalogView.sort===sort&&(catalogView.lyricsFilter||'all')===lyricsFilter&&state.currentStreamer?.id===streamerId;
 const reviewCacheKey=['singles','duplicates'].includes(section)?JSON.stringify([admin?.accountId,admin?.sessionId,streamerId,section,query,language,page,size]):null;
 try{const cached=reviewCacheKey&&catalogView.reviewPageCache?.key===reviewCacheKey&&Date.now()-catalogView.reviewPageCache.at<15000;
  const response=cached?catalogView.reviewPageCache.response:section==='templates'?await api({op:'catalogTemplates',management:true}):await api({op:section==='issues'?'catalogIssues':'catalogReviewList',status:section==='approved'?'families':section==='issues'?catalogView.issueStatus:section,limit:size,offset:page*size,q:query,language,versionKind,versionLabel,membership,sort,lyricsFilter,management:true});
  if(!current())return;
  if(reviewCacheKey&&!cached)catalogView.reviewPageCache={key:reviewCacheKey,response,at:Date.now()};
  const languageScope=JSON.stringify([admin?.accountId,admin?.sessionId,state.currentStreamer?.spaceId,streamerId]);
  if(['singles','duplicates'].includes(section)){
   if(catalogView.languageFacets?.scope!==languageScope||Date.now()-catalogView.languageFacets.at>60000){
    const facets=await api({op:'catalogReviewList',status:'families',membership:'all',limit:1,offset:0,management:true});
    if(!current())return;
    catalogView.languageFacets={scope:languageScope,at:Date.now(),filters:facets.filters||{}};
   }
   catalogView.filterOptions=catalogView.languageFacets.filters;
  }
  if(section==='approved'){catalogView.filterOptions=response.filters||{};catalogView.languageFacets={scope:languageScope,at:Date.now(),filters:catalogView.filterOptions};}
  if(section==='templates')catalogView.templates=response;
  else{catalogView.groups=section==='duplicates'?response.items||[]:[];catalogView.items=section==='duplicates'?catalogView.groups.flatMap(g=>g.rows||[]):response.items||[];catalogView.counts=response.counts||catalogView.counts;if(typeof catalogPendingSet==="function"){catalogPendingSet(catalogView.counts);catalogPending.at=Date.now();}catalogView.total=response.total||0;catalogView.hasMore=!!response.hasMore;}
  catalogView.loaded=true;
 }catch(err){if(current()){catalogView.error=err.message;catalogView.loaded=true;}}finally{catalogView.loading=false;if(tab==='catalog')render();}
}
async function catalogReviewAction(decision,ids=[...catalogView.selected],target={}){
 if(catalogPageBusy)return;
 if(!isSuperAdmin()||!ids.length)return toast('請先選擇待審歌曲');
 if(ids.length>50)return toast('一次請選最多 50 筆，確保整批在同一交易完成');
 if(demo||draft)throw Error('請在正式管理端審核');
 const expectedSources=Object.fromEntries(ids.map(id=>[id,catalogView.selectedSources.get(id)]));
 if(Object.values(expectedSources).some(v=>!v))throw Error('候選資料已更新，請重新選取');
 const {confirmation,...payload}=target;
 if(catalogView.section==='duplicates'&&['confirm_same','different_versions','independent','link_variant','create_variant'].includes(decision)){
  const visible=catalogPageRows();
  if(!ids.every(id=>visible.some(row=>row.id===id)))throw Error('本頁預覽只接受目前頁面的候選');
  const planned={decision,ids:[...ids],payload,versions:Object.fromEntries(visible.filter(row=>ids.includes(row.id)).map(row=>[row.id,row.updatedAt]))};
  for(const id of ids)catalogPageChoices.set(id,planned);
  toast('已加入本頁預覽，確認後送出');render();return;
 }
 if(!confirm(confirmation||'只處理已選 '+ids.length+' 筆？原歌本、私有設定與自訂歌詞保留。'))return;
 await api({op:'catalogReview',decision,candidateIds:ids,expectedSources,...payload,management:true});
 for(const id of ids){catalogView.selected.delete(id);catalogView.selectedRows.delete(id);catalogView.selectedSources.delete(id);catalogView.selectedVariants.delete(id);}
 invalidateCatalogTabs();await loadCatalogReview();toast('已完成 '+ids.length+' 筆審核');
}
async function openSharedBrowse(reviewIds=null,linkSongId=null){
 if(!isAdmin())return;
 sharedBrowse.relationSelection=false;sharedBrowse.membership='missing';sharedBrowse.membershipViews.clear();sharedBrowse.versionKind='';sharedBrowse.versionLabel='';clearTimeout(catalogBrowseTimer);
 sharedBrowse.reviewIds=Array.isArray(reviewIds)&&reviewIds.length?reviewIds:null;sharedBrowse.linkSongId=linkSongId;sharedBrowse.addMode=tab==='songs'&&!sharedBrowse.reviewIds&&!linkSongId;if(sharedBrowse.addMode||linkSongId)sharedBrowse.inactive=false;
 sharedBrowse.selected.clear();sharedBrowse.selectedRows.clear();sharedBrowse.q='';sharedBrowse.language='';sharedBrowse.performerType='';sharedBrowse.searchMode='metadata';sharedBrowse.page=0;sharedBrowse.items=[];sharedBrowse.suggestions=[];sharedBrowse.error='';
 const languages=await catalogTemplateChoices('languages','',['華語','台語','粵語','英文','日文','韓文','其他']),types=await catalogTemplateChoices('performerTypes','',['女歌手','男歌手','團體','合唱','其他']);
 modal(sharedBrowse.reviewIds?'同一首：選擇現有歌曲或不同版本':'從共同曲庫選歌',`<div id="catalog-suggestions"></div><div class="catalog-browse-filters catalog-browse-toolbar"><input type="search" id="catalog-browse-q" value="" placeholder="🔍 搜尋歌名或歌手" aria-label="搜尋共同曲庫"><select id="catalog-browse-mode" aria-label="搜尋範圍"><option value="metadata">搜歌名／歌手</option><option value="lyrics">搜歌詞</option></select><select id="catalog-browse-language" aria-label="語言篩選"><option value="">所有語言</option>${languages.map(v=>'<option value="'+h(v)+'">'+h(v)+'</option>').join('')}</select><select id="catalog-browse-performer" aria-label="歌手類型篩選"><option value="">所有歌手類型</option>${types.map(v=>'<option value="'+h(v)+'">'+h(v)+'</option>').join('')}</select></div><div id="catalog-browse-list" aria-live="polite">${blank('讀取中…')}</div>`);
 if(sharedBrowse.reviewIds?.length===1)loadCatalogSuggestions(sharedBrowse.reviewIds[0]);
 await loadSharedBrowse(0);
}
async function loadCatalogSuggestions(candidateId){
 try{const rows=await api({op:'catalogSuggestions',candidateId,management:true});if(sharedBrowse.reviewIds?.[0]!==candidateId||!$('#catalog-suggestions'))return;
  sharedBrowse.suggestions=rows||[];$('#catalog-suggestions').innerHTML=rows.length?'<h3>可能相同的共同歌曲（僅供參考，不會自動合併）</h3>'+rows.map(row=>'<div class="song"><div class="info"><b>'+h(row.title)+' · '+h(row.artist)+'</b><small>'+h([row.versionLabel,row.language,row.performerType].filter(Boolean).join(' · '))+'</small></div><div class="actions">'+button('同一版本','catalogSuggestionTarget',row.variantId,'tiny','data-mode="link_variant"')+button('不同版本','catalogSuggestionTarget',row.variantId,'tiny','data-mode="create_variant"')+'</div></div>').join(''):'';
 }catch{const holder=$('#catalog-suggestions');if(holder)holder.textContent='可在下方搜尋共同歌曲。';}
}
async function chooseCatalogSuggestion(variantId,mode){const row=sharedBrowse.suggestions?.find(x=>x.variantId===variantId);if(!row||!sharedBrowse.reviewIds?.length)return;const label=mode==='create_variant'?prompt('請輸入新版本名稱（例如現場版、翻唱版）','新版本'):'';if(mode==='create_variant'&&!label?.trim())return;await catalogReviewAction(mode,sharedBrowse.reviewIds,mode==='create_variant'?{familyId:row.familyId,variantLabel:label.trim()}:{variantId});$('#dialog').close();}
function sharedBrowseHtml(){
 if(sharedBrowse.error)return `<p class="error">${h(sharedBrowse.error)}</p><p class="muted">本主播仍可從「新增歌曲」建立新歌。</p>`;
 const rows=sharedBrowse.items.map(row=>{const id=String(row.variantId||row.id||''),label=[row.title,row.artist,row.language,row.performerType,row.versionLabel].filter(Boolean).join(' · ');
  const plain=!sharedBrowse.reviewIds&&!sharedBrowse.linkSongId;
  const superBtns=(row.active===false&&isSuperAdmin()?button('重新啟用','catalogRestore',id):'')+(isSuperAdmin()&&!sharedBrowse.addMode&&!sharedBrowse.linkSongId?button('編輯主資料','catalogMetadata',id)+button('編輯共同歌詞','catalogSharedLyrics',id):'');
  const main=sharedBrowse.linkSongId?button('綁定此版本','catalogLinkFromBrowse',id,'tiny primary'):sharedBrowse.reviewIds?button('關聯此版本','catalogChooseTarget',id,'tiny','data-mode="link_variant"')+button('歸為新版本','catalogChooseTarget',id,'tiny','data-mode="create_variant"'):row.alreadyAdded?'<span class="cf-chip">✓ 已在歌本</span>':button('＋ 加入','catalogAddOne',id,'tiny primary cf-add');
  const links=plain?(!row.alreadyAdded&&isAdmin()?button('🎓 加入待練','pzFromCatalog',id,'tiny cf-link','title="加入待練區（不會上架）"'):'')+button('回報','catalogReport',id,'tiny cf-link'):'';
  return `<div class="song catalog-row cf-row${row.alreadyAdded?' cf-added':''}">${plain?`<label class="catalog-check"><input type="checkbox" data-catalog-variant="${h(id)}" ${sharedBrowse.selected.has(id)?'checked':''} ${row.alreadyAdded&&(sharedBrowse.addMode||!isSuperAdmin())?'disabled':''} aria-label="選取 ${h(label)}"></label>`:''}<div class="info"><b>${h(row.title)}</b> <span class="cf-ver">${h(row.versionLabel||'原版')}</span><small>${h([row.artist,row.language,row.performerType].filter(Boolean).join(' · '))}</small>${(tags=>{const list=Array.isArray(tags)?tags.filter(t=>typeof t==='string'&&t):[];return list.length?'<div class="cf-tags" title="加入歌本時會自動帶入這些標籤，之後可在歌曲編輯修改">'+list.map(t=>'<span class="cf-tag">'+h(t)+'</span>').join('')+'</div>':'';})(row.suggestedTags)}${links||superBtns?'<div class="cf-sub">'+links+superBtns+'</div>':''}</div><div class="cf-act">${main}</div></div>`;
 }).join('')||blank(sharedBrowse.loading?'搜尋中…':'查無符合的共同歌曲');
 return '<div class="pk-bar">'+membershipTabs(sharedBrowse,'sharedMembership')+'<select data-shared-version aria-label="共同曲庫版本">'+versionOptions(sharedBrowse.filterOptions,sharedBrowse)+'</select></div>'+`<div class="actions pk-head">${sortControl('shared')}${sharedBrowse.reviewIds||sharedBrowse.linkSongId?'':'<span class="cf-listhead"><span>共 '+(sharedBrowse.total||0)+' 筆</span>'+button('選取本頁','catalogSharedPage','','tiny cf-link')+(isSuperAdmin()?button('選取全部 '+sharedBrowse.total+' 筆','catalogSharedAll','','tiny cf-link'):'')+'</span>'}${isSuperAdmin()&&!sharedBrowse.addMode&&!sharedBrowse.linkSongId?button(sharedBrowse.inactive?'回已確認歌曲':'查看已停用歌曲','catalogInactive'):''}</div><div class="catalog-list">${rows}</div>${catalogPager(sharedBrowse,'catalogBrowsePage')}${sharedBrowse.reviewIds||sharedBrowse.linkSongId?'':`${sharedBrowse.selected.size?'<div class="cf-batchbar cf-in-dialog" role="region" aria-label="批次操作"><b>已選 '+sharedBrowse.selected.size+' 首</b>'+button('一併加入歌本','catalogBatchAdd','','tiny primary')+button('加入待練','catalogPractice','','tiny')+'</div>':''}<div class="actions catalog-add-actions">${isSuperAdmin()&&!sharedBrowse.addMode?button('確認是同一版本','catalogSameVersions','','tiny',sharedBrowse.selected.size>1?'':'disabled')+button('停用／刪除共同歌曲','catalogDeactivate','','tiny danger',sharedBrowse.selected.size?'':'disabled')+button('歸為同一歌曲的版本','catalogMerge','','tiny',sharedBrowse.selected.size>1?'':'disabled'):''}</div>`}`;
}
function renderSharedBrowse(){const holder=$('#catalog-browse-list');if(holder)holder.innerHTML=sharedBrowseHtml();}
async function loadSharedBrowse(page=0){
 if(!$('#catalog-browse-list'))return;
 const generation=++sharedBrowse.generation;sharedBrowse.page=Math.max(0,page);sharedBrowse.loading=true;sharedBrowse.error='';renderSharedBrowse();
 if(demo||draft){sharedBrowse.loading=false;sharedBrowse.error='預覽模式無共同曲庫；可照常編輯本主播歌曲';renderSharedBrowse();return;}
 try{const r=await api({op:'catalogSearch',q:sharedBrowse.q.trim(),language:sharedBrowse.language,performerType:sharedBrowse.performerType,searchMode:sharedBrowse.searchMode,membership:sharedBrowse.membership,sort:sharedBrowse.sort,versionKind:sharedBrowse.versionKind,versionLabel:sharedBrowse.versionLabel,...(sharedBrowse.inactive?{inactive:true}:{}),limit:sharedBrowse.pageSize||20,offset:sharedBrowse.page*(sharedBrowse.pageSize||20),management:true});if(generation!==sharedBrowse.generation)return;
  sharedBrowse.items=r.items||[];sharedBrowse.total=r.total||0;sharedBrowse.hasMore=!!r.hasMore;sharedBrowse.filterOptions=r.filters||sharedBrowse.filterOptions;
 }catch(err){if(generation!==sharedBrowse.generation)return;sharedBrowse.error=err.message;sharedBrowse.items=[];}
 finally{if(generation===sharedBrowse.generation){sharedBrowse.loading=false;renderSharedBrowse();}}
}
async function chooseCatalogTarget(variantId,mode){if(!isSuperAdmin()||!sharedBrowse.reviewIds?.length)return;const row=sharedBrowse.items.find(x=>String(x.variantId||x.id)===String(variantId));if(!row)return;
 const label=mode==='create_variant'?prompt('請輸入版本名稱（例如現場版、翻唱版）','新版本'):'';if(mode==='create_variant'&&!label?.trim())return;
 const target=mode==='create_variant'?{familyId:row.familyId,variantLabel:label.trim()}:{variantId};
 await catalogReviewAction(mode,sharedBrowse.reviewIds,target);$('#dialog').close();}
async function linkFromSharedBrowse(variantId){if(!isAdmin()||!sharedBrowse.linkSongId)return;const selected=sharedBrowse.items.find(x=>String(x.variantId||x.id)===variantId);if(!selected)return;const info=await api({op:'catalogLinkInfo',songId:sharedBrowse.linkSongId,management:true});if(info.variantId===variantId)return toast('這首歌已綁定這個版本');if(!confirm('將《'+(song(info.songId)?.title||'歌曲')+'》綁定《'+selected.title+'》· '+(selected.versionLabel||'原版')+'？原歌曲與歷史紀錄保留。'))return;await api({op:'catalogLinkSong',songId:info.songId,variantId,expectedSource:info.sourceHash,expectedVariant:info.variantId||null,management:true});$('#dialog').close();await refresh(true);invalidateCatalogTabs();toast('共同曲庫關聯已更新');}
async function showOtherSingers(songId){if(!isAdmin())return;const item=song(songId);if(!item?.catalogFamilyId)return toast('這首歌尚未綁定共同曲庫');const variants=await api({op:'catalogFamilySingers',familyId:item.catalogFamilyId,management:true});modal('誰也會唱 · '+item.title,(variants||[]).map(v=>'<div class="song"><div class="info"><b>'+h(v.versionLabel||'原版')+' · '+h(v.artist)+'</b><small>'+h((v.rooms||[]).map(r=>r.name+(r.streamerId===state.currentStreamer.id?'（我）':'')).join('、')||'目前沒有主播')+'</small></div></div>').join('')||blank());}
function openCatalogIssueForm(row){if(!isAdmin()||!row?.familyId)return;modal('回報共同曲庫問題','<p>《'+h(row.title)+'》 · '+h(row.artist)+'</p>'+nativeSelect('issueType','問題類型',[['song_info','歌曲資訊錯誤'],['artist_name','歌手名稱錯誤'],['performer_type','歌手分類錯誤'],['language','語言錯誤'],['version_type','原唱／翻唱版本錯誤'],['missing_version','缺少其他版本'],['version_relation','版本關係錯誤'],['duplicate','疑似重複'],['other','其他']],'other')+area('description','補充說明','')+area('suggestion','建議修改',''),async f=>{await api({op:'catalogIssueReport',familyId:row.familyId,variantId:row.variantId||null,issueType:f.get('issueType'),description:f.get('description'),suggestion:f.get('suggestion'),management:true});toast('已送出問題回報');});}
function reportCatalogIssue(variantId){const row=catalogView.items.flatMap(f=>f.variants||[]).find(x=>String(x.variantId||x.id)===variantId)||sharedBrowse.items.find(x=>String(x.variantId||x.id)===variantId);openCatalogIssueForm(row);}
function reportCatalogSong(songId){const s=song(songId);if(s?.catalogFamilyId)openCatalogIssueForm({familyId:s.catalogFamilyId,variantId:s.catalogVariantId,title:s.title,artist:s.artist});}
async function openCatalogIssueTarget(issueId){if(!isSuperAdmin())return;const issue=catalogView.items.find(r=>r.id===issueId);if(!issue)return;if(!issue.variantId){switchCatalogTab('approved');catalogView.search=issue.title||'';catalogView.loaded=false;render();return;}const row=await api({op:'catalogVariantInfo',variantId:issue.variantId,management:true});if(!row)return toast('此版本已不存在，請查看變更紀錄');sharedBrowse.items=[row];await editCatalogMetadata(row.variantId);}
function installImportReportButtons(){if(importKind!=='songs')return;document.querySelectorAll('.import-review-row').forEach((element,i)=>{if(importRows[i]?.catalogMatches?.matches?.length)element.querySelector('.info')?.insertAdjacentHTML('beforeend',button('回報共同曲庫問題','catalogImportReport',String(i),'tiny'));});}
function reportImportCandidate(index){const candidates=importRows[index]?.catalogMatches?.matches||[],id=$('#dialog [data-import-link="'+index+'"]')?.value||$('#dialog [data-import-variant="'+index+'"]')?.value;const row=candidates.find(x=>x.variantId===id);if(!row)return toast('請先選擇要回報的共同版本');openCatalogIssueForm(row);}
function selectRelationRows(rows){for(const row of rows){if(row.alreadyAdded)continue;const id=String(row.variantId||row.id);catalogView.versionSelected.add(id);catalogView.versionRows.set(id,row);}}
// 12.05-UX.1 單首直接加入（跟隨共同歌詞），不跳視窗。
// 12.05-TAGS.2 從共同曲庫加入前先跳視窗選標籤：上面是建議標籤、下面是我的標籤；勾到的建議標籤加入後自動成為我的標籤。
// 主播完全沒有任何標籤時才預先勾建議標籤。多首時：「我的標籤」一次套用到全部，每首一行列出自己的建議標籤，可一鍵全勾／全不勾。
// 已開著的視窗（從共同曲庫選歌、新增歌曲）上用覆蓋層顯示，取消就回到原畫面，不會弄丟正在選的內容。
function catalogAddDialog(rows,{lyrics=false,preset=[],submitLabel='加入',heading='',noSuggest=false,artistTypes=null}={},done){
 rows=rows.filter(Boolean);if(!rows.length)return;
 const mine=songTagVocabulary().filter(t=>t&&t!==NEW_PRACTICE_TAG),fresh=!mine.length,multi=rows.length>1;
 const vid=r=>String(r.variantId||r.id),sug=r=>(Array.isArray(r.suggestedTags)?r.suggestedTags:[]).filter(t=>typeof t==='string'&&t);
 const chip=(name,t,on,note='')=>'<label class="check-row"><input type="checkbox" name="'+h(name)+'" value="'+h(t)+'" '+(on?'checked':'')+'>'+h(t)+(note?'<small class="cat-add-note">'+note+'</small>':'')+'</label>';
 const sugBox=r=>{const tags=sug(r);return tags.length?'<div class="chips cat-add-sug">'+tags.map(t=>chip('sug:'+vid(r),t,fresh||preset.includes(t),mine.includes(t)?'已有':'')).join('')+'</div>':'<small class="muted">這首還沒有建議標籤</small>';};
 const oneSug=multi?[]:sug(rows[0]),mineTags=multi?mine:mine.filter(t=>!oneSug.includes(t));
 const mineBox='<div class="chips cat-add-mine">'+(mineTags.length?mineTags.map(t=>chip('mine',t,!multi&&preset.includes(t))).join(''):'<small class="muted">'+(mine.length?'你的標籤都已列在上面的建議裡':'你還沒有自己的標籤，可以勾建議標籤或在下面輸入')+'</small>')+'</div>';
 const name=r=>'<b>'+h(r.title||'')+'</b>'+(r.artist?'<small> · '+h(r.artist)+'</small>':'');
 // 12.16-BATCH.1 多首：上方「整批標籤」一次套用全部；每首可另外勾我的標籤、輸入這首自己的新標籤，或按 ✕ 這首先不加。
 const ownBox=r=>'<details class="cat-add-own"><summary>這首另外加標籤<small data-own-count></small></summary>'+(mine.length?'<div class="chips">'+mine.map(t=>chip('own:'+vid(r),t,false)).join('')+'</div>':'')+'<input type="text" class="cat-add-owninput" name="ownCustom:'+h(vid(r))+'" maxlength="120" placeholder="這首自己的新標籤，逗號分開" aria-label="《'+h(r.title||'')+'》自己的新標籤"></details>';
 const inner=multi
  ?'<p class="muted">每首至少要有 1 個標籤。勾到的建議標籤，加入後會自動成為你的標籤；已在歌本的歌會自動略過。</p>'
   +'<div class="cat-add-sec"><div class="cat-add-h">整批標籤<small>這裡勾的、填的，會套用到下面全部 <span data-cat-total>'+rows.length+'</span> 首</small></div>'+mineBox+field('customTags','整批新標籤（逗號分開，套用到全部）')+'</div>'
   +'<div class="cat-add-sec"><div class="cat-add-h">各首標籤<small>可各自增減</small><span class="cat-add-bulk"><button type="button" class="tiny cf-link" data-cat-sug-all="1">建議全勾</button><button type="button" class="tiny cf-link" data-cat-sug-all="0">建議全不勾</button></span></div><div class="cat-add-list">'+rows.map(r=>'<div class="cat-add-row" data-cat-row="'+h(vid(r))+'"><div class="cat-add-rowhead"><div class="cat-add-title">'+name(r)+'</div><small class="cat-add-count" data-cat-count></small><button type="button" class="tiny cf-link cat-add-remove" data-cat-remove="'+h(vid(r))+'" title="這首先不加" aria-label="這次不加《'+h(r.title||'')+'》">✕</button></div>'+sugBox(r)+ownBox(r)+'</div>').join('')+'</div><small class="muted cat-add-removed" data-cat-removed hidden></small></div>'
  :'<div class="cat-add-title">'+name(rows[0])+'</div><p class="muted">'+(noSuggest?'至少選 1 個標籤。':'至少選 1 個標籤。勾到的建議標籤，加入後會自動成為你的標籤。')+'</p>'
   +(noSuggest?'':'<div class="cat-add-sec"><div class="cat-add-h">建議標籤</div>'+sugBox(rows[0])+'</div>')
   +'<div class="cat-add-sec"><div class="cat-add-h">我的標籤</div>'+mineBox+field('customTags','其他標籤（逗號分開）')+'</div>';
 // 12.09-PZ.1 待練區上架：歌手分類（男／女歌手…）必選，不預設，避免直接落到「其他」。
 const typeBox=artistTypes?'<div class="cat-add-sec"><div class="cat-add-h">歌手分類<small>必選</small></div><select name="artistType" required><option value="" selected disabled>請選擇歌手分類</option>'+artistTypes.map(t=>{const [v,l]=Array.isArray(t)?t:[t,t];return '<option value="'+h(v)+'">'+h(l)+'</option>';}).join('')+'</select></div>':'';
 const body='<div class="cat-add-form">'+inner+typeBox+(lyrics?nativeSelect('lyricsMode','歌詞方式',[['shared','跟隨共同歌詞'],['copy','複製共同歌詞後自訂'],['own','稍後自行輸入']],'shared'):'')+'</div>';
 const title=heading||(multi?'加入 '+rows.length+' 首到歌本':'加入歌本');
 const removed=new Set(),kept=()=>rows.filter(r=>!removed.has(vid(r)));
 const tagsFor=(f,r,common)=>[...new Set([...f.getAll('sug:'+vid(r)),...f.getAll('own:'+vid(r)),...list(f.get('ownCustom:'+vid(r))||''),...common].map(t=>String(t).trim()).filter(Boolean))].filter(t=>t!==NEW_PRACTICE_TAG);
 const commonTags=f=>[...f.getAll('mine'),...list(f.get('customTags')||'')].map(t=>String(t).trim()).filter(Boolean);
 const collect=f=>{
  const common=commonTags(f),tagsById=new Map(),chosen=kept();
  if(!chosen.length)throw Error('至少要留 1 首歌');
  for(const r of chosen){const tags=tagsFor(f,r,common);if(!tags.length)throw Error(multi?'《'+(r.title||'')+'》還沒有標籤，每首至少選 1 個':'請至少選 1 個標籤');tagsById.set(vid(r),tags);}
  const artistType=artistTypes?String(f.get('artistType')||''):undefined;if(artistTypes&&!artistType)throw Error('請選擇歌手分類（男歌手／女歌手…）');
  return {tagsById,ids:chosen.map(vid),artistType,lyricsMode:lyrics?f.get('lyricsMode')||'shared':'shared'};
 };
 const bindBulk=root=>{
  const form=()=>root.querySelector('form'),title=root.querySelector('.dialog-head h2,h2');
  const recount=()=>{if(!multi)return;const f=form();if(!f)return;const data=new FormData(f),common=commonTags(data),left=kept().length;
   for(const r of rows){const el=root.querySelector('[data-cat-row="'+CSS.escape(vid(r))+'"] [data-cat-count]');if(!el)continue;const n=tagsFor(data,r,common).length;el.textContent=n?n+' 個標籤':'還沒有標籤';el.classList.toggle('cat-add-none',!n);}
   for(const d of root.querySelectorAll('.cat-add-own')){const n=d.querySelectorAll('input[type=checkbox]:checked').length+list(d.querySelector('.cat-add-owninput')?.value||'').length;d.querySelector('[data-own-count]').textContent=n?'（'+n+'）':'';}
   const total=root.querySelector('[data-cat-total]');if(total)total.textContent=left;if(title)title.textContent=heading||'加入 '+left+' 首到歌本';
   const note=root.querySelector('[data-cat-removed]');if(note){note.hidden=!removed.size;note.innerHTML=removed.size?'這次不加 '+removed.size+' 首 <button type="button" class="tiny cf-link" data-cat-restore>全部放回</button>':'';}};
  root.addEventListener('change',recount);root.addEventListener('input',e=>{if(e.target.matches('.cat-add-owninput,[name=customTags]'))recount();});
  root.addEventListener('click',e=>{const b=e.target.closest('[data-cat-sug-all]');if(b){e.preventDefault();for(const i of root.querySelectorAll('.cat-add-sug input'))i.checked=b.dataset.catSugAll==='1';recount();return;}
   const x=e.target.closest('[data-cat-remove]');if(x){e.preventDefault();removed.add(x.dataset.catRemove);const row=x.closest('[data-cat-row]');if(row)row.hidden=true;recount();return;}
   if(e.target.closest('[data-cat-restore]')){e.preventDefault();removed.clear();for(const row of root.querySelectorAll('[data-cat-row]'))row.hidden=false;recount();}});
  recount();
 };
 const dlg=$('#dialog');
 if(!dlg?.open){modal(title,body,async f=>{if(demo||draft)throw Error('預覽模式無法加入共同曲庫');await done(collect(f));},submitLabel);bindBulk(dlg);return;}
 dlg.querySelector('.cat-add-layer')?.remove();
 const layer=document.createElement('div');layer.className='cat-add-layer';
 layer.innerHTML='<form class="cat-add-layer-form" novalidate><div class="dialog-head"><h2>'+h(title)+'</h2><button type="button" data-cat-layer-close aria-label="關閉">✕</button></div><div class="dialog-body">'+body+'<p class="error" data-cat-layer-error></p></div><div class="actions dialog-actions"><button type="button" data-cat-layer-close>取消</button><button type="submit" class="primary">'+h(submitLabel)+'</button></div></form>';
 dlg.append(layer);bindBulk(layer);
 layer.addEventListener('click',e=>{if(e.target.closest('[data-cat-layer-close]')){e.preventDefault();e.stopPropagation();layer.remove();}});
 const form=layer.querySelector('form'),err=layer.querySelector('[data-cat-layer-error]'),ok=layer.querySelector('button[type=submit]');
 form.addEventListener('submit',async e=>{e.preventDefault();e.stopPropagation();err.textContent='';ok.disabled=true;
  try{if(demo||draft)throw Error('預覽模式無法加入共同曲庫');await done(collect(new FormData(form)));layer.remove();}catch(x){err.textContent=x.message||String(x);ok.disabled=false;}});
}
async function applyCatalogAddTags(songIds,tagsById,extra={}){
 if(!songIds?.length)return;await refresh(true);
 const bySong=new Map();
 for(const [vid,tags] of tagsById){const s=state.songs.find(x=>songIds.includes(x.songId)&&String(x.catalogVariantId)===vid);if(s)bySong.set(s.songId,tags);}
 for(const step of catalogTagPlan(bySong))await dispatch('songsBulk',{songIds:step.ids,tagMode:step.mode,tags:step.tags,...extra});
}
// 12.16-BATCH.1 用最少次數寫標籤：每首標籤都一樣就一次；各首不同時，先套共同標籤，再「每個標籤一次」補上，取兩種做法中次數少的。
function catalogTagPlan(bySong){
 const groups=new Map();for(const [id,tags] of bySong){const key=JSON.stringify(tags);if(!groups.has(key))groups.set(key,{tags,ids:[]});groups.get(key).ids.push(id);}
 const byGroup=[...groups.values()].map(g=>({mode:'replace',tags:g.tags,ids:g.ids}));
 if(bySong.size<2)return byGroup;
 const ids=[...bySong.keys()],all=[...bySong.values()],common=all[0].filter(t=>all.every(list=>list.includes(t))),extra=new Map();
 for(const [id,tags] of bySong)for(const t of tags)if(!common.includes(t)){if(!extra.has(t))extra.set(t,[]);extra.get(t).push(id);}
 const byTag=[common.length?{mode:'replace',tags:common,ids}:{mode:'clear',tags:[],ids},...[...extra].map(([t,list])=>({mode:'add',tags:[t],ids:list}))];
 return byTag.length<byGroup.length?byTag:byGroup;
}
// 12.16-BATCH.1 分批（每批 50 首）加入；中途失敗時保留已加入的成果與剩下的勾選，可再按一次繼續。
async function runCatalogBatchAdd(ids,lyricsMode,tagsById){
 let added=0,failure=null,tagError=null;const songIds=[],done=[],total=ids.length;
 for(let i=0;i<total;i+=50){const chunk=ids.slice(i,i+50);if(total>50)toast('加入中… '+Math.min(i+50,total)+'／'+total+' 首');
  try{const r=await api({op:'catalogBatchAdd',variantIds:chunk,lyricsMode,management:true});added+=Number(r?.added)||0;songIds.push(...(r?.songIds||[]));}catch(e){failure=e;break;}
  done.push(...chunk);for(const id of chunk){sharedBrowse.selected.delete(id);sharedBrowse.selectedRows.delete(id);catalogView.versionSelected?.delete(id);catalogView.versionRows?.delete(id);}}
 const finished=new Set(done);for(const row of [...(sharedBrowse.items||[]),...(catalogView.items||[]).flatMap(f=>f.variants||[])])if(finished.has(String(row.variantId||row.id)))row.alreadyAdded=true;
 if(done.length)invalidateCatalogTabs();
 if(songIds.length)try{await applyCatalogAddTags(songIds,tagsById);}catch(e){tagError=e;}
 return {added,skipped:Math.max(0,done.length-added),done:done.length,remaining:total-done.length,failure,tagError};
}
async function quickAddVariant(id,row,tagsById){if(demo||draft)throw Error('預覽模式無法加入共同曲庫');const r=await api({op:'catalogBatchAdd',variantIds:[String(id)],lyricsMode:'shared',management:true});if(row)row.alreadyAdded=true;invalidateCatalogTabs();if(tagsById)await applyCatalogAddTags(r?.songIds,tagsById);else refresh(true).catch(()=>{});toast(Number(r?.added)?'已加入歌本：《'+(row?.title||'')+'》':'這首已經在歌本裡了');}
async function addRelationSongs(){sharedBrowse.selected=new Set(catalogView.versionSelected);sharedBrowse.selectedRows=new Map(catalogView.versionRows);sharedBrowse.relationSelection=true;await addSharedSongs();}
async function addSharedSongs(){
 if(!isAdmin()||!sharedBrowse.selected.size)return;
 const famTitle=id=>{for(const f of catalogView.items||[])for(const v of f.variants||[])if(String(v.id)===id)return f.title;return '';};
 const ids=[...sharedBrowse.selected],rows=ids.map(id=>{const r=sharedBrowse.selectedRows.get(id)||{};return {...r,variantId:id,title:r.title||famTitle(id)};});
 catalogAddDialog(rows,{lyrics:true},async({tagsById,lyricsMode,ids:chosen})=>{
  // 再按一次時只送還沒加入的（前一次已成功的已從勾選中移除）。
  const todo=(chosen||ids).filter(id=>sharedBrowse.selected.has(id));if(!todo.length)return;
  const result=await runCatalogBatchAdd(todo,lyricsMode,tagsById);
  const summary='已加入 '+result.added+' 首'+(result.skipped?'，略過 '+result.skipped+' 首（已在歌本）':'');
  const repaint=()=>{renderSharedBrowse();if(!$('#dialog')?.open)render();else setTimeout(()=>{if(!$('#dialog')?.open)render();},0);};
  if(result.failure){repaint();throw Error(summary+'；還有 '+result.remaining+' 首沒加入（'+(result.failure.message||result.failure)+'）。再按一次「加入」會只加剩下的。');}
  if(sharedBrowse.relationSelection){catalogView.versionSelected?.clear();catalogView.versionRows?.clear();}
  sharedBrowse.relationSelection=false;sharedBrowse.selected.clear();sharedBrowse.selectedRows.clear();repaint();
  toast(summary+(result.tagError?'；標籤沒有全部套用，請到歌本檢查':result.added?'，標籤已套用':''));
 });
}
// 12.12-PHOTO.2：歌詞／練歌筆記視窗（歌詞、我的練歌筆記、照片、AI 分析）。程式碼只在打開時才載入。
const practiceCtx=()=>({api,modal,toast,song,nativeSelect,area,field,dispatch,refresh,demo,draft});
const practiceModule=()=>import('./practice.js?v=12.12-PHOTO.2');
async function editStreamerLyrics(songId,tab,zoneItem){
 if(!isAdmin()||!zoneItem&&!song(songId))return;
 const {openPractice}=await practiceModule();await openPractice(practiceCtx(),songId,tab,zoneItem);
}
// 待練歌上架後，把它的練歌標記與照片搬到歌本那首歌（找不到就留在待練區，不影響上架）。
async function movePracticeNotes(it){
 const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,'');
 const target=(state.songs||[]).find(s=>norm(s.title)===norm(it.title)&&norm(s.artist)===norm(it.artist));
 if(!target||demo||draft)return;
 try{await api({op:'practiceMove',from:'pz:'+it.id,to:target.songId,management:true});}catch(err){toast('練歌筆記沒有搬到歌本：'+err.message);}
}
function catalogVersions(rows){
 const versions=Object.fromEntries(rows.map(row=>[String(row.variantId||row.id||''),row.updatedAt]));
 if(rows.length===0||Object.keys(versions).length!==rows.length||Object.values(versions).some(value=>!value))throw Error('共同資料已更新，請重新搜尋後選取');
 return versions;
}
async function editCatalogMetadata(variantId){
 if(!isSuperAdmin())return;
 let row=sharedBrowse.items.find(row=>String(row.variantId||row.id)===variantId);if(!row)return;
 if(row.versionKind==null||!Array.isArray(row.suggestedTags))row=await api({op:'catalogVariantInfo',variantId,management:true});
 const expectedVersions=catalogVersions([row]);
 const templates=catalogView.templates||(catalogView.templates=await api({op:'catalogTemplates',management:true}));
 const options=(rows,current)=>[['__keep__','保留目前：'+(current||'未分類')],['','不分類'],...rows.filter(row=>row.active!==false).map(row=>[row.id,row.name])];
 modal('編輯共同歌曲主資料',field('title','歌名',row.title,'text','required maxlength="300"')+field('artist','演唱者',row.artist,'text','maxlength="300"')+field('versionLabel','版本名稱',row.versionLabel||'','text','maxlength="120"')+field('versionKind','版本類型（原版／現場／翻唱等）',row.versionKind||'original','text','maxlength="80"')+field('performerDetail','演唱者補充',row.performerDetail||'','text','maxlength="300"')+field('versionNote','版本說明',row.versionNote||'','text','maxlength="500"')+field('suggestedTags','建議標籤（用頓號分隔，最多 12 個；只影響之後新加入歌本的歌）',(row.suggestedTags||[]).join('、'),'text','maxlength="300"')+nativeSelect('languageId','語言',options(templates.languages||[],row.language),'__keep__')+nativeSelect('performerTypeId','演唱者類型',options(templates.performerTypes||[],row.performerType),'__keep__')+'<p class="muted">修改歌名或演唱者會同步到所有已連結這個版本的主播歌本；主播自己的標籤、扣歌設定、歌詞與註記會保留。</p>',async f=>{
  if(demo||draft)throw Error('預覽模式無法修改共同主資料');
  const metadata={title:f.get('title'),artist:f.get('artist'),versionLabel:f.get('versionLabel')};
  for(const name of ['languageId','performerTypeId'])if(f.get(name)!=='__keep__')metadata[name]=f.get(name)||null;
  const details=Object.fromEntries(['versionKind','performerDetail','versionNote','suggestedTags'].map(k=>[k,f.get(k)||'']));
  const saved=await api({op:'catalogGovernance',action:'update_variant',variantIds:[variantId],metadata,details,expectedVersions,management:true});
  sharedBrowse.selected.clear();sharedBrowse.selectedRows.clear();invalidateCatalogTabs();await refresh(true);
  const sync=saved?.sync||{};toast('共同主資料已更新'+(sync.synced?'，已同步 '+sync.synced+' 首主播歌曲':'')+(sync.conflicts?'；'+sync.conflicts+' 首因該主播已有同名同歌手歌曲未同步':'')+(sync.failed?'；'+sync.failed+' 首同步失敗（已記錄）':''));
 });
}
async function mergeCatalogFamilies(){
 if(!isSuperAdmin())return;
 const rows=[...sharedBrowse.selected].map(id=>sharedBrowse.selectedRows.get(id));if(rows.length<2)return toast('請至少選擇兩個共同版本');
 if(rows.some(row=>!row))throw Error('請重新搜尋後選取版本');
 const expectedVersions=catalogVersions(rows),ids=rows.map(row=>String(row.variantId||row.id));
 const families=[...new Map(rows.map(row=>[row.familyId,[row.familyId,row.title+' · '+(row.versionLabel||row.artist||'原版')]])).values()];
 modal('歸為同一歌曲的版本',nativeSelect('targetFamilyId','歸到哪首歌曲',families,families[0][0])+'<p>已選 '+rows.length+' 個版本。保留各版本歌詞、主播關聯與歷史，只調整版本所屬歌曲。</p>',async f=>{
  if(demo||draft)throw Error('預覽模式無法變更共同關聯');
  if(!families.some(([id])=>id===f.get('targetFamilyId')))throw Error('請選擇有效歌曲');
  await api({op:'catalogGovernance',action:'merge_family',variantIds:ids,targetFamilyId:f.get('targetFamilyId'),expectedVersions,management:true});
  sharedBrowse.selected.clear();sharedBrowse.selectedRows.clear();catalogView.loaded=false;await refresh(true);toast('共同歌曲版本已整理');
 });
}
async function splitCatalogVariant(){
 if(!isSuperAdmin()||catalogView.section!=='approved'||!catalogView.selected.size)return;
 const candidateIds=[...catalogView.selected],rows=candidateIds.map(id=>catalogView.selectedVariants.get(id));
 if(rows.some(row=>!row?.variantId||!row.updatedAt)||new Set(rows.map(row=>row.variantId)).size!==1||new Set(rows.map(row=>row.updatedAt)).size!==1)throw Error('請選擇同一共同版本的已關聯歌曲，再拆為新版本');
 const variantId=rows[0].variantId,expectedVersions={[variantId]:rows[0].updatedAt},expectedSources=Object.fromEntries(candidateIds.map(id=>[id,catalogView.selectedSources.get(id)]));
 if(Object.values(expectedSources).some(value=>!value))throw Error('候選資料已更新，請重新選取');
 modal('拆為另一個共同版本',field('versionLabel','新版本名稱','','text','required maxlength="120"')+'<p>只移動已選的 '+candidateIds.length+' 筆主播歌曲關聯。原歌曲、演唱歷史、自訂歌詞與私人註記保留。</p>',async f=>{
  if(demo||draft)throw Error('預覽模式無法拆分共同版本');
  await api({op:'catalogGovernance',action:'split_variant',variantIds:[variantId],candidateIds,metadata:{versionLabel:f.get('versionLabel')},expectedVersions,expectedSources,management:true});
  catalogView.selected.clear();catalogView.selectedSources.clear();catalogView.selectedVariants.clear();catalogView.loaded=false;await loadCatalogReview();await refresh(true);toast('已拆為新的共同版本');
 });
}
function restoreSharedLyric(variantId,revision){
 if(!isSuperAdmin()||sharedLyricHistory.variantId!==variantId)return;
 const row=sharedLyricHistory.rows.find(row=>Number(row.revision||row.version)===revision);if(!row)throw Error('請重新開啟歌詞歷史');
 const body=String(row.body||'');
 modal('復原共同歌詞版本 '+revision,'<p>會以這份內容建立新的版本，舊的修改歷史仍保留。</p><pre>'+h(body)+'</pre>'+check('active','啟用此份共同歌詞',true),async f=>{
  if(demo||draft)throw Error('預覽模式無法復原共同歌詞');
  await api({op:'catalogLyricSave',variantId,body,active:f.has('active'),management:true});sharedLyricHistory={variantId:null,rows:[]};toast('已建立復原版本');
 });
}

function editCatalogTemplate(kind,id=''){
 if(!isSuperAdmin())return;
 const collection=kind==='language'?'languages':'performerTypes',row=id?(catalogView.templates?.[collection]||[]).find(x=>String(x.id)===String(id)):null;
 modal((row?'編輯':'新增')+(kind==='language'?'語言':'演唱者類型'),field('name','名稱',row?.name||'','text','required')+field('sortOrder','排序',row?.sort_order??row?.sortOrder??0,'number')+check('active','啟用',row?.active!==false),async f=>{
  await api({op:'catalogTemplateChange',kind,action:row?'update':'create',id:row?.id,name:f.get('name'),sortOrder:Number(f.get('sortOrder')),active:f.has('active'),management:true});
  catalogView.loaded=false;await loadCatalogReview();toast('模板已儲存');
 });
}
async function editSharedLyrics(variantId){if(!isSuperAdmin())return;const r=await api({op:'catalogLyrics',variantId,management:true});
 modal('共同歌詞',`<p class="muted">只在開啟時載入全文，儲存後建立新版本，不覆寫主播自訂歌詞。</p>${area('body','此版本的共同歌詞',r.body||'')}${check('active','啟用共同歌詞',r.active!==false)}<div class="actions">${button('查看修改歷史','catalogLyricHistory',variantId)}</div>`,async f=>{
  if(r.body&&!confirm('更新共同歌詞？使用共同歌詞的主播會看到新版，custom 不受影響。'))throw Error('尚未確認更新');await api({op:'catalogLyricSave',variantId,body:f.get('body'),active:f.has('active'),management:true});invalidateCatalogTabs();await refresh(true);toast('共同歌詞已儲存');
 });
}
async function showSharedLyricHistory(variantId,page=0){if(!isSuperAdmin())return;page=Math.max(0,page);const r=await api({op:'catalogLyrics',variantId,includeHistory:true,limit:10,offset:page*10,management:true});
 sharedLyricHistory={variantId,rows:r.history||[]};
 modal('共同歌詞修改歷史',`<div class="catalog-history">${(r.history||[]).map(row=>`<details class="notice"><summary>版本 ${h(row.revision||row.version)} · ${h(row.createdAt||row.created_at||'')}</summary><pre>${h(row.body||'')}</pre>${button('以此內容建立復原版本','catalogLyricRestore',variantId,'tiny',`data-revision="${h(row.revision||row.version)}"`)}</details>`).join('')||blank('尚無修改歷史')}</div><div class="pagination" data-total-pages="${Math.max(1,Math.ceil(r.historyTotal/10))}">${button('上一頁','catalogLyricHistory',variantId,'tiny',`data-page="${page-1}" ${page?'':'disabled'}`)}<small>第 ${page+1} 頁</small>${button('下一頁','catalogLyricHistory',variantId,'tiny',`data-page="${page+1}" ${r.historyHasMore?'':'disabled'}`)}</div>`);
}
document.addEventListener('change',e=>{if(e.target.matches('[data-catalog-match]')){stageCatalogDirectMatch(e.target.dataset.catalogMatch,e.target.value);return;}if(e.target.matches('[data-catalog-review]')){const id=e.target.dataset.catalogReview;if(e.target.checked){const row=catalogView.items.find(row=>String(row.candidateId||row.id)===id);catalogView.selected.add(id);catalogView.selectedRows.set(id,row);catalogView.selectedSources.set(id,row?.sourceHash);catalogView.selectedVariants.set(id,{variantId:row?.variantId,updatedAt:row?.variantUpdatedAt});}else{catalogView.selected.delete(id);catalogView.selectedRows.delete(id);catalogView.selectedSources.delete(id);catalogView.selectedVariants.delete(id);}if(tab==='catalog')render();}if(e.target.matches('[data-catalog-variant]')){const id=e.target.dataset.catalogVariant;if(e.target.checked){sharedBrowse.selected.add(id);sharedBrowse.selectedRows.set(id,sharedBrowse.items.find(row=>String(row.variantId||row.id)===id));}else{sharedBrowse.selected.delete(id);sharedBrowse.selectedRows.delete(id);}renderSharedBrowse();}});
document.addEventListener('change',async e=>{if(!e.target.matches('[data-catalog-group]'))return;const group=catalogView.groups.find(g=>g.id===e.target.dataset.catalogGroup);if(!group)return;try{if(e.target.checked){const rows=await fetchCatalogGroupRows(group);selectCatalogRows(rows);}else for(const [id,row] of catalogView.selectedRows)if(row?.groupId===group.id){catalogView.selected.delete(id);catalogView.selectedRows.delete(id);catalogView.selectedSources.delete(id);catalogView.selectedVariants.delete(id);}render();}catch(err){toast(err.message);render();}});
let catalogBrowseTimer;function scheduleSharedBrowse(input){if(sharedBrowse.q!==input.value){sharedBrowse.selected.clear();sharedBrowse.selectedRows.clear();sharedBrowse.membershipViews.clear();sharedBrowse.page=0;}sharedBrowse.q=input.value;sharedBrowse.generation++;clearTimeout(catalogBrowseTimer);catalogBrowseTimer=setTimeout(()=>loadSharedBrowse(0),350);}
document.addEventListener('compositionstart',e=>{if(e.target.id==='catalog-browse-q')clearTimeout(catalogBrowseTimer);if(e.target.id==='common-book-q')clearTimeout(commonBook.timer);if(e.target.id==='home-search')clearTimeout(roomSearch.timer);});
document.addEventListener('input',e=>{if(e.target.id==='catalog-browse-q'&&!e.isComposing&&!composingInputs.has(e.target))scheduleSharedBrowse(e.target);});
document.addEventListener('compositionend',e=>{if(e.target.id==='catalog-browse-q')scheduleSharedBrowse(e.target);});
document.addEventListener('change',e=>{const key=({'common-language':'language','common-performer':'performerType','common-version':'versionKind'})[e.target.name];if(!key)return;if(key==='versionKind')setVersionFilter(commonBook,e.target.value);else commonBook[key]=e.target.value;clearTimeout(commonBook.timer);loadCommonBook(0).catch(err=>toast(err.message));});
document.addEventListener('input',e=>{if(e.target.id!=='common-book-q'||e.isComposing||composingInputs.has(e.target))return;commonBook.q=e.target.value;clearTimeout(commonBook.timer);commonBook.timer=setTimeout(()=>loadCommonBook(0).catch(err=>toast(err.message)),400);});
document.addEventListener('compositionend',e=>{if(e.target.id==='common-book-q'){commonBook.q=e.target.value;clearTimeout(commonBook.timer);commonBook.timer=setTimeout(()=>loadCommonBook(0).catch(err=>toast(err.message)),400);}});
document.addEventListener('change',e=>{const key=({'catalog-browse-mode':'searchMode','catalog-browse-language':'language','catalog-browse-performer':'performerType'})[e.target.id];if(!key)return;sharedBrowse[key]=e.target.value;sharedBrowse.selected.clear();sharedBrowse.selectedRows.clear();sharedBrowse.membershipViews.clear();sharedBrowse.page=0;sharedBrowse.generation++;clearTimeout(catalogBrowseTimer);loadSharedBrowse(0).catch(err=>toast(err.message));});
document.addEventListener('change',e=>{if(e.target.id==='catalog-issue-filter'){catalogView.issueStatus=e.target.value;catalogView.page=0;catalogView.loaded=false;render();}});

function catalogPager(view,act){const size=view.pageSize||20,total=Math.max(1,Math.ceil((view.total||0)/size));return '<div class="pagination catalog-pagination">'+button('第一頁',act,'first','tiny',view.page?'':'disabled')+button('上一頁',act,'-1','tiny',view.page?'':'disabled')+'<label>頁碼<input type="number" min="1" max="'+total+'" value="'+(view.page+1)+'" data-catalog-page="'+act+'"></label><span>共 '+total+' 頁 · '+(view.total||0)+' 筆</span>'+button('下一頁',act,'1','tiny',view.hasMore?'':'disabled')+button('最後一頁',act,'last','tiny',view.hasMore?'':'disabled')+'<label>每頁<select data-catalog-size="'+act+'">'+[10,20,50].map(n=>'<option '+(n===size?'selected':'')+'>'+n+'</option>').join('')+'</select></label></div>';}
function selectCatalogRows(rows){for(const row of rows){const id=String(row.candidateId||row.id);catalogView.selected.add(id);catalogView.selectedRows.set(id,row);catalogView.selectedSources.set(id,row.sourceHash);catalogView.selectedVariants.set(id,{variantId:row.variantId,updatedAt:row.variantUpdatedAt});}}
async function fetchCatalogGroupRows(group){const rows=[...(group.rows||[])];while(rows.length<group.total){if(rows.length>10000)throw Error('這組候選過大，請縮小範圍後選取');const r=await api({op:'catalogReviewList',status:'duplicates',groupId:group.id,limit:50,offset:rows.length,management:true});if(!r.items?.length)break;rows.push(...r.items.map(row=>({...row,groupId:group.id})));if(!r.hasMore)break;}return rows;}
async function selectAllCatalog(){if(!['singles','duplicates'].includes(catalogView.section))return;const section=catalogView.section,q=catalogView.search||'',language=catalogView.language||'';catalogView.loading=true;try{for(let offset=0;offset<catalogView.total;offset+=50){const r=await api({op:'catalogReviewList',status:section,q,language,limit:50,offset,management:true});if(section!==catalogView.section||q!==(catalogView.search||'')||language!==(catalogView.language||''))return;if(section==='duplicates')for(const group of r.items||[])selectCatalogRows(await fetchCatalogGroupRows(group));else selectCatalogRows(r.items||[]);if(!r.hasMore)break;}toast('已選 '+catalogView.selected.size+' 筆；一次審核最多 50 筆');}finally{catalogView.loading=false;render();}}
async function confirmSameCatalog(groupId){await selectedGroupDecision(groupId,'confirm_same');}
async function deactivateSharedSongs(){const rows=[...sharedBrowse.selected].map(id=>sharedBrowse.selectedRows.get(id)).filter(Boolean);if(!rows.length)return;if(!confirm('停用 '+rows.length+' 筆共同歌曲？相關主播原歌本與歷史都保留，之後可重新啟用。'))return;for(const row of rows){const id=String(row.variantId||row.id);await api({op:'catalogGovernance',action:'update_variant',variantIds:[id],metadata:{active:false},expectedVersions:catalogVersions([row]),management:true});sharedBrowse.selected.delete(id);sharedBrowse.selectedRows.delete(id);}await loadSharedBrowse(0);toast('共同歌曲已停用，主播原歌本仍保留');}
// 幫玩家抽歌：只抽這位主播現在能唱的；避開規則和首頁骰子同一套，已經排進清單的（skip）不再抽到。names 是滾動時閃過的歌名。
function drawForStreamer({tags=[],skip=[]}={}){
 const eligible=state.songs.filter(s=>(!s.streamer_id||s.streamer_id===state.currentStreamer.id)&&!s.hidden&&s.active!==false&&!s.disabled&&s.available!==false),recent=(state.queue||[]).filter(q=>q&&q.songId&&Date.parse(q.at||q.createdAt||q.created_at||0)>=Date.now()-1209600000).map(q=>q.songId);
 const result=drawSong(eligible.filter(s=>!skip.includes(s.songId)),tags,drawnStreamerSong?[drawnStreamerSong]:[],drawnStreamerSong,Math.random,[...(globalThis.__drawAvoid||[]),...recent],globalThis.__drawBlock||[]);
 if(!result.song)return null;drawnStreamerSong=result.song.songId;globalThis.__drawRecord?.(drawnStreamerSong);
 return {songId:drawnStreamerSong,names:Array.from({length:14},()=>eligible[Math.floor(Math.random()*eligible.length)].title)};
}


document.addEventListener('toggle',e=>{if(e.target.matches?.('[data-tags]'))tagsExpanded=e.target.open;},true);
function scheduleCatalogReviewSearch(input){
 clearTimeout(catalogReviewTimer);
 catalogReviewTimer=setTimeout(()=>{
  if(input.isConnected&&!composingInputs.has(input))$('[data-act=catalogFilter]')?.click();
 },350);
}
document.addEventListener('compositionstart',e=>{if(e.target.id==='catalog-review-search')clearTimeout(catalogReviewTimer);});
document.addEventListener('compositionend',e=>{if(e.target.id==='catalog-review-search')scheduleCatalogReviewSearch(e.target);});
document.addEventListener('input',e=>{
 if(e.target.id==='catalog-review-search'&&!e.isComposing&&!composingInputs.has(e.target))scheduleCatalogReviewSearch(e.target);
});
document.addEventListener('click',e=>{if(e.target.closest('[data-act=catalogFilter]')){clearTimeout(catalogReviewTimer);catalogView.search=$('#catalog-review-search')?.value||'';catalogView.language=$('#catalog-review-language')?.value||'';setVersionFilter(catalogView,$('#catalog-review-version')?.value||'');catalogView.membershipViews.clear();catalogView.versionSelected.clear();catalogView.versionRows.clear();catalogView.lyricsFilter=$('#catalog-lyrics-filter')?.value||'all';catalogView.page=0;catalogView.selected.clear();catalogView.selectedRows.clear();catalogView.selectedSources.clear();catalogView.loaded=false;render();}});
document.addEventListener('change',async e=>{const x=e.target;if(x.dataset.catalogPage){const view=x.dataset.catalogPage==='catalogPage'?catalogView:sharedBrowse;view.page=Math.max(0,Math.min(Math.ceil(view.total/(view.pageSize||20))-1,Number(x.value)-1));if(view===catalogView){view.loaded=false;render();}else await loadSharedBrowse(view.page);}if(x.dataset.catalogSize){const view=x.dataset.catalogSize==='catalogPage'?catalogView:sharedBrowse;view.pageSize=Number(x.value);view.page=0;if(view===catalogView){view.loaded=false;render();}else await loadSharedBrowse(0);}});
installActionHints();

async function selectAllShared(){const q=sharedBrowse.q,inactive=sharedBrowse.inactive,g=sharedBrowse.generation,language=sharedBrowse.language,performerType=sharedBrowse.performerType,searchMode=sharedBrowse.searchMode;for(let offset=0;offset<sharedBrowse.total;offset+=50){const r=await api({op:'catalogSearch',q,language,performerType,searchMode,membership:sharedBrowse.membership,sort:sharedBrowse.sort,versionKind:sharedBrowse.versionKind,versionLabel:sharedBrowse.versionLabel,...(inactive?{inactive:true}:{}),limit:50,offset,management:true});if(q!==sharedBrowse.q||inactive!==sharedBrowse.inactive||g!==sharedBrowse.generation)return;for(const row of r.items||[]){const id=String(row.variantId||row.id);if(!row.alreadyAdded||isSuperAdmin()&&!sharedBrowse.addMode){sharedBrowse.selected.add(id);sharedBrowse.selectedRows.set(id,row);}}if(!r.hasMore)break;}renderSharedBrowse();}
async function mergeSameVersions(){const rows=[...sharedBrowse.selected].map(id=>sharedBrowse.selectedRows.get(id));if(rows.length<2||rows.length>50||rows.some(r=>!r||r.active===false))return toast('請選 2～50 個使用中的同版本共同歌曲');const ids=rows.map(r=>String(r.variantId||r.id));modal('確認是同一首、同一版本',nativeSelect('targetVariant','保留哪筆共同資料與共同歌詞',rows.map((r,i)=>[ids[i],[r.title,r.artist,r.language,r.versionLabel].filter(Boolean).join(' · ')]),ids[0])+'<p>會將 '+rows.length+' 筆共同歌曲整成 1 筆使用中的主檔，主播原歌本、標籤、Key、自訂歌詞及私人註記保留。使用共同歌詞的歌曲會跟隨所選主檔；其他共同版本停用並保留歷史。</p>',async f=>{if(!confirm('確認整併 '+rows.length+' 筆共同歌曲？相關主播原歌本都保留。'))return;await api({op:'catalogMergeSame',variantIds:ids,targetVariant:f.get('targetVariant'),expectedVersions:catalogVersions(rows),management:true});sharedBrowse.selected.clear();sharedBrowse.selectedRows.clear();await refresh(true);toast('已確認為同一筆共同歌曲');});}

async function relationAction(action,id){
 const row=catalogView.items.flatMap(f=>f.variants||[f]).find(x=>String(x.id)===id);if(!row?.variantId)return;
 sharedBrowse.items=[row];
 if(action==='relationEdit')return editCatalogMetadata(row.variantId);
 if(action==='relationDelete'){sharedBrowse.selected=new Set([id]);sharedBrowse.selectedRows=new Map([[id,row]]);await deactivateSharedSongs();invalidateCatalogTabs();return render();}
 const response=await api({op:'catalogRooms',variantId:row.variantId,limit:50,offset:0,management:true});
 const songs=(response.items||[]).flatMap(room=>(room.songs||[]).map(s=>({...s,streamerId:room.streamerId})));
 if(action==='relationRooms')return modal('使用此共同版本的主播',relationRoomRows(response,id));
 modal(action==='relationSplit'?'拆為另一版本':'解除共同關係',songs.map(x=>check('sources',(state.streamers.find(z=>z.id===x.streamerId)?.display_name||x.streamerId)+' · '+songLabel(x),false).replace('name="sources"','name="sources" value="'+h(x.candidateId||'')+'"'+(x.candidateId?'':' disabled'))).join('')+(action==='relationSplit'?field('versionLabel','新版本名稱','','text','required maxlength="120"'):'')+(response.hasMore?'<p>目前顯示前 50 位主播；可分批處理，原關係仍保留。</p>':''),async f=>{
  const ids=f.getAll('sources');if(!ids.length)throw Error('請選擇主播來源');const selected=songs.filter(x=>ids.includes(x.candidateId));
  if(action==='relationSplit')await api({op:'catalogGovernance',action:'split_variant',variantIds:[id],candidateIds:ids,expectedSources:Object.fromEntries(selected.map(x=>[x.candidateId,x.sourceHash])),expectedVersions:catalogVersions([row]),metadata:{versionLabel:f.get('versionLabel')},management:true});
  else await api({op:'catalogReview',decision:'unlink',candidateIds:ids,expectedSources:Object.fromEntries(selected.map(x=>[x.candidateId,x.sourceHash])),management:true});
  invalidateCatalogTabs();await loadCatalogReview();toast('關係已更新，主播原資料保留');
 });
}
function relationRoomRows(response,variantId,offset=0){return (response.items||[]).map(room=>'<div class="song"><div class="info"><b>'+h(room.streamerName||state.streamers.find(z=>z.id===room.streamerId)?.display_name||'未命名主播')+'</b>'+(room.songs||[]).map(s=>'<small>'+h(songLabel(s))+(s.hidden?' <span class="cf-hidden-chip" title="這首在該主播歌本是隱藏狀態，玩家點不到，但後台仍可點、標籤也保留">隱藏</span>':'')+'</small>').join('')+'</div>'+(isSuperAdmin()?(room.songs||[]).map(s=>button('移到同歌曲其他版本','relationMove',s.songId,'tiny','data-streamer="'+h(room.streamerId)+'" data-variant="'+h(variantId)+'" data-source="'+h(s.sourceHash)+'"')).join(''):'')+'</div>').join('')+'<div class="pagination" data-total-pages="'+Math.max(1,Math.ceil(response.total/50))+'">'+button('上一頁','relationRoomsPage',variantId,'tiny',`data-offset="${Math.max(0,offset-50)}" ${offset?'':'disabled'}`)+'<small>第 '+(Math.floor(offset/50)+1)+' 頁</small>'+button('下一頁','relationRoomsPage',variantId,'tiny',`data-offset="${offset+50}" ${response.hasMore?'':'disabled'}`)+'</div>'||blank();}
async function relationRoomsPage(id,offset){const r=await api({op:'catalogRooms',variantId:id,limit:50,offset,management:true});modal('使用此共同版本的主播',relationRoomRows(r,id,offset));}
function moveRelation(songId,sourceVariant,streamerId,sourceHash){if(!isSuperAdmin())return;const family=catalogView.items.find(f=>f.variants?.some(v=>v.id===sourceVariant));if(!family)return;const options=family.variants.filter(v=>v.id!==sourceVariant);if(!options.length)return toast('這首共同歌曲目前沒有其他版本');modal('移動歌曲版本',nativeSelect('variantId','移到版本',options.map(v=>[v.id,[v.versionLabel||'原版',v.artist,v.performerDetail].filter(Boolean).join(' · ')]),options[0].id)+'<p>只改共同版本關聯；主播原歌、演唱歷史與私人資料都保留。</p>',async f=>{await api({op:'catalogLinkSong',streamer:streamerId,songId,variantId:f.get('variantId'),expectedSource:sourceHash,expectedVariant:sourceVariant,sameFamilyOnly:true,management:true});invalidateCatalogTabs();await loadCatalogReview();toast('版本已移動');});}

setInterval(()=>{for(const node of document.querySelectorAll("[data-preparation]")){const q=state.queue.find(x=>x.id===node.dataset.preparation);if(q&&["pending","waiting"].includes(q.status))node.textContent=queuePreparation(q,clock());}},1000);

async function loadCandidateGroup(id){const group=catalogView.groups.find(g=>g.id===id);if(!group)return [];const rows=demo||draft?group.rows:await fetchCatalogGroupRows(group);catalogView.selected.clear();catalogView.selectedRows.clear();catalogView.selectedSources.clear();catalogView.selectedVariants.clear();selectCatalogRows(rows);return rows;}

function switchCatalogTab(section){
 const keys=['page','pageSize','items','groups','total','hasMore','loaded','search','language','versionKind','filterOptions','versionSelected','versionRows','lyricsFilter','issueStatus','error','selected','selectedRows','selectedSources','selectedVariants'];
 catalogTabStates.set(catalogView.section,Object.fromEntries(keys.map(k=>[k,catalogView[k]])));
 const saved=catalogTabStates.get(section)||{page:0,pageSize:20,items:[],groups:[],total:0,hasMore:false,loaded:false,search:'',language:'',versionKind:'',filterOptions:{},versionSelected:new Set(),versionRows:new Map(),lyricsFilter:'all',issueStatus:'pending',error:'',selected:new Set(),selectedRows:new Map(),selectedSources:new Map(),selectedVariants:new Map()};
 Object.assign(catalogView,saved,{section});render();
}
function invalidateCatalogTabs(){catalogView.reviewPageCache=null;catalogView.loaded=false;for(const saved of catalogTabStates.values())saved.loaded=false;}
async function loadMoreGroup(id){const group=catalogView.groups.find(g=>g.id===id);if(!group)return;const response=await api({op:'catalogReviewList',status:'duplicates',groupId:id,offset:group.rows.length,limit:50,management:true});group.rows.push(...response.items);catalogView.items=catalogView.groups.flatMap(g=>g.rows);render();}
async function editCandidate(id){const row=catalogView.items.find(r=>r.id===id)||catalogView.selectedRows.get(id);if(!row)return;
 const languages=await catalogTemplateChoices('languages',row.language,['華語','其他']),types=await catalogTemplateChoices('performerTypes',row.performerType,['其他']);
 modal('編輯待審共同資料',field('title','歌名',row.title,'text','required')+field('artist','歌手',row.artist)+nativeSelect('language','語言',languages,row.language)+nativeSelect('performerType','演唱類型',types,row.performerType)+field('versionLabel','版本',row.versionLabel||'')+'<p>重新計算候選，但不會自動合併或修改主播私有設定。</p>',async f=>{
  await api({op:'catalogCandidateEdit',candidateId:id,expectedSource:row.sourceHash,metadata:Object.fromEntries(['title','artist','language','performerType','versionLabel'].map(k=>[k,f.get(k)||''])),management:true});catalogView.selected.delete(id);catalogView.selectedRows.delete(id);invalidateCatalogTabs();await loadCatalogReview();
 });
}
async function selectedGroupDecision(groupId,decision){
 const group=groupId?catalogView.groups.find(g=>g.id===groupId):null;
 const rows=[...catalogView.selected].map(id=>catalogView.selectedRows.get(id)).filter(r=>r&&(!group||r.groupId===group.id));
 if(!rows.length||(['confirm_same','different_versions'].includes(decision)&&rows.length<2))return toast(decision==='independent'?'請勾選至少 1 筆':'請勾選至少 2 筆');
 if(rows.length>50)return toast('一次請選最多 50 筆');
 if(decision==='different_versions'){
  const versionFields=rows.map((r,i)=>'<fieldset class="catalog-version-form"><legend>'+h((state.streamers.find(s=>s.id===r.streamerId)?.display_name||r.streamerId)+' · '+r.title+'｜'+r.artist)+'</legend>'+field('artist'+i,'演唱者',r.artist,'text','maxlength="300"')+field('version'+i,'版本名稱',r.versionLabel||'版本 '+(i+1),'text','required maxlength="120"')+field('language'+i,'語言',r.language||'','text','maxlength="100"')+field('performer'+i,'歌手類型',r.performerType||'','text','maxlength="100"')+field('kind'+i,'版本類型',r.versionKind||'original','text','maxlength="80"')+field('detail'+i,'演唱者補充',r.performerDetail||'','text','maxlength="300"')+field('note'+i,'版本備註',r.versionNote||'','text','maxlength="500"')+'</fieldset>').join('');
  modal('同一作品的不同版本','<p>共同作品只建立一次；以下每個來源會各自成為一個版本。</p>'+field('commonTitle','共同歌名',rows[0].title,'text','required maxlength="300"')+versionFields,async f=>{
   const commonTitle=f.get('commonTitle')?.trim();if(!commonTitle)throw Error('請輸入共同歌名');
   const variantMetadata=Object.fromEntries(rows.map((r,i)=>[r.id,{artist:f.get('artist'+i)||'',versionLabel:f.get('version'+i)||'',language:f.get('language'+i)||'',performerType:f.get('performer'+i)||'',versionKind:f.get('kind'+i)||'',performerDetail:f.get('detail'+i)||'',versionNote:f.get('note'+i)||''}]));
   if(Object.values(variantMetadata).some(v=>!v.versionLabel.trim()))throw Error('每個版本都需要名稱');
   const confirmation='確認建立《'+commonTitle+'》的 '+rows.length+' 個版本？\n'+rows.map(r=>variantMetadata[r.id].versionLabel+'｜'+variantMetadata[r.id].artist).join('\n')+'\n所有主播原歌曲與歷史保留。';
   await catalogReviewAction(decision,rows.map(r=>r.id),{commonMetadata:{title:commonTitle},variantMetadata,confirmation,...(rows.every(r=>r.preferredFamily&&r.preferredFamily===rows[0].preferredFamily)?{familyId:rows[0].preferredFamily}:{})});
  });return;
 }if(decision!=='confirm_same')return catalogReviewAction(decision,rows.map(r=>r.id));
 const sourceNames=rows.map(r=>r.title+'｜'+r.artist+'（'+(state.streamers.find(s=>s.id===r.streamerId)?.display_name||r.streamerId)+'）');
 const mergeField=(key,label,max)=>field(key,label,rows[0][key]||'','text',(key==='title'?'required ':'')+'maxlength="'+max+'" list="merge-'+key+'"')+'<datalist id="merge-'+key+'">'+[...new Set(rows.map(r=>r[key]||''))].filter(Boolean).map(v=>'<option value="'+h(v)+'">').join('')+'</datalist>';
 modal('合併已勾選的 '+rows.length+' 筆','<p>只處理以下來源；未勾選的歌曲留在原群組。欄位可選來源候選，也可輸入正確內容。</p><div class="notice">'+sourceNames.map(h).join('<br>')+'</div>'+mergeField('title','共同歌名',300)+mergeField('artist','共同歌手',300)+mergeField('language','語言',100)+mergeField('performerType','演唱類型',100)+mergeField('versionLabel','版本名稱',120)+field('versionKind','版本類型（原版／翻唱等）','original','text','maxlength="80"')+mergeField('performerDetail','演唱者補充',300)+mergeField('versionNote','版本備註',500)+'<h3>歌詞處理</h3><p>只使用本次勾選的來源；所有主播 custom 歌詞保留。</p>'+rows.map(r=>'<small>'+h((state.streamers.find(s=>s.id===r.streamerId)?.display_name||r.streamerId)+'：'+(r.hasCustomLyrics?'自訂歌詞 ✓':'無自訂歌詞'))+'</small>').join('<br>')+nativeSelect('lyricsSource','建立共同歌詞',[['','本次先略過'],...rows.filter(r=>r.hasCustomLyrics).map(r=>[r.id,'採用 '+(state.streamers.find(s=>s.id===r.streamerId)?.display_name||r.streamerId)+' 的歌詞']),['manual','手動建立／編輯']],'')+area('sharedBody','手動共同歌詞（選手動建立時才使用）','')+button('查看所選來源歌詞','catalogPreviewSelectedLyric'),async f=>{
  const source=f.get('lyricsSource'),title=f.get('title')?.trim();if(!title)throw Error('請輸入共同歌名');
  const preview='確認將 '+rows.length+' 筆合併為《'+title+'》｜'+f.get('artist')+'？\n版本：'+(f.get('versionLabel')||'原版')+' · '+f.get('versionKind')+'\n語言／類型：'+f.get('language')+' · '+f.get('performerType')+'\n補充／備註：'+f.get('performerDetail')+' · '+f.get('versionNote')+'\n來源：'+sourceNames.join('、')+'\n歌詞：'+(source==='manual'?'手動建立':source?'採用選取的主播歌詞':'暫不建立')+'\n主播私有資料和歌詞保留。';
  await catalogReviewAction('confirm_same',rows.map(r=>r.id),{commonMetadata:Object.fromEntries(['title','artist','language','performerType','versionLabel'].map(k=>[k,f.get(k)||''])),variantDetails:Object.fromEntries(['versionKind','performerDetail','versionNote'].map(k=>[k,f.get(k)||''])),confirmation:preview,...(source==='manual'?{sharedBody:f.get('sharedBody')}:source?{lyricsSource:source}:{})});
 });
 $('#dialog [data-act=catalogPreviewSelectedLyric]').onclick=async()=>{const id=$('#dialog [name=lyricsSource]').value,r=rows.find(x=>x.id===id);if(!r)return toast('先選擇一位主播歌詞來源');const data=await api({op:'catalogLyrics',streamer:r.streamerId,streamerSongId:r.songId,management:true});$('#dialog [name=sharedBody]').value=data.body||'';};
}
function installSongAutocomplete(){
 const form=$('#modal-form'),input=form.querySelector('[name=title]'),box=$('#song-catalog-candidates');let timer,closed=false,membership='missing';
 const scope=()=>JSON.stringify([admin?.accountId,admin?.role,admin?.streamer_id,admin?.spaceId,state.currentStreamer?.spaceId,state.currentStreamer?.id,streamerSlug,!!demo,!!draft]),identity=scope(),current=()=>!closed&&form.isConnected&&identity===scope();
 const models=Object.fromEntries(['missing','added'].map(key=>[key,{q:'',page:0,rows:[],total:0,loaded:false,loading:false,error:'',generation:0}]));
 form.querySelector('[type=submit]').textContent='新增為全新歌曲';
 const label=input.closest('label'),row=document.createElement('div');row.className='full song-title-row';label.replaceWith(row);row.append(label);row.insertAdjacentHTML('beforebegin','<div class="full ns-hint"><span>💡 輸入會連動共同曲庫，符合相同可按「＋ 加入」</span>'+button('📚 點我從共同曲庫挑','catalogBrowse','','tiny cf-link')+'</div>');
 const render=()=>{if(!current())return;const view=models[membership],pages=Math.max(1,Math.ceil(view.total/10));
  const tabs='<div class="catalog-membership-tabs">'+[['missing','尚未加入'],['added','已在我的歌本']].map(([key,text])=>'<button type="button" data-song-catalog-membership="'+key+'" class="tiny '+(membership===key?'active':'')+'">'+text+'</button>').join('')+'</div>';
  const rows=view.loading?'<small>搜尋中…</small>':view.error?'<small class="error">'+h(view.error)+'</small><button type="button" data-song-catalog-retry>重新讀取</button>':view.rows.map(r=>'<div class="song"><div class="info"><b>'+h(r.title)+'</b><small>'+h([r.artist,r.language,r.performerType,r.versionLabel||'原版'].filter(Boolean).join(' · '))+'</small>'+(tags=>{const list=Array.isArray(tags)?tags.filter(t=>typeof t==='string'&&t):[];return list.length?'<div class="cf-tags" title="加入歌本時會自動帶入這些標籤，之後可在歌曲編輯修改">'+list.map(t=>'<span class="cf-tag">'+h(t)+'</span>').join('')+'</div>':'';})(r.suggestedTags)+'</div><div class="actions"><button type="button" data-add-variant="'+h(r.variantId)+'" data-catalog-title="'+h(r.title)+'" data-catalog-artist="'+h(r.artist)+'"  '+(r.alreadyAdded?'disabled':'')+' class="tiny primary cf-add">'+(r.alreadyAdded?'✓ 已在歌本':'＋ 加入')+'</button><button type="button" class="tiny cf-link" data-new-version="'+h(r.variantId)+'">我的版本不同</button></div></div>').join('')||'<small>沒有符合的共同歌曲，可新增為全新歌曲。</small>';
  box.innerHTML=tabs+rows+(pages<2?'':'<div class="pagination"><button type="button" data-song-catalog-page="'+(view.page-1)+'" '+(!view.page||view.loading?'disabled':'')+'>上一頁</button><small>第 '+(view.page+1)+' 頁 · 共 '+view.total+' 首</small><label>跳至第 <input type="number" data-song-catalog-jump min="1" max="'+pages+'" value="'+(view.page+1)+'" aria-label="共同曲庫候選頁碼" '+(view.loading?'disabled':'')+'> 頁</label><button type="button" data-song-catalog-page="'+(view.page+1)+'" '+((view.page+1)*10>=view.total||view.loading?'disabled':'')+'>下一頁</button></div>');
 };
 const read=async(key,page,force=false)=>{if(!current()||!['missing','added'].includes(key))return;const view=models[key],q=input.value.trim();if(q.length<2)return;clearTimeout(timer);
  page=Math.max(0,page);if(view.loaded&&view.q===q&&view.page===page&&!force){render();return;}
  const generation=++view.generation;view.q=q;view.page=page;view.loading=true;view.error='';view.loaded=false;render();
  try{const result=await api({op:'catalogSearch',q,membership:key,limit:10,offset:page*10,management:true});if(!current()||generation!==view.generation||input.value.trim()!==q)return;
   if(!Array.isArray(result.items)||result.items.length>10||!Number.isSafeInteger(result.total)||result.total<result.items.length||result.items.some(r=>!r||typeof(r.variantId||r.id)!=='string'||!(r.variantId||r.id)))throw Error('共同曲庫搜尋資料不正確');
   view.rows=result.items.map(r=>({...r,variantId:r.variantId||r.id}));view.total=result.total;view.loaded=true;
  }catch(err){if(current()&&generation===view.generation&&input.value.trim()===q){view.error=err.message;view.rows=[];}}
  finally{if(current()&&generation===view.generation){view.loading=false;if(membership===key)render();}}
 };
 const cleanup=()=>{closed=true;clearTimeout(timer);for(const view of Object.values(models))view.generation++;};$('#dialog').addEventListener('close',cleanup,{once:true});
 const schedule=()=>{if(!current())return;clearTimeout(timer);const q=input.value.trim();form.querySelector('[name=catalogCandidateFamily]').value='';form.querySelector('[type=submit]').textContent='新增為全新歌曲';for(const view of Object.values(models)){view.generation++;view.q=q;view.page=0;view.rows=[];view.total=0;view.loaded=false;view.loading=false;view.error='';}if(q.length<2){box.innerHTML='';return;}render();timer=setTimeout(()=>read(membership,0),400);};
 input.addEventListener('input',e=>{if(!e.isComposing)schedule();});input.addEventListener('compositionend',schedule);
 input.addEventListener('keydown',event=>{
  if(event.key!=='Enter'||event.isComposing||event.keyCode===229||composingInputs.has(input))return;
  event.preventDefault();
  clearTimeout(timer);
  void read(membership,0);
 });
 box.onclick=async e=>{const b=e.target.closest('[data-song-catalog-membership],[data-song-catalog-page],[data-song-catalog-retry],[data-add-variant],[data-new-version]');if(!b||b.disabled||!current())return;
  if(b.dataset.songCatalogMembership){const key=b.dataset.songCatalogMembership;if(!models[key])return;membership=key;render();return read(membership,models[membership].page);}
  if(b.hasAttribute('data-song-catalog-page')){const page=Number(b.dataset.songCatalogPage);if(Number.isSafeInteger(page)&&page>=0&&page<Math.max(1,Math.ceil(models[membership].total/10)))return read(membership,page);return;}
  if(b.hasAttribute('data-song-catalog-retry'))return read(membership,models[membership].page,true);
  const view=models[membership],chosen=view.rows.find(r=>r.variantId===(b.dataset.addVariant||b.dataset.newVersion));if(!chosen||view.loading||view.q!==input.value.trim())return;
  if(b.dataset.addVariant){if(chosen.alreadyAdded)return;return catalogAddDialog([chosen],{},async({tagsById})=>{const r=await api({op:'catalogBatchAdd',variantIds:[chosen.variantId],lyricsMode:'shared',management:true});if(!current())return;const savedDraft=proxyDraft;if(savedDraft)savedDraft.created=true;invalidateCatalogTabs();await applyCatalogAddTags(r?.songIds,tagsById);$('#dialog').close();if(identity!==scope())return;if(savedDraft){proxyDraft=null;queueAdd.open({draft:savedDraft,songId:state.songs.find(s=>s.catalogVariantId===chosen.variantId)?.songId||''});}toast('已加入我的歌本，標籤已套用');});return;}
  for(const [key,value] of Object.entries({title:chosen.title,artist:chosen.artist,cat:chosen.language,artistType:chosen.performerType,catalogCandidateFamily:chosen.familyId})){const x=form.querySelector('[name='+key+']');if(x)x.value=value;}
  form.querySelector('[name=version]').focus();form.querySelector('[type=submit]').textContent='送審：同一首、不同版本';box.innerHTML='<p>已指定《'+h(chosen.title)+'》作品，請填入你的版本；尚未建立正式共同版本。</p>';
 };
 const jump=target=>{if(!target.hasAttribute('data-song-catalog-jump')||!current())return;const page=Number(target.value)-1,max=Math.max(0,Math.ceil(models[membership].total/10)-1);if(Number.isSafeInteger(page)&&page>=0)read(membership,Math.min(page,max));};
 box.addEventListener('change',e=>jump(e.target));box.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.hasAttribute('data-song-catalog-jump')){e.preventDefault();e.stopPropagation();jump(e.target);}});
}
async function showLyricProposals(variantId,offset=0){
 const response=await api({op:'catalogLyricSources',variantId,limit:3,offset,management:true});
 modal('可採用的主播歌詞（'+response.total+'）','<div id="catalog-proposals">'+((response.rows||[]).map((r,i)=>'<section class="notice"><b>'+h(state.streamers.find(s=>s.id===r.streamerId)?.display_name||r.streamerId)+'</b><small>'+h(time(r.updatedAt))+'</small><div class="actions"><button type="button" data-proposal-view="'+i+'">查看／比較歌詞</button><button type="button" data-proposal-adopt="'+i+'">採用為共同歌詞</button><button type="button" data-proposal-skip="'+i+'">略過</button></div><pre id="proposal-body-'+i+'"></pre></section>').join('')||blank('沒有待處理歌詞'))+'</div>');
 $('#catalog-proposals').insertAdjacentHTML('beforeend','<div class="pagination">'+button('上一頁','catalogProposalPage',variantId,'tiny','data-offset="'+Math.max(0,offset-3)+'" '+(offset?'':'disabled'))+'<small>第 '+(Math.floor(offset/3)+1)+' 頁 · 共 '+response.total+' 筆</small>'+button('下一頁','catalogProposalPage',variantId,'tiny','data-offset="'+(offset+3)+'" '+(offset+3<response.total?'':'disabled'))+'</div>');
 $('#catalog-proposals').addEventListener('click',async e=>{const b=e.target.closest('[data-proposal-view],[data-proposal-adopt],[data-proposal-skip]');if(!b)return;const i=Number(b.dataset.proposalView??b.dataset.proposalAdopt??b.dataset.proposalSkip),r=response.rows[i];try{
  if(b.dataset.proposalView!=null){const data=await api({op:'catalogLyrics',streamer:r.streamerId,streamerSongId:r.songId,management:true});$('#proposal-body-'+i).textContent=data.body||'';return;}
  if(b.dataset.proposalAdopt!=null&&!confirm('複製這份歌詞建立共同歌詞？來源主播自訂歌詞保留。'))return;
  await api({op:'catalogLyricAdopt',variantId,sourceStreamer:r.streamerId,streamerSongId:r.songId,expectedUpdated:r.updatedAt,skip:b.dataset.proposalSkip!=null,management:true});invalidateCatalogTabs();await showLyricProposals(variantId);
 }catch(err){toast(err.message);}});
}

// A single keyboard listener reuses local search actions and flushes pending debounce.
installSearchShortcuts(document,{
 'catalog-browse-q':()=>{clearTimeout(catalogBrowseTimer);loadSharedBrowse(0).catch(err=>toast(err.message));},
 'common-book-q':()=>{clearTimeout(commonBook.timer);loadCommonBook(0).catch(err=>toast(err.message));},
 'song-q':()=>{clearTimeout(roomSearch.timer);roomSearch.scheduledKey=null;if(filters.q.trim())loadRoomSongSearch(isAdmin()?'songs':'book',filters.q,filters.tags,0);},
 'home-search':input=>{clearTimeout(roomSearch.timer);roomSearch.scheduledKey=null;if(input.value.trim())loadRoomSongSearch('home',input.value,[],0);}
});
document.addEventListener('change',e=>{if(!e.target.matches('[data-relation-select]'))return;const id=e.target.dataset.relationSelect,row=catalogView.items.flatMap(f=>f.variants||[]).find(v=>String(v.id)===id);if(!row||row.alreadyAdded)return;if(e.target.checked)selectRelationRows([row]);else{catalogView.versionSelected.delete(id);catalogView.versionRows.delete(id);}render();});

function editExtraQuota(id){
 if(!isAdmin())throw Error('請先登入管理');
 if(draft&&!demo)throw Error('請退出草稿模式，再設定正式專屬提歌權');
 const p=state.players.find(x=>x.playerId===id);if(!p)throw Error('找不到玩家');
 const existing=state.extraQuotas?.find(x=>x.streamer_id===state.currentStreamer.id&&x.player_id===id);
 modal('👑 '+hostName()+'｜'+p.name+'的專屬提歌權',field('extra_quota','每小時額外首數（0 為取消）',existing?.extra_quota||0,'number','min="0" max="100000" step="1"')+check('enabled','啟用專屬提歌權',existing?.enabled??true)+'<p class="muted">只對目前主播與這位玩家生效。先使用個人專屬額度，再使用共用額度；仍需有足夠存歌。</p>',async f=>dispatch('extraQuota',{player_id:id,extra_quota:Number(f.get('extra_quota')),enabled:f.has('enabled')}));
}
function recordTime(table,id){
 if(!isAdmin())throw Error('請先登入管理');
 const row=state[table]?.find(x=>x.id===id);if(!row)throw Error('紀錄已異動');
 const history=table==='queue'&&!['pending','waiting'].includes(row.status);
 const fields=history?['effective_at']:({queue:['at'],ledger:['at'],crowns:['activatedAt','expiresAt'],cards:['startsAt','expiresAt'],wishes:['at']}[table]||[]).filter(key=>row[key]||key==='at');
 if(!fields.length)throw Error('此紀錄尚無可修改的時間');
 const value=key=>key==='effective_at'?row.effective_at||row.completedAt||row.cancelledAt||row.storedAt||row.at:row[key];
 const original=row.original_times&&(row.original_times.effective_at||row.original_times.completedAt||row.original_times.at);
 modal(history?'修改歷史時間':'時間／備註',fields.map(key=>field(key,history?'歷史實際時間':({at:'實際時間',activatedAt:'生效時間',expiresAt:'到期時間',startsAt:'開始時間'}[key]),dateInput(value(key)),'datetime-local','required')).join('')+area('note','備註',row.note||'')+(original?'<p class="muted">原始時間：'+time(original)+'</p>':'')+(history&&['saved','live'].includes(row.kind)?'<p class="muted">修改後會同步重新計算該小時的共用與專屬提歌額度。存歌扣款首數不變。現點跨小時會計入過檔額度；改回原小時即可取消過檔。</p>':''),async f=>dispatch('recordTime',{table,id,times:Object.fromEntries(fields.map(key=>[key,isoInput(f.get(key))])),note:f.get('note')}));
}

async function jumpRemotePage(action,page,id){switch(action){
 case 'ownQueuePage':return loadOwnQueue(Math.min(page,Math.max(0,Math.ceil(ownQueue.snapshot().total/20)-1)));
 case 'ownReplacePage':return searchOwnReplacement(Math.min(page,Math.max(0,Math.ceil((ownReplacement?.total||0)/20)-1)));
 case 'favoritesPage':songFavorites.setPage(Math.min(page,Math.max(0,Math.ceil(songFavorites.state().total/20)-1)));return loadFavorites();
 case 'listeningPage':listeningView.page=page;return loadListeningPage(listeningView.playerId,listeningView.management,page);
 case 'playersPage':playerManagement.setPage(Math.min(page,Math.max(0,Math.ceil(playerManagement.state().total/20)-1)));return loadPlayerManagement();
 case 'playerArchivesPage':archivedPlayers.setPage(Math.min(page,Math.max(0,Math.ceil(archivedPlayers.state().total/20)-1)));return archivedPlayers.load();
 case 'newPracticePage':return loadNewPractice(Math.min(page,Math.max(0,Math.ceil(newPracticeView.total/20)-1)));
 case 'commonBookPage':return loadCommonBook(Math.min(page,Math.max(0,Math.ceil(commonBook.total/12)-1)));
 case 'roomSearchPage':{const view=isAdmin()?'songs':'book';return loadRoomSongSearch(view,filters.q,filters.tags,Math.min(page,Math.max(0,Math.ceil((roomSearch[view]?.total||0)/20)-1)));}
 case 'catalogPage':catalogView.page=Math.min(page,Math.max(0,Math.ceil(catalogView.total/catalogView.pageSize)-1));catalogView.loaded=false;return render();
 case 'catalogBrowsePage':return loadSharedBrowse(Math.min(page,Math.max(0,Math.ceil(sharedBrowse.total/sharedBrowse.pageSize)-1)));
 case 'catalogLyricHistory':return showSharedLyricHistory(id,page);
 case 'entryPage':return openSpaceEntry({list:true,offset:page*50});
 case 'nativePlayerPage':nativePlayerProvisioner.setPage(page);return nativePlayerProvisioner.load();
 case 'relationRoomsPage':return relationRoomsPage(id,page*50);case 'catalogProposalPage':return showLyricProposals(id,page*3);case 'crossSongPage':return loadCrossSongs(id,false,page);case 'crossSummaryPage':return loadCrossSummary(Math.min(page,Math.max(0,Math.ceil(crossView.total/20)-1)));
 default:throw Error('此列表的頁碼已更新，請重新開啟');
}}
installPageJumps({onJump:jumpRemotePage,onError:toast});
async function setListSort(key,value){
 if(!Object.hasOwn(listSorts,key)||!['newest','oldest'].includes(value)||listSorts[key]===value)return;
 listSorts[key]=value;
 for(const control of document.querySelectorAll('[data-list-sort]'))if(control.dataset.listSort===key&&control.dataset.sort){const active=control.dataset.sort===value;control.classList.toggle('active',active);control.setAttribute('aria-pressed',String(active));}
 if(key==='catalog'){catalogView.sort=value;catalogView.page=0;catalogView.membershipViews.clear();catalogView.loaded=false;render();}
 else if(key==='shared'){sharedBrowse.sort=value;sharedBrowse.membershipViews.clear();await loadSharedBrowse(0);}
 else if(key==='players'){playerManagement.setSort(value);await loadPlayerManagement();}
 else if(key==='common'){commonBook.sort=value;await loadCommonBook(0);}
 else {pages[key==='queueCurrent'?'queue':key==='queueHistory'?'queue-history':key]=1;roomSearch.generation++;roomSearch.pendingKey=null;render();}
}
document.addEventListener('click',async e=>{const control=e.target.closest('[data-list-sort][data-sort]');if(!control)return;try{await setListSort(control.dataset.listSort,control.dataset.sort);}catch(error){toast(error.message);}});
document.addEventListener('change',async e=>{try{
 if(e.target.dataset.listSort)await setListSort(e.target.dataset.listSort,e.target.value);
 if(e.target.dataset.practiceSelect)selectNewPractice(e.target.dataset.practiceSelect,e.target.checked);
 if(e.target.dataset.favoriteSelect){const id=e.target.dataset.favoriteSelect;if(e.target.checked){selectedFavorites.add(id);selectedFavoriteRows.set(id,songFavorites.state().rows.find(s=>s.songId===id));}else{selectedFavorites.delete(id);selectedFavoriteRows.delete(id);}$('#favorites-panel').innerHTML=favoritesPanelHtml();}
 if(e.target.dataset.playerSelect){e.target.checked?selectedPlayers.add(e.target.dataset.playerSelect):selectedPlayers.delete(e.target.dataset.playerSelect);$('#player-management').innerHTML=playerManagementPanel();}
}catch(error){toast(error.message);}});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.defaultPrevented||e.repeat||e.isComposing||e.keyCode===229||composingInputs.has(e.target)||e.target.tagName==='TEXTAREA'||!e.target.closest('#modal-form')||e.target.matches('[type=button],[type=submit],[data-page-key],[data-remote-page],[data-catalog-page],[data-entity-query]'))return;e.preventDefault();e.target.closest('form').requestSubmit();});

async function archiveSelectedPlayers(){
 if(!isSuperAdmin()||!admin?.accountId)throw Error('請先登入 PA Party總裁');const ids=[...selectedPlayers];if(!ids.length||ids.length>100)throw Error('一次請選 1 到 100 位玩家');if(!confirm('封存 '+ids.length+' 位玩家？存歌與歷史保留；仍有待播時整批不會封存。'))return;
 const identity=playerArchiveIdentity(),revision=state.revision,result=await api({op:'playersArchive',playerIds:ids,archived:true,revision,management:true});if(identity!==playerArchiveIdentity())return;
 if(!Array.isArray(result.players)||result.players.length!==ids.length||result.players.some(p=>!ids.includes(p.playerId)||p.archived!==true)||!Number.isSafeInteger(result.revision))throw Error('封存結果不正確');selectedPlayers.clear();state.revision=result.revision;await refresh(true);await playerManagement.load({force:true});toast('已封存 '+ids.length+' 位玩家，存歌與歷史保留');
}
async function removeSelectedFavorites(){
 const ids=[...selectedFavorites];if(!ids.length||ids.length>50)throw Error('一次請選 1 到 50 首收藏');if(!confirm('移除 '+ids.length+' 首收藏？'))return;const identity=favoritesIdentity(),result=await songFavorites.setBatch(ids,false);if(!result||identity!==favoritesIdentity())return;selectedFavorites.clear();selectedFavoriteRows.clear();await songFavorites.load({force:true});
}
async function requestSelectedFavorites(kind){
 if(!session)throw Error('請先登入玩家');const rows=[...selectedFavorites].map(id=>selectedFavoriteRows.get(id)||song(id));if(!rows.length||rows.length>50||rows.some(s=>!s))throw Error('一次請選 1 到 50 首收藏');const visibleRevision=state.revision,identity=favoriteSelectionIdentity,selectionNames=new Map([...rows,...rows.flatMap(s=>(s.pairOptions||[]).concat((s.pairSongIds||[]).map(song).filter(Boolean)))].map(s=>[s.songId,songSelection(s)]));let submitted=false;
 modal(kind==='saved'?'批次提歌':'批次現點',rows.map((s,i)=>'<fieldset class="cross-song-row"><legend>'+h(songLabel(s))+'</legend>'+favoritePairOptions(s,i)+'<p data-favorite-cost="'+i+'" aria-live="polite"></p></fieldset>').join('')+'<div id="favorite-cost-total" aria-live="polite"></div>',async (f,form)=>{
  if(submitted)throw Error('這批點歌已送出，請先查看待播；需要再次操作時請關閉並重新開啟');
  const active=()=>identity===favoritesIdentity()&&identity===favoriteSelectionIdentity&&(!form||$('#modal-form')===form&&$('#dialog').open);
  if(identity!==favoritesIdentity()||identity!==favoriteSelectionIdentity)throw Error('登入或主播已變更，請重新選取');if(state.revision!==visibleRevision)throw Error('歌曲或價格已更新，請重新開啟確認視窗');
  if(!active())return;submitted=true;
  try{const result=await api({op:'requestsBatch',revision:state.revision,jobs:[{streamer:streamerSlug,rows:rows.map((s,i)=>({songId:s.songId,expectedSong:selectionNames.get(s.songId),...(f.get('favoritePair'+i)?{expectedPair:selectionNames.get(f.get('favoritePair'+i))}:{}),kind,pairSongId:f.get('favoritePair'+i)||'',giftConfirmed:true}))}]});if(!active())return;const item=result.results?.[0];if(!item?.ok)throw Error(item?.unknown?'結果待確認，請先查看待播，避免重複送出':item?.error||'點歌結果未確認，請先查看待播');selectedFavorites.clear();selectedFavoriteRows.clear();await refresh(true);if(active())toast('已一起送出 '+item.count+' 首'+(kind==='saved'?'提歌':'現點'));
  }catch(error){if(!active())return;throw Error(error.message+'；送出結果不明時請先查看待播，勿重複送出；需要再次操作時請關閉並重新開啟');}
 });
 const form=$('#modal-form'),updateCosts=()=>{
  let credits=0,price=0,double=0,hall=0,error='';
  for(const [i,item] of rows.entries()){
   const target=form.querySelector('[data-favorite-cost="'+i+'"]');
   try{const pairSongId=form.querySelector('[name="favoritePair'+i+'"]')?.value||'',quote=quoteSong(state,item.songId,{pairSongId,expectedSong:selectionNames.get(item.songId),...(pairSongId?{expectedPair:selectionNames.get(pairSongId)}:{})},session.playerId,clock()),fees=requestFees(state,crownFor(state,item.songId,clock()),session.playerId,quote.creditCost);
    credits+=quote.creditCost;price+=fees.price;double+=fees.double;hall+=fees.fees?.hall??fees.double;
    target.textContent=(quote.creditCost===1?'':'ⓘ 此首占 '+(quote.creditCost===.5?'半':quote.creditCost+' ')+'首歌單 · ')+(kind==='live'?'':'使用 '+quote.creditCost+' 首存歌');
   }catch(e){target.textContent=e.message;error=e.message;}
  }
  const total=form.querySelector('#favorite-cost-total'),open=!!total.querySelector('details[open]');total.innerHTML=error?'<p class="notice warning">請先確認歌曲資料：'+h(error)+'</p>':kind==='live'?giftReveal(roomPricing(state),liveFeeQuote({price,double,fees:{units:credits,singer:price,host:double,hall,source:'base',plans:[]}}),{open,showUnits:true})+'<p class="muted">合計 '+credits+' 首，現點不占每小時提歌名額；每首等主播確認禮物。</p>':'<p class="notice">合計使用 '+credits+' 首存歌及提歌額度。</p>';
  form.querySelector('[type="submit"]').disabled=!!error;
 };
 form.addEventListener('change',updateCosts);updateCosts();
}
function favoritePairOptions(s,i){if(Number(s.creditCost)!==.5)return '';const pairs=(s.pairSongIds||[]).map(song).filter(p=>p&&!p.hidden&&!p.deleted&&!p.disabled&&p.active!==false&&p.available!==false);return '<label>演唱方式<select name="favoritePair'+i+'">'+('<option value="">請選擇：唱兩次或搭配半首歌</option>'+(s.shortMode!=='pair'?'<option value="'+h(s.songId)+'">本首唱兩次（1 首）</option>':''))+pairs.map(p=>'<option value="'+h(p.songId)+'">搭配 '+h(p.title)+'</option>').join('')+'</select></label>';}

function crossIdentity(){return JSON.stringify([session?.accountId,session?.playerId,state.currentStreamer?.spaceId||'space-001']);}
function ownQueueIdentity(){return JSON.stringify([crossIdentity(),state.currentStreamer?.id]);}
const ownQueueView={picking:false,all:false};
function renderOwnQueue(){
 const panel=$('#own-queue-panel');if(!panel||demo||draft)return;const v=ownQueue.snapshot(),disabled=v.loading?'disabled':'',n=v.selected.size,picking=ownQueueView.picking,all=ownQueueView.all||picking||v.page>0||v.total<=3,rows=all?v.rows:v.rows.slice(0,3),now=Date.now()+offset;
 // 平常只列前三首；按「看全部」或「選多首」才出現排序、勾選。真的要取消的紅色按鈕只在有勾選時出現。
 panel.innerHTML='<div class="section-head"><h2>排隊中'+(v.total?' '+v.total+' 首':'')+'</h2><span class="oq-head">'+(v.total>1?button(picking?'完成':'選多首','ownQueuePick','','tiny pc-link','aria-pressed="'+picking+'"'):'')+button('↻','ownQueueRefresh','','tiny pc-link','aria-label="更新排隊" title="更新排隊" '+disabled)+'</span></div>'
  +(all&&v.total>3||picking?'<div class="oq-tools"><label class="oq-sort">排序<select id="own-queue-sort"><option value="newest" '+(v.sort==='newest'?'selected':'')+'>最新優先</option><option value="oldest" '+(v.sort==='oldest'?'selected':'')+'>最舊優先</option></select></label>'+(ownQueueView.all&&!picking?button('收起','ownQueueAll','','tiny pc-link'):'')+'</div>':'')
  +(picking?'<div class="oq-select"><span class="oq-count" role="status">已勾選 <b>'+n+'</b> 首</span>'+button('全選本頁','ownQueueSelectPage','','oq-link',disabled)+(n?button('清除勾選','ownQueueClear','','oq-link')+button('取消這 '+n+' 首點歌','ownQueueCancel','','tiny danger oq-cancel',disabled):'')+'</div>':'')
  +(v.error?'<p class="error">'+h(v.error)+'</p>':'')
  +rows.map(row=>{const title=ownRowTitle(row);return '<article class="own-queue-row pc-song">'+(picking?'<label class="own-queue-select"><input type="checkbox" data-own-queue-select="'+h(row.id)+'" aria-label="選取 '+h(title)+'" '+(v.selected.has(row.id)?'checked':'')+' '+disabled+'></label>':'')+'<div class="info pc-t"><b>'+h(title)+'</b><small>'+h(row.name)+(row.active?'':'（暫未開放）')+' · '+(row.kind==='saved'?'提歌':'現點')+' · '+h(ownRowStage(row,now))+'</small><small>'+time(row.at)+(row.selfProvided?' · '+h(requestSourceLabel(row)):'')+(row.test?' · 測試':'')+'</small></div>'+(picking?'':'<div class="actions">'+(row.active?button('換歌','ownQueueReplace',row.id,'tiny',disabled):'')+button('取消','ownQueueCancel',row.id,'tiny danger',disabled)+'</div>')+'</article>';}).join('')
  +(!v.rows.length&&!v.error?'<p class="pc-none" role="status">'+(v.loading?'讀取中…':'目前沒有排隊的歌')+'</p>':'')
  +(!all?button('看全部 '+v.total+' 首','ownQueueAll','','mc-all'):'')
  +(v.total>20||v.page?'<div class="pagination">'+button('上一頁','ownQueuePage','-1','tiny',v.page&&!v.loading?'':'disabled')+'<small>第 '+(v.page+1)+' 頁 · 共 '+v.total+' 首</small>'+button('下一頁','ownQueuePage','1','tiny',(v.page+1)*20<v.total&&!v.loading?'':'disabled')+'</div>':'');
}
async function loadOwnQueue(page=ownQueue.snapshot().page,force=false){if(!session||isAdmin()||demo||draft)return;await ownQueue.load(Math.max(0,page),force,state.revision);renderOwnQueue();}
// 12.25-BAR.1 浮窗：只有玩家端、有歌在排時才出現；目前主播的歌直接用頁面資料，其他主播的才讀一次自己的待播。
const ownBarOn=()=>!!session?.playerId&&!isAdmin()&&!demo&&!draft&&!entryPending&&!managementPage()&&!inNativeSpace()&&!!state.currentStreamer;
const ownBarList=()=>ownBarOn()?ownBarRows({queue:state.queue,playerId:session.playerId,room:state.currentStreamer,away:ownBar.snapshot().rows}):[];
function ownBarMarkup(){if(route==='center'&&centerTab(subtab)==='overview')return '';try{return ownBarHtml(ownBarList(),{h,now:Date.now()+offset,open:ownBarView.open,busy:ownBarView.busy});}catch{return '';}}
function paintOwnBar(){const slot=$('#own-bar-slot');if(slot){slot.innerHTML=ownBarMarkup();rollOwnBar(slot);}}
function syncOwnBar(){
 if(!ownBarOn())return;const v=ownBarView,key=ownQueueIdentity(),sig=state.queue.filter(q=>q.playerId===session.playerId&&['pending','waiting'].includes(q.status)).map(q=>q.id).sort().join(','),age=Date.now()-v.at,away=ownBar.snapshot().rows.some(r=>r.streamerId!==state.currentStreamer.id);
 // 換身分／主播、自己的點歌有增減才重讀；有其他主播的歌在排時每分鐘看一次，平常 5 分鐘以上才看一次。
 if(key===v.key&&sig===v.sig&&age<(away?60000:300000)){paintOwnBar();return;}
 Object.assign(v,{key,sig,at:Date.now()});ownBar.load(0,true,state.revision).catch(()=>{});
}
async function reloadOwnBar(){if(!ownBarOn())return;ownBarView.at=Date.now();await ownBar.load(0,true,state.revision);}
async function runOwnBar(act,row){
 if(ownBarView.busy)return;ownBarView.busy=true;paintOwnBar();
 // 先拿最新的一份再動手，避免對著已經唱完或取消的歌操作。
 try{await reloadOwnBar();}finally{ownBarView.busy=false;paintOwnBar();}
 const fresh=ownBar.snapshot(),current=fresh.rows.find(r=>r.id===row.id);
 if(fresh.error)throw Error(fresh.error);if(!current){await refresh(true).catch(()=>{});throw Error('這首已經唱完或取消了');}
 if(act==='swap')await openOwnReplacement(row.id,ownBar);else await cancelOwnQueue([current],ownBar);
}
async function openOwnQueueCenter(){ownBarView.open=false;ownQueueView.all=true;subtab='overview';await go('center');requestAnimationFrame(()=>$('.center-waiting')?.scrollIntoView({block:'center',behavior:'smooth'}));}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ob]');if(!b)return;const act=b.dataset.ob;
 if(act==='toggle'){ownBarView.open=!ownBarView.open;paintOwnBar();return;}
 if(act==='all'){openOwnQueueCenter().catch(error=>toast(error.message));return;}
 const row=ownBarList().find(r=>r.id===b.dataset.id);if(!row){toast('這首已經有新的狀態，請看最新待播');return;}
 runOwnBar(act,row).catch(error=>toast(error.message));});
async function sendOwnQueueBatch(body){try{return await api(body);}catch(error){throw Error(error.message+'；結果未確認，請先查看最新待播，勿重複送出');}}
// 剛好有別人同時動到資料時，伺服器會整批退回、什麼都沒做；換成最新版本自動再送一次就好。
const ownBatchStale=result=>Array.isArray(result?.results)&&result.results.length>0&&result.results.every(r=>r&&!r.ok&&!r.unknown&&/資料剛更新/.test(r.error||''));
async function cancelOwnQueue(rows,source=ownQueue){
 if(demo||draft||!session||isAdmin())throw Error('請先正式登入玩家');const jobs=ownQueueCancelJobs(rows),identity=ownQueueIdentity(),revision=source.snapshot().revision;let submitted=false,form;
 modal('取消歌曲','<p>取消下列 '+rows.length+' 首？額度依各首原來源恢復，取消紀錄保留。</p><div class="own-queue-review">'+rows.map(row=>'<p><b>'+h(row.name)+'</b> · '+h(row.title)+'</p>').join('')+'</div>',async()=>{
  const active=()=>identity===ownQueueIdentity()&&$('#modal-form')===form&&$('#dialog').open;
  if(submitted)throw Error('這批已送出，請先查看最新待播再重新開啟');if(!active())throw Error('登入或主播已變更，請重新開啟');submitted=true;
  let result=await sendOwnQueueBatch({op:'ownQueueBatch',revision,jobs});
  if(ownBatchStale(result)&&active()){await source.load(source.snapshot().page,true,state.revision);if(!active())return;result=await sendOwnQueueBatch({op:'ownQueueBatch',revision:source.snapshot().revision,jobs});}
  if(!active())return;
  const results=source.settle(jobs,result);await refresh(true).catch(()=>{});if(!active())return;await loadOwnQueue();reloadOwnBar().catch(()=>{});if(!active())return;
  if(results.some(row=>!row.ok))throw Error(results.map(row=>(rows.find(item=>item.slug===row.streamer)?.name||row.streamer)+'：'+(row.ok?'已取消 '+row.count+' 首':row.unknown?'結果待確認，請先查看待播，勿重複送出':row.error)).join('；'));
  modal('✅ 歌曲已取消','<p>已取消 '+rows.length+' 首歌曲，額度依各首原來源恢復；未使用額度的歌曲無額度變動。</p><p class="muted">每首的實際恢復首數請看待播歷史與通知。</p><div class="actions dialog-actions"><button class="primary" type="button" data-act="close">確認</button></div>');
 },'確定取消');form=$('#modal-form');const back=form?.querySelector?.('.dialog-actions [data-act=close]');if(back)back.textContent='先不要';
}
async function openOwnReplacement(id,source=ownQueue){
 if(demo||draft||!session||isAdmin())throw Error('請先正式登入玩家');const row=source.snapshot().rows.find(row=>row.id===id);if(!row||!row.active)throw Error('請先更新自己的待播');
 const d={row,identity:ownQueueIdentity(),rows:[],total:0,page:0,chosen:null,quote:null,revision:null,generation:0,submitted:false,form:null};ownReplacement=d;
 modal('更換自己的待播','<p><b>'+h(row.name)+'</b> · 原歌曲《'+h(row.title)+'》</p><div class="own-replace-search"><input id="own-replace-query" type="search" maxlength="100" placeholder="搜尋此主播的歌名或歌手" aria-label="搜尋換歌曲目">'+button('搜尋','ownReplaceSearch','','tiny')+'</div><div id="own-replace-results"></div><div id="own-replace-chosen"></div><div id="own-replace-quote"></div><p class="muted">保留原點歌編號、時間、來源與操作歷史；換歌後請等主播重新確認。</p>',async f=>{
  if(d.submitted)throw Error('換歌已送出，請先查看最新待播再重新開啟');if(!ownReplacementActive(d)||!d.chosen||!d.quote)throw Error('請選歌並確認最新首數與費用');
  const pairSongId=$('#own-replace-pair')?.value||'',jobs=[{streamer:row.slug,rows:[{id:row.id,operation:'replace',songId:d.chosen.songId,expectedSong:songSelection(d.chosen),...(pairSongId?{expectedPair:songSelection([d.chosen,...(d.chosen.pairOptions||[])].find(p=>p.songId===pairSongId))}:{}),pairSongId,giftConfirmed:true}]}];d.submitted=true;
  const result=await sendOwnQueueBatch({op:'ownQueueBatch',revision:d.revision,jobs});if(!ownReplacementActive(d))return;
  const results=source.settle(jobs,result);await refresh(true).catch(()=>{});if(!ownReplacementActive(d))return;await loadOwnQueue();reloadOwnBar().catch(()=>{});if(!ownReplacementActive(d))return;
  if(!results[0].ok)throw Error(results[0].unknown?'結果待確認，請先查看待播，勿重複送出':results[0].error||'換歌未完成');toast('換歌已送出，等待主播重新確認');
 },'確定換歌');d.form=$('#modal-form');const back=d.form?.querySelector?.('.dialog-actions [data-act=close]');if(back)back.textContent='先不要';
 $('#own-replace-query').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing&&event.keyCode!==229&&!composingInputs.has(event.target)){event.preventDefault();searchOwnReplacement(0).catch(error=>toast(error.message));}});
}
function ownReplacementActive(d){return ownReplacement===d&&d.identity===ownQueueIdentity()&&$('#modal-form')===d.form&&$('#dialog').open;}
async function searchOwnReplacement(page=0){
 const d=ownReplacement;if(!d||!ownReplacementActive(d)||d.submitted)return;const generation=++d.generation;d.page=Math.max(0,page);$('#own-replace-results').innerHTML='<small>搜尋中…</small>';
 try{const result=await api({op:'playerSongChoices',streamer:d.row.slug,q:$('#own-replace-query').value,tags:[],page:d.page,limit:20});if(!ownReplacementActive(d)||generation!==d.generation)return;
  if(!Array.isArray(result.rows)||result.rows.length>20||!Number.isSafeInteger(result.total)||result.total<0||result.rows.some(row=>!row||typeof row.songId!=='string'||typeof row.title!=='string'||typeof row.artist!=='string'))throw Error('換歌曲目資料不正確');d.rows=result.rows;d.total=result.total;const last=Math.max(0,Math.ceil(d.total/20)-1);if(d.page>last)return searchOwnReplacement(last);
  $('#own-replace-results').innerHTML=result.rows.map(row=>button(h(row.title)+' · '+h(row.artist),'ownReplaceChoose',row.songId,'tiny')).join('')+(d.rows.length?'':blank('沒有符合的歌曲'))+'<div class="pagination">'+button('上一頁','ownReplacePage','-1','tiny',d.page?'':'disabled')+'<small>第 '+(d.page+1)+' 頁 · 共 '+d.total+' 首</small>'+button('下一頁','ownReplacePage','1','tiny',(d.page+1)*20<d.total?'':'disabled')+'</div>';
 }catch(error){if(ownReplacementActive(d)&&generation===d.generation)$('#own-replace-results').innerHTML='<p class="error">'+h(error.message)+'</p>';}
}
async function chooseOwnReplacement(id){
 const d=ownReplacement;if(!d||!ownReplacementActive(d)||d.submitted)return;d.chosen=d.rows.find(row=>row.songId===id);if(!d.chosen)return;d.quote=null;
 const s=d.chosen,pairs=s.pairOptions||[],options=Number(s.creditCost)===.5?'<label>演唱方式<select id="own-replace-pair">'+('<option value="">請選擇：唱兩次或搭配半首歌</option>'+(s.shortMode!=='pair'?'<option value="'+h(s.songId)+'">本首唱兩次（1 首）</option>':''))+pairs.map(pair=>'<option value="'+h(pair.songId)+'">搭配 '+h(pair.title)+'</option>').join('')+'</select></label>':'';
 $('#own-replace-chosen').innerHTML='<p>已選：<b>'+h(s.title)+'</b> · '+h(s.artist)+'</p>'+options;
 $('#own-replace-pair')?.addEventListener('change',()=>quoteOwnReplacement().catch(error=>toast(error.message)));await quoteOwnReplacement();
}
async function quoteOwnReplacement(){
 const d=ownReplacement;if(!d||!ownReplacementActive(d)||d.submitted||!d.chosen)return;const generation=++d.generation;d.quote=null;$('#own-replace-quote').innerHTML='<small>核對首數與費用中…</small>';
 try{const result=await api({op:'ownQueueQuote',streamer:d.row.slug,choice:{id:d.row.id,songId:d.chosen.songId,expectedSong:songSelection(d.chosen),...($('#own-replace-pair')?.value?{expectedPair:songSelection([d.chosen,...(d.chosen.pairOptions||[])].find(p=>p.songId===$('#own-replace-pair').value))}:{}),pairSongId:$('#own-replace-pair')?.value||''}});if(!ownReplacementActive(d)||generation!==d.generation)return;
  const q=result.quote;if(!Number.isSafeInteger(result.revision)||result.revision<0||!q||q.kind!==d.row.kind||q.songId!==d.chosen.songId||![q.creditCost,q.price,q.double].every(n=>Number.isFinite(n)&&n>=0))throw Error('換歌首數或費用未確認');d.quote=q;d.revision=result.revision;
  $('#own-replace-quote').innerHTML='<p>'+q.creditCost+' 首'+(q.kind==='saved'?'存歌（完成演唱時扣除）':'現點，換歌後需等主播重新確認')+'</p>'+(q.kind==='live'?liveFeeHtml({price:q.price,double:q.double,fees:q.fees||{units:q.creditCost,singer:q.price,host:q.double,hall:q.double}}):'');
 }catch(error){if(ownReplacementActive(d)&&generation===d.generation)$('#own-replace-quote').innerHTML='<p class="error">'+h(error.message)+'</p>';}
}
document.addEventListener('change',event=>{try{if(event.target.dataset.ownQueueSelect)ownQueue.select(event.target.dataset.ownQueueSelect,event.target.checked);if(event.target.id==='own-queue-sort')ownQueue.setSort(event.target.value).catch(error=>toast(error.message));}catch(error){toast(error.message);}});
const crossStatusName={idle:'空閒中',preparing:'準備中',busy:'忙碌中',paused:'暫停點歌'};
function centerWaitingHtml(){return '<section class="card pc-card center-waiting"><div id="own-queue-panel">'+(demo||draft?'<div class="section-head"><h2>排隊中</h2></div><small>跨主播操作需正式登入；預覽與草稿不會送出。</small>':'<div class="section-head"><h2>排隊中</h2></div><p class="pc-none">讀取中…</p>')+'</div>'+(crossRoomsOpen()?button('跨主播點歌','crossStreamers','','pc-wide'):'')+'</section>';}
// 12.25-DICE.1 一位主播一小列；只有一頁就不放頁碼，統一提歌／現點固定在最下面。
const crossAvatar=name=>'<span class="cr-av" aria-hidden="true">'+h([...String(name||'？')][0])+'</span>';
function crossSummaryHtml(){
 const pages=Math.max(1,Math.ceil(crossView.total/20));
 return '<div class="cross-room-options">'+crossView.rows.map(r=>{const on=crossView.selected.has(r.streamerId),off=r.status==='paused',wait=r.waitingCount?'待播 '+r.waitingCount+' 首'+(r.waitingTitle?'：'+r.waitingTitle:''):'沒有待播';
  return '<label class="cross-room-option'+(on?' is-on':'')+(off?' is-off':'')+'"><input type="checkbox" data-cross-room="'+h(r.streamerId)+'" '+(on?'checked':'')+' '+(off?'disabled':'')+'>'+crossAvatar(r.name)+'<span class="cross-room-description"><b>'+h(r.name)+'</b><small title="'+h(wait)+'">存歌 '+r.storedCredits+' 首 · '+h(wait)+'</small></span><em class="cr-state is-'+h(r.status)+'">'+h(crossStatusName[r.status])+'</em></label>';}).join('')+'</div>'
  +(pages>1?'<div class="pagination">'+button('上一頁','crossSummaryPage','-1','tiny',crossView.page?'':'disabled')+'<small>第 '+(crossView.page+1)+' 頁 · 共 '+crossView.total+' 位主播</small>'+button('下一頁','crossSummaryPage','1','tiny',(crossView.page+1)*20<crossView.total?'':'disabled')+'</div>':'');
}
function renderCrossStreamers(){
 const panel=$('#cross-streamer-panel');if(!panel)return;const n=crossView.selected.size,keep=panel.querySelector?.('.cross-room-options')?.scrollTop||0,focus=document.activeElement?.dataset?.crossRoom||'';
 panel.innerHTML='<div class="cr-bar"><small>'+(crossView.total?'共 '+crossView.total+' 位主播':'')+'</small>'+button('本頁全選','crossSelectPage','','tiny cr-link')+button('取消選取','crossClear','','tiny cr-link',n?'':'disabled')+'</div>'+(crossView.loading?blank('讀取主播中…'):crossView.error?'<p class="error">'+h(crossView.error)+'</p>':crossSummaryHtml())
  +'<div class="cr-foot"><small aria-live="polite">已選 '+n+' 位</small>'+button('統一提歌','crossRequest','saved','primary',n?'':'disabled')+button('統一現點','crossRequest','live','',n?'':'disabled')+'</div>';
 // 勾一位就重畫一次：捲到哪裡、停在哪一位都留在原地。
 const list=panel.querySelector?.('.cross-room-options');if(list){if(keep)list.scrollTop=keep;if(focus)[...list.querySelectorAll('[data-cross-room]')].find(x=>x.dataset.crossRoom===focus)?.focus({preventScroll:true});}
}
async function loadCrossSummary(page=0,force=false){
 if(!session||demo||draft)return;const identity=crossIdentity(),key=identity+':'+state.revision+':'+page;if(crossView.key===key&&!force)return;if(crossView.key&&!crossView.key.startsWith(identity+':')){crossView.selected.clear();crossView.rows=[];crossView.total=0;}crossView.key=key;crossView.page=page;crossView.loading=true;crossView.error='';const generation=++crossView.generation;renderCrossStreamers();
 try{const response=await api({op:'playerStreamerSummary',page,limit:20});if(generation!==crossView.generation||identity!==crossIdentity())return;if(!Array.isArray(response.rows)||response.rows.length>20||!Number.isSafeInteger(response.total)||response.total<response.rows.length||response.rows.some(r=>!r||typeof r.streamerId!=='string'||typeof r.slug!=='string'||typeof r.name!=='string'||!['idle','preparing','busy','paused'].includes(r.status)||!Number.isFinite(r.storedCredits)||!Number.isSafeInteger(r.waitingCount)||r.waitingCount<0))throw Error('主播狀態資料不正確');crossView.rows=response.rows;crossView.total=response.total;for(const r of response.rows)if(crossView.selected.has(r.streamerId)){if(r.status==='paused')crossView.selected.delete(r.streamerId);else crossView.selected.set(r.streamerId,r);}
 }catch(error){if(generation===crossView.generation){crossView.error=error.message;crossView.rows=[];}}finally{if(generation===crossView.generation){crossView.loading=false;renderCrossStreamers();}}
}
async function openCrossStreamers(){if(!session)return loginDialog();crossView.open=true;crossView.selected.clear();modal('跨主播點歌','<div id="cross-streamer-panel" class="pa-slim"></div>');$('#dialog').addEventListener('close',()=>crossView.open=false,{once:true});await loadCrossSummary(0,true);}
async function confirmCrossRequest(jobs,active,revision){
 const result=await api({op:'requestBatchQuote',revision,jobs});if(!active())return false;
 if(!Array.isArray(result.results)||result.results.length!==jobs.length)throw Error('無法確認點歌金額，請稍後重試');
 const lines=[];
 for(const [i,item] of result.results.entries()){
  if(item.streamer!==jobs[i].streamer||!item.ok||!Array.isArray(item.quotes)||item.quotes.length!==jobs[i].rows.length)throw Error(item.error||'無法確認點歌金額');
  jobs[i].expectedQuotes=item.quotes;
  const room=[...crossView.selected.values()].find(r=>r.slug===item.streamer);
  lines.push(room?.name||item.streamer);
  for(const q of item.quotes){if(!Number.isFinite(q.creditCost)||q.creditCost<=0||q.kind==='live'&&(!Number.isFinite(q.price)||!Number.isFinite(q.double)))throw Error('點歌金額資料不正確');lines.push(q.title+'：'+(q.kind==='live'?liveFeeText({price:q.price,double:q.double,fees:q.fees||{units:q.creditCost,singer:q.price,host:q.double,hall:q.double}})+'（不占提歌名額）':'使用 '+q.creditCost+' 首存歌及提歌額度'));}
 }
 return confirm(lines.join('\n')+'\n\n確認送出？');
}
async function openCrossRequest(kind){
 const rows=[...crossView.selected.values()];if(!rows.length||rows.length>10)throw Error('一次請選 1 到 10 位主播');if(!['saved','live'].includes(kind)||rows.some(r=>r.status==='paused'))throw Error('暫停點歌的主播無法勾選');crossView.drafts.clear();crossView.submitted=false;const identity=crossIdentity();
 for(const r of rows)crossView.drafts.set(r.streamerId,{room:r,chosen:null,rows:[],tags:[],tagOptions:[],q:'',page:0,total:0,loading:false,generation:0,selfProvided:false,source:'manual',error:''});
 modal(kind==='saved'?'跨主播統一提歌':'跨主播統一現點','<form id="cross-request-form" class="pa-slim"><label class="check-row"><input type="checkbox" data-cross-all-self>全選自帶（系統自動選歌）</label>'+rows.map(r=>'<section class="cross-song-row" data-cross-row="'+h(r.streamerId)+'"><div class="cr-who">'+crossAvatar(r.name)+'<h3>'+h(r.name)+'</h3><label class="check-row"><input type="checkbox" data-cross-self="'+h(r.streamerId)+'">自帶</label></div><div class="cross-song-controls"><input type="search" maxlength="100" data-cross-query="'+h(r.streamerId)+'" placeholder="搜尋此主播歌本">'+button('搜尋','crossSongSearch',r.streamerId)+button(diceHtml(),'crossSongDraw',r.streamerId,'tiny dice-button','aria-label="抽一首"')+'</div><details><summary>選標籤</summary><div data-cross-tags="'+h(r.streamerId)+'"></div></details><div data-cross-song="'+h(r.streamerId)+'"></div><div class="cross-song-results" data-cross-results="'+h(r.streamerId)+'"></div></section>').join('')+'<p class="muted">每位主播各自驗證存歌、額度與狀態，結果會逐一顯示。</p><p class="error" id="cross-error"></p><div class="actions"><button type="submit" class="primary">送出'+(kind==='saved'?'提歌':'現點')+'</button></div></form><div id="cross-results" aria-live="polite"></div>');
 const form=$('#cross-request-form'),active=()=>identity===crossIdentity()&&$('#cross-request-form')===form&&$('#dialog').open;form.onsubmit=async e=>{e.preventDefault();if(crossView.submitted)return;if(identity!==crossIdentity()){if($('#cross-request-form')===form&&$('#dialog').open)form.querySelector('#cross-error').textContent='登入或空間已變更，請重新開啟';return;}if(!active())return;const data=new FormData(form);try{const jobs=rows.map(r=>{const d=crossView.drafts.get(r.streamerId);if(!d?.chosen)throw Error('請為 '+r.name+' 選一首歌');return {streamer:r.slug,rows:[{songId:d.chosen.songId,expectedSong:songSelection(d.chosen),...(form.querySelector('[data-cross-pair="'+r.streamerId+'"]')?.value?{expectedPair:songSelection([d.chosen,...(d.chosen.pairOptions||[])].find(p=>p.songId===form.querySelector('[data-cross-pair="'+r.streamerId+'"]').value))}:{}),kind,selfProvided:d.selfProvided,source:d.source||'manual',pairSongId:form.querySelector('[data-cross-pair="'+r.streamerId+'"]')?.value||'',giftConfirmed:true}]};});crossView.submitted=true;for(const control of form.querySelectorAll('input,button,select'))control.disabled=true;
  const quotedRevision=state.revision;try{if(!await confirmCrossRequest(jobs,active,quotedRevision)){crossView.submitted=false;for(const control of form.querySelectorAll('input,button,select'))control.disabled=false;return;}}catch(error){crossView.submitted=false;for(const control of form.querySelectorAll('input,button,select'))control.disabled=false;throw error;}
  if(!active())return;
  const result=await api({op:'requestsBatch',revision:quotedRevision,jobs});if(!active())return;if(!Array.isArray(result.results)||result.results.length!==jobs.length)throw Error('送出結果未確認，請先查看各主播待播');$('#cross-results').innerHTML=result.results.map(item=>'<p class="notice '+(item.ok?'':'warning')+'"><b>'+h(rows.find(r=>r.slug===item.streamer)?.name||item.streamer)+'</b> · '+h(item.unknown?'結果待確認，請先查看待播，避免重複送出':item.ok?'已送出':item.error||'未送出')+'</p>').join('');await refresh(true);if(active()){await loadCrossSummary(crossView.page,true);if(active()&&!crossView.error)resetConfirmedCrossBatch(result,form);}
 }catch(error){if(active())form.querySelector('#cross-error').textContent=error.message+(crossView.submitted?'；送出結果不明時請先查看待播，勿重複送出。':'');}};
 await Promise.all(rows.map(r=>loadCrossSongs(r.streamerId,false,0)));for(const r of rows){const d=crossView.drafts.get(r.streamerId);if(d&&!d.q&&!d.chosen){d.rows=[];d.total=0;renderCrossSong(r.streamerId);}}
}
function crossRowElement(id){return [...document.querySelectorAll('[data-cross-row]')].find(el=>el.dataset.crossRow===id);}
function resetConfirmedCrossBatch(result,form){
 if(result.results.some(item=>item.unknown))return;
 for(const item of result.results.filter(item=>item.ok)){
  const draft=[...crossView.drafts.values()].find(value=>value.room.slug===item.streamer);if(!draft)continue;
  draft.chosen=null;draft.rows=[];draft.total=0;draft.q='';draft.selfProvided=false;draft.source='manual';draft.error='';
  const row=crossRowElement(draft.room.streamerId);if(row){row.querySelector('[data-cross-query]').value='';row.querySelector('[data-cross-self]').checked=false;renderCrossSong(draft.room.streamerId);}
 }
 for(const control of form.querySelectorAll('input,button,select'))control.disabled=false;
 const gift=form.querySelector('[name=gift]'),allSelf=form.querySelector('[data-cross-all-self]');if(gift)gift.checked=false;if(allSelf)allSelf.checked=false;
 crossView.submitted=false;
 form.querySelector('#cross-error').textContent='已更新可用額度，可以選擇下一批歌曲。';
}
function renderCrossSong(id){const d=crossView.drafts.get(id),row=crossRowElement(id);if(!d||!row)return;const tags=row.querySelector('[data-cross-tags]');tags.innerHTML=d.tagOptions.map(t=>'<label class="tag"><input type="checkbox" data-cross-tag="'+h(id)+'" value="'+h(t)+'" '+(d.tags.includes(t)?'checked':'')+'> '+h(t)+'</label>').join('');row.querySelector('[data-cross-song]').innerHTML=d.chosen?'<p>已選：<b>'+h(d.chosen.title)+'</b> · '+h(songArtistLabel(d.chosen))+'</p>'+crossPairOptions(d.chosen,id):'<small>請搜尋或擲骰子選歌</small>';row.querySelector('[data-cross-results]').innerHTML=d.loading?'<small>搜尋中…</small>':d.error?'<p class="error">'+h(d.error)+'</p>':d.rows.map(s=>button(h(songLabel(s)),'crossSongChoose',id,'tiny','data-song="'+h(s.songId)+'"')).join('')+(d.total>20?'<div class="pagination" data-total-pages="'+Math.max(1,Math.ceil(d.total/20))+'">'+button('上一頁','crossSongPage',id,'tiny','data-page="'+(d.page-1)+'" '+(d.page?'':'disabled'))+'<small>第 '+(d.page+1)+' 頁</small>'+button('下一頁','crossSongPage',id,'tiny','data-page="'+(d.page+1)+'" '+((d.page+1)*20<d.total?'':'disabled'))+'</div>':'');}
async function loadCrossSongs(id,random=false,page=0,randomSource='cross_draw'){const d=crossView.drafts.get(id),row=crossRowElement(id);if(!d||!row||crossView.submitted)return;const identity=crossIdentity(),generation=++d.generation;d.q=row.querySelector('[data-cross-query]').value;d.loading=true;d.error='';d.page=Math.max(0,page);renderCrossSong(id);try{const result=await api({op:'playerSongChoices',streamer:d.room.slug,q:random?'':d.q,tags:d.tags,random,page:d.page,limit:random?1:20});if(identity!==crossIdentity()||generation!==d.generation||!crossRowElement(id))return;if(!Array.isArray(result.rows)||result.rows.length>(random?1:20)||!Number.isSafeInteger(result.total))throw Error('歌曲搜尋資料不正確');d.rows=result.rows;d.total=result.total;d.tagOptions=[...new Set(result.tagOptions||d.rows.flatMap(s=>s.tags||[]))];if(random){if(!d.rows.length)throw Error('沒有同時符合所選標籤的歌曲');d.chosen=d.rows[0];d.selfProvided=true;d.source=randomSource;const self=row.querySelector('[data-cross-self]');if(self)self.checked=true;d.rows=[];d.total=0;}}catch(error){if(generation===d.generation)d.error=error.message;}finally{if(generation===d.generation){d.loading=false;renderCrossSong(id);}}}
function chooseCrossSong(id,songId){const d=crossView.drafts.get(id);if(!d||crossView.submitted)return;const chosen=d.rows.find(s=>s.songId===songId);if(!chosen)return;d.chosen=chosen;d.selfProvided=false;d.source='manual';const self=crossRowElement(id)?.querySelector('[data-cross-self]');if(self)self.checked=false;d.rows=[];d.total=0;renderCrossSong(id);}
function crossPairOptions(s,id){if(Number(s.creditCost)!==.5)return '';const options=s.pairOptions||[];return '<label>演唱方式<select data-cross-pair="'+h(id)+'">'+('<option value="">請選擇：唱兩次或搭配半首歌</option>'+(s.shortMode!=='pair'?'<option value="'+h(s.songId)+'">本首唱兩次（1 首）</option>':''))+options.map(p=>'<option value="'+h(p.songId)+'">搭配 '+h(p.title)+'</option>').join('')+'</select></label>';}
document.addEventListener('change',async e=>{try{if(e.target.dataset.crossRoom){const id=e.target.dataset.crossRoom,row=crossView.rows.find(r=>r.streamerId===id);if(row&&row.status!=='paused'&&e.target.checked)crossView.selected.set(id,row);else crossView.selected.delete(id);renderCrossStreamers();}
 if(e.target.dataset.crossSelf){const d=crossView.drafts.get(e.target.dataset.crossSelf);if(d){d.selfProvided=e.target.checked;d.source=d.selfProvided?'cross_self':'manual';if(d.selfProvided)await loadCrossSongs(e.target.dataset.crossSelf,true,0,'cross_self');else{d.chosen=null;renderCrossSong(e.target.dataset.crossSelf);}}}
 if(e.target.hasAttribute('data-cross-all-self')){const checked=e.target.checked;const tasks=[];for(const [id,d] of crossView.drafts){d.selfProvided=checked;d.source=checked?'cross_self':'manual';if(!checked)d.chosen=null;const row=crossRowElement(id);if(row)row.querySelector('[data-cross-self]').checked=checked;if(checked)tasks.push(loadCrossSongs(id,true,0,'cross_self'));}await Promise.all(tasks);}
 if(e.target.dataset.crossTag){const id=e.target.dataset.crossTag,d=crossView.drafts.get(id),row=crossRowElement(id);d.tags=[...row.querySelectorAll('[data-cross-tag]:checked')].map(x=>x.value);d.chosen=null;await loadCrossSongs(id,d.selfProvided,0,d.source==='cross_draw'?'cross_draw':'cross_self');}
}catch(error){toast(error.message);}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&!composingInputs.has(e.target)&&e.target.dataset.crossQuery){e.preventDefault();loadCrossSongs(e.target.dataset.crossQuery,false,0);}});

function membershipTabs(view,act){return '<div class="catalog-membership-tabs">'+[['all','全部'],['missing','尚未加入'],['added','已在我的歌本']].map(([key,label])=>button(label,act,key,view.membership===key?'tiny active':'tiny')).join('')+'</div>';}
function switchCatalogMembership(view,value){if(!['all','added','missing'].includes(value)||view.membership===value)return;const keys=['page','selected','selectedRows','selectedSources','selectedVariants','versionSelected','versionRows'];view.membershipViews.set(view.membership,Object.fromEntries(keys.filter(k=>k in view).map(k=>[k,view[k]])));const prior=view.membershipViews.get(value);for(const key of keys)if(key in view)view[key]=prior?.[key]??(key==='page'?0:key.endsWith('Rows')||key.endsWith('Sources')||key.endsWith('Variants')?new Map():new Set());view.membership=value;view.items=[];view.total=0;view.hasMore=false;view.loaded=false;view.loading=false;view.generation++;}
function versionOptions(facets={},view={}){const names={original:'原版',cover:'翻唱',dj:'DJ版',live:'LIVE版',remix:'改編版',other:'其他'},aliases={'原唱':'original','原版':'original','原唱版':'original','翻唱':'cover','翻唱版':'cover','dj版':'dj','live版':'live','現場版':'live','改編版':'remix','adaptation':'remix','adapted':'remix'},raw=String(view.versionKind||view.versionLabel||'').toLowerCase().replace(/[\s_-]/g,''),selected=raw?'kind:'+(Object.hasOwn(names,raw)?raw:aliases[raw]||'other'):'';return [['','全部版本'],...Object.entries(names).map(([k,n])=>['kind:'+k,n])].map(([key,label])=>'<option value="'+key+'" '+(selected===key?'selected':'')+'>'+label+'</option>').join('');}
function setVersionFilter(view,value){view.versionKind=value.startsWith('kind:')?value.slice(5):'';view.versionLabel=value.startsWith('label:')?value.slice(6):'';}
document.addEventListener('change',e=>{if(e.target.hasAttribute('data-shared-version')){setVersionFilter(sharedBrowse,e.target.value);sharedBrowse.membershipViews.clear();loadSharedBrowse(0).catch(error=>toast(error.message));}});

window.matchMedia('(min-width:651px)').addEventListener('change',()=>header());

function favoritesIdentity(){return JSON.stringify([session?.accountId,session?.playerId,state.currentStreamer?.spaceId,state.currentStreamer?.id]);}

// 12.05-UX.9 彈窗欄位標題裡的（說明）改成小問號，點一下才顯示，畫面更乾淨。
(()=>{if(typeof document==='undefined'||typeof MutationObserver==='undefined')return;
 const tidy=root=>{for(const lab of root.querySelectorAll('dialog#dialog label, dialog#dialog legend')){if(lab.dataset.tipDone)continue;lab.dataset.tipDone='1';
  const node=[...lab.childNodes].find(n=>n.nodeType===3&&/[（(][^）)]{2,}[）)]/.test(n.nodeValue));if(!node)continue;
  const m=node.nodeValue.match(/^(.*?)\s*[（(]([^）)]+)[）)]\s*(.*)$/s);if(!m)continue;
  node.nodeValue=(m[1]+(m[3]?' '+m[3]:'')).trim();const tip=document.createElement('button');tip.type='button';tip.className='lbl-tip';tip.textContent='?';tip.setAttribute('aria-label','說明：'+m[2]);tip.dataset.tip=m[2];node.after(tip);}};
 new MutationObserver(()=>{const d=document.querySelector('dialog#dialog[open]');if(d)tidy(d.parentNode||document);}).observe(document.documentElement,{childList:true,subtree:true});
 document.addEventListener('click',e=>{const t=e.target.closest?.('.lbl-tip');if(!t)return;e.preventDefault();e.stopPropagation();const next=t.nextElementSibling;if(next?.classList.contains('lbl-tip-text')){next.remove();return;}const box=document.createElement('small');box.className='lbl-tip-text';box.textContent=t.dataset.tip;t.after(box);},true);
})();
