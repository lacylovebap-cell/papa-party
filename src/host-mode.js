// 12.13-HOST.2 主持模式（網頁）：待播「主持」勾選後出現主持氣泡（可拖曳），
// 即時看同廳主播這小時的狀態、提歌、現點、跨檔與通知；可選「當檔主播」只看／只收那幾位。
// 通知只顯示主持開始那個小時起；前一小時收起可展開；更早的不顯示。點框外空白處就收起。
const ENDPOINT = 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-board';
const SEEN_KEY = 'papa-host-seen', POS_KEY = 'papa-host-fab-pos';
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STATUS = {'空閒中':['空閒','free'],'忙碌中':['忙碌','busy'],'準備中':['準備','prep'],'暫停點歌':['暫停','pause']};
const VERB = {pull:'提了',live:'點了',cancel:'取消了',kind:'改了類型',edit:'改了',carry:'跨檔唱完'};
const LIMIT = 2, HOUR = 3600e3, TZ = 8 * HOUR;
const hourOf = ms => { const t = ms + TZ; return t - (t % HOUR) - TZ; };

export function createHostMode({document, apikey, token, active, toast = () => {}}) {
  let fab, panel, board = null, busy = false, timer = 0, lastLoad = 0, seen = 0;
  let picking = false, showEarlier = false, openRow = '', drag = null, moved = false;
  try { seen = Number(localStorage.getItem(SEEN_KEY)) || 0; } catch {}

  async function call(body) {
    const t = await token();
    if (!t) throw Error('請先登入主播後台');
    const r = await fetch(ENDPOINT, {method:'POST', headers:{'Content-Type':'application/json', apikey}, body:JSON.stringify({...body, token:t})});
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw Error(d.error || '主持看板暫時無法讀取');
    return d;
  }

  // ---------- 氣泡：可拖曳，放開後貼齊左右邊，位置記在這台裝置 ----------
  function place(x, y) {
    const w = innerWidth, hh = innerHeight, s = 52;
    x = Math.max(8, Math.min(w - s - 8, x)); y = Math.max(70, Math.min(hh - s - 8, y));
    fab.style.left = x + 'px'; fab.style.top = y + 'px'; fab.style.right = 'auto'; fab.style.bottom = 'auto';
  }
  function snap() {
    const r = fab.getBoundingClientRect(), left = r.left + r.width / 2 < innerWidth / 2;
    place(left ? 12 : innerWidth - 52 - 12, r.top);
    try { localStorage.setItem(POS_KEY, JSON.stringify({left, top: r.top / innerHeight})); } catch {}
  }
  function restorePos() {
    try { const p = JSON.parse(localStorage.getItem(POS_KEY) || 'null'); if (p) place(p.left ? 12 : innerWidth - 64, p.top * innerHeight); } catch {}
  }
  function placePanel() {
    const r = fab.getBoundingClientRect(), w = innerWidth, hh = innerHeight;
    const pw = Math.min(400, w - 20);
    let left = r.left + r.width / 2 < w / 2 ? r.left : r.right - pw;
    left = Math.max(10, Math.min(w - pw - 10, left));
    panel.style.left = left + 'px'; panel.style.right = 'auto'; panel.style.width = pw + 'px';
    if (r.top > hh / 2) { panel.style.top = 'auto'; panel.style.bottom = (hh - r.top + 10) + 'px'; panel.style.maxHeight = Math.max(240, r.top - 80) + 'px'; }
    else { panel.style.bottom = 'auto'; panel.style.top = (r.bottom + 10) + 'px'; panel.style.maxHeight = Math.max(240, hh - r.bottom - 20) + 'px'; }
  }

  function mount() {
    if (fab) return;
    fab = document.createElement('button');
    fab.type = 'button'; fab.className = 'host-fab'; fab.hidden = true;
    fab.setAttribute('aria-label', '主持通知');
    fab.innerHTML = '<span aria-hidden="true">🎙️</span><em hidden></em>';
    fab.addEventListener('pointerdown', e => { const r = fab.getBoundingClientRect(); drag = {dx:e.clientX - r.left, dy:e.clientY - r.top, x:e.clientX, y:e.clientY}; moved = false; try { fab.setPointerCapture(e.pointerId); } catch {} });
    fab.addEventListener('pointermove', e => { if (!drag) return; if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) moved = true; if (moved) { fab.classList.add('dragging'); place(e.clientX - drag.dx, e.clientY - drag.dy); if (!panel.hidden) placePanel(); } });
    fab.addEventListener('pointerup', () => { if (!drag) return; drag = null; fab.classList.remove('dragging'); if (moved) { snap(); if (!panel.hidden) placePanel(); return; } panel.hidden ? open() : close(); });
    fab.addEventListener('pointercancel', () => { drag = null; fab.classList.remove('dragging'); });

    panel = document.createElement('section');
    panel.className = 'host-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', '主持通知');
    panel.addEventListener('click', e => {
      if (e.target.closest('[data-host-close]')) return close();
      if (e.target.closest('[data-host-pick]')) { picking = !picking; return paint(); }
      if (e.target.closest('[data-host-earlier]')) { showEarlier = !showEarlier; return paint(); }
      const row = e.target.closest('[data-host-row]');
      if (row) { openRow = openRow === row.dataset.hostRow ? '' : row.dataset.hostRow; return paint(); }
      if (e.target.closest('[data-host-all]')) { panel.querySelectorAll('[data-host-watch]').forEach(c => { c.checked = true; }); return; }
      if (e.target.closest('[data-host-save]')) return saveWatch();
    });
    panel.addEventListener('keydown', e => { const row = e.target.closest?.('[data-host-row]'); if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); row.click(); } });
    panel.addEventListener('change', e => { const s = e.target.closest('[data-host-end]'); if (s) setEnd(s.value); });
    document.body.append(panel, fab);
    restorePos();
    // 點氣泡框以外的地方就收起
    document.addEventListener('pointerdown', e => {
      if (panel.hidden) return;
      const path = e.composedPath();
      if (path.includes(panel) || path.includes(fab)) return;
      close();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) close(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && board?.hosting) load(true); });
    addEventListener('resize', () => { if (fab.style.left) snap(); if (!panel.hidden) placePanel(); });
  }

  // 待播頁「主持」勾選
  document.addEventListener('change', async e => {
    const box = e.target.closest?.('[data-host-toggle]');
    if (!box) return;
    box.disabled = true;
    try {
      board = {...(board || {}), ...(await call({op:'toggle', on:box.checked}))};
      if (box.checked) { await load(true); open(); toast('已開啟主持，下播時間和當檔主播可在氣泡裡調整'); }
      else { close(); toast('已關閉主持'); }
      sync();
    } catch (err) { box.checked = !box.checked; toast(err.message); }
    finally { box.disabled = false; }
  });

  async function setEnd(value) {
    const [hh, mm] = value.split(':').map(Number);
    const now = new Date(), end = new Date(now);
    end.setHours(hh, mm, 0, 0);
    if (end <= now) end.setDate(end.getDate() + 1);
    try { board = {...board, ...(await call({op:'toggle', on:true, endsAt:end.toISOString()}))}; paint(); toast('主持到 ' + value); }
    catch (err) { toast(err.message); }
  }

  async function saveWatch() {
    const all = (board?.streamers || []).map(s => s.id);
    const ids = [...panel.querySelectorAll('[data-host-watch]:checked')].map(c => c.value);
    if (!ids.length) return toast('至少勾一位主播');
    try {
      board = {...board, ...(await call({op:'watch', ids: ids.length === all.length ? null : ids}))};
      picking = false; paint(); toast(ids.length === all.length ? '看全部主播' : '這小時看 ' + ids.length + ' 位主播');
    } catch (err) { toast(err.message); }
  }

  async function load(force = false) {
    if (busy || (!force && Date.now() - lastLoad < 8000)) return;
    busy = true;
    try { board = await call({op:'board'}); lastLoad = Date.now(); paint(); }
    catch (err) { if (panel && !panel.hidden) panel.querySelector('.host-body')?.insertAdjacentHTML('afterbegin', '<p class="host-err">' + h(err.message) + '</p>'); }
    finally { busy = false; schedule(); }
  }

  function schedule() {
    clearTimeout(timer);
    if (!board?.hosting || !active()) return;
    timer = setTimeout(() => load(true), panel && !panel.hidden ? 10000 : 30000);
  }

  // ---------- 資料切分 ----------
  const watching = id => !board?.watch || board.watch.includes(id);
  function hostHour() { return hourOf(board?.startedAt ? Date.parse(board.startedAt) : Date.now()); }
  function feedParts() {
    const start = hostHour(), floor = start - HOUR;
    const list = (board?.feed || []).filter(f => watching(f.streamerId));
    return {main: list.filter(f => Date.parse(f.at) >= start), earlier: list.filter(f => { const t = Date.parse(f.at); return t >= floor && t < start; })};
  }
  function unread() {
    return feedParts().main.filter(f => Date.parse(f.at) > seen && f.streamerId !== board.me).length;
  }
  function markSeen() {
    const newest = Math.max(0, ...feedParts().main.map(f => Date.parse(f.at)));
    if (newest > seen) { seen = newest; try { localStorage.setItem(SEEN_KEY, String(seen)); } catch {} }
  }

  function endOptions() {
    const cur = board?.endsAt ? new Date(board.endsAt) : null;
    const fmt = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const curTxt = cur ? fmt(cur) : '';
    const opts = new Set(curTxt ? [curTxt] : []);
    // 目前設定的時間（預設＝開始後 3 小時）排第一，其他只給整點
    const base = new Date(); base.setMinutes(0, 0, 0);
    for (let i = 1; i <= 18; i++) opts.add(fmt(new Date(base.getTime() + i * 3600e3)));
    return [...opts].map(v => '<option value="' + v + '"' + (v === curTxt ? ' selected' : '') + '>' + v + ' 下播</option>').join('');
  }

  // 一位主播一行：名字、狀態、提歌圓點（●＝已用）、現點、跨檔
  function streamerRow(s) {
    const [label, cls] = STATUS[s.status] || [s.status || '—', 'pause'];
    const pulled = Math.min(LIMIT, Math.ceil(Number(s.pulled) || 0)), full = pulled >= LIMIT;
    const dots = Array.from({length: LIMIT}, (_, i) => '<i class="' + (i < pulled ? 'on' : '') + '"></i>').join('');
    const isOpen = openRow === s.id;
    const detail = isOpen ? '<div class="host-detail">' + ((s.rows || []).map(r =>
      '<p class="' + (r.gone ? 'gone' : '') + '"><span>' + h(r.t) + '</span>' + h(r.who) + ' <b>' + (r.kind === 'saved' ? '提了' : '點了') + '</b>' + h(r.songs) +
      (r.units > 1 ? '（占' + r.units + '首）' : r.units < 1 ? '（半首）' : '') + (r.carried ? ' 🔀' + h(r.orig || '') + '跨檔' : '') +
      (r.gone ? ' · 已取消' : r.stored ? ' · 已存歌' : r.done ? ' ✅' : '') + '</p>').join('') || '<p class="none">這小時還沒有人點歌</p>') + '</div>' : '';
    return '<div class="host-row' + (s.id === board.me ? ' is-me' : '') + (isOpen ? ' is-open' : '') + '" data-host-row="' + h(s.id) + '" role="button" tabindex="0" aria-expanded="' + isOpen + '"><b>' + h(s.name) + '</b><span class="host-dot ' + cls + '">' + h(label) + '</span>' +
      '<span class="host-pulls' + (full ? ' full' : '') + '" title="提歌 ' + (Number(s.pulled) || 0) + '/' + LIMIT + '">' + dots + '</span>' +
      '<span class="host-live">' + (full ? '已滿' : '可提 ' + (LIMIT - pulled)) + '</span>' +
      '<span class="host-live">現點 ' + (Number(s.live) || 0) + '</span>' + '<span class="host-live">' + (s.carried ? '🔀' + s.carried : '') + '</span><span class="host-caret" aria-hidden="true">▾</span></div>' + detail;
  }

  function feedItem(f, fresh) {
    const isNew = fresh && Date.parse(f.at) > seen && f.streamerId !== board.me;
    const cls = 'host-msg' + (isNew ? ' new' : '') + (f.verb === 'carry' ? ' carry' : '') + (f.verb === 'cancel' ? ' cancel' : '');
    const body = f.verb === 'carry'
      ? '🔀 ' + h(f.who) + ' ' + h(f.songs) + ' ' + h(f.orig || '') + '→' + h(f.t) + ' 唱完'
      : h(f.who) + ' <b>' + (VERB[f.verb] || '') + '</b> ' + (f.verb === 'kind' ? (f.kind === 'saved' ? '→提歌 ' : '→現點 ') : '') + h(f.songs || '');
    return '<li class="' + cls + '"><span class="t">' + h(f.t) + '</span><i>' + h(f.streamer || '') + '</i>' + body + '</li>';
  }

  function pickerHtml() {
    const list = board.streamers || [];
    return '<div class="host-pick"><p>勾這小時你負責的主播（只看、只收他們的通知）</p><div class="host-pick-list">' +
      list.map(s => '<label><input type="checkbox" data-host-watch value="' + h(s.id) + '"' + (watching(s.id) ? ' checked' : '') + '>' + h(s.name) +
        (STATUS[s.status] ? ' <small>' + h(STATUS[s.status][0]) + '</small>' : '') + '</label>').join('') +
      '</div><div class="host-pick-act"><button type="button" data-host-all>全選</button><button type="button" class="primary" data-host-save>確定</button></div></div>';
  }

  function paint() {
    if (!fab) return;
    fab.hidden = !board?.hosting || !active();
    if (fab.hidden && !panel.hidden) { panel.hidden = true; fab.classList.remove('on'); }
    document.querySelectorAll('[data-host-toggle]').forEach(b => { if (!b.disabled) b.checked = !!board?.hosting; });
    const n = unread(), em = fab.querySelector('em');
    em.hidden = !n || !panel.hidden; em.textContent = n > 99 ? '99+' : String(n);
    if (panel.hidden || !board) return;
    const streamers = (board.streamers || []).filter(s => watching(s.id));
    const picked = board.watch ? board.watch.length + ' 位' : '全部';
    const {main, earlier} = feedParts();
    const startTxt = String(new Date(hostHour()).getHours()).padStart(2, '0') + ':00';
    panel.innerHTML = '<div class="host-head"><b>🎙️ 主持中</b><select data-host-end data-no-search aria-label="下播時間">' + endOptions() + '</select><button type="button" data-host-close aria-label="關閉">✕</button></div>' +
      '<div class="host-body"><div class="host-sec"><h4>這小時麥序 ' + h(board.hour || '') + '</h4><button type="button" class="host-pick-btn" data-host-pick aria-expanded="' + picking + '">👥 選擇當檔主播 · ' + picked + '</button></div>' +
      (picking ? pickerHtml() : '') +
      (() => { const on = streamers.filter(x => x.status !== '暫停點歌'), off = streamers.filter(x => x.status === '暫停點歌');
        return '<div class="host-list">' + (on.map(streamerRow).join('') || '<p class="host-empty">沒有開播中的主播</p>') + '</div>' +
          (off.length ? '<p class="host-paused">暫停：' + off.map(x => h(x.name)).join('、') + '</p>' : ''); })() +
      '<div class="host-sec"><h4>' + startTxt + ' 起的通知</h4></div><ul class="host-feed">' + (main.map(f => feedItem(f, true)).join('') || '<li class="host-empty">這段時間還沒有點歌</li>') + '</ul>' +
      (earlier.length ? '<button type="button" class="host-earlier" data-host-earlier aria-expanded="' + showEarlier + '">' + (showEarlier ? '▲ 收起前一小時' : '▼ 展開前一小時（' + earlier.length + '）') + '</button>' +
        (showEarlier ? '<ul class="host-feed is-earlier">' + earlier.map(f => feedItem(f, false)).join('') + '</ul>' : '') : '') +
      (board.wechatBound ? '<p class="host-note">已同步微信主持模式</p>' : '') + '</div>';
  }

  function open() { mount(); panel.hidden = false; fab.classList.add('on'); placePanel(); paint(); load(true); markSeen(); }
  function close() { if (!panel) return; markSeen(); picking = false; panel.hidden = true; fab.classList.remove('on'); paint(); }

  let checked = false;
  function sync() {
    if (!active()) { if (fab) { fab.hidden = true; close(); } clearTimeout(timer); return; }
    mount();
    if (!checked) { checked = true; load(true); return; }
    paint(); schedule();
  }

  return {sync, get hosting() { return !!board?.hosting; }};
}
