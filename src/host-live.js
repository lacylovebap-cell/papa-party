// 1.1-PRE.10 看板馬上看到：後台一有變就說一聲，看板收到才來抓（只有一聲「有變」，不帶內容）。斷線自己重連，連不上就照舊定時抓
export function createLive({url, key, onEvent, onState = () => {}}) {
  let topic = '', ws = null, beat = 0, again = 0, up = false, tries = 0;
  const state = v => { if (up !== v) { up = v; onState(v); } };
  function stop() { clearInterval(beat); clearTimeout(again); if (ws) { ws.onclose = ws.onmessage = ws.onopen = null; try { ws.close(); } catch {} ws = null; } topic = ''; state(false); }
  function start() {
    let ref = 1, heard = Date.now(); const mine = ws = new WebSocket(url.replace(/^http/, 'ws').replace(/\/functions\/v1\/.*$/, '/realtime/v1/websocket') + '?apikey=' + encodeURIComponent(key) + '&vsn=1.0.0');
    const send = (event, payload, t = 'realtime:' + topic) => mine.readyState === 1 && mine.send(JSON.stringify({topic: t, event, payload, ref: String(ref++), join_ref: '1'}));
    mine.onopen = () => { heard = Date.now(); send('phx_join', {config: {broadcast: {ack: false, self: false}, presence: {enabled: false}, private: false}}); beat = setInterval(() => { if (Date.now() - heard > 70e3) return mine.close(); send('heartbeat', {}, 'phoenix'); }, 25e3); }; // 電腦睡醒後假連線：超過 70 秒沒聲音就重連
    mine.onmessage = e => { heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.event === 'phx_reply' && m.topic !== 'phoenix') { if (m.payload?.status === 'ok') { tries = 0; state(true); } else mine.close(); }
      else if (m.event === 'phx_error' || m.event === 'phx_close') mine.close();
      else if (m.event === 'broadcast') onEvent(m.payload?.event || ''); };
    mine.onclose = () => { clearInterval(beat); if (ws !== mine) return; ws = null; state(false); again = setTimeout(start, Math.min(60e3, 5e3 * 2 ** tries++)); };
  }
  return {to(t) { if (t === topic) return; stop(); if (t && globalThis.WebSocket) { topic = t; tries = 0; start(); } }, stop, get up() { return up; }};
}
