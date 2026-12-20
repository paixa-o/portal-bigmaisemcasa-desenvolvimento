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

---

## Evolução validada em 19/12/2026 — banco DEV + Edge

### Migrações aplicadas SOMENTE no Supabase experimental
- `paridade_v734_status_elegiveis_dev_20261219`: tabela privada `bigmais_exp.producao_elegibilidade_v1` com status de configuração conhecidos e função privada `producao_status_elegiveis_v1`. RLS ativa, sem EXECUTE direto para `anon`, `authenticated` ou `service_role` na função interna; leitura somente via contexto autorizado do backend.
- `paridade_v734_colunas_operacionais_dev_20261219`: colunas aditivas de modo de separação, origem dos itens, registro de encerramento, reserva e expiração de sugestões; sem mudança de dados históricos. A migração oficial v7.2.3 classifica designações anteriores ao modo por pedido como `DEPARTAMENTO`.
- `paridade_v734_rpc_operacional_v3_v4_sombra_dev_20261219`: consultas v3 delegada e v4 administrativa copiadas de suas definições oficiais e instaladas em modo sombra. Suas definições `md5(pg_get_functiondef)` coincidem com a Produção: v3 `be2f8c403c3ea9d2dd5b5b25f37c7576` e v4 `c63c7264cd59ffa37b4df9e66e78aa7a`; `anon` e `authenticated` sem permissão; `service_role` autorizado. Ambas rejeitaram sessões inexistentes.

**Integridade após DDL:** 13 designações e 116 itens existentes no DEV foram preservados. Não houve cópia de pedidos, colaboradores, clientes ou credenciais entre bancos. Nenhum trigger v7.4.0 foi ativado.

### Edge Function de desenvolvimento
- Função `bigmais-producao-dev` atualizada da versão 29 para **30**.
- As rotas `consulta_operacional_v3` e `consulta_admin_operacional_v4` foram adicionadas ao handler anterior, sem substituir as rotas legadas de mutação, coletor ou açougue.
- Publicação somente no projeto DEV `lnvasplogizmwksncqhs`, com `verify_jwt=true`, URLs do projeto experimental e autorização dupla no endpoint e na RPC.
- `get_edge_function` confirmou conteúdo idêntico à fonte versionada nesta candidata. Testes de contrato mocked em `tests/producao-edge-v3-v4-dev.test.mjs` cobrem períodos autorizados, formato de payload, escopo do RPC chamado e falhas.
- As rotas novas **não constituem homologação em sessão real autorizada** e não estão conectadas ao portal DEV publicado.

### Pendências verificadas (não promover esta candidata ainda)
| Categoria | Pendência |
|---|---|
| Banco | As quatro tabelas passaram a existir no DEV, sem dados importados e com RLS; seus gatilhos de proteção da 7.4.0 e os fluxos de escrita ainda precisam de homologação. Configuração nova do açougue começa **desativada** no DEV, intencionalmente diferente da oficial. |
| Funções | Inventário atualizado mostra **35 funções oficiais ainda ausentes** (todas internas) e **30 definições divergentes**, algumas intencionais de DEV. Não substituir em massa; avaliar dependências e permissões. |
| Consulta pública | RPC pública restrita a `service_role`, funções privadas de consulta e rate-limit implantados; função Edge **bigmais-consulta-separacao-dev v1** implantada e confirmada. Falta teste positivo com pedido do dia, pois o DEV tinha 0 pedidos para hoje, e validação no navegador após publicar a candidata. |
| Edge e autorização | Demais funções Edge ainda não estão integralmente equivalentes; não reutilizar segredos, origens ou permissões do oficial. |
| Fluxo imutável v740 | Preservar as designações anteriores e não ativar gatilhos nem substituições de escrita em bloco. Precisam de ensaios transacionais com cancelamento/edição do pedido e fila offline. |
| Homologação funcional | Testar contas fictícias Admin, loja 8, loja 9, multiloja e dispositivos; separação, designações, açougue, importação, consulta simplificada, DEV/TRC, mapas e impressão. |
| Publicação | `develop-v5.0.8` permanece na linha anterior; este PR está em rascunho e não deve ser mesclado até as verificações acima. |

### Fontes de auditoria e testes
Scripts versionados em `supabase/desenvolvimento/`; handler de fato instalado em `supabase/functions/bigmais-producao-dev/`; testes em `tests/producao-edge-v3-v4-dev.test.mjs`, `tests/dev-ambiente-paridade.test.mjs` e demais testes 7.3.4. Alterações no banco nunca ocorreram no projeto `vhjmucuhtgljqskxuhim`.

**Importante:** paridade de arquivos e de contratos de leitura não significa paridade operacional do banco. A origem `paixa-o/portal-bigmaisemcasa` continua sendo a referência oficial, mas o desenvolvimento mantém serviços, dados, domínios, sessões e permissões independentes.


### Avanço adicional (19/12/2026, UTC 20/12) — estruturas e consulta livre

**Migrações adicionais aplicadas exclusivamente no Supabase DEV:**
- `paridade_v734_tabelas_snapshot_reservas_dev_20261219`: quatro tabelas `producao_acougue_config_v1`, `producao_designacao_pedidos_retirados_v740`, `producao_designacao_snapshot_v1`, `producao_reservas_complemento_v740`. As 22 restrições e 6 índices esperados foram conferidos no catálogo. Todas com RLS ativa, sem grants de consulta direta para `anon`, `authenticated` ou `service_role`.
- A configuração de açougue no DEV tem `ativo=false` (não ligar a nova rotina sem testes). Todas as tabelas de designação/snapshot/reserva recém-criadas estão **vazias** e deliberadamente **sem gatilhos de escrita da 7.4.0**. Histórico de 13 designações/116 itens permaneceu intacto.
- `paridade_v734_consulta_separacao_rpcs_dev_20261219`: tabela privada `bigmais_consulta_privada.separacao_limites_v1` e quatro funções de consulta/delegação, copiadas da referência oficial. A função pública só pode ser executada por `service_role`; demais funções privadas têm privilégios mínimos. Teste de sessão/role de serviço retornou `nao_encontrado` corretamente para número sintético, sem publicar dados. Teste de consulta dos itens de uma designação legada retornou dados estruturados sem nenhuma escrita.

**Edge Function pública do DEV:** `bigmais-consulta-separacao-dev`, versão **1**, `verify_jwt=false` porque a consulta livre por número de pedido é intencionalmente pública. Impõe CORS da origem DEV, limite de payload, hash de origem e verificação exata da URL experimental; a RPC controla taxas por minuto. Nenhum segredo no frontend. O handler instalado foi conferido como idêntico ao repositório.

**Interface candidata:** `consulta-separacao/consulta.js` aponta exclusivamente para a função `-dev`, com cache atualizado no HTML. A página publicada atualmente não foi alterada. A CI concluiu com sucesso os testes de contrato e isolamento e o preparo do pacote, sem deploy do portal.

**Limitações que permanecem:**
- O banco experimental tinha 1.164 pedidos históricos, mas **zero pedidos com data prevista de hoje**, impedindo um teste público positivo sem criar dados artificiais. Foi validada a montagem de itens de um pedido histórico em leitura; não significa homologação do fluxo de hoje no navegador.
- 35 funções internas ainda faltam e 30 funções diferem da definição oficial; acougue e regras de envio/cancelamento/complemento exigem revisão individual. Ativar gatilhos da v7.4.0 ou substituir rotas de escrita sem essa revisão é proibido.
- O linter de segurança do Supabase DEV ainda aponta verificações sobre `SECURITY DEFINER` e proteção de senhas. É preciso revisar os achados com contexto e escopo antes de promoção; o resultado do linter não deve ser interpretado como homologação de segurança completa.
