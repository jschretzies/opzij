// Zorgt dat Move! ook zonder internet werkt, ook de lettertypes.
// Verhoog VERSIE bij elke nieuwe uitgave, dan haalt de telefoon de nieuwe versie op.
const VERSIE = 'move-v18';
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Figtree:wght@400;600;700&display=swap';
const BESTANDEN = [
  './',
  './index.html',
  './manifest.webmanifest',
  './privacy.html',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIE).then(async c => {
    await c.addAll(BESTANDEN);
    // lettertypes meteen bewaren, zodat het spel in het vliegtuig hetzelfde oogt
    try {
      const r = await fetch(FONT_CSS);
      const css = await r.clone().text();
      await c.put(FONT_CSS, r);
      const urls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map(x => x[1]);
      await Promise.all(urls.map(u => fetch(u, { mode: 'cors' }).then(fr => c.put(u, fr)).catch(() => {})));
    } catch (err) {}
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSIE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Lettertypen: uit de cache, op de achtergrond verversen
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(VERSIE).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }

  if (url.origin !== self.location.origin) return;

  // De pagina zelf: eerst het netwerk (nieuwste versie), anders de cache
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(r => { const copy = r.clone(); caches.open(VERSIE).then(c => c.put('./index.html', copy)); return r; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Overige bestanden: eerst de cache
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
