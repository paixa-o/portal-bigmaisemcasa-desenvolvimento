// Cache exclusivo dos arquivos estáticos do coletor; nunca cacheia chamadas de autenticação/API.
const CACHE = 'bigmais-coletor-dev-static-38';
const ASSETS = [
  './index.html',
  './manifest.json',
  './app.mjs?v=37-contingencia',
  './estilo.css?v=13',
  '../global/css/foco-formularios.css?v=1',
  '../global/css/conforto-visual.css?v=2',
  './offline.mjs?v=11-contingencia',
  '../producao/coletor-ui.mjs?v=29-revalidar',
  '../producao/mapas-producao.mjs?v=v6.0.16-unidades1',
  '../global/assets/logo-bigmais.png',
  '../global/assets/icon.svg',
  '../global/assets/icon-192.png',
  '../global/assets/icon-512.png',
];
const urls = new Set(ASSETS.map((p) => new URL(p, self.registration.scope).href));
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  )
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('bigmais-coletor-dev-static-') && k !== CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  )
);
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  if (
    e.request.mode === 'navigate' &&
    new URL(e.request.url).pathname.startsWith(new URL(self.registration.scope).pathname)
  ) {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' }).catch(() =>
        caches
          .open(CACHE)
          .then((c) => c.match(new URL('./index.html', self.registration.scope).href))
      )
    );
    return;
  }
  if (urls.has(e.request.url))
    e.respondWith(
      caches.open(CACHE).then(async (c) => (await c.match(e.request)) || fetch(e.request))
    );
});
