// 12.28-UPD.1 怕怕：每次更新都要強制換成新版，不要叫大家自己重新整理。
//   每 3 分鐘（和切回畫面時）看一下網站有沒有新版；有的話：
//   1. 推播程式馬上換新的（不用重新整理，放背景也會換）
//   2. 畫面放在背景時直接換成新版；開著的話，等 1 分鐘沒在打字、沒開視窗、沒拖東西才換，打到一半的字不會不見
const CHECK_MS = 3 * 60e3, IDLE_MS = 60e3;
export function installAutoUpdate({document, window}) {
  if (!document || !window) return;
  window.__papaAutoUpdate = true; // 氣泡裡的看板看到這個就不幫忙換（新版自己會換）
  const mine = (document.querySelector('script[src*="app.js"]')?.getAttribute('src')?.match(/app\.js\?v=([^&"']+)/) || [])[1] || '';
  if (!mine) return;
  let fresh = '', lastAct = Date.now();
  // 換過一次還是舊版（瀏覽器快取還沒過期）：15 分鐘內不再換，免得一直重新整理
  const tried = v => { try { const t = JSON.parse(sessionStorage.getItem('papa-upd-tried') || 'null'); return t && t.v === v && Date.now() - t.at < 15 * 60e3; } catch { return false; } };
  ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove'].forEach(k => window.addEventListener(k, () => { lastAct = Date.now(); }, {capture: true, passive: true}));
  const busy = () => {
    let a = document.activeElement;
    while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; // 玩雪是另外包起來的一塊，要看到裡面
    if (a && (a.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select,[contenteditable],[contenteditable=""],[contenteditable=true]'))) return true;
    if (document.querySelector('dialog[open],.modal.open,[aria-modal="true"]:not([hidden])')) return true;
    if (document.getElementById?.('pa-snow')?.shadowRoot?.querySelector('dialog[open]')) return true; // 雪人存檔、看全部開著
    return Date.now() - lastAct < IDLE_MS;
  };
  async function check() {
    try { (await navigator.serviceWorker?.getRegistration?.('./'))?.update?.().catch(() => {}); } catch {}
    if (!fresh) {
      try {
        const t = await (await fetch(location.pathname + '?ver=' + Date.now(), {cache: 'no-store'})).text();
        const v = (t.match(/app\.js\?v=([^&"']+)/) || [])[1];
        if (!v || v === mine || tried(v)) return;
        fresh = v;
      } catch { return; }
    }
    if (!document.hidden && busy()) return;
    try { sessionStorage.setItem('papa-upd-tried', JSON.stringify({v: fresh, at: Date.now()})); } catch {}
    location.reload();
  }
  setInterval(check, CHECK_MS);
  setInterval(() => { if (fresh) check(); }, 10e3);
  document.addEventListener('visibilitychange', () => { if (fresh && document.hidden) check(); else if (!document.hidden) check(); });
}
