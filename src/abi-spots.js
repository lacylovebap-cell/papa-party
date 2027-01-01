// 1.01-EASY.1 跟阿碧說「冠歌在哪」「帶我去共同曲庫」就直接帶過去：玩家首頁的每一塊、主播後台的每一個分頁。
// 一定要有「在哪、打開、帶我去」這種話才帶路，不然照舊問阿碧（例如「冠歌是什麼」）。用現成字詞判斷，不叫 AI。
export const SEEK=/在哪|哪裡|哪裏|打開|開啟|帶我|找不到|怎麼(去|找)|去哪|我(要|想)去|(想|要)看|跳到|找一下/;
// [名字, 會說的話, 去哪]；排前面的先比對（「新增存歌」要在「存歌」前面）
const PLAYER=[
 ['共同歌本',/共同/,'page:common-book'],['圖片歌單',/圖片/,'act:songPosterAll'],['價格表',/價格|價錢|價目/,'act:prices'],['玩家中心',/玩家中心|我的資料|我的勳章|愛聽|我的卡片/,'page:center'],
 ['冠歌',/冠歌/,'home:crowns'],['展示牆',/展示牆|卡片/,'home:cards'],['排行榜',/排行/,'home:ranking'],['本晚回顧',/回顧/,'home:recap'],
 ['新練歌曲',/新練|新歌/,'home:fresh'],['熱門點歌',/熱門/,'home:popular'],['為你推薦',/推薦/,'home:recommendations'],['抽一首',/抽(歌|一首)/,'home:fate'],
 ['許願池',/許願/,'home:wishes'],['我的存歌',/存歌/,'home:credits'],['說明書',/說明書/,'home:manual'],['歌本',/歌本/,'page:book'],
 ['操作教學',/教學/,'act:tutorialCenter'],['更新日誌',/日誌/,'act:whatsNew']];
const MANAGER=[
 ['待確認的歌',/待確認|錯字|打錯/,'confirm'], ['隱藏管理',/隱藏/,'act:hideMgrOpen'],['新增存歌',/新增存歌|加存歌|補存歌/,'act:addLedger'],['圖片歌單',/圖片歌單/,'act:songPosterAll'],['發通知',/發(系統)?通知|發公告|公告|群發|推播/,'send'],
 ['共同曲庫',/曲庫/,'tab:catalog'],['待練區',/待練/,'tab:practice'],['許願池',/許願/,'tab:wishes'],['冠歌',/冠歌/,'tab:crowns'],['卡片',/卡片|展示牆/,'tab:cards'],['勳章',/勳章/,'tab:medals'],
 ['熱門榜',/熱門/,'tab:ranking'],['統計',/統計/,'tab:stats'],['操作教學',/教學/,'act:tutorialCenter'],['更新日誌',/日誌/,'act:whatsNew'],['設定',/設定|主題|配色|專屬網址|價格|價錢|電台/,'tab:settings'],
 ['歌本',/歌本/,'tab:songs'],['存歌',/存歌/,'tab:ledger'],['待播',/待播/,'tab:queue']];
const BOSS=[['主播和帳號',/平台|總裁|開帳號|主播.{0,3}帳號|帳號管理/,'platform'],['最近活動',/最近活動/,'tab:activity'],['大廳網址',/大廳網址/,'act:publicHallSettings'],['會員方案',/會員方案|方案/,'act:themePlans'],['下載備份',/備份/,'act:backup']];
export function findSpot(text,{manager=false,boss=false,shown=()=>true}={}){
 const t=String(text||'');if(!SEEK.test(t))return null;
 const hit=(manager?[...(boss?BOSS:[]),...MANAGER,...(/玩家/.test(t)?[['玩家名單',/玩家/,'tab:players']]:[])]:PLAYER).find(([,re,go])=>re.test(t)&&(!go.startsWith('home:')||shown(go.slice(5))));
 return hit?{name:hit[0],go:hit[2]}:null;
}
