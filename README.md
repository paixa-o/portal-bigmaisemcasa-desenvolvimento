# Portal Bigmais em Casa — Desenvolvimento

Ambiente de desenvolvimento do portal. Referência da auditoria de 10/12/2026: versão v6.0.16, com revisões posteriores (branch de publicação `develop-v5.0.8`). O site oficial e seu banco são independentes. Nunca utilize dados reais de clientes em testes sem autorização.

## Estrutura

- `index.html`: entrada do portal administrativo.
- `global/css/`: identidade visual, componentes, layout, estilos dos módulos e impressão.
- `global/js/`: controlador do portal, configuração, validações, autenticação e utilitários.
- `solicitacoes/`: comunicação e estilos de consulta.
- `entregas/motorista/`: consulta individual de entregas.
- `horas/`: cálculo e relatório de horas.
- `producao/`: importação, gestão de produção, designações, mapas e coletor.
- `coletor/`: aplicativo de separação e fila offline.
- `supabase/`: funções de servidor e scripts SQL de produção (módulo funcional; não implica ambiente oficial).
- `docs/`: decisões, histórico e scripts de administração e migração.
- `scripts/`: ferramentas de manutenção; não são publicados no site.
- `.github/workflows/`: validação e publicação do ambiente de desenvolvimento.

## Execução local

Requer Node.js 22 para verificações JavaScript. Sirva o diretório raiz por HTTP, por exemplo `python -m http.server 8788` (se Python 3 estiver instalado), e abra `http://localhost:8788/`. O portal se comunica com o Supabase experimental, inclusive em execução local. Não altere dados reais para testar. A execução local não substitui a homologação no GitHub Pages.

## Desenvolvimento e manutenção

Use nomes descritivos em português, minúsculos e separados por hífen para arquivos novos. Não adicione números de revisão ao nome de arquivos de funcionamento; use commits e tags. Mantenha IDs, classes e contratos de servidor existentes até uma migração testada. Indentação de dois espaços, UTF-8 e fim de linha LF. Evite compactar os arquivos-fonte.

A configuração do Prettier é uma referência para novas alterações. O código legado ainda está sendo migrado. Com Node e acesso ao registro npm, instale as ferramentas usando `npm ci --ignore-scripts`; utilize `npm run format:check -- caminho/do/arquivo` ou diretamente `npx prettier --check caminho/do/arquivo`. Para formatar um arquivo específico, use `npx prettier --write caminho/do/arquivo`. Revise o diff antes de publicar, especialmente HTML e JavaScript. Não aplique formatação global sem regressão.

Execute `npm ci --ignore-scripts`, `npm test` (todos os testes cadastrados) e `npm run audit:estrutura` (inventário e candidatos CSS). O teste isolado do coletor continua disponível em `node --test coletor/offline.test.mjs`. A publicação verifica sintaxe, testes e recursos locais referenciados no HTML. Testes funcionais e visuais no portal ainda são necessários.

## Publicação

A branch `develop-v5.0.8` é a origem do site de desenvolvimento. O workflow utiliza uma lista explícita de recursos públicos. Qualquer mudança de caminho precisa ser refletida nessa lista. Não publicar SQL, documentação, segredos ou ferramentas de manutenção. Verifique o resultado do workflow antes de validar no navegador.

Não execute scripts históricos do Supabase em bloco: eles representam etapas, backups e ensaios distintos. A promoção ao ambiente oficial requer revisão, backup, autorização e homologação separada.

## Documentação

- [Organização do código](docs/organizacao-do-codigo.md): mapa de nomes antigos/novos e etapas de refatoração.
- [Cadastro unificado](docs/cadastro-unificado-lojas-permissoes.md): regras de funcionários, acessos e lojas.
- [Coletor offline](docs/producao-coletor-offline.md): contexto da fila local.
- [Histórico da revisão 8](LEIA-ME.txt): registro legado; não utilizar como instrução atual de instalação.

O controlador e o HTML já passaram por ciclos de formatação e modularização. A auditoria de 10/12/2026 identificou desvios posteriores de formatação; a normalização é preparada em branch isolada, sem alterar a lógica. O controlador central ainda concentra coordenação e fluxos legados. A reconstrução integral do banco e os testes visuais permanecem pendentes.

## Guia de transferência técnica

Consulte [guia de transferência](docs/guia-transferencia-ti.md), [rastreabilidade SQL](docs/rastreabilidade-sql-dev.md) e [auditoria de segurança](docs/auditoria-grants-dev.md). A publicação oficial permanece condicionada à homologação.
