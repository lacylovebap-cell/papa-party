// 1.3-ONCE.1（第三步，省流量）：通知清單以前每次都把最近 51 則整份拿一遍（15～20 KB）。
// 現在跟後台說「我手上有這幾則」（每則一個指紋，由資料庫算），沒變的只回第幾則，變了的、新的才有內容，在這裡拼回跟以前一模一樣的樣子。
// 後台還沒換、被關掉、回的跟以前一樣：原封不動交出去。拼不起來（理論上不會）：不帶指紋重拿一份完整的。
const KEEP = 8;
const copy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
export function createNoticeLight() {
  const held = new Map(); // 哪個身分的第幾頁 → 上次的每一則（h 指紋、r 內容）和清單以外的（rest）
  return {
    clear() { held.clear(); },
    async inbox(api, who, body) {
      const key = who + '|' + (body.page || 0), old = held.get(key), light = {have: old ? old.rows.map(x => x.h) : [], rest: old ? old.restH : null};
      const d = await api({...body, light});
      if (d?.light !== 1) { held.delete(key); return d; }
      const rows = Array.isArray(d.rows) ? d.rows.map(x => typeof x === 'number' ? old?.rows[x] : x) : [null], rest = Object.hasOwn(d, 'rest') ? d.rest : d.restH === old?.restH ? old?.rest : undefined;
      if (rows.some(x => !x || typeof x.h !== 'string' || !x.r) || !rest || typeof rest !== 'object') { held.delete(key); return api(body); }
      held.delete(key); held.set(key, {rows, restH: d.restH, rest}); while (held.size > KEEP) held.delete(held.keys().next().value);
      const {light: _l, rows: _r, restH: _h, rest: _t, ...others} = d;
      return {...copy(rest), rows: rows.map(x => copy(x.r)), ...others};
    }
  };
}
