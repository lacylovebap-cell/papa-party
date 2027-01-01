// 發通知：公告、群發私訊、推播合成同一個視窗（總裁、主播共用）。
// 打一句 → 選給誰 → 先看樣子 → 再按一次才發。權限、人數、每天上限都由後台決定，畫面只負責顯示。
// 後台動作（party-api/notice-send-api.js）：ntOpen 名單和上限、ntCount 算人數、ntTwin 剛發過一樣的嗎、ntSend 發、ntList 紀錄、ntResult 結果、ntCancel 取消定時、ntRemove 下架。
export const NOTICE_TEXT_MAX = 60;
export const NOTICE_GO = [['ann', '公告'], ['home', '首頁'], ['songs', '歌本'], ['game', '小遊戲'], ['snow', '玩雪'], ['zodiac', '星座運勢'], ['url', '貼網址']];
const KEEP = [['ann', '留成公告', '之後找得到'], ['dm', '放進私訊', '玩家可以回'], ['none', '不留', '只跳一次']];
const DAYS = [[0, '不下架'], [1, '1 天後下架'], [3, '3 天後下架'], [7, '7 天後下架'], [14, '14 天後下架'], [30, '30 天後下架']];
// 私訊按下去就是打開私訊，只能多貼一個網址
const DM_GO = [['dm', '私訊'], ['url', '私訊，附上網址']];
const h = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const len = s => [...String(s || '')].length;
const two = n => String(n).padStart(2, '0');
const when = t => { const d = new Date(t), n = new Date(); return (d.toDateString() === n.toDateString() ? '今天 ' : (d.getMonth() + 1) + '/' + d.getDate() + ' ') + two(d.getHours()) + ':' + two(d.getMinutes()); };
const localInput = t => { const d = new Date(t); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const fresh = () => ({text: '', aud: '', picks: [], push: true, keep: 'ann', go: 'ann', url: '', later: false, at: '', detail: '', ack: false, days: 0, tag: true, more: false});

// 手機推播長的樣子（發之前、確認時、紀錄都用同一塊）
export function pushCardHtml(text, {from = 'PA Party', icon = '', time = '現在'} = {}) {
  return `<div class="ntx-push"><span class="ntx-push-ico">${icon}</span><span class="ntx-push-body"><small><b>${h(from)}</b><i>${h(time)}</i></small><span>${h(text) || '妳打的那一句會出現在這裡'}</span></span></div>`;
}

export function createNoticeSend({document, api, context, toast = () => {}, icon = '', face = '', onSent = () => {}, onReaders = null, store = null, inline = null}) {
  const box = inline || document.createElement('dialog');
  box.classList.add('ntx');
  if (!inline) document.body.append(box);
  let view = 'write', info = null, draft = fresh(), count = null, countKey = '', busy = false, sendId = '', rows = [], result = null, find = '';
  const ctx = () => context() || {};
  const boss = () => !!ctx().super;
  const audience = () => info?.audiences.find(a => a.id === draft.aud) || info?.audiences[0];
  const payload = () => ({text: draft.text.trim(), detail: draft.detail.trim(), audience: draft.aud, picks: draft.aud === 'pick' ? draft.picks : [], push: draft.push, keep: draft.keep, go: draft.go === 'dm' ? 'home' : draft.go, tag: draft.tag, url: draft.go === 'url' ? draft.url.trim() : '', sendAt: draft.later && draft.at ? new Date(draft.at).toISOString() : null, ack: draft.keep === 'ann' && draft.ack, days: draft.keep === 'ann' ? draft.days : 0});
  // 私訊只有玩家收得到
  const dmOk = () => ['player', 'mine', 'asked'].includes(draft.aud) || draft.aud === 'pick' && !draft.picks.some(k => !k.startsWith('player:'));
  const fix = () => {
    if (draft.keep === 'dm' && !dmOk() || draft.keep === 'none' && !boss()) draft.keep = 'ann';
    if (draft.keep === 'dm') { if (!['dm', 'url'].includes(draft.go)) draft.go = 'dm'; }
    else if (draft.go === 'dm' || draft.go === 'ann' && draft.keep !== 'ann') draft.go = draft.keep === 'ann' ? 'ann' : 'home';
  };
  // 打到一半關掉，下次打開還在（只存在這台）；發出去就清掉
  const draftKey = () => 'pa-notice-draft:' + (boss() ? 'boss' : ctx().streamer || '');
  function saveDraft() { try { if (draft.text.trim() || draft.detail.trim()) store?.setItem(draftKey(), JSON.stringify({...draft, later: false, at: ''})); else store?.removeItem(draftKey()); } catch {} }
  function loadDraft() { try { const d = JSON.parse(store?.getItem(draftKey()) || 'null'); if (d && typeof d.text === 'string') draft = {...fresh(), ...d, picks: Array.isArray(d.picks) ? d.picks : []}; } catch {} }
  let draftOf = '';

  // text：直接帶一句進來（例如學會新歌）；log：直接看發過的
  async function open({text = '', preset = {}, log = false} = {}) {
    const c = ctx(); if (!c.manager) return;
    if (c.demo) return toast('請在正式登入後使用');
    if (draftOf !== draftKey()) { draftOf = draftKey(); draft = fresh(); info = null; loadDraft(); }
    if (text) draft = {...fresh(), aud: draft.aud, ...preset, text: [...String(text)].slice(0, NOTICE_TEXT_MAX).join('')};
    view = 'write'; sendId = ''; result = null;
    if (!inline && !box.open) box.showModal();
    box.innerHTML = frame('📣 發通知', '<p class="ntx-dim">讀取中…</p>');
    try { info = await api({op: 'ntOpen'}); } catch (e) { box.innerHTML = frame('📣 發通知', `<p class="ntx-err" role="alert">${h(e.message)}</p>`); return; }
    if (!info.audiences.some(a => a.id === draft.aud)) draft.aud = info.audiences[0].id;
    // 名單裡已經沒有的人不要留在「挑的人」裡
    if (draft.picks.length) { const have = new Set(info.people.map(p => p.key)); draft.picks = draft.picks.filter(k => have.has(k)); }
    fix(); if (log) return act({dataset: {ntx: 'log'}}).catch(e => toast(e.message)); paint(); recount();
  }
  const clear = () => { if (view === 'done') { draft = {...fresh(), aud: draft.aud, picks: draft.picks}; view = 'closed'; } };
  function close() { clear(); if (!inline) box.close(); else { view = 'closed'; paint(); } }
  if (!inline) box.addEventListener('close', clear);

  async function recount() {
    const p = payload(), key = JSON.stringify([p.audience, p.picks, p.keep]);
    if (key === countKey && count) return paintCount();
    countKey = key; count = null; paintCount();
    try { const r = await api({op: 'ntCount', audience: p.audience, picks: p.picks, keep: p.keep}); if (key !== countKey) return; count = r; } catch (e) { if (key === countKey) count = {error: e.message}; }
    paintCount();
  }
  const countText = () => !count ? '算人數中…' : count.error ? h(count.error) : `<b>${count.people}</b> 人會收到` + (draft.push ? `，<b>${count.pushPeople}</b> 人手機會跳<i class="ntx-nb">（${count.devices} 台）</i>` : '，手機不會跳');
  function paintCount() { const el = box.querySelector('[data-ntx-count]'); if (el) el.innerHTML = countText(); const b = box.querySelector('[data-ntx="check"]'); if (b) b.disabled = !!why(); }
  function why() {
    const t = draft.text.trim();
    if (!t) return '先打一句話'; if (len(t) > NOTICE_TEXT_MAX) return '太長了，最多 ' + NOTICE_TEXT_MAX + ' 個字';
    if (draft.aud === 'pick' && !draft.picks.length) return '還沒挑人';
    if (!draft.push && draft.keep === 'none') return '「跳推播」和「留在哪」至少要選一個';
    if (draft.go === 'url' && !/^https:\/\/\S+\.\S+/.test(draft.url.trim())) return '網址要用 https:// 開頭';
    if (draft.later && !(Date.parse(draft.at) > Date.now())) return '定時要選之後的時間';
    const left = quota(); if (left && left.used >= left.max) return `今天${left.name}已經發 ${left.max} 則了，明天再發`;
    if (count && !count.error && !count.people) return '現在沒有人收得到';
    return '';
  }
  function quota() { const q = info?.limits?.[draft.keep]; return q ? {name: draft.keep === 'dm' ? '私訊' : '公告', used: q[0], max: q[1]} : null; }

  const frame = (title, body, foot = '', tools = '') => `<header class="ntx-head"><h2>${title}</h2><span>${tools}<button type="button" class="ntx-x" data-ntx="close" aria-label="關閉">✕</button></span></header><div class="ntx-body">${body}</div>${foot ? `<footer class="ntx-foot">${foot}</footer>` : ''}`;
  const seg = (name, list, now, off = () => false) => `<div class="ntx-seg" role="group">${list.map(([k, t, s]) => `<button type="button" data-ntx="${name}" data-v="${h(k)}" aria-pressed="${now === k}" ${off(k) ? 'disabled' : ''}><b>${h(t)}</b>${s != null ? `<small>${h(s)}</small>` : ''}</button>`).join('')}</div>`;

  function paint() {
    if (view === 'closed') { box.innerHTML = ''; box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = ({write: writeHtml, pick: pickHtml, check: checkHtml, done: doneHtml, log: logHtml})[view]();
    if (view === 'write') grow();
  }
  function writeHtml() {
    const q = quota(), chosen = info.people?.filter(p => draft.picks.includes(p.key)) || [];
    const auds = info.audiences.map(a => [a.id, a.label, a.id === 'pick' ? (draft.picks.length ? draft.picks.length + ' 人' : '搜尋') : a.people + ' 人']);
    return frame('📣 發通知', `
      <label class="ntx-text"><span class="ntx-vh">要說的那一句</span><textarea id="ntx-text" rows="1" data-ntx-text placeholder="打一句話，越短越好">${h(draft.text)}</textarea><small data-ntx-len>${len(draft.text)}/${NOTICE_TEXT_MAX}</small></label>
      <div class="ntx-block"><h3>發給誰</h3>${seg('aud', auds, draft.aud)}
        ${draft.aud === 'pick' ? `<button type="button" class="ntx-names" data-ntx="pick">${chosen.length ? h(chosen.map(p => p.name).join('、')) : '挑人'}<i>›</i></button>` : ''}</div>
      <div class="ntx-block"><h3>留在哪</h3>${seg('keep', KEEP.filter(k => boss() || k[0] !== 'none').map(k => k[0] === 'dm' && !dmOk() ? [k[0], k[1], '只能給玩家'] : k), draft.keep, k => k === 'dm' && !dmOk())}</div>
      <label class="ntx-row"><span>手機跳推播</span><input type="checkbox" role="switch" id="ntx-push" data-ntx-f="push" ${draft.push ? 'checked' : ''}></label>
      <label class="ntx-row"><span>按下去打開</span><select id="ntx-go" data-ntx-f="go">${(draft.keep === 'dm' ? DM_GO : NOTICE_GO.filter(([k]) => k !== 'ann' || draft.keep === 'ann')).map(([k, t]) => `<option value="${k}" ${draft.go === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${draft.go === 'url' ? `<input class="ntx-in" id="ntx-url" type="url" data-ntx-f="url" placeholder="https://" aria-label="網址" value="${h(draft.url)}">` : ''}
      <label class="ntx-row"><span>什麼時候</span><select id="ntx-later" data-ntx-f="later"><option value="">現在</option><option value="1" ${draft.later ? 'selected' : ''}>定時</option></select></label>
      ${draft.later ? `<input class="ntx-in" id="ntx-at" type="datetime-local" data-ntx-f="at" aria-label="定時的時間" value="${h(draft.at)}">` : ''}
      <details class="ntx-more" ${draft.more ? 'open' : ''}><summary>更多</summary>
        <textarea class="ntx-in" id="ntx-detail" rows="3" maxlength="500" data-ntx-f="detail" placeholder="想多說一點才寫，按進去才看得到" aria-label="更多內容">${h(draft.detail)}</textarea>
        ${draft.keep === 'ann' ? `<label class="ntx-row"><span>要對方按「我知道了」</span><input type="checkbox" role="switch" id="ntx-ack" data-ntx-f="ack" ${draft.ack ? 'checked' : ''}></label>
        <label class="ntx-row"><span>自動下架</span><select id="ntx-days" data-ntx-f="days">${DAYS.map(([v, t]) => `<option value="${v}" ${draft.days === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
        ${draft.keep === 'dm' ? `<label class="ntx-row"><span>標上「📢 系統群發」</span><input type="checkbox" role="switch" id="ntx-tag" data-ntx-f="tag" ${draft.tag ? 'checked' : ''}></label>` : ''}
      </details>`,
      `<p class="ntx-count" data-ntx-count>${countText()}</p>${q ? `<p class="ntx-dim ntx-mid">${q.used >= q.max ? `今天${q.name}已經發 ${q.max} 則了，明天再發` : `今天${q.name}發了 ${q.used} 則，最多 ${q.max} 則`}</p>` : ''}<button type="button" class="ntx-go" data-ntx="check" ${why() ? 'disabled' : ''}>先看樣子</button>`,
      '<button type="button" class="ntx-link" data-ntx="log">紀錄</button>');
  }
  function pickHtml() {
    return frame('挑人', `<input class="ntx-in" id="ntx-find" type="search" data-ntx-find placeholder="搜尋名字" aria-label="搜尋名字" value="${h(find)}" autocomplete="off"><div data-ntx-people>${peopleHtml()}</div>`, `<button type="button" class="ntx-go" data-ntx="write">選好了</button>`);
  }
  function peopleHtml() {
    const q = find.trim().toLowerCase(), hit = (info.people || []).filter(p => !q || p.name.toLowerCase().includes(q)), names = {streamer: '主播', host: '主持', player: '玩家'};
    return ['streamer', 'host', 'player'].map(k => { const l = hit.filter(p => p.kind === k).slice(0, 60); return l.length ? `<div class="ntx-block"><h3>${names[k]}</h3><div class="ntx-chips">${l.map(p => `<button type="button" data-ntx="toggle" data-v="${h(p.key)}" aria-pressed="${draft.picks.includes(p.key)}">${h(p.name)}${p.push ? '' : '<small>手機不會跳</small>'}</button>`).join('')}</div></div>` : ''; }).join('') || '<p class="ntx-dim">找不到這個名字</p>';
  }
  const goName = () => draft.keep === 'dm' ? '打開私訊' + (draft.go === 'url' ? '，裡面有 ' + draft.url.trim() : '') : draft.go === 'url' ? draft.url.trim() : NOTICE_GO.find(x => x[0] === draft.go)[1];
  const from = () => boss() && draft.keep !== 'dm' ? 'PA Party' : ctx().name || '主播';
  function checkHtml() {
    const p = payload(), a = audience(), twin = result?.twin, review = info.review?.includes(draft.aud + ':' + draft.keep);
    return frame('再看一次', `
      ${draft.push ? `<div class="ntx-lock">${pushCardHtml(p.text, {from: from(), icon})}</div>` : ''}
      ${draft.keep === 'ann' ? `<div class="ntx-abi"><span>📌 ${h(p.text)}</span>${face}</div><p class="ntx-dim ntx-mid">打開 PA Party 時，阿碧講一次</p>` : ''}
      ${draft.keep === 'dm' ? `<div class="ntx-dm">${h(p.text)}${p.detail ? '<br>' + h(p.detail) : ''}</div><p class="ntx-dim ntx-mid">出現在和${h(ctx().name || '主播')}的私訊裡</p>` : ''}
      <dl class="ntx-sum"><div><dt>發給</dt><dd>${h(a.id === 'pick' ? '挑的 ' + draft.picks.length + ' 人' : a.label)}</dd></div><div><dt>人數</dt><dd>${countText()}</dd></div><div><dt>按下去</dt><dd>${h(goName())}</dd></div><div><dt>時間</dt><dd>${draft.later ? h(when(draft.at)) : '現在'}</dd></div></dl>
      ${twin ? `<p class="ntx-warn" role="alert">${h(when(twin.at))} 發過一樣的一句。真的還要再發一次嗎？</p>` : ''}
      ${review ? '<p class="ntx-warn">發私訊給全部玩家，要先給總裁看過才會送出。</p>' : ''}
      <p class="ntx-err" data-ntx-err role="alert"></p>`,
      `<div class="ntx-two"><button type="button" class="ntx-quiet" data-ntx="write">回去改</button><button type="button" class="ntx-go" data-ntx="send">${review ? '送給總裁看' : twin ? '還是要發' : draft.later ? '排好時間' : '確定發出'}</button></div>${review || draft.later ? '' : '<p class="ntx-dim ntx-mid">推播發了就收不回來</p>'}`);
  }
  function numbers(r) {
    const why = [[r.never, '人沒開過手機通知，打開 PA Party 才看得到'], [r.dead, '台手機太久沒開，登記過期了'], [r.off, '台手機關掉通知或已經登出'], [r.quiet, '人在勿擾時間'], [r.pending, '台還在送']].filter(x => x[0]);
    return `<div class="ntx-big"><div><b>${r.read}</b><small>人看過，共 ${r.people} 人</small></div><div><b>${r.push ? r.sent : '–'}</b><small>${r.push ? '台手機有跳' : '沒有發推播'}</small></div></div>${r.push && why.length ? `<ul class="ntx-why">${why.map(([n, t]) => `<li><b>${n}</b> ${t}</li>`).join('')}</ul>` : ''}`;
  }
  function doneHtml() {
    const r = result, title = r.status === 'review' ? '送給總裁看了' : r.status === 'later' ? '排好了' : '發出去了';
    if (r.status === 'cancelled' || r.status === 'removed') return frame('已經收回了', `<p class="ntx-said">${h(r.text)}</p>`, `<button type="button" class="ntx-go" data-ntx="close">好了</button>`);
    return frame(title, `<p class="ntx-said">${h(r.text)}</p>${r.status === 'sent' ? numbers(r) : `<p>${r.status === 'review' ? '總裁同意後就會送出，結果會通知你。' : h(when(r.at)) + ' 會自己發，之前都可以在紀錄裡取消。'}</p>`}`,
      `<div class="ntx-two"><button type="button" class="ntx-quiet" data-ntx="log">看紀錄</button><button type="button" class="ntx-go" data-ntx="close">好了</button></div>`);
  }
  const STATE = {later: '定時中', review: '等總裁看', cancelled: '取消了', removed: '下架了', back: '被退回'};
  function logHtml() {
    return frame('發過的', rows.length ? `<ul class="ntx-log">${rows.map(r => `<li><button type="button" data-ntx="more" data-v="${h(r.id)}" aria-expanded="${result?.id === r.id}"><b>${h(r.text)}</b><small>${h([when(r.at), r.by ? r.by + '的' + r.to : r.to, KEEP.find(k => k[0] === r.keep)?.[1], STATE[r.status], r.note].filter(Boolean).join('・'))}</small></button>${result?.id === r.id ? `<div class="ntx-open">${r.status === 'sent' || r.status === 'removed' ? numbers(result) : ''}${r.status === 'later' || r.status === 'review' ? `<button type="button" class="ntx-quiet" data-ntx="cancel" data-v="${h(r.id)}">取消這則</button>` : r.status === 'sent' && r.keep === 'ann' ? `<div class="ntx-two ntx-even">${onReaders ? `<button type="button" class="ntx-quiet" data-ntx="readers" data-v="${h(r.id)}">誰看過</button>` : ''}<button type="button" class="ntx-quiet" data-ntx="remove" data-v="${h(r.id)}">下架</button></div>` : ''}</div>` : ''}</li>`).join('')}</ul>` : '<p class="ntx-dim">還沒發過</p>', `<button type="button" class="ntx-go" data-ntx="again">＋ 發一則</button>`);
  }
  // 剛發完推播還在送：等幾秒再看一次真的跳了幾台
  function settle(id, times) { if (!times || !result?.pending) return; setTimeout(async () => { if (view !== 'done' || result?.id !== id) return; try { const r = await api({op: 'ntResult', id}); if (view !== 'done' || result?.id !== id) return; result = {...result, ...r}; paint(); } catch {} settle(id, times - 1); }, 4000); }
  function grow() { const t = box.querySelector('[data-ntx-text]'); if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; }
  const refocus = id => box.querySelector('#' + id)?.focus?.({preventScroll: true});

  async function act(b) {
    const a = b.dataset.ntx, v = b.dataset.v;
    if (a === 'close') return close();
    if (a === 'aud') { draft.aud = v; fix(); paint(); recount(); if (v === 'pick' && !draft.picks.length) { view = 'pick'; find = ''; paint(); } else box.querySelector(`[data-ntx="aud"][data-v="${v}"]`)?.focus?.({preventScroll: true}); return; }
    if (a === 'keep') { draft.keep = v; if (v === 'ann' && draft.go === 'home') draft.go = 'ann'; fix(); paint(); recount(); box.querySelector(`[data-ntx="keep"][data-v="${v}"]`)?.focus?.({preventScroll: true}); return; }
    if (a === 'pick') { view = 'pick'; find = ''; return paint(); }
    if (a === 'toggle') { draft.picks = draft.picks.includes(v) ? draft.picks.filter(k => k !== v) : [...draft.picks, v]; b.setAttribute('aria-pressed', draft.picks.includes(v)); return; }
    if (a === 'write') { view = 'write'; fix(); paint(); return recount(); }
    if (a === 'again') { draft = {...fresh(), aud: draft.aud, picks: draft.picks}; result = null; return open(); }
    if (a === 'check') { if (why()) return toast(why()); sendId = crypto.randomUUID(); result = await api({op: 'ntTwin', text: draft.text.trim(), audience: draft.aud}).catch(() => null); view = 'check'; return paint(); }
    if (a === 'send') {
      if (busy) return; busy = true; b.disabled = true; b.textContent = '發送中…';
      // 同一個 sendId 後台只收一次，連按兩下、網路重送都不會發兩次
      try { const p = payload(); result = await api({op: 'ntSend', ...p, clientId: sendId}); view = 'done'; try { store?.removeItem(draftKey()); } catch {} paint(); onSent({...p, ...result, from: from()}); settle(result.id, 3); }
      catch (e) { b.disabled = false; b.textContent = '再試一次'; const el = box.querySelector('[data-ntx-err]'); if (el) el.textContent = e.message; }
      finally { busy = false; }
      return;
    }
    if (a === 'log') { result = null; rows = (await api({op: 'ntList'})).rows; view = 'log'; return paint(); }
    if (a === 'more') { if (result?.id === v) result = null; else { const r = rows.find(x => x.id === v); result = r.status === 'sent' || r.status === 'removed' ? {...await api({op: 'ntResult', id: v}), id: v} : {id: v}; } return paint(); }
    if (a === 'readers') return onReaders(v);
    if (a === 'cancel' || a === 'remove') { b.disabled = true; await api({op: a === 'cancel' ? 'ntCancel' : 'ntRemove', id: v}); toast(a === 'cancel' ? '取消了' : '下架了'); result = null; rows = (await api({op: 'ntList'})).rows; onSent(null); return paint(); }
  }
  box.addEventListener('click', e => { const b = e.target.closest('[data-ntx]'); if (b && box.contains(b)) act(b).catch(x => toast(x.message || String(x))); });
  box.addEventListener('toggle', e => { if (e.target.matches?.('.ntx-more')) draft.more = e.target.open; }, true);
  box.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('[data-ntx-text]')) { const v = t.value.replace(/\s*\n+\s*/g, ' '); if (v !== t.value) t.value = v; draft.text = v; const n = box.querySelector('[data-ntx-len]'); n.textContent = len(v) + '/' + NOTICE_TEXT_MAX; n.classList.toggle('bad', len(v) > NOTICE_TEXT_MAX); grow(); saveDraft(); return paintCount(); }
    if (t.matches('[data-ntx-find]')) { find = t.value; box.querySelector('[data-ntx-people]').innerHTML = peopleHtml(); return; }
    const f = t.dataset.ntxF; if (!f) return;
    if (f === 'url' || f === 'at' || f === 'detail') { draft[f] = t.value; saveDraft(); return paintCount(); }
    if (f === 'push' || f === 'ack' || f === 'tag') { draft[f] = t.checked; return paintCount(); }
    if (f === 'days') { draft.days = Number(t.value); return; }
    if (f === 'later') { draft.later = !!t.value; if (draft.later && !draft.at) { const d = new Date(Date.now() + 36e5); d.setMinutes(0, 0, 0); draft.at = localInput(d); } }
    if (f === 'go') draft.go = t.value;
    paint(); paintCount(); refocus(t.id);
  });
  return {open, close, get draft() { return {...draft}; }, set(d) { draft = {...draft, ...d}; }};
}
