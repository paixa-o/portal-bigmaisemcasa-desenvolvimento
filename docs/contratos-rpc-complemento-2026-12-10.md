# Complemento de contratos RPC — DEV, 10/12/2026

Verificação de catálogo em transação somente leitura. Complementa o inventário de 09/12, não o substitui. As 17 referências abaixo existem e retornam jsonb. Entradas SECURITY INVOKER; autorização interna, validação de parâmetros, regras de negócio, escopo de loja e comportamento devem ser testados. Não invocadas. Nenhuma concessão alterada.

| Função pública (prefixo bigmais_exp_) | Argumentos de identidade | Papel API com EXECUTE |
| --- | --- | --- |
| agenda_evento_alterar_v1 | p_registro uuid, p_revisao uuid, p_data date, p_escopo text, p_acao text, p_titulo text, p_hora_inicio text, p_hora_fim text | authenticated |
| agenda_operacional_listar_v1 | p_inicio date, p_fim date, p_loja text, p_categoria text | authenticated |
| cargo_situacao_v1 | p_id uuid, p_revisao uuid, p_ativo boolean | authenticated |
| colaboradores_criar_setorial_v1 | p_nome text, p_chapa text, p_cpf text, p_telefone text, p_cargo uuid, p_loja text | authenticated |
| colaboradores_equipe_visual_v1 | sem argumentos | authenticated |
| colaboradores_jornada_listar_v1 | p_pessoa text | authenticated |
| colaboradores_jornada_salvar_v1 | p_pessoa text, p_revisao text, p_inicio date, p_dias jsonb | authenticated |
| colaboradores_registro_alterar_v1 | p_registro uuid, p_revisao uuid, p_acao text, p_dados jsonb | authenticated |
| colaboradores_registro_criar_v1 | p_pessoa text, p_dados jsonb | authenticated |
| colaboradores_registros_listar_v1 | p_pessoa text | authenticated |
| colaboradores_situacao_vinculo_v1 | p_pessoa text, p_revisao text, p_acao text | authenticated |
| colaboradores_vincular_existente_v1 | p_pessoa text, p_loja text, p_revisao text | authenticated |
| consultar_cliente | p_codigo text, p_origem text | service_role |
| funcionario_local_salvar_v1 | p_pessoa text, p_revisao text, p_cargo uuid, p_telefone text | authenticated |
| funcionarios_local_listar_v1 | sem argumentos | authenticated |
| listar_cargos_funcionais_v1 | sem argumentos | authenticated |
| salvar_cargo_funcional_v1 | p_id uuid, p_revisao uuid, p_nome text, p_descricao text | authenticated |

Para todos: anon sem EXECUTE; demais papéis API da tabela não listados sem EXECUTE. Não confundir grant de entrada com autorização por usuário. O código da aplicação e o catálogo devem ser reconciliados na migração oficial; não conceder privilégios automaticamente.
