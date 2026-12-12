# Preparação oficial — 12/12/2026

Referências: código DEV 7a151b1a8efd79a659088ac073dcdd63fc104b88, publicação 48959945207, 378/378 testes aprovados, Chromium aprovado com 3000 linhas, 3 mapas, 1 consulta simulada e 0 mutações. Inclui comunicado de novidades; armazenamento por conta/navegador, não sincronizado entre dispositivos. Oficial: main 8d7208536be86b2fa7d935dae517d2cf75227a46, manifesto v6.0.10. DEV: manifesto v6.0.16, revisões posteriores de assets. Não definir número oficial definitivo até consolidar pacote.

## Inventário de diferenças — leitura de catálogo

| Objeto | DEV | Oficial | Só DEV | Comuns divergentes | Só oficial |
|---|---:|---:|---:|---:|---:|
| Tabelas operacionais | 54 | 28 | 26 | 0 | 0 |
| Funções | 227 | 120 | 107 | 27 | 0 |

Tabelas do esquema bigmais_exp: nome, RLS, acesso efetivo SELECT e qualquer INSERT/UPDATE/DELETE para anon/authenticated. Funções ordinárias do esquema bigmais_exp e public.bigmais_exp_*: assinatura e hash de pg_get_functiondef, SECURITY DEFINER e EXECUTE efetivo nos três papéis anon/authenticated/service_role. Não equivale a um diff SQL completo, não mede semântica, não examina todos os privilégios, índices, triggers, políticas, constraints, sequências, extensões ou dependências. Contagem anterior de colunas: DEV 455, oficial 199. Não exporta dados, credenciais, usuários ou definições de funções.

### Tabelas presentes somente no DEV

- agenda_alteracoes_v1
- cargos_funcionais
- cargos_funcionais_alias
- cargos_funcionais_historico
- colaboradores_jornadas
- colaboradores_registros
- colaboradores_registros_historico_v1
- colaboradores_vinculos
- colaboradores_vinculos_historico
- competencias_entregas_historico_v1
- competencias_entregas_lojas_v1
- importacoes_pedidos
- pedidos
- pedidos_arquivos
- pedidos_detalhes
- pedidos_historico
- pedidos_itens
- producao_coletores_monitor_v1
- producao_designacao_itens
- producao_designacoes
- producao_designacoes_grupos_v1
- producao_grupos_historico_v1
- producao_grupos_produtos_v1
- producao_grupos_separacao_v1
- producao_habilitacoes_separador_v1
- usuarios_importados_reconhecidos_dev17

### Funções novas (candidatas à revisão, não autorização de promoção)

- `bigmais_exp.agenda_ajuste_v1(p_registro uuid, p_data date)`
- `bigmais_exp.agenda_evento_alterar_v1(p_registro uuid, p_revisao uuid, p_data date, p_escopo text, p_acao text, p_titulo text, p_hora_inicio text, p_hora_fim text)`
- `bigmais_exp.agenda_ocorrencias_v1(p_data date, p_final date, p_freq text, p_ate date, p_inicio date, p_fim date)`
- `bigmais_exp.agenda_operacional_listar_v1(p_inicio date, p_fim date, p_loja text, p_categoria text)`
- `bigmais_exp.cargo_exigir_sessao_v1()`
- `bigmais_exp.cargo_registrar_historico_v1()`
- `bigmais_exp.cargo_situacao_v1(p_id uuid, p_revisao uuid, p_ativo boolean)`
- `bigmais_exp.colaboradores_criar_setorial_v1(p_nome text, p_chapa text, p_cpf text, p_telefone text, p_cargo uuid, p_loja text)`
- `bigmais_exp.colaboradores_equipe_listar_v1()`
- `bigmais_exp.colaboradores_equipe_visual_v1()`
- `bigmais_exp.colaboradores_jornada_listar_v1(p_pessoa text)`
- `bigmais_exp.colaboradores_jornada_salvar_v1(p_pessoa text, p_revisao text, p_inicio date, p_dias jsonb)`
- `bigmais_exp.colaboradores_pode_v1(p_acao text, p_loja_id text)`
- `bigmais_exp.colaboradores_politica_v1(p_ator uuid, p_acao text, p_loja_id text)`
- `bigmais_exp.colaboradores_registro_alterar_v1(p_registro uuid, p_revisao uuid, p_acao text, p_dados jsonb)`
- `bigmais_exp.colaboradores_registro_criar_v1(p_pessoa text, p_dados jsonb)`
- `bigmais_exp.colaboradores_registros_listar_v1(p_pessoa text)`
- `bigmais_exp.colaboradores_situacao_vinculo_v1(p_pessoa text, p_revisao text, p_acao text)`
- `bigmais_exp.colaboradores_vincular_existente_v1(p_pessoa text, p_loja text, p_revisao text)`
- `bigmais_exp.competencia_bloqueada_v1(p_data date, p_loja text)`
- `bigmais_exp.competencia_global_guard_v1()`
- `bigmais_exp.competencia_historico_fechar_v1()`
- `bigmais_exp.competencia_loja_guard_v1()`
- `bigmais_exp.competencia_rotulo_loja_guard_v1()`
- `bigmais_exp.funcionario_escopo_edicao_local_v1(p_ator uuid, p_pessoa text, p_lojas_novas text[])`
- `bigmais_exp.funcionario_exigir_finalidade_v1(p_pessoa text)`
- `bigmais_exp.funcionario_finalidades_v1(p_pessoa text)`
- `bigmais_exp.funcionario_local_salvar_v1(p_pessoa text, p_revisao text, p_cargo uuid, p_telefone text)`
- `bigmais_exp.funcionario_pode_editar_local_v1(p_pessoa text, p_lojas_novas text[])`
- `bigmais_exp.funcionario_validar_finalidade_gatilho_v1()`
- `bigmais_exp.funcionarios_local_listar_v1()`
- `bigmais_exp.importar_pedidos_lote_v1(p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_ator text, p_lote jsonb)`
- `bigmais_exp.jornada_pode_gerenciar_v1(p_pessoa text, p_loja text)`
- `bigmais_exp.jornada_revisao_v1(p_pessoa text, p_ciclo timestamp with time zone)`
- `bigmais_exp.listar_cargos_funcionais_v1()`
- `bigmais_exp.producao_autorizar_escrita_v2(p_ator uuid, p_sessao uuid, p_operacao text)`
- `bigmais_exp.producao_designacao_piloto_v1(p_id bigint)`
- `bigmais_exp.producao_designar_rascunho_v1(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid)`
- `bigmais_exp.producao_designar_rascunho_v2(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid)`
- `bigmais_exp.producao_exigir_designacao_v2(a bigmais_exp.acessos_auth_exp, p_designacao bigint, p_item bigint)`
- `bigmais_exp.producao_exigir_itens_v2(a bigmais_exp.acessos_auth_exp, p_itens bigint[], p_loja text)`
- `bigmais_exp.producao_exigir_lojas_v2(a bigmais_exp.acessos_auth_exp, p_lojas text[])`
- `bigmais_exp.producao_exigir_lote_v2(a bigmais_exp.acessos_auth_exp, p_lote jsonb)`
- `bigmais_exp.producao_fixar_grupo_designacao_v1()`
- `bigmais_exp.producao_grupo_item_v1(p_loja text, p_depto text, p_sku text, p_designacao bigint)`
- `bigmais_exp.producao_grupos_admin_v1()`
- `bigmais_exp.producao_itens_internos_v2(v_acesso bigmais_exp.acessos_auth_exp)`
- `bigmais_exp.producao_lote_piloto_v1(r jsonb, loja text)`
- `bigmais_exp.producao_piloto_real_ativo()`
- `bigmais_exp.producao_reconciliar_origem_v1()`
- `bigmais_exp.producao_validar_grupo_designacao_v1(p_itens bigint[], p_chave uuid, p_grupo text, p_revisao text)`
- `bigmais_exp.registro_colaborador_acao_v1(p_tipo text, p_compartilhar boolean, p_escrita boolean)`
- `bigmais_exp.registro_colaborador_alvo_v1(p_pessoa text)`
- `bigmais_exp.registro_pode_alterar_v1(r bigmais_exp.colaboradores_registros, pode boolean, acoes text[])`
- `bigmais_exp.salvar_cargo_funcional_v1(p_id uuid, p_revisao uuid, p_nome text, p_descricao text)`
- `bigmais_exp.sincronizar_chapa_entregas_v1()`
- `bigmais_exp.sincronizar_lojas_funcionais_dev17()`
- `bigmais_exp.validar_chapa_inicial_v1(p_id text, p_chapa text, p_auth uuid)`
- `bigmais_exp.vincular_cargo_funcional_v1()`
- `public.bigmais_exp_agenda_evento_alterar_v1(p_registro uuid, p_revisao uuid, p_data date, p_escopo text, p_acao text, p_titulo text, p_hora_inicio text, p_hora_fim text)`
- `public.bigmais_exp_agenda_operacional_listar_v1(p_inicio date, p_fim date, p_loja text, p_categoria text)`
- `public.bigmais_exp_cargo_situacao_v1(p_id uuid, p_revisao uuid, p_ativo boolean)`
- `public.bigmais_exp_colaboradores_criar_setorial_v1(p_nome text, p_chapa text, p_cpf text, p_telefone text, p_cargo uuid, p_loja text)`
- `public.bigmais_exp_colaboradores_equipe_listar_v1()`
- `public.bigmais_exp_colaboradores_equipe_visual_v1()`
- `public.bigmais_exp_colaboradores_jornada_listar_v1(p_pessoa text)`
- `public.bigmais_exp_colaboradores_jornada_salvar_v1(p_pessoa text, p_revisao text, p_inicio date, p_dias jsonb)`
- `public.bigmais_exp_colaboradores_registro_alterar_v1(p_registro uuid, p_revisao uuid, p_acao text, p_dados jsonb)`
- `public.bigmais_exp_colaboradores_registro_criar_v1(p_pessoa text, p_dados jsonb)`
- `public.bigmais_exp_colaboradores_registros_listar_v1(p_pessoa text)`
- `public.bigmais_exp_colaboradores_situacao_vinculo_v1(p_pessoa text, p_revisao text, p_acao text)`
- `public.bigmais_exp_colaboradores_vincular_existente_v1(p_pessoa text, p_loja text, p_revisao text)`
- `public.bigmais_exp_competencia_acao_v2(p_mes date, p_loja text, p_acao text, p_revisao text, p_justificativa text)`
- `public.bigmais_exp_competencia_relatorio_v2(p_mes date, p_loja text)`
- `public.bigmais_exp_competencia_resumo_v2(p_mes date, p_loja text)`
- `public.bigmais_exp_consultar_cliente(p_codigo text, p_origem text)`
- `public.bigmais_exp_criar_funcionario608(p_auth_id uuid, p_codigo_hash text, p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text, p_nome_exibicao text)`
- `public.bigmais_exp_criar_funcionario_dev21(p_auth_id uuid, p_codigo_hash text, p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text, p_nome_exibicao text, p_modelo_id uuid, p_revisao_modelo uuid, p_separador boolean)`
- `public.bigmais_exp_editar_cadastro_dev22(p_funcional jsonb, p_acesso jsonb)`
- `public.bigmais_exp_editar_funcionario608(p_auth_id uuid, p_entregador_id text, p_revisao text, p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_nome_completo text, p_nome_exibicao text, p_nome_exibicao_anterior text)`
- `public.bigmais_exp_emitir_consulta_cliente(p_protocolo text)`
- `public.bigmais_exp_funcionario_local_salvar_v1(p_pessoa text, p_revisao text, p_cargo uuid, p_telefone text)`
- `public.bigmais_exp_funcionarios_local_listar_v1()`
- `public.bigmais_exp_listar_cargos_funcionais_v1()`
- `public.bigmais_exp_preparar_funcionario608(p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text, p_nome_exibicao text)`
- `public.bigmais_exp_previa_modelo_dev19(p_id uuid, p_revisao uuid, p_base text, p_acoes text[], p_ativo boolean)`
- `public.bigmais_exp_producao_coletor_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)`
- `public.bigmais_exp_producao_consulta_v2(p_auth_id uuid, p_session_id uuid, p_area text)`
- `public.bigmais_exp_producao_contexto_v1()`
- `public.bigmais_exp_producao_contexto_v2(p_auth_id uuid, p_session_id uuid, p_area text)`
- `public.bigmais_exp_producao_departamentos_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)`
- `public.bigmais_exp_producao_grupos_v1(p_operacao text, p_dados jsonb)`
- `public.bigmais_exp_producao_historico_v2(p_auth_id uuid, p_session_id uuid)`
- `public.bigmais_exp_producao_homologar_v1(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)`
- `public.bigmais_exp_producao_homologar_v2(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)`
- `public.bigmais_exp_producao_importar_servidor_v1(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)`
- `public.bigmais_exp_producao_importar_servidor_v2(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)`
- `public.bigmais_exp_producao_lotes_homologacao_v1(p_auth_id uuid, p_session_id uuid)`
- `public.bigmais_exp_producao_mutacao_v2(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)`
- `public.bigmais_exp_producao_painel_v1(p_auth_id uuid, p_session_id uuid, p_filtros jsonb, p_pedido_pk text)`
- `public.bigmais_exp_producao_painel_v2(p_auth_id uuid, p_session_id uuid, p_filtros jsonb, p_pedido_pk text)`
- `public.bigmais_exp_reconhecer_importado_dev17(p_usuario_id text, p_chapa text, p_cpf text)`
- `public.bigmais_exp_salvar_cargo_funcional_v1(p_id uuid, p_revisao uuid, p_nome text, p_descricao text)`
- `public.bigmais_exp_salvar_modelo_dev19(p_id uuid, p_revisao uuid, p_nome text, p_base text, p_acoes text[], p_ativo boolean, p_assinatura text)`
- `public.bigmais_exp_salvar_tipo_acesso_dev20(p_auth_id uuid, p_revisao text, p_nome text, p_perfil text, p_loja_id text, p_acoes text[], p_ativo boolean, p_modelo_id uuid, p_revisao_modelo uuid, p_tipo_acesso text)`
- `public.bigmais_exp_separador_cadastro_dev17(p_entregador_id text, p_habilitado boolean)`
- `public.bigmais_exp_situacao_funcionario_dev17(p_entregador_id text, p_revisao text, p_status text)`

### Funções comuns divergentes (revisão individual obrigatória)

- `bigmais_exp.acoes_perfil_base_exp(p_perfil text)`
- `bigmais_exp.identidade_entrega48()`
- `bigmais_exp.proteger_competencia_exp()`
- `bigmais_exp.validar_acoes_admin_exp(p_perfil text, p_loja_id text, p_acoes text[])`
- `bigmais_exp.validar_escopo_exp()`
- `public.bigmais_exp_admin_aplicar_modelo(p_auth_id uuid, p_revisao_acesso text, p_modelo_id uuid, p_revisao_modelo uuid)`
- `public.bigmais_exp_admin_listar_acessos()`
- `public.bigmais_exp_admin_listar_modelos()`
- `public.bigmais_exp_admin_salvar_modelo(p_id uuid, p_revisao uuid, p_nome text, p_base text, p_acoes text[], p_ativo boolean)`
- `public.bigmais_exp_ativacao50(p_login text, p_codigo text, p_fase text, p_uid uuid)`
- `public.bigmais_exp_autorizar_reset46(p_ator uuid, p_auth_id uuid, p_revisao text, p_fase text)`
- `public.bigmais_exp_contexto_acesso()`
- `public.bigmais_exp_editar_dev_trc(p_protocolo text, p_revisao text, p_dados jsonb)`
- `public.bigmais_exp_excluir_entrega(p_id text, p_revisao text)`
- `public.bigmais_exp_excluir_modelo_dev88(p_id uuid, p_revisao uuid)`
- `public.bigmais_exp_funcionarios48()`
- `public.bigmais_exp_funcionarios50()`
- `public.bigmais_exp_ler_entrega_edicao(p_id text)`
- `public.bigmais_exp_ler_exclusao_entrega(p_id text)`
- `public.bigmais_exp_minhas_entregas(p_inicio date, p_fim date, p_limite integer, p_cursor_data date, p_cursor_id text)`
- `public.bigmais_exp_minhas_entregas_dev812(p_nome text, p_chapa text, p_sessao text, p_inicio date, p_fim date, p_limite integer, p_cursor_data date, p_cursor_id text)`
- `public.bigmais_exp_minhas_ficticias5(p_nome text, p_chapa text, p_sessao text, p_inicio date, p_fim date, p_limite integer, p_cursor_data date, p_cursor_id text)`
- `public.bigmais_exp_preparar_funcionario50(p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text)`
- `public.bigmais_exp_resolver_login_servidor(p_login text)`
- `public.bigmais_exp_salvar_entregador(p_chave uuid, p_id text, p_revisao text, p_nome text, p_chapa text, p_funcao text, p_tarifa text, p_cpf text, p_telefone text, p_status text)`
- `public.bigmais_exp_salvar_funcionario48(p_auth_id uuid, p_entregador_id text, p_revisao text, p_chapa text, p_cargo text, p_motorista text, p_ajudante text)`
- `public.bigmais_exp_usuarios_importados_dev89()`

## Serviços e ambiente

DEV: 8 Edge Functions; oficial: 5. Serviços exclusivos DEV: bigmais-producao-dev (v19), bigmais-consulta-cliente-dev (v2), bigmais-portal-dev (v5, legado, não promover automaticamente). Comparar versões e código dos cinco serviços comuns, preservar hotfix oficial e adaptar referências/configuração dos novos serviços. Ambos os projetos retornaram lista de branches vazia. Não criar recursos cobrados sem autorização.

## Sequência de preparação / critérios de liberação

1. Congelar o candidato e preservar hotfix v6.0.10. Confirmar versão efetivamente servida no oficial.
2. Confirmar backup recuperável oficial e DEV, incluindo Auth e Storage; testar restauração em ambiente isolado. Sem backup restaurável confirmado, não liberar.
3. Revisar cada objeto novo/modificado, produzir delta ordenado específico do oficial e ensaiar em cópia isolada. Tratar permissões, constraints, índices, triggers, dependências, seeds autorizados e reversão. Nunca importar dados, contas, chaves, grupos de teste ou histórico de migrações DEV indiscriminadamente. Rever condições de piloto/ensaios e funções de consulta fictícia.
4. Preparar pacote oficial separado, referências de projeto, serviços, chaves públicas, ambiente de comunicação, versões e cache; revisar comunicado conforme funcionalidades efetivamente liberadas. Preservar URLs antigas.
5. Testar módulos novos e existentes, perfis e escopos de loja, coletor, fechamento mensal, recuperação de senha, consulta de cliente e documentos; testar visualmente o comunicado, incluindo sessão restaurada. CI verde não comprova aceite operacional.
6. Obter autorização final na janela combinada. Aplicar banco compatível com versão antiga, depois Edge, depois site. Critérios de interrupção: falha de autenticação/autorização, integridade, fluxo essencial ou compatibilidade. Reversão de código/Edge conforme versão anterior; preservar gravações posteriores, sem restauração integral automática.

Estado: inventário atualizado, comunicado validado em CI; delta executável, ensaio isolado, backup recuperável, pacote oficial e aceite final pendentes. Nenhuma escrita em bancos, Edge Functions ou repositório oficial nesta preparação.
