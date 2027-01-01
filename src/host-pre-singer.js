// 1.1-PRE.10 主持先記，歌手這一邊：待播頁最上面的那幾行、阿碧探頭講、跟主持說一句、「加入待播」時問是不是那一首。
//   看到的和主持看板是同一筆（算法在 host-pre.js，資料由主持看板的後台給，只拿得到自己的）。沒有先記的時候什麼都不顯示。
import {HOUR, formAsk, KIND, markWords, fillWords, refState, unanswered} from './host-pre.js?v=1.1-PRE.10';
const ENDPOINT = 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-board';
const hm = t => new Date(t + 288e5).toISOString().slice(11, 16), HH = t => Number(hm(t).slice(0, 2)), hourOf = t => Math.floor(t / HOUR) * HOUR;
export function createHostPreSinger({document, h, apikey, toast, active, room = () => '', token, hub, goQueue, addSong, wire = () => {}, queue = () => []}) {
  const window = document.defaultView || globalThis, $ = s => document.querySelector(s), none = () => ({open: [], ask: [], done: [], talk: [], duty: undefined});
  let V = none(), skew = 0, seen = new Set(), said = null, first = true, talkOpen = false, once = false, ref = '', mine = '', busy = null, again = false, mutedTill = 0, typedAt = 0, loadedAt = 0, css = false, lateQ = null, hour0 = 0;
  const draft = new Map(), now = () => Date.now() + skew, hour = () => hourOf(now()), on = () => { try { return !!active(); } catch { return false; } };
  // ---------- 連線 ----------
  async function post(body) {
    const t = await token(); if (!t) throw Error('請重新登入');
    const r = await fetch(ENDPOINT, {method: 'POST', headers: {'Content-Type': 'application/json', apikey}, body: JSON.stringify({...body, token: t}), signal: globalThis.AbortSignal?.timeout?.(15e3)}), d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw Error(d.error || '連線不穩，請再試一次'); return d;
  }
  const take = (d, k) => { if (k !== mine || !Array.isArray(d.open)) return; V = {open: d.open, ask: d.ask || [], done: d.done || [], talk: d.talk || [], duty: d.duty}; skew = d.now - Date.now(); loadedAt = Date.now(); paint(); };
  async function load() {
    if (!on()) return; if (busy) { again = true; return busy; } const k = mine;
    busy = post({op: 'pre'}).then(d => take(d, k)).catch(() => {}).finally(() => { busy = null; if (again) { again = false; void load(); } }); return busy;
  }
  async function act(body) { const k = mine; mutedTill = Date.now() + 1500; try { const d = await post({op: 'preAct', ...body}); take(d, k); if (d.busy) toast('這首剛剛已經登記好了'); else if (d.miss) toast('主持剛剛拿掉這一筆了'); return d; } catch (e) { toast(e.message); return null; } finally { mutedTill = Date.now() + 600; } }
  // 後台說有變：自己剛按的那一下已經拿到新的，就不再抓
  let waking = 0; function wake() { if (!on()) return; clearTimeout(waking); waking = setTimeout(load, Math.max(120, mutedTill - Date.now())); }
  globalThis.__papaPre = wake;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on() && Date.now() - loadedAt > 60e3) void load(); });
  // ---------- 每一句 ----------
  const b = (attr, t, g) => '<button type="button" class="ps-b' + (g ? ' g' : '') + '" ' + attr + '>' + t + '</button>', link = (attr, t) => '<button type="button" class="ps-t" ' + attr + '>' + t + '</button>';
  const song = m => fillWords(m) ? '：' + h(fillWords(m)) : '', mark = m => h(markWords(m, hm)), Q = (a, ids) => 'data-q="' + h(ids.join(' ') + '|' + a.to + (a.back ? '|1' : '')) + '"';
  const askText = a => (a.player ? '' : '你 ') + hm(a.t) + (a.player ? ' ' : ' 登記了') + h(a.who) + (a.kind === 'pull' ? '提的' : '點的') + h(a.songs) + '，跟' + (a.n > 1 ? h(a.name) + ' ' + hm(a.at) + ' 先記的 ' + a.n + ' 首' + KIND(a.kind) : mark(a) + (a.song ? '《' + h(a.song) + '》' : '')) + '是同一首嗎？';
  const preText = m => mark(m) + (fillWords(m) ? song(m) : '，還沒登記') + (m.hour < hour() ? '・' + HH(m.hour) + ' 點那檔' : '');
  const askIt = id => link('data-ps="ask" data-id="' + h(id) + '"', '問這筆');
  const askB = a => b('data-ps="same" ' + Q(a, a.ids), a.back ? '是，算回 ' + HH(a.hour) + ' 點' : '同一首，算 ' + a.v + ' 首') + b('data-ps="other" ' + Q(a, a.all), a.back ? '不是，算 ' + HH(a.now) + ' 點' : '不同首，算 ' + (a.v + a.n) + ' 首', 1) + (a.n > 1 ? '' : askIt(a.ids[0]));
  const preB = m => b('data-ps="fill" data-id="' + h(m.id) + '"', m.song ? '對，登記' : '對，補歌名') + b('data-ps="ask" data-id="' + h(m.id) + '"', '問這筆', 1) + link('data-ps="deny" data-id="' + h(m.id) + '"', '不是我的');
  // ---------- 對話 ----------
  const refOf = id => { const o = V.open.find(m => m.id === id), a = V.ask.find(a => a.ids[0] === id); return o ? {...o, state: 'open'} : a ? {...a, id, state: 'open'} : V.talk.findLast(x => x.ref?.id === id)?.ref; };
  const quote = r => '<button type="button" class="ps-q" data-ps="ref" data-id="' + h(r.id) + '">' + mark(r) + (refState(r) ? '・' + h(refState(r)) : '') + '</button>';
  const chip = () => { const r = ref && refOf(ref); return r ? '<div class="ps-chip"><span>問</span>' + quote(r) + '<button type="button" class="ps-t" data-ps="noref" aria-label="不要引用這一筆">✕</button></div>' : ''; };
  const log = () => { const t = V.talk, todo = unanswered(t, 'host'); return t.slice(-20).map(x => '<p class="' + (x.from === 'host' ? '' : 'me') + '">' + (x.ref ? quote(x.ref) : '') + (x.from === 'host' ? h(x.name) : '你') + '：' + h(x.text) + (todo.includes(x) && x.ref.id !== ref ? ' ' + link('data-ps="ask" data-id="' + h(x.ref.id) + '"', '回這筆') : '') + '</p>').join(''); };
  // 收成「批次操作」那一行右邊的一小顆：點了展開、再點收起，這台記得。收著時主持傳來，那一小顆會亮、直接看得到那句
  const KEY = k => 'papa-pre-talk|' + mine.split('|').pop() + '|' + k, get = k => { try { return window.localStorage.getItem(KEY(k)); } catch { return null; } }, put = (k, v) => { try { window.localStorage.setItem(KEY(k), v); } catch {} };
  const lastHost = () => V.talk.reduce((t, x) => x.from === 'host' ? Math.max(t, x.at) : t, 0), fresh = () => V.talk.filter(x => x.from === 'host' && x.at > (Number(get('read')) || 0));
  const dutyText = d => d === undefined ? '' : !d ? '現在沒有主持在班，開檔後再找主持' : d.me ? '這檔是你主持' : d.on ? '' : h(d.name) + '還沒打開看板，打開就看得到';
  const canSay = () => V.duty === undefined || (!!V.duty && !V.duty.me) || V.open.length > 0;
  const talkHtml = () => { if (!talkOpen) return ''; const note = dutyText(V.duty), who = V.duty?.name && !V.duty.me ? V.duty.name : '主持';
    return '<div class="ps-line say"><div id="ps-log">' + log() + '</div>' + (note ? '<p class="ps-note">' + note + '</p>' : '') + '<div id="ps-chip">' + chip() + '</div>' + (canSay() ? '<form id="ps-type"><input maxlength="60" placeholder="' + (ref ? '問這一筆…' : '跟' + h(who) + '說一句…') + '" aria-label="跟主持說一句" autocomplete="off" enterkeyhint="send" value="' + h(draft.get(ref) || '') + '"><button class="ps-b">傳</button></form>' : '') + '</div>'; };
  function pillPaint(el) {
    if (talkOpen && !document.hidden && lastHost() > (Number(get('read')) || 0)) put('read', lastHost());
    const n = talkOpen ? [] : fresh(), x = n.at(-1), s = talkOpen ? '收起 ▴' : x ? '💬 <b>' + h(x.name) + '：' + h(x.text) + '</b>' + (n.length > 1 ? '<i>' + n.length + '</i>' : '') : '💬 跟主持說話';
    el.className = 'ps-pill' + (x ? ' new' : ''); el.setAttribute('aria-expanded', String(talkOpen)); if (el.__h !== s) el.innerHTML = el.__h = s;
  }
  function talkPaint(box, force) {
    const el = box.querySelector('.ps-talk'), typing = !force && document.activeElement?.closest?.('#ps-type');
    if (typing && el.contains(typing)) { const l = el.querySelector('#ps-log'); l.innerHTML = log(); l.scrollTop = 1e5; el.querySelector('#ps-chip').innerHTML = chip(); return; }
    const back = !force && talkOpen && Date.now() - typedAt < 8e3 && (!document.activeElement || document.activeElement === document.body); // 整頁重畫把打字的格子換掉了：接著打
    el.innerHTML = talkHtml(); const l = el.querySelector('#ps-log'); if (l) l.scrollTop = 1e5; if (back) { const i = el.querySelector('input'); i?.focus({preventScroll: true}); i?.setSelectionRange(i.value.length, i.value.length); }
  }
  // ---------- 待播頁 ----------
  const box = () => $('#pre-singer');
  const lines = () => (V.ask.length > 1 ? '<div class="ps-line"><span>❓ 你登記的 ' + V.ask.length + ' 首，都是' + h(V.ask[0].name) + '先記過的嗎？</span>' + b('data-ps="all"', '都是同一首') + '</div>' : '') +
    V.ask.map(a => '<div class="ps-line" data-mark="' + h(a.ids[0]) + '"><span>❓ ' + askText(a) + '</span>' + askB(a) + '</div>').join('') + V.open.map(m => '<div class="ps-line" data-mark="' + h(m.id) + '"><span>✋ ' + preText(m) + '</span>' + preB(m) + '</div>').join('');
  function paint() {
    if (!css) { css = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./host-pre-singer.css?v=1.1-PRE.10', import.meta.url).href; document.head.append(l); }
    hour0 = hour(); const el = box();
    if (el) { if (!el.firstChild) el.innerHTML = '<button type="button" class="ps-pill" data-ps="pill"></button><div class="ps-lines" aria-live="polite"></div><div class="ps-talk"></div>'; pillPaint(el.firstChild); const l = el.children[1], s = lines(); if (l.__h !== s) l.innerHTML = l.__h = s; talkPaint(el); }
    for (const m of V.done) { // 已經對上的那筆待播，寫一聲、可以拆開
      const row = document.querySelector('[data-queue-id="' + (window.CSS?.escape?.(m.rec) ?? m.rec) + '"]'), at = row?.querySelector('.queue-meta-line'); if (!at) continue; row.dataset.mark = m.id;
      let s = row.querySelector('.ps-done'); if (!s) { s = document.createElement('span'); s.className = 'ps-done'; at.append(s); } const t = ' · <em class="ps-ok">已對上</em> <button type="button" class="ps-split" data-ps="split" data-q="' + h(m.id + '|' + m.rec) + '">拆開</button>'; if (s.__h !== t) s.innerHTML = s.__h = t;
    }
    for (const s of document.querySelectorAll('.ps-done')) if (!V.done.some(m => m.rec === s.closest('[data-queue-id]')?.dataset.queueId)) s.remove();
    api.onChange?.(); peek();
  }
  // ---------- 阿碧探頭：新的一件才講；另一邊處理掉了就自己收起來 ----------
  const card = x => ({key: x.k, ms: 20e3, html: '<span class="ah-txt">' + x.t + '</span><span class="ps-bs">' + x.b + '</span>', text: x.t.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim().slice(0, 60), run: () => { goQueue(); if (x.talk) openTalk(x.ref || ''); }});
  function peek() {
    if (!loadedAt) return; // 還沒拿到資料
    const H = hour(), told = V.open.filter(m => m.told), T = told.length && {k: 'r' + Math.max(...told.map(m => m.told)), t: '⏰ ' + (told.at(-1).hour < H ? HH(told.at(-1).hour) + ' 點那檔，' : '快 ' + (HH(told.at(-1).hour) + 1) % 24 + ' 點了，') + h(told[0].name) + '幫你先記的還沒登記：' + told.slice(0, 5).map(m => hm(m.at) + ' ' + KIND(m.kind) + (m.nth ? '（第 ' + m.nth + ' 筆）' : '') + song(m)).join('、') + (told.length > 5 ? '…共 ' + told.length + ' 首' : ''), b: told.length > 1 ? b('data-ps="fill" data-id="' + h(told[0].id) + '"', '去補') : preB(told[0])};
    const items = [...V.ask.map(a => ({k: 'a' + a.ids[0] + a.to, m: a.ids[0], t: askText(a), b: askB(a)})), ...V.open.map(m => ({k: 'm' + m.id + (fillWords(m) ? '|' + fillWords(m) : ''), m: m.id, t: fillWords(m) ? h(m.name) + '補好了，' + preText(m) : preText(m), b: preB(m)})),
      ...V.talk.filter(x => x.from === 'host').map(x => ({k: x.id, talk: true, ref: x.ref?.state === 'open' ? x.ref.id : '', t: (x.ref ? quote(x.ref) : '') + h(x.name) + '：' + h(x.text), b: (x.ref?.state === 'open' && V.open.some(m => m.id === x.ref.id) ? b('data-ps="fill" data-id="' + h(x.ref.id) + '"', '去登記') : '') + b('data-ps="talk"', '回一句', 1)})), ...(T ? [T] : [])];
    // 剛打開 PA Party：待播頁上就看得到，不一件一件講；快整點的提醒還是講
    if (first) { items.forEach(x => { if (x !== T) seen.add(x.k); }); first = false; }
    if (said && said !== 'late' && (!items.some(x => x.k === said) || (said[0] === 't' && V.talk.at(-1)?.from === 'singer'))) hush();
    const fresh = items.filter(x => !seen.has(x.k)); if (fresh.length) { items.forEach(x => seen.add(x.k)); const x = fresh.at(-1); if (x !== T && inView() && (!x.talk || talkOpen)) flash(x); else speak(x); } else if (said && said !== 'late') { const same = items.find(x => x.k === said); if (same) hub().tell(card(same)); }
  }
  // 待播頁正開著、看得到那一行：亮一下就好，阿碧不用再講一次
  const inView = () => { const r = !document.hidden && !document.querySelector('dialog[open]') && box()?.getBoundingClientRect(); return !!r && r.height > 0 && r.top >= 0 && r.top < window.innerHeight - 60; };
  function flash(x) { const el = x.talk ? box().querySelector('.ps-line.say') : box().querySelector('.ps-lines [data-mark="' + (window.CSS?.escape?.(x.m) ?? x.m) + '"]'); if (el) { el.classList.remove('ps-hit'); void el.offsetWidth; el.classList.add('ps-hit'); } }
  function speak(x) { hush(); said = x.k; if (!hub()?.tell?.(card(x))) { said = null; if (!box()) toast(card(x).text); } }
  function hush() { if (said) hub()?.untell?.(said); said = null; }
  // 同一秒兩邊回答不一樣，這邊比較晚到
  const late = (l, q) => { lateQ = {ids: q.ids, to: q.to, same: !l.same}; speak({k: 'late', t: h(l.name || '對方') + '先按了「' + (l.same ? '同一首' : '不同首') + '」，現在' + (l.same ? '當同一首' : '兩筆都算'), b: b('data-ps="ok"', '好') + b('data-ps="redo"', '改成' + (l.same ? '不同首' : '同一首'), 1)}); };
  function openTalk(id) {
    ref = id || unanswered(V.talk, 'host').at(-1)?.ref.id || V.talk.at(-1)?.ref?.id || ''; if (ref && refOf(ref)?.state !== 'open') ref = '';
    if (!talkOpen) once = true; talkOpen = true; hush(); if (!box()) goQueue(); paint(); const el = box(); if (!el) return; talkPaint(el, true); el.querySelector('.ps-talk').scrollIntoView({block: 'nearest'}); el.querySelector('#ps-type input')?.focus();
  }
  const qOf = v => { const [ids, to, back] = v.split('|'); return {ids: ids.split(' '), to, late: !!back}; };
  document.addEventListener('click', async e => {
    const t = e.target.closest?.('[data-ps]'); if (!t || !on()) return; const a = t.dataset.ps, id = t.dataset.id; e.preventDefault(); e.stopPropagation();
    if (t.disabled) return;
    if (a === 'same' || a === 'other') { hush(); const q = qOf(t.dataset.q), d = await act({act: 'answer', ...q, same: a === 'same'}); if (d?.late) late(d.late, q); return; }
    if (a === 'all') { hush(); t.disabled = true; for (const x of [...V.ask]) await act({act: 'answer', ids: x.ids, to: x.to, late: !!x.back, same: true}); return; }
    if (a === 'split') { hush(); return act({act: 'redo', ...qOf(t.dataset.q), same: false}); }
    if (a === 'redo') { const q = lateQ; hush(); return q && act({act: 'redo', ...q}); }
    if (a === 'ok') return hush();
    if (a === 'fill') { const m = V.open.find(x => x.id === id); if (!m) return toast('這一筆剛剛已經處理好了'); hush(); if (once) { talkOpen = once = false; } return addSong(m); }
    if (a === 'deny') { hush(); return act({act: 'deny', id}); }
    if (a === 'ask' || a === 'talk') return openTalk(id || (said?.[0] === 't' ? V.talk.find(x => x.id === said)?.ref?.id : ''));
    if (a === 'pill') { hush(); talkOpen = !talkOpen; once = false; ref = talkOpen && unanswered(V.talk, 'host').at(-1)?.ref.id || ''; put('open', talkOpen ? '1' : ''); paint(); if (talkOpen) { void load(); if (window.matchMedia?.('(pointer:fine)').matches) box()?.querySelector('#ps-type input')?.focus({preventScroll: true}); } return; }
    if (a === 'noref') { ref = ''; const el = box(); if (el) { talkPaint(el, true); el.querySelector('#ps-type input')?.focus(); } return; }
    if (a === 'ref') { const el = document.querySelector('#app [data-mark="' + (window.CSS?.escape?.(id) ?? id) + '"]') || t; el.scrollIntoView({block: 'nearest', behavior: 'smooth'}); el.classList.remove('ps-hit'); void el.offsetWidth; el.classList.add('ps-hit'); }
  }, true);
  document.addEventListener('submit', e => { if (e.target.id !== 'ps-type') return; e.preventDefault(); e.stopPropagation(); const i = e.target.querySelector('input'), text = i.value.trim(), r = ref; if (!text) return; const back = () => { draft.set(r, text); ref = r; talkOpen = true; paint(); };
    draft.delete(r); typedAt = 0; ref = ''; const fold = once; if (fold) { talkOpen = once = false; document.activeElement?.blur?.(); paint(); } else talkPaint(box(), true), box()?.querySelector('#ps-type input')?.focus({preventScroll: true}); void act({act: 'say', text, ref: r}).then(d => { if (!d) back(); else if (fold) toast('傳給主持了'); }); }, true);
  document.addEventListener('input', e => { if (e.target.closest?.('#ps-type')) { draft.set(ref, e.target.value); typedAt = Date.now(); } }, true);
  // ---------- 加入待播時 ----------
  const pre = {
    load,
    fromHtml: m => '✋ 補 ' + mark(m) + (m.hour < hour() ? '，會算回 ' + HH(m.hour) + ' 點' : ''),
    // 這一首要不要問：同一種（現點、提歌）、還沒登記的先記；上一檔漏掉的一定要選是或不是
    ask(row, taken) { const at = row.at ? Date.parse(row.at + (/Z|[+-]\d\d:?\d\d$/.test(row.at) ? '' : '+08:00')) : now(); return on() && Number.isFinite(at) ? formAsk(V.open.filter(m => !taken.has(m.id)), row.kind === 'saved' ? 'pull' : 'live', hourOf(at), now()) : null; },
    askHtml: ({near, old, all}, title, pick) => '<div class="ps-line ps-form"><span>' + (old ? '剛剛' : '') + h(near.name) + ' ' + hm(near.at) + ' 幫你先記 1 首' + KIND(near.kind) + (near.nth ? '（第 ' + near.nth + ' 筆）' : '') + song(near) + (old ? '，還沒填資料' + (all.length > 1 ? '（' + HH(near.hour) + ' 點那檔共 ' + all.length + ' 首）' : '') + '，是這首《' : '，就是這首《') + h(title) + '》嗎？</span>' +
      [['same', old ? '是，算回 ' + HH(near.hour) + ' 點' : '同一首'], ['other', old ? '不是，算 ' + HH(hour()) + ' 點' : '不同首']].map(([v, t]) => '<button type="button" class="ps-b' + (pick === v ? '' : ' g') + '" data-qa="pre" data-v="' + v + '" data-id="' + h(near.id) + '" aria-pressed="' + (pick === v) + '">' + (pick === v ? '✓ ' : '') + t + '</button>').join('') + '</div>',
    // 補登已唱完的、又對到上一檔先記的：時間就用主持先記的那一刻
    backfill: (row, a) => { const m = a?.bind || (a?.pick === 'same' && a.near); return m && row.completed && m.hour < hour() ? new Date(m.at).toISOString() : ''; },
    // 送出後：找到剛剛那幾筆，跟先記的綁在一起。找不到就不動，待播頁會自己問
    async link(rows, links, before) {
      const fresh = queue().filter(q => q && !before.has(q.id)), used = new Set();
      for (const [i, r] of rows.entries()) {
        const a = links[i], q = fresh.find(q => !used.has(q.id) && (q.songId === r.songId || q.items?.some(x => x.songId === r.songId)) && (!q.playerId || q.playerId === r.playerId)); if (!q) continue; used.add(q.id); if (!a) continue;
        if (a.bind) { const d = await act({act: 'bind', id: a.bind.id, rec: q.id}); if (d?.alone) toast('那筆主持剛剛改過了，這首自己算一首'); }
        else if (a.pick) await act({act: 'answer', ids: a.pick === 'same' ? [a.near.id] : a.all, to: q.id, same: a.pick === 'same', late: !!a.old});
      }
      void load();
    }
  };
  // 每次畫面重畫都會叫：換人登入就重來，跨過整點就換句子
  function sync() {
    const k = on() ? String(room()) : ''; if (k !== mine) { mine = k; hush(); V = none(); seen = new Set(); first = true; once = false; talkOpen = !!k && !!get('open'); ref = ''; draft.clear(); loadedAt = 0; if (k) { void load(); window.setTimeout(() => { if (mine === k) wire(); }, 1200); } }
    if (k) paint();
  }
  window.setInterval?.(() => { if (mine && !document.hidden && hour() !== hour0 && (V.open.length || V.ask.length)) paint(); }, 15e3);
  const api = {sync, load, wake, form: pre, on, html: () => '<div id="pre-singer"></div>', get view() { return V; }, onChange: null};
  return api;
}
