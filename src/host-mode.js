// 12.13-HOST.1 主持模式（網頁）：待播「主持」勾選後出現主持氣泡，
// 即時看同廳每位主播這小時的狀態、提歌、現點、跨檔與最新通知；下播時間在氣泡裡選。
// 勾選會同步微信主持模式（有綁微信的話）；推播走原本的通知系統（type=host）。
const ENDPOINT = 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-board';
const SEEN_KEY = 'papa-host-seen';
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STATUS = {'空閒中':['空閒','free'],'忙碌中':['忙碌','busy'],'準備中':['準備','prep'],'暫停點歌':['暫停','pause']};
const VERB = {pull:'提了',live:'點了',cancel:'取消了',kind:'改了類型',edit:'改了',carry:'跨檔唱完'};
const LIMIT = 2;

export function createHostMode({document, apikey, token, active, toast = () => {}}) {
  let fab, panel, board = null, busy = false, timer = 0, lastLoad = 0, seen = 0;
  try { seen = Number(localStorage.getItem(SEEN_KEY)) || 0; } catch {}

  async function call(body) {
    const t = await token();
    if (!t) throw Error('請先登入主播後台');
    const r = await fetch(ENDPOINT, {method:'POST', headers:{'Content-Type':'application/json', apikey}, body:JSON.stringify({...body, token:t})});
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw Error(d.error || '主持看板暫時無法讀取');
    return d;
  }

  function mount() {
    if (fab) return;
    fab = document.createElement('button');
    fab.type = 'button'; fab.className = 'host-fab'; fab.hidden = true;
    fab.setAttribute('aria-label', '主持通知');
    fab.innerHTML = '<span aria-hidden="true">🎙️</span><em hidden></em>';
    fab.addEventListener('click', () => panel.hidden ? open() : close());
    panel = document.createElement('section');
    panel.className = 'host-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', '主持通知');
    panel.addEventListener('click', e => { if (e.target.closest('[data-host-close]')) close(); });
    panel.addEventListener('change', e => { const s = e.target.closest('[data-host-end]'); if (s) setEnd(s.value); });
    document.body.append(panel, fab);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) close(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && board?.hosting) load(true); });
  }

  // 待播頁「主持」勾選
  document.addEventListener('change', async e => {
    const box = e.target.closest?.('[data-host-toggle]');
    if (!box) return;
    box.disabled = true;
    try {
      board = {...(board || {}), ...(await call({op:'toggle', on:box.checked}))};
      if (box.checked) { await load(true); open(); toast('已開啟主持，下播時間可在氣泡裡調整'); }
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

  async function load(force = false) {
    if (busy || (!force && Date.now() - lastLoad < 8000)) return;
    busy = true;
    try { board = await call({op:'board'}); lastLoad = Date.now(); paint(); }
    catch (err) { if (!panel?.hidden) panel.querySelector('.host-body')?.insertAdjacentHTML('afterbegin', '<p class="host-err">' + h(err.message) + '</p>'); }
    finally { busy = false; schedule(); }
  }

  function schedule() {
    clearTimeout(timer);
    if (!board?.hosting || !active()) return;
    timer = setTimeout(() => load(true), panel && !panel.hidden ? 10000 : 30000);
  }

  function unread() {
    if (!board?.feed) return 0;
    return board.feed.filter(f => Date.parse(f.at) > seen && f.streamerId !== board.me).length;
  }

  function endOptions() {
    const cur = board?.endsAt ? new Date(board.endsAt) : null;
    const curTxt = cur ? String(cur.getHours()).padStart(2, '0') + ':' + String(cur.getMinutes()).padStart(2, '0') : '';
    const opts = new Set(curTxt ? [curTxt] : []);
    const base = new Date(); base.setMinutes(base.getMinutes() < 30 ? 30 : 60, 0, 0);
    for (let i = 0; i < 24; i++) { const d = new Date(base.getTime() + i * 1800e3); opts.add(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')); }
    return [...opts].map(v => '<option value="' + v + '"' + (v === curTxt ? ' selected' : '') + '>' + v + ' 下播</option>').join('');
  }

  function streamerCard(s) {
    const [label, cls] = STATUS[s.status] || [s.status || '—', 'pause'];
    const pulled = Number(s.pulled) || 0, pct = Math.min(100, pulled / LIMIT * 100);
    const full = pulled >= LIMIT;
    const rows = (s.rows || []).filter(r => !r.gone).slice(-3).map(r =>
      '<li><span>' + h(r.t) + '</span>' + h(r.who) + ' ' + (r.kind === 'saved' ? '提' : '點') + h(r.songs) + (r.carried ? ' 🔀' : '') + (r.done ? ' ✅' : '') + '</li>').join('');
    return '<article class="host-st' + (s.id === board.me ? ' is-me' : '') + '"><header><b>' + h(s.name) + '</b><span class="host-dot ' + cls + '">' + h(label) + '</span></header>' +
      '<div class="host-bar' + (full ? ' full' : '') + '"><i style="width:' + pct + '%"></i></div>' +
      '<small>提歌 ' + pulled + '/' + LIMIT + (full ? ' 已滿' : ' · 還可 ' + (LIMIT - pulled)) + ' · 現點 ' + (Number(s.live) || 0) + (s.carried ? ' · 🔀' + s.carried : '') + '</small>' +
      (rows ? '<ul>' + rows + '</ul>' : '') + '</article>';
  }

  function feedItem(f) {
    const isNew = Date.parse(f.at) > seen && f.streamerId !== board.me;
    const cls = 'host-msg' + (isNew ? ' new' : '') + (f.verb === 'carry' ? ' carry' : '') + (f.verb === 'cancel' ? ' cancel' : '');
    const body = f.verb === 'carry'
      ? '🔀 ' + h(f.who) + ' ' + h(f.songs) + ' ' + h(f.orig || '') + '→' + h(f.t) + ' 唱完'
      : h(f.who) + ' <b>' + (VERB[f.verb] || '') + '</b> ' + (f.verb === 'kind' ? (f.kind === 'saved' ? '→提歌 ' : '→現點 ') : '') + h(f.songs || '');
    return '<li class="' + cls + '"><span class="t">' + h(f.t) + '</span><i>' + h(f.streamer || '') + '</i>' + body + '</li>';
  }

  function paint() {
    if (!fab) return;
    fab.hidden = !board?.hosting || !active();
    if (fab.hidden && !panel.hidden) { panel.hidden = true; fab.classList.remove('on'); }
    document.querySelectorAll('[data-host-toggle]').forEach(b => { if (!b.disabled) b.checked = !!board?.hosting; });
    const n = unread(), em = fab.querySelector('em');
    em.hidden = !n || !panel.hidden; em.textContent = n > 99 ? '99+' : String(n);
    if (panel.hidden || !board) return;
    const streamers = board.streamers || [];
    panel.innerHTML = '<div class="host-head"><b>🎙️ 主持中</b><select data-host-end aria-label="下播時間">' + endOptions() + '</select><button type="button" data-host-close aria-label="關閉">✕</button></div>' +
      '<div class="host-body"><h4>這小時麥序 ' + h(board.hour || '') + '</h4><div class="host-grid">' + (streamers.map(streamerCard).join('') || '<p class="host-empty">這個廳還沒有主播</p>') + '</div>' +
      '<h4>最新通知</h4><ul class="host-feed">' + ((board.feed || []).slice(0, 25).map(feedItem).join('') || '<li class="host-empty">近 3 小時還沒有點歌</li>') + '</ul>' +
      (board.wechatBound ? '<p class="host-note">已同步微信主持模式</p>' : '') + '</div>';
  }

  function open() {
    mount(); panel.hidden = false; fab.classList.add('on'); paint(); load(true);
    const newest = Math.max(0, ...(board?.feed || []).map(f => Date.parse(f.at)));
    if (newest) { seen = Math.max(seen, newest); try { localStorage.setItem(SEEN_KEY, String(seen)); } catch {} }
  }
  function close() {
    if (!panel) return;
    const newest = Math.max(0, ...(board?.feed || []).map(f => Date.parse(f.at)));
    if (newest) { seen = Math.max(seen, newest); try { localStorage.setItem(SEEN_KEY, String(seen)); } catch {} }
    panel.hidden = true; fab.classList.remove('on'); paint();
  }

  // 每次畫面更新時呼叫：管理後台才顯示；第一次會問一次伺服器目前是否在主持
  let checked = false;
  function sync() {
    if (!active()) { if (fab) { fab.hidden = true; close(); } clearTimeout(timer); return; }
    mount();
    if (!checked) { checked = true; load(true); return; }
    fab.hidden = !board?.hosting;
    if (!board?.hosting) close();
    document.querySelectorAll('[data-host-toggle]').forEach(b => { b.checked = !!board?.hosting; });
    paint(); schedule();
  }

  return {sync, get hosting() { return !!board?.hosting; }};
}
