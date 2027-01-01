// 1.2-RULE.1 「規則」只先看到三個顯眼的大標題，點標題才展開說明
// 12.27-SHARE.88 可以選「算在哪一天、誰的檔」：幫別的主持補登記，資料算在她那檔
// 12.26-SHARE.87 活動登記（聖誕有禮・新年有你）：主持看板的「活動」分頁、主播用的 /sm/event/ 都是這一份
// 照主持原本寫打卡表的習慣做：名字＋骰一顆／骰三顆＋骰到什麼，一次登記完；還沒骰的先記幾次，之後補骰自動扣掉。
// 資料只存「發生了什麼」，還差什麼、能換什麼一律照規則即時算，改了就跟著變。不同人登記的各自算，全部加起來。

export const EVENT = {id:'xmas2026', name:'聖誕有禮・新年有你', from:'2026-12-21', to:'2027-01-08'};
const CARD = '一鹿有你卡', AGAIN = '再骰一次';
const MISS_CARD = 12; // 骰三顆失敗累積 12 次也可以換一張（海報沒寫，12/26 怕怕確認）
const R3 = ['失敗', '中 1-2-5', '豹子']; // 骰三顆的結果：0、1、2
export const PICKS = [
  {key:'c5000', kind:'box', src:'5000', label:'5000 以上'},
  {key:'c9990', kind:'box', src:'9990', label:'9990 以上'},
  {key:'winter', kind:'card', src:'冬季戀曲', label:'🎼 冬季戀曲'},
  {key:'boss', kind:'card', src:'聖誕霸總', label:'🎙️ 聖誕霸總'},
];
// 1.2-RULE.1 三個大標題（骰子、盲盒、辦卡加碼）點了才展開；骰 1 顆、骰 3 顆是骰子裡面的小標題，也是點了才展開。只改樣子，字、數字、順序都沒動
// 數字跟旁邊的字黏在一起，換行時不會把「3 顆」拆成兩行
const glue = t => t.replace(/ (?=\d)/g, '\u00a0').replace(/(\d) /g, '$1\u00a0'), say = t => '<p>' + glue(t) + '</p>';
// 每一條：[標題, 說明, 裡面的小標題]
export const RULES = [
  ['骰子', say('金牌、全麥歌單（1–8 麥都刷）、冠歌、盲盒 10 連加總大於 25000，各有 1 次，骰 1 顆或骰 3 顆選一種。'), [
    ['骰 1 顆', say('收集到 1、2、2、5 → 一鹿有你卡。其他數字算失敗，失敗 3 次可換 1 個數字。')],
    ['骰 3 顆', say('骰出 1、2、5 兩次，或失敗累積 ' + MISS_CARD + ' 次 → 一鹿有你卡；豹子 → 雙費半價 1 次（最多 10 首）。')]]],
  ['盲盒', say('開出 5000 以上 → 雙費半價 1 次；9990 以上 → 免雙費 1 次（都最多 10 首）。')],
  ['辦卡加碼', '<p><b>' + glue('骰 1 顆') + '</b></p><ol>' + ['再骰一次', '送 30 首存歌', '送 50 首存歌', '聲瑪 VIP 鑽金卡', '提歌權或至尊冠歌', '每月 25 號點歌雙費半價（無上限）'].map((t, i) => '<li><b>' + (i + 1) + '</b><span>' + glue(t) + '</span></li>').join('') + '</ol>'],
];
// open：打開的那幾條的標題；同一排（外面、裡面）同一種寫法
export const rulesHtml = open => { const list = (l, cls) => l.map(([t, body, sub]) => { const on = open.includes(t); return '<section><button type="button"' + cls + ' data-ev="rl" data-v="' + t + '" aria-expanded="' + on + '"><b>' + glue(t) + '<i aria-hidden="true">' + (on ? '▴' : '▾') + '</i></b></button>' + (on ? '<div>' + body + (sub ? list(sub, ' class="s"') : '') + '</div>' : '') + '</section>'; }).join(''); return '<div class="ev-rule">' + list(RULES, '') + '</div>'; };

// ---------- 規則計算（純計算，不碰畫面） ----------
const HR = 3600e3, NEED = {1:1, 2:2, 5:1}, SLOTS = [1, 2, 2, 5];
const cnt = (list, v) => list.filter(x => x === v).length;
// 台灣時間，凌晨還算前一天的場
export const bizDay = ms => new Date(ms - 4 * HR).toISOString().slice(0, 10);
// 骰 1 顆：把骰到的數字湊成 1、2、2、5；缺的可以用 3 個「其他」換 1 個（0＝只知道失敗、沒記幾點）。回傳湊滿幾張、下一張的進度
export function play1(nums) {
  const have = Array(7).fill(0); for (const n of nums) have[n]++;
  const plan = k => { let miss = 0, used = 0; for (const d of [1, 2, 5]) { const got = Math.min(have[d], NEED[d] * k); used += got; miss += NEED[d] * k - got; } return {miss, left: nums.length - used}; };
  let cards = 0;
  for (let p = plan(1); p.left >= 3 * p.miss; p = plan(cards + 1)) cards++;
  // 扣掉已經湊成卡的；換走的先拿沒用的數字，再拿多出來的 1、2、5
  const rest = have.slice(); for (const d of [1, 2, 5]) rest[d] -= Math.min(have[d], NEED[d] * cards);
  let pay = 3 * plan(cards).miss;
  const take = (d, keep) => { const t = Math.min(pay, Math.max(0, rest[d] - keep)); rest[d] -= t; pay -= t; };
  for (const d of [0, 3, 4, 6]) take(d, 0); for (const d of [1, 2, 5]) take(d, NEED[d]); for (const d of [1, 2, 5]) take(d, 0);
  const left = rest.slice();
  const slots = SLOTS.map(n => { const on = left[n] > 0; if (on) left[n]--; return {n, on}; });
  const others = left.flatMap((c, n) => Array(c).fill(n));
  return {cards, slots, miss: slots.filter(s => !s.on).map(s => s.n), others, swap: Math.floor(others.length / 3), total: nums.length};
}
// 這一筆換到什麼（一鹿有你卡是整個人一起算，不在這裡）
export function reward(r) {
  const at = r.singer ? '（' + r.singer + '）' : '';
  if (r.kind === 'box') return {label: (r.src === '9990' ? '免雙費' : '雙費半價') + ' 1 次（最多 10 首）', verb:'用'};
  if (r.kind === 'dice' && r.play === 3 && r.roll === 2) return {label:'豹子：雙費半價 1 次（最多 10 首）', verb:'用'};
  if (r.kind !== 'card') return null;
  if (r.roll === 2) return {label:'加贈 30 首存歌' + at, verb:'給'};
  if (r.roll === 3) return {label:'加贈 50 首存歌' + at, verb:'給'};
  if (r.roll === 4) return {label:'聲瑪 VIP 鑽金卡' + at, verb:'給'};
  if (r.roll === 5) return {label:(r.usedWhat || '提歌權 或 至尊冠歌') + at, verb:'給', pick:['提歌權', '至尊冠歌']};
  if (r.roll === 6) return {label:'每月 25 號點歌雙費半價，無上限' + at, verb:'給'};
  return null;
}
const cardText = r => (r.src === AGAIN ? '辦卡加碼・再骰一次' : '辦卡 ' + r.src) + (r.singer ? '（' + r.singer + '）' : '');
const count = list => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return [...m].map(([k, n]) => k + (n > 1 ? ' ×' + n : '')).join('、'); };
const buyText = p => count(p.buys.map(r => r.src + '（' + r.singer + '）'));
// 骰到的結果：「2、2、5＋失敗 4 次」「中 1-2-5 1 次＋失敗 3 次」
const rollsText = (play, list) => play === 1 ? [list.filter(Boolean).join('、'), cnt(list, 0) ? '失敗 ' + cnt(list, 0) + ' 次' : ''].filter(Boolean).join('＋') :
  [1, 2, 0].filter(k => cnt(list, k)).map(k => R3[k] + ' ' + cnt(list, k) + ' 次').join('＋');
export function tally(rows) {
  const by = new Map();
  for (const r of rows) { if (r.del) continue; if (!by.has(r.player)) by.set(r.player, []); by.get(r.player).push(r); }
  return [...by].map(([player, list]) => {
    list.sort((a, b) => a.id - b.id);
    const dice = list.filter(r => r.kind === 'dice'), R = n => dice.filter(r => r.play === n).map(r => r.roll);
    const one = play1(R(1)), t = R(3), hit = cnt(t, 1), miss = cnt(t, 0);
    const three = {total:t.length, hit, miss, cards: Math.floor(hit / 2) + Math.floor(miss / MISS_CARD), hitLeft: hit % 2, missLeft: miss % MISS_CARD};
    const wait = dice.filter(r => r.roll == null), cards = list.filter(r => r.kind === 'card' && r.roll == null);
    const given = list.filter(r => r.kind === 'give'), earned = one.cards + three.cards, owed = Math.max(0, earned - given.length);
    const rewards = list.map(r => ({row:r, ...(reward(r) || {})})).filter(x => x.label);
    return {player, rows:list, wait, cards, pend: wait.length + cards.length, one, three, given, earned, owed, over: Math.max(0, given.length - earned), rewards,
      buys: list.filter(r => r.kind === 'card' && r.src !== AGAIN), todo: owed + rewards.filter(x => !x.row.usedAt).length,
      last: Math.max(...list.map(r => Date.parse(r.usedAt || r.rolledAt || r.at) || 0))};
  });
}
const full = n => n ? '湊滿 ' + n + ' 張，' : '';
const oneText = p => { const o = p.one, on = o.slots.filter(s => s.on).map(s => s.n); return !o.total ? '' : full(o.cards) + (o.cards ? '下一張' : '') + (on.length ? '有 ' + on.join('、') + '，' : '') + '還差 ' + o.miss.join('、') + failText(o); };
const failText = o => o.others.length ? '，失敗 ' + o.others.length + ' 次' + (o.swap ? '（可換 ' + o.swap + ' 個數字）' : '') : '';
const threeText = p => { const t = p.three; return !t.total ? '' : full(t.cards) + (t.cards ? '下一張' : '') + '失敗 ' + t.missLeft + '/' + MISS_CARD + (t.hitLeft ? '，中 1-2-5 一次（再 1 次就有卡）' : ''); };
// 同一次登記的（同一個人、同一個時間、同一種骰法）合成一行
export function lines(rows) {
  const m = new Map();
  for (const r of rows.filter(r => !r.del).sort((a, b) => a.id - b.id)) {
    const k = r.kind !== 'dice' ? r.id : [r.player, r.play || 0, r.rolledAt || r.at, r.rolledBy || r.by].join('|');
    if (!m.has(k)) m.set(k, []); m.get(k).push(r);
  }
  return [...m.values()].sort((a, b) => Date.parse(a[0].rolledAt || a[0].at) - Date.parse(b[0].rolledAt || b[0].at) || a[0].id - b[0].id);
}
const lineText = l => { const r = l[0];
  if (r.kind === 'box') return '盲盒開出 ' + r.src + ' 以上';
  if (r.kind === 'give') return '給了' + CARD;
  if (r.kind === 'card') return cardText(r) + '：' + (r.roll == null ? '還沒骰' : '骰到 ' + r.roll + (r.roll === 1 ? '（再骰一次）' : ''));
  return r.roll == null ? '還沒骰 ' + l.length + ' 次' : '骰 ' + r.play + ' 顆：' + rollsText(r.play, l.map(x => x.roll)); };
const lineBy = l => l[0].rolledBy || l[0].by || '', lineDay = l => dayMd(l[0].roll == null ? l[0].day : l[0].rolledDay || l[0].day);

// ---------- 打卡表的「活動：」那一行 ----------
// s：host＝這張打卡表的主持、day＝哪一天的場、hours＝這張的整點、hosts＝那天有主持的人、from～to＝分段打卡時這一段的範圍、last＝是不是最後一段
// 主持自己登記的算她這張；沒有主持的人（主播、怕怕）登記的，算在那個小時的主持那張
export function eventLine(rows, s) {
  const mine = (who, at, day) => { const t = Date.parse(at); if (day !== s.day) return false;
    if (who === s.host) return bizDay(t) === s.day ? t >= s.from && t < s.to : s.last;
    return !s.hosts.includes(who) && s.hours.includes(t - t % HR); };
  const P = new Map(), g = n => P.get(n) || P.set(n, {one:[], three:[], wait:0, etc:[]}).get(n);
  for (const r of rows.filter(r => !r.del).sort((a, b) => a.id - b.id)) {
    const made = mine(r.by || '', r.at, r.day), rolled = !!r.rolledAt && mine(r.rolledBy || '', r.rolledAt, r.rolledDay || r.day);
    const used = !!r.usedAt && mine(r.usedBy || '', r.usedAt, bizDay(Date.parse(r.usedAt)));
    if (r.kind === 'dice') { if (rolled) g(r.player)[r.play === 1 ? 'one' : 'three'].push(r.roll); else if (made) g(r.player).wait++; }
    else if (r.kind === 'card') { if (rolled || made) g(r.player).etc.push((r.src === AGAIN ? '' : '辦') + r.src + '(' + (r.singer || '') + ')' + (rolled ? '骰到' + r.roll : '未骰')); }
    else if (made) g(r.player).etc.push(r.kind === 'box' ? '盲盒' + r.src + '以上' : '換' + CARD);
    if (used) g(r.player).etc.push('已' + reward(r).verb + reward(r).label);
  }
  const fail = n => n ? '失敗' + n + '次' : '';
  return [...P].flatMap(([n, x]) => [
    x.one.length ? n + '骰一顆(' + [x.one.filter(Boolean).join('.'), fail(cnt(x.one, 0))].filter(Boolean).join('+') + ')' : '',
    x.three.length ? n + '骰三顆(' + [cnt(x.three, 1) ? '中' + cnt(x.three, 1) + '次' : '', cnt(x.three, 2) ? '豹子' + cnt(x.three, 2) + '次' : '', fail(cnt(x.three, 0))].filter(Boolean).join('+') + ')' : '',
    x.wait ? n + x.wait + '次未骰' : '', ...x.etc.map(t => n + t)]).filter(Boolean).join('、');
}

// 放在 PA Party 裡（氣泡、活動視窗）用的：主播主題的文字是淺色＝深色主題。綠字、橘字的深淺才會對，不看手機本身的設定
export function themeOf(text) {
  try { const e = document.createElement('i'); e.style.color = text; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); const [r, g, b] = c.match(/[\d.]+/g).map(n => Number(n) * (c.startsWith('color(') ? 255 : 1)); return r * .3 + g * .59 + b * .11 > 140 ? 'dark' : 'light'; }
  catch { return ''; }
}

// ---------- 匯出 ----------
const md = s => { const d = new Date(s); return (d.getMonth() + 1) + '/' + d.getDate(); };
const mdhm = s => s ? md(s) + ' ' + new Date(s).toTimeString().slice(0, 5) : '';
const dayMd = s => { const m = /^\d+-(\d+)-(\d+)/.exec(s || ''); return m ? +m[1] + '/' + +m[2] : ''; };
const openList = p => [...Array(p.owed).fill(CARD), ...p.rewards.filter(x => !x.row.usedAt).map(x => x.label)];
const doneList = p => [...p.given.map(() => CARD), ...p.rewards.filter(x => x.row.usedAt).map(x => x.label)];
const byName = (a, b) => a.player.localeCompare(b.player, 'zh-Hant');
export function eventText(rows, now = Date.now()) {
  const ps = tally(rows).sort(byName), out = ['🎄 ' + EVENT.name + '（' + mdhm(now) + '）'];
  const sec = (t, list) => { if (list.length) out.push('', '【' + t + '】', ...list); };
  sec('可以換', ps.filter(p => p.todo).map(p => p.player + '：' + count(openList(p))));
  sec('還沒骰', ps.filter(p => p.pend).map(p => p.player + '：' + [p.wait.length ? p.wait.length + ' 次' : '', count(p.cards.map(cardText))].filter(Boolean).join('、')));
  sec('累積中', ps.filter(p => p.one.total || p.three.total).map(p => p.player + '：' + [p.one.total ? '骰1顆 ' + oneText(p) : '', p.three.total ? '骰3顆 ' + threeText(p) : ''].filter(Boolean).join('｜')));
  sec('辦卡', ps.filter(p => p.buys.length).map(p => p.player + '：' + buyText(p)));
  sec('已換', ps.filter(p => doneList(p).length).map(p => p.player + '：' + count(doneList(p))));
  if (out.length === 1) out.push('', '還沒有登記');
  return out.join('\n');
}
export function eventSheets(rows) {
  const H = a => a.map(v => ({v, head:true})), ps = tally(rows).sort(byName);
  return [
    {name:'誰有什麼', widths:[16, 12, 34, 14, 14, 16, 16, 16, 26, 44, 44], rows:[H(['玩家', '還沒骰（次）', '骰1顆 骰到的', '骰1顆 還差', '骰1顆 失敗（次）', '骰3顆 失敗（次）', '骰3顆 中1-2-5（次）', CARD, '辦卡', '可以換（還沒給）', '已換（給了）']),
      ...ps.map(p => [p.player, p.pend, rollsText(1, p.rows.filter(r => r.play === 1).map(r => r.roll)), p.one.total ? p.one.miss.join('、') : '', p.one.total ? p.one.others.length : '', p.three.total ? p.three.missLeft + '/' + MISS_CARD : '', p.three.total ? p.three.hit : '',
        p.earned || p.given.length ? '可拿 ' + p.earned + '，已給 ' + p.given.length : '', buyText(p), count(openList(p)), count(doneList(p))])]},
    {name:'明細', widths:[9, 16, 44, 40, 10, 12, 14, 14, 12], rows:[H(['日期', '玩家', '登記的內容', '換到什麼', '狀態', '登記的人', '登記時間', '給／用的時間', '經手的人']),
      ...lines(rows).map(l => { const r = l[0], ws = l.filter(reward), w = ws.length ? reward(ws[0]) : null, done = ws.filter(x => x.usedAt);
        return [lineDay(l), r.player, lineText(l), r.kind === 'give' ? CARD : w ? w.label + (ws.length > 1 ? ' ×' + ws.length : '') : '', r.kind === 'give' ? '已給' : w ? (done.length === ws.length ? '已' : done.length ? '部分' : '還沒') + w.verb : r.roll == null && r.kind !== 'box' ? '還沒骰' : '',
          lineBy(l), mdhm(r.rolledAt || r.at), mdhm(done[0]?.usedAt), done[0]?.usedBy || '']; })]},
  ];
}

// 展示模式用：只改這台的畫面，規則跟資料庫函式 papa_host_event_act 一樣
export function applyLocal(rows, what, p, by, now = new Date().toISOString()) {
  const out = new Map(), put = r => { const i = rows.findIndex(x => x.id === r.id); if (i < 0) rows.push(r); else rows[i] = r; out.set(r.id, r); return r; };
  const nid = () => Math.max(0, ...rows.map(r => r.id)) + 1, live = id => { const r = rows.find(x => x.id === id && !x.del); if (!r) throw Error('找不到這一筆，可能剛被改掉了'); return r; };
  const day = p.day || bizDay(Date.now()), same = n => rows.find(r => !r.del && r.player.toLowerCase() === n.toLowerCase())?.player || n;
  if (what === 'add') { const player = same(p.player); for (let i = 0; i < p.n; i++) put({id:nid(), player, kind:p.kind, src:p.src || undefined, singer:p.singer || undefined, day, at:now, by}); }
  else if (what === 'reg') {
    const player = same(p.player), wait = p.pend ? rows.filter(r => !r.del && r.player === player && r.kind === 'dice' && r.roll == null).sort((a, b) => a.id - b.id) : [];
    for (const roll of p.rolls) { const w = wait.shift(); put({...(w || {id:nid(), player, kind:'dice', day, at:now, by}), play:p.play, roll, rolledDay:w && w.day !== day ? day : undefined, rolledAt:now, rolledBy:by}); }
  }
  else if (what === 'roll') { const r = live(p.id); if (r.roll != null) throw Error('這次已經有人填過骰子了'); put({...r, roll:p.rolls[0], rolledDay:r.day !== day ? day : undefined, rolledAt:now, rolledBy:by}); if (p.rolls[0] === 1) put({id:nid(), player:r.player, kind:'card', src:AGAIN, singer:r.singer, parent:r.id, day:r.day, at:now, by}); }
  else if (what === 'del') [...p.ids].sort((a, b) => b - a).forEach(id => {
    const r = live(id), kids = rows.filter(x => x.parent === id && !x.del);
    if (r.usedAt) throw Error('這個已經給出去了，先按「取消」再改'); if (kids.some(k => k.roll != null)) throw Error('「再骰一次」那次已經骰了，先把那次刪掉');
    kids.forEach(k => put({...k, del:true}));
    if (r.roll != null && Date.parse(r.at) < Date.parse(r.rolledAt)) { const {play, roll, rolledDay, rolledAt, rolledBy, ...x} = r; put(x); } else put({...r, del:true});
  });
  else if (what === 'undel') p.ids.forEach(id => { const r = rows.find(x => x.id === id); if (r) { const {del, ...x} = r; put(x); } });
  else if (what === 'use') put({...live(p.id), usedAt:now, usedBy:by, usedWhat:p.what || undefined});
  else if (what === 'unuse') { const {usedAt, usedBy, usedWhat, ...r} = live(p.id); put(r); }
  else if (what === 'give') put({id:nid(), player:p.player, kind:'give', src:CARD, day, at:now, by});
  else if (what === 'rename') { const to = rows.find(r => !r.del && r.player !== p.from && r.player.toLowerCase() === p.player.toLowerCase())?.player || p.player; rows.filter(r => r.player === p.from).forEach(r => put({...r, player:to})); }
  return {rows:[...out.values()].sort((a, b) => a.id - b.id)};
}

// ---------- 畫面（電腦網頁、手機網頁、主持氣泡、主播的活動頁同一份） ----------
// o：{scope, h, post, toast, copy, host(), hosts(), names(), singers(), team, demo(), live(), need(), changed()}，由 host-page.js、event-page.js 給
export function eventPanel(o) {
  const h = o.h, $ = id => document.getElementById(id), clean = s => s.replace(/\s+/g, ' ').trim(), B = s => '<b>' + h(s) + '</b>';
  let rows = [], cursor = null, loaded = false, reading = false, sending = false, nextAt = 0, err = '', team = {hosts:[], singers:[]};
  const st = {view:'in', name:'', mode:'', buf:[], n:1, pend:true, pick:'', singer:'', day:'', who:'', like:[], open:0, q:'', f:'all', more:'', rn:null, rule:false, rl:[], last:null};
  const today = () => bizDay(Date.now());
  const put = list => { for (const r of list || []) { const i = rows.findIndex(x => x.id === r.id); if (i < 0) rows.push(r); else rows[i] = r; } };
  const find = name => { const k = clean(name).toLowerCase(); return k ? tally(rows).find(p => p.player.toLowerCase() === k) : null; };
  const recent = () => tally(rows).sort((a, b) => b.last - a.last);
  // 沒選過骰法就沿用這位玩家上次的；新的人先給骰 1 顆
  const mode = () => st.mode || String(find(st.name)?.rows.filter(r => r.play).at(-1)?.play || 1);

  // ---- 連線：打開「活動」或打卡表才抓；之後每分鐘只拿有變的 ----
  // 抓過的存在這台裝置，下次打開也只拿有變的（省流量）
  const KEY = 'papa-event:' + (o.scope || '') + ':' + EVENT.id + ':1';
  const recall = () => { try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Array.isArray(c?.rows) && c.cursor) { rows = c.rows; cursor = c.cursor; } } catch {} };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({rows:rows.filter(r => !r.del), cursor})); } catch {} };
  recall();
  async function load() {
    if (o.demo()) return paint();
    if (reading) return; reading = true;
    const was = cursor, first = !loaded;
    try { const d = await o.post({op:'event', ev:EVENT.id, since:cursor, team:!!o.team && first}); put(d.rows); cursor = d.cursor || cursor; if (d.team) team = d.team; loaded = true; err = ''; if (first || cursor !== was) keep(); }
    catch (e) { err = e.message; }
    finally { reading = false; nextAt = Date.now() + 60e3; }
    if (!['INPUT', 'SELECT'].includes(document.activeElement?.tagName) || !$('hc-ev')?.contains(document.activeElement)) paint(); // 正在打字就先不重畫
    if (loaded && (first || cursor !== was)) o.changed?.();
  }
  // as：算在誰的檔（幫別人補登記）；by 一律是真正在按的人
  async function send(what, p, as = o.host()) {
    if (sending) return null; sending = true;
    try { const d = o.demo() ? applyLocal(rows, what, p, as) : await o.post({op:'act', act:'event', ev:EVENT.id, do:what, host:as, by:o.host(), p}); put(d.rows); return d.rows; }
    catch (e) { o.toast(e.message); load(); return null; } // 多半是別人剛改過：順便拿最新的
    finally { sending = false; }
  }
  const done = (text, undo, give) => { st.last = {text, undo, give}; paint(); };

  // ---- 登記 ----
  const chip = (ev, v, text, on) => '<button type="button" class="chip' + (on ? ' on' : ' g') + '" data-ev="' + ev + '" data-v="' + h(v) + '"' + (on == null ? '' : ' aria-pressed="' + !!on + '"') + '>' + text + '</button>';
  const sug = (ev, list, q) => { const k = clean(q).toLowerCase(); return [...new Set(list)].filter(x => x && x.toLowerCase() !== k && (!k || x.toLowerCase().includes(k))).slice(0, 8).map(x => chip(ev, x, h(x))).join(''); };
  const nameSug = () => sug('name', [...recent().map(p => p.player), ...o.names()], st.name);
  const singerSug = () => sug('singer', [...o.singers(), ...team.singers, ...rows.map(r => r.singer)], st.singer);
  function dayOpts() {
    const t = today(), end = t < EVENT.to ? t : EVENT.to, out = [];
    for (let d = Date.parse(end + 'T00:00:00Z'); out.length < 30 && new Date(d).toISOString().slice(0, 10) >= EVENT.from; d -= 864e5) out.push(new Date(d).toISOString().slice(0, 10));
    return (out.length ? out : [t]).map(d => '<option value="' + d + '"' + (d === (st.day || end) ? ' selected' : '') + '>' + (d === t ? '今天' : dayMd(d)) + '</option>').join('');
  }
  // 算在誰的檔：預設自己；其他主持、登記過的人都能選
  const whose = () => st.who || o.host(), dayNow = () => st.day || (today() < EVENT.to ? today() : EVENT.to), other = () => whose() !== o.host() || dayNow() !== today();
  const whoOpts = () => [...new Set([o.host(), ...(o.hosts?.() || []), ...team.hosts, ...rows.filter(r => !r.del).map(r => r.by)])].filter(Boolean).map(n => '<option value="' + h(n) + '"' + (n === whose() ? ' selected' : '') + '>' + h(n) + (n === o.host() ? '（我）' : '') + '</option>').join('');
  // 這位玩家現在的進度＋「先扣掉之前沒骰的」
  function nowHtml() {
    const p = find(st.name), m = mode(); if (!p) return '';
    const t = m === '1' ? oneText(p) : m === '3' ? threeText(p) : m === 'wait' && p.wait.length ? '已經有 ' + p.wait.length + ' 次沒骰' : '';
    return (t ? '<p class="hint">目前：' + h(t) + '</p>' : '') + ((m === '1' || m === '3') && p.wait.length ? '<button type="button" class="ev-use" data-ev="pend" aria-pressed="' + st.pend + '">' + (st.pend ? '☑' : '☐') + ' 先扣掉之前還沒骰的（有 ' + p.wait.length + ' 次）</button>' : '');
  }
  function bodyHtml(m) {
    const buf = '<div class="ev-buf">' + (!st.buf.length ? '<small>' + (m === '1' ? '骰到幾就按幾，好幾顆就連續按' : '骰幾次就按幾下') + '</small>' :
      (m === '1' ? st.buf.map(n => '<i class="die on s">' + n + '</i>').join('') : '<b>' + h(rollsText(3, st.buf)) + '</b>') + '<button type="button" class="hc-link" data-ev="back">⌫ 退一格</button>') + '</div>';
    if (m === '1') return '<div class="ev-dice">' + [1, 2, 3, 4, 5, 6].map(d => '<button type="button" data-ev="d" data-v="' + d + '" aria-label="骰到 ' + d + '">' + d + '</button>').join('') + '</div>' + buf;
    if (m === '3') return '<div class="ev-dice d3">' + R3.map((t, i) => '<button type="button" data-ev="d" data-v="' + i + '">' + t + '</button>').join('') + '</div>' + buf;
    if (m === 'wait') return '<div class="ev-n"><span class="cnt"><button type="button" data-ev="n" data-v="-1" aria-label="減一">−</button><b>' + st.n + '</b><button type="button" data-ev="n" data-v="1" aria-label="加一">＋</button></span> 次還沒骰</div>';
    const pk = PICKS.find(x => x.key === st.pick), pick = k => '<div class="chips">' + PICKS.filter(x => x.kind === k).map(x => chip('pick', x.key, x.label, x.key === st.pick)).join('') + '</div>';
    return '<div class="ev-g"><small>盲盒開出</small>' + pick('box') + '</div><div class="ev-g"><small>辦卡</small><div>' + pick('card') +
      (pk?.kind === 'card' ? '<input id="ev-singer" class="note" maxlength="20" autocomplete="off" placeholder="辦誰的卡" aria-label="辦誰的卡" value="' + h(st.singer) + '"><div class="chips" id="ev-singer-sug">' + singerSug() + '</div>' : '') + '</div></div>';
  }
  // 名字以外的部分：打字時只換這一塊，輸入框不重畫（不然注音會斷掉）
  function restHtml() {
    const m = mode();
    return '<div class="ev-seg w">' + [['1', '骰 1 顆'], ['3', '骰 3 顆'], ['wait', '還沒骰'], ['more', '其他獎']].map(([k, t]) => '<button type="button" class="' + (k === m ? 'on' : '') + '" data-ev="mode" data-v="' + k + '" aria-pressed="' + (k === m) + '">' + t + '</button>').join('') + '</div>' +
      bodyHtml(m) + nowHtml() +
      (st.like.length ? '<div class="ev-like"><p>已經有登記過很像的名字，是同一個人嗎？</p><div class="chips">' + st.like.map(n => chip('like', n, '是「' + h(n) + '」')).join('') + chip('like', '', '不是，新的人') + '</div></div>' :
      '<div class="ev-for' + (other() ? ' on' : '') + '">算在 <select id="ev-day" aria-label="哪一天">' + dayOpts() + '</select><select id="ev-who" aria-label="誰的檔">' + whoOpts() + '</select> 的檔</div><button type="button" class="hc-b ev-ok" data-ev="reg">登記</button>');
  }
  function formHtml() {
    return '<div class="ev-form"><input id="ev-name" class="note" maxlength="20" autocomplete="off" placeholder="玩家名字" aria-label="玩家名字" value="' + h(st.name) + '"><div class="chips" id="ev-name-sug">' + nameSug() + '</div>' +
      '<div id="ev-rest">' + restHtml() + '</div></div>';
  }
  function waitHtml() {
    const all = recent(), ps = all.filter(p => p.wait.length), cards = all.flatMap(p => p.cards), n = cards.length + ps.reduce((s, p) => s + p.wait.length, 0);
    return '<div class="ev-pend"><b>⏳ 還沒骰' + (n ? '（' + n + ' 次）' : '') + '</b>' + (n ? '' : '<p class="hc-muted">沒有人在等骰子</p>') +
      (ps.length ? '<p class="hc-muted">骰了就點名字，上面填骰到什麼</p><div class="chips">' + ps.map(p => chip('take', p.player, h(p.player) + ' <b>' + p.wait.length + '</b>')).join('') + '</div>' : '') +
      cards.map(r => '<div class="ev-r' + (st.open === r.id ? ' open' : '') + '"><div class="ev-rh"><span><b>' + h(r.player) + '</b><small>' + h(cardText(r)) + '</small></span><button type="button" class="hc-b' + (st.open === r.id ? ' g' : '') + '" data-ev="open" data-v="' + r.id + '">' + (st.open === r.id ? '收起' : '🎲 填骰子') + '</button></div>' +
        (st.open === r.id ? '<div class="ev-dice">' + [1, 2, 3, 4, 5, 6].map(d => '<button type="button" data-ev="cardroll" data-v="' + d + '" data-id="' + r.id + '" aria-label="骰到 ' + d + '">' + d + '</button>').join('') + '</div>' : '') + '</div>').join('') + '</div>';
  }

  // ---- 查看 ----
  function personHtml(p) {
    const more = st.more === p.player, L = [], o1 = p.one, t = p.three;
    if (o1.total) L.push('<p><span class="ev-k">骰1顆</span>' + o1.slots.map(s => '<i class="die s' + (s.on ? ' on' : '') + '">' + s.n + '</i>').join('') + '<small>' + (o1.cards ? '湊滿 ' + o1.cards + ' 張，下一張' : '') + '還差 ' + o1.miss.join('、') + failText(o1) + '</small></p>');
    if (t.total) L.push('<p><span class="ev-k">骰3顆</span><i class="ev-bar"><u style="width:' + Math.round(t.missLeft / MISS_CARD * 100) + '%"></u></i>失敗 <b>' + t.missLeft + '/' + MISS_CARD + '</b><small>' + [t.cards ? '前面湊滿 ' + t.cards + ' 張，重新算' : '', t.hitLeft ? '中 1-2-5 一次，再 1 次就有卡' : ''].filter(Boolean).join('，') + '</small></p>');
    if (p.buys.length) L.push('<p><span class="ev-k">辦卡</span>' + h(buyText(p)) + '</p>');
    if (p.owed) L.push('<p class="ev-w"><span>🦌 ' + CARD + (p.owed > 1 ? ' ×' + p.owed : '') + '</span><button type="button" class="hc-b" data-ev="give" data-v="' + h(p.player) + '">給了' + (p.owed > 1 ? ' 1 張' : '') + '</button></p>');
    for (const x of p.rewards.filter(x => !x.row.usedAt)) L.push('<p class="ev-w"><span>🎁 ' + h(x.label) + '</span>' + (x.pick || ['']).map(w => '<button type="button" class="hc-b" data-ev="use" data-v="' + x.row.id + '" data-w="' + h(w) + '">' + (w ? '給' + w : x.verb === '用' ? '用掉了' : '給了') + '</button>').join('') + '</p>');
    for (const g of p.given) L.push('<p class="ev-w ok"><span>✓ 🦌 ' + CARD + '<small>' + mdhm(g.at) + ' ' + h(g.by || '') + ' 給的</small></span><button type="button" class="hc-link" data-ev="ungive" data-v="' + g.id + '">取消</button></p>');
    for (const x of p.rewards.filter(x => x.row.usedAt)) L.push('<p class="ev-w ok"><span>✓ ' + h(x.label) + '<small>' + mdhm(x.row.usedAt) + ' ' + h(x.row.usedBy || '') + ' 登記已' + x.verb + '</small></span><button type="button" class="hc-link" data-ev="unuse" data-v="' + x.row.id + '">取消</button></p>');
    return '<div class="ev-p"><div class="ev-ph"><b>' + h(p.player) + '</b>' + (p.pend ? '<i class="tg tg-warn">還沒骰 ' + p.pend + ' 次</i>' : '') + (p.todo ? '<i class="tg tg-ok">可換 ' + p.todo + ' 份</i>' : '') + (p.over ? '<i class="tg tg-warn">多給了 ' + p.over + ' 張卡</i>' : '') +
      '<button type="button" class="hc-link" data-ev="more" data-v="' + h(p.player) + '">明細 ' + (more ? '▴' : '▾') + '</button></div>' + L.join('') + (more ? detailHtml(p) : '') + '</div>';
  }
  function detailHtml(p) {
    return '<div class="ev-dt">' + lines(p.rows).filter(l => l[0].kind !== 'give').map(l => '<p><span>' + lineDay(l) + ' <b>' + h(lineText(l)) + '</b><small>' + h(lineBy(l)) + '</small></span>' +
      (l.some(r => r.usedAt) ? '' : '<button type="button" class="hc-link" data-ev="del" data-v="' + l.map(r => r.id).join(',') + '">刪掉</button>') + '</p>').join('') +
      (st.rn == null ? '<p class="ev-act"><button type="button" class="hc-link" data-ev="take" data-v="' + h(p.player) + '">✍️ 幫他登記</button><button type="button" class="hc-link" data-ev="rn" data-v="' + h(p.player) + '">✏️ 改名字</button></p>' :
        '<div class="row2"><input id="ev-rn" class="note" maxlength="20" autocomplete="off" aria-label="新的名字" value="' + h(st.rn) + '"><button type="button" class="hc-b" data-ev="rnok" data-v="' + h(p.player) + '">存</button><button type="button" class="hc-b g" data-ev="rnno">取消</button></div><p class="hc-muted">改成已經有的名字，會合併成同一個人。</p>') + '</div>';
  }
  function listHtml() {
    const all = tally(rows), q = clean(st.q).toLowerCase(), F = [['all', '全部', all.length], ['todo', '可以換', all.filter(p => p.todo).length], ['pend', '還沒骰', all.filter(p => p.pend).length]];
    const list = all.filter(p => (!q || p.player.toLowerCase().includes(q)) && (st.f === 'all' || (st.f === 'pend' ? p.pend : p.todo))).sort((a, b) => (!!b.todo - !!a.todo) || (!!b.pend - !!a.pend) || b.last - a.last);
    return '<div class="chips ev-f">' + F.map(([k, t, n]) => chip('f', k, t + ' ' + n, st.f === k)).join('') + '</div>' + (list.length ? list.map(personHtml).join('') : '<p class="hc-muted pad">' + (all.length ? '沒有符合的玩家' : '還沒有人登記') + '</p>');
  }
  const viewHtml = () => '<input id="ev-q" class="note" autocomplete="off" placeholder="🔍 搜尋玩家" aria-label="搜尋玩家" value="' + h(st.q) + '"><div id="ev-list">' + listHtml() + '</div><div class="ev-out"><button type="button" class="hc-b g" data-ev="copy">📋 複製文字</button><button type="button" class="hc-b" data-ev="xlsx">⬇️ 匯出 Excel</button></div>';

  function inner() {
    const last = st.last;
    return '<div class="ev-top"><div class="ev-seg" role="tablist"><button type="button" class="' + (st.view === 'in' ? 'on' : '') + '" data-ev="view" data-v="in">✍️ 登記</button><button type="button" class="' + (st.view === 'out' ? 'on' : '') + '" data-ev="view" data-v="out">🔍 查看</button></div><button type="button" class="hc-link" data-ev="rule">📜 規則 ' + (st.rule ? '▴' : '▾') + '</button></div>' +
      (st.rule ? rulesHtml(st.rl) : '') + (err ? '<p class="host-err">' + h(err) + ' <button type="button" class="hc-link" data-ev="retry">再試一次</button></p>' : '') +
      (!loaded && !o.demo() ? (err ? '' : '<p class="hc-muted pad">讀取中…</p>') :
        (st.view === 'in' ? formHtml() : '') + (last ? '<div class="ev-last" role="status"><span>' + last.text + '</span>' + (last.give ? '<button type="button" class="hc-b" data-ev="give" data-v="' + h(last.give) + '">給了</button>' : '') + (last.undo ? '<button type="button" class="hc-link" data-ev="undo">↩︎ 復原</button>' : '') + '</div>' : '') + (st.view === 'in' ? waitHtml() : viewHtml()));
  }
  // 第一次打開（或重新整理後直接停在這一頁）才去抓
  const html = () => { if (!loaded && !reading && !err && !o.demo()) setTimeout(load, 0); return '<div id="hc-ev" class="ev">' + inner() + '</div>'; };
  function paint() {
    const box = $('hc-ev'); if (!box) return;
    const a = document.activeElement, id = box.contains(a) ? a.id : '', pos = id && a.selectionStart;
    box.innerHTML = inner();
    if (id) { const n = $(id); n?.focus({preventScroll:true}); if (pos != null) try { n.setSelectionRange(pos, pos); } catch {} }
  }

  // ---- 按鈕 ----
  async function reg(force) {
    const name = clean(st.name), m = mode(), pk = PICKS.find(x => x.key === st.pick), singer = clean(st.singer);
    if (!name) { o.toast('先填玩家名字'); return $('ev-name')?.focus(); }
    if ((m === '1' || m === '3') && !st.buf.length) return o.toast(m === '1' ? '先按骰到幾' : '先按失敗、中 1-2-5 或豹子');
    if (m === 'more' && !pk) return o.toast('先選是哪一種');
    if (m === 'more' && pk.kind === 'card' && !singer) { o.toast('辦卡要填是哪位歌手'); return $('ev-singer')?.focus(); }
    const old = find(name), k = name.toLowerCase();
    // 名字很像登記過的人（雛菊／小雛菊）：先問是不是同一個，免得分成兩個人算
    if (!old && !force) { st.like = recent().map(p => p.player).filter(x => { const y = x.toLowerCase(); return y.includes(k) || k.includes(y); }).slice(0, 3); if (st.like.length) return paint(); }
    st.like = [];
    const day = dayNow(), as = whose(), tag = other() ? '（' + (day === today() ? '今天' : dayMd(day)) + ' ' + h(as) + '檔）' : '', roll = m === '1' || m === '3', buf = st.buf.slice(), n = m === 'wait' ? st.n : 1;
    const list = roll ? await send('reg', {player:name, play:Number(m), rolls:buf, pend:st.pend, day}, as) : await send('add', {player:name, kind:m === 'wait' ? 'dice' : pk.kind, src:m === 'wait' ? '' : pk.src, singer:m === 'more' && pk.kind === 'card' ? singer : '', n, day}, as);
    if (!list) return;
    const p = find(list[0].player), who = B(p.player), undo = ['del', {ids:list.map(r => r.id)}];
    Object.assign(st, {name:'', buf:[], n:1, pend:true, pick:'', singer:'', mode:'', open:list[0].kind === 'card' ? list[0].id : 0});
    if (m === 'wait') return done(who + ' 記了 ' + n + ' 次還沒骰' + (p.wait.length > n ? '，總共 ' + p.wait.length + ' 次' : '') + tag, undo);
    if (!roll) return done(list[0].kind === 'box' ? who + ' 可以用 ' + h(reward(list[0]).label) + tag : who + ' 辦了 ' + h(pk.src + '（' + singer + '）') + '，下面填加碼骰子' + tag, undo);
    const paid = (old?.wait.length || 0) - p.wait.length, got = p.earned - (old?.earned || 0), tri = m === '3' ? cnt(buf, 2) : 0;
    done((got > 0 ? '🎉 ' : '') + who + ' 骰 ' + m + ' 顆：' + h(rollsText(Number(m), buf)) + '。' + (got > 0 ? '<b>湊滿了，可以換「' + CARD + '」' + (got > 1 ? ' ×' + got : '') + '</b>' : h(m === '1' ? oneText(p) : threeText(p))) +
      (tri ? '。🎉 豹子：雙費半價 1 次' + (tri > 1 ? ' ×' + tri : '') : '') + (paid > 0 ? '（扣掉之前沒骰的 ' + paid + ' 次' + (p.wait.length ? '，還剩 ' + p.wait.length + ' 次' : '') + '）' : '') + tag, undo, got > 0 ? p.player : '');
  }
  async function onClick(b) {
    const v = b.dataset.v, k = b.dataset.ev, id = Number(v);
    if (k === 'view') { st.view = v; st.last = null; st.day = ''; st.who = ''; paint(); return load(); }
    if (k === 'rule') { st.rule = !st.rule; return paint(); }
    if (k === 'rl') { st.rl = st.rl.includes(v) ? st.rl.filter(x => x !== v) : [...st.rl, v]; return paint(); }
    if (k === 'retry') { err = ''; paint(); return load(); }
    if (k === 'name') { st.name = v; st.like = []; return paint(); }
    if (k === 'singer') { st.singer = v; return paint(); }
    if (k === 'mode') { if (v !== mode()) st.buf = []; st.mode = v; return paint(); }
    if (k === 'pick') { st.pick = v; return paint(); }
    if (k === 'pend') { st.pend = !st.pend; return paint(); }
    if (k === 'n') { st.n = Math.min(20, Math.max(1, st.n + id)); return paint(); }
    if (k === 'd') { if (st.buf.length >= 20) return o.toast('一次最多 20 個，先登記再繼續'); st.mode = mode(); st.buf.push(id); return paint(); }
    if (k === 'back') { st.buf.pop(); return paint(); }
    if (k === 'reg') return reg(false);
    if (k === 'like') { if (v) { st.name = v; } return reg(true); }
    if (k === 'take') { Object.assign(st, {view:'in', name:v, mode:'', buf:[], pend:true, like:[], last:null}); paint(); $('hc-ev')?.scrollIntoView({block:'nearest', behavior:'smooth'}); return; }
    if (k === 'open') { st.open = st.open === id ? 0 : id; return paint(); }
    if (k === 'cardroll') { const l = await send('roll', {id:Number(b.dataset.id), rolls:[id]}); if (!l) return; const r = l[0], w = reward(r); st.open = l[1]?.id || 0; return done(B(r.player) + ' 骰到 ' + r.roll + '：' + (w ? h(w.label) : '再骰一次，已經自動多 1 次'), ['del', {ids:[r.id]}]); }
    if (k === 'undo') { const u = st.last?.undo; if (!u) return; const l = await send(u[0], u[1]); if (l) done('已經復原', null); return; }
    if (k === 'f') { st.f = v; return paint(); }
    if (k === 'more') { st.more = st.more === v ? '' : v; st.rn = null; return paint(); }
    if (k === 'give') { const p = find(v), l = await send('give', {player:v, expect:p?.given.length || 0}); if (l) done('登記好了：' + B(v) + ' 拿到「' + CARD + '」', ['del', {ids:l.map(x => x.id)}]); return; }
    if (k === 'ungive') { const l = await send('del', {ids:[id]}); if (l) done('已取消：「' + CARD + '」還沒給 ' + B(l[0].player), ['undel', {ids:l.map(x => x.id)}]); return; }
    if (k === 'use') { const l = await send('use', {id, what:b.dataset.w || ''}); if (l) { const w = reward(l[0]); done('登記好了：' + B(l[0].player) + ' 已' + w.verb + ' ' + h(w.label), ['unuse', {id}]); } return; }
    if (k === 'unuse') { const l = await send('unuse', {id}); if (l) done('已取消：' + B(l[0].player) + ' 的 ' + h(reward(l[0]).label) + ' 還沒' + reward(l[0]).verb, null); return; }
    if (k === 'del') { const ids = v.split(',').map(Number), t = lineText(rows.filter(r => ids.includes(r.id))), l = await send('del', {ids}); if (l) { const back = l.filter(r => !r.del).length; done('刪掉 ' + B(l[0].player) + ' 的「' + h(t) + '」' + (back ? '，有 ' + back + ' 次退回還沒骰' : ''), back ? null : ['undel', {ids:l.map(x => x.id)}]); } return; }
    if (k === 'rn') { st.rn = v; paint(); const i = $('ev-rn'); i?.focus(); i?.select(); return; }
    if (k === 'rnno') { st.rn = null; return paint(); }
    if (k === 'rnok') { const to = clean(st.rn || ''); if (!to) return o.toast('名字不能空白'); if (to === v) { st.rn = null; return paint(); } const l = await send('rename', {from:v, player:to}); if (l) { st.rn = null; st.more = l[0].player; done(B(v) + ' 改成 ' + B(l[0].player), null); } return; }
    if (k === 'copy') return o.copy(eventText(rows));
    if (k === 'xlsx') { if (!rows.some(r => !r.del)) return o.toast('還沒有登記，沒有東西可以匯出'); try { const {makeXlsx, downloadBlob} = await import('./xlsx-lite.js?v=12.26-XLSX.2'); downloadBlob(makeXlsx(eventSheets(rows)), '聲瑪活動登記_' + new Date(Date.now() + 8 * HR).toISOString().slice(0, 10).replace(/-/g, '') + '.xlsx'); o.toast('已匯出 Excel'); } catch { o.toast('匯出沒有成功，再試一次'); } }
  }
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-ev]'); if (b && $('hc-ev')?.contains(b)) onClick(b); });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'ev-name') { st.name = t.value; st.like = []; $('ev-name-sug').innerHTML = nameSug(); $('ev-rest').innerHTML = restHtml(); }
    else if (t.id === 'ev-singer') { st.singer = t.value; $('ev-singer-sug').innerHTML = singerSug(); }
    else if (t.id === 'ev-q') { st.q = t.value; $('ev-list').innerHTML = listHtml(); }
    else if (t.id === 'ev-rn') st.rn = t.value;
  });
  document.addEventListener('change', e => { if (e.target.id !== 'ev-day' && e.target.id !== 'ev-who') return; st[e.target.id === 'ev-day' ? 'day' : 'who'] = e.target.value; $('ev-rest').innerHTML = restHtml(); });
  document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return; if (e.target.id === 'ev-name') { e.preventDefault(); e.target.blur(); paint(); } else if (e.target.id === 'ev-singer') { e.preventDefault(); reg(false); } else if (e.target.id === 'ev-rn') { e.preventDefault(); document.querySelector('[data-ev="rnok"]')?.click(); } });

  return {
    html, text: () => eventText(rows), open: () => load(), team: () => team,
    ready: () => loaded || !!err || o.demo(),
    line: s => eventLine(rows, s),
    tick: () => { if (($('hc-ev') || o.need?.()) && !document.hidden && Date.now() > nextAt && o.live()) load(); },
    reset: () => { rows = []; cursor = null; recall(); loaded = false; st.last = null; nextAt = 0; if ($('hc-ev') || o.need?.()) load(); },
  };
}
