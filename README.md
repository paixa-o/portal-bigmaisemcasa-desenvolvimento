# Portal Bigmais em Casa — Desenvolvimento

Este repositório reúne o portal de testes, com Supabase **experimental separado** do Supabase oficial. Os novos recursos devem ser construídos e homologados aqui antes de qualquer promoção.

## Estado e versões
- **Portal oficial em operação:** v7.3.4, repositório `paixa-o/portal-bigmaisemcasa`, publicado em `portalbigmaisemcasa.com.br`.
- **Desenvolvimento publicado para testes reais:** branch `develop-v5.0.8`, base v7.3.4 com Cadastro de Produtos, composição de cestas, etiquetas e melhorias de Agenda (20/12/2026).
- **Base candidata atualizada:** `sync/paridade-candidata-v734-20261219`, código v7.3.4 obtido da origem oficial `5738667e3bf6e0dd608a324443cf6d970f9ddd3d`, com adaptações de ambiente e testes.
- **Integração de recursos:** PR #7 mesclado ao DEV após testes automatizados; a PR #6 permanece como registro da preparação da paridade. A liberação para testes não implica aprovação para o portal oficial.
- **Backup da branch antiga:** `backup/desenvolvimento-antes-paridade-20261219`.

## Isolamento obrigatório
- Banco DEV: `lnvasplogizmwksncqhs`. **Nunca** apontar os arquivos públicos para a base oficial.
- Função Edge de Produção no DEV: `bigmais-producao-dev`, atualmente v30, com v3/v4 aditivas de leitura e rotas anteriores preservadas.
- Consulta pública de Separação DEV: `bigmais-consulta-separacao-dev`, v1, com RPC exclusiva, controle de limite por origem, sem chave de serviço no frontend. Página integrada à interface de desenvolvimento para testes de acesso.
- Domínio DEV: `https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento/`.
- Publicação oficial e Supabase de produção não recebem mudanças por uma atualização nesta candidata.
- Coletor e PWA mantêm identidades e armazenamento próprios; não limpar pendências offline nem copiar dados reais.

## Documentos essenciais
- [Paridade e pendências do ambiente](docs/PARIDADE-DESENVOLVIMENTO.md) — **leitura obrigatória** antes de liberar DEV.
- [Inventário de funções RPC](docs/AUDITORIA-FUNCOES-PARIDADE-20261220.md) — registra zero assinaturas ausentes, 26 definições divergentes e suas exigências de homologação, riscos e ordem de homologação.
- [Manual de utilização](docs/MANUAL-DO-USUARIO.md) — funções de negócio da versão 7.3.4; o acesso e as permissões no DEV dependem de homologação.
- [Arquitetura](docs/ARQUITETURA-E-MAPA.md) e [Catálogo de módulos](docs/CATALOGO-DE-MODULOS-E-FLUXOS.md) — explicam a referência oficial; observar as adaptações desta branch.
- [Política de documentação](docs/POLITICA-DOCUMENTACAO.md) — toda funcionalidade nova ou mudança visível exige revisão do manual.

## Testes e publicação
Execute `node --test tests/*.test.mjs` e acompanhe `.github/workflows/validar-paridade-dev-v734.yml`. O workflow `publicar-desenvolvimento-v734.yml` valida a montagem e publica GitHub Pages quando o commit entra em `develop-v5.0.8`; em branches candidatas, apenas valida sem publicar.

As **21 migrações de paridade** executadas no Supabase experimental estão registradas em `supabase/desenvolvimento/` (status, colunas, consultas v3/v4, quatro tabelas privadas, consulta pública, imutabilidade de designações, agrupamento PEDIDO, auxiliares de leitura, captura/proteção de snapshots, encerramento, contratos internos restritos, proteção de reservas/retiradas, cancelamento interno em sombra e contratos de complementação ainda sem acesso público, Coletor e Açougue em sombra, contexto de status elegíveis e modo PEDIDO na RPC pública). As outras SQLs e Edge Functions copiadas da produção são **arquivos de referência, não instrução para aplicar em lote**. Para cada mudança, conferir o banco vivo, o escopo por loja, os grants e o plano de reversão.

**Regra principal:** desenvolver e validar somente no DEV, com os dados reais já existentes no banco experimental, sem criar massa fictícia, e promover ao oficial somente mudanças específicas após aprovação. Não editar nem sincronizar dados da produção nesta fase.

## Marco de prontidão para desenvolver novas funções
A interface 7.3.4, o esquema e as assinaturas de RPC estão preparados para uso como **ambiente de desenvolvimento isolado**, sem promoção ao portal oficial. Há 26 definições de função ainda distintas e vários testes operacionais em dispositivo a cumprir **antes da promoção de qualquer nova funcionalidade à produção**. O Açougue independente v740 permanece desligado. Nenhum dado pessoal/comercial será copiado do oficial, e o backup do DEV anterior está em `backup/desenvolvimento-antes-paridade-20261219`. Os detalhes, restrições e passos de homologação estão no documento de paridade.
