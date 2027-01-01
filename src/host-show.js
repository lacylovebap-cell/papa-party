// 1.2-SHOW.1 主持看板「1/2 活動」分頁：《歲末有信・聲瑪有情》當天的流程、每組是誰、規則，給主持看的
//   按「調整」可以改：拉名字對調、點名字改字、拉 ≡ 換順序、＋－改分鐘（後面的時間跟著動）；全廳共用一份，誰改大家馬上看到
//   存的時候帶「看到的是哪一版」：兩個人同時改，後到的那一下會套在最新的上面再存，不會把別人的蓋掉
//   時間用台灣時間算，跟這台設定的時區無關；看板開著每分鐘自己換
//   1/3 凌晨 3 點自己收掉（不用再推一版）。收掉以後這個檔案就沒作用了，之後改看板時可以順手拿掉
const at = (d, t) => Date.parse('2027-01-0' + d + 'T' + t + ':00+08:00'), START = at(2, '20:00');
export const SHOW = {tab:'1/2 活動', name:'歲末有信・聲瑪有情', end: at(3, '03:00'), host:'烈子', help:'樹兒、風間'};
const MICS = ['3麥', '4麥', '5麥', '6麥'], EMPTY = '空麥', STEP = 5, MIN = 5, MAX = 180, NAME = 10;
const BASE = [
  {k:'open', name:'開場', min:15, text:'重新開廳、主持開場和活動解說、第一組人員預備、場控', note:'歌手參與活動 5R/1小'},
  {k:'g1', name:'第一組', min:50, team:['風間', '米雪', '玫瑰', '怕怕']},
  {k:'g2', name:'第二組', min:50, team:['烈子', '樹兒', '涼茶', '眠眠']},
  {k:'game', name:'中場遊戲', min:10},
  {k:'g3', name:'第三組', min:50, team:['不點', '菜菜', '鈴鈴', '小葵']},
  {k:'end', name:'閉幕式'},
], INFO = Object.fromEntries(BASE.map(p => [p.k, p]));
const EACH = '念信、唱回覆信的歌、才藝表演、2026 和 2027 想對大家說的話';
const RULES = [
  '玩家匿名寫下想對聲瑪樂團說的話，歌手隨機抽信，再唱一首歌回應。',
  '信都是匿名的，投稿的人沒同意，不公開是誰寫的。',
  '信要投稿的人同意，才能在活動中公開朗讀。',
  '抽到的信不能自己換。',
  '歌不限語言和曲風，但要跟信的內容或情感有呼應。',
  '不能有人身攻擊、洩漏隱私或不當言論，要遵守平台規範。',
  '信太多排不完的，主辦單位可以留著備選。',
];

// ---------- 流程（純計算） ----------
export const fresh = () => ({parts: BASE.map(({k, min, team}) => ({k, ...(min ? {min} : {}), ...(team ? {team: [...team]} : {})})), note:''});
const clone = p => JSON.parse(JSON.stringify(p));
export const cleanName = s => [...String(s ?? '').replace(/\s+/g, ' ').trim()].slice(0, NAME).join('');
// 後台拿來的那份：少了哪一段、格式不對就當沒有（用原本的流程），不會把畫面弄壞
export function readPlan(text) {
  try {
    const d = JSON.parse(text), ks = d.parts.map(p => p.k);
    if (ks.length !== BASE.length || new Set(ks).size !== BASE.length || ks.some(k => !INFO[k]) || ks[0] !== 'open' || ks.at(-1) !== 'end') return null;
    return {note: [...String(d.note ?? '')].slice(0, 60).join(''), parts: d.parts.map(p => ({k: p.k, ...(INFO[p.k].min ? {min: Math.max(MIN, Math.min(MAX, Math.round(Number(p.min)) || INFO[p.k].min))} : {}), ...(INFO[p.k].team ? {team: MICS.map((_, i) => cleanName(p.team?.[i]))} : {})}))};
  } catch { return null; }
}
const clock = ms => new Date(ms + 8 * 36e5).toISOString().slice(11, 16);
export function timeline(plan) { let t = START; return plan.parts.map(p => { const x = {...INFO[p.k], ...p, from: t, t: clock(t)}; t += (p.min || 0) * 60e3; return x; }); }
export const PARTS = timeline(fresh());
export const showOn = now => !(now >= SHOW.end);
// i＝第幾段（-1 還沒開始）；left＝還剩幾分鐘（還沒開始＝還有幾分鐘開場；閉幕式沒有排結束時間＝null）
export function showAt(now, parts = PARTS) {
  const i = parts.filter(p => now >= p.from).length - 1, next = parts[i + 1] || null;
  return {i, part: parts[i] || null, next, left: next ? Math.ceil((next.from - now) / 60e3) : null, done: next && i >= 0 ? (now - parts[i].from) / (next.from - parts[i].from) : null};
}
export const spanText = m => m < 60 ? m + ' 分鐘' : Math.floor(m / 60) + ' 小時' + (m % 60 ? ' ' + m % 60 + ' 分' : '');

// ---------- 改流程：每一種改法都認「誰」不認「第幾格」，套在別人剛改過的那份上面也對；做不到回 null ----------
const teamOf = (p, k) => p.parts.find(x => x.k === k)?.team;
function where(p, {k, i, name}) {
  if (teamOf(p, k)?.[i] === name) return {k, i}; if (!name) return null;
  const hit = p.parts.flatMap(x => (x.team || []).map((n, j) => n === name ? {k: x.k, i: j} : null)).filter(Boolean);
  return hit.length === 1 ? hit[0] : null;
}
const slot = (k, i) => INFO[k].name + ' ' + MICS[i];
export const OPS = {
  swap: (a, b) => p => {
    const x = where(p, a), y = where(p, b); if (!x || !y || x.k === y.k && x.i === y.i) return null;
    teamOf(p, x.k)[x.i] = b.name; teamOf(p, y.k)[y.i] = a.name;
    p.note = a.name && b.name ? a.name + ' 和 ' + b.name + ' 對調' : a.name ? a.name + ' 換到 ' + slot(y.k, y.i) : b.name + ' 換到 ' + slot(x.k, x.i); return p;
  },
  rename: (a, to) => p => {
    const x = where(p, a); if (!x || to === a.name) return null;
    const other = to && where(p, {k:'', i:0, name: to}); if (other) return OPS.swap(a, {...other, name: to})(p); // 這個人本來就在別格：對調，不會變成兩個
    teamOf(p, x.k)[x.i] = to; p.note = !to ? a.name + ' 改成' + EMPTY : a.name ? a.name + ' 改成 ' + to : slot(x.k, x.i) + ' 加上 ' + to; return p;
  },
  mins: (k, d) => p => {
    const x = p.parts.find(x => x.k === k), m = Math.max(MIN, Math.min(MAX, x.min + d)); if (m === x.min) return null;
    x.min = m; p.note = INFO[k].name + ' 改成 ' + m + ' 分鐘'; return p;
  },
  move: (k, to, after) => p => {
    if (k === to || INFO[k].k === 'open' || k === 'end' || to === 'open' && !after || to === 'end' && after) return null;
    const was = p.parts.map(x => x.k).join(), x = p.parts.find(x => x.k === k), rest = p.parts.filter(y => y !== x);
    rest.splice(rest.findIndex(y => y.k === to) + (after ? 1 : 0), 0, x); if (rest.map(y => y.k).join() === was) return null;
    p.parts = rest; p.note = INFO[k].name + ' 移到 ' + timeline(p).find(y => y.k === k).t; return p;
  },
  // 復原：後面沒有別人再改過才可以
  back: (before, after) => p => JSON.stringify(p.parts) === after ? {...clone(before), note:'復原：' + p.note} : null,
  reset: () => p => JSON.stringify(p.parts) === JSON.stringify(fresh().parts) ? null : {...fresh(), note:'改回原本的流程'},
};

const names = p => p.team.map(n => n || EMPTY).join('、');
// 一鍵複製
export function showText(parts = PARTS) {
  return ['《' + SHOW.name + '》1/2 流程', '主持：' + SHOW.host + '　輔助：' + SHOW.help, '',
    ...parts.flatMap((p, i) => [p.t + '～' + (parts[i + 1]?.t || '') + ' ' + p.name + (p.min ? '（' + p.min + ' 分鐘）' : ''), ...(p.team ? [p.team.map((n, j) => MICS[j] + ' ' + (n || EMPTY)).join('、')] : []), ...(p.text ? [p.text] : []), ...(p.note ? [p.note] : [])]),
    '', '每人 10 分鐘：' + EACH, '空麥可以讓歌手臨時加入', '', '規則', ...RULES.map((r, i) => i + 1 + '. ' + r)].join('\n');
}

// ---------- 畫面 ----------
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label = p => p.name + (p.team ? ' <span>' + h(names(p)) + '</span>' : '');
function topHtml(s, parts) {
  const row = (small, big, side) => '<div class="sh-row"><span><small>' + small + '</small><b>' + big + '</b></span>' + (side ? '<span class="sh-left">' + side + '</span>' : '') + '</div>';
  if (s.i < 0) return row('還沒開始，1/2 晚上', parts[0].t + ' 開場', '<small>還有</small><b>' + spanText(s.left) + '</b>') + '<p>' + parts[1].t + ' ' + label(parts[1]) + '</p>';
  return row('現在', s.part.name, s.next ? '<small>還剩</small><b>' + spanText(s.left) + '</b>' : '') +
    (s.next ? '<i class="sh-bar"><u style="width:' + Math.round(s.done * 100) + '%"></u></i><p>下一段 ' + s.next.t + ' ' + label(s.next) + '</p>' : '<p>' + s.part.t + ' 開始，最後一段</p>');
}
function partHtml(p, i, s, parts, edit, hot) {
  const grip = edit && p.k !== 'open' && p.k !== 'end' ? '<button type="button" class="sh-g" data-sh-g="' + p.k + '" aria-label="按住往上或往下拉，換「' + p.name + '」的順序">≡</button>' : '';
  const min = !p.min ? '' : edit ? '<span class="sh-min"><button type="button" data-sh-m="' + p.k + '" data-d="-' + STEP + '" aria-label="' + p.name + '少 ' + STEP + ' 分鐘">−</button><b>' + p.min + ' 分鐘</b><button type="button" data-sh-m="' + p.k + '" data-d="' + STEP + '" aria-label="' + p.name + '多 ' + STEP + ' 分鐘">＋</button></span>' : '<small>' + p.min + ' 分鐘</small>';
  const chip = (n, j) => { const id = p.k + '.' + j, c = (n ? '' : ' none') + (hot.has(id) ? ' hot' : ''), t = '<small>' + MICS[j] + '</small>' + h(n || EMPTY); return edit ? '<button type="button" class="sh-c' + c + '" data-sh-c="' + id + '">' + t + '</button>' : '<span class="sh-c' + c + '">' + t + '</span>'; };
  return '<li class="' + (i === s.i ? 'on' : i < s.i ? 'past' : '') + (hot.has(p.k) ? ' hot' : '') + '" data-sh-p="' + p.k + '"' + (i === s.i ? ' aria-current="step"' : '') + '><div class="sh-t"><b>' + p.t + '</b><small>' + (parts[i + 1] ? '～' + parts[i + 1].t : '開始') + '</small></div><div class="sh-b"><p>' + grip + '<b>' + p.name + '</b>' + min + (i === s.i ? '<em>現在</em>' : '') + '</p>' +
    (p.team ? '<div class="sh-m">' + p.team.map(chip).join('') + '</div>' : '') + (p.text ? '<p class="sh-x">' + p.text + '</p>' : '') + (p.note ? '<p class="sh-x">' + p.note + '</p>' : '') + '</div></li>';
}
const HINT = '要改的話按「調整」，把名字拉到另一個人身上就對調，點名字可以改字。改了三個人會同時看到。';
const HINT2 = '<b>拉名字</b>到另一個人身上就對調，<b>點名字</b>可以改字。<b>拉 ≡</b> 換整段的順序，<b>＋－</b> 改分鐘，後面的時間會跟著動。';

// data＝看板剛抓到的那份；idle＝看板沒在連線（打烊、還沒開門），要自己去拿；onEnd：到 1/3 凌晨 3 點叫看板收掉這個分頁
export function createShow({onEnd, post, toast, modal, data = () => null, host = () => '', demo = () => false, idle = () => false, singers = () => [], redraw = () => {}, now = Date.now, every = 1000}) {
  let open = false, was = '', over = !showOn(now()), edit = false;
  let cur = {plan: fresh(), at: null, by: ''}, plan = cur.plan, play = null, queue = Promise.resolve(), busy = 0, undo = null, hot = new Map(), drag = null, owed = false, late = false, asked = null, gotAt = 0;
  const $ = s => document.querySelector(s), newer = (a, b) => !!a && (!b || Date.parse(a) > Date.parse(b));
  const shown = () => { if (!demo()) play = null; return play || plan; };
  const key = s => s.i + '|' + s.left;

  // ---------- 拿到新的一份：比手上的新才換；正在存的時候先記著，存完再一起換 ----------
  function take(d) {
    if (!d || !newer(d.at, cur.at)) return false;
    const old = plan; cur = {plan: readPlan(d.text) || fresh(), at: d.at, by: d.by || ''};
    if (!busy) { plan = cur.plan; mark(old, plan); } return true;
  }
  // 別人改的那幾格亮一下
  function mark(a, b) {
    const t = now() + 6e3, A = timeline(a), B = timeline(b);
    for (const p of B) { const o = A.find(x => x.k === p.k); p.team?.forEach((n, i) => { if (n !== o.team[i]) hot.set(p.k + '.' + i, t); }); if (o.min !== p.min || A.indexOf(o) !== B.indexOf(p)) hot.set(p.k, t); }
  }
  async function pull() {
    gotAt = now(); try { const d = await post({op:'show', do:'get', have: cur.at}); if (!d.same && take(d)) draw(); } catch {}
  }
  function change(op, keep) {
    const before = clone(shown()), next = op(clone(before)); if (!next) return false;
    if (demo()) { play = next; draw(); return true; }
    plan = next; busy++; draw();
    queue = queue.then(async () => {
      try {
        for (let i = 0; ; i++) {
          const from = clone(cur.plan), p = op(clone(from)); if (!p) { toast('剛剛有人先改了，看一下再改一次'); break; }
          const d = await post({op:'show', do:'save', host: host(), value: JSON.stringify(p), base: cur.at}, AbortSignal.timeout?.(12e3));
          if (d.clash) { if (i > 7) throw 0; if (!take(d)) { cur = {plan: readPlan(d.text) || fresh(), at: d.at, by: d.by || ''}; } continue; }
          if (!newer(cur.at, d.at)) cur = {plan: p, at: d.at, by: host()}; undo = keep === false ? null : {at: d.at, before: from, after: JSON.stringify(p.parts)}; break;
        }
      } catch { toast('沒有存到，請再改一次'); gotAt = 0; setTimeout(pull, 1500); }
      if (!--busy) { plan = cur.plan; draw(); }
    });
    return true;
  }

  // ---------- 畫 ----------
  const ruleBtn = () => (open ? '收起規則 ▴' : '活動規則 ▾'), ruleList = () => open ? '<ol>' + RULES.map(r => '<li>' + r + '</li>').join('') + '</ol>' : '';
  function liveHtml() {
    const p = shown(), parts = timeline(p), s = showAt(now(), parts), t = now(); was = key(s);
    for (const [k, v] of hot) if (v < t) hot.delete(k);
    const canUndo = undo && undo.at === cur.at && !busy && !demo(), changed = JSON.stringify(p.parts) !== JSON.stringify(fresh().parts);
    const last = play ? h(play.note) : cur.at && p.note ? clock(Date.parse(cur.at)) + ' ' + h(cur.by) + '：' + h(p.note) : '';
    return '<div class="sh-top">' + topHtml(s, parts) + '</div><div class="sh-each"><b>每人 10 分鐘</b>' + EACH + '<small>空麥可以讓歌手臨時加入</small></div>' +
      '<div class="sh-ed' + (edit ? ' on' : '') + '"><p>' + (edit ? HINT2 : HINT) + '</p><button type="button" class="hc-b' + (edit ? '' : ' g') + '" data-sh-edit>' + (edit ? '完成' : '調整') + '</button></div>' +
      (last ? '<p class="sh-last"><span>' + last + '</span>' + (canUndo ? '<button type="button" class="hc-b g" data-sh-undo>復原</button>' : '') + '</p>' : '') +
      '<ol class="sh-list' + (edit ? ' edit' : '') + '">' + parts.map((p, i) => partHtml(p, i, s, parts, edit, hot)).join('') + '</ol>' +
      (edit && changed ? '<p class="sh-reset"><button type="button" class="hc-link" data-sh-reset>改回原本的流程</button></p>' : '');
  }
  function html() {
    take(data());
    return '<div class="sh"><p class="sh-hd"><b>《' + SHOW.name + '》</b><span>主持 <b>' + SHOW.host + '</b></span><span>輔助 <b>' + SHOW.help + '</b></span></p><div class="sh-live">' + liveHtml() + '</div>' +
      '<div class="sh-rule"><button type="button" class="hc-b g" data-show-rule aria-expanded="' + open + '">' + ruleBtn() + '</button><div>' + ruleList() + '</div></div><p class="sh-tip">時間照流程表算，現場有延後可以按「調整」加分鐘</p></div>';
  }
  function draw() {
    if (drag) { owed = true; return; } owed = false;
    const box = $('.sh-live'); if (!box) return;
    const a = document.activeElement, sel = box.contains(a) && ['data-sh-m', 'data-d', 'data-sh-c', 'data-sh-g', 'data-sh-edit'].filter(k => a.hasAttribute(k)).map(k => '[' + k + '="' + a.getAttribute(k) + '"]').join('');
    box.innerHTML = liveHtml(); if (sel) box.querySelector(sel)?.focus({preventScroll: true});
  }
  // 只有換了一分鐘或換段才重畫；規則那塊不動，正在拉的時候也不動
  function tick() {
    try {
      if (!showOn(now())) { if (!over) { over = true; stop(); edit = false; onEnd(); } return; }
      over = false; if (drag || !$('.sh-live')) return;
      const s = showAt(now(), timeline(shown()));
      if (s.next && idle() && !document.hidden && now() - gotAt > 60e3) pull(); // 還沒開門的時候看板不連線，開著這一頁才一分鐘看一次
      if (key(s) !== was) draw();
    } catch {} // 這一頁出什麼事都不能影響看板其他地方
  }

  // ---------- 拉：名字拉到另一格＝對調；≡ 往上往下拉＝換順序。拉到畫面邊邊會自己捲 ----------
  const ref = el => { const [k, i] = el.dataset.shC.split('.'); return {k, i: +i, name: teamOf(shown(), k)[+i]}; };
  const under = s => document.elementFromPoint(drag.px, drag.py)?.closest?.('.sh-live ' + s);
  function aim() {
    drag.box.style.transform = 'translate(' + (drag.px - drag.dx) + 'px,' + (drag.py - drag.dy) + 'px)';
    document.querySelectorAll('.sh-over,.sh-up,.sh-down').forEach(x => x.classList.remove('sh-over', 'sh-up', 'sh-down')); drag.to = null;
    if (drag.chip) { const t = under('[data-sh-c]'); if (t && t !== drag.el) { t.classList.add('sh-over'); drag.to = t; } return; }
    const t = under('[data-sh-p]'); if (!t || t.dataset.shP === drag.el.dataset.shG) return;
    const r = t.getBoundingClientRect(), k = t.dataset.shP; drag.after = k === 'open' || k !== 'end' && drag.py > r.top + r.height / 2; drag.to = t; t.classList.add(drag.after ? 'sh-down' : 'sh-up');
  }
  function lift() {
    const r = drag.el.getBoundingClientRect(), box = document.createElement('div'); drag.on = true; box.className = 'sh sh-ghost';
    box.innerHTML = drag.chip ? drag.el.outerHTML : '<span class="sh-c">' + INFO[drag.el.dataset.shG].name + '</span>'; box.querySelectorAll('[data-sh-c]').forEach(x => x.removeAttribute('data-sh-c'));
    if (drag.chip) box.style.width = r.width + 'px'; document.body.append(box); drag.box = box; drag.dx = drag.chip ? drag.x - r.left : 20; drag.dy = drag.chip ? drag.y - r.top : 20;
    (drag.chip ? drag.el : drag.el.closest('li')).classList.add('sh-lift'); navigator.vibrate?.(15);
    drag.roll = setInterval(() => { const d = drag.py < 70 ? -9 : drag.py > innerHeight - 70 ? 9 : 0; if (d) { scrollBy(0, d); aim(); } }, 16);
  }
  function stop() {
    const d = drag; if (!d) return null; drag = null; clearInterval(d.roll); d.box?.remove();
    document.querySelectorAll('.sh-over,.sh-up,.sh-down,.sh-lift').forEach(x => x.classList.remove('sh-over', 'sh-up', 'sh-down', 'sh-lift')); return d;
  }
  // 拉的時候先不換的畫面，放開補上
  function settle() { if (late) { late = false; owed = false; redraw(); } else if (owed) draw(); }
  function nameBox(el) {
    asked = ref(el); const {k, i, name} = asked;
    modal('<b>' + slot(k, i) + '</b><p>' + (name ? '把「' + h(name) + '」改成誰？' : '這一格現在是空麥，要放誰？') + '</p><input class="note" id="hc-sh-nm" maxlength="' + NAME + '" list="hc-sh-dl" autocomplete="off" placeholder="名字" value="' + h(name) + '"><datalist id="hc-sh-dl">' + [...new Set([...BASE.flatMap(p => p.team || []), ...singers()])].map(n => '<option value="' + h(n) + '">').join('') + '</datalist>' +
      '<div class="row2"><button type="button" class="hc-b g" data-close>取消</button>' + (name ? '<button type="button" class="hc-b g" data-sh-empty>改成空麥</button>' : '') + '<button type="button" class="hc-b" data-sh-ok>改好</button></div>');
    $('#hc-sh-nm')?.select?.();
  }
  function rename(to) { const a = asked; asked = null; $('.hc-modal')?.remove(); if (a && to !== a.name) change(OPS.rename(a, to)) || toast('剛剛有人先改了，看一下再改一次'); }
  function ready() {
    document.addEventListener('pointerdown', e => {
      if (!edit || e.button || drag) return; const el = e.target.closest?.('.sh-live [data-sh-c],.sh-live [data-sh-g]'); if (!el) return;
      drag = {el, chip: 'shC' in el.dataset, id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, a: 'shC' in el.dataset ? ref(el) : null};
    });
    addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; drag.px = e.clientX; drag.py = e.clientY; if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; lift(); } e.preventDefault(); aim(); }, {passive: false});
    addEventListener('touchmove', e => { if (drag?.on) e.preventDefault(); }, {passive: false});
    addEventListener('pointerup', e => {
      if (!drag || e.pointerId !== drag.id) return; const to = drag.to && (drag.chip ? ref(drag.to) : drag.to.dataset.shP), d = stop();
      if (!d.on) { if (d.chip) nameBox(d.el); else toast('按住 ≡ 往上或往下拉，可以換順序'); }
      else if (to) change(d.chip ? OPS.swap(d.a, to) : OPS.move(d.el.dataset.shG, to, d.after));
      settle();
    });
    addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) { stop(); settle(); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && drag) { stop(); settle(); } else if (e.key === 'Enter' && !e.isComposing && e.target.id === 'hc-sh-nm') { e.preventDefault(); rename(cleanName(e.target.value)); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && idle() && $('.sh-live')) pull(); tick(); });
  }
  if (every) { setInterval(tick, every); ready(); }
  return {
    on: () => showOn(now()), html, text: () => showText(timeline(shown())), tick, change, busy: () => !!drag, hold: () => { late = true; }, plan: () => shown(), settled: () => queue,
    open() { edit = false; if (idle()) pull(); },
    click(t, e) {
      const q = s => t.closest?.(s); let b;
      if ((b = q('[data-show-rule]'))) { open = !open; b.textContent = ruleBtn(); b.setAttribute('aria-expanded', open); b.nextElementSibling.innerHTML = ruleList(); return true; }
      if (q('[data-sh-edit]')) { edit = !edit; draw(); return true; }
      if ((b = q('[data-sh-m]'))) { change(OPS.mins(b.dataset.shM, +b.dataset.d)) || toast(+b.dataset.d < 0 ? '最少 ' + MIN + ' 分鐘' : '最多 ' + MAX + ' 分鐘'); return true; }
      if (q('[data-sh-undo]')) { if (undo) change(OPS.back(undo.before, undo.after), false) || toast('後面又有人改過，直接拉回來就好'); return true; }
      if (q('[data-sh-reset]')) { if (confirm('要把流程改回原本的嗎？現在改過的都會換掉，三個人會一起看到。')) change(OPS.reset()); return true; }
      if (q('[data-sh-ok]')) { rename(cleanName($('#hc-sh-nm')?.value)); return true; }
      if (q('[data-sh-empty]')) { rename(''); return true; }
      if ((b = q('.sh-live [data-sh-c]'))) { if (e?.detail === 0) nameBox(b); return true; } // 用鍵盤選的；手指和滑鼠在放開的時候就處理了
      return !!q('[data-sh-g]');
    },
  };
}
