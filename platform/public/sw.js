// يستقبل الإشعارات حتى والمنصة مغلقة
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let m; try { m = e.data.json(); } catch { m = {}; }
  e.waitUntil(self.registration.showNotification(m.title || 'لديك تنبيه جديد', { body: m.body || '', icon: '/img/icon-192.png', badge: '/img/badge.png', dir: 'rtl', lang: 'ar', tag: m.tag || undefined, renotify: !!m.tag, vibrate: [120, 60, 120], data: { url: m.url || '#home' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL(e.notification.data?.url || '#home', self.registration.scope).href;
  e.waitUntil((async () => {
    const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (w) { try { await w.focus(); await w.navigate(url); return; } catch { /* نفتح نافذة جديدة */ } }
    await self.clients.openWindow(url);
  })());
});
// إذا بدّل المتصفح عنوان الإشعارات نسجّل الجديد وحدنا
self.addEventListener('pushsubscriptionchange', e => e.waitUntil((async () => {
  const call = (action, payload) => fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, payload }) });
  const info = await (await call('public.info', {})).json(), p = info.push.replace(/-/g, '+').replace(/_/g, '/');
  const sub = e.newSubscription || await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(p + '='.repeat((4 - p.length % 4) % 4)), c => c.charCodeAt(0)) });
  await call('me.pushOn', { sub: sub.toJSON(), old: e.oldSubscription?.endpoint });
})()));
