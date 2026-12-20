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
A preparação inicial não publicou o portal. **As migrações documentadas nas seções seguintes foram aplicadas somente ao Supabase experimental; nenhuma ao oficial.**

---

## Evolução validada em 19/12/2026 — banco DEV + Edge

### Migrações aplicadas SOMENTE no Supabase experimental
- `paridade_v734_status_elegiveis_dev_20261219`: tabela privada `bigmais_exp.producao_elegibilidade_v1` com status de configuração conhecidos e função privada `producao_status_elegiveis_v1`. RLS ativa, sem EXECUTE direto para `anon`, `authenticated` ou `service_role` na função interna; leitura somente via contexto autorizado do backend.
- `paridade_v734_colunas_operacionais_dev_20261219`: colunas aditivas de modo de separação, origem dos itens, registro de encerramento, reserva e expiração de sugestões; sem mudança de dados históricos. A migração oficial v7.2.3 classifica designações anteriores ao modo por pedido como `DEPARTAMENTO`.
- `paridade_v734_rpc_operacional_v3_v4_sombra_dev_20261219`: consultas v3 delegada e v4 administrativa copiadas de suas definições oficiais e instaladas em modo sombra. Suas definições `md5(pg_get_functiondef)` coincidem com a Produção: v3 `be2f8c403c3ea9d2dd5b5b25f37c7576` e v4 `c63c7264cd59ffa37b4df9e66e78aa7a`; `anon` e `authenticated` sem permissão; `service_role` autorizado. Ambas rejeitaram sessões inexistentes.

**Integridade da primeira fase:** 13 designações e 116 itens existentes no DEV foram preservados. Não houve cópia de pedidos, colaboradores, clientes ou credenciais entre bancos. Os três gatilhos de proteção v740 foram ativados somente em fase posterior, com os testes descritos ao final.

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
| Funções | **Etapa estrutural concluída:** zero assinaturas oficiais ausentes; **26 definições divergentes** com diferenças experimentais intencionais e outras pendentes de homologação. Não substituir em massa. |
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
- **Na auditoria anterior**, 35 funções internas faltavam e 30 eram divergentes; **naquela fase o inventário era de 24 ausentes e 28 divergentes**; o inventário evoluiu posteriormente para **7 ausentes e 28 divergentes**, após as migrações seguras de 20/12/2026; acougue e regras de envio/cancelamento/complemento exigem revisão individual. Ativar gatilhos da v7.4.0 ou substituir rotas de escrita sem essa revisão é proibido.
- O linter de segurança do Supabase DEV ainda aponta verificações sobre `SECURITY DEFINER` e proteção de senhas. É preciso revisar os achados com contexto e escopo antes de promoção; o resultado do linter não deve ser interpretado como homologação de segurança completa.

### Atualização de 20/12/2026 — imutabilidade, modos e auxiliares de leitura

**Correções realizadas exclusivamente no banco experimental:**

- `paridade_v734_congelar_designacao_origem_dev_20261220`: a função do gatilho `producao_reconciliar_origem_v1`, antes responsável por modificar designações quando o item comercial mudava, passou a ser idêntica à produção (`RETURN NEW`, sem update). O gatilho permanece habilitado; itens e pedidos já registrados não foram reescritos.
- `paridade_v734_projetar_envios_v731_sombra_dev_20261220`: instalou a função de consulta `STABLE` `producao_projetar_envios_v731`, para leitura de snapshots quando existentes. Sem grants públicos ou gravação.
- `paridade_v734_grupo_modo_pedido_dev_20261220`: alinhou `producao_fixar_grupo_designacao_v1` à função oficial e mudou o gatilho de `AFTER INSERT` para `BEFORE INSERT`. Um ensaio transacional com **duas rotas na mesma designação por PEDIDO** e outro no modo **DEPARTAMENTO** passaram, ambos com `ROLLBACK`. Mantém o grupo único tradicional e a origem individual do modo PEDIDO.
- `paridade_v734_10_auxiliares_v740_sombra_dev_20261220`: acrescentou **dez auxiliares de leitura STABLE** do fluxo 7.4.0 no projeto DEV, sem rotas de escrita, sem ativar gatilhos e sem conceder execução direta a `anon`, `authenticated` ou `service_role`. Referências e definições foram comparadas com a fonte oficial.

**Verificações:** as duas definições de gatilho alteradas têm hashes iguais aos oficiais; o modo PEDIDO funcionou com rotas distintas nos ensaios com rollback; registros do DEV continuam com 13 designações, 116 itens e nenhum snapshot importado. O esquema `bigmais_exp` não tem colunas oficiais ausentes nem diferenças de tipo nas colunas compartilhadas.

**Inventário daquela etapa:** 310 funções no oficial, 296 no DEV, 16 ausentes (todas VOLATILE) e 28 definições distintas. **O inventário atual, após as migrações posteriores, está ao final deste documento.** As funções restantes incluem escrita, captura/proteção de snapshots, alterações de sugestões, cancelamentos e complementos e devem ser revisadas individualmente — **não implantar em massa**.

Leia o documento [Auditoria de funções e priorização](AUDITORIA-FUNCOES-PARIDADE-20261220.md), que identifica cada função e a ordem recomendada.

**Bloqueios preservados:** falta homologar contratos públicos de mutação/designação/coletor/açougue, operações de retirada/cancelamento/reserva, escopo de lojas, dispositivos e fila offline. A captura e as proteções dos novos snapshots já estão instaladas. Este PR continua em rascunho; o site DEV publicado e o portal oficial permanecem inalterados.

### Atualização de 20/12/2026 — novos envios selados e contratos de escrita internos

**Quatro migrações adicionais, exclusivas do Supabase DEV:**
- `paridade_v734_captura_snapshot_imutavel_dev_20261220`: cria as funções e gatilhos que capturam snapshots no INSERT do item e bloqueiam UPDATE/DELETE do snapshot. Antes da instalação, um teste com designação sintética criou e protegeu a cópia, dentro de transação com ROLLBACK.
- `paridade_v734_proteger_envios_selados_dev_20261220`: cria três funções e gatilhos de proteção v740 para cabeçalho, item e grupo das designações com snapshot. O ensaio com ROLLBACK verificou bloqueio de mudança de rota/quantidade/grupo/exclusão, operações de execução válidas e impossibilidade de reabrir designação cancelada.
- `paridade_v734_fixar_encerramento_dev_20261220`: captura um registro operacional de encerramento ao finalizar uma designação, sem editar o snapshot anterior. Teste sintético passou e foi revertido.
- `paridade_v734_designar_pedido_elegibilidade_interno_dev_20261220`: instala os contratos internos `producao_designar_pedidos_v1` e `producao_elegibilidade_admin_v1`. São funções VOLATILE mas não ficam diretamente executáveis por `anon`, `authenticated` ou `service_role`; testes com sessões/usuários inexistentes retornaram recusa antes de qualquer escrita. **Não significa homologação de operações positivas por usuários reais.**

**Teste integrado adicional:** modo PEDIDO reuniu itens de duas rotas da mesma loja, cada um com snapshot de origem próprio. Alterar a quantidade do pedido na base comercial não modificou o snapshot nem a quantidade designada. O teste inteiro foi revertido (ROLLBACK).

**Estado posterior:** 13 designações e 116 itens legados continuam presentes; snapshot retroativo = 0; seis gatilhos novos de captura/proteção/encerramento estão ativos no DEV. Naquele momento, haviam sido aplicadas **13 migrações de paridade** desde o início desta candidata. O oficial permanece intocado.

**Segurança de ambiente:** `producao_exigir_designacao_v2` continua propositalmente diferente da função oficial, porque o DEV adiciona restrição à massa fictícia autorizada quando o piloto real está inativo. Não substituir esse corpo por uma cópia da Produção.

**Pendências para homologação operacional:** revisar **26 definições divergentes**, com foco em cancelamento de pedidos, reservas/complementos, RPCs públicas de mutação, Coletor, Açougue, isolamento das lojas 8/9, contas de homologação, aplicativo offline e publicação do DEV. Os cenários de teste reversíveis não substituem teste do navegador com usuários autorizados.

### Atualização de 20/12/2026 — retirada de pedidos e reservas de complemento

- `paridade_v734_protecao_reserva_retirada_dev_20261220`: a tabela de registros de pedidos retirados agora proíbe exclusões/alterações posteriores, e reservas de complemento não aceitam alterações de quantidade ou eliminação. A primeira liberação com usuário/motivo/data pode ser auditada; uma segunda alteração não pode ser feita.
- Testes dentro de transações com `ROLLBACK` validaram negativa de edição/deleção, uma liberação legítima e a imutabilidade subsequente. Nenhuma reserva, retirada ou designação de teste foi mantida.
- `paridade_v734_cancelamento_interno_sombra_dev_20261220`: as rotinas de retirada de pedido cancelado e gestão de cancelamento foram instaladas com as mesmas definições da Produção, mas **somente como contratos internos**; sem `EXECUTE` direto e sem rota HTTP nova. Negativas para identidades/sessões inválidas testadas depois de aplicar. Positivas por perfis autorizados **ainda faltam**.
- Conferidos gatilhos oficiais: alguns bloqueios v740 de cancelamento, alternativa duplicada e reserva de complemento estão deliberadamente `DISABLED` na Produção, razão pela qual **não foram habilitados em bloco** no DEV. A rotina de proteção da reserva e do registro retirado está ativa nos dois ambientes.
- Inventário atualizado (três schemas de negócio): 310 funções oficiais, 299 no DEV, **13 ausentes e 28 divergentes**. Restam principalmente funções de complemento, coletor e açougue e a avaliação das diferenças públicas de autorização.
- Estado dos dados de desenvolvimento: 13 designações antigas, 116 itens e nenhuma cópia retroativa de snapshots. O portal oficial e o desenvolvimento já publicado não sofreram alterações.

**Não liberar a PR #6 ainda:** finalizar homologação de criação/cancelamento com perfil autorizado e massa fictícia, consumo/liberação de reservas, integrações Coletor/Açougue, acesso por loja e testes nos dispositivos.

### Atualização adicional de 20/12/2026 — ciclo de complementação isolado

**Total confirmado agora: 17 migrações de paridade no DEV**, sem deploy da interface.

- `paridade_v734_impedir_liberacao_consumida_dev_20261220`: reproduz o bloqueio oficial de liberação de reserva já consumida sem encerramento físico inequívoco. Testes SQL reversíveis demonstraram liberação válida de reserva não consumida e bloqueio de reserva vinculada a complemento sem encerramento. Respeitadas as constraints de `saldo_anterior` e `alvo_origem`.
- `paridade_v734_ciclo_complemento_interno_sombra_dev_20261220`: cinco funções internas de reserva, consumo, liberação, conferência e gestão de complemento, sem `EXECUTE` direto para `anon`, `authenticated` ou `service_role` e sem rota de mutação pública.
- Testes negativos com identidades/sessões fictícias passaram para as cinco funções. Uma tentativa de duas reservas ativas para o mesmo item foi bloqueada pelo índice único, também em transação revertida.
- **As rotinas ainda não foram executadas positivamente com perfil autorizado**, nem conectadas à API pública. Não confundir a paridade estrutural com liberação operacional.
- Os gatilhos `producao_bloquear_alternativa_duplicada_v740`, `producao_bloquear_envio_reservado_v740` e `producao_conferir_cancelamento_item_v740`, DESATIVADOS no banco oficial, não foram ativados no DEV.
- Dados preservados: **13 designações, 116 itens, zero snapshots retroativos, zero reservas ou retiradas persistentes** decorrentes dos ensaios. Nenhum dado comercial foi copiado da produção.

**Inventário mais recente:** 310 funções na origem oficial e 305 no DEV; **7 ausentes**, todas VOLATILE (Coletor, Açougue e guardas não ativados), e **28 definições divergentes**, incluindo diferenças intencionais da massa fictícia DEV. Ver `docs/AUDITORIA-FUNCOES-PARIDADE-20261220.md`.

**Bloqueios para publicação:** comparar os contratos públicos de escrita, autenticação e escopo multiloja, validar Coletor e fila offline, Açougue/sugestões e o ciclo completo de complementação com usuário de teste autorizado. A candidata permanece na PR #6 em rascunho; não mesclar a branch publicada nem alterar o oficial.

### Situação de fechamento da paridade estrutural — 20/12/2026

**Objetivo desta candidata:** usar no desenvolvimento o mesmo frontend funcional 7.3.4, com APIs e estrutura correspondente às do oficial, mas isolamento completo de base, autenticação, URLs e dados. A publicação do DEV é diferente de promover qualquer alteração ao portal oficial.

**21 migrações de paridade aplicadas somente ao Supabase experimental**; nenhuma alteração no Supabase oficial. A atualização foi validada em transações SQL reversíveis e testes de regressão da branch candidata.

- As sete funções internas faltantes foram instaladas no DEV e quatro gatilhos deliberadamente desativados no oficial permaneceram desativados; a configuração da nova operação do Açougue está `ativo=false`. A rotina automática de expiração não foi agendada, pois o banco experimental não tem `pg_cron`.
- As RPCs de contexto `v1/v2` agora devolvem `status_elegiveis`. As rotinas `producao_designar_rascunho_v1/v2` respeitam os status configurados e excluem itens comerciais já incluídos, sem alterar os filtros específicos de massa fictícia DEV.
- A função pública `bigmais_exp_producao_mutacao_v2` aceita `modo_separacao=PEDIDO` e encaminha ao contrato protegido por pedido. `DEPARTAMENTO` preserva o caminho anterior.
- A Edge Function `bigmais-producao-dev` **v31**, com `verify_jwt=true`, recebeu o normalizador de CSV atualizado para os status elegíveis configuráveis. Os arquivos implantados correspondem ao conteúdo versionado.
- Testes positivos por sessão real de homologação confirmaram escopo do Admin (8 e 9), Atendimento loja 9, atendimento temporariamente loja 8 e multiloja 8+9, com todas as mudanças de perfil revertidas no final. Leituras do painel e consultas de Produção/Coletor legado também retornaram a estrutura esperada.
- Dados preservados: **13 designações e 116 itens** no banco DEV, zero snapshots históricos retroativos e zero reservas/retiradas de testes deixadas gravadas.
- **Inventário atual:** 310 funções oficiais em `public`, `bigmais_exp` e `bigmais_consulta_privada`; 312 no DEV; **0 assinaturas oficiais faltando, 26 definições diferentes** e duas funções próprias do desenvolvimento. As diferenças foram classificadas por risco em `docs/AUDITORIA-FUNCOES-PARIDADE-20261220.md`.

**Ainda não equivale a aprovação operacional de todos os aplicativos:** as 26 diferenças podem afetar integrações legadas, o novo açougue é propositalmente desligado, não houve ciclo completo positivo de complementos/cancelamentos por perfil autorizado nem ensaio físico offline/PWA em dispositivos, e não existe colaborador persistente de homologação dedicado à loja 8. As funções Edge de login, recuperação, primeiro acesso e comprovantes têm diferenças de ambiente e operação que devem ser preservadas/auditadas antes de qualquer promoção de novas funções.

**Publicação:** após sucesso da CI de regressão e pacote da candidata, esta branch pode ser integrada **somente à branch de desenvolvimento** `develop-v5.0.8`, preservando o backup `backup/desenvolvimento-antes-paridade-20261219`. Não habilitar os quatro gatilhos opcionais nem executar os contratos de gravação v740 até a homologação funcional. O domínio e a base do portal oficial permanecem intocados.
