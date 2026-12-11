/* A2B · lavoratore in background (solo quando l'app è online con Supabase).
 * Tiene in memoria i file dell'app per aprirla subito; i dati arrivano sempre freschi dal server. */
const VERSIONE = 'a2b-0.10.0';
const FILE = [
  './', './index.html', './manifest.json', './css/a2b.css',
  './js/config.js', './js/motore-prova.js', './js/prova-gente.js', './js/foto-finte.js', './js/icone.js', './js/base.js', './js/testi.js', './js/lingue.js',
  './js/dati.js', './js/fotocamera.js', './js/emoji.js', './js/app.js', './js/accesso.js', './js/scopri.js', './js/vetrina.js', './js/persona.js', './js/chat.js', './js/profilo.js',
  './js/admin.js', './js/legale.js', './js/avvio.js', './icone/icona-192.png', './icone/icona-512.png', './caratteri/figtree.woff2', './caratteri/outfit.woff2'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIONE).then((c) => c.addAll(FILE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERSIONE).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return; // Supabase e font: mai dalla memoria
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSIONE).then((c) => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
