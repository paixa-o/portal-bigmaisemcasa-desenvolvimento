-- Fase 2A oficial: complementos aditivos, sem grants novos e sem alteração de linhas de negócio.
-- A carga do catálogo de permissões ficará junto à reconciliação das funções que o utilizam.
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='120s';
SET LOCAL search_path=pg_catalog,public,extensions;
DO $guard$ DECLARE t text; n bigint; BEGIN
IF current_database()<>'postgres' OR current_user<>'postgres' OR (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('bigmais_exp','bigmais_consulta_privada') AND c.relkind='r')<>57 THEN RAISE EXCEPTION 'Base divergente'; END IF;
IF (SELECT count(*) FROM bigmais_exp.catalogo_permissoes_exp)<>31 THEN RAISE EXCEPTION 'Catálogo divergente'; END IF;
FOREACH t IN ARRAY ARRAY['bigmais_consulta_privada.eventos_solicitacao','bigmais_consulta_privada.limites','bigmais_consulta_privada.protocolos','bigmais_exp.agenda_alteracoes_v1','bigmais_exp.cargos_funcionais','bigmais_exp.cargos_funcionais_alias','bigmais_exp.cargos_funcionais_historico','bigmais_exp.colaboradores_jornadas','bigmais_exp.colaboradores_registros','bigmais_exp.colaboradores_registros_historico_v1','bigmais_exp.colaboradores_vinculos','bigmais_exp.colaboradores_vinculos_historico','bigmais_exp.competencias_entregas_historico_v1','bigmais_exp.competencias_entregas_lojas_v1','bigmais_exp.importacoes_pedidos','bigmais_exp.pedidos','bigmais_exp.pedidos_arquivos','bigmais_exp.pedidos_detalhes','bigmais_exp.pedidos_historico','bigmais_exp.pedidos_itens','bigmais_exp.producao_coletores_monitor_v1','bigmais_exp.producao_designacao_itens','bigmais_exp.producao_designacoes','bigmais_exp.producao_designacoes_grupos_v1','bigmais_exp.producao_grupos_historico_v1','bigmais_exp.producao_grupos_produtos_v1','bigmais_exp.producao_grupos_separacao_v1','bigmais_exp.producao_habilitacoes_separador_v1','bigmais_exp.usuarios_importados_reconhecidos_dev17']::text[] LOOP IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid=to_regclass(t) AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela nova ausente ou sem RLS: %',t; END IF; EXECUTE format('SELECT count(*) FROM %s',to_regclass(t)) INTO n; IF n<>0 THEN RAISE EXCEPTION 'Tabela nova não vazia: %',t; END IF; END LOOP;
IF EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='bigmais_exp' AND (table_name,column_name) IN (('acessos_auth_exp','tipo_acesso'),('catalogo_permissoes_exp','dependencias'),('catalogo_permissoes_exp','sensivel'),('entregadores','cargo_id'))) THEN RAISE EXCEPTION 'Coluna já existe'; END IF;
END $guard$;
ALTER TABLE "bigmais_exp"."acessos_auth_exp" ADD COLUMN "tipo_acesso" text GENERATED ALWAYS AS (
CASE
    WHEN (perfil = 'admin'::text) THEN 'admin'::text
    WHEN (cardinality(acoes) > 0) THEN 'operacional'::text
    ELSE 'individual'::text
END) STORED;
ALTER TABLE "bigmais_exp"."catalogo_permissoes_exp" ADD COLUMN "dependencias" text[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE "bigmais_exp"."catalogo_permissoes_exp" ADD COLUMN "sensivel" boolean DEFAULT false NOT NULL;
ALTER TABLE "bigmais_exp"."entregadores" ADD COLUMN "cargo_id" uuid;
ALTER TABLE "bigmais_consulta_privada"."protocolos" ADD CONSTRAINT "protocolos_protocolo_fkey" FOREIGN KEY (protocolo) REFERENCES bigmais_exp.solicitacoes(protocolo) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE "bigmais_exp"."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE "bigmais_exp"."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos" ADD CONSTRAINT "colaboradores_vinculos_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos" ADD CONSTRAINT "colaboradores_vinculos_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos_historico" ADD CONSTRAINT "colaboradores_vinculos_historico_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos_historico" ADD CONSTRAINT "colaboradores_vinculos_historico_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE "bigmais_exp"."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON UPDATE RESTRICT ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."entregadores" ADD CONSTRAINT "entregadores_cargo_id_fkey" FOREIGN KEY (cargo_id) REFERENCES bigmais_exp.cargos_funcionais(id);
ALTER TABLE "bigmais_exp"."pedidos" ADD CONSTRAINT "pedidos_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."pedidos_itens" ADD CONSTRAINT "pedidos_itens_produto_id_fkey" FOREIGN KEY (produto_id) REFERENCES bigmais_exp.produtos(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_coletores_monitor_v1" ADD CONSTRAINT "producao_coletores_monitor_v1_sessao_id_fkey" FOREIGN KEY (sessao_id) REFERENCES auth.sessions(id) ON DELETE CASCADE;
ALTER TABLE "bigmais_exp"."producao_designacoes" ADD CONSTRAINT "producao_designacoes_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_grupos_historico_v1" ADD CONSTRAINT "producao_grupos_historico_v1_autor_fkey" FOREIGN KEY (autor) REFERENCES auth.users(id);
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_atualizado_por_fkey" FOREIGN KEY (atualizado_por) REFERENCES auth.users(id);
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_habilitacoes_separador_v1" ADD CONSTRAINT "producao_habilitacoes_separador_v1_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id);
ALTER TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_entregador_id_fkey" FOREIGN KEY (entregador_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_usuario_id_fkey" FOREIGN KEY (usuario_id) REFERENCES bigmais_exp.usuarios_importados_dev89(usuario_id);
CREATE INDEX entregadores_cargo_id_idx ON bigmais_exp.entregadores USING btree (cargo_id);
DO $verify$ BEGIN
IF (SELECT count(*) FROM information_schema.columns WHERE table_schema='bigmais_exp' AND (table_name,column_name) IN (('acessos_auth_exp','tipo_acesso'),('catalogo_permissoes_exp','dependencias'),('catalogo_permissoes_exp','sensivel'),('entregadores','cargo_id')))<>4 THEN RAISE EXCEPTION 'Colunas incompletas'; END IF;
IF EXISTS(SELECT 1 FROM bigmais_exp.entregadores WHERE cargo_id IS NOT NULL) THEN RAISE EXCEPTION 'Cargo atribuído indevidamente'; END IF;
IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp WHERE tipo_acesso IS DISTINCT FROM CASE WHEN perfil='admin' THEN 'admin' WHEN cardinality(acoes)>0 THEN 'operacional' ELSE 'individual' END) THEN RAISE EXCEPTION 'Classificação de acesso divergente'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_consulta_privada.protocolos') AND conname='protocolos_protocolo_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: protocolos_protocolo_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.colaboradores_jornadas') AND conname='colaboradores_jornadas_loja_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: colaboradores_jornadas_loja_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.colaboradores_registros') AND conname='colaboradores_registros_loja_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: colaboradores_registros_loja_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.colaboradores_vinculos') AND conname='colaboradores_vinculos_loja_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: colaboradores_vinculos_loja_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.colaboradores_vinculos') AND conname='colaboradores_vinculos_pessoa_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: colaboradores_vinculos_pessoa_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.colaboradores_vinculos_historico') AND conname='colaboradores_vinculos_historico_loja_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: colaboradores_vinculos_historico_loja_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.colaboradores_vinculos_historico') AND conname='colaboradores_vinculos_historico_pessoa_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: colaboradores_vinculos_historico_pessoa_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.competencias_entregas_lojas_v1') AND conname='competencias_entregas_lojas_v1_loja_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: competencias_entregas_lojas_v1_loja_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.entregadores') AND conname='entregadores_cargo_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: entregadores_cargo_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.pedidos') AND conname='pedidos_loja_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: pedidos_loja_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.pedidos_itens') AND conname='pedidos_itens_produto_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: pedidos_itens_produto_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.producao_coletores_monitor_v1') AND conname='producao_coletores_monitor_v1_sessao_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: producao_coletores_monitor_v1_sessao_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.producao_designacoes') AND conname='producao_designacoes_loja_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: producao_designacoes_loja_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.producao_grupos_historico_v1') AND conname='producao_grupos_historico_v1_autor_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: producao_grupos_historico_v1_autor_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.producao_grupos_separacao_v1') AND conname='producao_grupos_separacao_v1_atualizado_por_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: producao_grupos_separacao_v1_atualizado_por_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.producao_grupos_separacao_v1') AND conname='producao_grupos_separacao_v1_loja_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: producao_grupos_separacao_v1_loja_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.producao_habilitacoes_separador_v1') AND conname='producao_habilitacoes_separador_v1_auth_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: producao_habilitacoes_separador_v1_auth_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.usuarios_importados_reconhecidos_dev17') AND conname='usuarios_importados_reconhecidos_dev17_auth_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: usuarios_importados_reconhecidos_dev17_auth_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.usuarios_importados_reconhecidos_dev17') AND conname='usuarios_importados_reconhecidos_dev17_entregador_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: usuarios_importados_reconhecidos_dev17_entregador_id_fkey'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('bigmais_exp.usuarios_importados_reconhecidos_dev17') AND conname='usuarios_importados_reconhecidos_dev17_usuario_id_fkey' AND convalidated) THEN RAISE EXCEPTION 'Restrição ausente: usuarios_importados_reconhecidos_dev17_usuario_id_fkey'; END IF;
END $verify$;
