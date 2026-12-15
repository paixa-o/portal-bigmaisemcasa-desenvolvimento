// Cache exclusivo dos arquivos estáticos do coletor; nunca cacheia chamadas de autenticação/API.
const CACHE = 'bigmais-coletor-dev-static-57';
const ASSETS = [
  './index.html',
  './manifest.json',
  './app.mjs?v=55-acougue-dia-vigente',
  './estilo.css?v=14',
  '../global/css/foco-formularios.css?v=1',
  '../global/css/conforto-visual.css?v=2',
  './acougue.css?v=8',
  './offline.mjs?v=12-avulsas',
  '../producao/coletor-ui.mjs?v=29-revalidar',
  '../producao/acougue-ui.mjs?v=16-dia-vigente',
  '../producao/acougue-periodo.mjs?v=2',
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
      .then((c) => c.addAll(ASSETS.map(p => new Request(new URL(p, self.registration.scope), { cache: 'reload' }))))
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
      // O HTML deve pertencer à mesma versão dos módulos em cache, mesmo durante F5.
      caches.open(CACHE).then(async c =>
        (await c.match(new URL('./index.html', self.registration.scope).href)) ||
        fetch(e.request, { cache: 'no-store' })
      )
    );
    return;
  }
  if (urls.has(e.request.url))
    e.respondWith(
      caches.open(CACHE).then(async (c) => (await c.match(e.request)) || fetch(e.request))
    );
});
