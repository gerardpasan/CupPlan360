/* CupPlan360 - Service Worker
 * Guarda la propia app para abrirla sin conexión. Los datos del torneo (Supabase) NO se interceptan ni se guardan aquí.
 * Estrategia: red primero para la página (las actualizaciones llegan al momento) y copia guardada si no hay red.
 * Para forzar que todos los dispositivos renueven sus copias, sube VERSION.
 */
const VERSION = 'v46';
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
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(INDEX, c)); } return res; }).catch(() => caches.match(INDEX)));
    return;
  }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); } return res; })));
});
