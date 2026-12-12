-- ENSAIO: catálogo de permissões, sem conceder novas ações a usuários ou perfis.
-- Compor após criação de dependencias/sensivel e reconciliação das funções existentes.
BEGIN;
DO $guard$ BEGIN
IF current_database()<>'bigmais_ensaio' OR (inet_server_addr() IS NOT NULL AND inet_server_addr() NOT IN ('127.0.0.1'::inet,'::1'::inet)) OR current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' THEN RAISE EXCEPTION 'Somente clone isolado'; END IF;
IF (SELECT count(*) FROM bigmais_exp.catalogo_permissoes_exp)<>31 THEN RAISE EXCEPTION 'Base divergente'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='alterar_tarifas' AND modulo='Cadastros' AND descricao='Alterar tarifas' AND escopo='global' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','alterar_tarifas'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='cadastrar_entregadores' AND modulo='Cadastros' AND descricao='Cadastrar entregadores' AND escopo='global' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','cadastrar_entregadores'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='cadastrar_lojas' AND modulo='Cadastros' AND descricao='Cadastrar lojas' AND escopo='global' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','cadastrar_lojas'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='cadastrar_usuarios' AND modulo='Administracao' AND descricao='Cadastrar usuarios' AND escopo='administrativo' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','cadastrar_usuarios'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='cancelar_estorno_financeiro' AND modulo='Financeiro' AND descricao='Cancelar estornos no financeiro' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','cancelar_estorno_financeiro'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='cancelar_solicitacoes' AND modulo='Solicitacoes' AND descricao='Cancelar solicitacoes' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','cancelar_solicitacoes'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='concluir_dev_trc' AND modulo='Solicitacoes' AND descricao='Concluir devolucoes e trocas' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','concluir_dev_trc'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='concluir_estorno' AND modulo='Financeiro' AND descricao='Concluir estornos' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','concluir_estorno'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='consultar' AND modulo='Solicitacoes' AND descricao='Consultar solicitacoes' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','consultar'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='consultar_entregadores' AND modulo='Cadastros' AND descricao='Consultar entregadores' AND escopo='global' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','consultar_entregadores'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='consultar_entregas' AND modulo='Entregas' AND descricao='Consultar lancamentos' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','consultar_entregas'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='consultar_lojas' AND modulo='Cadastros' AND descricao='Consultar lojas' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','consultar_lojas'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='consultar_usuarios' AND modulo='Administracao' AND descricao='Consultar usuarios' AND escopo='administrativo' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','consultar_usuarios'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='criar_dev_trc' AND modulo='Solicitacoes' AND descricao='Criar devolucoes e trocas' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','criar_dev_trc'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='criar_entregas' AND modulo='Entregas' AND descricao='Criar lancamentos' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','criar_entregas'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='criar_estorno' AND modulo='Financeiro' AND descricao='Solicitar estornos' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','criar_estorno'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='editar_dev_trc' AND modulo='Solicitacoes' AND descricao='Editar devolucoes e trocas' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','editar_dev_trc'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='editar_entregadores' AND modulo='Cadastros' AND descricao='Editar entregadores' AND escopo='global' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','editar_entregadores'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='editar_entregas' AND modulo='Entregas' AND descricao='Editar lancamentos' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','editar_entregas'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='editar_lojas' AND modulo='Cadastros' AND descricao='Editar lojas' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','editar_lojas'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='editar_usuarios' AND modulo='Administracao' AND descricao='Editar usuarios' AND escopo='administrativo' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','editar_usuarios'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='emitir_relatorios' AND modulo='Entregas' AND descricao='Emitir relatorios' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','emitir_relatorios'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='encaminhar_financeiro' AND modulo='Financeiro' AND descricao='Encaminhar ao financeiro' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','encaminhar_financeiro'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='excluir_entregas' AND modulo='Entregas' AND descricao='Excluir lancamentos' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','excluir_entregas'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='fechar_competencias' AND modulo='Entregas' AND descricao='Fechar competencia global' AND escopo='global' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','fechar_competencias'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='gerenciar_perfis' AND modulo='Administracao' AND descricao='Gerenciar perfis e permissoes' AND escopo='administrativo' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','gerenciar_perfis'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='gerenciar_usuarios' AND modulo='Administracao' AND descricao='Gerenciamento administrativo legado' AND escopo='administrativo' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','gerenciar_usuarios'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='inativar_entregadores' AND modulo='Cadastros' AND descricao='Inativar entregadores' AND escopo='global' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','inativar_entregadores'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='inativar_usuarios' AND modulo='Administracao' AND descricao='Inativar usuarios' AND escopo='administrativo' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','inativar_usuarios'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='reabrir_solicitacoes' AND modulo='Solicitacoes' AND descricao='Reabrir solicitacoes' AND escopo='loja' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','reabrir_solicitacoes'; END IF;
IF NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp WHERE codigo='redefinir_senhas' AND modulo='Administracao' AND descricao='Redefinir senhas' AND escopo='administrativo' AND estado='existente') THEN RAISE EXCEPTION 'Permissão existente divergente: %','redefinir_senhas'; END IF;
END $guard$;
INSERT INTO bigmais_exp.catalogo_permissoes_exp(codigo,modulo,descricao,escopo,estado,dependencias,sensivel) VALUES
('cadastrar_colaboradores','Colaboradores','Cadastrar colaboradores','loja','existente',ARRAY['consultar_colaboradores']::text[],false),
('conferir_retiradas_producao','Producao','Conferir retiradas','loja','existente',ARRAY[]::text[],false),
('consultar_advertencias','Colaboradores','Consultar medidas disciplinares','loja','existente',ARRAY['consultar_colaboradores']::text[],true),
('consultar_agenda','Agenda','Consultar agenda operacional','loja','existente',ARRAY[]::text[],false),
('consultar_atestados','Colaboradores','Consultar atestados','loja','existente',ARRAY['consultar_colaboradores']::text[],true),
('consultar_auditoria_colaboradores','Colaboradores','Consultar auditoria funcional','loja','existente',ARRAY['consultar_colaboradores']::text[],true),
('consultar_colaboradores','Colaboradores','Consultar colaboradores','loja','existente',ARRAY[]::text[],false),
('consultar_designacoes_producao','Producao','Consultar designações','loja','existente',ARRAY[]::text[],false),
('consultar_ferias_folgas','Colaboradores','Consultar férias e folgas','loja','existente',ARRAY['consultar_colaboradores']::text[],false),
('consultar_jornadas','Colaboradores','Consultar jornadas','loja','existente',ARRAY['consultar_colaboradores']::text[],false),
('consultar_pedidos_producao','Producao','Consultar pedidos','loja','existente',ARRAY[]::text[],false),
('consultar_registros_funcionais','Colaboradores','Consultar registros funcionais','loja','existente',ARRAY['consultar_colaboradores']::text[],true),
('consultar_relatorios_producao','Producao','Consultar relatórios','loja','existente',ARRAY[]::text[],false),
('consultar_separacao_producao','Producao','Consultar separação','loja','existente',ARRAY[]::text[],false),
('editar_colaboradores','Colaboradores','Editar dados funcionais','loja','existente',ARRAY['consultar_colaboradores']::text[],false),
('emitir_mapas_producao','Producao','Emitir mapas de produção','loja','existente',ARRAY[]::text[],false),
('gerenciar_designacoes_producao','Producao','Gerenciar designações','loja','existente',ARRAY[]::text[],false),
('gerenciar_eventos','Agenda','Administrar eventos da equipe','loja','existente',ARRAY['consultar_colaboradores','consultar_agenda']::text[],false),
('gerenciar_ferias_folgas','Colaboradores','Administrar férias e folgas','loja','existente',ARRAY['consultar_colaboradores','consultar_ferias_folgas']::text[],false),
('gerenciar_jornadas','Colaboradores','Administrar jornadas','loja','existente',ARRAY['consultar_colaboradores','consultar_jornadas']::text[],false),
('gerenciar_registros_funcionais','Colaboradores','Administrar registros funcionais','loja','existente',ARRAY['consultar_colaboradores','consultar_registros_funcionais']::text[],true),
('importar_pedidos_producao','Producao','Importar pedidos','loja','existente',ARRAY[]::text[],false),
('inativar_vinculo_colaborador','Colaboradores','Encerrar vínculo setorial, sem inativar a conta geral','loja','existente',ARRAY['consultar_colaboradores']::text[],false),
('registrar_advertencias','Colaboradores','Registrar medidas disciplinares','loja','existente',ARRAY['consultar_colaboradores','consultar_advertencias']::text[],true),
('registrar_atestados','Colaboradores','Registrar atestados','loja','existente',ARRAY['consultar_colaboradores','consultar_atestados']::text[],true),
('vincular_colaboradores','Colaboradores','Vincular e desvincular do setor','loja','existente',ARRAY['consultar_colaboradores']::text[],false);
DO $verify$ BEGIN
IF (SELECT count(*) FROM bigmais_exp.catalogo_permissoes_exp)<>57 THEN RAISE EXCEPTION 'Catálogo incompleto'; END IF;
IF EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp p CROSS JOIN LATERAL unnest(p.dependencias) dep(codigo) WHERE NOT EXISTS (SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp c WHERE c.codigo=dep.codigo)) THEN RAISE EXCEPTION 'Dependência não cadastrada'; END IF;
END $verify$;
ROLLBACK;
