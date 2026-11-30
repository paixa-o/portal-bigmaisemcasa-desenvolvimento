# Arquitetura

## Camadas

- Interface estática: HTML, CSS e JavaScript, publicados pelo GitHub Pages.
- Recursos compartilhados: `global/assets/` (imagens e ícones), `global/css/` (variáveis, base, layout, componentes, PWA) e `global/js/` (configuração, API, autenticação, sessão, permissões, máscaras, validações, formatadores e atualização).
- Integração: chamadas `fetch` ao Apps Script; parte delas já passa por `global/js/api.js`. O código do servidor não está no repositório analisado.

## Onde modificar

| Necessidade | Local |
|---|---|
| Identidade visual | `global/css/variaveis.css` |
| Botões e componentes reutilizáveis | `global/css/componentes.css` |
| Login / início | `index.html`, `login/`; `home.html`, `home/` |
| Usuários e perfis | `admin/`, `global/js/auth.js`, `global/js/permissoes.js` |
| Controle de horas | `horas/` |
| Entregas e comissões | `entregas/js/`, `entregas/entregas.js` |
| Consulta do motorista | `entregas/motorista/` |
| Solicitações e indicadores | `solicitacoes/js/` e `solicitacoes/index.html` |
| Estorno | `solicitacoes/estorno/` |
| Devolução/troca | `solicitacoes/devolucao/` |
| Canhotos | `solicitacoes/js/impressao.js`, `solicitacoes/impressao.css` |
| PWA | `sw.js`, `global/js/pwa.js`, `global/css/pwa.css`, manifestos |
| Módulo futuro de produção | `producao/` |

Scripts clássicos dependem da ordem de carregamento nos HTML. Não reorganize a ordem nem converta para módulos ES sem revisar dependências e eventos inline. O `solicitacoes/painel.js` é mantido como arquivo de entrada/compatibilidade; sua lógica está nos arquivos `solicitacoes/js/`.

## PWA

O Service Worker principal usa uma lista explícita de recursos estáticos e um cache `portal-bigmais-dev-vX.Y.Z`. O motorista possui manifesto individual. `entregas/manifest.json` e `entregas/sw.js` são mantidos por compatibilidade/migração de instalações anteriores. Requisições externas à API não entram no Cache Storage por meio do SW. O armazenamento local de dados existente nos módulos não foi removido.

Ao adicionar uma página ou recurso estático necessário offline, revise a lista `ARQUIVOS_CACHE` em `sw.js` e incremente a versão. Não inclua respostas da API nem arquivos privados na lista.
