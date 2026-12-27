// 主持看板推播（只管推播，不快取任何東西）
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
self.addEventListener('push', e => e.waitUntil((async () => {
  let d; try { d = e.data?.json(); } catch { return; }
  if (!d || typeof d.body !== 'string' || !d.body) return;
  if (d.expiresAt && Date.now() > d.expiresAt) return;
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const mine = list.filter(c => c.url.startsWith(self.registration.scope));
  const msg = { type: 'papa-host-push', kind: d.kind || 'song', id: d.id, test: !!d.test, title: String(d.title || ''), body: String(d.body || '') };
  // 在 PA Party 主持氣泡裡的（embed=1）只叫它更新，不算：氣泡可能收著，PA Party 自己的通知會響
  for (const c of mine) if (/[?&]embed=1/.test(c.url)) { try { c.postMessage(msg); } catch {} }
  const boards = mine.filter(c => !/[?&]embed=1/.test(c.url));
  const acks = await Promise.all(boards.map(c => ask(c, msg)));
  const played = acks.some(a => a && a.played);
  const seen = boards.some(c => c.visibilityState === 'visible' && c.focused !== false);
  if (!IOS && seen && played) return; // 看板開著在畫面上，已經自己響、浮窗也有了
  // 標題前面加「主持看板｜」：跟 PA Party 自己的通知分得出來（兩個都在 paparty.app）
  await self.registration.showNotification(('主持看板｜' + String(d.title || '')).slice(0, 80), {
    body: d.body.slice(0, 300), tag: String(d.id || Date.now()), renotify: true, silent: !IOS && played,
    icon: '/assets/app-icon-192.png', badge: '/assets/app-icon-192.png', data: { url: self.registration.scope },
  });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => {
  const url = self.registration.scope;
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const tab = list.find(c => c.url.startsWith(url));
  if (tab) return tab.focus();
  return self.clients.openWindow(url);
})()); });
