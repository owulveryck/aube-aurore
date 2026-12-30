// Fonctionne hors ligne : répond depuis le cache et le met à jour en arrière-plan.
const CACHE = 'aube-aurore-1';
const FICHIERS = [
  './', 'manifest.webmanifest', 'css/style.css', 'donnees/villes.tsv',
  'js/app.js', 'js/ciel.js', 'js/lieux.js', 'js/soleil.js', 'js/temps.js', 'js/texte.js',
  'polices/inter.woff2', 'polices/inter-ext.woff2',
  'icones/icone.svg', 'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-masque-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((noms) => Promise.all(noms.filter((n) => n.startsWith('aube-aurore-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const racine = new URL('./', location).pathname;
  const cle = url.pathname === racine || url.pathname === `${racine}index.html` ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const enCache = await cache.match(cle, { ignoreSearch: true });
    const reseau = fetch(e.request, { cache: 'no-cache' }).then(async (r) => {
      if (r.ok) await cache.put(cle, r.clone());
      return r;
    });
    if (!enCache) return reseau;
    e.waitUntil(reseau.catch(() => {}));
    return enCache;
  }));
});
