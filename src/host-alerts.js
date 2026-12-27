// 12.28-ALERT.1 主持看板通知：三種聲音、按鍵聲、旁邊的通知浮窗、電腦分頁標題閃爍。
// 桌機網頁看板、手機網頁看板、PA Party 主持氣泡（嵌同一個看板）共用這一份。
//  1. 有人點歌、提歌（玩家在 PA Party 點的，聯動到看板）：「叮咚」兩聲
//  2. 系統提醒（05 分確認人員、55 分快換檔、整點換檔填收益）：「噹—噹—」兩下
//  3. 其他新消息（玩家自己取消、跨檔還沒唱完的歌）：「啵」一聲
//  主播、主持自己登記的（幫忙點歌、自己取消）不響、不進浮窗；主持按數字、按鈕只有很短的「滴」一聲（可關）。
// 聲音用瀏覽器自己合成，不用下載音檔，不多花流量。
const LS_KEY = 'papa-host-keysound';
const SND = {
  song: [[1319, 0, 0.35], [1047, 0.18, 0.5]],
  popup: [[784, 0, 0.7], [1568, 0, 0.5, 'sine', 0, 0.08], [784, 0.75, 0.9], [1568, 0.75, 0.6, 'sine', 0, 0.08]],
  other: [[620, 0, 0.09, 'sine', 260, 0.35]],
  key: [[1760, 0, 0.05, 'sine', 0, 0.1]],
};
const MAX_CARDS = 3;

// 合成聲音（看板和 PA Party 主持氣泡共用）：要先點過畫面才准出聲，第一次點畫面時就準備好
export function createSound() {
  let ac = null;
  function ctx() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    if (!ac) { try { ac = new C(); } catch { return null; } }
    if (ac.state === 'suspended') ac.resume?.().catch(() => {});
    return ac;
  }
  const unlock = () => { ctx(); };
  addEventListener('pointerdown', unlock, {passive: true, capture: true});
  addEventListener('keydown', unlock, {passive: true, capture: true});
  function tone(kind) {
    const a = ctx(); if (!a || a.state !== 'running') return false;
    const now = a.currentTime + 0.02;
    for (const [f, at, dur, type, f2, vol] of SND[kind] || []) {
      try {
        const o = a.createOscillator(), g = a.createGain(), t = now + at;
        o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
        if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.03);
      } catch {}
    }
    return true;
  }
  return {tone, unlock, get ready() { return !!ac && ac.state === 'running'; }};
}

export function createAlerts({embed = false, soundOn = () => true, pushOn = () => false, esc = s => String(s ?? '')} = {}) {
  let base = null, items = [], flashTimer = 0, flashOn = false, origTitle = '', titleText = '';
  const snd = createSound();
  let keyOn = true; try { keyOn = localStorage.getItem(LS_KEY) !== '0'; } catch {}

  // ---------- 聲音 ----------
  // 12.28-SHARE.95 在 PA Party 主持氣泡裡：交給外面的 PA Party 響（使用者點的是 PA Party 畫面，氣泡裡的看板沒被點過，瀏覽器不准它出聲）
  function tone(kind) {
    if (embed) { try { parent.postMessage({type: 'papa-host-sound', kind}, location.origin); return true; } catch { return false; } }
    return snd.tone(kind);
  }
  // 看板放在後面、這台又開了系統推播：交給系統通知響，看板不另外響（免得兩次）
  function ring(kind) {
    if (!soundOn()) return;
    if (document.hidden && pushOn()) return;
    tone(kind);
  }
  function key() { if (keyOn) tone('key'); }
  function setKey(on) { keyOn = !!on; try { localStorage.setItem(LS_KEY, keyOn ? '1' : '0'); } catch {} paint(); if (keyOn) tone('key'); }

  // ---------- 浮窗：剛剛的通知，點一下就消失 ----------
  let box = null;
  function paint() {
    if (!box) { box = document.createElement('aside'); box.className = 'ha-box'; box.setAttribute('aria-label', '剛剛的通知'); box.setAttribute('aria-live', 'polite'); document.body.append(box); box.addEventListener('click', onClick); }
    if (!items.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    const shown = items.slice(0, MAX_CARDS), more = items.length - shown.length;
    box.innerHTML = '<div class="ha-hd"><b>剛剛的通知 ' + items.length + '</b><button type="button" class="ha-all" data-ha-all>全部看過</button></div>' +
      shown.map(it => '<button type="button" class="ha-card ha-' + it.kind + '" data-ha-id="' + esc(it.id) + '"><i aria-hidden="true"></i><span><b>' + esc(it.title) + '</b>' +
        (it.body ? '<span>' + esc(it.body) + '</span>' : '') + '<small>' + esc(it.t) + '・點一下就消失</small></span></button>').join('') +
      (more > 0 ? '<p class="ha-more">還有 ' + more + ' 則，點掉上面的就會出現</p>' : '') +
      '<button type="button" class="ha-key" data-ha-key aria-pressed="' + keyOn + '">按鍵聲：' + (keyOn ? '開' : '關') + '</button>';
  }
  function onClick(e) {
    e.stopPropagation();
    if (e.target.closest('[data-ha-all]')) { items = []; paint(); flash(); return; }
    if (e.target.closest('[data-ha-key]')) { setKey(!keyOn); return; }
    const c = e.target.closest('[data-ha-id]'); if (!c) return;
    items = items.filter(x => x.id !== c.dataset.haId); paint(); flash();
  }
  const seenIds = new Set();
  function add(kind, title, body, id) {
    if (id && (items.some(x => x.id === id) || seenIds.has(id))) return false;
    if (id) { seenIds.add(id); if (seenIds.size > 300) seenIds.clear(); }
    const d = new Date();
    items.unshift({kind, title, body, id: id || kind + ':' + d.getTime() + ':' + Math.random().toString(36).slice(2, 6), t: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')});
    if (items.length > 30) items.length = 30;
    paint(); flash();
    return true;
  }

  // ---------- 電腦網頁：看板在背景時分頁標題一直閃，點回來才停 ----------
  function flash() {
    if (embed) return; // 氣泡裡：分頁是 PA Party 的，交給 PA Party 自己的通知
    const want = document.hidden && items.length > 0;
    if (!want) {
      if (flashTimer) { clearInterval(flashTimer); flashTimer = 0; }
      if (origTitle) { document.title = origTitle; origTitle = ''; }
      return;
    }
    const top = items[0];
    titleText = '（' + items.length + '）' + (top.kind === 'song' ? '有人點歌！' : top.kind === 'popup' ? top.title.replace(/^\S+\s/, '') : '有新消息');
    if (!origTitle) origTitle = document.title;
    if (flashTimer) return;
    flashOn = false;
    const step = () => { flashOn = !flashOn; document.title = flashOn ? titleText : origTitle; };
    step(); flashTimer = setInterval(step, 1000); // 放在後面時瀏覽器會放慢計時，最慢一分鐘換一次，但標題會一直停在「（幾則）」
  }
  document.addEventListener('visibilitychange', flash);
  addEventListener('focus', flash);

  // ---------- 看點歌通知有沒有新的 ----------
  // 每一筆用「主播＋第一次點的時間」認；第一次讀到的全部當成舊的，不響
  const keyOf = f => f.streamerId + '@' + f.at;
  // show：這一筆現在有沒有出現在看板的通知上（只響看得到的那幾位主播）
  function track(feed, show = () => true) {
    const now = new Map(feed.map(f => [keyOf(f), f]));
    if (!base) { base = new Map([...now].map(([k, f]) => [k, f.verb])); return; }
    let song = 0, other = 0;
    for (const [k, f] of now) {
      const was = base.get(k);
      if (was === f.verb) continue;
      base.set(k, f.verb);
      if (!show(f)) continue;
      const songs = f.songs || '';
      if (was == null && (f.verb === 'live' || f.verb === 'pull')) {
        if (f.by === 'staff') continue; // 主播、主持幫忙登記的不通知
        if (expect > 0 && Date.now() - expectAt < 90e3) { expect--; continue; } // 推播剛報過這首（已響、已進浮窗）
        song++; add('song', (f.streamer || '主播') + ' 有人' + (f.verb === 'pull' ? '提歌' : '點歌'), (f.who || '有人') + ' ' + (f.verb === 'pull' ? '提了' : '點了') + ' ' + songs, 'f:' + k);
      } else if (f.verb === 'cancel') {
        if (f.cancelBy === 'staff' || (was == null && f.by === 'staff')) continue; // 主播、主持自己取消的不通知
        other++; add('other', (f.streamer || '主播') + ' 有人取消', (f.who || '有人') + ' 取消了 ' + songs, 'c:' + k);
      } else if (f.verb === 'carry' && was != null) {
        other++; add('other', (f.streamer || '主播') + ' 跨檔唱完', songs, 'x:' + k);
      }
    }
    if (song) { lastSongAt = Date.now(); ring('song'); } else if (other) ring('other');
  }
  // 系統提醒（05 分、55 分、整點換檔）：跳出提醒視窗時一起響；伺服器推來的同一則不重複
  const hourKey = () => { const d = new Date(); return d.getDate() + '-' + d.getHours(); };
  function popup(title, body) { if (add('popup', title, body || '', 'p:' + title + ':' + hourKey())) ring('popup'); }
  // 推播到了（12.28）：看板自己響這一種聲音、進浮窗，放在後面也響（系統通知就改成不出聲，見 sw.js）。回傳有沒有響
  let expect = 0, expectAt = 0, lastSongAt = 0;
  function fromPush(kind, title, body, id) {
    if (!SND[kind] || kind === 'key') return false;
    if (kind === 'song' && Date.now() - lastSongAt < 20e3) return true; // 看板自己剛響過這首
    const added = add(kind, title || '', body || '', kind === 'popup' ? 'p:' + title + ':' + hourKey() : 'push:' + id);
    if (!added) return true;
    if (kind === 'song') { expect++; expectAt = Date.now(); }
    return soundOn() ? tone(kind) : false;
  }
  const notify = (kind, title, body, id) => fromPush(kind, title, body, id);
  // 換到別的小時（看之前的小時、換檔）：重新認一次，不要把舊的當新的響
  function reset() { base = null; }
  paint();
  return {track, popup, notify, fromPush, reset, key, ring, tone, setKey, get keyOn() { return keyOn; }, get soundReady() { return embed || snd.ready; }};
}
