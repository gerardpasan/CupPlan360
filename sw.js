/* CupPlan360 - Service Worker
 * Guarda la propia app para abrirla sin conexión. Los datos del torneo (Supabase) NO se interceptan ni se guardan aquí.
 * Estrategia: red primero para la página (las actualizaciones llegan al momento) y copia guardada si no hay red.
 * Para forzar que todos los dispositivos renueven sus copias, sube VERSION.
 */
const VERSION = 'v49';
const CACHE = 'cupplan360-' + VERSION;
const SCOPE = self.registration.scope;
const SHELL = ['index.html', 'aviso360.js', 'privacidad360.js', 'novedades.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'logo_cupplan360.png'].map(p => new URL(p, SCOPE).href);
const INDEX = new URL('index.html', SCOPE).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cupplan360-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;          // Supabase y demás: no se tocan
  if (u.pathname.endsWith('uso360.js')) return;                                  // el contador de uso siempre va a la red
  // Ficha de instalación con el logotipo del torneo: la prepara la propia app en este dispositivo
  if (u.href.startsWith(new URL('marca/', SCOPE).href)) { e.respondWith(caches.open('marca360').then(c => c.match(u.origin + u.pathname)).then(h => h || fetch(new URL('manifest.webmanifest', SCOPE).href))); return; }
  // Dirección propia de cada torneo (t-xxxx): es la misma app; no existe como archivo en el servidor
  if (r.mode === 'navigate' && /\/t-[a-z0-9]{8,20}$/.test(u.pathname)) { e.respondWith(fetch(INDEX, { cache: 'no-cache' }).then(res => { if (!res.ok) throw 0; const c = res.clone(); caches.open(CACHE).then(x => x.put(INDEX, c)); return res; }).catch(() => caches.match(INDEX))); return; }
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(INDEX, c)); } return res; }).catch(() => caches.match(INDEX)));
    return;
  }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); } return res; })));
});

// Avisos con la app cerrada. El texto llega cifrado desde el servidor; aquí solo se muestra
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() || {}; } catch (x) {}
  const t = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  e.waitUntil(self.registration.showNotification(t(d.t, 60) || 'CupPlan360', { body: t(d.b, 220) || 'Hay novedades en el torneo', tag: t(d.g, 120) || 'cupplan360', renotify: true, icon: new URL('icon-192.png', SCOPE).href, badge: new URL('icon-192.png', SCOPE).href, lang: 'es', data: { v: t(d.v, 12) } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const v = String((e.notification.data || {}).v || ''), ok = /^[otsp]\.[0-9a-f]{8}$/.test(v);
  const dir = !ok ? Promise.resolve('') : caches.open('marca360').then(c => c.match(new URL('marca/av-' + v, SCOPE).href)).then(h => h ? h.text() : '').then(t => /^t-[a-z0-9]{8,20}$/.test(t) ? new URL(t, SCOPE).href : '').catch(() => '');
  e.waitUntil(Promise.all([self.clients.matchAll({ type: 'window', includeUncontrolled: true }), dir]).then(([l, t]) => {
    if (t) { const c = l.find(x => x.url.split('#')[0] === t); return c ? c.focus() : self.clients.openWindow(t); }
    const c = l.find(x => x.url.startsWith(SCOPE)); if (c) { if (ok) c.postMessage({ av: v }); return c.focus(); }
    return self.clients.openWindow(INDEX + (ok ? '#av=' + v : ''));
  }));
});
