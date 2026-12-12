# Extração consolidada de funções — 12/12/2026

134 definições lidas do DEV, hashes comparados com a matriz 02 e conferidos sem divergência. 125 candidatas extraídas com grants explícitos e 9 bloqueadas por filtros de segurança. Substituições 05 usadas onde correspondem à assinatura. Todos os arquivos são rascunhos com guarda e ROLLBACK; não são scripts de produção. Desativar check_function_bodies é apenas proposta para montar o grafo de dependências durante ensaio isolado: revalidar corpos e invocar funções com dados sintéticos antes da promoção.

- 06-funcoes-1.sql.txt: Administração e acesso — 26
- 06-funcoes-2.sql.txt: Colaboradores, cargos e agenda — 41
- 06-funcoes-3.sql.txt: Entregas e fechamento — 18
- 06-funcoes-4.sql.txt: Produção e coletor — 23
- 06-funcoes-5.sql.txt: Auxiliares / revisão manual — 14
- 06-funcoes-6.sql.txt: Solicitações e consulta — 3

## Funções excluídas
- bigmais_exp.producao_designar_rascunho_v1(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid): hash fixo ou marcador de lote DEV; requer adaptação
- bigmais_exp.producao_designar_rascunho_v2(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid): hash fixo ou marcador de lote DEV; requer adaptação
- bigmais_exp.producao_exigir_designacao_v2(a bigmais_exp.acessos_auth_exp, p_designacao bigint, p_item bigint): hash fixo ou marcador de lote DEV; requer adaptação
- bigmais_exp.producao_itens_internos_v2(v_acesso bigmais_exp.acessos_auth_exp): hash fixo ou marcador de lote DEV; requer adaptação
- public.bigmais_exp_producao_coletor_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb): hash fixo ou marcador de lote DEV; requer adaptação
- public.bigmais_exp_producao_consulta_v2(p_auth_id uuid, p_session_id uuid, p_area text): hash fixo ou marcador de lote DEV; requer adaptação
- public.bigmais_exp_producao_departamentos_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb): hash fixo ou marcador de lote DEV; requer adaptação
- public.bigmais_exp_producao_painel_v1(p_auth_id uuid, p_session_id uuid, p_filtros jsonb, p_pedido_pk text): hash fixo ou marcador de lote DEV; requer adaptação
- public.bigmais_exp_producao_painel_v2(p_auth_id uuid, p_session_id uuid, p_filtros jsonb, p_pedido_pk text): hash fixo ou marcador de lote DEV; requer adaptação

## Restrições da preparação
- Todos os corpos ainda exigem revisão semântica, em especial autorização de SECURITY DEFINER e compatibilidade com hotfix oficial. Nenhum retorno de função compartilhada mudou de tipo e os donos consultados coincidem.
- Três ACLs existentes divergem: admin_salvar_modelo (DEV retira authenticated), autorizar_reset46 (DEV acrescenta service_role), editar_dev_trc (DEV acrescenta authenticated). Não aplicar sem revisão dos chamadores.
- Não aplicar arquivos por ordem numérica como se fossem migrações prontas; tabelas, funções, constraints, índices, triggers, seeds, configuração e ACL devem ser montados e validados em transação isolada.
- Rascunhos internos .sql.txt não pertencem ao pacote público. Nenhum registro real, senha ou chave secreta foi exportado. Os filtros não provam ausência de dados sensíveis; revisar antes de disponibilizar qualquer artefato.
- Backup integral, ensaio e autorização técnica ainda pendentes. Nenhuma escrita em bancos ou serviços oficiais.
