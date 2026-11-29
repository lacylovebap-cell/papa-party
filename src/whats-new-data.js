// 更新日誌資料（新到舊）。只寫「新功能／較大調整」，修 bug 與小調整不寫；同一天同一端合併成一則，分 parts。
// aud: 'player' = 玩家看得到；'streamer' = 只有主播端看得到（玩家端絕不顯示）。
// parts: [{sub 小標, text, img:[], by 靈感提供者 {role:'主播'|'玩家', name, id?}；怕怕自己想的寫 {name:'怕怕'}}]
// img: assets/whatsnew/ 底下的小圖（webp），可放多張。
const PAPA={name:'怕怕'},MICHELLE={role:'主播',name:'米雪'},ZIYUN={role:'玩家',name:'紫雲',id:'1974023711'},KAZAMA={role:'主播',name:'風間駿'};
export const WHATS_NEW=[
 // ── 玩家端 ──
 {id:'2026-11-30-poster-player',date:'2026-11-30',aud:'player',title:'🖼️ 圖片歌單',parts:[
  {text:'首頁或歌本按「🖼️ 圖片歌單」，整份歌單會變成好看的圖片，可以存圖、分享，也能依語言、標籤篩選。直接點圖中的歌名就能點歌！',img:['poster-1.webp','poster-2.webp'],by:ZIYUN}]},
 {id:'2026-11-17-medal-popup',date:'2026-11-17',aud:'player',title:'🏅 取得勳章動畫',parts:[
  {text:'拿到新勳章時會跳出專屬動畫，並標示是哪位主播的勳章。',by:PAPA}]},
 {id:'2026-11-02-tutorial',date:'2026-11-02',aud:'player',title:'📖 操作教學',parts:[
  {text:'右上角三條槓裡新增「📖 操作教學」，點歌、存歌、通知等操作都有圖文步驟，不會用隨時翻。',by:PAPA}]},
 {id:'2026-11-01-notice-center',date:'2026-11-01',aud:'player',title:'🔔 通知中心整合所有主播',parts:[
  {text:'通知中心可以一次看全部主播的通知，也能切換只看某位主播。手機還沒開推播時會提醒你一鍵開啟；下拉選單都能直接打字搜尋。',by:PAPA}]},
 {id:'2026-10-31-player-center',date:'2026-10-31',aud:'player',title:'👤 玩家中心改版',parts:[
  {sub:'玩家中心改版',text:'玩家中心分成總覽、點歌歷史、我的最愛、勳章，點歌和存歌紀錄依時間排在一起，最上面直接看到剩餘存歌。',by:PAPA},
  {sub:'主播呼叫通知',text:'輪到你的歌時主播可以呼叫你，你會收到「呼叫中，速回！」推播；在任何一位主播頁開啟通知，所有主播的通知都收得到。',by:PAPA}]},
 // ── 主播端 ──
 {id:'2026-11-30-poster-streamer',date:'2026-11-30',aud:'streamer',title:'🖼️ 圖片歌單（主播設定）',parts:[
  {text:'後台「設定 → 🖼️ 圖片歌單」可選每張首數、顏色、深淺，也能上傳自己的底圖；沒設定就自動帶入主題色。後台開圖片歌單點歌名，會直接帶入「新增待播」。',img:['poster-2.webp'],by:ZIYUN}]},
 {id:'2026-11-29-practice-wechat',date:'2026-11-29',aud:'streamer',title:'🎓 待練區上架＋微信通知',parts:[
  {sub:'待練區：已學會可上架',text:'「已學會」的歌可以直接上架到歌本，按「已學會」時也會詢問要不要順便上架。',by:PAPA},
  {sub:'微信點歌通知',text:'有人點歌、提歌、取消或換歌時，微信會即時通知主播。',by:PAPA}]},
 {id:'2026-11-20-link-store',date:'2026-11-20',aud:'streamer',title:'🔗 提歌連動同整點存歌',parts:[
  {sub:'提歌連動同整點存歌',text:'提歌可以連動同一個整點小時的存歌（照扣存歌、不佔提歌額度），按確認收到時會詢問。',by:MICHELLE},
  {sub:'分配前現點確認',text:'分配送出前多一個確認視窗，提醒是否同整點、有沒有跨整點，避免分配錯。',by:MICHELLE}]},
 {id:'2026-11-13-host-note',date:'2026-11-13',aud:'streamer',title:'📝 主播註記與存歌餘額',parts:[
  {sub:'每首歌的主播註記',text:'每首歌可以寫只有主播看得到的註記（例如升降 Key），待播列會顯示，按收到／確認前也會提醒。',by:MICHELLE},
  {sub:'待播顯示存歌餘額',text:'待播每一列都會顯示該玩家目前剩幾首存歌，不用再切去查。',by:PAPA}]},
 {id:'2026-11-08-shortcuts',date:'2026-11-08',aud:'streamer',title:'⬇️ 待播直通按鈕與隱藏管理',parts:[
  {sub:'待播底部直通按鈕',text:'待播最下面多一排直通按鈕，一鍵跳到待練區等常用頁面。',by:PAPA},
  {sub:'隱藏歌曲管理',text:'隱藏管理改成搜尋優先，已隱藏的歌可以一次多選恢復。',by:KAZAMA}]},
 {id:'2026-11-02-alloc-carry',date:'2026-11-02',aud:'streamer',title:'⏳ 過檔待定與分配掛現有歌',parts:[
  {sub:'過檔待定',text:'前一個整點還沒決定要不要過檔的歌會先保留額度，決定前玩家暫時不能提歌（可改用現點），待播上方會有提示。',by:PAPA},
  {sub:'分配可掛上現有待播歌',text:'分配存歌時可以勾選玩家已在待播的現點歌直接對應，不會重複新增。',by:PAPA}]},
 {id:'2026-11-01-void-catalog',date:'2026-11-01',aud:'streamer',title:'🗑️ 刪除誤登紀錄與歌名連動',parts:[
  {sub:'刪除誤登的演唱紀錄',text:'已完成的紀錄如果是誤輸入，可在「更多 → 刪除紀錄」作廢，存歌自動退回、統計少算一首。後台看玩家點歌歷史也改成和玩家中心同一套。',by:PAPA},
  {sub:'共同曲庫歌名連動',text:'共同曲庫更正歌名或歌手後，所有連結的主播歌本和歷史紀錄都會自動更新。',by:PAPA}]},
 {id:'2026-10-31-call-kind',date:'2026-10-31',aud:'streamer',title:'📣 呼叫玩家與提歌／現點更正',parts:[
  {sub:'呼叫玩家',text:'待播列多了「📣 呼叫玩家」，玩家不在時按一下就會收到通知。',by:PAPA},
  {sub:'提歌／現點可更正',text:'點錯提歌或現點時，可以在「更多」裡直接改，存歌會自動補扣或退回。',by:MICHELLE}]}
];
