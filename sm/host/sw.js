// 主持看板推播（只管推播，不快取任何東西；只在 Cache 記「這件事響過了沒」）
// 12.28-ALERT.1 看板開著、正在畫面上：不跳系統通知（免得跟看板自己的聲音響兩次），改叫看板馬上更新、自己響聲音；
//   看板在背景、手機鎖屏：照樣跳系統通知，同時叫開著的看板更新，回來時旁邊浮窗會列出剛剛的。蘋果手機規定每次都要跳，所以一律跳。
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const IOS = /iphone|ipad|ipod|macintosh/i.test(self.navigator?.userAgent || '') && /safari/i.test(self.navigator?.userAgent || '') && !/chrome|crios|edg|firefox/i.test(self.navigator?.userAgent || '');
// 12.28-SHARE.94 先問開著的看板「你會自己響嗎」（等 1.5 秒）：電腦看板放在背景也會響看板自己的聲音，系統通知就不出聲（免得響兩次）；
//   看板凍住、手機 App 在背景、沒開看板：沒人回，系統通知照樣用系統的聲音
const ask = (c, msg) => new Promise(res => {
  try {
    const ch = new MessageChannel(), t = setTimeout(() => res(null), 1500);
    ch.port1.onmessage = e => { clearTimeout(t); res(e.data || null); };
    c.postMessage(msg, [ch.port2]);
  } catch { res(null); }
});
// 12.28-SHARE.96 只響一次：PA Party 的推播（主持類）和這裡的推播可能同時到同一台。
//   大家共用同一本「這件事響過了沒」（Cache），通知也用同一個標籤（後到的蓋掉先到的、不出聲），所以同一件事只響一次、只留一則。
//   開著的畫面（看板、PA Party）都先問：誰已經自己響了，系統通知就不出聲。
const HOST_TTL = { song: 45e3, other: 45e3, popup: 150e3, say: 600e3 }; // say＝歌手傳話，每一句自己算一件事
async function hostClaim(key, kind) {
  const run = async () => {
    try {
      const c = await caches.open('papa-host-ring'), u = '/__papa-host-ring/' + encodeURIComponent(key), r = await c.match(u);
      if (r && Date.now() - Number(await r.text()) < (HOST_TTL[kind] || 45e3)) return false;
      await c.put(u, new Response(String(Date.now()))); return true;
    } catch { return true; }
  };
  try { if (self.navigator?.locks) return await self.navigator.locks.request('papa-host-ring', run); } catch {}
  return run();
}
async function hostAt(key) { try { const r = await (await caches.open('papa-host-ring')).match('/__papa-host-ring/' + encodeURIComponent(key)); return Number(await r.text()) || Date.now(); } catch { return Date.now(); } }
self.addEventListener('push', e => e.waitUntil((async () => {
  let d; try { d = e.data?.json(); } catch { return; }
  if (!d || typeof d.body !== 'string' || !d.body) return;
  if (d.expiresAt && Date.now() > d.expiresAt) return;
  const say = String(d.say || '').slice(0, 40), sid = String(d.sid || '').slice(0, 60);
  const kind = say ? 'say' : ['song', 'popup', 'other'].includes(d.kind) ? d.kind : 'song', name = say || String(d.name || '').slice(0, 40);
  const key = kind === 'popup' ? 'popup' : kind + ':' + name;
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const msg = { type: 'papa-host-push', kind, key, name, say, sid, id: d.id, test: !!d.test, title: String(d.title || ''), body: String(d.body || '') };
  // 在 PA Party 主持氣泡裡的（embed=1）只叫它更新：外面的 PA Party 畫面會回答
  const isEmbed = c => /[?&]embed=1/.test(c.url);
  for (const c of list) if (isEmbed(c)) { try { c.postMessage(msg); } catch {} }
  const pages = list.filter(c => !isEmbed(c));
  const acks = await Promise.all(pages.map(c => ask(c, msg)));
  const played = acks.some(a => a && a.played);
  const first = await hostClaim(key, kind); // 畫面已經響了、或 PA Party 的推播先到了 → 不是第一個
  // 12.28-HOST.29 同一個標籤的舊通知還在通知中心時，新的會悄悄換掉不跳出來：另一邊剛跳過就不跳，舊的先關掉
  // 1.1-SHARE.107 Mac：關掉舊的馬上用同一個標籤跳新的，關掉的動作會慢一步把新的也關掉（Mac 上整則不見）。
  //   改成每一則用新的標籤（後面加時間），舊的照樣關；只有 45 秒內同一件事才沿用舊標籤、靜音換內容
  //   1.1-PRE.10 標籤後面加的是「這件事第一次響的時間」（兩個推播程式共用的那本）：看板和 PA Party 的推播都到這台，標籤一樣，還是只留一則
  const base = 'papa-host:' + key, tag = base + '#' + await hostAt(key);
  const old = (await self.registration.getNotifications().catch(() => [])).filter(n => n.tag === base || String(n.tag || '').startsWith(base + '#'));
  // 12.28-HOST.30 45 秒內又一則（或另一邊剛跳過）：不跳第二次，內容換成最新的（靜音）
  const fresh = old.some(n => n.tag === tag);
  if (!fresh) for (const n of old) n.close();
  if (say) for (const n of await self.registration.getNotifications().catch(() => [])) if (n.tag !== tag && n.data?.sid === sid) n.close(); // 同一位歌手只留最新一句
  // 12.28-HOST.28 一定跳系統推播（電腦上最後點過的視窗一直算「看得到」，以前會整則被吃掉）；畫面響過了就是靜音的推播
  // 標題前面加「主持看板｜」：跟 PA Party 自己的通知分得出來（兩個都在 paparty.app）
  const silent = fresh || (!IOS && (played || !first));
  let err = '';
  try {
    await self.registration.showNotification(('主持看板｜' + String(d.title || '')).slice(0, 80), {
      body: d.body.slice(0, 300), tag, silent,
      icon: '/assets/app-icon-192.png', badge: '/assets/app-icon-192.png', data: { url: self.registration.scope, sid },
    });
  } catch (x) { err = String(x?.name || x || 'error').slice(0, 40); }
  await seen(d, tag, silent, played, first, err);
})()));
// 1.2-SHARE.110 收據：推播到了這台、通知有沒有真的留在通知中心（Mac 上查不出原因時用）。
//   只記在推播服務的紀錄裡：版本、是哪一種、有沒有跳出來、這台的推播登記最後幾碼；不記名字、不記內容
const VER = '1.2-SHARE.110';
async function seen(d, tag, silent, played, first, err) {
  try {
    await new Promise(r => setTimeout(r, 1500)); // 等一下再看：Mac 上關舊通知會慢一步
    const list = await self.registration.getNotifications().catch(() => []);
    const sub = await self.registration.pushManager?.getSubscription?.().catch(() => null);
    const ua = String(self.navigator?.userAgent || '');
    const body = { op: 'seen', ver: VER, id: String(d.id || '').slice(0, 60), kind: String(d.kind || '').slice(0, 10),
      shown: list.some(n => n.tag === tag), n: list.length, silent: !!silent, played: !!played, first: !!first, err,
      perm: String(self.Notification?.permission || ''), os: /mac os x|macintosh/i.test(ua) ? 'mac' : /windows/i.test(ua) ? 'win' : /android/i.test(ua) ? 'android' : /iphone|ipad/i.test(ua) ? 'ios' : 'other',
      sub: String(sub?.endpoint || '').slice(-12) };
    await fetch('https://zwhcgqwbtummydapuori.supabase.co/functions/v1/host-push', { method: 'POST', mode: 'no-cors', body: JSON.stringify(body) });
  } catch {}
}
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => {
  const url = self.registration.scope;
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const tab = list.find(c => c.url.startsWith(url));
  if (tab) return tab.focus();
  return self.clients.openWindow(url);
})()); });
