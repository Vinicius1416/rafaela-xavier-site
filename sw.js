/* Só para mostrar as notificações do painel no celular. */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    const a = l.find((c) => c.url.includes('admin.html'));
    return a ? a.focus() : clients.openWindow('admin.html');
  }));
});
