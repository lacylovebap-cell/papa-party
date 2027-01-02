// 12.28-HOST.22 PA Party 推播自己強制開：這台允許過通知就自動登記；沒問過就在畫面點一下時問，主持不用自己去按
// 12.28-HOST.21 只響一次：氣泡、PA Party 的主持通知、兩種推播、同一台另開的網頁看板，同一件事整台只響一種聲音。
//   主持自己的歌：只響 PA Party 原本的音效（氣泡不響）；別的主播的歌、系統提醒：PA Party 的「主持」通知改響主持音效。
//   每 30 秒在這台記一下「PA Party 開著、登入的是誰、在不在畫面上、有沒有開推播」，另開的網頁看板看這個決定自己的歌要不要讓給 PA Party。
// 12.28-HOST.20 主持專用音效（叮咚、噹噹、啵、按鍵滴）另外響，PA Party 原本的音效照舊不變（怕怕要分得出是主持的還是 PA Party 的）。
//   氣泡裡的看板要響時由這邊響，因為點的是 PA Party 畫面，瀏覽器只准被點過的畫面出聲
// 12.28-HOST.19 這台的 PA Party 通知沒開：氣泡上方一條紅色提醒＋「開啟通知」（主持通知要靠 PA Party 原本的推播）
// 12.28-HOST.18（已取消：PA Party 原本的音效不再讓給看板）
// 12.26-HOST.17 待播多一顆「🎲 活動」（聲瑪才有）：主播自己也能登記、查看誰有什麼，跟主持看板的「活動」同一份。
// 12.15-HOST.16 省流量：氣泡關起來時裡面的看板暫停連線，開著時這邊改 30 秒抓一次（看板自己會抓）。
// 12.15-HOST.13 氣泡上方改成「誰主持 幾點–幾點 改時段」（看板傳上來），拿掉下播時間。
// 12.15-HOST.12 主持模式（網頁）：氣泡裡直接放完整主持看板（跟 /SM/host 同一個、同一份資料），另一個分頁看即時通知。
// 舊說明：：待播「主持」勾選後出現主持氣泡（可拖曳），
// 即時看同廳主播這小時的狀態、提歌、現點、跨檔與通知；可選「當檔主播」只看／只收那幾位。
// 通知只顯示主持開始那個小時起；前一小時收起可展開；更早的不顯示。點框外空白處就收起。
import {createSound, hostKey, noticeKind, partyBeat} from './host-alerts.js?v=1.1-PRE.10';
const ENDPOINT = 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-board';
const SEEN_KEY = 'papa-host-seen', POS_KEY = 'papa-host-fab-pos', HIDE_KEY = 'papa-host-fab-hide';
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STATUS = {'空閒中':['空閒','free'],'忙碌中':['忙碌','busy'],'準備中':['準備','prep'],'暫停點歌':['暫停','pause']};
const VERB = {pull:'提了',live:'點了',cancel:'取消了',kind:'改了類型',edit:'改了',carry:'跨檔唱完'};
const LIMIT = 2, HOUR = 3600e3, TZ = 8 * HOUR;
const hourOf = ms => { const t = ms + TZ; return t - (t % HOUR) - TZ; };

export function createHostMode({document, apikey, token, active, autoPush = null, toast = () => {}}) {
  let fab, panel, board = null, busy = false, timer = 0, lastLoad = 0, seen = 0;
  let picking = false, showEarlier = false, openRow = '', drag = null, moved = false, pickQ = '';
  let fabHidden = false; try { fabHidden = localStorage.getItem(HIDE_KEY) === '1'; } catch {}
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
    const pw = Math.min(440, w - 20);
    let left = r.left + r.width / 2 < w / 2 ? r.left : r.right - pw;
    left = Math.max(10, Math.min(w - pw - 10, left));
    panel.style.left = left + 'px'; panel.style.right = 'auto'; panel.style.width = pw + 'px';
    if (r.top > hh / 2) { panel.style.top = 'auto'; panel.style.bottom = (hh - r.top + 10) + 'px'; panel.style.maxHeight = Math.max(240, r.top - 80) + 'px'; }
    else { panel.style.bottom = 'auto'; panel.style.top = (r.bottom + 10) + 'px'; panel.style.maxHeight = Math.max(240, hh - r.bottom - 20) + 'px'; }
    panel.style.height = panel.classList.contains('is-board') ? panel.style.maxHeight : '';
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
      if (e.target.closest('[data-host-shift]')) { try { frame?.contentWindow?.postMessage({type:'papa-host-shift'}, '*'); } catch {} return; }
      if (e.target.closest('[data-host-pick]')) { picking = !picking; return paint(); }
      if (e.target.closest('[data-host-earlier]')) { showEarlier = !showEarlier; return paint(); }
      const row = e.target.closest('[data-host-row]');
      if (row) { openRow = openRow === row.dataset.hostRow ? '' : row.dataset.hostRow; return paint(); }
      if (e.target.closest('[data-host-all]')) { panel.querySelectorAll('[data-host-watch]').forEach(c => { c.checked = true; }); return; }
      if (e.target.closest('[data-host-save]')) return saveWatch();
      const tb = e.target.closest('[data-host-tab]');
      if (tb) { tab = tb.dataset.hostTab; paint(); placePanel(); return; }
      if (e.target.closest('[data-host-hide]')) return setHidden(true);
      if (e.target.closest('[data-host-board]')) { if (board?.boardUrl) openHostWeb(board.boardUrl); return; }
      const sw = e.target.closest('[data-host-swap]');
      if (sw) return hostAct({act:'swapHost', hour:sw.dataset.hostSwap}, '已改成妳主持，也通知總裁了');
      const m = e.target.closest('[data-m]');
      if (m) {
        e.stopPropagation();
        const id = m.dataset.id, k = m.dataset.m, cur = manual(id);
        if (k === 'busy') return hostAct({act:'busy', subject:id, value:String(!cur.busy)});
        if (k === 'pull') { const v = Number(m.dataset.v); return hostAct({act:'pull', subject:id, value:cur.pulls === v ? v - 1 : v}); }
        if (k === 'live') return hostAct({act:'live', subject:id, delta:Number(m.dataset.d)});
        if (k === 'gold') return hostAct({act:'gold', subject:id, delta:Number(m.dataset.d)});
      }
    });
    panel.addEventListener('input', e => { if (e.target.matches('[data-host-q]')) { pickQ = e.target.value; const pos = e.target.selectionStart; paint(); const qi = panel.querySelector('[data-host-q]'); if (qi) { qi.focus(); qi.setSelectionRange(pos, pos); } } });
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
      if (box.checked) { fabHidden = false; try { localStorage.setItem(HIDE_KEY, '0'); } catch {} await load(true); open(); toast('已開啟主持，下播時間和當檔主播可在氣泡裡調整'); }
      else { close(); toast('已關閉主持'); }
      sync();
    } catch (err) { box.checked = !box.checked; toast(err.message); }
    finally { box.disabled = false; }
  });

  // 12.25：🎙️ 已拿掉，氣泡收起後重新勾「主持」就會回來
  document.addEventListener('click', e => { if (e.target.closest?.('[data-host-show]')) setHidden(false); if (e.target.closest?.('[data-host-web]')) { if (board?.boardUrl) openHostWeb(board.boardUrl); else Promise.resolve(load(true)).then(() => board?.boardUrl ? openHostWeb(board.boardUrl) : toast('主持看板暫時打不開，稍後再試')); } });
  // 活動登記：打開主播用的活動頁（/sm/event/），帶登入證明就不用選名字；關掉視窗就整個拿掉，不佔連線
  const EVENT_UNTIL = '2027-01-31'; // 活動 1/8 結束，多留三週給大家兌換
  const eventOn = () => !!board?.boardUrl && new Date(Date.now() + TZ).toISOString().slice(0, 10) <= EVENT_UNTIL;
  document.addEventListener('click', e => { if (e.target.closest?.('[data-host-event]')) openEvent(); });
  function openEvent() {
    if (!eventOn() || document.querySelector('dialog.host-ev')) return;
    const d = document.createElement('dialog'); d.className = 'host-ev'; d.setAttribute('aria-label', '活動登記');
    d.innerHTML = '<div class="host-head"><b>🎲 活動登記</b><button type="button" data-ev-close aria-label="關閉">✕</button></div><iframe class="host-frame" title="活動登記"></iframe>';
    d.querySelector('iframe').src = board.boardUrl.replace('/host/?', '/event/?') + '&embed=1&t=' + themeParam();
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-ev-close]')) d.close(); });
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
  }
  function setHidden(v) {
    fabHidden = v; try { localStorage.setItem(HIDE_KEY, v ? '1' : '0'); } catch {}
    if (v) { close(); toast('氣泡收起來了，重新勾一次「主持」就會再出現'); } else { mount(); paint(); open(); }
    paint();
  }
  // 另開主持端：電腦開新視窗；手機一律用瀏覽器開網頁版，不蓋掉 PA Party
  function openHostWeb(url) {
    const u0 = new URL(url, location.href); u0.searchParams.set('from', 'papa'); u0.searchParams.set('back', location.pathname + location.search + location.hash); const abs = u0.href, ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (/android/i.test(ua)) { location.href = 'intent://' + abs.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(abs) + ';end'; return; }
    if (ios) { location.href = 'x-safari-' + abs; setTimeout(() => { if (document.visibilityState === 'visible') open_(url); }, 1200); return; }
    open_(url);
  }
  function open_(url) { const w = window.open(new URL(url, location.href).href, '_blank', 'noopener'); if (!w) toast('請允許開啟新視窗'); }

  // 跟主持看板同一套手動操作
  const manual = id => (board?.hourly || {})[id] || {pulls:0, live:0, gold:0, busy:false, note:''};
  const isAuto = id => !id.startsWith('ext:') && !id.startsWith('host:');
  async function hostAct(body, okMsg) {
    try { await call({op:'hostAct', ...body}); if (okMsg) toast(okMsg); await load(true); }
    catch (err) { toast(err.message); }
  }

  async function setEnd(value) {
    const [hh, mm] = value.split(':').map(Number);
    const now = new Date(), end = new Date(now);
    end.setHours(hh, mm, 0, 0);
    if (end <= now) end.setDate(end.getDate() + 1);
    try { board = {...board, ...(await call({op:'toggle', on:true, endsAt:end.toISOString()}))}; paint(); toast('主持到 ' + value); }
    catch (err) { toast(err.message); }
  }

  // 選當檔主播：存成我的當檔麥序（主持看板同一份），PA Party 主播也只收她們的通知
  async function saveWatch() {
    const ids = [...panel.querySelectorAll('[data-host-watch]:checked')].map(c => c.value);
    if (!ids.length) return toast('至少勾一位主播');
    if (ids.length > 6 && !confirm('麥上通常只有 6 位，確定要選 ' + ids.length + ' 位嗎？')) return;
    try {
      await call({op:'hostAct', act:'lineup', ids});
      const auto = ids.filter(isAuto), all = (board?.streamers || []).map(s => s.id);
      await call({op:'watch', ids: !auto.length || auto.length === all.length ? null : auto});
      picking = false; pickQ = ''; toast('當檔 ' + ids.length + ' 位'); await load(true);
    } catch (err) { toast(err.message); }
  }

  async function load(force = false) {
    if (busy || (!force && Date.now() - lastLoad < 8000)) return;
    busy = true;
    try {
      // 1.3-ONCE.1 跟上次一樣後台只回「沒變」，手上那份照用
      const d = await call({op:'board', fp: board?.fp, hn: board?.hostName}); if (!d.same || !board) board = d;
      lastLoad = Date.now(); paint(); beat(); }
    catch (err) { if (panel && !panel.hidden) panel.querySelector('.host-body')?.insertAdjacentHTML('afterbegin', '<p class="host-err">' + h(err.message) + '</p>'); }
    finally { busy = false; schedule(); }
  }

  function schedule() {
    clearTimeout(timer);
    if (!board?.hosting || !active()) return;
    timer = setTimeout(() => load(true), panel && !panel.hidden && !frame ? 10000 : 30000);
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
      ? '🔀 ' + h(f.who) + ' ' + h(f.songs) + ' ' + h(f.t) + ' <b>跨檔</b>'
      : h(f.who) + ' <b>' + (VERB[f.verb] || '') + '</b> ' + (f.verb === 'kind' ? (f.kind === 'saved' ? '→提歌 ' : '→現點 ') : '') + h(f.songs || '');
    return '<li class="' + cls + '"><span class="t">' + h(f.t) + '</span><i>' + h(f.streamer || '') + '</i>' + body + '</li>';
  }

  function nameOf(id) {
    return (board?.streamers || []).find(s => s.id === id)?.name || (board?.ext || []).find(e => e.id === id)?.name || (board?.locked || []).find(s => s.id === id)?.name || '（已移除）';
  }
  function lineup() { return board?.mine?.lineup || []; }
  function pickerHtml() {
    const chosen = new Set(lineup().length ? lineup() : (board.watch || []));
    const freq = board.freq || {}, q = pickQ.trim().toLowerCase();
    const list = [...(board.streamers || []).map(s => ({id:s.id, name:s.name, tag:STATUS[s.status]?.[0] || ''})), ...(board.ext || []).filter(e => !(board.streamers || []).some(s => s.name === e.name)).map(e => ({id:e.id, name:e.name, tag:'手動'}))]
      .filter(x => !q || x.name.toLowerCase().includes(q))
      .sort((a, b) => (chosen.has(b.id) - chosen.has(a.id)) || ((freq[b.id] || 0) - (freq[a.id] || 0)) || a.name.localeCompare(b.name, 'zh-Hant'));
    return '<div class="host-pick"><input class="host-q" data-host-q placeholder="搜尋主播" value="' + h(pickQ) + '"><div class="host-pick-list">' +
      list.map(s => '<label><input type="checkbox" data-host-watch value="' + h(s.id) + '"' + (chosen.has(s.id) ? ' checked' : '') + '>' + h(s.name) +
        (s.tag ? ' <small>' + h(s.tag) + '</small>' : '') + '</label>').join('') +
      '</div><div class="host-pick-act"><small>麥上最多 6 位・其他主播要新增請到主持看板</small><button type="button" class="primary" data-host-save>確定</button></div></div>';
  }

  // 其他主播一行：手動忙碌、提歌圓點、現點 ±、🥇
  function manualRow(id) {
    const m = manual(id), pulled = Math.min(LIMIT, m.pulls || 0);
    const dots = Array.from({length: LIMIT}, (_, i) => '<i data-m="pull" data-id="' + h(id) + '" data-v="' + (i + 1) + '" class="' + (i < pulled ? 'on' : '') + '"></i>').join('');
    return '<div class="host-row host-manual"><b>' + h(nameOf(id)) + ' <em>手動</em></b>' +
      '<button type="button" class="host-dot ' + (m.busy ? 'busy' : 'none') + '" data-m="busy" data-id="' + h(id) + '">' + (m.busy ? '忙碌' : '標忙碌') + '</button>' +
      '<span class="host-pulls' + (pulled >= LIMIT ? ' full' : '') + '">' + dots + '</span>' +
      '<span class="host-cnt">現點<button type="button" data-m="live" data-id="' + h(id) + '" data-d="-1">−</button>' + (m.live || 0) + '<button type="button" data-m="live" data-id="' + h(id) + '" data-d="1">＋</button></span>' +
      '<span class="host-cnt"><button type="button" class="gold" data-m="gold" data-id="' + h(id) + '" data-d="1">🥇' + (m.gold ? m.gold : '') + '＋</button></span></div>';
  }

  function swapBanner() {
    const hr = hourOf(Date.now()), plan = (board?.schedule || {})[String(hr)];
    if (!plan?.host || !board.hostName || plan.host === board.hostName) return '';
    return '<div class="host-swap">🔄 ' + new Date(hr).getHours() + ':00 班表是「' + h(plan.host) + '」主持，換人了嗎？<button type="button" data-host-swap="' + new Date(hr).toISOString() + '">是，我接這小時</button></div>';
  }

  // 氣泡內容：「主持看板」分頁＝跟 /SM/host 同一個看板（嵌進來，功能和資料完全一樣）；「通知」分頁＝即時點歌通知
  let tab = 'board', frame = null, hostNow = '';
  const sound = createSound();
  const myName = () => (board?.streamers || []).find(s => s.id === board?.me)?.name || '';
  const isMine = name => !!name && name === myName();
  // 一件事只響一次（items：這次有哪幾位主播的事）；自己的歌不響主持音效。回傳 'played'／'dup'（這台響過了）／'mute'（這頁還不能出聲）
  async function hostRing(kind, items) {
    const list = (Array.isArray(items) && items.length ? items : [{name: ''}]).slice(0, 10).map(it => ({name: String(it?.name || '').slice(0, 40)}))
      .filter(it => kind === 'popup' || kind === 'say' || !isMine(it.name));
    if (!list.length) return 'dup';
    let res = 'dup';
    for (const it of list) { const r = await sound.ringOnce(hostKey(kind, it.name), kind, res === 'played'); if (r === 'played') { if (kind !== 'say') return r; res = r; } else if (r === 'mute' && res !== 'played') res = 'mute'; }
    return res;
  }
  addEventListener('message', e => {
    if (!frame || e.source !== frame.contentWindow || e.data?.type !== 'papa-host-sound') return;
    const k = e.data.kind;
    if (['key', 'tap', 'plus', 'minus', 'hold'].includes(k)) sound.tone(k); else if (['song', 'popup', 'other', 'say'].includes(k)) hostRing(k, e.data.items);
  });
  // PA Party 收到「主持」類通知（勾了主持才會有）：響主持音效，不響 PA Party 的（notifications.js 呼叫）
  // 1.1-PRE.10 歌手傳話（host:say:編號）：每一句算一件事
  window.__papaHostRing = n => !active() ? Promise.resolve('mute') : /^host:say:/.test(n?.entity_id || '') ? hostRing('say', [{name: String(n.entity_id).slice(9)}]) : hostRing(noticeKind(n?.body), [{name: n?.streamer_name}]);
  // 推播到了（PA Party 的或主持看板的都會問開著的畫面）：這台能響就響，跟推播說「響過了」，系統通知就不出聲
  try { navigator.serviceWorker?.addEventListener('message', e => {
    const d = e.data; if (d?.type !== 'papa-host-push') return;
    const reply = played => { try { e.ports?.[0]?.postMessage({played}); } catch {} };
    // 12.28-HOST.32 PA Party 在背景（或視窗沒在前面被點著）：不自己響，系統推播帶聲音
    if (!active() || document.hidden || (typeof document.hasFocus === 'function' && !document.hasFocus())) { reply(false); return; }
    hostRing(d.kind, [{name: d.name}]).then(r => reply(r !== 'mute'), () => reply(false));
  }); } catch {}
  // 每 30 秒報一次「PA Party 開在這台」
  // 12.28-HOST.22 怕怕：通知要自己強制開，不用主持按。這台已經允許過通知（例如主持看板問過）→ 自動幫 PA Party 登記推播；
  //   還沒問過 → 在 PA Party 畫面隨便點一下就問（瀏覽器規定一定要點過才能問）；封鎖了才需要到設定打開
  let autoAt = 0;
  function tryAutoPush() {
    if (!autoPush || !active() || Date.now() - autoAt < 10 * 60e3) return;
    autoAt = Date.now();
    let run; try { run = autoPush(); } catch { return; } // 要在點的當下直接問，不能等
    Promise.resolve(run).then(() => { pushSt = ''; checkPush(); beat(); }, () => {});
  }
  let asked = false; // 沒問過的：這次打開只問一次（一直問瀏覽器會自己封鎖）
  document.addEventListener('pointerdown', () => { try { if (!asked && active() && 'Notification' in window && Notification.permission === 'default') { asked = true; autoAt = 0; tryAutoPush(); } } catch {} }, {capture: true, passive: true});
  async function beat() {
    if (!active()) return;
    let sub = false;
    try { if ('Notification' in window && Notification.permission === 'granted') { const reg = await navigator.serviceWorker?.getRegistration('/'); sub = !!(await reg?.pushManager?.getSubscription()); if (!sub) tryAutoPush(); } } catch {}
    if (myName()) partyBeat({name: myName(), vis: !document.hidden, sub});
  }
  setInterval(beat, 30e3); document.addEventListener('visibilitychange', beat); addEventListener('pageshow', beat);
  addEventListener('message', e => { if (frame && e.source === frame.contentWindow && e.data?.type === 'papa-host-now') { const t = String(e.data.text || '').slice(0, 40); if (t !== hostNow) { hostNow = t; const b = panel?.querySelector('.host-head b'); if (b) { b.textContent = '🎙️ ' + (hostNow || '主持'); if (!panel.querySelector('[data-host-shift]')) b.insertAdjacentHTML('afterend', '<button type="button" data-host-shift>改時段</button>'); } } } });
  function themeParam() {
    try {
      // 主播沒設主題時用 PA Party 預設的深紫色，才不會跟著手機變成黑白
      const cs = getComputedStyle(document.documentElement), v = (k, d) => cs.getPropertyValue(k).trim() || d;
      return encodeURIComponent(JSON.stringify({bg:v('--home-background', '#100d16'), panel:v('--home-panel', '#1c1526'), text:v('--home-text', '#f1ecf7'), accent:v('--home-accent', '#9a6bce')}));
    } catch { return ''; }
  }
  function ensureFrame() {
    if (frame || !board?.boardUrl) return;
    frame = document.createElement('iframe');
    frame.className = 'host-frame'; frame.title = '主持看板';
    frame.src = board.boardUrl + (board.boardUrl.includes('?') ? '&' : '?') + 'embed=1&t=' + themeParam();
    panel.querySelector('.host-frame-wrap').append(frame);
  }
  function paint() {
    document.querySelectorAll('[data-host-event]').forEach(b => { b.hidden = !eventOn(); });
    if (!fab) return;
    fab.hidden = !board?.hosting || !active() || fabHidden;
    document.querySelectorAll('[data-host-show]').forEach(b => { b.hidden = !(board?.hosting && fabHidden); });
    if (fab.hidden && !panel.hidden) { panel.hidden = true; fab.classList.remove('on'); }
    document.querySelectorAll('[data-host-toggle]').forEach(b => { if (!b.disabled) b.checked = !!board?.hosting; });
    const n = unread(), em = fab.querySelector('em');
    em.hidden = !n || !panel.hidden; em.textContent = n > 99 ? '99+' : String(n);
    if (!board?.hosting && frame) { frame.remove(); frame = null; }
    if (panel.hidden || !board) return;
    if (!panel.querySelector('.host-frame-wrap')) panel.innerHTML = '<div class="host-head"></div><div class="host-pushw"></div><div class="host-tabs"></div><div class="host-frame-wrap"></div><div class="host-body"></div>';
    const useBoard = !!board.boardUrl; // 通知已併進看板的「這小時通知」，不再分兩頁
    panel.classList.toggle('is-board', !!useBoard);
    panel.querySelector('.host-head').innerHTML = '<b>🎙️ ' + h(hostNow || '主持') + '</b>' + (frame ? '<button type="button" data-host-shift>改時段</button>' : '') + (board.boardUrl ? '<button type="button" data-host-board title="另外開一個主持端視窗">↗ 另開</button>' : '') + '<button type="button" data-host-close aria-label="關閉">✕</button>';
    const pw = panel.querySelector('.host-pushw'); if (pw) { const w = pushWarn(); if (pw.innerHTML !== w) pw.innerHTML = w; pw.hidden = !w; }
    panel.querySelector('.host-tabs').innerHTML = '';
    panel.querySelector('.host-tabs').hidden = true;
    if (useBoard) ensureFrame();
    panel.querySelector('.host-frame-wrap').hidden = !useBoard;
    const body = panel.querySelector('.host-body');
    body.hidden = !!useBoard;
    if (useBoard) { markSeen(); return; }
    const streamers = (board.streamers || []).filter(s => watching(s.id));
    const {main, earlier} = feedParts();
    const startTxt = String(new Date(hostHour()).getHours()).padStart(2, '0') + ':00';
    body.innerHTML =
      '<div class="host-sec"><h4>同廳主播這小時</h4></div>' +
      (() => { const on = streamers.filter(x => x.status !== '暫停點歌'), off = streamers.filter(x => x.status === '暫停點歌');
        return '<div class="host-list">' + (on.map(streamerRow).join('') || '<p class="host-empty">沒有開播中的主播</p>') + '</div>' +
          (off.length ? '<p class="host-paused">暫停：' + off.map(x => h(x.name)).join('、') + '</p>' : ''); })() +
      '<div class="host-sec"><h4>' + startTxt + ' 起的通知</h4></div><ul class="host-feed">' + (main.map(f => feedItem(f, true)).join('') || '<li class="host-empty">這段時間還沒有點歌</li>') + '</ul>' +
      (earlier.length ? '<button type="button" class="host-earlier" data-host-earlier aria-expanded="' + showEarlier + '">' + (showEarlier ? '▲ 收起前一小時' : '▼ 展開前一小時（' + earlier.length + '）') + '</button>' +
        (showEarlier ? '<ul class="host-feed is-earlier">' + earlier.map(f => feedItem(f, false)).join('') + '</ul>' : '') : '') +
      (board.wechatBound ? '<p class="host-note">已同步微信主持模式</p>' : '');
    markSeen();
  }

  const pauseBoard = on => { try { frame?.contentWindow?.postMessage({type:'papa-host-pause', on}, '*'); } catch {} };
  // 這台的 PA Party 推播開了沒（主持通知走 PA Party 原本的推播）
  let pushSt = '';
  async function checkPush() {
    let st = 'ok';
    try {
      if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) st = 'unsupported';
      else if (Notification.permission === 'denied') st = 'denied';
      else if (Notification.permission !== 'granted') st = 'ask';
      else { const reg = await navigator.serviceWorker.getRegistration('/'); const sub = await reg?.pushManager?.getSubscription(); if (!sub) st = 'ask'; }
    } catch { st = ''; }
    if (st !== pushSt) { pushSt = st; paint(); }
  }
  const pushWarn = () => pushSt === 'ask' ? '<div class="host-push-warn" role="alert">⚠️ 這台的 PA Party 通知沒開，主持通知收不到 <button type="button" data-notice="enablePush" data-host-push-on>開啟通知</button></div>'
    : pushSt === 'denied' ? '<div class="host-push-warn" role="alert">⚠️ 這台把 PA Party 的通知封鎖了，要到手機或瀏覽器的設定打開，主持通知才收得到</div>'
    : pushSt === 'unsupported' ? '<div class="host-push-warn" role="alert">⚠️ 這個瀏覽器收不到通知，蘋果手機要從主畫面的 PA Party 打開</div>' : '';
  document.addEventListener('click', e => { if (e.target.closest?.('[data-host-push-on]')) setTimeout(checkPush, 4000); });
  function open() { mount(); checkPush(); panel.hidden = false; fab.classList.add('on'); paint(); placePanel(); load(true); markSeen(); pauseBoard(false); }
  function close() { if (!panel) return; markSeen(); picking = false; panel.hidden = true; fab.classList.remove('on'); paint(); pauseBoard(true); }

  let checked = false;
  function sync() {
    if (!active()) { if (fab) { fab.hidden = true; close(); } clearTimeout(timer); return; }
    mount();
    if (!checked) { checked = true; load(true); return; }
    paint(); schedule();
  }

  // 12.31-HUB.1 阿碧一顆：主持氣泡藏在阿碧下面，阿碧的小麥克風／選單直接打開
  return {sync, get hosting() { return !!board?.hosting; }, get eventOn() { return eventOn(); },
    open: () => { if (active() && board?.hosting) open(); }, close, get unread() { try { return board?.hosting ? unread() : 0; } catch { return 0; } }, get panelOpen() { return !!panel && !panel.hidden; }};
}
