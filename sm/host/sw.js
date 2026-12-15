// 主持看板推播（只管推播，不快取任何東西）
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => e.waitUntil((async () => {
  let d; try { d = e.data?.json(); } catch { return; }
  if (!d || typeof d.body !== 'string' || !d.body) return;
  if (d.expiresAt && Date.now() > d.expiresAt) return;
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
