const CACHE_NAME = "portal-bigmais-dev-v4.3.17";
const ARQUIVOS_CACHE = [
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
  "./global/css/painel-dev.css",
  "./global/css/pwa.css",
  "./home/estilo.css",
  "./login/estilo.css",
  "./solicitacoes/estorno/estilo.css",
  "./solicitacoes/impressao.css",
  "./solicitacoes/painel.css",
  "./global/assets/icon-192.png",
  "./global/assets/icon-512.png",
  "./global/js/config.js",
  "./global/js/auth.js",
  "./global/js/auth-dev.js",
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
  "./solicitacoes/consulta-dev.js",
  "./solicitacoes/comunicacoes-dev.js",
  "./solicitacoes/consulta-dev.css",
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
  "./entregas/cadastro-dev.js",
  "./entregas/lancamentos-dev.html",
  "./entregas/lancamentos-dev.js",
  "./entregas/relatorios-dev.js",
  "./entregas/relatorios-dev.css",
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
  "./entregas/motorista/manifest.json"
];

const ESCOPO_PORTAL = new URL(self.registration.scope);
const RECURSOS_PUBLICOS = new Map();
for (const arquivo of ARQUIVOS_CACHE) {
  const url = new URL(arquivo, ESCOPO_PORTAL).href;
  RECURSOS_PUBLICOS.set(url, url);
  if (url.endsWith("/index.html")) {
    RECURSOS_PUBLICOS.set(url.slice(0, -"index.html".length), url);
  }
}

self.addEventListener("install", (event) => {
  // Uma instalação só é concluída se todos os recursos essenciais existirem.
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(ARQUIVOS_CACHE.map((arquivo) =>
        new Request(new URL(arquivo, ESCOPO_PORTAL), { cache: "reload" })
      ))
    )
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.tipo === "ATIVAR_NOVA_VERSAO") {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes
      .filter((nome) => /^portal-bigmais-dev-v\d+\.\d+\.\d+$/.test(nome) && nome !== CACHE_NAME)
      .map((nome) => caches.delete(nome)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== ESCOPO_PORTAL.origin || !url.href.startsWith(ESCOPO_PORTAL.href)) return;

  // Parâmetros de formulários não entram no cache. Somente o HTML estático
  // conhecido pode ser servido para uma navegação com parâmetros (ex.: ?dev=...).
  if (url.search && event.request.mode !== "navigate") return;
  url.search = "";
  url.hash = "";
  const recurso = RECURSOS_PUBLICOS.get(url.href);
  if (!recurso) return;
  if (event.request.mode === "navigate" && !recurso.endsWith(".html")) return;

  // Mantém HTML, CSS e JS da mesma versão até a atualização ser aceita.
  // Não grava respostas em tempo de execução (API, consultas ou dados pessoais).
  event.respondWith((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      const resposta = await cache.match(recurso);
      if (resposta) return resposta;
    } catch (erro) {
      console.warn("Falha ao consultar cache do portal:", erro);
    }
    return fetch(event.request);
  })());
});
