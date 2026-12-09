/* FireLove 1.8.6 — service worker SÓ para avisos (Web Push + toque na notificação). Não guarda cache e não intercepta páginas.
   Push chega do servidor (Edge Function fl-push, VAPID próprio). Com o FireLove aberto e em foco (Android/PC), não mostra a notificação
   do sistema: avisa a página (ela mostra o aviso dentro do app). No iPhone/Safari sempre mostra (o Safari exige). */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { texto: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    var foco = cs.filter(function (c) { return c.visibilityState === 'visible' && c.focused; });
    var safari = !/Chrome|Chromium|Firefox|Edg\//.test(self.navigator.userAgent);
    if (foco.length && !safari) { foco.forEach(function (c) { c.postMessage({ fl: 'aviso', d: d }); }); return; }
    try { if (self.navigator.setAppBadge && d.n != null) self.navigator.setAppBadge(d.n); } catch (x) {}
    return self.registration.showNotification(d.titulo || 'FireLove', {
      body: d.texto || 'Você tem um novo aviso no FireLove.', tag: d.tag || 'fl', renotify: true,
      icon: 'icon-192.png', badge: 'icon-192.png', data: { id: d.id || null }, timestamp: Date.now()
    });
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var id = e.notification.data && e.notification.data.id;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (c.url.indexOf(self.registration.scope) === 0) {
        c.postMessage({ fl: 'abrir', id: id });
        return c.focus ? c.focus().catch(function () {}) : null;
      }
    }
    return self.clients.openWindow(self.registration.scope + 'index.html' + (id ? '#aviso=' + id : ''));
  }));
});
