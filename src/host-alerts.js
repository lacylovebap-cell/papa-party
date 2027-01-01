// 12.28-ALERT.1 主持看板通知：三種聲音、按鍵聲、旁邊的通知浮窗、電腦分頁標題閃爍。
// 桌機網頁看板、手機網頁看板、PA Party 主持氣泡（嵌同一個看板）共用這一份。
//  1. 有人點歌、提歌（玩家在 PA Party 點的，聯動到看板）：「叮—咚—」兩聲，一秒多
//  2. 系統提醒（05 分確認人員、55 分快換檔、整點換檔填收益）：「噹—噹—」兩下
//  3. 其他新消息（玩家自己取消、跨檔還沒唱完的歌）：「啵—啵—」兩聲，大約一秒
//  主播、主持自己登記的（幫忙點歌、自己取消）不響、不進浮窗；主持按數字、按鈕只有很短的「滴」一聲（可關）。
// 聲音用瀏覽器自己合成，不用下載音檔，不多花流量。
const LS_KEY = 'papa-host-keysound';
// 12.28-SHARE.100 主持音效音量加大約一倍（放背景時電腦上聽不太到）
// 12.28-SHARE.101 通知彈窗改成螢幕正中間小小一則、半透明果凍感，不用點、沒有按鈕，看 5 秒自己消失
// 12.28-SHARE.98 怕怕自己在試聽頁挑的（同一格式：[頻率, 開始秒, 長度, 波形, 滑到的頻率, 音量]；'n' 開頭是噪音敲擊 [n, 開始, 長度, 濾波頻率, 音量]）
//   按鍵：點擊＝小泡泡、加＝木頭叩、減＝水滴、長按＝長長嗡
//   主持：有人點歌提歌＝魔法棒、系統提醒＝電子嗶嗶、取消跨檔＝嘆氣
const SND = {
  song: [[600, 0, 0.5, 'sine', 2400, 0.45], [2400, 0.45, 0.6, 'sine', 0, 0.45], [3200, 0.5, 0.5, 'sine', 0, 0.22]],
  popup: [[1800, 0, 0.18, 'square', 0, 0.22], [1800, 0.3, 0.18, 'square', 0, 0.22], [1800, 0.6, 0.18, 'square', 0, 0.22]],
  other: [[700, 0, 1.1, 'triangle', 350, 0.65]],
  tap: [[500, 0, 0.09, 'sine', 1400, 0.3]],
  plus: [[900, 0, 0.05, 'triangle', 600, 0.35], ['n', 0, 0.03, 2000, 0.15]],
  minus: [[1400, 0, 0.1, 'sine', 600, 0.3]],
  hold: [[520, 0, 0.35, 'triangle', 1040, 0.2]],
};
SND.key = SND.tap;
SND.say = SND.popup; // 1.1-PRE.10 歌手傳話來：跟系統提醒同一種「嗶嗶」，但每一句都算一件事（每句響一次）
const KEYS = ['tap', 'plus', 'minus', 'hold', 'key'];

// 12.28-SHARE.96「只響一次」：同一台裝置上，網頁看板、PA Party、PA Party 裡的看板、主持氣泡、兩種推播，
//   同一件事只響一種聲音、只跳一則通知。大家共用同一本「這件事響過了沒」（瀏覽器的 Cache，推播背景程式也看得到）。
//   一件事的認法：有人點歌／提歌＝song:主播名、取消或跨檔＝other:主播名、系統提醒＝popup（同一個時間點只有一則）。
const RING_CACHE = 'papa-host-ring', PARTY_LS = 'papa-host-party';
const RING_TTL = {song: 45e3, other: 45e3, popup: 150e3, say: 600e3}; // say 用那一句的編號認，留久一點，晚到的推播才不會再響
export const KEY_KINDS = KEYS;
export const hostKey = (kind, name) => kind === 'popup' ? 'popup' : kind + ':' + String(name || '').trim();
// PA Party 裡「主持」類通知的文字 → 哪一種聲音（跟 sw.js 同一套）
export function noticeKind(body) {
  const b = String(body || '').replace(/^趴趴踢｜/, '').replace(/^【[^】]*】\s*/, '');
  if (/^(⏰|⏳|🕐)/.test(b)) return 'popup';
  return /取消|跨檔/.test(b) ? 'other' : 'song';
}
// 搶「這件事由我響」：搶到才響；別人（別的分頁、推播）已經響過就不響。回傳 true＝搶到
export async function claimRing(key, kind, dry = false) {
  const ttl = RING_TTL[kind] || 45e3, url = '/__papa-host-ring/' + encodeURIComponent(key);
  const run = async () => {
    try {
      if (typeof caches === 'undefined') throw 0;
      const c = await caches.open(RING_CACHE), r = await c.match(url);
      if (r && Date.now() - Number(await r.text()) < ttl) return false;
      if (!dry) await c.put(url, new Response(String(Date.now())));
      return true;
    } catch {
      try {
        const m = JSON.parse(localStorage.getItem(RING_CACHE) || '{}');
        if (m[key] && Date.now() - m[key] < ttl) return false;
        if (!dry) { m[key] = Date.now(); for (const k in m) if (Date.now() - m[k] > 300e3) delete m[k]; localStorage.setItem(RING_CACHE, JSON.stringify(m)); }
      } catch {}
      return true;
    }
  };
  try { if (navigator.locks && !dry) return await navigator.locks.request(RING_CACHE, run); } catch {}
  return run();
}
// PA Party 開在這台嗎（PA Party 每 30 秒報一次）：自己的歌交給 PA Party 響原本的音效
export function partyHere(name) {
  try {
    const p = JSON.parse(localStorage.getItem(PARTY_LS) || 'null');
    if (!p || Date.now() - p.at > 100e3 || !name || p.name !== name) return false;
    return !!(p.vis || p.sub); // 開在畫面上會自己響；放在後面但這台有 PA Party 推播，系統通知會響
  } catch { return false; }
}
export function partyBeat(info) { try { localStorage.setItem(PARTY_LS, JSON.stringify({...info, at: Date.now()})); } catch {} }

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
  let noise = null;
  function tone(kind) {
    const a = ctx(); if (!a || a.state !== 'running') return false;
    const now = a.currentTime + 0.02;
    for (const p of SND[kind] || []) {
      if (p[0] === 'n') { // 敲擊聲：一小段噪音
        try {
          const [, at, dur, fq, vol] = p, t = now + at;
          if (!noise) { noise = a.createBuffer(1, a.sampleRate >> 2, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
          const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
          s.buffer = noise; fl.type = 'bandpass'; fl.frequency.value = fq;
          g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          s.connect(fl); fl.connect(g); g.connect(a.destination); s.start(t); s.stop(t + dur + 0.02);
        } catch {}
        continue;
      }
      const [f, at, dur, type, f2, vol] = p;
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
  const ready = () => !!ac && ac.state === 'running';
  // 一件事只響一次：這台已經有人響過就不響；這一頁還不能出聲（沒點過）就不搶，讓別人或系統通知響
  async function ringOnce(key, kind, quiet = false) {
    if (!ready()) { ctx(); if (!ready()) return (await claimRing(key, kind, true)) ? 'mute' : 'dup'; }
    if (!(await claimRing(key, kind))) return 'dup';
    if (!quiet) tone(kind); return 'played';
  }
  return {tone, unlock, ringOnce, get ready() { return ready(); }};
}

// own(主播名)：這首是不是這台主持自己的歌、而且 PA Party 會在這台響（是的話看板不響，交給 PA Party 原本的音效）
export function createAlerts({embed = false, soundOn = () => true, pushOn = () => false, own = () => false, esc = s => String(s ?? ''), avoid = '.hc-modal .box'} = {}) {
  let base = null, items = [], flashTimer = 0, flashOn = false, origTitle = '', titleText = '';
  const snd = createSound();
  let keyOn = true; try { keyOn = localStorage.getItem(LS_KEY) !== '0'; } catch {}

  // ---------- 聲音 ----------
  // 12.28-SHARE.95 在 PA Party 主持氣泡裡：交給外面的 PA Party 響（使用者點的是 PA Party 畫面，氣泡裡的看板沒被點過，瀏覽器不准它出聲）
  function tone(kind) {
    if (embed) { try { parent.postMessage({type: 'papa-host-sound', kind}, location.origin); return true; } catch { return false; } }
    return snd.tone(kind);
  }
  // 12.28-SHARE.96 響一件事（keys：這次有哪幾件事，例如兩位主播同時有人點歌）：整台只響一次。
  //   在氣泡裡交給外面的 PA Party 去搶；自己的歌（names 對到 own）不響。回傳 Promise：'played' 響了／'dup' 別人響過／'mute' 沒響
  async function ringKeys(kind, items) {
    if (!soundOn()) return 'mute';
    if (embed) { try { parent.postMessage({type: 'papa-host-sound', kind, items}, location.origin); } catch {} return 'played'; }
    const mine = items.filter(it => !(kind !== 'popup' && kind !== 'say' && own(it.name)));
    if (!mine.length) return 'dup';
    let res = 'dup';
    for (const it of mine) {
      const r = await snd.ringOnce(hostKey(kind, it.name), kind, res === 'played');
      if (r === 'played') { if (kind !== 'say') return r; res = r; continue; } // 一次只響一聲；其他幾件也算這一聲（傳話的每一句都要記下來，推播才不會再響）
      if (r === 'mute' && res !== 'played') res = 'mute';
    }
    return res;
  }
  // 看板放在後面、這台又開了系統推播：交給系統通知響，看板不另外響（免得兩次）
  function ring(kind, items = [{name: ''}]) {
    if (!soundOn()) return Promise.resolve('mute');
    if (!embed && document.hidden && pushOn()) return Promise.resolve('mute');
    return ringKeys(kind, items);
  }
  // 按鍵聲：點擊、加、減、長按各一種
  function key(kind = 'tap') { if (keyOn) tone(KEYS.includes(kind) ? kind : 'tap'); }
  function setKey(on) { keyOn = !!on; try { localStorage.setItem(LS_KEY, keyOn ? '1' : '0'); } catch {} paint(); if (keyOn) tone('tap'); }

  // ---------- 浮窗：剛剛的通知 ----------
  // 12.28-SHARE.101 怕怕：螢幕正中間一個小小的果凍感彈窗（半透明毛玻璃、輕輕彈出來），一次一則；
  //   不用點、也沒有按鈕：畫面真的在看（分頁在前面、電腦視窗在用；氣泡要打開看得到）累積 5 秒就自己消失，切走就暫停，接著換下一則
  let box = null, seenTimer = 0, shownId = '';
  const SEEN_MS = 5000;
  // 1.2-SHARE.109 怕怕：小框不要疊在大視窗（填收益、代班、對話框……）上擋到字。
  //   有大視窗開著：小框移到視窗上面的空位，上面不夠就放下面；上下都沒位子就先藏起來（不算看過），視窗關掉再出來
  function place() {
    if (!box || box.hidden) return true;
    const st = box.style || (box.style = {}), m = avoid && document.querySelector?.(avoid), r = m?.getBoundingClientRect?.();
    if (!r || !(r.height > 0)) { st.top = ''; st.visibility = ''; return true; }
    const th = box.offsetHeight || 64, gap = 12, H = window.innerHeight || document.documentElement?.clientHeight || 0;
    if (r.top - gap * 2 >= th) st.top = (r.top - gap - th / 2) + 'px';
    else if (H - r.bottom - gap * 2 >= th) st.top = (r.bottom + gap + th / 2) + 'px';
    else { st.visibility = 'hidden'; return false; }
    st.visibility = ''; return true;
  }
  const viewing = () => {
    if (document.hidden || !box || box.hidden) return false;
    if (!place()) return false;
    if (!embed && typeof document.hasFocus === 'function' && !document.hasFocus()) return false;
    const r = box.getBoundingClientRect?.(); return !r || (r.width > 0 && r.height > 0);
  };
  function tickSeen() {
    if (!items.length) { clearInterval(seenTimer); seenTimer = 0; return; }
    if (!viewing()) return;
    const it = items[0]; it.seen = (it.seen || 0) + 250;
    if (it.seen >= SEEN_MS) { items.shift(); paint(); flash(); }
  }
  function watchSeen() { if (!seenTimer && items.length) seenTimer = setInterval(tickSeen, 250); }
  function paint() {
    if (!box) { box = document.createElement('aside'); box.className = 'ha-box'; box.setAttribute('aria-label', '剛剛的通知'); box.setAttribute('aria-live', 'polite'); document.body.append(box); }
    if (!items.length) { box.hidden = true; box.innerHTML = ''; shownId = ''; return; }
    const it = items[0];
    if (shownId === it.id && !box.hidden) { const c = box.querySelector?.('.ha-n'); if (c) c.textContent = items.length > 1 ? '+' + (items.length - 1) : ''; place(); return; }
    shownId = it.id; box.hidden = false;
    box.innerHTML = '<div class="ha-toast ha-' + it.kind + '"><i aria-hidden="true"></i><span><b>' + esc(it.title) + '</b>' +
      (it.body ? '<span>' + esc(it.body) + '</span>' : '') + '</span><em class="ha-n">' + (items.length > 1 ? '+' + (items.length - 1) : '') + '</em></div>';
    place();
  }
  const seenIds = new Set();
  function add(kind, title, body, id) {
    if (id && (items.some(x => x.id === id) || seenIds.has(id))) return false;
    if (id) { seenIds.add(id); if (seenIds.size > 300) seenIds.clear(); }
    const d = new Date();
    items.unshift({kind, title, body, id: id || kind + ':' + d.getTime() + ':' + Math.random().toString(36).slice(2, 6), t: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')});
    if (items.length > 30) items.length = 30;
    paint(); flash(); watchSeen();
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
    const song = [], other = [];
    for (const [k, f] of now) {
      const was = base.get(k);
      if (was === f.verb) continue;
      base.set(k, f.verb);
      if (!show(f)) continue;
      const songs = f.songs || '';
      if (was == null && (f.verb === 'live' || f.verb === 'pull')) {
        if (f.by === 'staff') continue; // 主播、主持幫忙登記的不通知
        if (expect > 0 && Date.now() - expectAt < 90e3) { expect--; continue; } // 推播剛報過這首（已響、已進浮窗）
        song.push({name: f.streamer || ''}); add('song', (f.streamer || '主播') + ' 有人' + (f.verb === 'pull' ? '提歌' : '點歌'), (f.who || '有人') + ' ' + (f.verb === 'pull' ? '提了' : '點了') + ' ' + songs, 'f:' + k);
      } else if (f.verb === 'cancel') {
        if (f.cancelBy === 'staff' || (was == null && f.by === 'staff')) continue; // 主播、主持自己取消的不通知
        other.push({name: f.streamer || ''}); add('other', (f.streamer || '主播') + ' 有人取消', (f.who || '有人') + ' 取消了 ' + songs, 'c:' + k);
      } else if (f.verb === 'carry' && was != null) {
        other.push({name: f.streamer || ''}); add('other', (f.streamer || '主播') + ' 跨檔唱完', songs, 'x:' + k);
      }
    }
    if (song.length) { lastSongAt = Date.now(); ring('song', song); } else if (other.length) ring('other', other);
  }
  // 系統提醒（05 分、55 分、整點換檔）：跳出提醒視窗時一起響；伺服器推來的同一則不重複
  const hourKey = () => { const d = new Date(); return d.getDate() + '-' + d.getHours(); };
  const popupId = title => 'p:' + title + ':' + hourKey();
  // open：同一句話的大視窗正開著（例如整點填收益），只響、不跳小框；推播晚到的同一則也不再跳
  function popup(title, body, id, open = false) {
    const k = id || popupId(title);
    if (open ? !items.some(x => x.id === k) && !seenIds.has(k) && seenIds.add(k) : add('popup', title, body || '', k)) ring('popup');
  }
  // 1.1-PRE.10 歌手傳話來：每一句響一次；對話框正開著（open）就只響、不跳小框。list：[{id 編號, title, body, tag 小框的認法, open}]
  function say(list) {
    const fresh = list.filter(x => x.open ? !seenIds.has(x.tag) && seenIds.add(x.tag) : add('popup', x.title, x.body || '', x.tag));
    if (fresh.length) ring('say', fresh.map(x => ({name: x.id})));
  }
  // 傳話的推播到了：quiet＝畫面在背景，交給系統推播出聲
  async function sayPush(x, quiet) {
    if (x.open) seenIds.add(x.tag); else add('popup', x.title, x.body || '', x.tag);
    return quiet || !soundOn() ? false : (await ringKeys('say', [{name: x.id}])) !== 'mute';
  }
  // 已經點進去看了：同一件事的那幾則收掉，不要擋到打字
  function drop(head) { const n = items.length; items = items.filter(x => !x.id.startsWith(head)); if (items.length !== n) { paint(); flash(); } }
  // 推播到了（12.28）：看板自己響這一種聲音、進浮窗，放在後面也響（系統通知就改成不出聲，見 sw.js）。回傳有沒有響
  let expect = 0, expectAt = 0, lastSongAt = 0;
  // 12.28-SHARE.96 推播帶來主播名（name）：同一件事整台只響一次。回傳 Promise<boolean>：這台已經響了（看板響的或別人響過）
  // 12.28-SHARE.104 quiet：畫面在背景時不自己響（背景的聲音不一定出得來），交給系統推播帶聲音
  async function fromPush(kind, title, body, id, name = '', quiet = false) {
    if (!SND[kind] || KEYS.includes(kind)) return false;
    if (kind === 'song' && Date.now() - lastSongAt < 20e3) return true; // 看板自己剛響過這首
    if (kind !== 'popup' && own(name)) return true; // 自己的歌：PA Party 響
    add(kind, title || '', body || '', kind === 'popup' ? popupId(title) : 'push:' + id);
    if (kind === 'song') { expect++; expectAt = Date.now(); }
    if (quiet || !soundOn()) return false;
    return (await ringKeys(kind, [{name}])) !== 'mute';
  }
  const notify = (kind, title, body, id, name) => fromPush(kind, title, body, id, name);
  // 換到別的小時（看之前的小時、換檔）：重新認一次，不要把舊的當新的響
  function reset() { base = null; }
  paint();
  return {track, popup, say, sayPush, drop, notify, fromPush, reset, key, ring, tone, setKey, get keyOn() { return keyOn; }, get soundReady() { return embed || snd.ready; }};
}
