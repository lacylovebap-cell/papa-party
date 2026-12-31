// 1.1-PRE.5 主持先記（只按 +1，沒有歌名）和歌手登記（一次就有歌名、誰點的）共用同一筆：同一首只算一次，不同首就兩筆都在。
//   看板前端、PA Party 待播頁、後台、試玩頁共用這一份算法；不碰畫面。寫入的規則（preAct）跟資料庫的 papa_pre_act 一模一樣，
//   正式版寫入一律走資料庫：同一位歌手一次只處理一筆，同一秒按也有先後，不會打架。
//  mark：主持先記的一首 {id, sid, kind:'live'|'pull', hour, at, name, song, whom, rec, no:[], deny, gone, dec}
//    song、whom＝主持記得的話先幫忙補的歌名、玩家（歌手登記時帶出來）；nth＝同一分鐘記了好幾筆時，這是第幾筆（算出來的）
//    rec＝對上的那筆登記（歌手按「對，補歌名」直接綁；分開登記的要有人按「同一首」才綁，不自己合併）
//    no＝說過不是同一首的；deny＝歌手說不是他的；quit＝過了整點問過、歌手說不是，之後不再問；told＝提醒過歌手的時間；gone＝拿掉了（留著，重送的才不會又長出來）；dec＝最後是誰決定的
//  rec：歌手登記的、玩家點的 {id, sid, kind, hour, t, in, who, songs, units, amt, stored, gone, byPlayer（玩家自己點的）}；提1／提滿的口頭占位也當一筆，id 用 hold: 開頭
//  沒有先記的時候，算出來跟原本一模一樣。存歌、額度只看 rec，先記的不會動到。
export const HOUR = 3600e3;
export const LATE_MS = 6 * 3600e3;  // 過了整點才登記：先記之後 6 小時內都會問是不是同一首（查過 21 天：晚登記的 36 筆有 30 筆在 6 小時內）
export const TELL_AT = [50, 57];     // 整點前 10 分鐘還沒登記，提醒歌手一次；50 分以後才先記的，57 分補提醒。每筆還是只有一次
export const RECENT_MS = 10 * 60e3; // 登記在前、先記在後：10 分鐘內的才問
export const EDGE_MS = 60e3;        // 剛好壓在整點兩邊的：差一分鐘內還是問
// 一筆登記最多抵幾首先記的：占兩首的提歌抵兩顆圓點，半首抵一顆；存 N 首抵 N 首
export const cap = r => r.kind === 'pull' ? Math.max(1, Math.ceil(Number(r.units) || 1)) : Math.max(1, Math.round(Number(r.amt) || 1));
export const worth = r => r.gone ? 0 : r.kind === 'pull' ? (r.stored ? 0 : Number(r.units) || 1) : Number(r.amt) || 1;
const plain = s => String(s || '').replace(/[《》\s]/g, '').toLowerCase();
export const sameSong = (m, r) => !!plain(m.song) && plain(r.songs).includes(plain(m.song));
const alive = m => !!m && !m.gone && !m.deny, no = m => m.no || [];
const like = (m, r) => r.sid === m.sid && r.kind === m.kind && !no(m).includes(r.id);
// 這筆登記有沒有可能就是先記的那首。先記之後才登記的：同一檔；或過了整點、6 小時內歌手自己登記的（玩家當下點的不會是舊的那首），說過不是就不再問。
// 登記在前、先記在後的：10 分鐘內；已經說過不是同一首的那筆不再拿來問
const fits = (m, r, marks) => like(m, r) && !r.gone && (r.in > m.at ? r.hour === m.hour || (r.hour > m.hour && !m.quit && !r.byPlayer && r.in - m.at <= LATE_MS)
  : m.at - r.in <= RECENT_MS && (r.hour === m.hour || (r.hour === m.hour - HOUR && m.at - r.in <= EDGE_MS)) && !marks.some(x => !x.gone && no(x).includes(r.id)));
// 同一分鐘連按好幾下，光看時間分不出來：寫第幾筆。拿掉的也佔位置，號碼才不會跑掉
const minute = t => Math.floor(t / 60e3), nthOf = (marks, m) => { const g = marks.filter(x => x.sid === m.sid && x.kind === m.kind && x.name === m.name && minute(x.at) === minute(m.at)); return g.length > 1 ? g.findIndex(x => x.id === m.id) + 1 : 0; };
// 每一句都用同一個講法，看得出是哪一筆：小葵 20:50 先記的提歌（第 2 筆）：小明提的《晴天》
export const KIND = k => k === 'pull' ? '提歌' : '現點';
export const fillWords = m => (m.whom ? m.whom + (m.kind === 'pull' ? '提的' : '點的') : '') + (m.song ? '《' + m.song + '》' : '');
export const markWords = (m, hm) => m.name + ' ' + hm(m.at) + ' 先記的' + KIND(m.kind) + (m.nth ? '（第 ' + m.nth + ' 筆）' : '');
// 對話裡引用的那一筆現在怎麼樣了
export const refState = r => r.state === 'done' ? '已登記' + r.songs : r.state === 'gone' ? '已拿掉' : r.state === 'deny' ? '歌手說不是' : fillWords(r);
// 這一檔看得到的對話：這一檔的，加上問的那筆到現在還沒登記的（過了整點、換主持也接得下去）。引用的那筆附上現在的樣子
export function talkIn(list, marks, recs, hour) {
  const ms = pairUp(marks, recs);
  return (list || []).map(x => { const m = x.ref && marks.find(m => m.id === x.ref); if (!m) return {...x, ref: null}; const p = ms.find(y => y.id === m.id), r = p?.ok && recs.find(r => r.id === p.rec);
    return {...x, ref: {id: m.id, name: m.name, at: m.at, kind: m.kind, hour: m.hour, song: m.song, whom: m.whom || '', nth: nthOf(marks, m), rec: r?.id || null, songs: r?.songs || '', state: m.gone ? 'gone' : m.deny ? 'deny' : p?.ok ? 'done' : 'open'}}; })
    .filter(x => x.hour === hour || (x.ref?.state === 'open' && x.hour < hour && hour - x.hour <= LATE_MS));
}
// 對方問了、還沒回的那幾筆：那筆還沒登記、還沒補，之後也沒有人用同一筆回過
export const unanswered = (talk, from) => talk.filter((x, i) => x.from === from && x.ref?.state === 'open' && !(x.ref.song && x.ref.whom) && !talk.some((y, j) => j > i && y.ref?.id === x.ref.id));
// 每筆先記的對到哪一筆：綁好的 ok:true；時間、種類對得起來但還沒人確認的 ok:false（只決定要不要問、數字先不重複算）
export function pairUp(marks, recs) {
  const left = new Map(recs.map(r => [r.id, cap(r)])), out = marks.filter(alive).map(m => String(m.rec || '').startsWith('hold:') && !left.has(m.rec) ? {...m, rec: null} : m).map(m => ({...m, ok: !!m.rec, nth: nthOf(marks, m)})).sort((a, b) => a.at - b.at);
  for (const m of out) if (m.rec) left.set(m.rec, (left.get(m.rec) ?? 1) - 1);
  const order = [...recs].sort((a, b) => a.in - b.in);
  const near = f => (m, r) => r.hour === m.hour && f(m, r), any = [sameSong, m => !m.song, () => true];
  for (const pick of [...any.map(near), ...any]) for (const m of out) { // 同一檔的先配，歌名一樣的先配，再照時間
    if (m.rec) continue;
    const r = order.find(x => left.get(x.id) > 0 && fits(m, x, marks) && pick(m, x));
    if (r) { m.rec = r.id; left.set(r.id, left.get(r.id) - 1); }
  }
  return out;
}

// 某一小時每位歌手的數字：{sid: {live, pull, preLive, prePull}}；pre＝還沒登記的
export function countHour(marks, recs, hour) {
  const ms = pairUp(marks, recs), out = {}, of = sid => out[sid] || (out[sid] = {live: 0, pull: 0, preLive: 0, prePull: 0});
  for (const r of recs) {
    const away = ms.filter(m => m.rec === r.id && m.hour !== r.hour), v = worth(r);
    if (!v) continue;
    if (r.kind === 'pull') { if ((away[0]?.hour ?? r.hour) === hour) of(r.sid).pull += v; continue; } // 提歌整筆算回先記的那一檔
    if (r.hour === hour) of(r.sid).live += Math.max(0, v - away.length);
    of(r.sid).live += Math.min(v, away.filter(m => m.hour === hour).length);
  }
  for (const m of ms) if (!m.rec && m.hour === hour) { const o = of(m.sid); if (m.kind === 'pull') { o.pull++; o.prePull++; } else { o.live++; o.preLive++; } }
  return out;
}

// 還沒對上、要問的，歌手和主持看到同一題。to＝哪筆登記；ids＝哪幾筆先記的（存 3 首抵 3 首先記的也只問一次）；v＝這筆本身算幾首（提歌占兩首就是 2），同一首算 v、不同首算 v＋n；all＝說「不同首」時一起回答的（主持的 +1 都長一樣，說不是就不用每一筆再問一次）
export function asks(marks, recs) {
  const ms = pairUp(marks, recs);
  return recs.map(r => { const g = ms.filter(m => m.rec === r.id && !m.ok), m = g[0]; return m ? {ids: g.map(x => x.id), all: ms.filter(x => !x.ok && fits(x, r, marks)).map(x => x.id), n: g.length, v: worth(r), to: r.id, sid: m.sid, kind: m.kind, hour: m.hour, at: m.at, name: m.name, song: m.song || '', nth: g.length > 1 ? 0 : m.nth, songs: r.songs, who: r.who, t: r.t, now: r.hour, player: !!r.byPlayer, back: r.hour !== m.hour} : null; }).filter(Boolean);
}
// 還沒有人登記的（包含歌手說不是他的）
export const toTell = (marks, recs, hour) => pairUp(marks, recs).filter(m => !m.rec && !m.told && m.hour === hour).map(m => m.id); // 快整點還沒登記、還沒提醒過的
export const openMarks = (marks, recs) => [...pairUp(marks, recs).filter(m => !m.rec), ...marks.filter(m => m.deny && !m.gone).map(m => ({...m, nth: nthOf(marks, m)}))].sort((a, b) => a.at - b.at);

// 後台用：把先記的加進看板原本的數字。沒有先記的時候什麼都不動，數字跟原本一模一樣
export const shift = (marks, recs, hour) => { const a = countHour(marks, recs, hour), b = countHour([], recs, hour), out = {}; for (const sid of new Set([...Object.keys(a), ...Object.keys(b)])) { const live = (a[sid]?.live || 0) - (b[sid]?.live || 0), pull = (a[sid]?.pull || 0) - (b[sid]?.pull || 0); if (live || pull) out[sid] = {live, pull}; } return out; };
export function boardPre(marks, recs, hour) {
  const near = x => x.hour <= hour && x.hour >= hour - LATE_MS, by = new Map(recs.map(r => [r.id, r]));
  return {open: openMarks(marks, recs).filter(near), ask: asks(marks, recs).filter(a => near(a) || a.now === hour),
    done: pairUp(marks, recs).filter(m => m.ok && near(m) && by.get(m.rec) && !by.get(m.rec).gone).map(m => ({id: m.id, sid: m.sid, kind: m.kind, hour: m.hour, at: m.at, name: m.name, nth: m.nth, whom: m.whom, rec: m.rec, songs: by.get(m.rec).songs, who: by.get(m.rec).who, okAt: Math.max(m.at, by.get(m.rec).in)}))};
}
// 歌手自己開「加入待播」時要問哪一筆：這一檔的先問；沒有才問上一檔漏掉的（說過不是的、超過 6 小時的不問）。old＝上一檔的，一定要選是或不是
export function formAsk(open, kind, hour, now) {
  const l = open.filter(m => m.kind === kind && !m.deny && (m.hour === hour || (m.hour < hour && !m.quit && now - m.at <= LATE_MS))), near = l.find(m => m.hour === hour) || l[0];
  return near ? {near, old: near.hour < hour, all: l.filter(m => m.hour === near.hour).map(m => m.id)} : null;
}

// ---------- 寫入：一次一個動作，做完才輪到下一個。回傳 {marks, out} ----------
//  b.act：pre 先記、del 拿掉、fill 補歌名、玩家、answer 回答、redo 改回答（拆開／改成同一首）、deny 不是我的、keep 還是算、bind 歌手從那筆登記、tell 提醒過了
const plus = (l, x) => [...new Set([...l, x].filter(Boolean))], less = (l, x) => l.filter(y => y !== x);
export function preAct(marks, b, now) {
  const get = id => marks.find(m => m.id === id && !m.gone), put = (id, f) => { marks = marks.map(m => m.id === id ? {...m, ...f} : m); }, done = (out = {}) => ({marks, out});
  if (b.act === 'pre') {
    if (marks.some(m => m.id === b.rid + ':0')) return done({again: true}); // 網路慢重送的：同一下只算一次
    for (let i = 0; i < Math.max(1, Math.min(50, b.n || 1)); i++) marks = [...marks, {id: b.rid + ':' + i, sid: b.sid, kind: b.kind, hour: b.hour, at: now, name: b.name, song: '', whom: '', rec: null, no: [], deny: false, gone: false, quit: false, told: null, dec: null}];
    return done();
  }
  if (b.act === 'tell') { const ids = b.ids.filter(id => { const x = get(id); return x && !x.rec && !x.deny && !x.told; }); ids.forEach(id => put(id, {told: now})); return done({told: ids}); } // 每筆只會提醒一次
  const m = get(b.id || b.ids?.[0]); if (!m) return done({miss: true});
  const settle = (x, to, same) => put(x.id, {rec: same ? to : null, no: same ? less(no(x), to) : plus(no(x), to), quit: same ? false : x.quit || !!b.late, dec: b.name});
  const now_ = x => x.rec === b.to ? true : no(x).includes(b.to) ? false : null; // 這題現在的答案：null＝還沒人回
  if (b.act === 'answer') {
    let late = null;
    for (const id of b.ids) { const x = get(id); if (!x) continue; const v = now_(x); if (v === null) settle(x, b.to, b.same); else if (v !== b.same) late = {same: v, name: x.dec || ''}; }
    return done(late ? {late} : {}); // 後到、答案又不一樣的：不蓋掉，告訴他對方怎麼決定的
  }
  if (b.act === 'redo') { for (const id of b.ids) { const x = get(id); if (x) settle(x, b.to, b.same); } return done(); }
  if (b.act === 'del') { if (m.rec) return done({busy: true}); put(m.id, {gone: true}); return done(); }
  if (b.act === 'fill') { // 只改有送來的欄位；剛剛有人填了別的就不蓋掉
    if (m.rec) return done({busy: true}); const keys = ['whom', 'song'].filter(k => b[k] != null), hit = keys.find(k => m[k] && m[k] !== (b.was?.[k] || '') && m[k] !== b[k]);
    if (hit) return done({changed: m[hit]}); put(m.id, Object.fromEntries(keys.map(k => [k, b[k]]))); return done();
  }
  if (b.act === 'deny') { if (m.rec) return done({busy: true}); put(m.id, {deny: true, dec: b.name}); return done(); }
  if (b.act === 'keep') { put(m.id, {deny: false}); return done(); }
  if (b.act === 'bind') { if (m.rec || m.deny) return done({alone: true}); put(m.id, {rec: b.rec, dec: b.name}); return done(); } // 那筆已經被拿掉或補過：登記照樣留著，自己算一首
  return done({miss: true});
}
