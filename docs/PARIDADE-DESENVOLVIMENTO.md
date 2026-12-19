# Base candidata de paridade — Desenvolvimento (19/12/2026)

Esta ramificação foi preparada automaticamente a partir do commit oficial
`5738667e3bf6e0dd608a324443cf6d970f9ddd3d` (portal 7.3.4).

## O que foi sincronizado
Código frontend, módulos, testes, SQL de referência e documentação da versão oficial.
As referências públicas de Supabase, chaves publicáveis, domínios e endpoints DEV foram
alteradas exclusivamente nos ativos do site. O conjunto de fluxos deve ser testado
novamente no ambiente experimental antes da promoção.

## O que NÃO foi sincronizado
Banco de dados, dados, usuários, sessões, migrações aplicadas, funções Edge instaladas,
segredos do ambiente, configurações do GitHub Pages, filas offline dos aparelhos.
As Edge Functions do diretório `supabase/` são **referência da Produção**
e não devem ser implantadas no experimental sem revisar URLs, origem CORS,
nomes de função, privilégios e contratos RPC.

## Condições obrigatórias para ativar no endereço de desenvolvimento
1. Confirmar que PostgreSQL experimental está acessível e comparar esquema/RPC
   à Produção; instalar apenas migrações validadas, sem copiar dados reais.
2. Preparar Edge Functions experimentais compatíveis com as operações da v7.3.4,
   incluindo consulta v3 delegada e v4 Admin (ou fallback comprovado).
3. Workflow de publicação DEV v7.3.4 preparado na candidata, com isolamento de
   domínio e validação de arquivos; só será acionado após a integração aprovada.
   Workflows antigos incompatíveis com a árvore atual foram removidos da candidata.
4. Validar login, lojas 8/9, DEV/TRC, importação, Separação, Mapas, Designações,
   Coletor, Açougue, Consulta e PWA em contas e dados de homologação.
5. Conferir todos os links/QR codes; a implantação não pode apontar para
   pedidos, chaves ou domínio da Produção.
6. Apenas depois integrar esta candidata à branch publicada de desenvolvimento.

A ramificação `backup/desenvolvimento-antes-paridade-20261219` guarda a base anterior.
Nenhuma publicação ou gravação em Supabase ocorre nesta preparação.
