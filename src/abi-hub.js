// 12.31-HUB.1 三顆氣泡變一顆阿碧（玩家、主播、總裁一起）＋阿碧播報。
// 怕怕：主持、阿碧、訊息三顆在一起很亂，合成一顆阿碧；有事阿碧自己探頭講一句，像播報員。
// 做法：原本的訊息、主持氣泡、小遊戲縮小那顆都還在（功能、聲音、推播、未讀、打開後的視窗全部照舊），
//   只是藏起來、疊在阿碧下面；按阿碧冒出小選單，按哪個就打開原本那一個。
//   - 勾選主持時：阿碧旁邊一直掛一顆小麥克風，一按直接開主持看板。
//   - 播報：通知原本跳的那行小提示（toast），改成阿碧探頭講；一次一句、排隊講，同一個人連傳合成一句，
//     幾秒後收回。不多響聲音、不多推播，關掉的通知、勿擾時間照原本的規則（本來就不會跳的，阿碧也不講）。
//   - 主持看板開著時，主持的事看板自己會跳小框，阿碧不再講一次。
//   - 打字、開著小遊戲或其他視窗時，阿碧的話縮小放在阿碧上面，不蓋住重要的地方。
// 1.01-EASY.1 「更多」改叫「娛樂」，裡面只有小遊戲、玩雪、星座運勢；通知跟「訊息」是同一頁，不再另外放一個。
// 12.31-HUB.2 第二批：選單多「更多」（小遊戲、玩雪、星座運勢，照角色）；跟阿碧說「我要玩小遊戲」「打開通知」，
//   用現成字詞判斷直接帶過去，不叫 AI、不扣次數。說要聽歌、點歌的照舊問阿碧。原本的按鈕入口都還在。
// 1.2-CLEAR.1 「阿碧剛剛講過」右邊多一顆「清空」：只清這張清單，訊息、通知、點歌、未讀數字都不動。
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SAY_MS = 4500, GAP_MS = 450;
// 種類：圖示＋顏色（白字在上面，深淺色都看得清楚）
const KIND = {
  message: ['msg', '#2f78c4'], board: ['msg', '#2f78c4'],
  live: ['song', '#c4466f'], saved: ['song', '#c4466f'],
  cancel: ['x', '#6b6478'], failed: ['x', '#6b6478'],
  ready: ['bell', '#2f8463'], call: ['bell', '#b8690f'], accepted: ['check', '#2f8463'], completed: ['check', '#2f8463'],
  host: ['mic', '#b8690f'], confirm: ['song', '#b8690f'], announcement: ['pin', '#8a4fb0'], achievement: ['star', '#a8820a'], wish: ['star', '#a8820a']
};
const ICON = {
  msg: '<path d="M4 5h16v11H9l-5 4z"/>',
  song: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  game: '<rect x="3" y="8" width="18" height="10" rx="4"/><path d="M8 11v4M6 13h4"/><circle cx="16" cy="13" r="1"/>',
  spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2"/>',
  fun: '<path d="M12 3v3M4 10l8-5 8 5z"/><path d="M6 10v9M12 10v9M18 10v9M4 20h16"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  pin: '<path d="M4 10v4h3l8 5V5l-8 5z"/><path d="M18.5 9.5a3.5 3.5 0 0 1 0 5"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'
};
const svg = (k, size = 18) => '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[k] + '</svg>';
// 通知內文開頭是「主播名｜」就去掉
const strip = n => { const b = String(n?.body || ''), name = String(n?.streamer_name || ''); const m = b.match(/^(.+?)\s*[|｜]\s*/); return m && (!name || m[1].trim() === name) ? b.slice(m[0].length) : b; };

// 跟阿碧說要去哪：說到這些字、又不是要聽歌點歌，就直接帶過去（k 對到下面選單和「娛樂」的項目）
const WORDS = [
  ['game', /小遊戲|遊戲屋|玩遊戲|玩小遊|骰子遊戲/],
  ['snow', /玩雪|堆雪|雪人|雪地|砸雪|雪球/],
  ['zodiac', /星座|運勢/],
  ['msg', /訊息|私訊|聊天室|通知/],
  ['host', /主持|麥序/],
  ['who', /誰在看/]
];
const SONG = /聽|唱|點歌|點一首|推薦|歌單|哪首|什麼歌|的歌/;
const GO = /打開|開啟|開一下|帶我|我要|我想|去|進|玩|看|在哪|怎麼開|叫出/;

export function createAbiHub({document, window = globalThis, role, abi, messenger, hostMode, notifications, whoNow, openGame = null, places = () => [], spot = () => null, pre = () => false}) {
  let mounted = false, menu = null, bubble = null, card = null, mic = null, badge = null, cur = null, queue = [], log = [], timer = 0, down = null, shown = [], hold = 0;
  const fab = () => document.querySelector('.abi-fab');
  const later = fn => setTimeout(() => { try { fn(); } catch {} }, 0);
  const r = () => { try { return role() || ''; } catch { return ''; } };
  const on = () => { const f = fab(); return !!r() && !!f && !f.hidden; };
  const you = () => r() === 'player' ? '你' : '妳';
  const hosting = () => r() !== 'player' && !!hostMode?.hosting;
  const gameBubble = () => document.getElementById('gm-bubble');
  const gameMin = () => { const b = gameBubble(); return !!b && !b.hidden; };

  function mount() {
    if (mounted) return; mounted = true;
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('./abi-hub.css?v=1.2-CLEAR.1', import.meta.url).href; document.head.append(css);
    // 按阿碧：冒出小選單（取代原本直接打開聊天）；拖曳照舊
    document.addEventListener('pointerdown', e => { const f = fab(); if (f && e.composedPath().includes(f)) down = {x: e.clientX, y: e.clientY}; }, true);
    document.addEventListener('click', e => {
      if (Date.now() < hold) { e.stopImmediatePropagation(); e.preventDefault(); return; } // 剛按完「清空」，清單收掉了：連點的第二下不要按到後面的東西
      const f = fab(); if (!on() || !f || !e.composedPath().includes(f)) return;
      const moved = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6; down = null;
      e.stopImmediatePropagation(); e.preventDefault();
      if (moved) return;
      menu ? closeMenu() : openMenu();
    }, true);
    document.addEventListener('pointerdown', e => { if (!menu || Date.now() < hold) return; const p = e.composedPath(); if (p.includes(menu) || p.includes(fab())) return; closeMenu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu) closeMenu(); });
    addEventListener('resize', () => { align(); if (menu) placeMenu(); });
    // 原本跳 toast 的通知，改由阿碧講（notifications.js 先問這裡；回 false 就照舊跳 toast）
    window.__abiSay = n => { try { return say(n); } catch { return false; } };
    setInterval(tick, 2000);
  }

  // 藏起來的原本氣泡疊在阿碧下面，打開的視窗才會出現在阿碧旁邊
  function align() {
    const f = fab(); if (!on() || !f) return;
    const rc = f.getBoundingClientRect(); if (!rc.width) return;
    for (const el of document.querySelectorAll('.pm-fab,.host-fab')) { el.style.left = rc.left + 'px'; el.style.top = rc.top + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto'; }
    if (mic) { mic.style.left = (rc.left - 14) + 'px'; mic.style.top = (rc.top - 12) + 'px'; }
    if (bubble) placeBubble();
  }

  function count() {
    let n = 0;
    try { n += Number(notifications?.badges?.()?.total) || 0; } catch {}
    try { if (hosting()) n += Number(hostMode?.unread) || 0; } catch {}
    return n;
  }

  function tick() {
    const active = on();
    document.documentElement.classList.toggle('one-abi', active);
    if (!active) { closeMenu(); hideMic(); return; }
    mount(); align();
    const f = fab();
    if (!badge || !f.contains(badge)) { badge = document.createElement('em'); badge.className = 'ah-badge'; f.append(badge); }
    const n = count(); badge.hidden = !n; badge.textContent = n > 99 ? '99+' : String(n);
    f.classList.toggle('ah-host', hosting());
    if (hosting()) showMic(); else hideMic();
    timed();
  }

  // 勾選主持：小麥克風一直掛在阿碧旁邊，一按就開主持看板
  function showMic() {
    if (!mic) {
      mic = document.createElement('button'); mic.type = 'button'; mic.className = 'ah-mic'; mic.setAttribute('aria-label', '打開主持看板');
      mic.innerHTML = svg('mic', 16) + '<em hidden></em>';
      mic.addEventListener('click', () => { closeMenu(); later(() => hostMode?.open?.()); });
      document.body.append(mic); align();
    }
    mic.hidden = false;
    const n = Number(hostMode?.unread) || 0, em = mic.querySelector('em'); em.hidden = !n; em.textContent = n > 99 ? '99+' : String(n);
  }
  function hideMic() { if (mic) mic.hidden = true; }

  function extra() { try { return (places() || []).filter(x => x && x.k && typeof x.run === 'function'); } catch { return []; } }
  function lists() {
    const ro = r(), list = [];
    if (gameMin()) list.push(['game', '回到小遊戲', 'game']);
    if (hosting()) list.push(['host', '主持', 'mic', Number(hostMode?.unread) || 0]);
    list.push(['msg', '訊息', 'msg', Number(notifications?.badges?.()?.total) || 0]);
    list.push(['abi', '問阿碧', 'spark']);
    if (ro === 'boss' && whoNow) list.push(['who', '誰在看' + (whoNow.count?.() ? ' ' + whoNow.count() : ''), 'eye']);
    // 「娛樂」：小遊戲、玩雪、星座運勢；其他每一個都直接寫在外面
    const more = extra().filter(x => !(x.k === 'game' && gameMin())).map(x => [x.k, x.label, x.ic]);
    if (more.length) list.push(['more', '娛樂', 'fun']);
    return {main: list, more};
  }
  function act(k, rc) {
    if (k === 'msg') return messenger?.open?.();
    if (k === 'abi') return abi?.open?.();
    if (k === 'host') return hostMode?.open?.();
    if (k === 'who') return whoNow?.open?.(rc);
    if (k === 'game' && gameMin()) return gameBubble().click();
    const x = extra().find(y => y.k === k); if (x) return x.run();
    if (k === 'game') return openGame?.();
  }
  function paintMenu(sub) {
    const {main, more} = lists(), rows = sub ? more : main;
    shown = sub ? [] : log.slice();
    const heard = shown.length ? '<div class="ah-log"><div class="ah-log-top"><b>阿碧剛剛講過</b><button type="button" role="menuitem" class="ah-clear" data-ah="clear" aria-label="清空阿碧剛剛講過">清空</button></div>' + shown.map((x, i) => '<button type="button" role="menuitem" data-ah-log="' + i + '"><i style="background:' + x.color + '"></i><span>' + h(x.text) + '</span></button>').join('') + '</div>' : '';
    menu.innerHTML = '<div class="ah-items">' + (sub ? '<button type="button" role="menuitem" class="ah-item ah-back" data-ah="back"><span class="ah-lbl">返回</span><span class="ah-ic">' + svg('back', 20) + '</span></button>' : '') + rows.map(([k, label, ic, n]) => '<button type="button" role="menuitem" class="ah-item" data-ah="' + k + '"><span class="ah-lbl">' + h(label) + '</span><span class="ah-ic">' + svg(ic, 20) + (n ? '<em>' + (n > 99 ? '99+' : n) + '</em>' : '') + '</span></button>').join('') + '</div>' + heard;
    placeMenu();
    menu.querySelector(sub ? '[data-ah]:not([data-ah="back"])' : 'button')?.focus?.({preventScroll: true});
  }
  function openMenu() {
    closeMenu(); hideBubble();
    menu = document.createElement('div'); menu.className = 'ah-menu'; menu.setAttribute('role', 'menu');
    menu.addEventListener('click', e => {
      const b = e.target.closest('[data-ah],[data-ah-log]'); if (!b) return;
      if (b.dataset.ahLog != null) { const x = shown[Number(b.dataset.ahLog)]; closeMenu(); return later(() => go(x)); }
      const k = b.dataset.ah;
      if (k === 'more' || k === 'back') { e.stopPropagation(); return paintMenu(k === 'more'); }
      if (k === 'clear') { e.stopPropagation(); return clearLog(); }
      const rc = fab()?.getBoundingClientRect(); closeMenu();
      // 等這次點擊結束才打開（不然原本視窗「點外面就收起」會馬上把它關掉）
      later(() => act(k, rc));
    });
    document.body.append(menu); paintMenu(false);
    whoNow?.peek?.().then(() => { if (menu) { const w = menu.querySelector('[data-ah="who"] .ah-lbl'); if (w) w.textContent = '誰在看' + (whoNow.count() ? ' ' + whoNow.count() : ''); } }).catch(() => {});
  }
  // 跟阿碧說要去哪：回 {reply, run}；不是要去哪就回 null（照原本問阿碧）
  function route(text) {
    if (!on()) return null;
    const t = String(text || '').replace(/[\s，。！？!?,.~～喵呢啦吧啊嗎]/g, '');
    if (!t || t.length > 24) return null;
    // 先看是不是在找某個地方（「冠歌在哪」）；要用的時候才找，找不到就照舊
    let place = null; try { place = spot(t); } catch {}
    if (place) return {reply: '好喵，帶' + you() + '去「' + place.name + '」', run: () => { abi?.close?.(); later(() => place.run()); }};
    if (SONG.test(t)) return null;
    const hit = WORDS.find(([, re]) => re.test(t)); if (!hit) return null;
    if (t.length > 8 && !GO.test(t)) return null;
    const k = hit[0], {main, more} = lists(), all = [...main, ...more];
    if (k === 'host' && !hosting()) return r() === 'player' ? null : {reply: '要先在待播頁勾選「主持」，我才打得開主持看板喵', run: () => {}};
    const row = all.find(x => x[0] === k) || (k === 'game' && gameMin() ? ['game', '小遊戲'] : null);
    if (!row) return null;
    const name = k === 'host' ? '主持看板' : String(row[1]).replace(/^回到/, '').replace(/ \d+$/, '');
    return {reply: '好喵，帶' + you() + '去' + name, run: () => { abi?.close?.(); later(() => act(k, fab()?.getBoundingClientRect())); }};
  }
  function closeMenu() { menu?.remove(); menu = null; }
  // 清空：只清畫面上這幾句，按的當下剛好又講了新的會留著。
  // 清單本來就只記在這一頁；同一件提醒（05 分、55 分、主持先記的）重新整理後阿碧可能再講一次，所以這台記得清過哪幾件，不再放回清單。
  const CLEARED = 'pa-abi-cleared', DAY = 864e5;
  const sameId = x => x.timed ? x.timed : x.kind === 'pre' && x.key && x.key !== 'late' ? 'pre:' + x.key : '';
  function cleared() { try { const v = JSON.parse(window.localStorage.getItem(CLEARED) || '[]'); return Array.isArray(v) ? v.filter(x => Array.isArray(x) && Date.now() - x[1] < DAY) : []; } catch { return []; } }
  function clearLog() {
    const gone = shown.map(sameId).filter(Boolean); log = log.filter(x => !shown.includes(x));
    if (gone.length) try { window.localStorage.setItem(CLEARED, JSON.stringify([...cleared().filter(x => !gone.includes(x[0])), ...gone.map(id => [id, Date.now()])].slice(-60))); } catch {}
    hold = Date.now() + 350; paintMenu(false);
  }
  function placeMenu() {
    const f = fab(); if (!menu || !f) return;
    const rc = f.getBoundingClientRect(), W = innerWidth, H = innerHeight, left = rc.left + rc.width / 2 < W / 2, up = rc.top > H / 2;
    menu.classList.toggle('left', left); menu.classList.toggle('down', !up);
    menu.style.left = left ? Math.max(8, rc.left) + 'px' : 'auto'; menu.style.right = left ? 'auto' : Math.max(8, W - rc.right) + 'px';
    menu.style.top = up ? 'auto' : (rc.bottom + 8) + 'px'; menu.style.bottom = up ? (H - rc.top + 8) + 'px' : 'auto';
  }

  // ---------- 播報 ----------
  function textOf(n) {
    const t = strip(n).replace(/\s+/g, ' ').trim();
    return t.length > 40 ? t.slice(0, 39) + '…' : t;
  }
  function senderOf(n) { const t = strip(n), i = t.indexOf('：'); return i > 0 && i < 20 ? t.slice(0, i) : ''; }
  function say(n) {
    if (!on() || !n) return false;
    if (String(n.entity_id || '').startsWith('pre:') && pre()) return true; // 主持先記的提醒、傳話：由 host-pre-singer.js 帶著按鈕講
    const kind = String(n.entity_id || '').startsWith('host:') ? 'host' : n.type;
    if (kind === 'host' && hostMode?.panelOpen) return true; // 看板開著，看板自己跳小框
    // 公告由 announce.js 來講（帶 open，按了打開那一則），通知那邊同一則就不再講一次
    if (String(n.entity_id || '').startsWith('ann:') && !n.open) return true;
    if (n.type === 'accepted' && /已收到|收到你的/.test(String(n.body || ''))) return false; // 自己剛提的歌：阿碧不講（照原本的小提示）
    const [ic, color] = KIND[kind] || ['bell', 'var(--home-accent,#9a6bce)'];
    const item = {id: n.id, n, kind, ic, color, text: n.open ? String(n.body || '') : textOf(n), from: kind === 'message' ? senderOf(n) : '', count: 1};
    if (item.from) {
      const same = [cur, ...queue].find(x => x && x.kind === 'message' && x.from === item.from);
      if (same) { same.count++; same.text = same.from + '傳了 ' + same.count + ' 則訊息給' + you(); if (same === cur) { if (!log.includes(cur)) log = [cur, ...log].slice(0, 5); paintBubble(); } return true; }
      item.text = item.from + '傳訊息給' + you();
    }
    queue.push(item); if (!cur) next();
    return true;
  }
  function next() {
    if (cur || !queue.length || !on()) return;
    cur = queue.shift(); const id = sameId(cur);
    if (!id || !cleared().some(x => x[0] === id)) log = [cur, ...log.filter(x => x !== cur)].slice(0, 5);
    paintBubble(); fab()?.classList.add('ah-peek');
    clearTimeout(timer); timer = setTimeout(done, cur.ms || (cur.n?.open ? 9000 : SAY_MS));
  }
  function done() { clearTimeout(timer); cur = null; hideBubble(); fab()?.classList.remove('ah-peek'); setTimeout(next, GAP_MS); }
  function hideBubble() { if (bubble) bubble.hidden = true; if (card) card.hidden = true; }
  // 1.1-PRE 阿碧講的話可以帶按鈕（主持先記）：同一個 key 只換內容、不重講；另一邊處理掉了就 untell 收起來
  function tell(x) {
    if (!on()) return false;
    const same = [cur, ...queue].find(q => q?.key === x.key);
    if (same) { const same_ = same.html === x.html; Object.assign(same, x); if (same === cur && !same_) paintBubble(); return true; }
    queue.push({kind: 'pre', ic: 'mic', color: '#b8690f', count: 1, ...x}); if (!cur) next();
    return true;
  }
  function untell(key) { queue = queue.filter(x => x.key !== key); log = log.filter(x => x.key !== key); if (cur?.key === key) done(); }
  function compact() {
    const a = document.activeElement;
    return !!(a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' && !['button', 'checkbox', 'radio'].includes(a.type) || a.isContentEditable)) || !!document.querySelector('dialog[open]');
  }
  function paintBubble() {
    if (!cur) return;
    if (menu) return; // 選單開著先不講，收起來的數字還在
    if (cur.html && !compact()) {
      if (bubble) bubble.hidden = true;
      if (!card) { card = document.createElement('div'); card.className = 'ah-say ah-card'; card.setAttribute('role', 'status'); document.body.append(card); }
      card.hidden = false; card.innerHTML = cur.html; return placeBubble(card);
    }
    if (card) card.hidden = true;
    if (!bubble) {
      bubble = document.createElement('button'); bubble.type = 'button'; bubble.className = 'ah-say';
      bubble.addEventListener('click', () => { const x = cur; done(); later(() => go(x)); });
      document.body.append(bubble);
    }
    bubble.hidden = false; bubble.classList.toggle('small', compact());
    bubble.innerHTML = '<span class="ah-dot" style="background:' + cur.color + '">' + svg(cur.ic, 15) + '</span><span class="ah-txt">' + h(cur.text) + '</span>';
    bubble.setAttribute('aria-label', cur.text);
    placeBubble();
  }
  function placeBubble(el = cur?.html && card && !card.hidden ? card : bubble) {
    const bubble = el, f = fab(); if (!bubble || !f) return;
    const rc = f.getBoundingClientRect(), W = innerWidth, H = innerHeight, left = rc.left + rc.width / 2 < W / 2;
    bubble.classList.toggle('left', left);
    if (bubble.classList.contains('small')) {
      bubble.style.top = 'auto'; bubble.style.bottom = (H - rc.top + 8) + 'px';
      bubble.style.left = left ? rc.left + 'px' : 'auto'; bubble.style.right = left ? 'auto' : (W - rc.right) + 'px';
    } else {
      bubble.style.top = 'auto'; bubble.style.bottom = Math.max(8, H - rc.bottom + 4) + 'px';
      bubble.style.left = left ? (rc.right + 8) + 'px' : 'auto'; bubble.style.right = left ? 'auto' : (W - rc.left + 8) + 'px';
    }
  }
  // 按那句：打開那一個（訊息→那則通知；主持的事→主持看板）
  function go(x) {
    if (!x) return;
    if (x.kind === 'pre') return x.run?.();
    if (x.kind === 'host' || x.timed) return hostMode?.open?.();
    if (typeof x.n?.open === 'function') return x.n.open();
    const hub = notifications?.hub;
    try { if (x.n?.id && hub?.enabled?.() && hub.canView?.(x.n)) { if (!x.n.read_at) hub.mark?.([x.n.id]); return hub.view(x.n.id); } } catch {}
    return messenger?.open?.();
  }
  // 主持看板原本的 05 分、55 分提醒：看板沒打開時由阿碧講（看板開著時看板自己會跳）
  const saidAt = new Set();
  function timed() {
    if (!hosting() || hostMode?.panelOpen) return;
    const d = new Date(), mi = d.getMinutes(), key = d.toDateString() + d.getHours();
    const pick = mi >= 5 && mi < 15 ? [5, '05 分了，麥序的人都到齊了嗎？'] : mi >= 55 ? [55, '倒數 10 分鐘換檔，記得標記下一檔'] : null;
    if (!pick || saidAt.has(key + ':' + pick[0])) return;
    saidAt.add(key + ':' + pick[0]);
    queue.push({kind: 'host', ic: 'mic', color: '#b8690f', text: pick[1], timed: key + ':' + pick[0], count: 1}); if (!cur) next();
  }

  return {sync: tick, on, route, tell, untell};
}
