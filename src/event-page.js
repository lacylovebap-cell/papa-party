// 12.26-SHARE.87 主播用的活動登記頁（/sm/event/）：不用帳號，選自己的名字就能登記、查看誰有什麼。
// 跟主持看板的「活動」分頁是同一份畫面、同一份資料（host-event.js）；從 PA Party 待播打開的會帶登入證明，不用選名字。
import {eventPanel, themeOf} from './host-event.js?v=12.27-SHARE.88';
import {PUBLISHABLE_KEY} from './config.js?v=10.20-WEB.1';

const ENDPOINT = 'https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-board';
const share = (location.pathname.match(/\/([A-Za-z0-9-]{2,64})\/event\/?(?:index\.html)?$/) || [])[1] || '';
const Q = new URLSearchParams(location.search), EMB = Q.get('embed') === '1';
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = id => document.getElementById(id);
const LS = k => 'papa-host:' + share + ':' + k; // 跟主持看板放同一個地方：同一台裝置選過主持的，這裡就先用那個名字
const store = {get(k) { try { return JSON.parse(localStorage.getItem(LS(k))) || ''; } catch { return ''; } }, set(k, v) { try { localStorage.setItem(LS(k), JSON.stringify(v)); } catch {} }};

// ---------- 深淺色：跟主持看板共用同一個設定；放在 PA Party 裡就跟著主播的主題色 ----------
const root = document.documentElement, THEME = 'papa-host-theme';
const setTheme = t => { if (t === 'dark' || t === 'light') root.dataset.theme = t; else delete root.dataset.theme; };
const dark = () => (root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
try { setTheme(localStorage.getItem(THEME)); } catch {}
if (EMB) {
  root.classList.add('hc-embed');
  try { const t = JSON.parse(Q.get('t') || '{}'), set = (k, v) => v && root.style.setProperty(k, v); set('--home-background', t.bg); set('--home-panel', t.panel); set('--home-text', t.text); if (t.accent) { set('--home-accent', t.accent); set('--on-accent', '#fff'); } if (t.text) setTheme(themeOf(t.text)); } catch {}
}
const tb = $('evp-theme'), tbText = () => { tb.textContent = dark() ? '☀️ 淺色' : '🌙 深色'; };
tb.addEventListener('click', () => { const t = dark() ? 'light' : 'dark'; setTheme(t); try { localStorage.setItem(THEME, t); } catch {} tbText(); }); tbText();

// ---------- 是誰在用 ----------
const DEV = (() => { try { let d = localStorage.getItem('papa-host-dev'); if (!d || !/^[A-Za-z0-9-]{8,64}$/.test(d)) { d = crypto.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2); localStorage.setItem('papa-host-dev', d); } return d; } catch { return ''; } })();
let TK = '';
try { const u = new URL(location.href), t = u.searchParams.get('tk'); if (t && t.length < 300) { localStorage.setItem('papa-host-tk', t); u.searchParams.delete('tk'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } TK = localStorage.getItem('papa-host-tk') || ''; } catch {}
const tkName = () => { try { const p = TK.split('|'); return p.length === 4 && Number(p[2]) * 1000 > Date.now() ? decodeURIComponent(p[0]) : ''; } catch { return ''; } };
let me = (EMB && tkName()) || store.get('me') || store.get('host') || tkName();

function toast(t) { const el = document.createElement('div'); el.className = 'hc-toast'; el.textContent = t; document.body.append(el); setTimeout(() => el.remove(), 2600); }
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('已複製，可以直接貼上'); }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('已複製'); }
}
async function post(body) {
  const r = await fetch(ENDPOINT, {method:'POST', headers:{'Content-Type':'application/json', apikey:PUBLISHABLE_KEY}, body:JSON.stringify({share, dev:DEV, tk:TK, emb:EMB ? 1 : 0, ...body})});
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw Error(d.error || '連線不穩，請再試一次');
  return d;
}

const ev = eventPanel({scope:share, team:true, h, post, toast, copy, host: () => me, names: () => [], singers: () => [], demo: () => false, live: () => true, changed: () => { if (!$('hc-ev') || !everyone().includes(me)) render(); }});
const everyone = () => { const t = ev.team(); return [...new Set([...t.hosts, ...t.singers])]; };
function render() {
  const all = everyone();
  if (me && all.length && !all.includes(me)) me = ''; // 名單上沒有（改名或拿掉了）：重新選
  if (!me) {
    $('evp-main').innerHTML = '<div class="hc-card evp-pick"><b>你是誰？</b><p class="hc-muted">選一次就會記住，登記時會寫是誰登記的</p>' + (all.length ? '<div class="chips">' + all.map(n => '<button type="button" class="chip g" data-me="' + h(n) + '">' + h(n) + '</button>').join('') + '</div><p class="hc-muted">名單上沒有你？請怕怕或主持在看板的「選主播」新增。</p>' : '<p class="hc-muted pad">讀取中…</p>') + '</div>';
    return;
  }
  $('evp-main').innerHTML = '<div class="hc-card side">' + (EMB ? '' : '<p class="evp-me">我是 <b>' + h(me) + '</b> <button type="button" class="hc-link" data-me="">換人</button></p>') + ev.html() + '</div>';
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-me]'); if (!b) return; me = b.dataset.me; store.set('me', me); render(); });

if (!share) $('evp-main').innerHTML = '<p class="host-err">網址不完整，請向怕怕要完整的網址</p>';
else {
  render();
  // 還沒選名字時連不上：直接給重試（選好名字的，錯誤訊息在活動那塊裡面）
  const first = () => ev.open().then(() => { if (!me && !everyone().length) { $('evp-main').innerHTML = '<p class="host-err">連線不穩，請再試一次 <button type="button" class="hc-link" id="evp-retry">重新讀取</button></p>'; $('evp-retry').onclick = () => { render(); first(); }; } });
  first();
  setInterval(() => ev.tick(), 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ev.tick(); });
}
