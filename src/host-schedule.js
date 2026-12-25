// 12.14-SHARE.8 主持看板：讀「從 Excel／騰訊文檔複製的整週班表」（12.26-SHARE.84：「小＋主持名字」在這一檔哪一格都算主持）
// 格式：一列日期（12/14、12/15…），每天佔 4 格：第 1 格主持（可能寫成「小＋名字」），右邊 3 格是當檔主播；
// 每個時段（19:00-20:00）佔 2 列；00:00 以後算前一天的夜班（實際是隔天凌晨）。
const TZ = 8 * 3600e3;
const clean = s => String(s ?? '').replace(/\s+/g, '').trim();

// people: [{id, name}]；回傳對到的人，或 null
export function matchName(raw, people, {host = false} = {}) {
  const n = clean(raw);
  if (!n) return null;
  const tries = host && n.startsWith('小') && n.length > 2 ? [n, n.slice(1)] : [n];
  for (const t of tries) {
    const exact = people.find(p => clean(p.name) === t);
    if (exact) return exact;
  }
  for (const t of tries) {
    // 「風間」→「風間駿」：簡寫只對到一個人才算
    const pre = people.filter(p => clean(p.name).startsWith(t) || t.startsWith(clean(p.name)));
    if (pre.length === 1) return pre[0];
  }
  if (host) {
    // 「小葵葵」這種：找名字裡包含、最長的那位
    const inside = people.filter(p => clean(p.name).length >= 2 && n.includes(clean(p.name))).sort((a, b) => clean(b.name).length - clean(a.name).length);
    if (inside.length) return inside[0];
  }
  return null;
}

export function parseSchedule(text, people, now = Date.now(), {startHour = null, hosts = []} = {}) {
  const rows = String(text || '').replace(/\r/g, '').split('\n').map(r => r.split('\t'));
  // 12.26：主持會寫成「小＋主持名字」（小樹兒、小烈子）。這種寫法不管在這一檔的哪一格，都算這一檔的主持，不算新主播
  const hostSet = new Set((hosts || []).map(clean).filter(Boolean));
  // 例：小樹兒→樹兒、小烈子→烈子、小小葵→小葵（單寫「小葵」是主播小葵）
  const hostMark = n => (n.length > 2 && n.startsWith('小') && hostSet.has(n.slice(1)) ? n.slice(1) : '');
  const nowTw = new Date(now + TZ);
  const year = nowTw.getUTCFullYear(), month = nowTw.getUTCMonth() + 1;
  let days = null;
  for (const r of rows) {
    const cols = r.map((c, i) => [i, clean(c).match(/^(\d{1,2})\/(\d{1,2})$/)]).filter(([, m]) => m);
    if (cols.length >= 2) { days = cols.map(([i, m]) => ({col: i, m: +m[1], d: +m[2]})); break; }
  }
  if (!days) {
    // 只貼自己當班那幾小時（沒有日期列）：當作「今晚這一班」，時段欄右邊整塊就是這一天
    const shiftDay = new Date(now + TZ - (nowTw.getUTCHours() < 6 ? 864e5 : 0));
    days = [{col: 1, m: shiftDay.getUTCMonth() + 1, d: shiftDay.getUTCDate(), single: true}];
  }
  days.forEach((d, i) => {
    d.end = i + 1 < days.length ? days[i + 1].col : d.single ? 99 : d.col + 4;
    d.y = d.m < month - 6 ? year + 1 : d.m > month + 6 ? year - 1 : year;
  });

  const slots = [];
  let cur = null;
  for (const r of rows) {
    const t = clean(r[0]).match(/^(\d{1,2})[:：](\d{2})/);
    if (t) { cur = {h: +t[1], rows: []}; slots.push(cur); }
    if (cur) cur.rows.push(r);
  }
  let noTime = false;
  if (!slots.length) {
    // 連時段欄都沒有（只框自己那幾格）：最左格有主持名字的那列就是新的一小時，從 startHour 往後排
    noTime = true;
    const body = rows.filter(r => r.some(c => clean(c)));
    if (!body.length) return {items: [], unknown: []};
    for (const r of body) {
      if (clean(r[0]) || !cur) { cur = {rows: []}; slots.push(cur); }
      cur.rows.push(['', ...r]);
    }
    const st = startHour ?? nowTw.getUTCHours();
    slots.forEach((x, i) => { x.h = (st + i) % 24; });
  }

  const items = [], unknown = new Map();
  for (const day of days) {
    for (const s of slots) {
      const base = Date.UTC(day.y, day.m - 1, day.d, s.h) - TZ + (s.h < 6 ? 24 * 3600e3 : 0);
      let hostRaw = clean(s.rows[0][day.col]);
      const names = [], ids = [], miss = [];
      s.rows.forEach((r, ri) => {
        for (let c = day.col + 1; c < day.end; c++) names.push(r[c]);
        if (ri > 0) names.push(r[day.col]);
      });
      // 「小＋主持」寫在主持格以外（例如第二列）：當這一檔的主持，不放進麥序、也不算找不到
      let mark = '';
      const rest = [];
      for (const raw of names.map(clean).filter(Boolean)) {
        const mk = hostMark(raw);
        if (mk) { if (!mark) mark = mk; } else rest.push(raw);
      }
      // 主持格空白，或主持格沒有用「小＋主持」寫法（其實是主播）：就用「小＋主持」那位當主持，主持格的名字改當主播
      if (mark && !hostMark(hostRaw)) { if (hostRaw) rest.unshift(hostRaw); hostRaw = '小' + mark; }
      const hostP = hostRaw ? matchName(hostRaw, people, {host: true}) : null;
      for (const raw of rest) {
        const p = matchName(raw, people);
        if (p) { if (!ids.includes(p.id)) ids.push(p.id); }
        else { miss.push(raw); unknown.set(raw, (unknown.get(raw) || 0) + 1); }
      }
      if (!hostRaw && !ids.length && !miss.length) continue;
      items.push({hour: new Date(base).toISOString(), date: day.m + '/' + day.d, h: s.h, host: hostMark(hostRaw) || hostP?.name || hostRaw.replace(/^小(?=..)/, ''), hostRaw, ids, miss});
    }
  }
  return {items, unknown: [...unknown.keys()], noTime, single: !!days[0].single};
}
