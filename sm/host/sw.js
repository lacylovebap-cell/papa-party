// 主持看板推播（只管推播，不快取任何東西）
// 12.28-ALERT.1 看板開著、正在畫面上：不跳系統通知（免得跟看板自己的聲音響兩次），改叫看板馬上更新、自己響聲音；
//   看板在背景、手機鎖屏：照樣跳系統通知，同時叫開著的看板更新，回來時旁邊浮窗會列出剛剛的。蘋果手機規定每次都要跳，所以一律跳。
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const IOS = /iphone|ipad|ipod|macintosh/i.test(self.navigator?.userAgent || '') && /safari/i.test(self.navigator?.userAgent || '') && !/chrome|crios|edg|firefox/i.test(self.navigator?.userAgent || '');
self.addEventListener('push', e => e.waitUntil((async () => {
  let d; try { d = e.data?.json(); } catch { return; }
  if (!d || typeof d.body !== 'string' || !d.body) return;
  if (d.expiresAt && Date.now() > d.expiresAt) return;
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const mine = list.filter(c => c.url.startsWith(self.registration.scope));
  for (const c of mine) { try { c.postMessage({ type: 'papa-host-push', kind: d.kind || 'song', id: d.id, test: !!d.test, title: String(d.title || ''), body: String(d.body || '') }); } catch {} }
  // 在 PA Party 主持氣泡裡的（embed=1）不算：氣泡可能收著，看板沒在跑
  if (!IOS && mine.some(c => c.visibilityState === 'visible' && c.focused !== false && !/[?&]embed=1/.test(c.url))) return;
  await self.registration.showNotification(String(d.title || '主持看板').slice(0, 80), {
    body: d.body.slice(0, 300), tag: String(d.id || Date.now()), renotify: true,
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
