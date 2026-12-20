# Auditoria de paridade das funções RPC — 20/12/2026

**Ambiente de origem:** portal oficial 7.3.4 (somente leitura para esta auditoria).
**Destino:** Supabase experimental `lnvasplogizmwksncqhs`, base candidata da PR #6.
**Método:** funções comparadas por esquema, nome, assinatura e `md5(pg_get_functiondef)`, abrangendo `public`, `bigmais_exp` e `bigmais_consulta_privada`. Hashes diferentes indicam definições diferentes, **não provam erro** nem obrigam a copiar a produção.
**Não foram copiados registros comerciais, usuários nem designações entre ambientes.**

## Resultado atual

| Indicador | Total |
|---|---:|
| Funções no banco oficial (escopo auditado) | 310 |
| Funções no banco experimental (mesmo escopo) | 288 |
| Assinaturas oficiais ausentes no DEV | **24** |
| Assinaturas compartilhadas com definição diferente | **28** |
| Funções de leitura auxiliares 7.4.0 adicionadas sem EXECUTE externo | 10 |
| Contratos de leitura v3/v4 equivalentes | 2 |
| Definições de gatilho alinhadas: reconciliação e grupo por pedido | 2 |
| Colunas da `bigmais_exp` presentes no oficial e ausentes no DEV | 0 |
| Tipos divergentes nas colunas correspondentes | 0 |

**Atenção:** as 24 funções oficiais ainda ausentes são VOLATILE, incluindo operações de escrita, proteção por gatilho e outras funções com possíveis efeitos. Não instalar em lote. Das funções ausentes, 18 pertencem à família 7.4.0 ainda não homologada no DEV.

## Mudanças realizadas, validadas e limitadas ao Supabase DEV

1. `producao_reconciliar_origem_v1` foi igualada à implementação oficial: o trigger em `pedidos_itens` continua ativo, porém retorna `NEW` sem alterar designações já existentes.
2. `producao_projetar_envios_v731` foi adicionada em sombra, `STABLE`, para preservar a projeção baseada em snapshot quando houver dados novos. Sem grants diretos.
3. `producao_fixar_grupo_designacao_v1` foi igualada à produção e convertida de `AFTER INSERT` para `BEFORE INSERT`: `PEDIDO` preserva as rotas e os grupos individuais; `DEPARTAMENTO` mantém o grupo único.
4. Foram realizados testes transacionais **com ROLLBACK** para itens de diferentes rotas numa mesma designação e para o modo tradicional; nenhum registro de teste foi confirmado no banco.
5. Dez funções auxiliares `STABLE` da 7.4.0 foram instaladas em sombra, sem disponibilizar rotas de mutação, sem gatilhos novos e com `REVOKE` para `anon`, `authenticated` e `service_role`.
6. Após os ajustes, as designações legadas presentes no DEV continuam preservadas. O ambiente oficial não recebeu alteração.

## Funções ausentes — exigem revisão por responsabilidade

| Função/assinatura | Volatilidade | Decisão |
|---|---|---|
| `bigmais_exp.acougue_expirar_aguardando_v731()` | VOLATILE (pode gravar) | Rotina agendada — revisar |
| `bigmais_exp.producao_acougue_operar_v740(p_ator uuid, p_sessao uuid, p_operacao text, p_dados jsonb)` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_acougue_sugestoes_operar_v740(p_ator uuid, p_sessao uuid, p_operacao text, p_dados jsonb, p_canal text)` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_bloquear_alternativa_duplicada_v740()` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_bloquear_envio_reservado_v740()` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_capturar_snapshot_v1()` | VOLATILE (pode gravar) | Gatilho de proteção — revisar |
| `bigmais_exp.producao_coletor_operar_v740(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_conferir_cancelamento_item_v740()` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_conferir_complemento_encerrado_v740(p_ator uuid, p_sessao uuid, p_chave uuid, p_motivo text, p_confirmado boolean)` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_consumir_reserva_v740(p_ator uuid, p_sessao uuid, p_chave uuid, p_confirmado boolean)` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_designar_pedidos_v1(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid)` | VOLATILE (pode gravar) | Designação por pedido — revisar |
| `bigmais_exp.producao_elegibilidade_admin_v1(u uuid, op text, dados jsonb)` | VOLATILE (pode gravar) | Configuração de status — revisar |
| `bigmais_exp.producao_fixar_encerramento_v1()` | VOLATILE (pode gravar) | Gatilho de proteção — revisar |
| `bigmais_exp.producao_gestao_cancelar_v740(p_ator uuid, p_sessao uuid, p_dados jsonb)` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_gestao_complemento_v740(p_ator uuid, p_sessao uuid, p_operacao text, p_dados jsonb)` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_impedir_liberacao_consumida_v740()` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_liberar_reserva_complemento_v740(p_ator uuid, p_sessao uuid, p_chave uuid, p_motivo text)` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_proteger_envio_cabecalho_v740()` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_proteger_envio_grupo_v740()` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_proteger_envio_item_v740()` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_proteger_reserva_v740()` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_proteger_snapshot_v1()` | VOLATILE (pode gravar) | Gatilho de proteção — revisar |
| `bigmais_exp.producao_reservar_complemento_v740(p_ator uuid, p_sessao uuid, p_designacao bigint, p_item bigint, p_conferencia text, p_chave uuid, p_confirmado boolean)` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |
| `bigmais_exp.producao_retirar_pedido_cancelado_v740(p_ator uuid, p_sessao uuid, p_designacao bigint, p_pedido bigint, p_motivo text, p_confirmado boolean)` | VOLATILE (pode gravar) | Fluxo 7.4.0 — suspenso |

**Não confundir função criada com funcionalidade liberada:** o código de consulta auxiliar da 7.4.0 existe no banco, mas as funções e proteções de gravação relacionadas a envios, reservas, cancelamentos e complemento continuam incompletas no DEV.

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

1. **Escrita de Designações:** comparar e isolar os contratos `designar_rascunho_v1/v2`, `designar_pedidos_v1`, `exigir_designacao_v2`, as RPCs públicas de mutação e regras de bloqueio. Homologar criação, finalização, cancelamento, edição comercial posterior, lojas e rotas distintas em transações reversíveis.
2. **Snapshots e integridade:** revisar o gatilho de captura no envio e os gatilhos da 7.4.0 com cenários de migração retrocompatíveis. Não preencher snapshots de designações antigas nem reprocessar pedidos.
3. **Coletor e Açougue:** contratos de leitura auxiliares estão em sombra; testar as funções de operação e a interação com sessão, sugestões e fila offline antes de habilitá-las.
4. **Permissões e ambientes:** revisar `SECURITY DEFINER`, uso de `service_role`, escopo das lojas 8/9 e multiloja, ambientes Auth, Recovery e versões das funções Edge.
5. **Liberação DEV:** validar os testes completos em dispositivos; apenas depois mesclar a PR #6 e publicar o site de desenvolvimento. Não alterar o site oficial.

### Condições de bloqueio

Não integrar a candidata se os testes de gravação, cancelamento, snapshots, autenticação, coletor offline ou isolamento entre lojas falharem. Não ativar os gatilhos `_v740` em lote. Não importar dados reais da produção para homologação. O banco e o site oficiais permanecem intocados nesta fase.
