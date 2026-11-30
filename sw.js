const CACHE_NAME = "portal-bigmais-dev-v4.2.1";
const ARQUIVOS_CACHE = [
  "./",
  "./index.html",
  "./home.html",
  "./home/home.js",
  "./login/login.js",
  "./manifest.json",
  "./entregas/motorista/estilo.css",
  "./global/css/base.css",
  "./global/css/componentes.css",
  "./global/css/layout.css",
  "./global/css/variaveis.css",
  "./home/estilo.css",
  "./login/estilo.css",
  "./solicitacoes/estorno/estilo.css",
  "./solicitacoes/impressao.css",
  "./solicitacoes/painel.css",
  "./global/assets/icon-192.png",
  "./global/assets/icon-512.png",
  "./global/js/config.js",
  "./global/js/auth.js",
  "./global/js/api.js",
  "./global/js/sessao.js",
  "./global/js/permissoes.js",
  "./global/js/pwa.js",
  "./global/js/mascaras.js",
  "./global/js/validacoes.js",
  "./global/js/formatadores.js",
  "./global/assets/icon.svg",
  "./global/assets/icon-app.png",
  "./global/assets/logo-bigmais.png",
  "./horas/index.html",
  "./horas/horas.js",
  "./horas/estilo.css",
  "./admin/usuarios.html",
  "./admin/admin.js",
  "./admin/estilo.css",
  "./solicitacoes/estilo.css",
  "./solicitacoes/index.html",
  "./solicitacoes/js/estado.js",
  "./solicitacoes/js/ordenacao.js",
  "./solicitacoes/js/versao.js",
  "./solicitacoes/js/menus.js",
  "./solicitacoes/js/protocolos.js",
  "./solicitacoes/js/indicadores.js",
  "./solicitacoes/js/dados.js",
  "./solicitacoes/js/tabela.js",
  "./solicitacoes/js/email-status.js",
  "./solicitacoes/js/edicao-estorno.js",
  "./solicitacoes/js/impressao.js",
  "./solicitacoes/js/edicao-solicitacao.js",
  "./solicitacoes/js/conferencia.js",
  "./solicitacoes/js/cancelamento.js",
  "./solicitacoes/js/comunicacao.js",
  "./solicitacoes/painel.js",
  "./solicitacoes/devolucao/index.html",
  "./solicitacoes/devolucao/devolucao.js",
  "./solicitacoes/estorno/index.html",
  "./solicitacoes/estorno/estorno.js",
  "./entregas/estilo.css",
  "./entregas/index.html",
  "./entregas/js/estado.js",
  "./entregas/js/banco.js",
  "./entregas/js/utilitarios.js",
  "./entregas/js/interface.js",
  "./entregas/js/seletores.js",
  "./entregas/js/edicao-lancamento.js",
  "./entregas/js/entregadores.js",
  "./entregas/js/lancamentos.js",
  "./entregas/js/historico.js",
  "./entregas/js/relatorios.js",
  "./entregas/entregas.js",
  "./entregas/motorista/index.html",
  "./entregas/motorista/motorista.js",
  "./entregas/manifest.json",
  "./entregas/sw.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        ARQUIVOS_CACHE.map((url) =>
          cache.add(url).catch((err) => {
            console.warn("Falha ao cachear arquivo:", url, err);
          })
        )
      )
    )
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.tipo === "ATIVAR_NOVA_VERSAO") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((nomes) =>
        Promise.all(
          nomes
            .filter((nome) => nome.startsWith("portal-bigmais-dev-") && nome !== CACHE_NAME)
            .map((nome) => caches.delete(nome))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(self.registration.scope)) return;
  if (url.search) return;

  event.respondWith(
    fetch(event.request)
      .then((resposta) => {
        if (resposta && resposta.status === 200 &&
            (event.request.mode === "navigate" || /\.(html|css|js|json|svg|png|jpg|jpeg|webp|ico|woff2?)$/i.test(url.pathname))) {
          const copia = resposta.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copia))
              .catch((err) => console.warn("Falha ao atualizar cache:", err))
          );
        }
        return resposta;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(event.request)) || Response.error();
      })
  );
});
