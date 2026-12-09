# Ativação de leitura — 36 ações (DEV)

Migração candidata, não executar até confirmação do GitHub Pages e da Edge com modo de escrita v2 desativado. O administrador preserva escopo global e recebe as cinco novas ações de consulta; nenhuma conta operacional ou perfil existente recebe nova ação automaticamente. Três ações de escrita ainda não pertencem ao catálogo ativo. O contexto emite marcador leitura-v2 para a versão compatível do cliente. Clientes antigos devem recarregar e entrar novamente. Ensaio com rollback: catálogo 36, cinco permissões de leitura e três escritas recusadas.

```sql
CREATE OR REPLACE FUNCTION bigmais_exp.acoes_perfil_base_exp(p_perfil text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 SELECT CASE p_perfil
 WHEN 'admin' THEN ARRAY['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','consultar_entregas','criar_entregas','editar_entregas','excluir_entregas','fechar_competencias','gerenciar_usuarios']::text[] || ARRAY['consultar_lojas','cadastrar_lojas','editar_lojas','consultar_entregadores','cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas']::text[] || ARRAY['concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro','emitir_relatorios']::text[] || ARRAY['consultar_usuarios','cadastrar_usuarios','editar_usuarios','inativar_usuarios','redefinir_senhas','gerenciar_perfis']::text[] || ARRAY['consultar_separacao_producao','consultar_designacoes_producao','emitir_mapas_producao','consultar_relatorios_producao','consultar_pedidos_producao']::text[]
 WHEN 'atendimento' THEN ARRAY['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','consultar_entregas','criar_entregas','editar_entregas','excluir_entregas']::text[]
 WHEN 'financeiro' THEN ARRAY['consultar','encaminhar_financeiro','concluir_estorno']::text[]
 ELSE NULL::text[] END;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.validar_acoes_admin_exp(p_perfil text, p_loja_id text, p_acoes text[])
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE v_todas text[]:=bigmais_exp.acoes_perfil_base_exp('admin'); v_acoes text[];
BEGIN
 IF p_perfil IS NULL OR p_perfil NOT IN ('admin','atendimento','financeiro') OR p_acoes IS NULL OR cardinality(p_acoes) NOT BETWEEN 0 AND 36 OR (cardinality(p_acoes)>0 AND (array_ndims(p_acoes) IS DISTINCT FROM 1 OR array_lower(p_acoes,1) IS DISTINCT FROM 1)) OR array_position(p_acoes,NULL::text) IS NOT NULL OR NOT (p_acoes <@ v_todas)
 OR (SELECT count(DISTINCT x) FROM unnest(p_acoes) x)<>cardinality(p_acoes)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Perfil ou permissoes invalidas'; END IF;
 SELECT coalesce(array_agg(x ORDER BY x),ARRAY[]::text[]) INTO v_acoes FROM unnest(p_acoes) x;
 IF p_perfil='admin' THEN
  IF p_loja_id IS NOT NULL OR NOT (v_todas <@ v_acoes) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Administrador exige todas as permissoes e escopo global'; END IF;
 ELSE
  IF p_loja_id IS NULL OR NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE l.id=p_loja_id)
  OR 'gerenciar_usuarios'=ANY(v_acoes)
  OR (v_acoes && ARRAY['consultar_usuarios','cadastrar_usuarios','editar_usuarios','inativar_usuarios','redefinir_senhas','gerenciar_perfis']::text[] AND NOT ('consultar_usuarios'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro']::text[] AND NOT ('consultar'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['cadastrar_lojas','editar_lojas'] AND NOT ('consultar_lojas'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas'] AND NOT ('consultar_entregadores'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['criar_entregas','editar_entregas','excluir_entregas','fechar_competencias','emitir_relatorios']::text[] AND NOT ('consultar_entregas'=ANY(v_acoes)))
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Loja ou dependencias das permissoes invalidas'; END IF;
 END IF;
 RETURN v_acoes;
END $function$;
ALTER TABLE bigmais_exp.acessos_auth_exp DROP CONSTRAINT acessos_auth_exp_acoes_check;
ALTER TABLE bigmais_exp.acessos_auth_exp ADD CONSTRAINT acessos_auth_exp_acoes_check CHECK (cardinality(acoes) BETWEEN 0 AND 36 AND acoes <@ bigmais_exp.acoes_perfil_base_exp('admin'));
ALTER TABLE bigmais_exp.modelos_perfil_exp DROP CONSTRAINT exp54_modelo_acoes_ck;
ALTER TABLE bigmais_exp.modelos_perfil_exp ADD CONSTRAINT exp54_modelo_acoes_ck CHECK (cardinality(acoes) BETWEEN 0 AND 36);
INSERT INTO bigmais_exp.catalogo_permissoes_exp(codigo,modulo,descricao,escopo,estado) VALUES
('consultar_separacao_producao','Producao','Consultar separação','loja','existente'),
('consultar_designacoes_producao','Producao','Consultar designações','loja','existente'),
('emitir_mapas_producao','Producao','Emitir mapas de produção','loja','existente'),
('consultar_relatorios_producao','Producao','Consultar relatórios','loja','existente'),
('consultar_pedidos_producao','Producao','Consultar pedidos','loja','existente');
UPDATE bigmais_exp.acessos_auth_exp SET acoes=bigmais_exp.acoes_perfil_base_exp('admin') WHERE perfil='admin' AND 'gerenciar_usuarios'=ANY(acoes);
CREATE OR REPLACE FUNCTION public.bigmais_exp_contexto_acesso()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;
BEGIN
 SELECT a.* INTO v_acesso FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=auth.uid() AND a.ativo AND a.tipo_acesso IN ('operacional','admin');
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso administrativo indisponivel'; END IF;
 RETURN jsonb_build_object('producao_catalogo','leitura-v2','nome',(select u.nome from bigmais_exp.usuarios u where u.usuario_id=v_acesso.usuario_id),'perfil',v_acesso.perfil,'acoes',v_acesso.acoes,'escopo_global',NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE NOT bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)),'lojas',
 (SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)));
END $function$;
```
