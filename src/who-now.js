// 12.15-WHO.2 PA Party 待播最下面「目前誰在看」：只有總裁帳號看得到。
// 主持看板上開著的裝置（看板本來就每 15 秒更新，伺服器順便記）＋ PA Party 玩家（沿用玩家既有的活動紀錄）。
// 這裡每分鐘抓一次小資料（約 1–3 KB），頁面在背景或不在待播就不抓；不用即時訂閱。
// WHO.2：現在沒人時也列「最近看過」（主持看板、玩家各 5 筆），按「看更多」再抓各 30 筆。
const ENDPOINT = 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-board';
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ACT = {open:'打開看板', pad:'改記事本', lineup:'調麥序', unassigned:'改未排檔', pull:'提歌', live:'現點', gold:'金牌', goldAnswer:'回覆金牌', busy:'改忙碌', note:'寫備注', shortcuts:'改快捷', tasks:'改任務', checkin:'改打卡表', template:'改模板', handover:'寫交接處', revenue:'填收益', schedule:'匯入班表', swapHost:'接班', addHost:'新增主持', addExt:'新增主播', askNew:'找新人'};
const TAG = {login:['本人・PA Party 登入','ok'], usual:['本人・常用裝置','ok'], new:['新裝置','warn'], papa_as:['怕怕的裝置','warn'], papa:['怕怕代改','ok'], unknown:['沒選身分','']};
const PAGE = {home:'首頁', book:'歌本', 'common-book':'共同歌本', center:'玩家中心', gallery:'卡片牆'};
const hm = t => new Date(Date.parse(t) + 8 * 3600e3).toISOString().slice(11, 16);
const ago = t => { const m = Math.round((Date.now() - Date.parse(t)) / 60e3); return m <= 0 ? '剛剛' : m < 60 ? m + ' 分鐘前' : hm(t); };
const tag = k => { const [t, tone] = TAG[k] || ['', '']; return t ? '<i class="wn-tg' + (tone ? ' wn-' + tone : '') + '">' + t + '</i>' : ''; };

export function createWhoNow({document, apikey, token, active, playerName = id => id, roomName = id => id}) {
  let data = null, at = 0, busy = false, err = '', log = null, showLog = false, more = false;
  async function call(body) {
    const t = await token(); if (!t) throw Error('請先登入');
    const r = await fetch(ENDPOINT, {method:'POST', headers:{'Content-Type':'application/json', apikey}, body:JSON.stringify({...body, token:t})});
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw Error(d.error || '暫時讀不到');
    return d;
  }
  const box = () => document.getElementById('who-now');
  function html() {
    const hosts = data?.people || [], ps = (data?.players || []).filter(p => p.online), rh = data?.recentHosts || [], rp = data?.recentPlayers || [];
    const hRow = (p, now) => '<div class="wn-r"><div><b>' + h(p.name || '（還沒選名字）') + '</b>' + (p.noDev ? '<i class="wn-tg">還沒記到裝置</i>' : tag(p.tag)) + '</div><small>' + (p.noDev ? '開過主持看板・' + ago(p.at) : h(p.label) + '・' + (p.act ? h(ACT[p.act] || p.act) + ' ' + hm(p.actAt) : '還沒操作') + '・' + (now ? ago(p.at) + '在線' : '最後在看 ' + ago(p.at))) + '</small></div>';
    const hostRows = hosts.map(p => hRow(p, true)).join('');
    const pRow = p => '<div class="wn-r"><div><b>' + h(playerName(p.id)) + '</b>' + (p.online ? '<i class="wn-tg wn-ok">在線</i>' : '') + '</div><small>' + h(roomName(p.room)) + '・' + h(PAGE[p.page] || '頁面') + '・' + (p.online ? ago(p.at) : '最後在看 ' + ago(p.at)) + '</small></div>';
    const recent = (list, row) => list.length ? '<p class="wn-sub wn-sub2">最近看過</p>' + list.map(row).join('') : '';
    const logRows = showLog ? (log == null ? '<p class="wn-muted">讀取中…</p>' : log.length ? log.map(e => '<div class="wn-r"><div><b>' + h(e.by_name || '？') + '</b>' + (e.tag === 'papa' ? '<i class="wn-tg wn-ok">怕怕代改・' + h(e.host) + '</i>' : tag(e.tag)) + '</div><small>' + hm(e.at) + (e.n > 1 ? '（' + e.n + ' 次）' : '') + '・' + h(ACT[e.act] || e.act) + '・' + h(e.label || '舊版看板') + '</small></div>').join('') : '<p class="wn-muted">最近 24 小時沒有紀錄</p>') : '';
    return '<div class="wn-hd"><b>👀 目前誰在看</b><span>每分鐘更新</span><button type="button" class="wn-link" data-who-log>' + (showLog ? '收起修改紀錄' : '主持看板修改紀錄') + '</button></div>' +
      (err ? '<p class="wn-muted">' + h(err) + '</p>' : !data ? '<p class="wn-muted">讀取中…</p>' :
      '<div class="wn-sec"><p class="wn-sub">主持看板・' + hosts.length + ' 台開著</p>' + (hostRows || '<p class="wn-muted">現在沒有人開著主持看板</p>') + recent(rh, p => hRow(p, false)) + '</div>' +
      '<div class="wn-sec"><p class="wn-sub">玩家・' + ps.length + ' 人在線</p>' + (ps.map(pRow).join('') || '<p class="wn-muted">現在沒有登入的玩家在看</p>') + recent(rp, pRow) + '</div>' +
      (rh.length >= 5 || rp.length >= 5 || more ? '<button type="button" class="wn-link wn-more" data-who-more>' + (more ? '收起，只看最近 5 筆' : '看更多最近紀錄（24 小時內）') + '</button>' : '')) +
      (showLog ? '<div class="wn-sec"><p class="wn-sub">主持看板・最近 24 小時修改</p>' + logRows + '</div>' : '');
  }
  function paint() { const el = box(); if (el) el.innerHTML = html(); }
  async function load(force) {
    if (!active() || !box()) return;
    paint();
    if (busy || (!force && data && (document.hidden || Date.now() - at < 55e3))) return;
    busy = true; at = Date.now();
    try { data = await call({op:'watchers', ...(more ? {more:true} : {})}); err = ''; } catch (e) { err = e.message; } finally { busy = false; }
    paint();
  }
  document.addEventListener('click', async e => {
    if (e.target.closest?.('[data-who-more]')) { more = !more; at = 0; load(true); return; }
    if (!e.target.closest?.('[data-who-log]')) return;
    showLog = !showLog; paint(); if (!showLog) return;
    try { log = (await call({op:'watchers', log:true})).edits || []; } catch (er) { log = []; err = er.message; }
    paint();
  });
  setInterval(() => load(false), 10e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(false); });
  return {sync: () => load(false)};
}
