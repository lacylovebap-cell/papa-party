// 12.15-WHO.3 PA Party 待播最下面「目前誰在看」：只有總裁帳號看得到。
// 平常收成一行（幾位主持、幾位玩家在看，或最後是誰看的），點了才展開名單；開合會記在這台裝置。
// 資料：主持看板上開著的裝置（看板本來就會更新，伺服器順便記）＋ PA Party 玩家（沿用玩家既有的活動紀錄）。
// 省流量：收起時每 2 分鐘、展開時每分鐘抓一次小資料（約 1–3 KB）；頁面在背景或不在待播就不抓；不用即時訂閱。
// 順暢：內容沒變就不重畫；App 重畫待播時直接帶上一次的內容，不會先空白再跳出來。
const ENDPOINT = 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-board';
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ACT = {open:'打開看板', pad:'改記事本', lineup:'調麥序', unassigned:'改未排檔', pull:'提歌', live:'現點', gold:'金牌', goldAnswer:'回覆金牌', busy:'改忙碌', note:'寫備注', shortcuts:'改快捷', tasks:'改任務', checkin:'改打卡表', template:'改模板', handover:'寫交接處', revenue:'填收益', schedule:'匯入班表', swapHost:'接班', addHost:'新增主持', addExt:'新增主播', askNew:'找新人'};
const TAG = {login:['本人','ok'], usual:['本人・常用裝置','ok'], new:['新裝置','warn'], papa_as:['怕怕的裝置','warn'], papa:['怕怕代改','ok'], unknown:['沒選身分','']};
const PAGE = {home:'首頁', book:'歌本', 'common-book':'共同歌本', center:'玩家中心', gallery:'卡片牆'};
const hm = t => new Date(Date.parse(t) + 8 * 3600e3).toISOString().slice(11, 16);
const ago = t => { const m = Math.round((Date.now() - Date.parse(t)) / 60e3); return m <= 0 ? '剛剛' : m < 60 ? m + ' 分前' : hm(t); };
const tag = k => { const [t, tone] = TAG[k] || ['', '']; return t ? '<i class="wn-tg' + (tone ? ' wn-' + tone : '') + '">' + t + '</i>' : ''; };
// 裝置名稱縮短：「PA Party・Windows 電腦・Chrome #B129」→「Windows・Chrome #B129」
const dev = s => String(s || '').replace(/^PA Party・/, '').replace(' 電腦', '');
const store = {get: (k, d) => { try { const v = localStorage.getItem('papa-who-' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('papa-who-' + k, JSON.stringify(v)); } catch {} }};

export function createWhoNow({document, apikey, token, active, playerName = id => id, roomName = id => id}) {
  let data = null, at = 0, busy = false, err = '', log = null, showLog = false, more = false, open = store.get('open', false), last = '';
  async function call(body) {
    const t = await token(); if (!t) throw Error('請先登入');
    const r = await fetch(ENDPOINT, {method:'POST', headers:{'Content-Type':'application/json', apikey}, body:JSON.stringify({...body, token:t})});
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw Error(d.error || '暫時讀不到');
    return d;
  }
  const box = () => document.getElementById('who-now');
  const row = (name, tg, right, sub, dim) => '<div class="wn-r' + (dim ? ' wn-dim' : '') + '"><div class="wn-l"><b>' + h(name) + '</b>' + tg + '<span class="wn-t">' + right + '</span></div><small>' + sub + '</small></div>';
  function summary() {
    if (err && !data) return '<span class="wn-s">' + h(err) + '</span>';
    if (!data) return '<span class="wn-s">讀取中…</span>';
    const nh = (data.people || []).length, np = (data.players || []).length;
    if (nh || np) return '<span class="wn-s">在看：<b>主持 ' + nh + '</b>・<b>玩家 ' + np + '</b></span>';
    const lh = (data.recentHosts || [])[0], lp = (data.recentPlayers || [])[0];
    const lastOne = [lh && {n: lh.name || '主持', at: lh.at}, lp && {n: playerName(lp.id), at: lp.at}].filter(Boolean).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
    return '<span class="wn-s">現在沒人在看' + (lastOne ? '・最後是 <b>' + h(lastOne.n) + '</b>（' + ago(lastOne.at) + '）' : '') + '</span>';
  }
  function body() {
    if (!data) return '';
    const hosts = data.people || [], ps = data.players || [], rh = data.recentHosts || [], rp = data.recentPlayers || [];
    const hRow = (p, now) => row(p.name || '（沒選身分）', p.noDev ? '<i class="wn-tg">還沒記到裝置</i>' : tag(p.tag), now ? '在線' : ago(p.at),
      p.noDev ? '開過主持看板' : h(dev(p.label)) + (p.act ? '・' + h(ACT[p.act] || p.act) + ' ' + hm(p.actAt) : ''), !now);
    const pRow = p => row(playerName(p.id), '', p.online ? '在線' : ago(p.at), h(roomName(p.room)) + '・' + h(PAGE[p.page] || '頁面'), !p.online);
    const sec = (title, now, rec, empty) => '<div class="wn-sec"><p class="wn-sub">' + title + '</p>' + (now || '') + (rec ? '<p class="wn-sub2">最近看過</p>' + rec : '') + (!now && !rec ? '<p class="wn-muted">' + empty + '</p>' : '') + '</div>';
    const logRows = !showLog ? '' : log == null ? '<p class="wn-muted">讀取中…</p>' : log.length
      ? log.map(e => row(e.by_name || '？', e.tag === 'papa' ? '<i class="wn-tg wn-ok">怕怕代改・' + h(e.host) + '</i>' : tag(e.tag), hm(e.at), h(ACT[e.act] || e.act) + (e.n > 1 ? '（' + e.n + ' 次）' : '') + '・' + h(dev(e.label) || '舊版看板'))).join('')
      : '<p class="wn-muted">最近 24 小時沒有紀錄</p>';
    return '<div class="wn-body">' +
      sec('🎤 主持看板', hosts.map(p => hRow(p, true)).join(''), rh.map(p => hRow(p, false)).join(''), '24 小時內沒有人開過') +
      sec('🎧 玩家', ps.map(pRow).join(''), rp.map(pRow).join(''), '24 小時內沒有登入的玩家來過') +
      (showLog ? '<div class="wn-sec"><p class="wn-sub">✏️ 主持看板・24 小時內修改</p>' + logRows + '</div>' : '') +
      '<div class="wn-ft">' + (rh.length >= 5 || rp.length >= 5 || more ? '<button type="button" class="wn-link" data-who-more>' + (more ? '只看最近 5 筆' : '看更多最近紀錄') + '</button>' : '') +
      '<button type="button" class="wn-link" data-who-log>' + (showLog ? '收起修改紀錄' : '修改紀錄') + '</button></div></div>';
  }
  function html() {
    return '<button type="button" class="wn-bar" data-who-toggle aria-expanded="' + open + '"><span class="wn-ic">👀</span>' + summary() + '<span class="wn-car">' + (open ? '收起 ▴' : '展開 ▾') + '</span></button>' + (open ? body() : '');
  }
  function paint() { const el = box(); if (!el) return; const s = html(); if (s !== last || el.innerHTML === '') { last = s; el.innerHTML = s; } }
  async function load(force) {
    if (!active() || !box()) return;
    paint();
    const gap = open ? 55e3 : 115e3;
    if (busy || (!force && data && (document.hidden || Date.now() - at < gap))) return;
    busy = true; at = Date.now();
    try { data = await call({op:'watchers', ...(more && open ? {more:true} : {})}); err = ''; } catch (e) { err = e.message; } finally { busy = false; }
    paint();
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest?.('[data-who-toggle],[data-who-more],[data-who-log]'); if (!t || !t.closest('#who-now')) return;
    if (t.matches('[data-who-toggle]')) { open = !open; store.set('open', open); if (!open) { more = false; showLog = false; } paint(); return; }
    if (t.matches('[data-who-more]')) { more = !more; load(true); return; }
    showLog = !showLog; paint(); if (!showLog) return;
    try { log = (await call({op:'watchers', log:true})).edits || []; } catch (er) { log = []; err = er.message; }
    paint();
  });
  setInterval(() => load(false), 15e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(false); });
  // App 重畫待播時直接帶上一次的內容（不會先空白）
  return {sync: () => load(false), html: () => active() ? (last || html()) : ''};
}
