// 1.2-FAST 換時段、換人馬上看到：看過的每一檔都留在這台（只放在記憶體，關掉就沒了），先拿出來給主持看，後台再補最新的。
//   沒看過的那檔：用手上有的先拼（班表排的人、她自己那幾檔的現點、收益），不知道的數字寫「…」，不拿 0 或別檔的數字充數。
//   不多抓：只記看過的，不先把每一檔都抓下來；再看一次時帶著上次的編號去問，沒變後台只回「沒變」。
const HOUR = 3600e3, KEEP = 24, at = s => Date.parse(s);
export function createShelf() {
  const m = new Map(); // 鑰匙（誰在看｜誰的檔｜幾點）→ {board, version, fp, got, dirty}
  return {
    get: k => m.get(k),
    has: b => [...m.values()].some(x => x.board === b),
    put(k, x) { m.delete(k); m.set(k, x); while (m.size > KEEP) m.delete(m.keys().next().value); },
    del: k => m.delete(k),
    dirty(k) { const x = m.get(k); if (x) x.dirty = true; },
    boards: () => [...m.values()].map(x => x.board),
    clear: () => m.clear(),
  };
}
// 每一檔都一樣、跟幾點無關的：拿舊的那檔出來時換成手上最新的
const SHARED = ['schedule', 'scheduleFull', 'ext', 'freq', 'hosts', 'hours', 'space', 'extendUntil', 'closesAt', 'handover', 'bday', 'feed', 'live'];
export const carry = (to, from) => { if (to !== from) for (const k of SHARED) if (k in from) to[k] = from[k]; return to; };
// 記事本、模板、打卡表自己打的字、兩本記事本的名字是「人」的，不是「那一檔」的：拿舊的那檔出來時，換成手上最後看到的那份，才不會拿到改之前的字
const OWN = ['pad', 'history', 'shortcuts', 'tasks', 'checkinOverride', 'template', 'padUpdatedAt', 'padBy', 'padTag'];
export function latest(to, boards, who) {
  const a = boards.find(b => b?.mine && b.mine.host === to.mine?.host && !b.noPad), m = boards.find(b => b?.memo?.host === who);
  if (a && a !== to) for (const k of OWN) if (k in a.mine) to.mine[k] = a.mine[k];
  if (m) to.memo = m.memo; return to;
}
// 這一檔以後台最新那份為準的欄位有沒有動過：full＝真的整份；half＝現點、金牌知道，提歌、忙碌、備注不知道；none＝只知道班表排誰
export function draftBoard({cur, seen = [], hour, who, now}) {
  const real = [...seen.filter(b => !b.draft), ...(cur.draft ? [] : [cur])];
  const mineOf = b => b.mine?.host === who ? b.mine : null, rowIn = m => (m?.shift || []).find(r => at(r.hour) === hour);
  const same = real.findLast(b => at(b.hourStart) === hour), src = mineOf(real.findLast(b => rowIn(mineOf(b))) || {}), row = rowIn(src), me = mineOf(real.findLast(mineOf) || {});
  const auto = s => Number((src.shiftLive || []).find(x => x.streamer_id === s.id && at(x.hour) === hour)?.live) || 0;
  const streamers = same ? same.streamers : (cur.streamers || []).map(s => ({...s, live: row ? auto(s) : null, pulled: null, rows: []}));
  const hourly = same ? same.hourly : Object.fromEntries((row ? src.shiftHourly || [] : []).filter(x => at(x.hour) === hour).map(x => [x.subject, {pulls: null, live: x.live, gold: x.gold, busy: null, note: '', gold_asked: 99}]));
  const plan = (cur.schedule || {})[String(hour)];
  // 還沒開過的新的一檔：班表排的人；班表沒排就先沿用她自己上一檔的（跟後台同一套）
  const last = hour === now ? (real.map(mineOf).filter(Boolean).flatMap(m => m.shift || []).findLast(r => at(r.hour) === hour - HOUR)?.lineup || []) : [];
  const sameMine = same && mineOf(same), lineup = sameMine?.lineup || (row?.lineup?.length ? row.lineup : plan?.lineup?.length ? plan.lineup : last);
  const mine = {...(me || {pad: '', history: [], tasks: {}, template: '', checkinOverride: null}), host: who, lineup, unassigned: sameMine?.unassigned || row?.unassigned || [], fullMic: sameMine?.fullMic ?? row?.full_mic ?? null,
    shift: (src?.shift || []).filter(r => at(r.hour) <= hour), shiftHourly: src?.shiftHourly || [], shiftLive: src?.shiftLive || []};
  return carry({hour: '', hourStart: new Date(hour).toISOString(), streamers, hourly, mine, ...(same ? {pre: same.pre, talk: same.talk} : {}), draft: same ? 'full' : row ? 'half' : 'none', noPad: !me, locked: cur.locked, memo: cur.memo}, cur);
}
