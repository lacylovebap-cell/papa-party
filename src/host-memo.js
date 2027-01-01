// 1.2-MEMO 主持自己的兩本記事本：「我的麥序」旁邊兩個分頁，名字自己取，想記什麼都行；自動存、上一步／下一步、歷史版本、一鍵複製
//   跟著「選的名字」走，不是跟著班表：換人就換成那個人的；看別人的班、怕怕代改，都碰不到別人的這兩本
//   打字先記在這台（換新版、斷線、關掉都還在），停 2 秒才存；打開那一本才跟後台拿，沒變後台只回「沒變」
//   另一台剛改過同一本：不互蓋，問要留哪一份；沒留的那份在歷史版本
export const MEMO_MAX = 8000, NAME_MAX = 12;
const defName = n => '記事本' + n;
export function createMemo({post, store, host, tabs, demo, h, hm, toast, modal, render, grip, hAttr, wait = 2000}) {
  const ME = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2); // 這個畫面的代號：自己剛存的不算「另一台改過」
  const books = new Map(), play = new Map(); // play＝展示模式用的，不存
  const $ = id => document.getElementById(id), lsKey = b => 'memo@' + b.who + '@' + b.n;
  const on = () => { const n = host() ? Number(store.get('memo-on@' + host(), 0)) : 0; return n === 1 || n === 2 ? n : 0; };
  function book(n, who = host()) {
    if (!demo() && play.size) play.clear();
    const shelf = demo() ? play : books, k = who + '@' + n; let b = shelf.get(k); if (b) return b;
    b = {who, n, text:null, at:null, dirty:false, undo:[], redo:[], hist:null, histOn:false, clash:null, fail:0, got:0, err:''};
    if (demo()) { const r = books.get(k); if (r) { b.text = r.text; b.at = r.at; } }
    else { const d = store.get(lsKey(b), null); if (d && typeof d.t === 'string') { b.text = d.t; b.at = d.base; b.dirty = true; later(b, 0); } } // 上次還沒存到後台的字
    shelf.set(k, b); return b;
  }
  const cur = () => on() ? book(on()) : null;
  const fresh = new Map(); // 1.2-FAST 剛改的名字：看板剛好在抓的那份可能還是舊名字，15 秒內以剛改的為準
  const tabOf = n => { const t = tabs(), x = t?.host === host() ? t.tabs?.[n - 1] : null, f = fresh.get(host() + '|' + n); if (x && f && Date.now() - f.at < 15e3) x.name = f.name; return x || null; };
  const nameOf = n => tabOf(n)?.name || defName(n);
  const setName = (who, n, name) => { const t = tabs(); if (t?.host === who && t.tabs?.[n - 1]) t.tabs[n - 1].name = name; };

  // ---------- 存 ----------
  const later = (b, ms = wait) => { clearTimeout(b.t); b.t = setTimeout(() => save(b), ms); };
  const keep = b => store.set(lsKey(b), {t:b.text, base:b.at});
  async function push(b, leaving) {
    const v = b.text;
    try {
      const d = await post({op:'memo', do:'save', host:b.who, n:b.n, value:v, base:b.at, w:ME}, undefined, leaving);
      b.fail = 0;
      if (d.clash) b.clash = {text:d.text, at:d.at};
      else { b.at = d.at; if (b.text === v) { b.dirty = false; store.set(lsKey(b), null); } else { keep(b); later(b); } }
    } catch { if (++b.fail < 7) later(b, Math.min(60e3, 4e3 * 2 ** b.fail)); } // 斷線：字在這台，慢慢再試；回到看板、再打字也會再試
    paint(b);
  }
  async function save(b) {
    clearTimeout(b.t); if (b.saving) await b.saving; if (!b.dirty || b.clash) return;
    b.saving = push(b); await b.saving; b.saving = null;
  }
  // 離開、切到別的 App：馬上送（關掉頁面也送得出去）
  const leave = () => { for (const b of books.values()) if (b.dirty && !b.clash && b.left !== b.text) { b.left = b.text; clearTimeout(b.t); push(b, true); } };
  // 換新版之前：先存好；存不到也沒關係，只要這台有記著就不會不見
  async function flush() {
    await Promise.all([...books.values()].filter(b => b.dirty).map(save));
    return [...books.values()].every(b => !b.dirty || store.get(lsKey(b), null)?.t === b.text);
  }
  const dirty = () => [...books.values()].some(b => b.dirty && !b.clash && !b.fail);

  // ---------- 讀 ----------
  async function pull(b) {
    if (b.busy) return; b.busy = true;
    try {
      const d = await post({op:'memo', do:'get', host:b.who, n:b.n, have:b.text == null ? null : b.at});
      b.got = Date.now(); b.err = '';
      if (!d.same) {
        if (d.name != null) setName(b.who, b.n, d.name);
        // 抓的時候又打了字：先不換，存的時候會問
        if (!b.dirty && d.text !== b.text) { if (b.text) b.undo.push(b.text); b.text = d.text; }
        if (!b.dirty) b.at = d.at;
      }
    } catch (err) { b.err = err.message || '連線不穩'; }
    b.busy = false; paint(b);
  }
  // 回到看板：另一台可能改過，對一次；還沒存到的再送一次
  function wake() {
    for (const b of books.values()) if (b.dirty && b.fail && !b.clash) { b.fail = 0; later(b, 0); }
    const b = cur(), left = b && !b.dirty ? b.got + 2e3 - Date.now() : 0; if (!b || b.dirty) return;
    clearTimeout(b.w); if (left <= 0) pull(b); else b.w = setTimeout(() => { if (b === cur() && !b.dirty) pull(b); }, left); // 剛對過：晚一點點再對，不會漏掉
  }

  // ---------- 改 ----------
  function put(v, step = true) {
    const b = cur(); if (!b || b.text == null) return;
    if (step) { b.undo.push(b.text); if (b.undo.length > 100) b.undo.shift(); b.redo = []; }
    b.text = v; if (!demo()) { b.dirty = true; b.fail = 0; keep(b); if (!b.clash) later(b); }
    label(b);
  }
  const set = v => { const ta = $('hc-memo'); if (ta) ta.value = v; put(v, false); };

  // ---------- 畫面 ----------
  const when = at => { const d = new Date(at), t = new Date(); return (d.toDateString() === t.toDateString() ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ') + hm(d.getTime()); };
  const saved = b => demo() ? '🧪 展示中，不會存' : b.text == null ? (b.err ? '讀不到：' + h(b.err) + ' <button type="button" class="hc-link" data-memo-again>再試一次</button>' : '讀取中…')
    : b.clash ? '還沒存，先選要留哪一份' : b.fail ? '連線不穩，還沒存上去（字先記在這台，會自動再試）' : b.text.length >= MEMO_MAX ? '寫滿 ' + MEMO_MAX + ' 字了，再多放不下'
    : b.dirty ? '儲存中…' : b.at && b.text ? when(b.at) + ' 已自動儲存' : '會自動儲存';
  const extra = b => (b.clash ? '<div class="memo-ask"><span>另一台剛改過這本，要留哪一份？</span><button type="button" class="hc-b" data-memo-keep="mine">留這裡打的</button><button type="button" class="hc-b g" data-memo-keep="other">換成另一台的</button><p>' + (b.clash.text ? '另一台：' + h(b.clash.text.slice(0, 60)) + (b.clash.text.length > 60 ? '…' : '') : '另一台清空了') + '</p></div>' : '') +
    (b.histOn ? '<div class="hist">' + (!b.hist ? '<p class="hc-muted">讀取中…</p>' : b.hist.length ? b.hist.map((v, i) => '<p><span>' + h(new Date(v.at).toLocaleString('zh-TW', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false})) + '</span>' + h(v.text.slice(0, 40)) + '… <button type="button" class="hc-link" data-memo-restore="' + i + '">還原</button></p>').join('') : '<p class="hc-muted">還沒有歷史版本</p>') + '</div>' : '');
  function label(b) { const s = $('hc-memo-saved'); if (s && b === cur()) s.innerHTML = saved(b); }
  // 只換這一本會變的地方，游標不會跳
  function paint(b) {
    const ta = $('hc-memo'); if (!ta || b !== cur() || ta.dataset.k !== b.who + '@' + b.n) return;
    if (ta.value !== (b.text ?? '')) ta.value = b.text ?? '';
    ta.readOnly = b.text == null; ta.placeholder = hold(b); label(b); $('hc-memo-more').innerHTML = extra(b);
    for (const n of [1, 2]) { const t = document.querySelector('[data-memo="' + n + '"]'); if (t) t.textContent = '📒 ' + nameOf(n); }
  }
  const hold = b => b.text == null ? '讀取中…' : '想記什麼都寫在這裡，會自動儲存';
  const chips = () => '<span class="memos">' + [1, 2].map(n => '<span class="chip memo' + (on() === n ? ' on' : '') + '"><button type="button" data-memo="' + n + '" aria-pressed="' + (on() === n) + '" title="' + h(nameOf(n)) + '">📒 ' + h(nameOf(n)) + '</button>' +
    (on() === n ? '<button type="button" class="memo-n" data-memo-name title="改名字" aria-label="改這本的名字">✎</button>' : '') + '</span>').join('') + '</span>';
  function html() {
    const b = cur(), t = tabOf(b.n);
    // 沒讀過、或後台說有比較新的：去拿（自己還沒存完的先不拿）
    if (!b.busy && !b.err && (b.text == null || !b.dirty && t?.at && (!b.at || Date.parse(t.at) > Date.parse(b.at)) && Date.now() - b.got > 5e3)) setTimeout(() => pull(b), 0);
    return '<textarea id="hc-memo" class="pad" spellcheck="false" maxlength="' + MEMO_MAX + '" data-k="' + h(b.who + '@' + b.n) + '"' + (b.text == null ? ' readonly' : '') + ' aria-label="' + h(nameOf(b.n)) + '" placeholder="' + hold(b) + '"' + hAttr('hc-memo') + '>' + h(b.text ?? '') + '</textarea>' + grip('hc-memo') +
      '<div class="foot"><span id="hc-memo-saved">' + saved(b) + '</span>' +
      '<button type="button" class="hc-b g" data-memo-undo title="上一步">↶</button><button type="button" class="hc-b g" data-memo-redo title="下一步">↷</button>' +
      '<button type="button" class="hc-b g" data-memo-hist title="歷史版本">🕘</button></div><div id="hc-memo-more">' + extra(b) + '</div>';
  }
  async function rename() {
    const inp = $('hc-memo-nm'), n = Number(inp?.dataset.n), who = inp?.dataset.who; if (!n) return;
    const name = [...inp.value.replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join(''), v = name === defName(n) ? '' : name;
    // 1.2-FAST 名字馬上換、視窗馬上關，後台慢慢存；沒存到就換回原本的名字
    const t = tabs(), old = t?.host === who ? t.tabs?.[n - 1]?.name || '' : '';
    const k = who + '|' + n; fresh.set(k, {name: v, at: Date.now()}); setName(who, n, v); document.querySelector('.hc-modal')?.remove(); render();
    if (!demo()) { try { await post({op:'memo', do:'name', host:who, n, name:v}); } catch (err) { fresh.delete(k); setName(who, n, old); render(); return toast('名字沒存到，已經換回來了：' + err.message); } }
    toast(v ? '改成「' + v + '」了' : '改回「' + defName(n) + '」了');
  }
  async function history(b) {
    b.histOn = !b.histOn; b.hist = demo() ? [] : null; paint(b); if (!b.histOn || demo()) return;
    try { b.hist = ((await post({op:'memo', do:'get', host:b.who, n:b.n, hist:1})).hist || []).reverse(); } catch (err) { b.histOn = false; toast(err.message); }
    paint(b);
  }
  // 按到記事本的東西就做掉、回 true（看別人的班時，自己的這兩本照樣能用）
  function click(t) {
    const q = s => t.closest(s), b = cur(); let el;
    if ((el = q('[data-memo]'))) { const n = Number(el.dataset.memo); if (n !== on()) { store.set('memo-on@' + host(), n); const x = book(n); x.err = ''; render(); if (x.text != null && !x.dirty && Date.now() - x.got > 5e3) pull(x); } return true; }
    if (q('[data-memo-rename]')) { rename(); return true; }
    if (!b) return false;
    if (q('[data-tpl-use]')) { store.set('memo-on@' + host(), 0); render(); return true; } // 從記事本回到「我的麥序」：只切回去，不套模板
    if (q('[data-memo-name]')) {
      modal('<b>📒 這本要叫什麼名字？</b><p><input class="note" id="hc-memo-nm" maxlength="' + NAME_MAX + '" data-n="' + b.n + '" data-who="' + h(b.who) + '" value="' + h(nameOf(b.n)) + '" aria-label="記事本名字"></p><div class="row2"><button type="button" class="hc-b g" data-close>取消</button><button type="button" class="hc-b" data-memo-rename>儲存</button></div>');
      $('hc-memo-nm')?.select(); return true;
    }
    if (q('[data-memo-again]')) { b.err = ''; label(b); pull(b); return true; }
    if (q('[data-memo-undo]')) { if (!b.undo.length) toast('沒有上一步了'); else { b.redo.push(b.text); set(b.undo.pop()); } return true; }
    if (q('[data-memo-redo]')) { if (!b.redo.length) toast('沒有下一步了'); else { b.undo.push(b.text); set(b.redo.pop()); } return true; }
    if (q('[data-memo-hist]')) { history(b); return true; }
    if ((el = q('[data-memo-restore]'))) { const v = b.hist?.[Number(el.dataset.memoRestore)]; if (v && confirm('還原到這個版本？現在的內容會存成一個歷史版本。')) { b.undo.push(b.text); b.histOn = false; set(v.text); paint(b); } return true; }
    if ((el = q('[data-memo-keep]')) && b.clash) {
      const c = b.clash; b.clash = null; b.at = c.at;
      if (el.dataset.memoKeep === 'mine') { keep(b); later(b, 0); }
      else { b.undo.push(b.text); b.text = c.text; b.dirty = false; store.set(lsKey(b), null); toast('換成另一台那份了，按 ↶ 可以拿回剛剛打的'); }
      paint(b); return true;
    }
    return false;
  }
  // 這台上次沒存到的（斷線、突然關掉）：打開看板就補送
  const resume = () => { if (host() && !demo()) for (const n of [1, 2]) if (store.get('memo@' + host() + '@' + n, null)) book(n); };
  return {on, chips, html, click, input: v => put(v), text: () => $('hc-memo')?.value ?? cur()?.text ?? '', rename, leave, flush, dirty, wake, resume};
}
