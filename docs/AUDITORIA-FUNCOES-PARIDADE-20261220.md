# Auditoria de paridade das funções RPC — 20/12/2026

**Ambiente de origem:** portal oficial 7.3.4 (somente leitura para esta auditoria).
**Destino:** Supabase experimental `lnvasplogizmwksncqhs`, base candidata da PR #6.
**Método:** funções comparadas por esquema, nome, assinatura e `md5(pg_get_functiondef)`, abrangendo `public`, `bigmais_exp` e `bigmais_consulta_privada`. Hashes diferentes indicam definições diferentes, **não provam erro** nem obrigam a copiar a produção.
**Não foram copiados registros comerciais, usuários nem designações entre ambientes.**

## Resultado atual

| Indicador | Total |
|---|---:|
| Funções no banco oficial (escopo auditado) | 310 |
| Funções no banco experimental (mesmo escopo) | 305 |
| Assinaturas oficiais ausentes no DEV | **7** |
| Assinaturas compartilhadas com definição diferente | **28** |
| Funções de leitura auxiliares 7.4.0 adicionadas sem EXECUTE externo | 10 |
| Contratos de leitura v3/v4 equivalentes | 2 |
| Definições de gatilho alinhadas: reconciliação e grupo por pedido | 2 |
| Colunas da `bigmais_exp` presentes no oficial e ausentes no DEV | 0 |
| Tipos divergentes nas colunas correspondentes | 0 |

**Atenção:** as 7 funções ausentes são VOLATILE. Seis pertencem à família v7.4.0. Restam Coletor, Açougue e funções associadas a gatilhos explicitamente DESATIVADOS na referência oficial. Não instalar ou ativar em lote.

## Mudanças realizadas, validadas e limitadas ao Supabase DEV

1. `producao_reconciliar_origem_v1` foi igualada à implementação oficial: o trigger em `pedidos_itens` continua ativo, porém retorna `NEW` sem alterar designações já existentes.
2. `producao_projetar_envios_v731` foi adicionada em sombra, `STABLE`, para preservar a projeção baseada em snapshot quando houver dados novos. Sem grants diretos.
3. `producao_fixar_grupo_designacao_v1` foi igualada à produção e convertida de `AFTER INSERT` para `BEFORE INSERT`: `PEDIDO` preserva as rotas e os grupos individuais; `DEPARTAMENTO` mantém o grupo único.
4. Foram realizados testes transacionais **com ROLLBACK** para itens de diferentes rotas numa mesma designação e para o modo tradicional; nenhum registro de teste foi confirmado no banco.
5. Dez funções auxiliares `STABLE` da 7.4.0 foram instaladas em sombra, sem disponibilizar rotas de mutação, sem gatilhos novos e com `REVOKE` para `anon`, `authenticated` e `service_role`.
6. Após os ajustes, as designações legadas presentes no DEV continuam preservadas. O ambiente oficial não recebeu alteração.
7. Captura de snapshots e imutabilidade: `producao_capturar_snapshot_v1` e `producao_proteger_snapshot_v1` foram ativadas para NOVOS envios, com teste de captura e bloqueio de UPDATE/DELETE e sem backfill.
8. Três proteções v740 de cabeçalho, item e grupo foram ativadas individualmente após testes reversíveis de alteração proibida, execução permitida, cancelamento e reabertura recusada.
9. Registro separado do encerramento: `producao_fixar_encerramento_v1` foi ativada; um envio sintético confirmou que o encerramento não altera a cópia original.
10. `producao_designar_pedidos_v1` e `producao_elegibilidade_admin_v1` estão instaladas como contratos internos com EXECUTE direto revogado. Sessões inválidas foram recusadas, mas a autorização positiva ainda requer homologação por perfil.
11. Prova integrada: dois itens de rotas diferentes foram capturados em snapshots independentes. Mudança posterior no pedido comercial não mudou quantidades designadas ou a cópia do envio. Ensaio concluído com ROLLBACK.

## Funções ausentes — exigem revisão por responsabilidade

| Função/assinatura | Volatilidade | Decisão |
|---|---|---|
| `bigmais_exp.acougue_expirar_aguardando_v731()` | VOLATILE | Agendamento do Açougue; só instalar depois da revisão da rotina executora |
| `bigmais_exp.producao_acougue_operar_v740(p_ator uuid, p_sessao uuid, p_operacao text, p_dados jsonb)` | VOLATILE | Açougue: validar preparo, sessões e estados de envio |
| `bigmais_exp.producao_acougue_sugestoes_operar_v740(p_ator uuid, p_sessao uuid, p_operacao text, p_dados jsonb, p_canal text)` | VOLATILE | Açougue: sugestões/estoque; risco de duplicidade |
| `bigmais_exp.producao_bloquear_alternativa_duplicada_v740()` | VOLATILE | Gatilho DESATIVADO no oficial; não ativar sem decisão explícita |
| `bigmais_exp.producao_bloquear_envio_reservado_v740()` | VOLATILE | Gatilhos DESATIVADOS no oficial; inspecionar contrato antes de instalar |
| `bigmais_exp.producao_coletor_operar_v740(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)` | VOLATILE | Coletor: autenticação, fila offline e compatibilidade legada |
| `bigmais_exp.producao_conferir_cancelamento_item_v740()` | VOLATILE | Constraint trigger DESATIVADO no oficial; manter sem ativação |

As funções do complemento estão instaladas **em sombra**, sem rota pública nem permissão de execução direta. A existência de uma função na base não significa liberação do fluxo ao usuário.

## Funções com definição divergente — não substituir em massa

| Função/assinatura | Volatilidade | Prioridade de análise |
|---|---|---|
| `bigmais_consulta_privada.consultar(p_codigo text, p_origem text)` | VOLATILE (pode gravar) | Verificar impacto funcional |
| `bigmais_exp.acougue_avulsas_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb, p_canal text)` | VOLATILE (pode gravar) | Alta — fluxo operacional |
| `bigmais_exp.acougue_historico_v1(p_auth_id uuid, p_session_id uuid, p_dados jsonb)` | STABLE (consulta) | Alta — fluxo operacional |
| `bigmais_exp.importar_pedidos_lote_v1(p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_ator text, p_lote jsonb)` | VOLATILE (pode gravar) | Verificar impacto funcional |
| `bigmais_exp.posvenda_validar_loja_pedido_v1(p_loja text, p_pedido text)` | STABLE (consulta) | Verificar impacto funcional |
| `bigmais_exp.producao_designar_rascunho_v1(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid)` | VOLATILE (pode gravar) | Alta — fluxo operacional |
| `bigmais_exp.producao_designar_rascunho_v2(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid)` | VOLATILE (pode gravar) | Alta — fluxo operacional |
| `bigmais_exp.producao_exigir_designacao_v2(a bigmais_exp.acessos_auth_exp, p_designacao bigint, p_item bigint)` | STABLE (consulta) | Alta — fluxo operacional |
| `bigmais_exp.producao_itens_internos_v2(v_acesso bigmais_exp.acessos_auth_exp)` | STABLE (consulta) | Verificar impacto funcional |
| `bigmais_exp.producao_lote_piloto_v1(r jsonb, loja text)` | IMMUTABLE | Verificar impacto funcional |
| `bigmais_exp.producao_painel_preparo_v1(p_id bigint)` | STABLE (consulta) | Verificar impacto funcional |
| `public.bigmais_exp_acougue_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb, p_canal text)` | VOLATILE (pode gravar) | Alta — fluxo operacional |
| `public.bigmais_exp_minhas_ficticias5(p_nome text, p_chapa text, p_sessao text, p_inicio date, p_fim date, p_limite integer, p_cursor_data date, p_cursor_id text)` | VOLATILE (pode gravar) | Verificar impacto funcional |
| `public.bigmais_exp_posvenda_buscar_pedido_v1(p_loja text, p_pedido text)` | STABLE (consulta) | Verificar impacto funcional |
| `public.bigmais_exp_producao_coletor_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)` | VOLATILE (pode gravar) | Alta — fluxo operacional |
| `public.bigmais_exp_producao_consulta_v2(p_auth_id uuid, p_session_id uuid, p_area text)` | STABLE (consulta) | Verificar impacto funcional |
| `public.bigmais_exp_producao_contexto_v1()` | STABLE (consulta) | Verificar impacto funcional |
| `public.bigmais_exp_producao_contexto_v2(p_auth_id uuid, p_session_id uuid, p_area text)` | STABLE (consulta) | Verificar impacto funcional |
| `public.bigmais_exp_producao_departamentos_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)` | VOLATILE (pode gravar) | Verificar impacto funcional |
| `public.bigmais_exp_producao_grupos_v1(p_operacao text, p_dados jsonb)` | VOLATILE (pode gravar) | Verificar impacto funcional |
| `public.bigmais_exp_producao_historico_v2(p_auth_id uuid, p_session_id uuid)` | STABLE (consulta) | Verificar impacto funcional |
| `public.bigmais_exp_producao_homologar_v1(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)` | VOLATILE (pode gravar) | Alta — fluxo operacional |
| `public.bigmais_exp_producao_homologar_v2(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)` | VOLATILE (pode gravar) | Alta — fluxo operacional |
| `public.bigmais_exp_producao_lotes_homologacao_v1(p_auth_id uuid, p_session_id uuid)` | STABLE (consulta) | Verificar impacto funcional |
| `public.bigmais_exp_producao_mutacao_v2(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)` | VOLATILE (pode gravar) | Alta — fluxo operacional |
| `public.bigmais_exp_producao_painel_v1(p_auth_id uuid, p_session_id uuid, p_filtros jsonb, p_pedido_pk text)` | STABLE (consulta) | Verificar impacto funcional |
| `public.bigmais_exp_producao_painel_v2(p_auth_id uuid, p_session_id uuid, p_filtros jsonb, p_pedido_pk text)` | STABLE (consulta) | Verificar impacto funcional |
| `public.bigmais_exp_resolver_login_servidor(p_login text)` | STABLE (consulta) | Verificar impacto funcional |

As diferenças em `public.bigmais_exp_producao_coletor_v1`, `public.bigmais_exp_producao_departamentos_v1`, `public.bigmais_exp_producao_mutacao_v2` e `public.bigmais_exp_acougue_v1` são importantes para a homologação. É preciso avaliar os contratos de autorização, o histórico, o modo `PEDIDO` e a separação por loja; não existe autorização para substituir cegamente funções do DEV.

## Próxima sequência segura

1. **Escrita autorizada:** os contratos internos de designação por pedido e status foram instalados, mas falta testar o caminho positivo por perfil/loja e revisar as RPCs públicas de mutação e a função `exigir_designacao_v2`. Preservar a regra adicional de massa fictícia do DEV.
2. **Cancelamento e complemento:** snapshots e proteções da composição dos novos envios foram homologados em rollback. Faltam as rotinas de retirada de pedido cancelado, reserva, consumo e liberação de complementos e bloqueio de alternativas duplicadas.
3. **Coletor e Açougue:** contratos de leitura auxiliares estão em sombra; testar as funções de operação e a interação com sessão, sugestões e fila offline antes de habilitá-las.
4. **Permissões e ambientes:** revisar `SECURITY DEFINER`, uso de `service_role`, escopo das lojas 8/9 e multiloja, ambientes Auth, Recovery e versões das funções Edge.
5. **Liberação DEV:** validar os testes completos em dispositivos; apenas depois mesclar a PR #6 e publicar o site de desenvolvimento. Não alterar o site oficial.

### Condições de bloqueio

Não integrar a candidata se os testes de gravação, cancelamento, snapshots, autenticação, coletor offline ou isolamento entre lojas falharem. Não ativar os gatilhos `_v740` em lote. Não importar dados reais da produção para homologação. O banco e o site oficiais permanecem intocados nesta fase.

## Fase de cancelamento e reservas — 20/12/2026

- Migração `paridade_v734_protecao_reserva_retirada_dev_20261220`: criada a proteção ativa da reserva `producao_proteger_reserva_v740` e do registro imutável `producao_proteger_pedido_retirado_v740`. Teste com designação e reserva **sintéticas, revertidas** comprovou que quantidade e dados da reserva não podem ser editados, que DELETE é recusado, que a primeira liberação auditada é permitida e que edições após liberar são recusadas. Retirada auditada também não pode ser editada/excluída.
- Migração `paridade_v734_cancelamento_interno_sombra_dev_20261220`: instaladas as duas rotinas internas de cancelamento `producao_retirar_pedido_cancelado_v740` e `producao_gestao_cancelar_v740`, sem `GRANT EXECUTE` para usuários ou serviço e **sem ligação a rotas públicas**. Testes com identidades e sessões inexistentes receberam recusa. Os corpos exigem pedido comercialmente `CANCELADO`, mesma loja e identificação, designação com snapshot, conferência física e sincronização offline.
- **Não houve teste positivo de cancelamento com conta autorizada.** As rotinas de reserva/consumo/liberação e a integração com Coletor/Açougue permanecem pendentes. O teste negativo não prova que contas autorizadas operem corretamente.
- Inventário atualizado do escopo `public`, `bigmais_exp`, `bigmais_consulta_privada`: oficial **310**, DEV **299**, **13 funções ausentes** e **28 definidas diferentemente**, incluindo restrições intencionais da massa fictícia DEV.
- Integridade: **13 designações, 116 itens, 0 snapshots retroativos, 0 reservas e 0 retiradas** permanecem gravados no DEV após os ensaios.

## Fase complementar — 20/12/2026 (proteções e contratos em sombra)

- `paridade_v734_impedir_liberacao_consumida_dev_20261220`: reproduz o gatilho **ATIVO no oficial** que bloqueia a liberação de reservas já consumidas sem encerramento físico inequívoco. Cenários reversíveis: reserva sem consumo liberada com justificativa; reserva com item complementar ainda sem registro de encerramento teve liberação negada. O teste inicialmente falhou por campos de saldo ausentes no registro sintético; foi corrigido para usar `saldo_anterior` e `alvo_origem`, sem afrouxar constraints. Teste final passou com `ROLLBACK`.
- `paridade_v734_ciclo_complemento_interno_sombra_dev_20261220`: cinco contratos internos `producao_reservar_complemento_v740`, `producao_consumir_reserva_v740`, `producao_liberar_reserva_complemento_v740`, `producao_conferir_complemento_encerrado_v740` e `producao_gestao_complemento_v740` copiados das definições oficiais. Todos `SECURITY INVOKER`, `EXECUTE` negado diretamente a `anon`, `authenticated` e `service_role`, **sem endpoints novos**. Testes transacionais rejeitaram cinco chamadas com sessão falsa; testes adicionais confirmaram a restrição de uma única reserva ativa por item.
- Testes de regressão versionados em `tests/complementos-ciclo-v740-dev.test.mjs`, além de verificações diretas no banco.
- **Estado atual:** 310 funções no oficial, 305 no DEV; **7 ausentes e 28 divergentes**. **17 migrações** de paridade aplicadas somente ao DEV.
- Não houve cópia de dados reais: permanecem **13 designações e 116 itens**, sem snapshots retroativos, reservas ou retiradas persistentes geradas por estes testes.
- **Acesso positivo ainda não homologado:** não foi testado o ciclo completo com usuário autorizado; como os contratos não são chamados pelo backend atual, não se pode afirmar que o fluxo esteja utilizável. Bloqueios v740 de duplicidade/uso de reserva que estão DESATIVADOS no oficial permanecem sem ativação no DEV.

**Próximas verificações obrigatórias:** Coletor (autenticação e fila offline), Açougue (sugestões, envio e estados), RPCs públicas divergentes, Admin/lojas 8 e 9 e PWA/dispositivos. A PR continua em rascunho, sem publicação.
