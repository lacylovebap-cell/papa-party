// 1.2-SHOW.1 「活動」前面多一個「1/2 活動」：當天流程、每組是誰、規則（host-show.js）；拉名字就能對調、臨時能改，大家同一份馬上看到；1/3 凌晨 3 點自己收掉
// 1.2-FAST.1 按了馬上變：換時段、換人、換主持先拿手上那份給她看（看過的那檔、或用班表先拼），後台再補最新的；選主播、移除、收益、金牌問題、同一首／不同首、傳話、模板、改時段、匯班表
//   都是畫面先變、後台慢慢存，沒存到就退回來講一聲。還在更新時上面寫「更新中…」、不能改數字（不會照舊數字改、也不會記到別檔）。看過的再看一次只問「有沒有變」，省流量（host-shelf.js）
// 1.2-REV.1 填收益：真的存到才說存好；沒存到會講，打的數字留著、再按一次就好
// 1.2-MEMO.1 「我的麥序」旁邊多兩本主持自己的記事本：名字自己改、自動存、一鍵複製；我的麥序、模板照舊（host-memo.js）
// 1.1-PRE.5 開通的主播，主持也能先按 +1（還沒有歌名）；歌手登記或補歌名就補進同一筆（綠），分不出來就問一題：同一首算 1 首、不同首算 2 首，誰先按都算。
//   不加新面板：都在麥序那一位歌手底下；名字旁邊小訊息圖示可以直接傳一句（算法在 host-pre.js）
// 1.01-SHARE.108 打卡表自己打的字會留著（以前全麥、現點一變就整張換回自動的）；主持自己按金牌只問一次；
//   沒排在這檔的主播收到歌，看板會問要加到麥序、加進未排檔，還是不是這檔的
// 1.01-SHARE.107 現點自己打數字改得動了（以前後台一次只收加 1 或減 1，打 13→3 只會變 12 又跳回來）；「手殘誤按」直接帶出改數字的小框；
//   連按時畫面不會跳回舊數字；全麥連按不會少算；一口氣改了 2 首以上，下面 6 秒內可以按「復原」
// 12.28-SHARE.99 氣泡裡的看板幫外面舊版的 PA Party 換新版（不用重開）
// 12.28-SHARE.98 換成怕怕在試聽頁挑的聲音：點擊小泡泡、加木頭叩、減水滴、長按長長嗡；點歌魔法棒、提醒電子嗶嗶、取消跨檔嘆氣
// 12.28-SHARE.96 只響一次：網頁看板、PA Party、PA Party 裡的看板、主持氣泡、兩種推播全開，同一件事整台只響一種聲音、只跳一則；主持自己的歌交給 PA Party 原本的音效
// 12.28-SHARE.95 PA Party 主持氣泡裡的聲音改由 PA Party 響（氣泡裡的看板沒被點過不准出聲）；推播標題加「主持看板｜」；還沒點過看板時上方提醒點一下才會出聲
// 12.28-SHARE.94 通知一定要開：選好名字就問、還沒開擋大視窗（封鎖、蘋果沒加主畫面教怎麼開）、已允許就自己登記（每 6 小時補一次）；🔔 不能再關；
//   放在後面也會自己換新版；推播到了先問看板，電腦看板在背景就響看板自己的三種聲音、系統通知改成不出聲
// 12.28-SHARE.93 換檔時問「是不是代班」：上一小時是妳主持、這小時班表寫別人，跳一次彈窗；選「是」這小時算妳的（也通知總裁），選「不是」或沒選照班表
// 12.28-SHARE.92 看板通知：三種聲音（有人點歌提歌「叮咚」、系統提醒「噹噹」、其他新消息「啵」）、按數字按鈕「滴」一聲（可關）、
//   旁邊浮窗列出剛剛的通知（點一下就消失）、電腦網頁放在後面時分頁標題一直閃；主播主持自己登記的不響。看板開著時推播不另外跳（見 sw.js）
// 12.28-SHARE.91 看昨天：打烊後看剛結束那晚；麥序不列主持本人；班表空白或班表那位沒來時，算實際開著看板主持（接著上一小時）的人；同一位主持斷開的時段合併一張，活動只帶她實際主持的小時
// 12.27-SHARE.90 看板放在後面久了，切回來不到一秒就是最新的（放在後面時 3 分鐘才抓一次，比以前省）；卡住的連線 15 秒放掉重抓；
//   換檔視窗沒人按滿 10 分鐘就換到現在這檔；游標停在記事本時，通知、全麥、金牌也會更新；過時的提醒不再累積
// 12.27-SHARE.89 看板底下那條通知多了「最近生日」：跟 PA Party「最近要生日的玩家」同一份，7 天內；今天生日的會變色
// 12.27-SHARE.88 「活動」登記可以選算在哪一天、誰的檔（幫別的主持補登記）
// 12.26-SHARE.87 新增「活動」分頁（聖誕有禮・新年有你）：照主持原本的寫法登記（名字＋骰一顆／三顆＋結果、還沒骰幾次），自動算可以換什麼；查看、複製、匯出 Excel（host-event.js）。打卡表的「活動：」自動帶入這次主持登記的
// 12.26-SHARE.86 看板自己不出聲、也不跳卡片：只留系統推播（電腦右下角、手機上方），聲音是系統通知的；玩家自己點歌才推，主播／主持自己登記的不推
// 12.26-SHARE.85 匯班表：只框好幾天的格子（沒框日期列）會每 4 格分成一天，並問第一欄是哪一天（先跟預排班表比對自動判斷）；「小葵葵」也算主持小葵
// 12.26-SHARE.84 匯班表：「小＋主持名字」（小樹兒、小烈子）不管寫在這一檔哪一格都算主持，不再被當成找不到的新主播；主持格空白或寫成主播時改用這位當主持
// 12.24-SHARE.83 加速＋修正：伺服器沒變就快速回「沒變」（帶 fp）；跳窗開著也照樣每分鐘更新（新點歌照樣會響）；只選名字「怕怕」不算，要從 PA Party 打開過（登入證明）才有怕怕的權限
// 12.21-SHARE.82 打卡表：同一天中間斷開的主持時段（例如 19–20、21–23）預設合併成一張（主持時段寫「19-20、21-23」，現點、收益、麥序、金牌、全麥都加總）；上方「☑ 合併打卡」可取消，改成分段各打一張
// 12.19-SHARE.81 主持人一律顯示在「我（主持）」（主持本身也是主播時，例如咪醬，不再混在麥序裡）；打卡表麥序不列主持本人
// 12.16-SHARE.80 打卡表加「看昨天」（前一個營業日，只能看、能複製）；左上角改時段、小時選單、匯班表只列營業時間 19:00–01:00，按了加班才多出加班那幾檔
// 12.16-SHARE.79 開門前（18:50 先打開）照樣能看能用但不算主持時段、不跳收益；打烊後只有按加班才多算一檔；打卡表主持時段照「改時段」後的班表；整點收益確認帶入已填的數字，不會被空白蓋掉；收益三小時內全部列出、填好打勾；全形數字也收
// 12.16-SHARE.78 打卡表只算班表上她連續排到的那幾檔（剛下班還開著看板時，算她剛主持完的那段）：沒排班、只是剛好開著看板的小時（例如 18:59 先打開）不再算進主持時段、收益、麥序和金牌
// 12.15-SHARE.76 全麥歌單每小時從 0 重新記；打卡表寫「全麥：主持名全麥+N波」（這次主持每小時加總）；只有一小時的收益直接寫數字。
// 12.15-SHARE.75 最後一檔 10 分鐘沒操作：不再完全停，改成每分鐘更新一次，點歌提示音照樣會響。
// 12.15-SHARE.74 拿掉看板最下面的「目前誰在看」，搬到 PA Party 待播最下面（總裁專用）。
// 12.15-SHARE.73 分得出是誰改的（本人／怕怕代改／新裝置）、最下面「目前誰在看」（怕怕專用）、有新版一定自動換（先存好再重整）。
// 12.15-SHARE.50 標題列、欄位對齊、✕ 移出、通知在上。
// 12.15-SHARE.49 一頁式（手機、電腦、氣泡同一個排版）。
// 12.15-SHARE.48 公開主持看板（/SM/host）：免登入，打開先選「你是哪位主持」。
// 一個畫面：這小時麥序（PA Party 主播自動；其他主播由主持手動：提歌圓點、忙碌、現點、金牌、備注）、
// 未排檔、主持自己收的歌、任務、麥序記事本（自動存、上一步／下一步、歷史版本、快捷）、打卡表一鍵複製。
// 休息時間完全不連線；營業中每 15 秒更新一次，資料沒變伺服器只回「沒變」。
import {parseSchedule} from './host-schedule.js?v=12.26-SHARE.85';
import {PUBLISHABLE_KEY} from './config.js?v=10.20-WEB.1';
import {mergeSheet} from './host-checkin.js?v=1.01-SHARE.108';
import {eventPanel, bizDay, themeOf} from './host-event.js?v=1.2-RULE.1';
import {daysUntil} from './birthday.js?v=11.30-UI.1';
import {KIND, markWords, fillWords, refState, unanswered} from './host-pre.js?v=1.1-PRE.10';
import {createLive} from './host-live.js?v=1.1-PRE.10';
import {createAlerts, partyHere} from './host-alerts.js?v=1.2-SHARE.109';
import {createMemo} from './host-memo.js?v=1.2-FAST.1';
import {createShelf, draftBoard, carry, latest} from './host-shelf.js?v=1.2-FAST.1';
import {createShow, SHOW} from './host-show.js?v=1.2-SHOW.1';

const ENDPOINT = 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-board';
const share = new URLSearchParams(location.search).get('k') || (location.pathname.match(/\/([A-Za-z0-9-]{2,64})\/host\/?(?:index\.html)?$/) || [])[1] || '';
const LS = k => 'papa-host:' + share + ':' + k;
const STATUS = {'空閒中':['空閒','free'],'忙碌中':['忙碌','busy'],'準備中':['準備','prep'],'暫停點歌':['暫停','pause']};
const VERB = {pull:'提了',live:'點了',cancel:'取消了',kind:'改了類型',edit:'改了'};
const TASKS = ['冠廳','刷卡','辦卡']; // 活動：到「活動」分頁登記，打卡表自動帶入
// 公版麥序模板：主持沒存過自己的模板就用這份
const DEFAULT_TPL = '歡迎走進聲瑪樂團🎉\n🎤麥序：\n📒日任：\n收益低標差  首⚠️全麥低標差8波🏃\n更多優惠方案可詢問or右上角公告📣';
const LIMIT = 2, HOUR = 3600e3, TZ = 8 * HOUR;
const hourOf = ms => { const t = ms + TZ; return t - (t % HOUR) - TZ; };
const hh = ms => String(new Date(ms).getHours());
// 營業時間內的整點才算主持時段（跟後台同一套）：「18:50–01:10」→ 19:00 那檔起算、最後一檔 00:00；打烊後只有按加班才多算整點那一檔
function bizHour(t) {
  const m = /^(\d\d):(\d\d)\D+(\d\d):(\d\d)$/.exec(board?.hours || ''); if (!m) return true;
  const from = (Math.ceil((+m[1] * 60 + +m[2]) / 60) * 60) % 1440, to = +m[3] * 60, mm = Math.floor(((t + TZ) % 86400e3) / 60e3);
  if (from <= to ? mm >= from && mm < to : mm >= from || mm < to) return true;
  const ext = Date.parse(board?.extendUntil || ''), after = from > to ? mm >= to && mm < from : mm >= to;
  return Number.isFinite(ext) && after && t < hourOf(ext) && ext - t <= 9 * HOUR;
}
// 這個營業日的整點範圍：19:00 那檔到 01:00 打烊（有加班就到加班結束）；台灣時間中午前算前一個營業日
function bizSpan(t) {
  const m = /^(\d\d):(\d\d)\D+(\d\d):(\d\d)$/.exec(board?.hours || '');
  const from = m ? (Math.ceil((+m[1] * 60 + +m[2]) / 60) * 60) % 1440 : 1140, to = m ? +m[3] * 60 : 60;
  const local = t + TZ - 12 * HOUR, a = local - (local % 86400e3) + from * 60e3 - TZ;
  let z = a + ((((to - from) % 1440) + 1440) % 1440 || 360) * 60e3;
  const ext = Date.parse(board?.extendUntil || '');
  if (Number.isFinite(ext) && hourOf(ext) > z && ext - z <= 9 * HOUR) z = hourOf(ext);
  return [a, z];
}
const hm = ms => new Date(ms).toTimeString().slice(0, 5);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = id => document.getElementById(id);
const store = {get(k, d) { try { const v = localStorage.getItem(LS(k)); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(LS(k), JSON.stringify(v)); } catch {} }};

// 深色／淺色：底部按鈕切換，記在這台裝置；沒選過就跟著裝置
const THEME_KEY = 'papa-host-theme';
function applyTheme(t) { if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
function curTheme() { return document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }
try { applyTheme(localStorage.getItem(THEME_KEY)); } catch {}
function themeButton() {
  const foot = document.querySelector('.hp-foot'); if (!foot || foot.querySelector('.theme-sw')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'theme-sw';
  const label = () => { b.textContent = curTheme() === 'dark' ? '☀️ 切換淺色' : '🌙 切換深色'; };
  b.addEventListener('click', () => { const t = curTheme() === 'dark' ? 'light' : 'dark'; applyTheme(t); try { localStorage.setItem(THEME_KEY, t); } catch {} label(); });
  label(); foot.append(b); const dm = document.createElement('span'); dm.id = 'hp-demo'; foot.append(dm);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', themeButton); else themeButton();
// 安裝主持端（獨立 App）：Android／電腦用系統安裝視窗，iPhone 顯示加入主畫面教學；已安裝或在氣泡裡就不顯示
let installEvt = null, instEl = null;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; installBtn(); });
addEventListener('appinstalled', () => { installEvt = null; instEl = null; document.querySelector('.hc-inst')?.remove(); });
function installBtn() {
  if (isStandalone() || new URLSearchParams(location.search).get('embed') === '1') return;
  const top = document.querySelector('.hc-top'); if (!top || top.querySelector('.hc-inst')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'hc-b g hc-inst'; b.innerHTML = '📲<span class="ix"> 安裝</span>';
  b.addEventListener('click', async () => {
    if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch {} installEvt = null; return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    modal('<b>📲 安裝聲瑪主持端</b><p style="text-align:left;line-height:1.7">' + (ios
      ? '1. 用 <b>Safari</b> 打開這個頁面<br>2. 點下方的「分享」⬆️<br>3. 選「加入主畫面」<br>4. 主畫面就會多一個「聲瑪主持」'
      : '1. 點瀏覽器右上角「⋮」選單<br>2. 選「安裝應用程式」或「加到主畫面」<br>3. 主畫面就會多一個「聲瑪主持」') +
      '</p><p class="hc-muted" style="font-size:12px">不用帳號，打開選名字就能用，資料跟 PA Party 主持氣泡同步。</p><div class="row2"><button type="button" class="hc-b" data-close>知道了</button></div>');
  });
  instEl = b; top.querySelector('h1')?.after(b);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installBtn); else installBtn();
// 從 PA Party 另開過來的：上方放「返回 PA Party」
function backBtn() {
  if (new URLSearchParams(location.search).get('from') !== 'papa' || new URLSearchParams(location.search).get('embed') === '1') return;
  const top = document.querySelector('.hc-top'); if (!top || document.querySelector('.hc-back')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'hc-b g hc-back'; b.innerHTML = '‹<span class="ix"> 返回</span>'; b.title = '返回 PA Party';
  const bk = new URLSearchParams(location.search).get('back') || '';
  const dest = /^\/(?!\/)/.test(bk) ? bk : '/app.html'; // 只回本站：從哪個後台開的就回哪個（例如怕怕或某主播的待播）
  b.addEventListener('click', () => { location.href = dest; });
  top.prepend(b);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', backBtn); else backBtn();
// 放在 PA Party 主持氣泡裡（?embed=1）：拿掉標題和頁尾，畫面更緊湊
if (new URLSearchParams(location.search).get('embed') === '1') {
  document.documentElement.classList.add('hc-embed');
  // 氣泡裡跟著 PA Party 主播的主題色
  try {
    const t = JSON.parse(new URLSearchParams(location.search).get('t') || '{}'), r = document.documentElement.style;
    if (t.bg) r.setProperty('--home-background', t.bg); if (t.panel) r.setProperty('--home-panel', t.panel);
    if (t.text) r.setProperty('--home-text', t.text); if (t.accent) { r.setProperty('--home-accent', t.accent); r.setProperty('--on-accent', '#fff'); } if (t.text) applyTheme(themeOf(t.text));
  } catch {}
}
// ---------- 是誰在用（12.15）：這台裝置一個固定代號；從 PA Party 打開的帶 tk（伺服器簽的登入證明）----------
const DEV_ID = (() => { try { let d = localStorage.getItem('papa-host-dev'); if (!d || !/^[A-Za-z0-9-]{8,64}$/.test(d)) { d = crypto.randomUUID?.() || (Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)); localStorage.setItem('papa-host-dev', d); } return d; } catch { return ''; } })();
let TK = '';
try {
  const u = new URL(location.href), t = u.searchParams.get('tk');
  if (t && t.length < 300) { localStorage.setItem('papa-host-tk', t); u.searchParams.delete('tk'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
  TK = localStorage.getItem('papa-host-tk') || '';
} catch {}
// 只用來決定要不要顯示「目前誰在看」；真正能不能看由伺服器檢查
const tkName = () => { try { const p = TK.split('|'); return p.length === 4 && Number(p[2]) * 1000 > Date.now() ? decodeURIComponent(p[0]) : ''; } catch { return ''; } };
const IS_EMB = new URLSearchParams(location.search).get('embed') === '1';
// 存檔旁邊顯示「誰改的」
const TAG_SHORT = {login:'本人', usual:'本人', new:'新裝置', papa:'怕怕代改', papa_as:'怕怕的裝置'};
function byTag(by, tag) {
  if (!by && !tag) return '';
  if (tag === 'papa') return ' <i class="tg tg-papa">怕怕代改</i>';
  const t = TAG_SHORT[tag];
  return (by ? ' ' + h(by) : '') + (t ? ' <i class="tg tg-' + h(tag) + '">' + (tag === 'papa_as' ? '用怕怕的裝置' : t) + '</i>' : '');
}
// 從 PA Party 主持氣泡跳過來會帶 ?as=名字：直接用這個身分
const asHost = (new URLSearchParams(location.search).get('as') || '').trim().slice(0, 20);
if (asHost) store.set('host', asHost);
let board = null, version = '', nextAt = 0, host = store.get('host', ''), tab = store.get('tab', 'pad');
// 伺服器給的「有沒有變」指紋（12.24）：跟 version 一起送回去，沒變伺服器就不用整套重算
let fp = '';
// 12.28-SHARE.94 通知一律開（怕怕要的）：不再讓這台關掉提示音和推播，🔔 只顯示開了沒
let openRow = '', picker = null, soundOn = true, busyReq = false;
let showUn = store.get('show-un', false), showMore = false;
let padUndo = [], padRedo = [], padTimer = 0, padDirty = false, showHistory = false;
let askedGold = new Set(), seenHour = hourOf(Date.now());

// ---------- 連線 ----------
// 這小時的主持：照班表；看別人的班時只能看（怕怕可以幫忙改，資料記在當班主持名下）
// 看之前的小時（換檔前來不及登記用）：選了小時後，所有讀寫都帶 at
let hoLocal = null, hoDirty = false, hoTimer = 0;
let selHour = null, showRev = false; // null＝這小時
const pastOK = () => selHour != null && selHour < hourOf(Date.now()) && hourOf(Date.now()) - selHour <= 24 * HOUR;
const atArg = () => pastOK() ? {at: new Date(selHour).toISOString()} : {};
const curH = () => pastOK() ? selHour : hourOf(Date.now());
const planHost = () => (board?.schedule || {})[String(curH())]?.host || '';
const view = () => { const p = planHost(); return host && p && p !== host && (board?.hosts || []).includes(p) ? p : host; };
const watching = () => view() !== host;
// 怕怕的權限（幫別人改、匯整週班表）要有 PA Party 打開過的登入證明（12.24）；只選名字「怕怕」不算，真正的檢查在伺服器
const papaOk = () => host === '怕怕' && tkName() === '怕怕';
const PAPA_NEED = '要用怕怕的權限，請從 PA Party 的「另開主持端」打開一次（證明是怕怕本人）';
// 1.2-FAST warm：手上這份是不是最新的。''＝是；'old'＝看過的、可能變了；'draft'＝先拼的。不是最新的時候先不能改，更新好（通常不到一秒）就能按
const shelf = createShelf(); let warm = '', moving = false, bKey = '', touched = false, goAt = 0, goT = 0, liveSeen = 0, held = 0; // moving＝換了一檔、還在跟後台要；touched＝改過、手上這份跟後台的編號對不起來了；held＝先等這個動作存好才抓
const shelfKey = () => host + '|' + view() + '|' + curH();
const mayEdit = () => !watching() || papaOk();
const canEdit = () => mayEdit() && !warm;
const roMsg = () => warm && mayEdit() ? (fails ? '連線不穩，這檔還沒更新到，正在再試' : '這檔還在更新，馬上就好') : host === '怕怕' && !papaOk() ? PAPA_NEED : '這小時是「' + view() + '」主持，妳只能看喔';
const OWN = ['addHost', 'swapHost', 'askNew', 'schedule', 'handover'];
async function post(body, signal, keepalive = false) {
  const r = await fetch(ENDPOINT, {method:'POST', headers:{'Content-Type':'application/json', apikey:PUBLISHABLE_KEY}, body:JSON.stringify({share, dev: DEV_ID, tk: TK, emb: IS_EMB ? 1 : 0, ...body}), signal, keepalive});
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw Error(d.error || '連線不穩，請再試一次');
  return d;
}
let reqNo = 0, reqAt = 0, reqCtl = null, gotAt = 0, fails = 0, again = false, slowed = false;
// 連線卡住（電腦睡著、換網路、放後面太久）：不等了，放掉
function dropReq() { if (!busyReq) return; reqNo++; busyReq = false; reqCtl?.abort(); }
// 馬上抓最新的：剛送出的等它，超過 4 秒還沒回來的就放掉重抓
function refreshNow(force) { if (busyReq && Date.now() - reqAt > 4e3) dropReq(); if (!busyReq) load(force); }
// 後台說有變（1.1-PRE）：馬上抓。放在後面不抓（切回來會抓）；自己按的那一下已經抓過就不再抓；連續好幾筆時 1 秒抓一次
let liveAt = 0, liveT = 0;
const live = createLive({url: ENDPOINT, key: PUBLISHABLE_KEY, onEvent() {
  const at = Date.now(); liveSeen = at; if (document.hidden && (EMBED || pushOnNow()) || selHour != null) return; // 放在後面：有推播就等推播來叫；沒有推播的這台要自己馬上抓，才響得出來
  liveAt = at; if (!liveT) liveT = setTimeout(() => { liveT = 0; if (reqAt <= liveAt && !box().pend) refreshNow(); }, Math.max(200, reqAt + 1e3 - at));
}, onState: up => { if (!up && board && !document.hidden) nextAt = Math.min(nextAt, Date.now() + 15e3); }});
// 1.2-FAST 換到某一檔（null＝現在這檔）：畫面馬上換，再跟後台要最新的。after＝先等這個動作存好（換主持、改時段），才去抓
function go(h0 = selHour, after) {
  if (demo) { toast('🧪 展示中：先按「結束」再換時段'); return render(); }
  if (ckBox) ckSave(); if (padDirty) { clearTimeout(padTimer); savePad(); } // 打到一半的先存到原本那檔
  stash(); dropReq(); again = false; undoHide(); selHour = h0; openRow = ''; picker = null; nextAt = 0;
  if (board) { take(); repaint(); }
  clearTimeout(goT); const n = Date.now(), quick = n - goAt < 600; goAt = n;
  if (after) { held++; return after.finally(() => { held--; load(true); }); }
  if (quick) { nextAt = n + 15e3; goT = setTimeout(() => load(true), 250); } else return load(true); // 連續一直換：畫面每次都換，只跟後台要最後那一檔
}
function stash() { if (board && bKey && warm !== 'draft') shelf.put(bKey, {board, version, fp, got: gotAt, dirty: touched || warm === 'old'}); }
function take() {
  const k = shelfKey(), x = shelf.get(k), seen = shelf.boards(), near = [board, ...seen.slice().reverse()]; // near＝從最近看到的開始找
  if (x) { const ok = !x.dirty && x.got > liveSeen && Date.now() - x.got < (live.up ? 60e3 : 15e3); shelf.del(k); board = latest(carry(x.board, board), near, host); version = x.dirty ? '' : x.version; fp = x.dirty ? '' : x.fp; touched = x.dirty; gotAt = x.got; warm = ok ? '' : 'old'; }
  else { board = latest(draftBoard({cur: board, seen, hour: curH(), who: view(), now: hourOf(Date.now())}), near, host); version = fp = ''; touched = false; warm = 'draft'; }
  bKey = k; moving = true;
}
// 換時段的選單重畫後游標還在上面（用鍵盤上下選的人才能一直選）
function repaint() { const on = document.activeElement?.matches?.('[data-hoursel]'); render(); if (on) document.querySelector('[data-hoursel]')?.focus({preventScroll: true}); }
async function load(force) {
  if (demo) { render(); return; }
  if (held) return; // 正在等換主持、改時段存好：存好會自己抓
  if (busyReq) { if (force) again = true; return; } // 剛好有一次在抓：抓完再抓一次，才不會停在按下去之前的樣子
  busyReq = true; reqAt = Date.now(); reqCtl = new AbortController(); const me = ++reqNo, key = shelfKey(), bx = box(key), was = bx.sent, hold = bx.pend > 0, w0 = writes, blank = touched || !version || !!frozenInfo || !!frozen; // 打烊後每次都要整份（才知道是不是還打烊），不收「沒變」
 // hold＝開始抓的時候還有按的沒存好
  try {
    const d = await post({op:'public', v: blank ? '' : version, fp: blank ? '' : fp, host: view(), by: host, ...atArg()}, reqCtl.signal);
    if (me !== reqNo) return;
    if (key !== shelfKey() && board) { again = true; return; } // 等的時候換了檔（例如剛好跨整點）：這份不是現在要看的，不用
    // 抓的途中又按了數字：這份是按之前的，用了畫面會跳回舊數字；按完會自己再抓一次（見 send）
    if (!d.closed && (bx.pend || hold || was !== bx.sent) && Date.now() - bx.at < 8e3) { nextAt = Date.now() + 15e3; return; }
    gotAt = reqAt; fails = 0; fp = d.fp || ''; // 用「送出的時間」算新舊：被凍住前送出、回來才收到的不算剛更新
    if (d.closed && !d.streamers) {
      // 沒按加班就打烊：停在最後營業那一小時的畫面（只抓一次，不再連線）
      const last = lastOpenHour(d.hours);
      if (last != null && selHour !== last && Date.now() - last <= 24 * HOUR) { frozen = d; busyReq = false; return go(last); }
      return showClosed(d);
    }
    frozenInfo = d.closed ? d : null;
    if (!d.same) { board = d; version = d.v || ''; bKey = key; }
    if (writes === w0) touched = false; warm = ''; moving = false;
    nextAt = d.closed ? (d.opensAt ? Date.parse(d.opensAt) + 5e3 : Infinity) : Date.now() + (resting ? 60e3 : document.hidden ? 180e3 : live.up ? 60e3 : 15e3); // 有接上「馬上看到」就每分鐘對一次就好；休息中每分鐘；放在後面 3 分鐘（切回來會馬上抓，見 wake）
    slowed = !d.closed && document.hidden; live.to(d.closed || bubblePaused ? '' : d.live ?? board?.live ?? '');
    if (!d.closed && frozen) { frozen = null; setTimeout(() => go(null), 0); }
    if (host && board && !board.hosts.includes(host)) { host = ''; store.set('host', ''); }
    if (host && board?.mine && board.mine.host !== view()) { bKey = host + '|' + board.mine.host + '|' + curH(); setTimeout(() => go(selHour), 0); } // 換成當班主持的資料
    draw();
    $('hp-updated').textContent = '更新於 ' + new Date().toTimeString().slice(0, 8);
    trackAlerts();
  } catch (err) {
    if (me !== reqNo) return;
    nextAt = Date.now() + (++fails < 3 ? 5e3 : 30e3); // 剛斷線（例如電腦剛醒來）先快快再試兩次
    $('hp-updated').textContent = '連線不穩，稍後自動再試';
    if (!board) $('hp-main').innerHTML = '<p class="host-err">' + h(err.message) + '</p>'; else if (moving) upd();
  } finally { if (me === reqNo) { busyReq = false; if (again) { again = false; load(true); } } }
}
// 換成最新的畫面：正在打字就只換別的地方
function draw() {
  const el = document.activeElement;
  if (!['INPUT', 'TEXTAREA'].includes(el?.tagName) || !el.closest('.hc-card')) render();
  else if (el.id && el.tagName === 'TEXTAREA' && notTyping()) renderKeep(el);
  else softUpdate();
}
const updText = () => fails ? '連線不穩，再試中…' : '更新中…', upd = () => { const x = document.querySelector('.hc-upd'); if (x) x.textContent = updText(); };
// 正在打字時不整個重畫（不然游標、注音會跳）：打字的那張卡不動，其他（通知、麥序、全麥、金牌、訊息）都換成最新的
function softUpdate() { if (host) render(true); }
// 游標還留在記事本／打卡表／交接處，但一分鐘沒打字（手機 5 分鐘；看板在後面 5 秒）：整張換成最新的，游標放回原位。氣泡裡沒在用的時候不搶游標
let composing = false;
document.addEventListener('compositionstart', () => { composing = true; }, true); document.addEventListener('compositionend', () => { composing = false; }, true);
const notTyping = () => !composing && !padDirty && !hoDirty && !memo.dirty() && (!IS_EMB || document.hasFocus()) && Date.now() - lastAct > (document.hidden ? 5e3 : matchMedia('(pointer:fine)').matches ? 60e3 : 300e3);
function renderKeep(a) {
  const {id, selectionStart: x, selectionEnd: y, scrollTop: top} = a; render();
  const b = $(id); if (!b || b === a) return;
  b.focus({preventScroll:true}); b.setSelectionRange(x, y); b.scrollTop = top;
}
function softPaint(html) {
  const box = $('hp-main'), tmp = document.createElement('div'), me = document.activeElement; tmp.innerHTML = html;
  const kid = (a, s) => [...a.children].find(x => x.matches(s)), put = (a, b) => { if (a && b && !a.contains(me)) a.replaceWith(b); };
  const A = kid(box, '.stack'), B = kid(tmp, '.stack'); if (!A || !B) return;
  put(A.previousElementSibling, B.previousElementSibling);
  const [a1, a2] = A.children, [b1, b2] = B.children, msg = '[data-msg],[data-msg-box]';
  if (a1.contains(me)) put(a1.querySelector('.list'), b1.querySelector('.list')); else a1.replaceWith(b1);
  if (!a2.contains(me)) return a2.replaceWith(b2);
  const x = kid(a2, msg), y = kid(b2, msg); if (x && y) x.replaceWith(y); else if (x) x.remove(); else if (y) a2.append(y);
}
// ---------- 展示模式（怕怕專用）：畫面照現在的資料，怎麼按都只改這台的畫面，不存、不影響真的資料 ----------
let demo = false;
function demoAct(b) {
  const m = board.mine || (board.mine = {}), hr = board.hourly || (board.hourly = {});
  const row = id => hr[id] || (hr[id] = {pulls:0, live:0, gold:0, busy:false, note:'', gold_asked:0});
  if (b.act === 'lineup') m.lineup = b.ids;
  else if (b.act === 'unassigned') m.unassigned = b.ids;
  else if (b.act === 'busy') row(b.subject).busy = !!b.value;
  else if (b.act === 'pull') row(b.subject).pulls = b.value;
  else if (b.act === 'note') row(b.subject).note = b.value;
  else if (b.act === 'pad') m.pad = b.value;
  else if (b.act === 'handover') board.handover = {...(board.handover || {}), text: b.value, at: new Date().toISOString(), by: host};
  else if (b.act === 'checkin') m.checkinOverride = b.value;
  else if (b.act === 'fullMic') m.fullMic = b.value;
  else if (b.act === 'revenue') { const r = (m.shift || []).find(x => Date.parse(x.hour) === Date.parse(b.hour)); if (r) r.revenue = b.value; else (m.shift || (m.shift = [])).push({hour: b.hour, lineup: m.lineup || [], unassigned: [], revenue: b.value}); }
  else toast('🧪 展示中：這個動作不會存');
  render(); return {ok: true, demo: true};
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-demo]'); if (!b) return;
  if (!demo) { demo = true; toast('🧪 展示模式：隨便按，都不會存'); render(); }
  else { demo = false; touched = true; nextAt = 0; toast('已結束展示，回到真的資料'); load(true); ev.reset(); }
});
// 寫過東西：這一檔下次要整份重抓（不能用「沒變」）。寫的前後各記一次，中間抓到的那份就知道可能是舊的
let writes = 0, wroteAt = 0;
function wrote(k) { writes++; wroteAt = Date.now(); if (k !== bKey) shelf.dirty(k); if (k === bKey || !shelf.get(k)) touched = true; }
let why = ''; // 後台說的原因（例如換人主持了）；連線的問題就空著
async function act(body, refresh = true, quiet = false) { // quiet＝沒存到的那句由 takeBack 講，不要兩句疊在一起
  if (demo) return demoAct(body);
  const k = shelfKey(); wrote(k);
  try { const d = await post({op:'act', host: OWN.includes(body.act) ? host : view(), by: host, ...atArg(), ...body}); wrote(k); if (refresh) await load(true); return d; }
  catch (err) { const t = /[\u4e00-\u9fff]/.test(err.message) ? err.message : '連線不穩，請再按一次'; if (quiet) why = /連線不穩/.test(t) ? '' : t; else toast(t); return null; }
}

// ---------- 最後一檔沒人操作就自動休息 ----------
// 打烊前 1 小時內（含加班），超過 10 分鐘沒有人按、打字，就改成每分鐘更新一次（SHARE.75：原本完全停，會聽不到點歌提示音）；一動就恢復 15 秒
let lastAct = Date.now(), backAt = 0, resting = false; // backAt＝最近一次切回看板
const away10 = () => Date.now() - Math.max(lastAct, backAt) >= 10 * 60e3;
['pointerdown', 'keydown', 'input'].forEach(ev => document.addEventListener(ev, () => {
  lastAct = Date.now();
  if (resting) { resting = false; nextAt = 0; load(true); }
}, true));
function idleRest() {
  if (resting) return true;
  const close = Date.parse(board?.closesAt || '');
  if (!board || frozenInfo || !Number.isFinite(close) || Date.now() < close - HOUR || !away10()) return false;
  resting = true; nextAt = Date.now() + 60e3; render(); $('hp-updated').textContent = '已改成每分鐘更新（10 分鐘沒有操作）';
  return true;
}

// ---------- 休息中 ----------
let frozen = null, frozenInfo = null;
// 營業時間「18:50–01:10」→ 最近一次打烊前的那個整點（01:10 打烊 → 00:00）
function lastOpenHour(hours) {
  const m = String(hours || '').match(/(\d{1,2}):(\d{2})\s*$/); if (!m) return null;
  const d = new Date(); d.setHours(+m[1], +m[2], 0, 0);
  if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1);
  return hourOf(d.getTime() - 11 * 60e3);
}
function showClosed(d) {
  stash(); board = null; version = ''; bKey = ''; warm = ''; moving = false;
  const at = d.opensAt ? new Date(d.opensAt) : null;
  nextAt = at ? at.getTime() + 5e3 : Infinity; // 休息中完全不連線，開門時才醒來
  $('hp-space').textContent = (d.space || '') + (host ? ' · ' + host : '');
  $('hp-main').innerHTML = '<div class="hc-card hc-closed"><div class="big">😴</div><b>休息中</b><p>營業時間 ' + h(d.hours || '') + (at ? '<br>' + hm(at.getTime()) + ' 會自動開始' : '') + '</p>' +
    '<button type="button" class="hc-b big-b" data-ot>⏰ 加班 1 小時</button><p><button type="button" class="hc-b g" data-day-open>📅 看昨天的打卡表</button>' + (host ? ' <button type="button" class="hc-b g" data-ev-open>🎲 活動登記</button>' : '') + (host && show.on() ? ' <button type="button" class="hc-b g" data-show-open>📅 ' + SHOW.tab + '</button>' : '') + '</p><p class="hc-muted">休息時不會連線，不耗流量</p></div><div id="hp-show"></div>';
  $('hp-updated').textContent = '休息中';
}

// ---------- 名單 ----------
// 12.29 手動那一筆跟已開通的主播同名時，只列自動算歌數的那一筆（總裁開通後就換過去）
const extOnly = () => (board?.ext || []).filter(e => !(board.streamers || []).some(s => s.name === e.name));
const nameOf = id => {
  if (!board) return id;
  if (id.startsWith('host:')) return id.slice(5);
  if (id.startsWith('ext:')) return (board.ext || []).find(e => e.id === id)?.name || '（已移除）';
  return (board.streamers || []).find(s => s.id === id)?.name || (board.locked || []).find(s => s.id === id)?.name || '（已移除）';
};
const isAuto = id => !id.startsWith('ext:') && !id.startsWith('host:');
// 主持本人：是 PA Party 主播就用她的主播資料（自動），在其他主播名單裡就用那一筆，都不是才另外記
const hostId = () => { const v = view(); return (board?.streamers || []).find(s => s.name === v)?.id || (board?.ext || []).find(e => e.name === v)?.id || 'host:' + v; };
const hourly = id => (board?.hourly || {})[id] || {pulls:0, live:0, gold:0, busy:false, note:'', gold_asked:0};
const autoOf = id => (board?.streamers || []).find(s => s.id === id);
const liveOf = id => isAuto(id) ? Number(autoOf(id)?.live) || 0 : hourly(id).live;
// 先拼的那檔（1.2-FAST）：還不知道的現點寫「…」，不寫 0
const liveTxt = id => board?.draft && (isAuto(id) ? autoOf(id)?.live == null : board.draft !== 'full' && (board.draft === 'none' || hourly(id).live == null)) ? '…' : liveOf(id);
function lineup() {
  const l = board?.mine?.lineup || [];
  if (l.length || board?.draft) return l;
  return (board?.streamers || []).filter(s => s.status !== '暫停點歌').map(s => s.id); // 還沒選：先列出開播中的
}

// ---------- 一行主播 ----------
function row(id, kind) {
  const m = hourly(id), a = autoOf(id), auto = isAuto(id), live = liveTxt(id), unk = board.draft && board.draft !== 'full';
  const [label, cls] = auto ? (STATUS[a?.status] || ['—', 'pause']) : (m.busy ? ['忙碌', 'busy'] : ['標忙碌', 'none']);
  const preL = auto ? preOpen(id, 'live') : [], preP = auto ? preOpen(id, 'pull') : [];
  const pulls = auto ? Math.min(LIMIT, Math.ceil(Number(a?.pulled) || 0)) : m.pulls, full = pulls >= LIMIT;
  const dots = Array.from({length: LIMIT}, (_, i) => { const pre = i < pulls && i >= pulls - preP.length;
    return '<i class="' + (i < pulls ? 'on' : '') + (pre ? ' pre' : '') + '" ' + (auto ? 'data-pre-pull="' + h(id) + '" data-was="' + (pre ? 'pre' : i < pulls ? 'auto' : '') + '"' : 'data-pull="' + h(id) + '" data-n="' + (i < pulls ? i : i + 1) + '"') + ' role="button" tabindex="0" aria-label="提歌 ' + (i + 1) + (pre ? '，先記的' : '') + '"></i>'; }).join('');
  // 點數字 +1、長按 −1、點「現點 ✎」自己輸入
  const liveCell = '<span class="cnt lv"><button type="button" class="lbl" data-num="live" data-id="' + h(id) + '" aria-label="直接輸入現點">現點 ✎</button><button type="button" class="tapn' + (preL.length ? ' pre' : '') + '" data-tap="' + h(id) + '" aria-label="現點 ' + live + '，點一下加一，長按減一">' + live + '</button></span>';
  const goldCell = '<span class="gold"><button type="button" data-gold="' + h(id) + '" data-d="1" title="金牌 +1' + (auto ? '' : '（現點 +10）') + '">🥇' + (m.gold ? m.gold : '＋') + '</button></span>';
  const isOpen = openRow === kind + id;
  const showCells = kind === 'on' || kind === 'me';
  const statusCell = showCells ? (auto ? '<span class="d ' + cls + '">' + h(label) + '</span>' : '<button type="button" class="d ' + cls + '" data-busy="' + h(id) + '">' + h(label) + '</button>') : '<span></span>';
  const pullCell = showCells ? '<span class="dots' + (full ? ' full' : '') + (unk ? ' unk' : '') + '">' + dots + '</span>' : '<span></span>';
  const rmX = kind !== 'me' ? '<button type="button" class="rm-x" data-rm-ask="' + h(kind + id) + '" aria-label="移出這小時">✕</button>' : '<span class="rm-x none"></span>';
  let html = '<div class="r' + (isOpen ? ' open' : '') + '" data-rowbox="' + h(kind + id) + '"' + (kind === 'on' ? ' data-drag="' + h(id) + '"' : '') + '>' + rmX + '<b data-row="' + h(kind + id) + '" role="button" tabindex="0">' + (auto && kind !== 'me' ? '<span>' + h(nameOf(id)) + '</span>' + sayIcon(id) : h(nameOf(id)) + (auto ? '' : '<em class="mdot" title="手動"></em>')) + '</b>' +
    statusCell + pullCell + liveCell + goldCell + '<span class="caret" data-row="' + h(kind + id) + '">' + (isOpen ? '▴' : '▾') + '</span>';
  if (auto) html += preLines(id, preL, preP, isOpen) + (sayRow === id ? sayBox(id) : '');
  if (m.note && !isOpen) html += '<span class="sub">📝 ' + h(m.note) + '</span>';
  if (isOpen) {
    const songs = auto ? (a?.rows || []).filter(r => !r.gone).map(r => '<span>' + h(r.t) + ' ' + h(r.who) + ' ' + (r.kind === 'saved' ? '提' : r.stored ? '存' : '點') + h(String(r.songs || '').replace(/^存歌 /, '')) + (r.carried ? ' (跨檔)' : '') + (r.done ? ' ✅' : '') + '</span>').join('<br>') : '';
    html += '<div class="det">' + (songs ? '<p>' + songs + '</p>' : '') +
      (auto ? preDetail(id, preL, preP) : '') +
      '<p class="gold-row">金牌 <button type="button" class="hc-b g" data-gold="' + h(id) + '" data-d="-1">🥇 −1</button> <button type="button" class="hc-b" data-gold="' + h(id) + '" data-d="1">🥇 +1</button> <small>' + (auto ? '金牌只記面數' : '一個金牌＝現點 +10') + '</small></p>' +
      '<input class="note" data-note="' + h(id) + '" maxlength="120" placeholder="備注（例如：22 點下麥 10 分鐘）" value="' + h(m.note) + '">' +
      (kind !== 'me' ? '<button type="button" class="hc-link" data-rm-ask="' + h(kind + id) + '">✕ 從' + (kind === 'un' ? '未排檔' : '這檔') + '移除</button>' : '') + '</div>';
  }
  return html + '</div>';
}
// 沒排在這檔、可是這小時有收到歌的 PA Party 主播：問主持一聲（可能是主持忘了排、可能是未排檔、也可能是歌手補以前的，看不出來，所以不自動加）
// 按「不是這檔的」就收起來，那位這小時又多了歌才會再問
const outSaid = id => { const o = store.get('out-say', null), t = talkOf(id).at(-1); return !!t && (sayRow === id || t.from === 'singer' && (!o || o[id] !== t.id)); }; // 1.1-PRE.10 沒排在這檔的歌手傳話來：也要看得到、能回；回完收起來就不佔位子
const outSeen = () => { const o = store.get('out-no', null); return o && o.hr === curH() + view() ? o.n : {}; };
function outNow() {
  if (!canEdit() || !board?.mine || (board.hourStart && Date.parse(board.hourStart) !== curH())) return []; // 剛跨整點、新的還沒抓到：先不問
  const has = new Set([...lineup(), ...(board.mine.unassigned || []), hostId()]), no = outSeen();
  return (board.streamers || []).filter(s => !has.has(s.id) && (preAsks(s.id).length || outSaid(s.id) || Number(s.live) - preOpen(s.id, 'live').length > (no[s.id] || 0))); // 主持自己先記、還沒登記的不算收到歌
}
function outHtml() {
  return outNow().map(s => {
    const talk = outSaid(s.id), say = talk ? talkOf(s.id).at(-1) : null, box = talk ? ' data-rowbox="' + h('out' + s.id) + '"' : '', songs = Number(s.live) - preOpen(s.id, 'live').length > (outSeen()[s.id] || 0);
    const line = say ? '<span class="out-say"><b>' + h(s.name) + '</b>不在這檔麥序' + (sayRow === s.id ? '' : '：<button type="button" class="pre-say" data-say-open="' + h(s.id) + '">💬 ' + (say.from === 'singer' ? '' : '你：') + h(say.text) + '</button>') + '</span>' : '';
    const talkB = say ? '<button type="button" class="hc-b" data-say-open="' + h(s.id) + '">' + (sayRow === s.id ? '收起' : '回一句') + '</button>' : '', inner = say && sayRow === s.id ? sayBox(s.id) : '';
    const late = preAsks(s.id); // 上一檔先記、過了整點才登記的：先問是不是那首，回答「是」就算回上一檔，不用加到麥序
    if (late.length) return '<div class="hc-out"' + box + '>' + late.map(askHtml).join('') + line + (talkB ? '<span class="bt">' + talkB + '</span>' : '') + inner + '</div>';
    if (say && !songs) return '<div class="hc-out"' + box + '>' + line + '<span class="bt">' + talkB + '<button type="button" class="hc-b g" data-out-on="' + h(s.id) + '">加到麥序</button>' + (sayRow === s.id ? '' : '<button type="button" class="hc-b g" data-out-hush="' + h(s.id) + '">知道了</button>') + '</span>' + inner + '</div>';
    const last = (s.rows || []).filter(r => r.kind === 'live' && !r.gone).pop();
    return '<div class="hc-out"' + box + '><span><b>' + h(s.name) + '</b>' + (last ? ' ' + h(last.t) : '') + (last?.stored ? ' 登記了 ' : ' 收到 ') + Number(s.live) + ' 首，不在這檔麥序' + (say && sayRow !== s.id ? '，💬 ' + h(say.text) : '') + '</span><span class="bt">' + talkB + '<button type="button" class="hc-b" data-out-on="' + h(s.id) + '">加到麥序</button><button type="button" class="hc-b g" data-out-add="' + h(s.id) + '">加進未排檔</button><button type="button" class="hc-b g" data-out-no="' + h(s.id) + '">不是這檔的</button></span>' + inner + '</div>';
  }).join('');
}
// ---------- 先記的（1.1-PRE.2）：主持和歌手看到的是同一筆 ----------
const preOpen = (id, kind) => (board?.pre?.open || []).filter(x => x.sid === id && x.kind === kind && x.hour === curH() && !x.deny);
const preAsks = id => (board?.pre?.ask || []).filter(a => a.sid === id);
const talkOf = id => board?.talk?.[id] || [];
const btn = (attr, t, g) => '<button type="button" class="pre-b' + (g ? ' g' : '') + '" ' + attr + '>' + t + '</button>';
// 每一句都看得出是哪一筆：誰、幾點、歌名、誰點的
const preName = x => x.n > 1 ? x.name + ' ' + hm(x.at) + ' 先記的 ' + x.n + ' 首' + KIND(x.kind) : markWords(x, hm) + (fillWords(x) ? '：' + fillWords(x) : '');
const recName = r => (r.who ? r.who + (r.kind === 'pull' ? '提的' : '點的') : '') + r.songs;
const askWords = a => (a.player ? hm(a.t) + ' ' + recName(a) : nameOf(a.sid) + ' ' + hm(a.t) + ' 登記了' + recName(a)) + '，跟' + preName(a) + '是同一首嗎？';
const pair = a => h(a.ids.join(' ') + '|' + a.to + (a.back ? '|1' : ''));
const askYes = a => a.back ? '同一首，算回 ' + hh(a.hour) + ' 點' : '同一首，算 ' + a.v + ' 首', askNo = a => a.back ? '不同首，算 ' + hh(a.now) + ' 點' : '不同首，算 ' + (a.v + a.n) + ' 首';
const askHtml = a => '<span class="sub pre-sub ask"><span>❓ ' + h(askWords(a)) + '</span>' + btn('data-pre-same="' + pair(a) + '"', askYes(a)) + btn('data-pre-other="' + pair({...a, ids: a.all}) + '"', askNo(a), 1) + '</span>';
// 收起來也看得到的：要問的、歌手說不是的、最後一句話；沒有這些才寫「先記幾首」
function preLines(id, l, p, open) {
  const who = h(nameOf(id)), q = preAsks(id), no = (board.pre?.open || []).filter(x => x.sid === id && x.deny && x.hour === curH()), talk = talkOf(id), todo = unanswered(talk, 'singer'), last = talk.at(-1), wait = [...l, ...p];
  let out = (q.length > 1 ? '<span class="sub pre-sub ask"><span>❓ ' + who + '登記了 ' + q.length + ' 首，都是先記過的嗎？</span>' + btn('data-pre-all="' + h(id) + '"', '都是同一首') + '</span>' : '') + q.map(askHtml).join('') +
    no.map(x => '<span class="sub pre-sub ask"><span>✋ ' + h(preName(x)) + '，' + who + '說不是，先沒算</span>' + btn('data-pre-del="' + h(x.id) + '"', '拿掉') + btn('data-pre-keep="' + h(x.id) + '"', '還是算', 1) + '</span>').join('');
  if (wait.length && !open) out += '<span class="sub pre-sub">✋ ' + (wait.length === 1 ? h(preName(wait[0])) : wait.length <= 3 ? '先記的：' + [...wait].sort((a, b) => a.at - b.at).map(x => hm(x.at) + ' ' + KIND(x.kind) + (fillWords(x) ? ' ' + h(fillWords(x)) : '')).join('、') : '先記的：' + [l.length ? '現點 ' + l.length : '', p.length ? '提歌 ' + p.length : ''].filter(Boolean).join('、') + '（' + wait.map(x => hm(x.at)).filter((t, i, a) => a.indexOf(t) === i).join('、') + '）') + '・等' + who + (wait.every(x => x.song) ? '登記' : '補歌名') + (wait.some(x => x.told) ? '・' + hm(Math.max(...wait.map(x => x.told || 0))) + ' 提醒過了' : '') + '</span>';
  // 上一檔先記了、過了整點還沒登記的：接著主持的人也看得到
  const old = pastOK() ? [] : (board.pre?.open || []).filter(x => x.sid === id && !x.deny && x.hour === curH() - HOUR);
  if (old.length) out += '<span class="sub pre-sub">✋ ' + hh(old[0].hour) + ' 點那檔還有 ' + old.length + ' 首沒登記（' + old.map(x => h(x.name) + ' ' + hm(x.at) + ' ' + KIND(x.kind)).join('、') + '）' + (old.some(x => x.told) ? '・提醒過了' : '') + '</span>';
  const back = pastOK() ? null : (board.pre?.done || []).filter(x => x.sid === id && x.hour < curH() && Date.now() - x.okAt < 600e3).at(-1);
  if (back && !open) out += '<span class="sub pre-sub ok">✓ ' + h(KIND(back.kind) + back.songs + ' ' + back.who) + '・算回 ' + hh(back.hour) + ' 點那檔</span>';
  const ok = (board.pre?.done || []).filter(x => x.sid === id && x.hour === curH() && Date.now() - x.okAt < 600e3).sort((a, b) => a.okAt - b.okAt).at(-1); // 剛對上的綠一下，10 分鐘後收掉
  if (ok && !open) out += '<span class="sub pre-sub ok">✓ ' + hm(ok.at) + ' ' + h(KIND(ok.kind) + ok.songs + ' ' + ok.who) + '・已對上</span>';
  const over = Number(autoOf(id)?.pulled) || 0; if (p.length && over > LIMIT) out += '<span class="sub pre-sub">提歌算了 ' + over + ' 首，超過這小時的 ' + LIMIT + ' 首，看看是不是按錯</span>'; // 圓點只有兩顆，超過要說出來
  // 歌手問的每一筆都看得出是問哪一筆，點了就接著回那一筆；沒有要回的才放最後一句
  if (sayRow !== id) out += (todo.length ? todo.slice(-3) : last ? [last] : []).map(x => '<button type="button" class="sub pre-say" data-say-open="' + h(id) + '" data-ref="' + h(x.ref?.id || '') + '">' + (x.ref ? '<q>' + h(markWords(x.ref, hm)) + '</q>' : '') + (x.from === 'singer' ? who : h(x.name)) + '：' + h(x.text) + '</button>').join('');
  return out;
}
// 展開：每一筆寫誰記的、可以先幫忙打歌名；下面可以自己打字跟歌手說一句
function preDetail(id, l, p) {
  const old = pastOK() ? [] : (board.pre?.open || []).filter(x => x.sid === id && !x.deny && x.hour === curH() - HOUR), box = (x, k, t) => '<input data-pre-fill="' + h(x.id) + '" data-k="' + k + '" data-was="' + h(x[k] || '') + '" maxlength="' + (k === 'song' ? 40 : 20) + '" placeholder="' + t + '" value="' + h(x[k] || '') + '">';
  return [...old, ...l, ...p].sort((a, b) => a.at - b.at).map(x => '<div class="pre-row" data-mark="' + h(x.id) + '"><span>✋ ' + h(markWords(x, hm)) + '・還沒登記</span>' + box(x, 'whom', '玩家') + box(x, 'song', '歌名') + '<button type="button" class="pre-b g" data-say-open="' + h(id) + '" data-ref="' + h(x.id) + '" data-ask-it>問</button><button type="button" class="pre-x" data-pre-del="' + h(x.id) + '" aria-label="按錯了，拿掉這一筆">✕</button></div>').join('') +
    (board.pre?.done || []).filter(x => x.sid === id && x.hour === curH()).map(x => '<div class="pre-row ok" data-mark="' + h(x.id) + '"><span>✓ ' + h(markWords(x, hm)) + '・' + h(recName({...x, whom: ''})) + ' <em class="pre-ok">已對上</em></span><button type="button" class="hc-link" data-pre-split="' + pair({ids: [x.id], to: x.rec}) + '">拆開</button></div>').join('');
}
// 名字旁邊的小訊息圖示：點了就在那一格下面打字，馬上傳過去；有沒看過的回話就變亮
let sayRow = ''; const sayRead = new Map();
const sayNew = id => { const t = talkOf(id).at(-1); return !!t && t.from === 'singer' && sayRow !== id && sayRead.get(id) !== t.id; };
const sayIcon = id => '<button type="button" class="say-i' + (sayNew(id) ? ' new' : '') + (sayRow === id ? ' on' : '') + '" data-say-open="' + h(id) + '" aria-label="跟' + h(nameOf(id)) + '說話' + (sayNew(id) ? '，有新回話' : '') + '"><svg viewBox="0 0 20 18" width="13" height="12" aria-hidden="true"><path d="M3 1h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 4v-4H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z"/></svg></button>';
// 正在回哪一筆、每一筆各自打到一半的字（換一筆不會把字送錯）
let sayRef = ''; const draft = new Map(), draftKey = () => sayRow + '|' + sayRef;
const refOf = id => { const o = (board?.pre?.open || []).find(x => x.id === id), d = (board?.pre?.done || []).find(x => x.id === id); return o ? {...o, state: o.deny ? 'deny' : 'open'} : d ? {...d, state: 'done'} : talkOf(sayRow).findLast(x => x.ref?.id === id)?.ref; };
const quote = r => '<button type="button" class="pre-q" data-ref-go="' + h(r.id) + '">' + h(markWords(r, hm)) + (refState(r) ? '・' + h(refState(r)) : '') + '</button>';
const sayLog = id => { const t = talkOf(id), todo = unanswered(t, 'singer'); return t.filter((x, i) => i >= t.length - 4 || todo.includes(x)).map(x => '<p class="' + (x.from === 'host' ? 'me' : '') + '">' + (x.ref ? quote(x.ref) : '') + '<small>' + (x.from === 'host' ? h(x.name) : h(nameOf(id))) + '</small>' + h(x.text) + (todo.includes(x) && x.ref.id !== sayRef ? ' <button type="button" class="hc-link" data-say-ref="' + h(x.ref.id) + '">回這筆</button>' : '') + '</p>').join(''); };
const sayChip = () => { const r = sayRef && refOf(sayRef); return r ? '<div class="pre-chip"><span>回</span>' + quote(r) + '<button type="button" class="pre-x" data-say-ref="" aria-label="不要引用這一筆">✕</button></div>' : ''; };
const sayFill = () => { const r = sayRef && refOf(sayRef), d = k => h(draft.get(sayRef + '|' + k) ?? r[k] ?? ''); return r?.state === 'open' ? '<div class="pre-type fill"><span>或直接補</span><input data-fill="whom" maxlength="20" placeholder="玩家" autocomplete="off" value="' + d('whom') + '"><input data-fill="song" maxlength="40" placeholder="歌名" autocomplete="off" value="' + d('song') + '"><button type="button" class="pre-b g" data-fill-go="' + h(r.id) + '">補</button></div>' : ''; };
const sayBox = id => '<div class="pre-talk"><div data-say-log="' + h(id) + '">' + sayLog(id) + '</div><div data-say-chip>' + sayChip() + '</div><div class="pre-type"><input data-say-in="' + h(id) + '" maxlength="60" placeholder="跟' + h(nameOf(id)) + '說一句…" enterkeyhint="send" autocomplete="off" value="' + h(draft.get(draftKey()) || '') + '"><button type="button" class="pre-b" data-say-go="' + h(id) + '">傳</button></div>' + sayFill() + '</div>';
const readSay = () => { const t = sayRow && !document.hidden && talkOf(sayRow).at(-1); if (t) { sayRead.set(sayRow, t.id); alerts.drop('talk:' + sayRow + ':'); } };
// 從小圖示打開：歌手剛問的是哪一筆就接著回那一筆；從某一筆點進來就是那一筆
function sayOpen(id, ref) {
  if (sayRow === id && !ref) { sayRow = ''; sayRef = ''; } else { sayRow = id; const t = talkOf(id), l = t.at(-1); sayRef = ref || unanswered(t, 'singer').at(-1)?.ref.id || (l?.from === 'singer' && l.ref?.state === 'open' ? l.ref.id : ''); }
  readSay(); render(); if (sayRow) document.querySelector('[data-say-in]')?.focus();
}
function sayTo(ref) { sayRef = ref; document.activeElement?.blur?.(); render(); document.querySelector('[data-say-in]')?.focus(); }
// 點引用的那塊：跳到那一筆亮一下
function refGo(id) {
  const r = refOf(id); if (!r) return; if (r.state === 'gone') return toast(markWords(r, hm) + '，已拿掉');
  const at = () => document.querySelector('[data-mark="' + CSS.escape(id) + '"]'); if (!at()) { openRow = 'on' + sayRow; if (!document.querySelector('[data-rowbox="' + CSS.escape(openRow) + '"]')) openRow = 'un' + sayRow; document.activeElement?.blur?.(); render(); }
  const el = at(); if (!el) return toast(markWords(r, hm) + (r.hour !== curH() ? '，在 ' + hh(r.hour) + ' 點那檔' : '') + (refState(r) ? '，' + refState(r) : ''));
  el.scrollIntoView({block: 'nearest', behavior: 'smooth'}); el.classList.remove('pre-hit'); void el.offsetWidth; el.classList.add('pre-hit');
}
// 正在打字：打字那一格不動（鍵盤才不會收起來），其他主播、對話內容照樣馬上更新
function sayPaint(html) {
  const tmp = document.createElement('div'); tmp.innerHTML = html;
  const log = document.querySelector('[data-say-log]'); if (log) log.innerHTML = sayLog(sayRow);
  const chip = document.querySelector('[data-say-chip]'); if (chip) chip.innerHTML = sayChip();
  for (const el of document.querySelectorAll('#hp-main [data-rowbox]')) { const to = tmp.querySelector('[data-rowbox="' + CSS.escape(el.dataset.rowbox) + '"]'); if (!to) continue;
    if (!el.contains(document.activeElement)) { el.replaceWith(to); continue; }
    const mine = document.activeElement.closest('.pre-talk'); if (!mine) continue; // 同一格裡除了打字框，數字和提示也換新的
    for (const x of [...el.children]) if (x !== mine) x.remove();
    let after = false; for (const x of [...to.children]) { if (x.matches('.pre-talk')) { after = true; continue; } after ? el.append(x) : el.insertBefore(x, mine); } }
}
// 同一秒兩邊回答不一樣：先到的算，後到的這邊跳一格說對方怎麼決定，按一下就能改
let askEl = null, askFor = null;
const askClose = () => { askEl?.remove(); askEl = null; askFor = null; };
function lateShow(late, q) {
  askClose(); askFor = {...q, act: 'preRedo', same: !late.same};
  askEl = document.createElement('div'); askEl.className = 'ha-box pre-ask'; askEl.setAttribute('role', 'dialog'); askEl.setAttribute('aria-label', '對方先決定了');
  askEl.innerHTML = '<div class="ha-toast"><b>' + h(late.name || '對方') + '先按了「' + (late.same ? '同一首' : '不同首') + '」</b><span>現在' + (late.same ? '當同一首' : '兩筆都算') + '，不對就改。</span><div class="row2">' + btn('data-ask="redo"', '改成' + (late.same ? '不同首' : '同一首'), 1) + btn('data-ask="ok"', '好') + '</div></div>';
  document.body.append(askEl);
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-ask]'); if (!b || !askEl) return; const w = askFor, redo = b.dataset.ask === 'redo'; askClose(); if (redo) act(w).then(d => d && toast(w.same ? '改好了，當同一首' : '改好了，兩筆都算')); }, true);
const preQ = v => { const [ids, to, late] = v.split('|'); return {ids: ids.split(' '), to, late: !!late}; };
// 回答「是不是同一首」：問題馬上收掉、數字馬上對（同一首數字不變；不同首就多算那幾首）
function preSettle(to, same) {
  return b => { const P = b.pre || (b.pre = {}), a = (P.ask || []).find(x => x.to === to); if (!a) return () => {};
    const s = (b.streamers || []).find(x => x.id === a.sid), k = addKey(a.kind), n = same ? 0 : a.back ? (a.kind === 'pull' ? a.v : Math.min(a.v, a.n)) : a.n, mk = a.ids.map((id, i) => ({id, sid: a.sid, kind: a.kind, hour: a.hour, at: a.at + i, name: a.name, song: a.n === 1 ? a.song : '', whom: '', no: [to]}));
    P.ask = P.ask.filter(x => x !== a); if (same) P.done = [...(P.done || []), ...mk.map(x => ({...x, rec: to, songs: a.songs, who: a.who, okAt: Date.now()}))]; else if (!a.back) P.open = [...(P.open || []), ...mk]; if (s && n) s[k] = (Number(s[k]) || 0) + n; mirror(b, a.sid);
    return () => { P.ask = [...P.ask, a]; P.done = (P.done || []).filter(x => !a.ids.includes(x.id)); P.open = (P.open || []).filter(x => !a.ids.includes(x.id)); if (s && n) s[k] = Math.max(0, (Number(s[k]) || 0) - n); mirror(b, a.sid); }; };
}
async function preReply(v, same) { const q = preQ(v), d = await put({act: 'preAnswer', ...q, same}, preSettle(q.to, same)); if (d?.late) lateShow(d.late, q); else if (d) toast(same ? '對上了，不會重複算' : '好，兩筆都算'); return d; }
// 動作撞在一起時講清楚，不默默蓋掉
const preNote = d => { if (d?.busy) toast('歌手剛剛已經登記這首了，沒有改'); else if (d?.changed) toast('剛剛有人填了「' + d.changed + '」，先留著；要改再改一次'); return d; };
// 先記／拿掉（只動先記的；已經登記的不會動）
// 每一下都算（主持常連按 3 下記 3 首）。每一下有自己的編號，只有網路慢重送同一下才不會多算
const newRid = () => (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));
let addN = 0, addT = 0; const adding = new Map(); // adding＝還在送的那幾首：馬上又拿掉時，等它先到才不會拿空
const addKey = kind => kind === 'pull' ? 'pulled' : 'live';
function preAdd(id, kind, n = 1) {
  const a = autoOf(id), was = board, pre = board.pre || (board.pre = {}), w = {act: 'pre', subject: id, kind, n, rid: newRid()};
  if (a) { a[addKey(kind)] = (Number(a[addKey(kind)]) || 0) + n; mirror(board, id); } // 數字先跳，不用等
  pre.open = [...(pre.open || []), ...Array.from({length: n}, (_, i) => ({id: w.rid + ':' + i, sid: id, kind, hour: curH(), at: Date.now(), name: view(), song: '', no: []}))];
  render(); addN += n; clearTimeout(addT); addT = setTimeout(() => { toast('先記 ' + addN + ' 首，' + nameOf(id) + '那邊看得到'); addN = 0; }, 450);
  const mine = Array.from({length: n}, (_, i) => w.rid + ':' + i);
  const p = send(w).then(d => d || send(w)).finally(() => { mine.forEach(x => adding.delete(x)); setTimeout(nudge, 200); }); // 沒送到就用同一個編號再送一次
  mine.forEach(x => adding.set(x, p));
  return p.then(d => { if (!d) takeBack(was, () => { const left = (pre.open || []).filter(x => mine.includes(x.id)).length; pre.open = (pre.open || []).filter(x => !mine.includes(x.id)); if (a) { a[addKey(kind)] = Math.max(0, (Number(a[addKey(kind)]) || 0) - left); mirror(was, id); } }); return d; });
}
// 有變化就馬上重抓；自己還在連按的時候先不動，按完一起更新，數字才不會跳回去
// 1.2-FAST 已經抓過、或正在抓的那份就是按完之後的：不用再抓一次（以前按一下會整份抓兩三次）
const nudge = () => { if (box().pend || !touched || busyReq && reqAt >= wroteAt) return; load(true); };
function preDrop(id, kind) { const l = preOpen(id, kind); if (!l.length) return preAsks(id).some(a => a.kind === kind) ? toast('先回答這一格的「是不是同一首」') : kind === 'pull' || liveOf(id) ? toast('這幾首已經登記了，不能扣') : undefined; return preCut([l[l.length - 1].id]); }
// 1.2-TAP.1 拿掉先記的：數字、圈圈跟聲音同一下就變，後台慢慢存（以前要等後台存好、再抓一次才變，會慢一拍）
//   歌手剛好登記了、或沒存到：數字退回來並講一聲
function preCut(ids) {
  const was = board, pre = board.pre || {}, cut = (pre.open || []).filter(x => ids.includes(x.id)); if (!cut.length) return;
  const step = (x, n) => { const a = (was.streamers || []).find(s => s.id === x.sid), k = addKey(x.kind); if (a && !x.deny && x.hour === Date.parse(was.hourStart)) { a[k] = Math.max(0, (Number(a[k]) || 0) + n); mirror(was, x.sid); } };
  pre.open = pre.open.filter(x => !ids.includes(x.id)); cut.forEach(x => step(x, -1)); render();
  const back = x => { if (pre.open.some(y => y.id === x.id)) return; pre.open = [...pre.open, x].sort((a, b) => a.at - b.at); step(x, 1); };
  return Promise.all(cut.map(async x => {
    if (adding.has(x.id) && !await adding.get(x.id)) return; // 那一首本來就沒存到，不用拿
    const w = {act:'preDel', id: x.id}, one = await send(w), d = one || await send(w);
    if (!d) takeBack(was, () => back(x));
    else if (d.busy) { if (board === was) { back(x); render(); } preNote(d); }
    else if (one?.miss) toast('這首剛剛已經有人拿掉了');
    return d;
  })).finally(() => setTimeout(nudge, 200));
}
// 傳話：自己那句馬上出現在對話裡；沒傳到就拿掉、字放回輸入框
async function say(id, text) {
  text = String(text || '').trim(); const k = draftKey(), ref = sayRef; draft.delete(k); if (!text) return;
  const x = {id: 'me' + newRid(), from: 'host', name: view(), text, at: Date.now(), ref: ref && refOf(ref) || null};
  return put({act:'say', subject:id, text, ref}, b => { const T = b.talk || (b.talk = {}); T[id] = [...(T[id] || []), x]; return () => { T[id] = T[id].filter(y => y !== x); if (!draft.get(k)) { draft.set(k, text); const i = document.querySelector('[data-say-in]'); if (i && draftKey() === k && !i.value) i.value = text; } }; }, '沒傳到，字還在，請再按一次「傳」');
}
// 幫忙補玩家、歌名：那一筆馬上寫上去
const preFill = (id, v) => b => { const x = (b.pre?.open || []).find(y => y.id === id); if (!x) return () => {}; const a = {whom: x.whom, song: x.song}; Object.assign(x, v); return () => Object.assign(x, a); };
const clean = v => String(v || '').replace(/[《》]/g, '').trim();
async function fillGo(id) { const r = refOf(id), [whom, song] = ['whom', 'song'].map(k => clean(document.querySelector('[data-fill=' + k + ']')?.value)); if (!whom && !song) return document.querySelector('[data-fill=whom]')?.focus(); document.activeElement?.blur?.(); const d = await put({act:'preFill', id, whom, song, was: {whom: r.whom || '', song: r.song || ''}}, preFill(id, {whom, song})).then(preNote); if (d && !d.busy && !d.changed) { draft.delete(id + '|whom'); draft.delete(id + '|song'); toast('補好了，' + nameOf(sayRow) + '那邊看得到'); } }
// 歌手傳話來：跟通知一樣跳一則小的
let talkSeen = null, askSeen = null;
function trackTalk() {
  const all = Object.entries(board.talk || {}).flatMap(([id, l]) => l.filter(x => x.from === 'singer').map(x => ({...x, sid: id})));
  if (talkSeen) alerts.say(all.filter(x => !talkSeen.has(x.id)).map(x => ({id: x.id, title: '💬 ' + nameOf(x.sid) + (x.ref ? '問「' + markWords(x.ref, hm) + '」：' : '：') + x.text, body: hm(x.at), tag: 'talk:' + x.sid + ':' + x.id, open: x.sid === sayRow && !document.hidden})));
  talkSeen = new Set(all.map(x => x.id)); readSay();
}

// 這小時的未排檔：已經排進麥序的人不重複列
function unNow(ids = lineup()) { return (board.mine?.unassigned || []).filter(id => !ids.includes(id)); }
function listHtml() {
  const me = hostId(), ids = lineup().filter(x => x !== me), un = unNow(lineup()).filter(x => x !== me);
  return '<div class="list">' + outHtml() +
    (ids.map(id => row(id, 'on')).join('') || '<p class="hc-muted pad">' + (board.draft ? '讀取中…' : '還沒有當檔主播，按「選擇主播」') + '</p>') +
    (showUn || un.length ? '<div class="sep"><span>未排檔' + (un.length ? '（' + un.length + '）' : '') + '</span><span class="sep-btns"><button type="button" class="hc-link" data-pick="un">＋加人</button>' + (un.length ? '<button type="button" class="hc-link" data-un-fold>' + (unFold ? '展開 ▾' : '收起 ▴') + '</button>' : '') + '</span></div>' + (unFold ? '' : un.map(id => row(id, 'un')).join('')) : '') +
    '<div class="sep"><span>我（主持）</span></div>' + row(me, 'me') + '</div>';
}

// ---------- 麥序拖曳排序（按住 0.3 秒再拖） ----------
let drag = null;
document.addEventListener('pointerdown', e => {
  const row = e.target.closest?.('[data-drag]');
  if (!row || e.target.closest('button,input,select,textarea,[data-pull],[data-pre-pull]') || !canEdit()) return;
  const sx = e.clientX, sy = e.clientY, mouse = e.pointerType === 'mouse';
  const start = () => { if (drag) return; drag = {row, id: row.dataset.drag, y0: sy}; row.classList.add('dragging'); navigator.vibrate?.(15); };
  // 手機：按住 0.3 秒才開始（不然會擋到捲動）；電腦滑鼠：按著往上下拉就開始
  const timer = mouse ? 0 : setTimeout(start, 300);
  const move = ev => {
    if (!drag) {
      const dy = Math.abs(ev.clientY - sy), dx = Math.abs(ev.clientX - sx);
      if (mouse && dy > 6) start();
      else if (dx > 8 || dy > 8) { clearTimeout(timer); off(); return; }
      else return;
    }
    ev.preventDefault();
    drag.row.style.transform = 'translateY(' + (ev.clientY - drag.y0) + 'px)';
    const rows = [...document.querySelectorAll('[data-drag]')].filter(r => r !== drag.row);
    rows.forEach(r => r.classList.remove('drop-above', 'drop-below'));
    const tgt = rows.find(r => { const b = r.getBoundingClientRect(); return ev.clientY >= b.top && ev.clientY <= b.bottom; });
    if (tgt) { const b = tgt.getBoundingClientRect(); tgt.classList.add(ev.clientY < b.top + b.height / 2 ? 'drop-above' : 'drop-below'); }
    drag.tgt = tgt; drag.after = tgt && tgt.classList.contains('drop-below');
  };
  const up = () => {
    clearTimeout(timer); off();
    if (!drag) return;
    const {id, tgt, after} = drag; drag.row.classList.remove('dragging'); drag.row.style.transform = '';
    document.querySelectorAll('.drop-above,.drop-below').forEach(r => r.classList.remove('drop-above', 'drop-below'));
    drag = null;
    if (!tgt) return render();
    suppressClick = Date.now();
    const ids = lineup().filter(x => x !== id), i = ids.indexOf(tgt.dataset.drag);
    if (i < 0) return;
    ids.splice(after ? i + 1 : i, 0, id);
    setIds('lineup', ids);
  };
  const off = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', move, {passive: false}); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
let suppressClick = 0;
document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, {passive: false});
document.addEventListener('click', e => { if (Date.now() - suppressClick < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('contextmenu', e => { if (e.target.closest?.('[data-drag]')) e.preventDefault(); });

// ---------- 有新版就自動換成新版（每 2 分鐘看一次）----------
// 一定會換：等這台 20 秒沒打字、沒開視窗、沒在拖，先把還沒存的記事本、交接處存好再重新整理；記事本本來就先存在這台，不會不見
const MY_VER = (import.meta.url.match(/[?&]v=([^&]+)/) || [])[1] || '';
let newVer = false;
async function checkVer() {
  if (!MY_VER || demo) return;
  if (!newVer) {
    // 12.28 放在後面的看板也會自己換新版（以前要切回來才換）
    try {
      const t = await (await fetch(location.pathname + '?ver=' + Date.now(), {cache: 'no-store'})).text();
      const v = (t.match(/host-page\.js\?v=([^"'&]+)/) || [])[1];
      if (!v || v === MY_VER) return;
      newVer = true;
    } catch { return; }
  }
  // 12.28-SHARE.106 正在打字（游標還在輸入框裡）也先不換，免得還沒存的字不見
  if (document.querySelector('.hc-modal') || revFly.size || drag || picker || Date.now() - lastAct < 20e3 || document.activeElement?.matches?.('input,textarea,select,[contenteditable="true"]')) return;
  try {
    if (ckBox) await ckSave(); if (padDirty) await savePad();
    if (hoDirty && hoLocal != null) { clearTimeout(hoTimer); await act({act:'handover', value:hoLocal}, false); }
    sessionStorage.setItem('papa-host-scroll', String(scrollY));
  } catch {}
  if (!await memo.flush().catch(() => true)) return; // 自己的記事本還沒存到、這台也記不住：先不換，等一下再試
  location.reload();
}
setInterval(checkVer, 120e3);
// 12.28-SHARE.99 怕怕：舊版的 PA Party 開著不會自己換新版。氣泡裡的看板（本身會自己換新版）幫忙看外面的 PA Party：
//   外面還是舊版（沒有自動換新版的功能）就幫它重新整理。放在背景直接換；開在畫面上等沒在打字、沒開視窗才換。15 分鐘內只試一次，不會一直重新整理
async function partyCheck() {
  if (!EMBED) return;
  try {
    const pw = parent, pd = pw.document;
    if (pw === window || pw.__papaAutoUpdate) return; // 新版 PA Party 自己會換
    const mineP = ((pd.querySelector('script[src*="app.js"]')?.getAttribute('src') || '').match(/app\.js\?v=([^&"']+)/) || [])[1];
    if (!mineP) return;
    const t = await (await fetch(pw.location.pathname + '?ver=' + Date.now(), {cache: 'no-store'})).text();
    const v = (t.match(/app\.js\?v=([^&"']+)/) || [])[1];
    if (!v || v === mineP) return;
    const key = 'papa-upd-tried', was = JSON.parse(pw.sessionStorage.getItem(key) || 'null');
    if (was && was.v === v && Date.now() - was.at < 15 * 60e3) return;
    const a = pd.activeElement, typing = a && a.matches?.('input:not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable]');
    if (!pd.hidden && (typing || pd.querySelector('dialog[open]'))) return;
    pw.sessionStorage.setItem(key, JSON.stringify({v, at: Date.now()}));
    pw.location.reload();
  } catch {}
}
setTimeout(partyCheck, 15e3); setInterval(partyCheck, 120e3);
setInterval(() => { if (newVer) checkVer(); }, 5e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVer(); });
// 換新版後回到剛剛看的位置
try { const y = Number(sessionStorage.getItem('papa-host-scroll')); sessionStorage.removeItem('papa-host-scroll'); if (y > 0) { const back = () => { if (board) scrollTo(0, y); else setTimeout(back, 300); }; setTimeout(back, 300); } } catch {}

// ---------- 主畫面 ----------
// 某位主持在 t 附近連續的班表時段（沒排班就只算這一小時）
function shiftOf(who, t) {
  const sch = board?.schedule || {}, is = x => sch[String(x)]?.host === who;
  if (!is(t)) return [t, t + HOUR];
  let a = t, z = t + HOUR;
  while (is(a - HOUR) && t - a < 12 * HOUR) a -= HOUR;
  while (is(z) && z - t < 12 * HOUR) z += HOUR;
  return [a, z];
}
function shiftModal() {
  const t = curH(), who = view() || planHost() || host, [a0, z0] = shiftOf(who, t), [A, Z] = bizSpan(t);
  // 只列營業時間（19:00–01:00），按了加班才多出加班那幾檔
  const a = Math.min(Math.max(a0, A), Z - HOUR), z = Math.max(Math.min(z0, Z), a + HOUR);
  const opt = (sel, from, to) => { let o = ''; for (let x = from; x <= to; x += HOUR) o += '<option value="' + x + '"' + (x === sel ? ' selected' : '') + '>' + hh(x) + ':00</option>'; return o; };
  const names = [...new Set([...(board.hosts || []), who].filter(Boolean))];
  modal('<b>🕘 改主持時段</b><p class="hc-muted" style="font-size:12px">臨時換班用：改完班表和打卡表會一起更新</p>' +
    '<p>主持 <select id="hc-sh-who">' + names.map(n => '<option' + (n === who ? ' selected' : '') + '>' + h(n) + '</option>').join('') + '</select></p>' +
    '<p>從 <select id="hc-sh-a">' + opt(a, A, Z - HOUR) + '</select> 到 <select id="hc-sh-z">' + opt(z, A + HOUR, Z) + '</select></p>' +
    '<div class="row2"><button type="button" class="hc-b g" data-close>取消</button><button type="button" class="hc-b" data-shift-save>儲存</button></div>');
}
// 1.2-FAST 改班表（改時段、匯班表、換我主持）：畫面馬上照新的排，存好再抓最新的；沒存到就全部改回來
async function plan(items, save) {
  const sch = board.schedule || (board.schedule = {}), old = items.map(i => [String(Date.parse(i.hour)), sch[String(Date.parse(i.hour))]]), k = bKey;
  for (const i of items) sch[String(Date.parse(i.hour))] = {host: i.host, lineup: i.ids};
  const run = save(), same = shelfKey() === k; // 這一檔、這位主持都沒變：不用換畫面，照常更新
  const turn = same ? (render(), held++, run.finally(() => { held--; load(true); })) : go(selHour, run);
  const d = await run; await Promise.resolve(turn).catch(() => {});
  if (!d) { for (const [t, x] of old) { const S = board?.schedule || sch; if (x) S[t] = sch[t] = x; else { delete S[t]; delete sch[t]; } } if (board) shelfKey() === bKey ? render() : go(selHour); }
  return d;
}
document.addEventListener('click', async e => {
  if (e.target.closest?.('[data-shift-edit]')) return shiftModal();
  if (!e.target.closest?.('[data-shift-save]')) return;
  const who = $('hc-sh-who').value, a = Number($('hc-sh-a').value), z = Number($('hc-sh-z').value);
  if (!(z > a)) return toast('結束時間要比開始晚');
  if (who !== host && !schFull()) return toast(host === '怕怕' ? PAPA_NEED : '只能改成妳自己主持，幫別人排請找怕怕');
  const sch = board.schedule || {}, items = [];
  for (let x = a; x < z; x += HOUR) items.push({hour: new Date(x).toISOString(), host: who, ids: sch[String(x)]?.lineup || []});
  document.querySelector('.hc-modal')?.remove();
  if (demo) { items.forEach(i => { sch[String(Date.parse(i.hour))] = {host: who, lineup: i.ids}; }); board.schedule = sch; render(); return toast('🧪 展示中：時段只改畫面'); }
  const d = await plan(items, () => act({act:'schedule', items}, false));
  if (d) toast('已改成「' + who + '」主持 ' + hh(a) + ':00–' + hh(z) + ':00');
});
function hourSelect() {
  const base = frozenInfo ? (lastOpenHour(frozenInfo.hours) ?? hourOf(Date.now())) : hourOf(Date.now()), now = base, cur = curH();
  let o = '';
  for (let t = now; t >= now - 8 * HOUR; t -= HOUR) if (t === now || bizHour(t)) o += '<option value="' + t + '"' + (t === cur ? ' selected' : '') + '>' + hh(t) + '-' + hh(t + HOUR) + '</option>';
  return '<select class="hc-b g mini hour-sel" data-hoursel aria-label="選擇小時">' + o + '</select>';
}
document.addEventListener('change', e => {
  const t = e.target; if (!t.matches?.('[data-hoursel]')) return;
  const v = Number(t.value); go(v < hourOf(Date.now()) ? v : null);
});
const EMBED = document.documentElement.classList.contains('hc-embed');
// 12.28-SHARE.96 只響一次：這台的 PA Party 開著、登入的就是這位主持自己 → 她自己的歌交給 PA Party 響原本的音效，看板不響
const alerts = createAlerts({embed: EMBED, soundOn: () => soundOn, pushOn: () => pushOnNow(), own: name => !!name && name === tkName() && partyHere(name), esc: h});
let alertHour = null;
let splitL = Math.min(0.75, Math.max(0.3, Number(store.get('split4', 0.58)) || 0.58));
// ---------- 推播（裝成 App 後，切到別的 App 也收得到有人點歌） ----------
const PUSH_KEY = 'papa-host-push:' + share;
const pushHost = () => { try { return localStorage.getItem(PUSH_KEY) || ''; } catch { return ''; } };
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushOnNow = () => pushSupported() && Notification.permission === 'granted' && !!pushHost();
async function pushSubscribe(silent) {
  const reg = await navigator.serviceWorker.register('/sm/host/sw.js', {scope: '/sm/host/'});
  await navigator.serviceWorker.ready;
  const {publicKey} = await post({op:'pushKey'});
  if (!publicKey) throw Error('推播暫時無法開啟');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) { const raw = atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')); sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0))}); }
  await post({op:'pushSub', host, subscription: sub.toJSON()});
  try { localStorage.setItem(PUSH_KEY, host); } catch {}
  if (!silent) toast('📳 推播已開：班表上妳主持的小時，有人點歌會跳通知');
}
// 各裝置怎麼開推播
const DEV = /iPhone|iPad/.test(navigator.userAgent) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'pc';
function pushHelp(why) {
  const steps = {
    ios: '<b>iPhone／iPad</b><ol><li>用 <b>Safari</b> 打開主持看板</li><li>按下方「分享」→「加入主畫面」</li><li>從主畫面的「聲瑪主持」打開</li><li>按「🔕 開推播」→ 跳出詢問按「允許」</li></ol><p class="hc-muted">之前按過「不允許」：到 設定 → 通知 → 聲瑪主持 → 打開「允許通知」。</p>',
    android: '<b>Android</b><ol><li>用 <b>Chrome</b> 打開主持看板（建議按「📲 安裝」裝成 App）</li><li>按「🔕 開推播」→ 跳出詢問按「允許」</li></ol><p class="hc-muted">之前按過「封鎖」：手機 設定 → 應用程式 → 聲瑪主持（或 Chrome）→ 通知 → 打開；或在網址列左邊的鎖頭 → 權限 → 通知 → 允許。</p>',
    pc: '<b>電腦（Chrome／Edge）</b><ol><li>按「📲 安裝」裝成 App（也可以直接用瀏覽器）</li><li>按「🔕 開推播」→ 跳出詢問按「允許」</li></ol><p class="hc-muted">之前按過「封鎖」：點網址列左邊的鎖頭 → 網站設定 → 通知 → 允許。Windows 也要在 設定 → 系統 → 通知 打開瀏覽器的通知。</p>',
  };
  modal('<b>📳 開推播</b>' + (why ? '<p>' + why + '</p>' : '') + '<div class="push-help">' + steps[DEV] + '</div><p class="hc-muted">玩家自己點歌才推，主播、主持自己登記的不推。只推給<b>班表上這小時的主持</b>，整點自動換下一位，不用另外設定。沒匯班表的小時不推。</p><div class="row2"><button type="button" class="hc-b" data-close>知道了</button></div>');
}
// 🔔 開著＝推播也開（預設開）。已允許通知就自動登記；還沒問過就在第一次點畫面時問一次
async function pushEnable(askIfNeeded = true) {
  if (EMBED || !host) return;
  if (!pushSupported()) { if (askIfNeeded === true && DEV === 'ios') pushHelp('iPhone 要先加入主畫面，從主畫面打開才有推播。'); return; }
  const ios = DEV === 'ios', standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (ios && !standalone) { if (askIfNeeded) pushHelp('iPhone 要先加入主畫面，從主畫面打開才有推播。'); return; }
  if (Notification.permission === 'denied') { if (askIfNeeded) pushHelp('這台裝置封鎖了通知，要先到設定打開，才會跳手機通知。'); return; }
  if (Notification.permission === 'default') { if (!askIfNeeded) return; const p = await Notification.requestPermission(); if (p !== 'granted') return; }
  // 已經登記過：每 6 小時重新登記一次（推播失效、換瀏覽器時自己補回來）
  const AT = 'papa-host-push-at:' + share;
  if (pushHost() === host && Date.now() - (Number(localStorage.getItem(AT)) || 0) < 6 * HOUR) { paintGate(); return; }
  try { await pushSubscribe(true); try { localStorage.setItem(AT, String(Date.now())); } catch {} render(); } catch { if (askIfNeeded) toast('推播沒開成功，等一下再按一次'); }
}
async function pushDisable() {
  try { const reg = await navigator.serviceWorker?.getRegistration('/sm/host/'); const sub = await reg?.pushManager.getSubscription(); if (sub) { await post({op:'pushUnsub', endpoint: sub.endpoint}); await sub.unsubscribe(); } } catch {}
  try { localStorage.removeItem(PUSH_KEY); } catch {}
}
let pushAsked = false;
function pushAuto() { if (soundOn && host) pushEnable(false); }
// 第一次點畫面時問通知權限（瀏覽器規定要點了才能問）
document.addEventListener('click', () => {
  if (pushAsked || !soundOn || !host || EMBED || !pushSupported() || Notification.permission !== 'default') return;
  pushAsked = true; pushEnable(true);
}, true);
// ---------- 12.28-SHARE.94 通知一定要開：還沒開就擋一個大視窗，選好名字就問；封鎖、蘋果沒加主畫面就教怎麼開 ----------
const isIOS = DEV === 'ios', isStand = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function gateState() {
  if (EMBED || !host || demo) return '';
  if (isIOS && !isStand()) return 'ios';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'default') return 'ask';
  return pushHost() === host ? '' : 'sub';
}
function askPushNow() {
  if (EMBED || !pushSupported() || Notification.permission !== 'default') return;
  Notification.requestPermission().then(p => { if (p === 'granted') pushEnable(false); paintGate(); }).catch(() => {});
}
let gateSkip = (() => { try { return sessionStorage.getItem('papa-host-gate-skip') === '1'; } catch { return false; } })();
let gateSubAt = 0;
function paintGate() {
  const st = gateState();
  let g = document.querySelector('.hp-gate'), bar = document.querySelector('.hp-gate-bar');
  if (st === 'sub' && Date.now() - gateSubAt > 30e3) { gateSubAt = Date.now(); pushEnable(false); } // 已允許、還沒登記：自己登記
  if (!st || st === 'sub') { g?.remove(); bar?.remove(); return; }
  const steps = {
    ios: '<ol><li>用 <b>Safari</b> 打開這個看板</li><li>按下方「分享」→「加入主畫面」</li><li>從主畫面的「聲瑪主持」打開，會再問一次通知，按「允許」</li></ol>',
    denied: DEV === 'android' ? '<ol><li>點網址列左邊的鎖頭 →「權限」→「通知」→ 允許</li><li>裝成 App 的：手機 設定 → 應用程式 → 聲瑪主持（或 Chrome）→ 通知 → 打開</li><li>改好按下面「我改好了」</li></ol>'
      : isIOS ? '<ol><li>設定 → 通知 → 聲瑪主持 → 打開「允許通知」</li><li>改好按下面「我改好了」</li></ol>'
      : '<ol><li>點網址列左邊的鎖頭 →「網站設定」→「通知」→ 允許</li><li>Windows 也要在 設定 → 系統 → 通知 打開瀏覽器的通知</li><li>改好按下面「我改好了」</li></ol>',
    unsupported: '<p>這個瀏覽器收不到通知，請改用 Chrome（電腦、安卓）或 Safari 加入主畫面（蘋果）。</p>',
  };
  const msg = {ask: '開了才收得到有人點歌、提歌和 05 分、55 分、換檔的提醒，看板放在後面、手機鎖屏也會跳。',
    ios: '蘋果手機要先把看板加到主畫面，從主畫面打開才收得到通知。', denied: '這台之前把通知封鎖了，要到設定打開。', unsupported: ''}[st];
  if (gateSkip && st !== 'ask') {
    g?.remove();
    if (!bar) { bar = document.createElement('div'); bar.className = 'hp-gate-bar'; bar.setAttribute('role', 'alert'); document.body.prepend(bar); }
    bar.innerHTML = '⚠️ 這台收不到通知 <button type="button" data-gate-open>怎麼開</button>';
    return;
  }
  bar?.remove();
  const html = '<div class="box"><div class="big">🔔</div><b>' + (st === 'ask' ? '請開啟通知' : '這台還收不到通知') + '</b><p>' + msg + '</p>' + (steps[st] || '') +
    (st === 'ask' ? '<button type="button" class="hc-b" data-gate-ask>開啟通知</button><p class="hc-muted">跳出詢問時請按「允許」</p>'
      : '<div class="row2">' + (st === 'denied' ? '<button type="button" class="hc-b" data-gate-recheck>我改好了</button>' : '') + '<button type="button" class="hc-b g" data-gate-skip>先用看板（收不到通知）</button></div>') + '</div>';
  if (!g) {
    g = document.createElement('div'); g.className = 'hp-gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); document.body.append(g);
    g.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target.closest('[data-gate-ask]')) { if (Notification.permission === 'default') Notification.requestPermission().then(p => { if (p === 'granted') pushEnable(false); paintGate(); }); else paintGate(); }
      if (e.target.closest('[data-gate-recheck]')) location.reload();
      if (e.target.closest('[data-gate-skip]')) { gateSkip = true; try { sessionStorage.setItem('papa-host-gate-skip', '1'); } catch {} paintGate(); }
    });
  }
  if (g.dataset.st !== st) { g.innerHTML = html; g.dataset.st = st; }
}
document.addEventListener('click', e => { if (e.target.closest?.('[data-gate-open]')) { gateSkip = false; try { sessionStorage.removeItem('papa-host-gate-skip'); } catch {} paintGate(); } });
// 12.28-SHARE.95 瀏覽器規定：每次打開（或自動換新版）後要在看板上點過一下才准出聲。還沒點過就在上面放一條小提醒，點畫面任何地方就消失
function soundHint() {
  let b = document.querySelector('.hp-snd-hint');
  const need = !EMBED && host && !demo && board && !frozenInfo && !alerts.soundReady;
  if (!need) { b?.remove(); return; }
  if (!b) { b = document.createElement('div'); b.className = 'hp-snd-hint'; b.textContent = '🔈 點一下畫面任何地方，看板才能出聲（瀏覽器規定）'; document.body.prepend(b); }
}
addEventListener('pointerdown', () => setTimeout(soundHint, 300), {passive: true});
const soundHtml = () => EMBED ? '' : '<button type="button" class="hc-b g" data-sound aria-label="' + (pushOnNow() ? '系統推播已開' : '系統推播沒開，按一下開啟') + '">' + (pushOnNow() ? '🔔' : '🔕 開推播') + '</button>';
function soundBtn(bar = '') {
  const top = document.querySelector('.hc-top'); if (!top) return;
  let w = document.querySelector('.hc-snd'); if (!w) { w = document.createElement('span'); w.className = 'hc-snd'; }
  w.innerHTML = bar;
  // 加班放在「換人」後面
  const sp = $('hp-space'); if (sp && w.parentElement !== sp) sp.append(w);
  // 安裝放在 🔔 旁邊；裝過（從主畫面打開）就不顯示
  const now = $('hp-now'); if (instEl && now && !isStandalone()) now.append(instEl);
}
document.addEventListener('pointerdown', e => {
  const bar = e.target.closest?.('[data-split]'); if (!bar) return;
  const box = bar.parentElement, r = box.getBoundingClientRect(); e.preventDefault();
  const move = ev => { splitL = Math.min(0.75, Math.max(0.3, (ev.clientX - r.left) / r.width)); box.style.setProperty('--l', splitL + 'fr'); box.style.setProperty('--r', (1 - splitL) + 'fr'); };
  const up = () => { store.set('split4', splitL); removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
});
// 會展開的小框：訊息跑馬燈、通知跑馬燈、💡、金牌。點一下展開，點別的地方就收回
let unFold = false; // 未排檔收起來
let lineFold = false; // 麥序整塊收起來
const padHs = (() => { try { return JSON.parse(localStorage.getItem('papa-host-padhs') || '{}'); } catch { return {}; } })(); // 記事本／打卡表／交接處高度（拉大）
const hAttr = id => padHs[id] ? ' style="height:' + padHs[id] + 'px"' : '';
const grip = id => '<div class="pad-grip" data-pad-grip="' + id + '" title="往下拉可以拉大">⋯ 往下拉可拉大 ⋯</div>';
let msgOpen = false, tipOpen = false, goldOpen = false, feedOpen = false;
let tickMsgs = [], tickFeed = [], msgIdx = 0, feedIdx = 0;
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest?.('[data-msg]') && !t.closest('button')) { msgOpen = true; return render(); }
  if (t.closest?.('[data-feed]')) { feedOpen = true; return render(); }
  if (t.closest?.('[data-tip-toggle]')) { tipOpen = !tipOpen; goldOpen = false; return render(); }
  if (t.closest?.('[data-gold-toggle]')) { goldOpen = !goldOpen; tipOpen = false; return render(); }
});
document.addEventListener('click', e => {
  const t = e.target;
  if (!t.closest || t.closest('.hc-modal') || t.closest('input,textarea,select')) return;
  let ch = false;
  if (msgOpen && !t.closest('[data-msg-box],[data-msg]')) { msgOpen = false; ch = true; }
  if (feedOpen && !t.closest('[data-feed-box],[data-feed]')) { feedOpen = false; ch = true; }
  if (tipOpen && !t.closest('[data-tip-box],[data-tip-toggle]')) { tipOpen = false; ch = true; }
  if (goldOpen && !t.closest('[data-gold-box],[data-gold-toggle]')) { goldOpen = false; ch = true; }
  if (ch) setTimeout(render, 0);
}, true);
// 最近要生日的玩家（12.27-SHARE.89）：跟 PA Party「最近要生日」同一份，7 天內；還有幾天在這裡算，過了半夜自己會變
const bdayList = () => (board?.bday || []).map(x => ({n:x.n, md:Number(x.md.slice(0, 2)) + '/' + Number(x.md.slice(3)), d:daysUntil(x.md)})).filter(x => x.d != null && x.d <= 7).sort((a, b) => a.d - b.d);
const bdayWhen = d => d === 0 ? '今天' : d === 1 ? '明天' : d + ' 天後';
// 收合時一行：今天生日的寫在最前面；點開是每個人一格
function bdayTick(list) {
  const now = list.filter(x => !x.d), soon = list.filter(x => x.d).map(x => h(x.n) + ' ' + (x.d === 1 ? '明天' : x.md)).join('、');
  return '<span' + (now.length ? ' class="bd-on"' : '') + '>' + (now.length ? '🎉 今天生日：<b>' + now.map(x => h(x.n)).join('、') + '</b>' + (soon ? '｜' + soon : '') : '🎂 最近生日：' + soon) + '</span>';
}
const bdayBox = list => '<div class="hc-watch bd-box"><b>🎂 最近生日</b><div class="chips">' + list.map(x => '<i class="bd' + (x.d ? '' : ' on') + '">' + (x.d ? '' : '🎉 ') + h(x.n) + '<small>' + x.md + '・' + bdayWhen(x.d) + '</small></i>').join('') + '</div></div>';
// 跑馬燈：兩則以上每 4 秒換一則（只換字，不整頁重畫）
function tickHtml(list, i) { return list.length ? list[i % list.length] + (list.length > 1 ? '<span class="tk-n">' + (i % list.length + 1) + '/' + list.length + '</span>' : '') : ''; }
setInterval(() => {
  if (document.hidden) return;
  const a = document.querySelector('[data-msg]'); if (a && tickMsgs.length > 1) { msgIdx++; a.innerHTML = tickHtml(tickMsgs, msgIdx); }
  const b = document.querySelector('[data-feed] .tk-body'); if (b && tickFeed.length > 1) { feedIdx++; b.innerHTML = tickHtml(tickFeed, feedIdx); }
}, 4000);
// 長按數字 −1（0.5 秒，手機會震一下）；點一下 +1
let longAt = 0, longT = 0;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest?.('[data-tap]'); if (!b) return;
  clearTimeout(longT);
  longT = setTimeout(() => { if (!canEdit()) return toast(roMsg()); longAt = Date.now(); pressing = false; navigator.vibrate?.(30); const id = b.dataset.tap; isAuto(id) ? preDrop(id, 'live') : quick('live', id, -1); alerts.key('hold'); }, 500);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => document.addEventListener(ev, () => clearTimeout(longT), true));
document.addEventListener('contextmenu', e => { if (e.target.closest?.('[data-tap]')) e.preventDefault(); });
// 手指正按著的時候不換畫面，不然那一下會按不到；放開馬上補
let pressing = false, owed = false;
document.addEventListener('pointerdown', e => { pressing = !!e.target.closest?.('[data-tap],[data-pre-pull],[data-pull],.pre-b,button,[role=button],label'); }, true); // 1.2-FAST 按鈕全部都算：以前只有數字，其他按鈕按下去剛好遇到更新就會按不到
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { pressing = false; if (owed) setTimeout(() => { if (owed && !pressing) render(document.activeElement?.tagName === 'INPUT'); }, 0); }, true));
function render(soft) {
  if (pressing) { owed = true; return; }
  owed = false;
  if (!board || drag) return;
  if (show.busy()) return show.hold(); // 1/2 活動正在拉名字：放開再換
  if (ckBox && !(soft === true && ckBox.isConnected)) ckSave();
  document.documentElement.classList.toggle('hc-demo', demo);
  $('hp-space').innerHTML = (host ? h(host) + ' <button type="button" class="hc-b g mini" data-switch>換人</button>' : '');
  const nowInfo = (() => { const t = curH(), who = view() || planHost(); if (!who) return ''; const [a, z] = shiftOf(who, t); const p2 = x => hh(x).padStart(2, '0'); return who + ' ' + p2(a) + '-' + p2(z); })();
  if (EMBED) try { parent.postMessage({type:'papa-host-now', text: nowInfo}, '*'); } catch {}
  let nowEl = $('hp-now'); if (!nowEl) { nowEl = document.createElement('div'); nowEl.id = 'hp-now'; document.querySelector('.hc-top')?.append(nowEl); }
  nowEl.innerHTML =
    (() => { const t = curH(), who = view() || planHost(); return who ? ' <span class="hc-now"><b>' + h(who) + '</b> ' + (() => { const [a, z] = shiftOf(who, t); return hh(a) + ':00–' + hh(z) + ':00'; })() + ' <button type="button" class="hc-b g mini" data-shift-edit>改時段</button></span>' : ''; })() + ' ' + soundHtml();
  pushAuto();
  if (!host) return renderWho();
  const ids = lineup(), un = unNow(ids);
  const paused = (board.streamers || []).filter(s => s.status === '暫停點歌' && !ids.includes(s.id) && !un.includes(s.id));
  const tasks = board.mine?.tasks || {};
  const golds = goldList();
  const end = board.closesAt ? hm(Date.parse(board.closesAt)) : '';
  const ro = !mayEdit();
  const closedBar = resting ? '<div class="hc-watch"><span>💤 最後一檔 10 分鐘沒有操作，改成每分鐘更新一次（有人點歌照樣會響、會跳通知）。按任何地方就恢復即時更新</span></div>' : frozenInfo ? '<div class="hc-watch"><span>😴 已打烊（營業 ' + h(frozenInfo.hours || '') + '），停在 ' + hh(curH()) + ':00 這檔的畫面</span></div>' : '';
  const bannerAll = closedBar + (watching() ? '<div class="hc-watch"><span>👀 ' + hh(curH()) + ':00 是「<b>' + h(view()) + '</b>」主持，' + (ro ? (host === '怕怕' ? '妳只能看（要幫忙改請從 PA Party 的「另開主持端」打開）' : '妳只能看（「活動」可以登記）') : '妳可以幫忙調整') + '</span>' + (pastOK() ? '' : '<button type="button" class="hc-b" data-swap="' + new Date(hourOf(Date.now())).toISOString() + '">換我主持</button>') + '</div>' : '');
  tickMsgs = (bannerAll.match(/<div class="hc-watch">[\s\S]*?<\/span>/g) || []).map(x => x.replace('<div class="hc-watch">', ''));
  const bd = bdayList(); if (bd.length) tickMsgs[bd[0].d ? 'push' : 'unshift'](bdayTick(bd)); // 今天有人生日就排第一則
  const msgN = tickMsgs.length;
  const banner = !msgN ? '' : msgOpen ? '<div class="hc-msgs" data-msg-box>' + bannerAll + (bd.length ? bdayBox(bd) : '') + '</div>' : '<div class="hc-watch hc-tick" data-msg role="button" tabindex="0">' + tickHtml(tickMsgs, msgIdx) + '</div>';
  const msgBtn = '';
  $('hp-main').classList.toggle('ro', ro); $('hp-main').classList.toggle('hp-warm', moving);
  const demoBtn = host === '怕怕' ? '<button type="button" class="hc-b g hc-demo-b' + (demo ? ' on' : '') + '" data-demo>' + (demo ? '🧪 展示中・結束' : '🧪 展示') + '</button>' : '';
  const dmSlot = $('hp-demo'); if (dmSlot) dmSlot.innerHTML = demoBtn;
  const bar = '<div class="hc-bar">' + msgBtn + (board.extendUntil ? '<span class="hc-otnow">⏰ 加班到 ' + h(end) + '</span>' : '') + '<button type="button" class="hc-b" data-ot' + (otBusy ? ' disabled' : '') + '>' + (otBusy ? '設定中…' : '＋' + (board.extendUntil ? '1H' : '加班 1H')) + '</button>' +
      (board.extendUntil ? '<button type="button" class="hc-b g" data-ot-cancel>取消加班</button>' : '') +
      '</div>';
  soundBtn(bar);
  const feedN = feedList().length;
  const gp = goldPairs();
  const tipHtml = '<p class="hint">👆 <b>點數字</b> +1，<b>長按</b> −1，點 <span class="lbl">現點 ✎</span> 可自己輸入</p><p class="hint">💖 提歌被提一首就點一下圓點，點錯再點一次取消（每小時重新算）。</p>' + (ids.some(isAuto) ? '<p class="hint">✋ 有 PA Party 的主播也可以先按，那邊馬上看得到、補歌名就好，不會算兩次。點名字旁邊的小訊息圖示，可以直接跟主播說話。</p>' : '') + (ids.length > 1 ? '<p class="hint">↕️ 按住主播框不放，可以上下拖曳排順序。</p>' : '');
  const tipBox = tipOpen && tipHtml ? '<div class="pop" data-tip-box>' + tipHtml + '</div>' : '';
  const goldBox = goldOpen && gp.length ? '<div class="pop" data-gold-box><b>🥇 金牌</b>' + gp.map(([id, n]) => '<p class="hint">' + h(nameOf(id)) + ' 🥇×' + n + '</p>').join('') + '</div>' : '';
  const html = feedTicker() + '<div class="stack">' +
    '<div class="hc-card"><div class="hd"><b>' + (()=>{const t=Date.parse(board.hourStart||board.hour);return Number.isFinite(t)?hh(t)+':00–'+hh(t+3600e3)+':00':''})() + ' 麥序' + (moving ? ' <i class="hc-upd" role="status">' + updText() + '</i>' : board.mine?.lineup?.length ? ' ' + board.mine.lineup.length + ' 位' : '') + ' <button type="button" class="hc-b g mini fold-b" data-line-fold>' + (lineFold ? '展開 ▾' : '收起 ▴') + '</button></b><span class="hd-btns">' + hourSelect() + '<button type="button" class="hc-b g mini' + (pastOK() ? ' now' : '') + '" data-hour="now"' + (pastOK() ? '' : ' disabled') + '>回這小時</button><button type="button" class="hc-b g mini" data-sch-open>📋 匯班表</button><button type="button" class="hc-b g mini" data-pick="on">👥 選主播</button></span></div>' +
      (lineFold ? outHtml() : (picker ? pickerHtml() : '') + listHtml() + tipBox + goldBox) + (lineFold ? '' :
      '<div class="tasks">' + (tipHtml ? '<button type="button" class="t t-btn tip-b' + (tipOpen ? ' on' : '') + '" data-tip-toggle aria-label="小提示">💡</button>' : '') +
      '<span class="t">全麥 <span class="cnt"><button type="button" data-full-step="-1">−</button><button type="button" class="num" data-num="full" data-id="全麥" aria-label="直接輸入這小時的全麥">' + (board.draft && board.mine?.fullMic == null ? '…' : fullNow()) + '</button><button type="button" data-full-step="1">＋</button></span></span>' +
      (gp.length ? '<button type="button" class="t t-btn' + (goldOpen ? ' on' : '') + '" data-gold-toggle>🥇 ' + gp.length + ' 位 ' + (goldOpen ? '▴' : '▾') + '</button>' : '<span class="t">🥇 ' + (board.draft === 'none' ? '…' : '0 位') + '</span>') +
      (un.length ? '' : '<button type="button" class="t t-btn' + (showUn ? ' on' : '') + '" data-un-toggle>' + (showUn ? '收起未排檔' : '＋未排檔') + '</button>') +
      (() => { const filled = TASKS.filter(k => tasks[k]).length;
        return '<button type="button" class="t t-btn' + (showMore ? ' on' : '') + '" data-more-toggle>' + (showMore ? '收起 ▴' : '其他' + (filled ? '（' + filled + '）' : '') + ' ▾') + '</button>' +
          (showMore ? TASKS.map(k => '<label class="t">' + k + '<input data-task="' + k + '" maxlength="30" value="' + h(tasks[k] || '') + '"></label>').join('') : ''); })() +
      '</div>') + '</div>' +
    '<div class="hc-card side">' + bottomHtml(feedN) + banner + '</div></div>';
  if (document.activeElement?.matches?.('.pre-talk input')) { sayPaint(html); return ckMark(); }
  if (soft === true) { softPaint(html); return ckMark(); }
  $('hp-main').innerHTML = html; ckMark();
  if (canEdit() && !pastOK()) checkGold();
}

function pickerHtml() {
  const q = (picker.q || '').trim();
  const chosen = new Set(picker.chosen);
  const all = [...(board.streamers || []).map(s => ({id:s.id, name:s.name, tag:STATUS[s.status]?.[0] || ''})), ...extOnly().map(e => ({id:e.id, name:e.name, tag:'手動'}))]
    .filter(x => !q || x.name.toLowerCase().includes(q.toLowerCase()))
    // 已勾的在前，再來是最近 30 天比較常排的，其餘照名字
    .sort((a, b) => (chosen.has(b.id) - chosen.has(a.id)) || ((board.freq?.[b.id] || 0) - (board.freq?.[a.id] || 0)) || a.name.localeCompare(b.name, 'zh-Hant'));
  return '<div class="pick"><input class="note" id="hc-q" placeholder="搜尋主播" value="' + h(q) + '"><div class="pick-list">' +
    all.map(x => '<label><input type="checkbox" value="' + h(x.id) + '"' + (chosen.has(x.id) ? ' checked' : '') + '>' + h(x.name) + (x.tag ? ' <small>' + h(x.tag) + '</small>' : '') + '</label>').join('') +
    (q && !all.some(x => x.name === q) ? '<button type="button" class="hc-b g" data-add-ext="' + h(q) + '">＋新增其他主播「' + h(q) + '」</button>' : '') +
    '<button type="button" class="hc-b g" data-ask-new>都沒有？通知總裁加新人</button>' +
    '</div><div class="pick-act"><small>' + (picker.mode === 'on' ? '麥上最多 6 位' : '不在麥上、但也收到歌的人') + '</small><button type="button" class="hc-b g" data-pick-close>取消</button><button type="button" class="hc-b" data-pick-save>確定</button></div></div>';
}

function bottomHtml(feedN = 0) {
  const showing = show.on(); if (tab === 'show' && !showing) { tab = 'pad'; store.set('tab', tab); } // 1/2 活動收掉了：回記事本
  const tabs = '<div class="seg' + (showing ? ' has-show' : '') + '"><button type="button" class="' + (tab === 'pad' ? 'on' : '') + '" data-tab="pad">記事本</button><button type="button" class="' + (tab === 'checkin' ? 'on' : '') + '" data-tab="checkin">打卡表</button><button type="button" class="' + (tab === 'handover' ? 'on' : '') + '" data-tab="handover">交接處</button>' + (showing ? '<button type="button" class="' + (tab === 'show' ? 'on' : '') + '" data-tab="show">' + SHOW.tab + '</button>' : '') + '<button type="button" class="' + (tab === 'event' ? 'on' : '') + '" data-tab="event">活動</button><button type="button" class="hc-b seg-copy" data-copy="' + (tab === 'show' ? 'show' : tab === 'event' ? 'event' : tab === 'handover' ? 'ho' : tab === 'checkin' ? 'checkin' : memo.on() ? 'memo' : 'pad') + '">📋 一鍵複製</button></div>';
  if (tab === 'feed') tab = 'pad';
  if (tab === 'show') return tabs + show.html();
  if (tab === 'event') return tabs + ev.html();
  if (tab === 'handover') {
    const ho = board.handover || {};
    return tabs + '<p class="hc-muted" style="margin:4px 2px 6px"><b>日任交接</b>：上一位主持留給下一位的事（例如每個人還剩多少任務要過）。所有主持共用，換檔不會清掉。</p>' +
      '<textarea id="hc-ho" class="pad" spellcheck="false" placeholder="例：小葵 日任還差 2 首；貝殼 全麥還差 1"' + hAttr('hc-ho') + '>' + h(hoLocal ?? ho.text ?? '') + '</textarea>' + grip('hc-ho') +
      '<div class="foot"><span id="hc-ho-saved">' + (hoDirty ? '儲存中…' : ho.at ? hm(Date.parse(ho.at)) + byTag(ho.by, ho.tag) + ' 已儲存' : '會自動儲存') + '</span></div>';
  }
  if (tab === 'checkin' && board.draft) return tabs + '<textarea id="hc-ck-wait" class="pad tall" readonly placeholder="這檔的打卡表讀取中…"' + hAttr('hc-checkin') + '></textarea>' + grip('hc-checkin');
  if (tab === 'checkin') {
    if (!ev.ready()) setTimeout(ev.open, 0); // 打卡表的「活動：」要用
    const shift = ckShift(), ck = ckNow();
    // 收益：只先列一格（第一個還沒填的），其他收起來，按「展開」才看全部
    const firstTodo = shift.findIndex(s => !String(s.revenue || '').trim());
    // 三小時以內全部列出來（填好的不會被換掉看不到）；更多才收起來
    const shown = showRev || shift.length <= 3 ? shift : [shift[firstTodo === -1 ? shift.length - 1 : firstTodo]];
    const rev = shown.map(s => '<label class="t">' + hh(Date.parse(s.hour)) + ':00 收益<span data-rev-st="' + h(s.hour) + '">' + revMark(s.hour, s.revenue) + '</span><input inputmode="decimal" data-rev="' + h(s.hour) + '" value="' + h(revLeft(s.hour, view())?.v ?? s.revenue ?? '') + '"></label>').join('') + (shift.length > 3 ? '<button type="button" class="t t-btn" data-rev-more>' + (showRev ? '收起 ▴' : '全部 ' + shift.length + ' 小時 ▾') + '</button>' : '');
    return tabs + ckMergeBar() + '<div class="tasks">' + rev + '</div><textarea id="hc-checkin" class="pad tall" spellcheck="false"' + (canEdit() ? '' : ' readonly') + hAttr('hc-checkin') + '>' + h(ck.t) + '</textarea>' + grip('hc-checkin') +
      '<div class="foot"><span>' + (ck.on ? '有自己打的字，會留著 · <button type="button" class="hc-link" data-checkin-reset>恢復自動</button>' : '自動帶入，也可以直接改') + '</span><button type="button" class="hc-link" data-day-open>📅 看昨天</button></div>';
  }
  // 歷史版本只留最近 2 小時，超過的不顯示
  const hist = (board.mine?.history || []).filter(v => Date.now() - Date.parse(v.at) <= 2 * HOUR);
  const tpl = board.mine?.template || '';
  // 我的麥序：自己定一份固定模板；按一下就把記事本換成模板（今天重新開始），再自己改
  const chips = '<div class="chips"><button type="button" class="chip' + (memo.on() ? ' off' : '') + '" data-tpl-use>🎤 我的麥序</button>' +
    '<button type="button" class="chip g" data-tpl-edit>✏️ 修改模板</button>' +
    '<span class="tpl-state">' + (tpl ? '✓ 模板已儲存' : '公版模板') + '</span>' + memo.chips() + '</div>';
  if (memo.on()) return tabs + chips + memo.html();
  return tabs + chips +
    '<textarea id="hc-pad" class="pad" spellcheck="false"' + (canEdit() ? '' : ' readonly') + ' placeholder="' + (board.noPad ? '讀取中…' : '把麥序貼在這裡，會自動儲存') + '"' + hAttr('hc-pad') + '>' + h(padValue()) + '</textarea>' + grip('hc-pad') +
    '<div class="foot"><span id="hc-saved">' + (padDirty ? '儲存中…' : board.mine?.padUpdatedAt ? hm(Date.parse(board.mine.padUpdatedAt)) + byTag(board.mine.padBy, board.mine.padTag) + ' 已自動儲存' : '會自動儲存') + '</span>' +
    '<button type="button" class="hc-b g" data-undo title="上一步">↶</button><button type="button" class="hc-b g" data-redo title="下一步">↷</button>' +
    '<button type="button" class="hc-b g" data-history title="歷史版本">🕘</button></div>' +
    (showHistory ? '<div class="hist">' + (hist.length ? hist.slice().reverse().map((v, i) => '<p><span>' + h(new Date(v.at).toLocaleString('zh-TW', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false})) + byTag(v.by, v.tag) + '</span>' + h(v.text.slice(0, 40)) + '… <button type="button" class="hc-link" data-restore="' + h(v.at) + '">還原</button></p>').join('') : '<p class="hc-muted">還沒有歷史版本</p>') + '</div>' : '');
}

// 12.28 看板通知：每次更新完看有沒有新的點歌、提歌、取消（只響這小時看板上看得到的主播；看之前的小時不響）
function trackAlerts() {
  if (!board || frozenInfo || demo || !host) return;
  if (pastOK()) { alertHour = null; alerts.reset(); return; }
  const hr = curH(); if (alertHour !== hr) { alertHour = hr; alerts.reset(); }
  // 正在問「是同一首嗎」的那首，麥序那一格已經寫了歌名：只響一聲，不再多跳一則蓋住
  const asked = new Set((board.pre?.ask || []).map(a => a.to));
  if (askSeen && [...asked].some(x => !askSeen.has(x))) alerts.ring('song');
  askSeen = asked;
  const shown = new Set(feedList()); alerts.track(board.feed || [], f => shown.has(f) && !asked.has(f.id));
  trackTalk();
}
function feedList() {
  const start = curH(), ids = new Set([...lineup(), ...(board.mine?.unassigned || [])]);
  // 這小時點的＋上一小時點了「還沒唱」的（跨過整點的那幾首也要看得到）
  return (board.feed || []).filter(f => ids.has(f.streamerId) && Date.parse(f.at) < start + HOUR &&
    (Date.parse(f.at) >= start || (Date.parse(f.at) >= start - HOUR && ((f.waiting && (f.verb === 'pull' || f.verb === 'live')) || f.verb === 'carry'))));
}
function feedBody(f) {
  const prevW = f.waiting && Date.parse(f.at) < curH();
  return prevW ? '⏳ ' + h(f.who) + ' <b>' + (VERB[f.verb] || '') + '</b> ' + h(f.songs || '') + ' <b>跨檔（還沒唱）</b>' : f.verb === 'carry' ? '🔀 ' + h(f.who) + ' ' + h(f.songs) + ' ' + h(f.t) + ' <b>跨檔</b>' : h(f.who) + ' <b>' + (VERB[f.verb] || '') + '</b> ' + h(f.songs || '');
}
function feedHtml() {
  const feed = feedList();
  if (!feed.length) return '<p class="hc-muted pad">' + (board.draft ? '更新中…' : '還沒有點歌') + '</p>';
  return '<ul class="host-feed">' + feed.slice(0, 20).map(f => '<li class="host-msg"><span class="t">' + h(f.t) + '</span><i>' + h(f.streamer || '') + '</i>' + feedBody(f) + '</li>').join('') + '</ul>';
}
// 通知：平常一行跑馬燈，點了展開全部，點別的地方收回
function feedTicker() {
  const feed = feedList().slice(0, 20), title = pastOK() ? hh(curH()) + ':00 那小時通知' : '這小時通知';
  tickFeed = feed.map(f => '<span class="tt">' + h(f.t) + '</span>' + (f.streamer ? '<i>' + h(f.streamer) + '</i>｜' : '') + feedBody(f));
  if (!feed.length) return '<div class="hc-tick feed empty">🔔 ' + title + '：' + (board.draft ? '更新中…' : '還沒有點歌') + '</div>';
  if (feedOpen) return '<div class="feed-open" data-feed-box><div class="hd"><b>🔔 ' + title + '（' + feed.length + '）</b></div>' + feedHtml() + '</div>';
  return '<div class="hc-tick feed" data-feed role="button" tabindex="0"><b class="tk-h">🔔 通知</b><span class="tk-body">' + tickHtml(tickFeed, feedIdx) + '</span></div>';
}

// ---------- 打卡表 ----------
function goldPairs() {
  const map = new Map();
  const sh = ckShift(), hrs = new Set(sh.length ? sh.map(x => Date.parse(x.hour)) : [curH()]);
  for (const r of board?.mine?.shiftHourly || []) if (r.gold > 0 && hrs.has(Date.parse(r.hour))) map.set(r.subject, (map.get(r.subject) || 0) + r.gold);
  return [...map];
}
function goldList() {
  const map = new Map();
  const sh = ckShift(), hrs = new Set(sh.length ? sh.map(x => Date.parse(x.hour)) : [curH()]);
  for (const r of board?.mine?.shiftHourly || []) if (r.gold > 0 && hrs.has(Date.parse(r.hour))) map.set(r.subject, (map.get(r.subject) || 0) + r.gold);
  return [...map].map(([id, n]) => nameOf(id) + '+' + n);
}
const ovr = () => { const o = board?.mine?.checkinOverride; if (o == null) return null; try { const j = JSON.parse(o); if (j && typeof j.t === 'string') return j; } catch {} return {t:o, b:null}; };
// 這張打卡表是哪一段主持（換一段就重新開始，不會把上一段打的字帶過來）
const ckKey = () => { const sh = ckShift(); return (sh.length ? Date.parse(sh[0].hour) : curH()) + (shiftGroups().length > 1 && !ckMerge ? '|s' : ''); };
const ckHash = t => { let x = 0; for (const c of t) x = (x * 31 + c.charCodeAt(0)) | 0; return String(x); };
// 她打過字的那幾行留著，其他行照舊跟著系統更新（怎麼合在一起見 host-checkin.js）
function ckNow() {
  const auto = checkinAuto(), o = ovr(); if (!o) return {t:auto, on:false};
  if (typeof o.a === 'string') { const t = o.k === ckKey() ? mergeSheet(o.a, o.t, auto) : auto; return {t, on: t !== auto}; }
  const on = o.b === ckHash(auto) || (!ev.ready() && o.t.split('\n')[0] === auto.split('\n')[0]); // 以前存的
  return {t: on ? o.t : auto, on};
}
const checkinText = () => ckNow().t;
// 記住這一格帶入時系統算的樣子：之後比得出哪幾行是她打的
function ckMark() { const t = $('hc-checkin'); if (t && !t.ck) t.ck = {a: checkinAuto(), k: ckKey(), host: view()}; }
let ckBox = null, ckTimer = 0;
// 停 1.2 秒存一次；畫面要重畫（例如馬上按全麥）就先存好，剛打的字才不會不見
function ckSave() {
  const t = ckBox; clearTimeout(ckTimer); ckBox = null; if (!t?.ck || !board?.mine) return;
  const {a, k, host: who} = t.ck, o = {t: t.value, b: ckHash(a), a, k}; let v = JSON.stringify(o);
  if (v.length > 3900) { delete o.a; delete o.k; v = JSON.stringify(o); } // 後台最多存 4000 字
  if (t.value === a) v = null;
  if (who === view()) board.mine.checkinOverride = v;
  return send({act:'checkin', host: who, value: v}, false, false);
}
// 同一天主持中間有斷開（例如 19–20、21–23）：可選合併成一張，或分段各打一張
let ckMerge = store.get('ck-merge', true), ckSeg = -1;
function shiftGroups() {
  const g = [];
  for (const s of board?.mine?.shift || []) { const t = Date.parse(s.hour), cur = g[g.length - 1]; if (cur && t - Date.parse(cur[cur.length - 1].hour) <= HOUR) cur.push(s); else g.push([s]); }
  return g;
}
function ckShift() {
  const g = shiftGroups(); if (g.length < 2 || ckMerge) return board?.mine?.shift || [];
  return g[ckSeg >= 0 && ckSeg < g.length ? ckSeg : g.length - 1];
}
function ckMergeBar() {
  const g = shiftGroups(); if (g.length < 2) return '';
  const lab = gr => hh(Date.parse(gr[0].hour)) + '-' + hh(Date.parse(gr[gr.length - 1].hour) + HOUR);
  const sel = ckSeg >= 0 && ckSeg < g.length ? ckSeg : g.length - 1;
  return '<div class="ck-merge"><span class="hc-muted">今天主持有斷開</span><button type="button" class="hc-b' + (ckMerge ? '' : ' g') + '" data-ck-merge>' + (ckMerge ? '☑' : '☐') + ' 合併打卡</button>' +
    (ckMerge ? '' : g.map((gr, i) => '<button type="button" class="hc-b' + (i === sel ? '' : ' g') + '" data-ck-seg="' + i + '">' + lab(gr) + '</button>').join('')) + '</div>';
}
function checkinAuto() {
  const mine = board?.mine; if (!mine) return '';
  // 還沒有主持時段（例如開門前先打開看板）：先顯示開門後的第一檔
  const h0 = bizHour(curH()) || !bizHour(curH() + HOUR) ? curH() : curH() + HOUR;
  const shift = mine.shift.length ? ckShift() : [{hour:new Date(h0).toISOString(), lineup: h0 === curH() ? lineup() : ((board.schedule || {})[String(h0)]?.lineup || []), unassigned:[], revenue:''}];
  const hours = shift.map(s => Date.parse(s.hour));
  // 主持時段照班表（左上角「改時段」改過的）寫到她這段排班的結束
  const last = hours[hours.length - 1], planEnd = (board.schedule || {})[String(last)]?.host === view() ? shiftOf(view(), last)[1] : 0;
  const endH = Math.max(last + HOUR, planEnd);
  // 中間有斷開（例如 19–20、21–23）就分段寫
  const segs = []; let sa = hours[0];
  for (let i = 1; i <= hours.length; i++) if (i === hours.length || hours[i] - hours[i - 1] > HOUR) { segs.push(hh(sa) + '-' + hh(i === hours.length ? endH : hours[i - 1] + HOUR)); sa = hours[i]; }
  const songs = id => {
    let n = 0;
    for (const t of hours) {
      if (isAuto(id)) n += Number((mine.shiftLive || []).find(x => x.streamer_id === id && Date.parse(x.hour) === t)?.live) || 0;
      else n += Number((mine.shiftHourly || []).find(x => x.subject === id && Date.parse(x.hour) === t)?.live) || 0;
    }
    return n;
  };
  const order = [], times = new Map(), unOrder = [];
  for (const s of shift) {
    const lu = Date.parse(s.hour) === curH() ? lineup() : s.lineup;
    for (const id of lu) { if (id === hostId()) continue; if (!times.has(id)) order.push(id); times.set(id, (times.get(id) || 0) + 1); }
    for (const id of s.unassigned || []) if (id !== hostId() && !unOrder.includes(id)) unOrder.push(id);
  }
  const d = new Date(hours[0] - (new Date(hours[0]).getHours() < 6 ? 86400e3 : 0));
  const day = d.getMonth() + 1 + '/' + d.getDate() + '(' + '日一二三四五六'[d.getDay()] + ')';
  // 收益：只有一小時有填就直接寫那個數字；兩小時以上才寫「100+200=300」（0 不列）
  const revs = shift.map(s => String(s.revenue || '').trim()).filter(x => x && Number(x) !== 0);
  const sum = revs.reduce((a, b) => a + (Number(b) || 0), 0);
  // 全麥：每小時各自記，這次主持的每小時加總
  const full = shift.reduce((a, s) => a + (Date.parse(s.hour) === curH() ? fullNow() : Number(s.full_mic) || 0), 0);
  const tasks = mine.tasks || {};
  return ['打卡日期：' + day, '主持姓名：' + view() + '(' + songs(hostId()) + ')', '主持時段：' + segs.join('、'),
    '本檔收益：' + (revs.length > 1 ? revs.join('+') + '=' + sum : revs[0] || ''), '', '麥序：', '',
    ...order.map(id => nameOf(id) + (times.get(id) || 0) + '(' + songs(id) + ')'), '', '/',
    '未排檔：' + unOrder.filter(id => !times.has(id)).map(id => nameOf(id) + '(' + songs(id) + ')').join('、'), '',
    '全麥：' + (full ? view() + '全麥+' + full + '波' : ''), '金牌：' + goldList().join('、'),
    ...TASKS.map(k => k + '：' + (tasks[k] || '')), '活動：' + [tasks['活動'], evLine()].filter(Boolean).join('、')].join('\n');
}
// 打卡表的「活動：」：這位主持自己登記的，加上這幾個小時裡主播登記的（分段打卡就各算各的）
function evLine() {
  const g = shiftGroups(), merged = g.length < 2 || ckMerge, i = merged ? 0 : ckSeg >= 0 && ckSeg < g.length ? ckSeg : g.length - 1, last = merged || i === g.length - 1;
  const hours = ckShift().map(s => Date.parse(s.hour)); if (!hours.length) return '';
  const day = bizDay(hours[0]), hosts = Object.entries(board.schedule || {}).filter(([t, x]) => x?.host && bizDay(Number(t)) === day).map(([, x]) => x.host);
  return ev.line({host:view(), day, hours, hosts, from:merged || !i ? -Infinity : Date.parse(g[i][0].hour), to:last ? Infinity : Date.parse(g[i + 1][0].hour), last});
}
// 昨天的打卡表也一樣帶入
function evDayLine(s, all) {
  // 看昨天的打卡表帶了 hours（中間斷開合併成一張時，只算她實際主持的那幾小時）；舊的沒帶就照 from–to
  const a = Date.parse(s.from), hours = s.hours ? s.hours.map(Date.parse) : []; if (!s.hours) for (let t = a; t < Date.parse(s.to); t += HOUR) hours.push(t);
  const mine = all.filter(x => x.host === s.host).map(x => Date.parse(x.from)).sort((x, y) => x - y), i = mine.indexOf(a);
  return ev.line({host:s.host, day:bizDay(a), hours, hosts:all.map(x => x.host), from:i ? a : -Infinity, to:mine[i + 1] ?? Infinity, last:i === mine.length - 1});
}

// ---------- 記事本（打字先存在這台裝置，1.2 秒後存上伺服器） ----------
function padValue() { return store.get('pad-local@' + view(), null) ?? board?.mine?.pad ?? ''; }
function padInput(v, push = true) {
  if (push) { padUndo.push(store.get('pad-prev@' + view(), padValue())); if (padUndo.length > 100) padUndo.shift(); padRedo = []; }
  store.set('pad-local@' + view(), v); store.set('pad-prev@' + view(), v); padDirty = true;
  const s = $('hc-saved'); if (s) s.textContent = '儲存中…';
  clearTimeout(padTimer); padTimer = setTimeout(savePad, 1200);
}
async function savePad() {
  const who = view(), m = board?.mine, v = store.get('pad-local@' + who, null); if (v == null) { padDirty = false; return; }
  const d = await act({act:'pad', value:v}, false);
  if (d && view() !== who) { if (m?.host === who) { m.pad = v; m.padUpdatedAt = d.updatedAt; } if (store.get('pad-local@' + who, null) === v) store.set('pad-local@' + who, null); padDirty = store.get('pad-local@' + view(), null) != null; return; } // 1.2-FAST 存的時候已經換到別位主持：記在原本那位
  if (d) { padDirty = false; if (board?.mine) { board.mine.pad = v; board.mine.padUpdatedAt = d.updatedAt; board.mine.padBy = host; board.mine.padTag = d.tag || null; } store.set('pad-local@' + who, null); const s = $('hc-saved'); if (s) s.innerHTML = hm(Date.parse(d.updatedAt)) + byTag(host, d.tag) + ' 已自動儲存'; }
}
function setPad(v) { const ta = $('hc-pad'); if (ta) ta.value = v; store.set('pad-prev@' + view(), v); padInput(v, false); }

// ---------- 臨時換班：班表這小時寫的是別人主持，卻是我在開看板 ----------
// 12.28-SHARE.93：換檔時問「是不是代班」。上一小時是她主持（班表寫她）、這小時班表寫別人 → 跳一次（每台每小時一次）。
// 選「是」→ 班表這小時改成她（打卡表算她的，也通知總裁）；選「不是」或一直沒回答 → 照班表算原本那位。換到下一小時還沒回答，彈窗自己收掉
function checkSwap() {
  if (!board || !host || pastOK() || frozen || frozenInfo || demo) return;
  const hr = hourOf(Date.now()), open = document.querySelector('.hc-modal [data-swap-ask]');
  if (open && Number(open.dataset.swapAsk) !== hr) open.closest('.hc-modal').remove();
  if (document.querySelector('.hc-modal') || !bizHour(hr)) return;
  const sch = board.schedule || {}, plan = sch[String(hr)]?.host, before = sch[String(hr - HOUR)]?.host;
  if (!plan || plan === host || before !== host || !(board.hosts || []).includes(plan)) return;
  const key = 'swap@' + hr + '@' + plan;
  if (store.get(key, false)) return;
  store.set(key, true);
  modal('<div class="big">🔄</div><b data-swap-ask="' + hr + '">' + hh(hr) + ':00 班表是「' + h(plan) + '」主持</b><p>妳是不是幫「' + h(plan) + '」代班？</p>' +
    '<p class="hc-muted" style="font-size:12px">選「是」這小時就算妳的，也會通知總裁；選「不是」或沒選，照班表算「' + h(plan) + '」。</p>' +
    '<div class="row2"><button type="button" class="hc-b g" data-close>不是，「' + h(plan) + '」有來</button><button type="button" class="hc-b" data-swap="' + new Date(hr).toISOString() + '">是，我代班</button></div>');
}

// ---------- 金牌詢問（同一小時現點滿 10、20…首時問一次） ----------
// 金牌詢問按「手殘誤按」：這次不算、直接帶出改數字的小框；現點數字再變動、還是滿 10 首時會再問
const goldSkip = {};
function checkGold() {
  const ask = document.querySelector('.hc-modal [data-gold-ans]'); if (ask && board && (hourly(ask.dataset.id).gold_asked || 0) >= Number(ask.dataset.level)) ask.closest('.hc-modal').remove(); // 另一台已經答過，這台就收起來
  if (!board || document.querySelector('.hc-modal')) return;
  const ids = [...new Set([...lineup(), ...(board.mine?.unassigned || []), hostId()])];
  for (const id of ids) {
    const m = hourly(id), level = (m.gold_asked || 0) + 1, key = id + '@' + board.hour + '#' + level;
    if (liveOf(id) >= level * 10 && !askedGold.has(key) && goldSkip[key] !== liveOf(id)) {
      askedGold.add(key);
      return modal('<div class="big">🥇</div><b>' + h(nameOf(id)) + ' 這小時現點滿 ' + level * 10 + ' 首</b><p>是同一個人給的金牌嗎？</p>' +
        '<div class="row2"><button type="button" class="hc-b g" data-gold-cancel="' + h(key) + '" data-id="' + h(id) + '">' + (isAuto(id) ? '先不回答' : '手殘誤按，改數字') + '</button><button type="button" class="hc-b g" data-gold-ans="0" data-id="' + h(id) + '" data-level="' + level + '">不是</button><button type="button" class="hc-b" data-gold-ans="1" data-id="' + h(id) + '" data-level="' + level + '">是，算金牌</button></div>');
    }
  }
}

// 停在之前的小時、10 分鐘沒人碰看板（放在後面、人不在）：自己回到現在這小時，才不會一直是舊的。收益視窗會留著，填了照樣記在上一檔
let heldAt = 0;
function leaveOld() {
  if (!pastOK() || frozen || frozenInfo || demo || !board || !away10() || Date.now() - heldAt < 10 * 60e3) return;
  const a = document.activeElement; if (a?.closest?.('.hc-card')) a.blur(); // 打到一半的先存到原本那小時
  go(null);
}

// ---------- 填收益（1.2-REV.1）：真的存到才說存好；沒存到會講，打的數字留在這台，再按一次就好 ----------
const REV_KEEP = 'rev-keep', revNum = v => String(v ?? '').replace(/[０-９]/g, c => String(c.charCodeAt(0) - 0xFF10)).replace(/．/g, '.').replace(/[^\d.+\-]/g, '').slice(0, 20); // 跟後台存進去的樣子一樣
const revKey = (hour, who) => who + '|' + Date.parse(hour), revFly = new Map(); // revFly＝正在存的那幾格（同一格一個一個送，先後不會亂）
const revAll = () => Object.fromEntries(Object.entries(store.get(REV_KEEP, {})).filter(([, x]) => Date.now() - x.at < 24 * HOUR));
const revPut = (key, x) => { const all = revAll(); if (x) all[key] = x; else delete all[key]; store.set(REV_KEEP, all); };
const revRow = (hour, who) => board?.mine?.host === who ? (board.mine.shift || []).find(x => Date.parse(x.hour) === Date.parse(hour)) : null;
// 這格還沒存到的數字；後台已經是同一個數字（其實有存到，只是沒收到回話）就不算
function revLeft(hour, who) {
  const key = revKey(hour, who), x = revAll()[key]; if (!x) return null;
  const r = revRow(hour, who); if (r && !revFly.has(key) && revNum(r.revenue) === revNum(x.v)) { revPut(key); return null; }
  return x;
}
async function revSave(hour, v, who) {
  if (demo) { demoAct({act:'revenue', hour, value:v}); return true; }
  const key = revKey(hour, who), k = shelfKey(), bx = box(k), row0 = revRow(hour, who), mine = {old: row0?.revenue}, before = revFly.get(key)?.p, b = {op:'act', host: who, by: host, ...atArg(), act:'revenue', hour, value:v};
  revPut(key, {v, at: Date.now()}); // 先留在這台：存到一半關掉、重新整理，數字也還在
  const p = (async () => {
    await before;
    const c = new AbortController(), t = setTimeout(() => c.abort(), 15e3); // 後台卡住：最多等 15 秒就說沒存到，不會一直轉
    try { await post(b, c.signal); return true; } catch (err) { if (/[\u4e00-\u9fff]/.test(err.message) && !/連線不穩/.test(err.message)) toast(err.message); return false; } finally { clearTimeout(t); }
  })();
  // 1.2-FAST 打卡表馬上跟著變，不等後台；沒存到就改回原本的（打的數字留在那一格，旁邊寫「沒存到」）
  mine.p = p; revFly.set(key, mine); if (row0) row0.revenue = revNum(v); wrote(k); bx.pend++; bx.sent++; bx.at = Date.now(); if (board) draw(); revPaint();
  const good = await p, next = revFly.get(key); bx.pend--; wrote(k);
  if (next !== mine) { if (!good && next) next.old = mine.old; return good; } // 後面又改了一次：以後面那次為準
  revFly.delete(key);
  if (good) { revPut(key); const r = revRow(hour, who); if (r) r.revenue = revNum(v); load(true); }
  else { if (row0 && row0.revenue === revNum(v)) row0.revenue = mine.old; if (board) draw(); setTimeout(nudge, 700); }
  revPaint(); return good;
}
const revMark = (hour, cur) => {
  const who = view(), x = revLeft(hour, who);
  return !x ? (String(cur || '').trim() ? ' ✓' : '') : revFly.has(revKey(hour, who)) ? ' 存檔中…' : ' <button type="button" class="rv-bad" data-rev-again="' + h(hour) + '">沒存到，再存一次</button>';
};
// 只換那格旁邊的字，不整個重畫（可能正在打下一格）
const revPaint = () => document.querySelectorAll('[data-rev-st]').forEach(el => { el.innerHTML = revMark(el.dataset.revSt, revRow(el.dataset.revSt, view())?.revenue); });

// ---------- 整點換檔提醒 ----------
function hourTick() {
  const now = hourOf(Date.now());
  if (now === seenHour) return;
  const prev = seenHour; seenHour = now;
  if (!host || !board || prev == null) return;
  // 打烊後的尾巴（例如 01:00–01:10）不算一檔：沒按加班就不跳換檔
  const endAt = Math.max(Date.parse(board.closesAt || 0) || 0, Date.parse(board.extendUntil || 0) || 0);
  if (frozen || (endAt && prev >= hourOf(endAt))) return;
  // 開門前（例如 18:50 先打開看板）那一小時不算一檔，不跳收益
  if (!bizHour(prev)) return;
  // 收益記在「那一小時的主持」名下（照班表）；不是她主持的小時就不跳（怕怕例外，可以幫忙填）
  const ph = (board.schedule || {})[String(prev)]?.host || host;
  if (ph !== host && !papaOk()) { go(selHour); return; }
  // 她整點前已經先填好本檔收益：帶入那個數字讓她確認或改，沒填才叫她填
  const had = board.mine?.host === ph ? String((board.mine?.shift || []).find(x => Date.parse(x.hour) === prev)?.revenue || '').trim() : '';
  // 先停在上一檔，填完再換（滿 10 分鐘沒人碰就自己換，見 leaveOld）；電腦睡了很久才醒的，直接到現在這小時
  if (!frozen) { heldAt = Date.now(); go(Date.now() - prev - HOUR < 10 * 60e3 ? prev : null); }
  alerts.popup('⏰ ' + hh(prev) + ':00 這檔時間到，準備換檔', '記得截圖畫面，並填寫本檔收益', '', true); // 1.2-SHARE.109 填收益視窗已經寫了同一句：只響，小框不疊上去擋字
  modal('<div class="big">⏰</div><b>' + hh(prev) + ':00 這檔時間到，準備換檔</b>' + (ph !== host ? '<p class="hc-muted">這檔是「' + h(ph) + '」主持，收益會記在她的打卡表</p>' : '') +
    (had ? '<p>記得截圖畫面，並確認本檔收益是 <b>' + h(had) + '</b>（不對可以直接改）</p>' : '<p>記得截圖畫面，並填寫本檔收益</p>') +
    '<input class="note" id="hc-rev" inputmode="decimal" placeholder="本檔收益（例如 100）" value="' + h(had) + '" data-rev-had="' + h(had) + '"><div class="row2 rev3"><button type="button" class="hc-b g" data-close>等等再填</button><button type="button" class="hc-b g" data-rev-skip="' + new Date(prev).toISOString() + '">不是我填</button><button type="button" class="hc-b" data-rev-save="' + new Date(prev).toISOString() + '" data-rev-host="' + h(ph) + '">' + (had ? '確認' : '存好了') + '</button></div>');
}

// ---------- 選身分 ----------
function renderWho() {
  const list = board?.hosts || [];
  // 照預排班表猜：這小時（或下一小時）是誰主持
  const hr = hourOf(Date.now()), sch = board?.schedule || {};
  const guess = sch[String(hr)]?.host || sch[String(hr + HOUR)]?.host || '';
  const others = list.filter(n => n !== guess);
  $('hp-main').innerHTML = '<div class="hc-card hc-who"><div class="big">🎙️</div>' +
    (guess ? '<b>我猜妳是「' + h(guess) + '」？</b><p class="hc-muted">班表上 ' + new Date(sch[String(hr)]?.host ? hr : hr + HOUR).getHours() + ':00 是' + h(guess) + '主持</p>' +
      '<button type="button" class="who guess" ' + (list.includes(guess) ? 'data-who' : 'data-who-new') + '="' + h(guess) + '">是，我是' + h(guess) + '</button><p class="hc-muted">不是的話，我是：</p>'
      : '<b>你是哪位主持？</b><p class="hc-muted">選了之後，記事本、收益和打卡表都會記在你的名下</p>') +
    others.map(n => '<button type="button" class="who" data-who="' + h(n) + '">' + h(n) + '</button>').join('') +
    '<div class="row2"><input class="note" id="hc-new-host" maxlength="20" placeholder="我是新的主持，輸入名字"><button type="button" class="hc-b" data-new-host>加入</button></div></div>';
}

// ---------- 我的麥序模板 ----------
function tplModal(text) {
  modal('<div class="big">🎤</div><b>我的麥序模板</b><p class="hc-muted">每天固定的麥序格式寫在這裡。按「🎤 我的麥序」會把記事本換成這份模板，再自己改當天的內容。</p>' +
    '<textarea id="hc-tpl" class="pad" spellcheck="false" placeholder="例如：&#10;🎤 今日麥序&#10;1. &#10;2. ">' + h(text ?? (board.mine?.template || DEFAULT_TPL)) + '</textarea>' +
    '<p class="hc-muted"><button type="button" class="hc-link" data-tpl-fromnow>用記事本現在的內容當模板</button></p>' +
    '<div class="row2"><button type="button" class="hc-b g" data-close>取消</button><button type="button" class="hc-b" data-tpl-save>儲存模板</button></div>');
  document.querySelector('.hc-modal .box').classList.add('wide');
}

// ---------- 看昨天的打卡表（前一個營業日；只能看、能複製，不能改） ----------
let dayData = null, dayPick = 0;
// 1.2-FAST 看過的先拿出來，再跟後台對一次（2 分鐘內剛看過就不用再對）；對的時候寫「更新中…」
let dayAt = 0, dayBusy = false;
async function dayModal() {
  const had = dayData && Date.now() - dayAt < 30 * 60e3, me = () => { const w = board ? view() : host, i = (dayData.sheets || []).findIndex(s => s.host === w); dayPick = i < 0 ? 0 : i; };
  if (had && Date.now() - dayAt < 120e3) { me(); return dayRender(); }
  dayBusy = true; if (had) { me(); dayRender(); } else modal('<b data-day>📅 昨天的打卡表</b><p class="hc-muted">讀取中…</p>');
  let d; try { d = demo ? {day:'', sheets:[]} : (await Promise.all([post({op:'day'}), ev.open()]))[0]; }
  catch (err) { dayBusy = false; if (document.querySelector('.hc-modal [data-day]')) document.querySelector('.hc-modal').remove(); return toast(err.message); }
  const pick = had && dayData.sheets?.[dayPick]?.host; dayData = d; dayAt = Date.now(); dayBusy = false;
  const i = pick ? (d.sheets || []).findIndex(s => s.host === pick) : -1; i < 0 ? me() : dayPick = i;
  if (document.querySelector('.hc-modal [data-day]')) dayRender(); // 等的時候已經關掉，就不要再跳出來
}
function dayRender() {
  const ss = dayData?.sheets || [], s = ss[dayPick];
  const sel = ss.length > 1 ? '<p><select id="hc-day-pick" aria-label="選主持">' + ss.map((x, i) => '<option value="' + i + '"' + (i === dayPick ? ' selected' : '') + '>' + h(x.host) + ' ' + hh(Date.parse(x.from)) + ':00–' + hh(Date.parse(x.to)) + ':00</option>').join('') + '</select></p>' : '';
  modal('<b data-day>📅 昨天 ' + h(dayData?.day || '') + ' 的打卡表</b><p class="hc-muted" style="font-size:12px">' + (dayBusy ? '更新中…' : '只能看、能複製，不能改') + '</p>' +
    (s ? sel + '<textarea id="hc-day-text" class="pad tall" readonly spellcheck="false">' + h(s.text.replace(/活動：$/, '活動：' + evDayLine(s, ss))) + '</textarea>' : '<p>昨天沒有排班紀錄</p>') +
    '<div class="row2"><button type="button" class="hc-b g" data-close>關閉</button>' + (s ? '<button type="button" class="hc-b" data-day-copy>📋 複製</button>' : '') + '</div>');
  document.querySelector('.hc-modal .box').classList.add('wide');
}
document.addEventListener('change', e => { if (e.target.id === 'hc-day-pick') { dayPick = Number(e.target.value) || 0; dayRender(); } });

// ---------- 小工具 ----------
function modal(html) {
  document.querySelector('.hc-modal')?.remove();
  const m = document.createElement('div'); m.className = 'hc-modal'; m.innerHTML = '<div class="box">' + html + '</div>';
  document.body.append(m); m.querySelector('input')?.focus();
}
// 按了立刻改畫面，後台慢慢送；連按時最後才同步一次
let syncT = 0, gate = Promise.resolve(); const flying = new Set();
// 每一檔各自記「還有幾下沒存好」：換到別檔時，那一檔不用等這一檔存好
const boxes = new Map(), box = (k = shelfKey()) => { let x = boxes.get(k); if (!x) { if (boxes.size > 40) boxes.clear(); boxes.set(k, x = {pend: 0, sent: 0, at: 0}); } return x; };
// set＝直接改成幾（打數字、全麥）：等前面按的都到了才送，後面再按的也等它，先後才不會亂；＋1／－1 彼此照舊一起送。最多等 5 秒，斷線也不會卡住。
// 記在「按的那一刻」的那一小時、那位主持名下，跨整點才不會記到下一檔
function send(body, set, quiet = true) {
  const b = {host: view(), by: host, at: new Date(curH()).toISOString(), ...body}, most = p => Promise.race([p, new Promise(r => setTimeout(r, 5e3))]);
  const p = (set ? most(Promise.all([gate, ...flying])) : gate).then(() => act(b, false, quiet));
  const bx = box(); wrote(shelfKey()); flying.add(p); if (set) gate = most(p); bx.pend++; bx.sent++; bx.at = Date.now();
  return p.finally(() => { flying.delete(p); bx.pend--; clearTimeout(syncT); syncT = setTimeout(nudge, 700); });
}
// 1.2-TAP.1 先改了畫面、結果沒存到：退回原本的數字，講一聲。這中間已經抓過最新的（board 換過）就不用退，那份本來就是對的
//   1.2-FAST 已經換去看別檔：那一檔的也要退回來，講清楚是哪一檔
function takeBack(was, undoIt, say = '沒存到，數字改回來了，請再按一次') {
  const here = board === was, w = why; why = ''; if (here || shelf.has(was)) { undoIt(); if (here) draw(); }
  toast((Date.parse(was.hourStart) === curH() ? '' : hh(Date.parse(was.hourStart)) + ':00 那檔：') + (w ? w + '（已經改回來了）' : say));
}
// 1.2-FAST 畫面先變、後台慢慢存：change 改手上這份，回傳「怎麼退回來」。同一種動作照按的先後存
function put(body, change, say = '沒存到，已經改回來了，請再按一次') {
  const was = board, back = change(board); (body.soft ? draw : render)(); const {soft: _, ...b} = body;
  return send(b, true).then(d => { if (!d) takeBack(was, back, say); return d; });
}
const shiftRow = (b, h0 = curH()) => (b.mine?.shift || []).find(x => Date.parse(x.hour) === h0);
// 這檔的麥序、未排檔：打卡表也一起變
function setIds(kind, ids) {
  return put({act: kind, ids}, b => { const m = b.mine, r = shiftRow(b), a = m[kind], c = r?.[kind]; m[kind] = ids; if (r) r[kind] = ids; return () => { if (m[kind] !== ids) return; m[kind] = a; if (r) r[kind] = c; }; });
}
const hourObj = (b, id) => { const hr = b.hourly || (b.hourly = {}); return hr[id] || (hr[id] = {pulls:0, live:0, gold:0, busy:false, note:'', gold_asked:0}); };
// 打卡表、🥇 用的是「每小時」那份：數字變了也跟著變，不用等後台
function mirror(b, id) {
  const h0 = Date.parse(b.hourStart), auto = isAuto(id), m = b.hourly?.[id], L = b.mine && (b.mine.shiftHourly || (b.mine.shiftHourly = [])); if (!L) return;
  if (m) { let r = L.find(x => x.subject === id && Date.parse(x.hour) === h0); if (!r) L.push(r = {hour: b.hourStart, subject: id, live: 0, gold: 0}); r.gold = m.gold || 0; if (!auto) r.live = m.live || 0; }
  if (auto) { const S = b.mine.shiftLive || (b.mine.shiftLive = []), a = (b.streamers || []).find(x => x.id === id); let r = S.find(x => x.streamer_id === id && Date.parse(x.hour) === h0); if (!r) S.push(r = {streamer_id: id, hour: b.hourStart, live: 0}); if (a) r.live = Number(a.live) || 0; }
}
// 手動主播的提歌圈圈、忙碌：按了畫面馬上變，後台慢慢存
function setMark(act, key, id, value) {
  const hr = board.hourly || (board.hourly = {}), m = hr[id] || (hr[id] = {pulls:0, live:0, gold:0, busy:false, note:'', gold_asked:0}), was = board, old = m[key];
  m[key] = value; render();
  return send({act, subject:id, value}, true).then(d => { if (!d) takeBack(was, () => { if (m[key] === value) m[key] = old; }); return d; });
}
// kind＝live／gold；給 v 就是「現點直接改成 v」
function quick(kind, id, d, v) {
  const hr = board.hourly || (board.hourly = {}); const m = hr[id] || (hr[id] = {pulls:0, live:0, gold:0, busy:false, note:'', gold_asked:0});
  const old = m.live || 0, was = board, before = {...m};
  if (v != null) { m.live = v; m.gold_asked = Math.min(m.gold_asked || 0, Math.max(m.gold || 0, Math.floor(v / 10))); }
  else if (kind === 'live') m.live = Math.max(0, old + d);
  else if (d > 0 || m.gold) { // 主持自己按的金牌＝已經問過（跟後台同一套），不會馬上再跳一次「滿 10 首是金牌嗎」
    m.gold = Math.max(0, (m.gold || 0) + d); m.gold_asked = Math.max(0, (m.gold_asked || 0) + d); if (!isAuto(id)) m.live = Math.max(0, old + 10 * d);
  }
  if (kind === 'live') undoNote(id, m.live - old, v != null);
  mirror(board, id); render();
  const diff = ['live', 'gold', 'gold_asked'].map(k => [k, (m[k] || 0) - (before[k] || 0)]);
  return send(v != null ? {act:'live', subject:id, value:v} : {act:kind, subject:id, delta:d}, v != null)
    .then(r => { if (!r) { undoHide(); takeBack(was, () => { diff.forEach(([k, n]) => { m[k] = Math.max(0, (m[k] || 0) - n); }); mirror(was, id); }); } return r; });
}
// 一口氣改了 2 首以上（或打數字）：下面出現「復原」6 秒。只扣回自己剛剛加的，不會動到別人同時加的
let undo = null, undoT = 0;
function undoHide() { undo = null; clearTimeout(undoT); document.querySelector('.hc-undo')?.remove(); }
function undoNote(id, d, typed) {
  if (!d) return;
  if (typed || !undo || undo.typed || undo.id !== id || undo.hr !== curH()) undo = {id, hr: curH(), n: 0, typed}; // 打數字自己算一次，連按的加在一起
  undo.n += d; clearTimeout(undoT);
  if (!undo.n || (Math.abs(undo.n) < 2 && !undo.typed)) { document.querySelector('.hc-undo')?.remove(); undoT = setTimeout(undoHide, 6e3); return; }
  let el = document.querySelector('.hc-undo'); if (!el) { el = document.createElement('div'); el.className = 'hc-undo'; document.body.append(el); }
  el.innerHTML = '<span>' + h(nameOf(id)) + ' 現點 ' + (undo.n > 0 ? '+' : '−') + Math.abs(undo.n) + '</span><button type="button" data-live-undo>↶ 復原</button>';
  undoT = setTimeout(undoHide, 6e3);
}
function numModal(kind, id) {
  const cur = kind === 'full' ? fullNow() : kind === 'task' ? Number((board.mine?.tasks || {})[id]) || 0 : liveOf(id);
  modal('<b>' + (kind === 'full' ? hh(curH()) + ':00 這小時全麥' : kind === 'task' ? id : nameOf(id) + ' 現點') + ' 幾個？</b><p><input id="hc-num" type="number" inputmode="numeric" min="0" max="999" value="' + cur + '" style="width:110px;font-size:22px;text-align:center"></p>' +
    '<div class="row2"><button type="button" class="hc-b g" data-close>取消</button><button type="button" class="hc-b" data-num-ok="' + kind + '" data-id="' + h(id) + '" data-hr="' + curH() + '">確定</button></div>');
  document.querySelector('.hc-modal').classList.add('top');
  const i = $('hc-num'); i.select(); i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) document.querySelector('[data-num-ok]').click(); });
}
// 全麥歌單：只記「這小時」的播數（每個新的小時從 0 開始），打卡表再把這次主持的每小時加起來
function fullNow() { return Number(board?.mine?.fullMic) || 0; }
function setFull(v) {
  v = Math.max(0, Math.min(999, Math.round(Number(v) || 0)));
  return put({act:'fullMic', value:v}, b => { const m = b.mine, r = shiftRow(b), a = m.fullMic; m.fullMic = v; if (r) r.full_mic = v; return () => { if (m.fullMic !== v) return; m.fullMic = a; if (r) r.full_mic = a; }; }, '沒存到，全麥改回來了，請再按一次');
}
const setTasks = tasks => put({act:'tasks', value:tasks, soft:1}, b => { const m = b.mine, a = m.tasks; m.tasks = tasks; return () => { if (m.tasks === tasks) m.tasks = a; }; });
function setNum(kind, id, v) {
  if (kind === 'full') return setFull(v);
  if (kind === 'task') { const tasks = {...(board.mine?.tasks || {})}; tasks[id] = String(v); return setTasks(tasks); }
  if (isAuto(id)) { // 開通的主播：多打的算先記的；往下改只能拿掉先記的
    const d = v - liveOf(id);
    if (d > 0) return preAdd(id, 'live', Math.min(d, 50));
    const l = preOpen(id, 'live'); if (d < 0 && !l.length) return toast('這幾首已經登記了，不能扣');
    if (d < 0) return preCut(l.slice(d).map(x => x.id));
    return;
  }
  return quick('live', id, 0, v);
}
function toast(t) { const el = document.createElement('div'); el.className = 'hc-toast'; el.textContent = t; document.body.append(el); setTimeout(() => el.remove(), 2600); }
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('已複製，可以直接貼上'); }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('已複製'); }
}
// ---------- 活動登記（12.26-SHARE.87）：畫面和規則都在 host-event.js ----------
const ev = eventPanel({scope:share, hosts: () => board?.hosts || [], h, post, toast, copy, host: () => host, demo: () => demo, live: () => !!board && !frozenInfo,
  need: () => !!$('hc-checkin'), changed: () => { if ($('hc-day-text')) dayRender(); if ($('hc-checkin') && document.activeElement?.id !== 'hc-checkin') render(); },
  // 玩家名字建議：最近點歌的人（12 個字是被截斷的，不建議）；歌手建議：這檔麥序的在前面
  names: () => [...(board?.feed || []), ...(board?.streamers || []).flatMap(s => s.rows || [])].map(f => f.who).filter(x => x && x.length < 12 && x !== '有人'),
  singers: () => board ? [...new Set([...lineup(), ...(board.streamers || []).map(s => s.id), ...extOnly().map(e => e.id)])].map(nameOf) : []});

// ---------- 主持自己的兩本記事本（1.2-MEMO）----------
const memo = createMemo({post, store, h, hm, toast, modal, render, grip, host: () => host, demo: () => demo, tabs: () => board?.memo,
  hAttr: id => hAttr(padHs[id] ? id : 'hc-pad')});

// ---------- 1/2 活動（1.2-SHOW）：到 1/3 凌晨 3 點自己收掉，開著的看板也會收，正在打的字不動 ----------
const show = createShow({post, toast, modal, redraw: () => render(['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)), data: () => board?.show, host: () => host, demo: () => demo, idle: () => !board || !!frozenInfo, singers: () => board ? [...(board.streamers || []).map(s => s.name), ...extOnly().map(e => e.name)] : [], onEnd() {
  document.querySelectorAll('[data-tab="show"],[data-show-open],#hp-show').forEach(b => b.remove()); document.querySelector('.seg.has-show')?.classList.remove('has-show');
  if (tab === 'show') { tab = 'pad'; store.set('tab', tab); if (board && host) render(['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)); }
}});

// ---------- 事件 ----------
// 看別人的班、這檔還在更新時，也能按的
const FREE = '[data-line-fold],[data-un-fold],[data-rev-more],[data-ck-merge],[data-ck-seg],[data-hour],[data-who],[data-who-new],[data-new-host],[data-switch],[data-ot],[data-ot-cancel],[data-sound],[data-row],[data-tab],[data-copy],[data-close],[data-swap],[data-more-toggle],[data-un-toggle],[data-sch-open],[data-sch-add],[data-sch-apply],[data-sch-start],[data-day-open],[data-ev],[data-ev-open],[data-msg],[data-feed],[data-tip-toggle],[data-gold-toggle],.theme-sw,.hc-modal,.hp-seen';
let otBusy = false;
const busyBtn = (el, t) => { el.disabled = true; el.textContent = t; }; // 一定要等後台的：按了馬上寫「…中」，不會以為沒按到
document.addEventListener('click', async e => {
  const t = e.target, q = s => t.closest(s);
  let el;
  if (show.click(t, e)) return;
  if (q('[data-show-open]')) { const b = $('hp-show'); if (b.firstChild) return b.replaceChildren(); tab = 'show'; store.set('tab', tab); b.innerHTML = '<div class="hc-card">' + show.html() + '</div>'; return show.open(); } // 休息中也能先看流程
  if (board && host && memo.click(t)) return; // 自己的記事本：看別人的班時也能用
  // 看別人的班：只能看（怕怕可以幫忙改）
  if (board && host && !canEdit() && q('button,[role=button]') && !q(FREE)) { toast(roMsg()); return; }
  if (q('[data-who-new],[data-who]')) askPushNow(); // 選好名字就問要不要通知（瀏覽器規定要點了才能問）
  const iAm = name => { stash(); host = name; store.set('host', name); if (board && !board.hosts.includes(name)) board.hosts = [...board.hosts, name]; return go(selHour); };
  if ((el = q('[data-who-new]'))) { const name = el.dataset.whoNew, t0 = el.textContent; busyBtn(el, '加入中…'); if (await act({act:'addHost', name}, false)) return iAm(name); el.disabled = false; el.textContent = t0; return; }
  if ((el = q('[data-who]'))) return iAm(el.dataset.who);
  if ((el = q('[data-new-host]'))) { const n = $('hc-new-host').value.trim(); if (!n) return; busyBtn(el, '加入中…'); const d = await act({act:'addHost', name:n}, false); if (d) return iAm(d.name); el.disabled = false; el.textContent = '加入'; return; }
  if (q('[data-switch]')) { if (ckBox) ckSave(); if (padDirty) { clearTimeout(padTimer); savePad(); } stash(); dropReq(); host = ''; store.set('host', ''); bKey = ''; warm = ''; moving = false; return render(); }
  if ((q('[data-ot]') || q('[data-ot-cancel]')) && demo) return toast('🧪 展示中：加班不會真的設定');
  if (q('[data-day-open]')) return dayModal();
  if (q('[data-ev-open]')) { modal('<b>🎲 活動登記</b>' + ev.html() + '<div class="row2"><button type="button" class="hc-b g" data-close>關閉</button></div>'); document.querySelector('.hc-modal .box').classList.add('wide'); document.activeElement?.blur(); return ev.open(); }
  if (q('[data-day-copy]')) return dayBusy ? toast('還在更新，馬上就能複製') : copy($('hc-day-text')?.value || '');
  if ((el = q('[data-ot]')) || q('[data-ot-cancel]')) {
    const off = !el; if (otBusy || off && !confirm('取消加班？看板會回到休息。')) return;
    otBusy = true; busyBtn(el || q('[data-ot-cancel]'), '設定中…');
    try { const d = await post({op:'overtime', host, ...(off ? {cancel:true} : {})}); otBusy = false; if (!off) { if (board) { board.extendUntil = d.extendUntil ?? board.extendUntil; board.closesAt = d.closesAt ?? board.closesAt; if (!frozenInfo) render(); } toast('⏰ 已加班 1 小時，到 ' + hm(Date.parse(d.closesAt || Date.now()))); } touched = true; load(true); }
    catch (err) { otBusy = false; toast(err.message); if (board) render(); else if (el) { el.disabled = false; el.textContent = '⏰ 加班 1 小時'; } }
    return;
  }
  if (q('[data-sound]')) {
    // 🔔＝這台的系統推播（聲音是系統通知的聲音，看板自己不出聲）
    if (pushOnNow()) { toast('🔔 這台的通知開著：有人點歌、系統提醒都會響、會跳通知'); return; }
    await pushEnable(); paintGate();
    if (pushOnNow()) toast('🔔 推播已開：妳主持的小時，玩家點歌會跳系統通知');
    return render();
  }
  // 點整個框（不是按鈕、輸入框、展開後的內容）也能展開
  if (!q('[data-row]') && !q('button,input,select,textarea,a,label,[data-pull],[data-pre-pull],.det') && (el = q('[data-rowbox]'))) { openRow = openRow === el.dataset.rowbox ? '' : el.dataset.rowbox; return render(); }
  if ((el = q('[data-say-open]'))) return sayOpen(el.dataset.sayOpen, el.dataset.ref); // 小圖示在名字那一格裡，要先看
  if ((el = q('[data-row]'))) { openRow = openRow === el.dataset.row ? '' : el.dataset.row; return render(); }
  if ((el = q('[data-pre-pull]'))) { const was = el.dataset.was, id = el.dataset.prePull; return was === 'auto' ? toast(preAsks(id).some(a => a.kind === 'pull') ? '先回答這一格的「是不是同一首」' : '這首已經登記了，不能扣') : was === 'pre' ? preDrop(id, 'pull') : preAdd(id, 'pull'); }
  if ((el = q('[data-pre-del]'))) return preCut([el.dataset.preDel]);
  if ((el = q('[data-pre-split]'))) { const Q = preQ(el.dataset.preSplit), id = Q.ids[0]; return put({act:'preRedo', ...Q, same: false}, b => { const P = b.pre || {}, x = (P.done || []).find(y => y.id === id), a = x && (b.streamers || []).find(y => y.id === x.sid); if (!x) return () => {}; const k = addKey(x.kind), o = {...x, rec: null, no: [Q.to], song: ''}; P.done = P.done.filter(y => y !== x); P.open = [...(P.open || []), o].sort((m, n) => m.at - n.at); if (a) a[k] = (Number(a[k]) || 0) + 1; mirror(b, x.sid); return () => { P.done = [...P.done, x]; P.open = P.open.filter(y => y !== o); if (a) a[k] = Math.max(0, (Number(a[k]) || 0) - 1); mirror(b, x.sid); }; }).then(d => d && toast('好，拆成 2 首')); }
  if ((el = q('[data-pre-all]'))) return Promise.all(preAsks(el.dataset.preAll).map(a => put({act:'preAnswer', ids: a.ids, to: a.to, same: true}, preSettle(a.to, true)))).then(l => l.every(Boolean) && toast('都對上了，不會重複算'));
  if ((el = q('[data-pre-same],[data-pre-other]'))) return preReply(el.dataset.preSame || el.dataset.preOther, !!el.dataset.preSame);
  if ((el = q('[data-pre-keep]'))) return put({act:'preKeep', id: el.dataset.preKeep}, b => { const x = (b.pre?.open || []).find(y => y.id === el.dataset.preKeep), a = x && (b.streamers || []).find(y => y.id === x.sid), k = x && addKey(x.kind); if (!x?.deny) return () => {}; x.deny = false; if (a) a[k] = (Number(a[k]) || 0) + 1; mirror(b, x.sid); return () => { x.deny = true; if (a) a[k] = Math.max(0, (Number(a[k]) || 0) - 1); mirror(b, x.sid); }; });
  if ((el = q('[data-ref-go]'))) return refGo(el.dataset.refGo);
  if ((el = q('[data-say-ref]'))) return sayTo(el.dataset.sayRef);
  if ((el = q('[data-fill-go]'))) return fillGo(el.dataset.fillGo);
  if ((el = q('[data-say-go]'))) { const i = el.previousElementSibling, t = i.value; i.value = ''; i.focus(); return say(el.dataset.sayGo, t); }
  if ((el = q('[data-pull]'))) return setMark('pull', 'pulls', el.dataset.pull, Number(el.dataset.n));
  if ((el = q('[data-busy]'))) return setMark('busy', 'busy', el.dataset.busy, !hourly(el.dataset.busy).busy);
  if ((el = q('[data-live]'))) return quick('live', el.dataset.live, Number(el.dataset.d));
  if ((el = q('[data-gold-yes]'))) { document.querySelector('.hc-modal')?.remove(); return quick('gold', el.dataset.goldYes, 1); }
  if ((el = q('[data-gold]'))) {
    const id = el.dataset.gold, d = Number(el.dataset.d);
    if (d < 0) return quick('gold', id, d);
    // 防按錯：加金牌前先確認
    return modal('<div class="big">🥇</div><b>確定「' + h(nameOf(id)) + '」有一面金牌？</b>' + (isAuto(id) ? '' : '<p>手動主播的現點會一起 +10</p>') +
      '<div class="row2"><button type="button" class="hc-b g" data-close>取消</button><button type="button" class="hc-b" data-gold-yes="' + h(id) + '">確定 +1 金牌</button></div>');
  }
  if ((el = q('[data-line-fold]'))) { lineFold = !lineFold; return render(); }
  if ((el = q('[data-un-fold]'))) { unFold = !unFold; return render(); }
  if ((el = q('[data-tap]'))) { if (Date.now() - longAt < 800) return; if (isAuto(el.dataset.tap)) return preAdd(el.dataset.tap, 'live'); quick('live', el.dataset.tap, 1); return setTimeout(checkGold, 0); }
  if ((el = q('[data-num]'))) return numModal(el.dataset.num, el.dataset.id);
  if ((el = q('[data-num-ok]'))) {
    const raw = $('hc-num').value.trim(); if (!raw) { toast('先打數字喔'); return $('hc-num').focus(); } // 空白不當成 0，才不會不小心清掉
    const v = Math.max(0, Math.min(999, Math.round(Number(raw) || 0))); document.querySelector('.hc-modal')?.remove();
    if (el.dataset.hr !== String(curH())) return toast('剛換到新的一小時，數字沒有改，請再看一次'); // 框開著的時候跨過整點：不要改到新的這小時
    return setNum(el.dataset.numOk, el.dataset.id, v);
  }
  if (q('[data-live-undo]')) { const u = undo; undoHide(); if (!u || u.hr !== curH()) return; quick('live', u.id, 0, Math.max(0, liveOf(u.id) - u.n)); undoHide(); return toast('已復原'); }
  if ((el = q('[data-gold-cancel]'))) { const k = el.dataset.goldCancel; askedGold.delete(k); goldSkip[k] = liveOf(el.dataset.id); document.querySelector('.hc-modal')?.remove(); return isAuto(el.dataset.id) ? undefined : numModal('live', el.dataset.id); }
  if ((el = q('[data-gold-ans]'))) { document.querySelector('.hc-modal')?.remove(); const id = el.dataset.id, level = Number(el.dataset.level), yes = el.dataset.goldAns === '1'; return put({act:'goldAnswer', subject:id, level, yes}, b => { const m = hourObj(b, id), was = m.gold_asked || 0, n = yes && level > was ? 1 : 0; m.gold = (m.gold || 0) + n; m.gold_asked = Math.max(was, level); mirror(b, id); return () => { m.gold = Math.max(0, m.gold - n); m.gold_asked = was; askedGold.delete(id + '@' + b.hour + '#' + level); mirror(b, id); }; }, '沒存到，等一下會再問一次'); }
  if ((el = q('[data-rm-ask]'))) {
    const key = el.dataset.rmAsk, hr = curH();
    return modal('<b>移除「' + h(nameOf(key.slice(2))) + '」？</b><p>' + hh(hr) + '-' + hh(hr + HOUR) + ' 這小時的麥序和打卡表都會拿掉這位主播。</p>' +
      '<div class="row2"><button type="button" class="hc-b g" data-close>取消</button><button type="button" class="hc-b" data-remove="' + h(key) + '">確定移除</button></div>');
  }
  if ((el = q('[data-remove]'))) { document.querySelector('.hc-modal')?.remove();
    const key = el.dataset.remove, kind = key.slice(0, 2), id = key.slice(2);
    openRow = '';
    return setIds(kind === 'on' ? 'lineup' : 'unassigned', (kind === 'on' ? lineup() : board.mine?.unassigned || []).filter(x => x !== id)).then(d => d && toast('已移出「' + nameOf(id) + '」'));
  }
  if ((el = q('[data-pick]'))) { const mode = el.dataset.pick; picker = picker?.mode === mode ? null : {mode, q:'', chosen: mode === 'on' ? lineup() : [...(board.mine?.unassigned || [])]}; return render(); }
  if (q('[data-pick-close]')) { picker = null; return render(); }
  if (q('[data-pick-save]')) {
    const ids = picker.chosen;
    if (picker.mode === 'on' && ids.length > 6 && !confirm('麥上通常只有 6 位，確定要選 ' + ids.length + ' 位嗎？')) return;
    const mode = picker.mode; picker = null;
    return setIds(mode === 'on' ? 'lineup' : 'unassigned', ids);
  }
  if ((el = q('[data-swap]'))) { document.querySelector('.hc-modal')?.remove(); const t0 = Date.parse(el.dataset.swap), x = (board.schedule || {})[String(t0)]; if (t0 !== hourOf(Date.now())) return toast('只能接現在這個小時'); if (pastOK()) selHour = null; const d = await plan(x ? [{hour: el.dataset.swap, host, ids: x.lineup || []}] : [], () => act({act:'swapHost', hour:el.dataset.swap}, false)); if (d) toast('這小時算妳代班了，也通知總裁了'); return; }
  if (q('[data-sch-open]')) { schText = ''; schStart = null; schGuess = null; schDay = null; schDayGuess = undefined; return schModal(); }
  const addExt = (d, name) => { if (d?.id && board && !(board.ext || []).some(x => x.id === d.id)) board.ext = [...(board.ext || []), {id: d.id, name}]; return d; };
  if ((el = q('[data-sch-add]'))) {
    const names = schParse().unknown || []; busyBtn(el, '加入中…');
    await Promise.all(names.map(n => act({act:'addExt', name:n}, false).then(d => addExt(d, n)))); // 一起加，不一個一個等
    if ($('hc-sch')) schModal(); return load(true);
  }
  if (q('[data-sch-apply]')) {
    const r = schParse();
    if (!r.apply?.length) return toast(r.error || (r.items?.length ? '這裡面沒有妳當班的時段' : '沒有讀到班表'));
    const items = r.apply.map(x => ({hour:x.hour, host:x.host, ids:x.ids})), nowItem = r.apply.find(x => Date.parse(x.hour) === hourOf(Date.now())), text = schText;
    document.querySelector('.hc-modal')?.remove(); toast('匯入中…');
    // 貼的內容有「現在這小時」：直接換成我的當檔麥序
    let all = true;
    const d = await plan(items, async () => {
      const at = new Date(hourOf(Date.now())).toISOString(), who = nowItem && ((board.hosts || []).includes(nowItem.host) ? nowItem.host : host), here = nowItem?.ids.length && !pastOK();
      const now = here ? board.mine?.host === who ? board.mine : null : null, was = now?.lineup; if (now) now.lineup = nowItem.ids;
      const d = await act({act:'schedule', items}, false); if (!d) { if (now) now.lineup = was; return d; }
      if (nowItem?.ids.length && !await act({act:'lineup', ids:nowItem.ids, host: who, at}, false)) all = false;
      return d;
    });
    if (!d) { schText = text; if (!document.querySelector('.hc-modal')) schModal(); return; } // 沒匯進去：視窗再打開，貼的字還在
    toast('已匯入 ' + d.count + ' 個時段' + (!nowItem ? '，到時候麥序會先排好' : all ? '，這小時的麥序已經換好' : '，但這小時的麥序沒換到，請再按一次「選主播」'));
    return;
  }
  if (q('[data-ask-new]')) {
    const name = (prompt('新人的名字？（會用微信通知總裁）', picker?.q || '') || '').trim();
    if (name) { toast('正在通知總裁…'); if (await act({act:'askNew', name}, false)) toast('已通知總裁：' + name); }
    return;
  }
  if ((el = q('[data-add-ext]'))) { const name = el.dataset.addExt, t0 = el.textContent; busyBtn(el, '加入中…'); const d = addExt(await act({act:'addExt', name}, false), name); if (!d && el.isConnected) { el.disabled = false; el.textContent = t0; } if (d && picker) { picker.q = ''; if (!picker.chosen.includes(d.id)) picker.chosen.push(d.id); render(); } return; }
  if ((el = q('[data-full-step]'))) return setFull(fullNow() + Number(el.dataset.fullStep));
  if ((el = q('[data-task-step]'))) { const tasks = {...(board.mine?.tasks || {})}; tasks[el.dataset.taskStep] = String(Math.max(0, (Number(tasks[el.dataset.taskStep]) || 0) + Number(el.dataset.d))); return setTasks(tasks); }
  if ((el = q('[data-rev-again]'))) { const hour = el.dataset.revAgain, x = revLeft(hour, view()); if (x) revSave(hour, x.v, view()).then(good => toast(hh(Date.parse(hour)) + ':00 的收益' + (good ? '存好了' : '還是沒存到，等一下再試'))); return; }
  if (q('[data-rev-more]')) { showRev = !showRev; return render(); }
  if (q('[data-ck-merge]')) { ckMerge = !ckMerge; store.set('ck-merge', ckMerge); toast(ckMerge ? '已合併成一張打卡表' : '已分段打卡，點上面的時段切換'); return render(); }
  if ((el = q('[data-ck-seg]'))) { ckSeg = Number(el.dataset.ckSeg); return render(); }
  if ((el = q('[data-hour]'))) { document.querySelector('.hc-modal')?.remove(); if (el.dataset.newfile) setTimeout(() => notice('🆕', '新的一檔開始了', '請<b>匯入班表</b>或手動調整麥序人員，並確認跟實際一致。'), 300); return go(null); }
  if ((el = q('[data-tab]'))) { tab = el.dataset.tab; store.set('tab', tab); render(); if (tab === 'event' || tab === 'checkin') ev.open(); if (tab === 'show') show.open(); return; }
  if (q('[data-copy="checkin"]') && warm) return toast(fails ? '連線不穩，打卡表還沒更新到，等一下再複製' : '打卡表還在更新，馬上就能複製'); // 不會複製到舊的
  if (q('[data-copy="pad"]') && (board?.noPad || warm && watching())) return toast('這位主持的記事本還在更新，馬上就能複製');
  if ((el = q('[data-copy]'))) return copy(el.dataset.copy === 'show' ? show.text() : el.dataset.copy === 'event' ? ev.text() : el.dataset.copy === 'ho' ? ($('hc-ho')?.value ?? '') : el.dataset.copy === 'memo' ? memo.text() : el.dataset.copy === 'pad' ? ($('hc-pad')?.value ?? padValue()) : ($('hc-checkin')?.value ?? checkinText()));
  if (q('[data-checkin-reset]')) { clearTimeout(ckTimer); ckBox = null; board.mine.checkinOverride = null; render(); return act({act:'checkin', value:null}, false); }
  if (q('[data-undo]')) { if (!padUndo.length) return toast('沒有上一步了'); padRedo.push(padValue()); return setPad(padUndo.pop()); }
  if (q('[data-redo]')) { if (!padRedo.length) return toast('沒有下一步了'); padUndo.push(padValue()); return setPad(padRedo.pop()); }
  if (q('[data-history]')) { showHistory = !showHistory; return render(); }
  if ((el = q('[data-restore]'))) { const v = (board.mine.history || []).find(x => x.at === el.dataset.restore); if (v && confirm('還原到這個版本？現在的內容會存成一個歷史版本。')) { padUndo.push(padValue()); setPad(v.text); showHistory = false; render(); } return; }
  if ((el = q('[data-out-on],[data-out-add]'))) {
    const on = el.dataset.outOn, id = on || el.dataset.outAdd, ids = [...new Set([...(on ? lineup() : board.mine.unassigned || []), id])];
    if (await setIds(on ? 'lineup' : 'unassigned', ids)) toast('已把「' + nameOf(id) + '」' + (on ? '加到麥序' + (ids.length > 6 ? '，現在有 ' + ids.length + ' 位' : '') : '加進未排檔'));
    return;
  }
  if ((el = q('[data-out-hush],[data-out-no]'))) { const id = el.dataset.outHush || el.dataset.outNo, t = talkOf(id).findLast(x => x.from === 'singer'); if (t) { store.set('out-say', {...store.get('out-say', null), [id]: t.id}); if (sayRow === id) { sayRow = ''; sayRef = ''; } } if (el.dataset.outHush) return render(); }
  if ((el = q('[data-out-no]'))) { const s = autoOf(el.dataset.outNo); if (s) store.set('out-no', {hr: curH() + view(), n: {...outSeen(), [s.id]: Number(s.live) || 0}}); return render(); }
  if (q('[data-un-toggle]')) { showUn = !showUn; store.set('show-un', showUn); return render(); }
  if (q('[data-more-toggle]')) { showMore = !showMore; return render(); }
  if (q('[data-tpl-edit]')) return tplModal();
  if (q('[data-tpl-use]')) {
    const tpl = board.mine?.template || DEFAULT_TPL;
    if (padValue().trim() && padValue() !== tpl && !confirm('記事本裡已經有內容，確定要清空、換成「我的麥序」嗎？\n（按錯的話，按 ↶ 上一步就能救回來）')) return;
    padUndo.push(padValue()); setPad(tpl); toast('已換成我的麥序，直接改就好，會自動儲存'); return;
  }
  if (q('[data-tpl-save]')) {
    const v = $('hc-tpl').value;
    document.querySelector('.hc-modal')?.remove();
    if (await put({act:'template', value:v}, b => { const m = b.mine, a = m.template; m.template = v; return () => { if (m.template === v) m.template = a; }; }, '模板沒存到，請再按一次「儲存模板」')) toast('模板已儲存');
    else if (!document.querySelector('.hc-modal')) tplModal(v); // 沒存到：視窗再打開，剛剛改的字還在
    return;
  }
  if (q('[data-tpl-fromnow]')) { $('hc-tpl').value = padValue(); return; }
  // 1.2-SHARE.109 不是我填（例如怕怕只是在看別人的檔）：只關掉這台這一檔的視窗，什麼都不寫；真正的主持那邊照樣跳、照樣填
  if ((el = q('[data-rev-skip]'))) {
    const sv = document.querySelector('.hc-modal [data-rev-save]'); if (sv) revPut(revKey(sv.dataset.revSave, sv.dataset.revHost || view())); // 剛剛沒存到、後來發現不是自己填：那個數字也不留
    document.querySelector('.hc-modal')?.remove();
    if (selHour === Date.parse(el.dataset.revSkip) && !frozen) go(null);
    return;
  }
  if ((el = q('[data-rev-save]'))) {
    const inp = $('hc-rev'), v = inp.value.trim(), had = inp.dataset.revHad || '', hr = Date.parse(el.dataset.revSave), box = inp.closest('.hc-modal');
    const say = t => { let p = box.querySelector('.rv-msg'); if (!p) { p = document.createElement('p'); p.className = 'rv-msg'; p.setAttribute('role', 'alert'); inp.after(p); } p.textContent = t; };
    if (v && !revNum(v)) { say('請填數字，例如 100'); return inp.focus(); }
    // 已經填過的數字不會被空白蓋掉；沒改就不用再存一次
    if (v && v !== had) {
      const label = el.textContent; el.disabled = true; el.textContent = '存檔中…'; inp.readOnly = true; box.querySelector('.rv-msg')?.remove();
      const good = await revSave(el.dataset.revSave, v, el.dataset.revHost || view());
      if (!box.isConnected) return toast(hh(hr) + ':00 的收益' + (good ? '存好了' : '沒存到，' + v + ' 先留在打卡表，再存一次就好')); // 等的時候把視窗關掉了
      if (!good) { el.disabled = false; el.textContent = '再存一次'; inp.readOnly = false; say('沒存到，數字還在這裡，再按一次就好'); return; }
      el.textContent = label;
    }
    box.remove();
    // 存好了：問要換到新的一檔，還是先留在上一檔（打卡表可能還沒寫完）
    if (selHour === hr && !frozen) modal('<div class="big">✅</div><b>收益存好了</b><p>要直接換到新的一檔，還是先留在 ' + hh(hr) + ':00 這檔的畫面？</p>' +
      '<div class="row2"><button type="button" class="hc-b g" data-close>留在 ' + hh(hr) + ':00</button><button type="button" class="hc-b" data-hour="now" data-newfile="1">換到新檔</button></div>');
    return;
  }
  if (q('[data-close]')) document.querySelector('.hc-modal')?.remove();
});
let schText = '';
const schPeople = () => [...(board?.streamers || []).map(x => ({id:x.id, name:x.name})), ...extOnly().map(x => ({id:x.id, name:x.name}))];
let schStart = null;
let schDay = null, schDayGuess; // 好幾天一起貼但沒框到日期列：第一欄是哪一天（null＝自動判斷）
const schFull = () => (board?.scheduleFull || []).includes(host) && (host !== '怕怕' || papaOk());
// 沒寫時段時：拿貼上的內容去跟預排班表比，自己抓最像的開始時間；都對不上就回 null（要問主持）
const SCH_HOURS = [19,20,21,22,23,0]; // 營業時間的開始整點（加班的時段用左上角改時段加）
function schScore(items) {
  let score = 0, hit = 0, have = 0;
  for (const x of items) {
    const old = (board?.schedule || {})[String(Date.parse(x.hour))];
    if (!old) continue;
    have++;
    const a = new Set(x.ids), b = new Set(old.lineup), inter = [...a].filter(v => b.has(v)).length, uni = new Set([...a, ...b]).size || 1;
    const s1 = inter / uni + (x.host && old.host === x.host ? 0.5 : 0);
    score += s1; if (s1 >= 0.5) hit++;
  }
  return {score, hit, have};
}
let schGuess = null;   // {h, sure}
function schAutoStart() {
  let best = null;
  for (const h0 of SCH_HOURS) {
    const r = parseSchedule(schText, schPeople(), Date.now(), {startHour: h0, hosts: board?.hosts || []});
    if (!r.noTime) return null;
    const {score, hit, have} = schScore(r.items);
    if (!best || score > best.score) best = {h: h0, score, hit, have};
  }
  return best && best.hit >= 1 && best.hit >= Math.ceil(best.have / 2) ? {h: best.h, sure: true} : {h: null, sure: false};
}
// 好幾天一起貼、沒有日期列：拿前一天／今晚／明天去跟預排班表比，最像的當第一欄；都對不上就用今晚
function schAutoDay(st) {
  const r0 = parseSchedule(schText, schPeople(), Date.now(), {startHour: st, hosts: board?.hosts || []});
  if (!r0.multi) return null;
  let best = null;
  for (const k of [-1, 0, 1]) {
    const d = new Date(Date.parse(r0.shiftDay + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
    const {score, hit} = schScore(parseSchedule(schText, schPeople(), Date.now(), {startHour: st, hosts: board?.hosts || [], startDay: d}).items);
    if (hit >= 1 && (!best || score > best.score)) best = {d, score};
  }
  return best?.d ?? null;
}
const schParse = () => {
  if (!schText.trim()) return {items:[], unknown:[]};
  if (schStart == null && !schGuess) schGuess = schAutoStart();
  const st = schStart ?? schGuess?.h ?? new Date(hourOf(Date.now()) + TZ).getUTCHours();
  if (schDay == null && schDayGuess === undefined) schDayGuess = schAutoDay(st);
  const r = parseSchedule(schText, schPeople(), Date.now(), {startHour: st, hosts: board?.hosts || [], startDay: schDay ?? schDayGuess ?? null});
  r.needStart = r.noTime && schStart == null && !schGuess?.sure;
  for (const x of r.items || []) {
    x.off = !bizHour(Date.parse(x.hour)); // 營業時間外（01:00 以後、沒加班）不收
    x.mine = !x.off && (schFull() || x.host === host);
    const old = (board?.schedule || {})[String(Date.parse(x.hour))];
    if (old) {
      x.added = x.ids.filter(id => !old.lineup.includes(id));
      x.removed = old.lineup.filter(id => !x.ids.includes(id));
      x.hostChanged = old.host && old.host !== x.host ? old.host : '';
      x.same = !x.added.length && !x.removed.length && !x.hostChanged;
    }
  }
  r.apply = r.needStart ? [] : (r.items || []).filter(x => x.mine);
  return r;
};
const WD = ['日','一','二','三','四','五','六'];
const SCH_HOW = '<ol class="sch-how">' +
  '<li>打開班表（Excel 或騰訊文檔）。</li>' +
  '<li>從左上角「當週」那格，按住拖到右下角最後一格，把<b>日期那列＋最左邊時段那欄＋整週</b>全部框起來。</li>' +
  '<li>複製：電腦按 <kbd>Ctrl</kbd>+<kbd>C</kbd>（Mac 是 <kbd>⌘</kbd>+<kbd>C</kbd>）；手機長按選取範圍 →「複製」。</li>' +
  '<li>回到這裡點下面的框，貼上：<kbd>Ctrl</kbd>+<kbd>V</kbd>（Mac <kbd>⌘</kbd>+<kbd>V</kbd>）；手機長按 →「貼上」。</li>' +
  '<li>看下面的預覽沒問題，按「套用」。</li></ol>' +
  '<p class="hc-muted">貼過來看起來歪歪的是正常的，系統是一格一格讀的。不要截圖，要複製格子本身。只框幾天的格子（沒框日期列）也可以，系統會問第一欄是哪一天。</p>';
function schPreview() {
  const r = schParse();
  if (!schText.trim()) return SCH_HOW;
  if (r.error) return '<p class="sch-err">' + h(r.error) + '</p>' + SCH_HOW;
  let last = '', out = '';
  for (const x of r.items) {
    if (x.date !== last) { last = x.date; const wd = WD[new Date(Date.parse(x.hour) + TZ - (x.h < 6 ? 864e5 : 0)).getUTCDay()]; out += '<h4>' + (r.needStart ? '時段待確認' : h(x.date) + '（' + wd + '）') + '</h4>'; }
    const diff = x.off ? '<i>不在營業時間，略過</i>' : !x.mine ? '<i>不是妳的班，略過</i>' : x.same ? '<span class="sch-ok">✓ 跟班表一樣</span>' : x.added || x.removed ?
      '<span class="sch-diff">' + (x.hostChanged ? '主持原本是' + h(x.hostChanged) + ' ' : '') + x.added.map(id => '<ins>＋' + h(nameOf(id)) + '</ins>').join('') + x.removed.map(id => '<del>－' + h(nameOf(id)) + '</del>').join('') + '</span>' : '';
    out += '<p' + (x.mine ? '' : ' class="off"') + '><b>' + (r.needStart ? '?' : String(x.h).padStart(2, '0')) + '</b><span class="sch-host">' + (x.host ? '主持 ' + h(x.host) : '<i>沒排主持</i>') + '</span>' +
      x.ids.map(id => h(nameOf(id))).join('、') + (x.miss.length ? ' <em>' + x.miss.map(h).join('、') + '</em>' : '') + (diff ? '<br>' + diff : '') + '</p>';
  }
  const cur = schStart ?? schGuess?.h;
  const startSel = r.noTime ? '<div class="sch-start' + (r.needStart ? ' ask' : '') + '">' +
    (r.needStart ? '⚠️ 對不到預排班表，妳是幾點開始主持？' : schStart == null ? '照預排班表判斷，妳是從' : '從') +
    ' <select id="hc-sch-start">' + (r.needStart ? '<option value="">選時間</option>' : '') +
    SCH_HOURS.map(v => '<option value="' + v + '"' + (v === cur && !r.needStart ? ' selected' : '') + '>' + String(v).padStart(2, '0') + ':00</option>').join('') +
    '</select>' + (r.needStart ? '' : ' 開始（不對可以改）') + '</div>' : '';
  // 沒框到日期列卻貼了好幾天：問第一欄是哪一天（先自動判斷）
  const daySel = r.multi ? '<div class="sch-start">沒框到日期那一列，第一欄是 <select id="hc-sch-day">' +
    Array.from({length: 11}, (_, i) => {
      const t = Date.parse(r.shiftDay + 'T00:00:00Z') + (i - 3) * 864e5, v = new Date(t).toISOString().slice(0, 10), d = new Date(t);
      return '<option value="' + v + '"' + (v === r.firstDay ? ' selected' : '') + '>' + (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '（' + WD[d.getUTCDay()] + '）</option>';
    }).join('') + '</select>（不對可以改）</div>' : '';
  return startSel + daySel + (r.unknown.length ? '<div class="sch-warn">名單裡找不到：<em>' + r.unknown.map(h).join('、') + '</em><button type="button" class="hc-link" data-sch-add>全部加進其他主播</button><button type="button" class="hc-link" data-ask-new>通知總裁</button></div>' : '') +
    '<div class="sch-list">' + out + '</div>';
}
function schModal() {
  const n = schParse().apply?.length || 0;
  modal('<div class="big">📋</div><b>' + (schFull() ? '匯入班表（整週）' : '匯入我的班') + '</b><p class="hc-muted">' + (schFull() ? '可以貼整週。' : '貼妳自己當班那幾格就好，會跟班表核對哪裡不一樣。') + '只是預排，隨時還能手動改。</p>' +
    '<textarea id="hc-sch" class="pad" placeholder="在這裡貼上班表">' + h(schText) + '</textarea>' +
    '<div id="hc-sch-pv">' + schPreview() + '</div>' +
    '<div class="row2"><button type="button" class="hc-b g" data-close>取消</button><button type="button" class="hc-b" data-sch-apply' + (n ? '' : ' disabled') + '>套用 ' + n + ' 個時段</button></div>');
  document.querySelector('.hc-modal .box').classList.add('wide');
}
document.addEventListener('input', e => {
  if (e.target.id === 'hc-sch') {
    schText = e.target.value; schGuess = null; schDayGuess = undefined;
    $('hc-sch-pv').innerHTML = schPreview();
    const n = schParse().apply?.length || 0, b = document.querySelector('[data-sch-apply]');
    if (b) { b.disabled = !n; b.textContent = '套用 ' + n + ' 個時段'; }
    return;
  }
  const t = e.target;
  if (t.id === 'hc-pad') padInput(t.value);
  if (t.id === 'hc-memo') memo.input(t.value);
  if (t.id === 'hc-q' && picker) { picker.q = t.value; const pos = t.selectionStart; render(); const qi = $('hc-q'); qi.focus(); qi.setSelectionRange(pos, pos); }
  if (t.closest?.('.pick-list') && t.type === 'checkbox' && picker) { picker.chosen = t.checked ? [...new Set([...picker.chosen, t.value])] : picker.chosen.filter(x => x !== t.value); }
  if (t.id === 'hc-ho') {
    hoLocal = t.value; hoDirty = true; const sv = $('hc-ho-saved'); if (sv) sv.textContent = '儲存中…';
    clearTimeout(hoTimer); hoTimer = setTimeout(async () => { const v = hoLocal; const d = await act({act:'handover', value:v}, false); if (d) { hoDirty = false; board.handover = {text:v, at:d.updatedAt, by:host, tag:d.tag || null}; if (hoLocal === v) hoLocal = null; const sv2 = $('hc-ho-saved'); if (sv2) sv2.innerHTML = hm(Date.parse(d.updatedAt)) + byTag(host, d.tag) + ' 已儲存'; } }, 1000);
  }
  if (t.id === 'hc-checkin') { ckMark(); ckBox = t; clearTimeout(ckTimer); ckTimer = setTimeout(ckSave, 1200); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'hc-sch-day') { schDay = e.target.value || null; $('hc-sch-pv').innerHTML = schPreview(); const n = schParse().apply?.length || 0, b = document.querySelector('[data-sch-apply]'); if (b) { b.disabled = !n; b.textContent = '套用 ' + n + ' 個時段'; } return; }
  if (e.target.id === 'hc-sch-start') { schStart = e.target.value === '' ? null : Number(e.target.value); $('hc-sch-pv').innerHTML = schPreview(); const n = schParse().apply?.length || 0, b = document.querySelector('[data-sch-apply]'); if (b) { b.disabled = !n; b.textContent = '套用 ' + n + ' 個時段'; } return; }
  const t = e.target;
  if (t.dataset.preFill) { const v = {[t.dataset.k]: clean(t.value)}; return put({act:'preFill', id:t.dataset.preFill, ...v, was:{[t.dataset.k]:t.dataset.was}, soft:1}, preFill(t.dataset.preFill, v)).then(preNote); }
  if (t.dataset.note) { const id = t.dataset.note, v = t.value; put({act:'note', subject:id, value:v, soft:1}, b => { const m = hourObj(b, id), a = m.note; m.note = v; return () => { if (m.note === v) m.note = a; }; }, '備注沒存到，請再打一次'); }
  if (t.dataset.task) setTasks({...(board.mine?.tasks || {}), [t.dataset.task]:t.value});
  if (t.dataset.rev) { const hr = hh(Date.parse(t.dataset.rev)); if (t.value.trim() && !revNum(t.value)) return toast('收益請填數字，例如 100'); revSave(t.dataset.rev, t.value.trim(), view()).then(good => { if (!good) toast(hr + ':00 的收益沒存到，數字還留著，請再存一次'); }); }
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if (t.id === 'hc-new-host' && e.key === 'Enter') document.querySelector('[data-new-host]')?.click();
  if ((e.key === 'Enter' || e.key === ' ') && t.matches?.('[data-row],[data-pull]')) { e.preventDefault(); t.click(); }
  if (t.id === 'hc-memo-nm' && e.key === 'Enter' && !e.isComposing) return void memo.rename();
  if (t.id === 'hc-memo' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); document.querySelector(e.shiftKey ? '[data-memo-redo]' : '[data-memo-undo]')?.click(); }
  if (t.id === 'hc-pad' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); document.querySelector(e.shiftKey ? '[data-redo]' : '[data-undo]')?.click(); }
});
addEventListener('pagehide', () => { if (ckBox) ckSave(); if (padDirty) savePad(); memo.leave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) memo.leave(); });

// ---------- 開始 ----------
function tick() { $('hp-clock').textContent = new Date().toTimeString().slice(0, 5); hourTick(); leaveOld(); timedNotice(); checkSwap(); paintGate(); soundHint(); }

// ---------- 提醒：12.28-SHARE.106 怕怕：拿掉要按「知道了」的大彈窗，改成正中間的果凍小框（看 5 秒自己消失），聲音、推播、分頁閃爍照舊 ----------
const noticed = new Set();
function notice(icon, title, body, until = Infinity) {
  if (Date.now() >= until) return; // 放在後面時過了時間的不補跳
  alerts.popup(icon + ' ' + title, String(body).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ''));
}
// 營業中（18:50 開始）：每小時 05 分、55 分各提醒一次
function timedNotice() {
  if (!board || frozenInfo || !host) return;
  const d = new Date(), mi = d.getMinutes(), key = hourOf(Date.now()) + '@';
  if (mi >= 5 && mi < 15 && !noticed.has(key + 5)) { noticed.add(key + 5); notice('⏰', '05 分囉，請確認人員', '麥序的人都到齊了嗎？<br>沒到的請在群組 <b>@麥序取消</b>。', hourOf(Date.now()) + 15 * 60e3); }
  if (mi >= 55 && !noticed.has(key + 55)) { noticed.add(key + 55); notice('⏳', '倒數 10 分鐘換檔！', '請確認這檔還沒完成的內容或任務，並<b>標記下一檔歌手進場</b>。<br>要換主持的話，記得到「<b>交接處</b>」寫交接內容。', hourOf(Date.now()) + HOUR); }
}
// 放在後面（12.27）：視窗被蓋住或切到別的分頁時，Chrome 會把計時器變慢、甚至整頁凍住，看板就停在舊的。
// 看不見的時候抓了也是白抓，所以只留 3 分鐘一次（「目前誰在看」還認得這台），重點是切回來那一刻馬上抓最新的，見 wake
let bubblePaused = false, beatAt = 0;
function beat() {
  const n = Date.now(); if (n - beatAt < 4e3) return; beatAt = n;
  tick(); idleRest();
  if (bubblePaused) return;
  ev.tick();
  if (busyReq && n - reqAt > 15e3) dropReq();
  if (slowed && !document.hidden) { slowed = false; nextAt = 0; } // 保險：看得到了就恢復 15 秒
  if ((!picker || document.hidden) && n >= nextAt) load(); // 選主播時先不更新；提醒視窗開著照樣更新
}
// 回到看板：馬上抓最新的，不等下一輪（打烊後最多一分鐘問一次）
function wake() {
  if (document.hidden || bubblePaused) return;
  memo.wake(); tick(); backAt = Date.now(); const rested = resting; resting = false;
  const since = Date.now() - gotAt;
  if (!board || frozenInfo) { if (since > 60e3) refreshNow(true); } // 打烊後：看看有沒有人按了加班
  else if (rested || since > 3e3) refreshNow();
}

tick();
if (!/^[A-Za-z0-9-]{2,64}$/.test(share)) { $('hp-main').innerHTML = '<p class="host-err">網址不完整，請向主播要完整的主持看板網址</p>'; setInterval(tick, 10000); }
else {
  load(true); memo.resume();
  // 12.28 一打開就準備好收推播的小幫手（不用等按 🔔），推播到了才能叫看板響、浮窗列出來
  if (!EMBED && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sm/host/sw.js', {scope: '/sm/host/'}).catch(() => {});
  // 12.28-SHARE.103 看板的推播程式也要自己換新版：每 3 分鐘、切回來時問一次（以前要等重新打開才換，舊版會悄悄不跳）
  if (!EMBED && 'serviceWorker' in navigator) {
    const swUp = () => navigator.serviceWorker.getRegistration('/sm/host/').then(r => r?.update()).catch(() => {});
    setInterval(swUp, 180e3); document.addEventListener('visibilitychange', swUp);
  }
  // 營業中每 15 秒（放在後面 3 分鐘，切回來馬上抓）；休息中完全不連線（開門時才醒來）；選主播時暫停
  setInterval(beat, 5000);
  document.addEventListener('visibilitychange', wake); document.addEventListener('resume', wake);
  ['pageshow', 'focus', 'online'].forEach(k => addEventListener(k, wake));
}

// 12.28 推播到了（看板開著或放在後面）：馬上抓最新的，看板自己響聲音、浮窗多一則
try { navigator.serviceWorker?.addEventListener('message', e => {
  const d = e.data; if (d?.type !== 'papa-host-push') return;
  const reply = played => { try { e.ports?.[0]?.postMessage({played}); } catch {} }; // 跟推播說這台已經響了，系統通知就不出聲
  // 氣泡裡：外面的 PA Party 也收到同一則，由它響；這裡只更新畫面
  if (EMBED || bubblePaused) { if (!bubblePaused) refreshNow(true); reply(false); return; }
  // 12.28-SHARE.105 沒在用（背景、或視窗沒在前面被點著）也算背景
  // 12.28-SHARE.104 看板在背景：不自己響、跟推播說沒響，系統推播就帶聲音（背景的聲音常常出不來）
  const away = document.hidden || (typeof document.hasFocus === 'function' && !document.hasFocus());
  // 1.1-PRE.10 歌手傳話：每一句自己算一件事，跟看板自己抓到的是同一句就不再響
  if (d.say) { alerts.sayPush({id: d.say, title: d.title + '：' + d.body, tag: 'talk:' + d.sid + ':' + d.say, open: d.sid === sayRow && !document.hidden}, away).then(reply, () => reply(false)); refreshNow(true); return; }
  alerts.fromPush(d.kind, d.title, d.body, d.id, d.name || '', away).then(reply, () => reply(false));
  refreshNow(true);
}); } catch {}
// 12.28 按數字、按鈕：短短一聲，讓主持知道有按到（自己輸入的不跳通知）
// 12.28-SHARE.98 怕怕挑的：一般點擊、加（＋、點數字 +1）、減（−）、長按（長按數字 −1）各一種聲音
const keyKind = b => {
  const d = b.dataset || {}, t = (b.textContent || '').trim();
  if (d.tap != null || d.d === '1' || d.fullStep === '1' || /^[＋+]/.test(t) || /\+1$/.test(t)) return 'plus';
  if (d.d === '-1' || d.fullStep === '-1' || /^[−－-]/.test(t) || /[−－-]1$/.test(t)) return 'minus';
  return 'tap';
};
document.addEventListener('click', e => {
  const b = e.target.closest?.('button,[role=button],.hc-b,input[type=checkbox]');
  if (!b || b.closest('.ha-box') || b.disabled) return;
  if (Date.now() - longAt < 900) return; // 剛長按過（已經響長按的聲音）
  if (warm && mayEdit() && !b.closest(FREE)) return; // 這檔還在更新、按了不算的：不響，才不會以為按到了
  alerts.key(keyKind(b));
}, true);
// 氣泡關起來時暫停連線，打開時馬上抓最新的
document.addEventListener('input', e => { const d = e.target.dataset; if (d?.sayIn) draft.set(draftKey(), e.target.value); else if (d?.fill) draft.set(sayRef + '|' + d.fill, e.target.value); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.dataset?.fill) return void fillGo(sayRef); if (e.key === 'Enter' && !e.isComposing && e.target.dataset?.sayIn) { const i = e.target, t = i.value; i.value = ''; say(i.dataset.sayIn, t); } });
addEventListener('message', e => { if (e.source === parent && e.data?.type === 'papa-host-pause') { bubblePaused = !!e.data.on; if (bubblePaused) { live.to(''); alerts.reset(); } else refreshNow(); } }); // 收著時 PA Party 自己的通知已經響過，打開時不再補響
// 氣泡上方的「改時段」：PA Party 叫看板打開改時段視窗
addEventListener('message', e => { if (e.source === parent && e.data?.type === 'papa-host-shift' && board) shiftModal(); });

// 記事本下方拉把：按住往下拉＝拉大，記住高度
document.addEventListener('pointerdown', e => {
  const g = e.target.closest?.('[data-pad-grip]'); if (!g) return;
  const id = g.dataset.padGrip, ta = $(id); if (!ta) return;
  e.preventDefault(); const y0 = e.clientY, h0 = ta.offsetHeight;
  const mv = ev => { padHs[id] = Math.max(90, Math.min(900, h0 + ev.clientY - y0)); ta.style.height = padHs[id] + 'px'; };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); try { localStorage.setItem('papa-host-padhs', JSON.stringify(padHs)); } catch {} };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
});

// ---------- 最下面「目前誰在看」（只有怕怕看得到）----------
// 不另外開連線：大家的看板本來就每 15 秒更新，伺服器順便記（每台每分鐘一次）；只有怕怕這台每分鐘多抓一次這份小清單
const ACT_TXT = {open:'打開看板', pad:'改記事本', lineup:'調麥序', unassigned:'改未排檔', pull:'提歌', live:'現點', gold:'金牌', goldAnswer:'回覆金牌', busy:'改忙碌', note:'寫備注', shortcuts:'改快捷', tasks:'改任務', fullMic:'改全麥', checkin:'改打卡表', template:'改模板', handover:'寫交接處', event:'活動登記', revenue:'填收益', schedule:'匯入班表', swapHost:'接班', addHost:'新增主持', addExt:'新增主播', askNew:'找新人'};
const SEEN_TAG = {login:['本人・PA Party 登入','ok'], usual:['本人・常用裝置','ok'], new:['新裝置','warn'], papa_as:['怕怕的裝置','warn'], unknown:['沒選身分','']};
let seenAt = 0, seenData = null;
const ago = t => { const m = Math.round((Date.now() - Date.parse(t)) / 60e3); return m <= 0 ? '剛剛' : m + ' 分鐘前'; };
const actLine = p => p.act ? (ACT_TXT[p.act] || p.act) + (p.subject && ['pull','live','gold','goldAnswer','busy','note'].includes(p.act) ? '・' + nameOf(p.subject) : p.subject && ['addHost','addExt','askNew','event'].includes(p.act) ? '・' + p.subject : '') + ' ' + hm(Date.parse(p.actAt)) : '還沒操作';
function seenHtml(d) {
  const ps = d.people || [];
  return '<div class="hp-seen-hd"><b>👀 目前誰在看</b><span>' + ps.length + ' 台・每分鐘更新</span><button type="button" class="hc-link" data-seen-log>修改紀錄</button></div>' +
    (ps.length ? ps.map(p => { const [tt, tone] = SEEN_TAG[p.tag] || ['', '']; return '<div class="hp-seen-r"><div><b>' + h(p.name || '（還沒選名字）') + '</b>' + (tt ? '<i class="tg' + (tone ? ' tg-' + tone : '') + '">' + tt + '</i>' : '') + (p.me ? '<i class="tg">這台</i>' : '') + '</div><div class="sub">' + h(p.label) + '</div><div class="sub">最後：' + h(actLine(p)) + '・' + ago(p.at) + '在線</div></div>'; }).join('')
      : '<p class="hc-muted">現在沒有人開著看板</p>');
}
function seenBox() {
  let el = document.querySelector('.hp-seen');
  if (!el) { el = document.createElement('section'); el.className = 'hp-seen'; const foot = document.querySelector('.hp-foot'); if (foot) foot.after(el); else document.querySelector('.hp-wrap')?.append(el); }
  return el;
}
async function loadSeen(force) {
  if (tkName() !== '怕怕' || !share || demo) return;
  if (!force && (document.hidden || bubblePaused || resting || !board || frozenInfo || Date.now() - seenAt < 55e3)) return;
  seenAt = Date.now();
  try { seenData = await post({op:'who'}); seenBox().innerHTML = seenHtml(seenData); }
  catch (err) { if (/只有怕怕/.test(err.message)) { TK = ''; document.querySelector('.hp-seen')?.remove(); } }
}
function seenLog(list) {
  const rows = list.map(e => '<p><span>' + hm(Date.parse(e.at)) + (e.n > 1 ? '（' + e.n + ' 次）' : '') + '</span><b>' + h(e.by_name || '？') + '</b>' + (e.tag === 'papa' ? '<i class="tg tg-ok">怕怕代改・' + h(e.host) + '</i>' : SEEN_TAG[e.tag] ? '<i class="tg' + (SEEN_TAG[e.tag][1] ? ' tg-' + SEEN_TAG[e.tag][1] : '') + '">' + SEEN_TAG[e.tag][0] + '</i>' : '') +
    ' ' + h((ACT_TXT[e.act] || e.act) + (e.subject && ['pull','live','gold','goldAnswer','busy','note'].includes(e.act) ? '・' + nameOf(e.subject) : '')) + '<br><small>' + h(e.label || '舊版看板（認不出裝置）') + '</small></p>').join('');
  modal('<b>📝 最近 24 小時修改紀錄</b><div class="hist seen-log">' + (rows || '<p class="hc-muted">還沒有紀錄（新版上線後才開始記）</p>') + '</div><div class="row2"><button type="button" class="hc-b" data-close>關閉</button></div>');
}
document.addEventListener('click', async e => {
  if (!e.target.closest?.('[data-seen-log]')) return;
  try { const d = await post({op:'who', log:true}); seenLog(d.edits || []); } catch (err) { toast(err.message); }
});
// 12.15-SHARE.74「目前誰在看」搬到 PA Party 待播最下面（只有總裁看得到），看板上不再顯示；看板仍照舊記錄誰在看、誰改的。
