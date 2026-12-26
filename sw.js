// AL KASB · offline support. Bump VERSION with every release so phones pick up the update.
const VERSION = '1.1.0';
const CACHE = 'alkasb-' + VERSION;
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/db.js', 'js/ui.js', 'js/screens.js', 'js/config.js', 'js/skills.js', 'js/seed.js', 'js/study.js', 'js/week.js', 'js/home.js', 'js/portfolio.js', 'js/progress.js', 'js/score.js', 'js/reminders.js',
  'manifest.webmanifest', 'img/logo.png', 'img/home.jpg', 'img/skills.jpg', 'img/port.jpg', 'img/footer.jpg', 'img/study.jpg', 'img/sunset.jpg',
  ...[1, 2, 3, 4, 5, 6].flatMap(n => [`img/tree${n}.webp`, `img/tree${n}-s.webp`]), 'icons/icon-180.png', 'icons/icon-192.png'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('alkasb-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co')) return;                 // live data: never cached here
  if (url.pathname.endsWith('version.json')) return;                 // always ask the server
  const isApp = url.origin === location.origin;
  const isLib = /cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com/.test(url.hostname);
  if (!isApp && !isLib) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: isApp });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') return c.match('index.html');
      throw err;
    }
  }));
});

// ---------- reminders ----------
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'AL KASB', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || 'alkasb', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) { c.postMessage({ go: url.split('#')[1] || 'home' }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
