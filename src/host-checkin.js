// 打卡表：主持自己打的字留著，其他行照舊跟著系統更新（1.01-SHARE.108）
// base＝她開始打字時系統帶入的樣子、mine＝她改完的樣子、auto＝系統現在算的。一行一行比，只有她動過的那幾行才留她的：
//   打在後面的字 → 接在最新的數字後面；整行改寫 → 照她的；只改數字 → 先照她的，那一行系統後來有新數字就用新的（歌手晚登記才不會兩邊各算一次）
const LABEL = /^[^：]{1,8}：/, SINGER = /^(.*?)\d+\((\d+)\)$/;
const plain = s => s.replace(/全麥/g, '').replace(/[\d\s.,+＋\-−–~=:()（）、，波]/g, '');
function keyed(text) {
  const seen = {};
  return text.split('\n').map(line => {
    if (!line.trim()) return {line, key: ''};
    const name = (LABEL.exec(line) || [])[0] || (SINGER.exec(line) || [])[1] || line, n = seen[name] = (seen[name] || 0) + 1;
    return {line, name, key: name + '\n' + n};
  });
}
// 同一行：她改過、系統也有新的
function one(base, mine, auto) {
  if (mine === base || mine === auto) return auto;
  if (auto === base) return mine;
  const label = (LABEL.exec(base) || [''])[0], host = (/([^：\s\d]+?)全麥\+/.exec(auto) || [])[1] || '';
  const text = s => plain(s.slice(label && s.startsWith(label) ? label.length : 0).replace(host || '\n', '')), t = text(mine);
  if (!t || t === text(base) || t === text(auto)) return auto; // 只改了數字
  const who = !label && SINGER.exec(base), rest = who && mine.startsWith(who[1]) ? /^\d+\(\d+\)(.+)$/.exec(mine.slice(who[1].length)) : null;
  if (rest) return auto + rest[1]; // 主播那一行：數字用最新的，後面的字留著
  if (!mine.startsWith(base)) return mine;
  const more = mine.slice(base.length); // 打在後面的字
  return auto + (base === label && auto !== label && !/^\s*[、，,/(（]/.test(more) ? '、' : '') + more;
}
export function mergeSheet(base, mine, auto) {
  if (mine === base) return auto;
  const B = keyed(base).filter(x => x.key), N = keyed(auto), now = new Map(N.filter(x => x.key).map(x => [x.key, x.line])), left = new Set(B);
  const take = f => { let hit = null; for (const b of left) if (f(b) && (!hit || b.name.length > hit.name.length)) hit = b; if (hit) left.delete(hit); return hit; };
  const M = mine.split('\n').map(line => ({line, from: null}));
  for (const m of M) if (m.line.trim()) m.from = take(b => b.line === m.line);
  for (const m of M) if (m.line.trim() && !m.from) m.from = take(b => m.line.startsWith(b.name));
  const out = [];
  for (const {line, from} of M) {
    if (!from) out.push({key: '', line});
    else if (now.has(from.key)) out.push({key: from.key, line: one(from.line, line, now.get(from.key))});
    else if (line !== from.line) out.push({key: '', line}); // 人已經移出，但她有自己寫字：留著
  }
  // 系統新多出來的行（例如加了主播）放回該在的位置；她刪掉的行不再冒出來，除非那一行後來有新的歌數或內容
  const cut = new Map([...left].map(b => [b.key, b.line])), songs = s => (SINGER.exec(s) || [, , s])[2];
  let at = -1;
  for (const {key, line} of N) {
    if (!key) continue;
    const i = out.findIndex(x => x.key === key);
    if (i >= 0) { at = i; continue; }
    if (cut.has(key) && songs(cut.get(key)) === songs(line)) continue;
    if (at < 0 ? false : out[at].line.startsWith('麥序：') && out[at + 1]?.line === '') at++;
    out.splice(++at, 0, {key, line});
  }
  return out.map(x => x.line).join('\n');
}
