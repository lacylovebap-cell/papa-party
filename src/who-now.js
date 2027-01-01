// 12.31-WHO.4「目前誰在看」收進阿碧（只有總裁帳號）：按阿碧 →「誰在看」→ 一排小圓頭像。
// 主持、主播、玩家用小標記分開；在看的亮著，剛離開的變淡打瞌睡；按頭像才冒一句：在哪、多久前、什麼裝置。
// 人多只排 6 個加「+N」；主持看板修改紀錄收在最裡面。
// 省流量：平常完全不抓；按開阿碧時抓一次人數（55 秒內不重抓），打開頭像時每分鐘更新，關掉就停。
const ENDPOINT = 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-board';
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ACT = {open:'打開看板', pre:'先記一首', preDel:'拿掉先記的', preFill:'補先記的', say:'跟歌手說話', pad:'改記事本', lineup:'調麥序', unassigned:'改未排檔', pull:'提歌', live:'現點', gold:'金牌', goldAnswer:'回覆金牌', busy:'改忙碌', note:'寫備注', shortcuts:'改快捷', tasks:'改任務', checkin:'改打卡表', template:'改模板', handover:'寫交接處', revenue:'填收益', schedule:'匯入班表', swapHost:'接班', addHost:'新增主持', addExt:'新增主播', askNew:'找新人'};
const PAGE = {home:'首頁', book:'歌本', 'common-book':'共同歌本', center:'玩家中心', gallery:'卡片牆', queue:'待播', admin:'後台'};
const hm = t => new Date(Date.parse(t) + 8 * 3600e3).toISOString().slice(11, 16);
const ago = t => { const m = Math.round((Date.now() - Date.parse(t)) / 60e3); return m <= 0 ? '剛剛' : m < 60 ? m + ' 分鐘前' : hm(t); };
const dev = s => String(s || '').replace(/^PA Party・/, '').replace(' 電腦', '');
const COLORS = ['#c0587a', '#3f7fb8', '#2f8f6b', '#b26a1f', '#7a5bb8', '#a04a4a'];
const MARK = {主持: ['持', '#c67f1e'], 主播: ['播', 'var(--home-accent,#9a6bce)'], 玩家: ['', '#2f8f6b']};

export function createWhoNow({document, apikey, token, active, playerName = id => id, roomName = id => id}) {
  let data = null, at = 0, busy = null, pop = null, timer = 0, pick = 0, all = false, log = null, showLog = false;
  async function call(body) {
    const t = await token(); if (!t) throw Error('請先登入');
    const r = await fetch(ENDPOINT, {method:'POST', headers:{'Content-Type':'application/json', apikey}, body:JSON.stringify({...body, token:t})});
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw Error(d.error || '暫時讀不到');
    return d;
  }
  async function load(force) {
    if (!active()) return null;
    if (busy) return busy;
    if (!force && data && Date.now() - at < 55e3) return data;
    busy = call({op: 'watchers', more: true}).then(d => { data = d; at = Date.now(); return d; }).finally(() => { busy = null; });
    return busy;
  }
  // 合成一排人：在看的排前面，再來是最近看過的
  function people() {
    if (!data) return [];
    const list = [];
    for (const p of data.people || []) list.push({n: p.name || '（沒選身分）', k: '主持', on: true, at: p.at, where: '在主持看板' + (p.act ? '・' + (ACT[p.act] || p.act) + ' ' + hm(p.actAt) : ''), dev: dev(p.label)});
    for (const p of data.recentHosts || []) list.push({n: p.name || '（沒選身分）', k: '主持', on: false, at: p.at, where: p.noDev ? '開過主持看板' : '看過主持看板' + (p.act ? '・' + (ACT[p.act] || p.act) + ' ' + hm(p.actAt) : ''), dev: p.noDev ? '' : dev(p.label)});
    for (const s of data.streamers || []) list.push({n: roomName(s.room) || '主播', k: '主播', on: !!s.online, at: s.at, where: (s.online ? '在' : '看過') + (PAGE[s.page] || '後台'), dev: dev(s.label)});
    for (const p of [...(data.players || []), ...(data.recentPlayers || [])]) list.push({n: playerName(p.id) || '玩家', k: '玩家', on: !!p.online, at: p.at, where: (p.online ? '在' : '看過') + roomName(p.room) + '的' + (PAGE[p.page] || '頁面'), dev: ''});
    const seen = new Set();
    return list.filter(x => { const k = x.k + '|' + x.n; if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => (b.on - a.on) || (Date.parse(b.at) - Date.parse(a.at)));
  }
  const count = () => people().filter(p => p.on).length;
  function html() {
    const list = people(), shown = all ? list : list.slice(0, 6), more = list.length - shown.length, p = shown[pick] || shown[0];
    const faces = shown.map((x, i) => { const [mk, col] = MARK[x.k]; return '<button type="button" class="wn-av' + (x.on ? '' : ' off') + (x === p ? ' pick' : '') + '" data-wn-pick="' + i + '" aria-label="' + h(x.n + '・' + x.k + (x.on ? '・在看' : '')) + '" style="background:' + COLORS[i % 6] + '">' + h(x.n.slice(0, 1)) + (mk ? '<span class="mk" style="background:' + col + '">' + mk + '</span>' : '') + (x.on ? '' : '<span class="zz" aria-hidden="true">zZ</span>') + '</button>'; }).join('');
    const logRows = !showLog ? '' : log == null ? '<p>讀取中…</p>' : log.length ? log.map(e => '<div><b>' + h(e.by_name || '？') + '</b> ' + h(ACT[e.act] || e.act) + (e.n > 1 ? '（' + e.n + ' 次）' : '') + '<br><small>' + hm(e.at) + (e.tag === 'papa' ? '・怕怕代改 ' + h(e.host) : '') + '・' + h(dev(e.label) || '舊版看板') + '</small></div>').join('') : '<p>最近 24 小時沒有修改</p>';
    return '<header><b>誰在看' + (count() ? '（' + count() + ' 個人在看）' : '') + '</b><button type="button" class="wn-x" data-wn-close aria-label="關閉">✕</button></header>' +
      (!data ? '<p>讀取中…</p>' : !list.length ? '<p>24 小時內沒有人來過</p>' :
        '<div class="wn-faces">' + faces + (more > 0 ? '<button type="button" class="wn-more" data-wn-all aria-label="看全部">+' + more + '</button>' : all && list.length > 6 ? '<button type="button" class="wn-more" data-wn-all aria-label="收起">收起</button>' : '') + '</div>' +
        (p ? '<div class="wn-detail"><b>' + h(p.n) + '</b>・' + p.k + '<small>' + h(p.where) + '・' + (p.on ? '現在' : ago(p.at)) + (p.dev ? '・' + h(p.dev) : '') + '</small></div>' : '')) +
      '<div class="wn-foot"><span>亮的在看，淡淡打瞌睡的是剛離開</span><button type="button" data-wn-log>' + (showLog ? '收起修改紀錄' : '修改紀錄') + '</button></div>' +
      (showLog ? '<div class="wn-log">' + logRows + '</div>' : '');
  }
  function paint() { if (pop) pop.innerHTML = html(); }
  function place(rc) {
    if (!pop) return;
    const W = innerWidth, H = innerHeight;
    if (!rc) { pop.style.left = '10px'; pop.style.bottom = '90px'; return; }
    const left = rc.left + rc.width / 2 < W / 2, up = rc.top > H / 2;
    pop.style.left = left ? Math.max(10, rc.left) + 'px' : 'auto'; pop.style.right = left ? 'auto' : Math.max(10, W - rc.right) + 'px';
    pop.style.bottom = up ? (H - rc.top + 10) + 'px' : 'auto'; pop.style.top = up ? 'auto' : (rc.bottom + 10) + 'px';
  }
  function close() { pop?.remove(); pop = null; clearInterval(timer); showLog = false; }
  function open(rc) {
    if (!active()) return;
    close(); pick = 0; all = false;
    pop = document.createElement('section'); pop.className = 'wn-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', '誰在看');
    pop.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.matches('[data-wn-close]')) return close();
      if (b.dataset.wnPick != null) { pick = Number(b.dataset.wnPick); return paint(); }
      if (b.matches('[data-wn-all]')) { all = !all; pick = 0; return paint(); }
      if (b.matches('[data-wn-log]')) { showLog = !showLog; paint(); if (showLog) { try { log = (await call({op:'watchers', log:true})).edits || []; } catch { log = []; } paint(); } }
    });
    document.body.append(pop); place(rc); paint();
    load(true).then(paint, e => { if (pop) pop.innerHTML = '<header><b>誰在看</b><button type="button" class="wn-x" data-wn-close aria-label="關閉">✕</button></header><p>' + h(e.message) + '</p>'; });
    timer = setInterval(() => { if (!pop) return clearInterval(timer); if (!document.hidden) load(false).then(paint, () => {}); }, 60e3);
  }
  document.addEventListener('pointerdown', e => { if (!pop) return; const p = e.composedPath(); if (p.includes(pop) || p.some(el => el?.classList?.contains?.('ah-menu') || el?.classList?.contains?.('abi-fab'))) return; close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) close(); });
  return {open, close, count, peek: () => load(false), sync: () => { if (!active()) close(); }, html: () => ''};
}
