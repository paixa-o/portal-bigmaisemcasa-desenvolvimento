-- Classificação persistida, sem depender de ativo/inativo. Cadastros sem credencial são individuais.
ALTER TABLE bigmais_exp.acessos_auth_exp ADD COLUMN tipo_acesso text GENERATED ALWAYS AS (CASE WHEN perfil='admin' THEN 'admin' WHEN cardinality(acoes)>0 THEN 'operacional' ELSE 'individual' END) STORED;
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
 RETURN jsonb_build_object('nome',(select u.nome from bigmais_exp.usuarios u where u.usuario_id=v_acesso.usuario_id),'perfil',v_acesso.perfil,'acoes',v_acesso.acoes,'escopo_global',NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE NOT bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)),'lojas',
 (SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)));
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_resolver_login_servidor(p_login text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_login text:=lower(btrim(p_login)); v_uid uuid; v_email text; v_tipo text;
BEGIN
 IF v_login IS NULL OR v_login !~ '^[a-z0-9][a-z0-9._@-]{0,119}$' THEN RETURN NULL; END IF;
 SELECT l.auth_id INTO v_uid FROM bigmais_exp.logins_exp l WHERE l.login=v_login;
 IF v_uid IS NULL AND v_login ~ '^[a-z0-9][a-z0-9._-]{0,63}$' THEN
  SELECT u.id INTO v_uid FROM auth.users u WHERE lower(u.email)=v_login||'@example.com'
   AND NOT EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l WHERE l.auth_id=u.id);
 END IF;
 IF v_uid IS NULL OR EXISTS(SELECT 1 FROM bigmais_exp.ativacoes_funcionario50 a WHERE a.auth_id=v_uid AND a.usado_em IS NULL) THEN RETURN NULL; END IF;
 SELECT u.email INTO v_email FROM auth.users u WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL AND lower(u.email) LIKE '%@example.com';
 IF v_email IS NULL THEN RETURN NULL; END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.ativo AND a.tipo_acesso IN ('operacional','admin') AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id WHERE v.auth_id=v_uid AND e.status IS DISTINCT FROM 'Ativo')) THEN v_tipo:='interno';
 ELSIF EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp a JOIN bigmais_exp.entregadores e ON e.id=a.entregador_id WHERE a.auth_id=v_uid AND a.ativo AND e.status='Ativo')
 THEN v_tipo:='entregador';
 ELSE RETURN NULL; END IF;
 RETURN jsonb_build_object('auth_id',v_uid,'email',v_email,'tipo',v_tipo);
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_admin_listar_acessos()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM bigmais_exp.ator54('consultar_usuarios');
 RETURN jsonb_build_object(
 'contas',(SELECT coalesce(jsonb_agg(jsonb_build_object('auth_id',a.auth_id,'usuario_id',a.usuario_id,'email',CASE WHEN bigmais_exp.raiz54(auth.uid()) THEN u.email ELSE '' END,'login',coalesce((SELECT l.login FROM bigmais_exp.logins_exp l WHERE l.auth_id=a.auth_id ORDER BY (l.login=u.raw_app_meta_data->>'bigmais_exp_login') DESC NULLS LAST,(l.login=a.usuario_id) DESC,l.login LIMIT 1),split_part(u.email,'@',1)),'nome',v.nome,'perfil',a.perfil,'tipo_acesso',a.tipo_acesso,'loja_id',a.loja_id,'lojas_adicionais',a.lojas_adicionais,'ativo',a.ativo,'acoes',a.acoes,'revisao',md5(to_jsonb(a)::text),'propria',a.auth_id=auth.uid()) ORDER BY u.email),'[]'::jsonb) FROM bigmais_exp.acessos_auth_exp a JOIN auth.users u ON u.id=a.auth_id JOIN bigmais_exp.usuarios v ON v.usuario_id=a.usuario_id),
 'pendentes',(SELECT coalesce(jsonb_agg(jsonb_build_object('auth_id',u.id,'email',u.email) ORDER BY u.email),'[]'::jsonb) FROM auth.users u WHERE bigmais_exp.raiz54(auth.uid()) AND lower(u.email) LIKE '%@example.com' AND u.email_confirmed_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=u.id) AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp e WHERE e.auth_id=u.id)),
 'lojas',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) FROM bigmais_exp.lojas l),
 'perfis',(SELECT jsonb_agg(jsonb_build_object('id',x,'acoes',bigmais_exp.acoes_perfil_base_exp(x))) FROM unnest(ARRAY['admin','atendimento','financeiro']) x));
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_funcionarios50()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM bigmais_exp.ator54('consultar_usuarios');
 RETURN (SELECT coalesce(jsonb_agg(q.val||jsonb_build_object('tipo_acesso',coalesce((SELECT a.tipo_acesso FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=(q.val->>'auth_id')::uuid),'individual'),'nome_exibicao',(SELECT u.nome FROM bigmais_exp.acessos_auth_exp a JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id WHERE a.auth_id=(q.val->>'auth_id')::uuid),'separador_habilitado',coalesce((SELECT h.habilitado FROM bigmais_exp.producao_habilitacoes_separador_v1 h WHERE h.auth_id=(q.val->>'auth_id')::uuid),false),'separador_ativo',coalesce((SELECT h.ativo FROM bigmais_exp.producao_identidades_separacao_v1 h WHERE h.auth_id=(q.val->>'auth_id')::uuid),false),'cpf',e.cpf,'telefone',e.telefone,'lojas',e.lojas_funcionais,'ativacao_pendente',EXISTS(SELECT 1 FROM bigmais_exp.ativacoes_funcionario50 a WHERE a.auth_id=(q.val->>'auth_id')::uuid AND a.usado_em IS NULL)) ORDER BY q.ord),'[]'::jsonb)
 FROM jsonb_array_elements(public.bigmais_exp_funcionarios48()) WITH ORDINALITY q(val,ord) LEFT JOIN bigmais_exp.entregadores e ON e.id=q.val->>'entregador_id');
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_ativacao50(p_login text, p_codigo text, p_fase text, p_uid uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_uid uuid; v_chapa text; v_lojas text[]; v_usuario text;
BEGIN
 IF p_login IS NULL OR p_login !~ '^[a-z0-9][a-z0-9._@-]{0,119}$' OR p_codigo IS NULL OR p_codigo !~ '^[a-f0-9]{32}$' OR p_fase IS NULL OR p_fase NOT IN ('verificar','consumir') THEN RETURN NULL; END IF;
 SELECT a.auth_id,e.chapa,c.lojas_adicionais,c.usuario_id INTO v_uid,v_chapa,v_lojas,v_usuario FROM bigmais_exp.ativacoes_funcionario50 a JOIN bigmais_exp.logins_exp l ON l.auth_id=a.auth_id JOIN bigmais_exp.acessos_auth_exp c ON c.auth_id=a.auth_id JOIN bigmais_exp.acessos_entregador_exp v ON v.auth_id=a.auth_id JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id
 WHERE l.login=p_login AND a.usado_em IS NULL AND a.expira_em>clock_timestamp() AND a.codigo_hash=encode(sha256(convert_to(p_codigo,'UTF8')),'hex') AND NOT c.ativo AND v.ativo AND e.status='Ativo' FOR UPDATE OF a,c;
 IF v_uid IS NULL OR (p_fase='consumir' AND p_uid IS DISTINCT FROM v_uid) THEN RETURN NULL; END IF;
 IF p_fase='consumir' THEN
  UPDATE bigmais_exp.ativacoes_funcionario50 SET usado_em=clock_timestamp() WHERE auth_id=v_uid;
  UPDATE bigmais_exp.acessos_auth_exp SET ativo=(tipo_acesso IN ('operacional','admin')) WHERE auth_id=v_uid;
  UPDATE bigmais_exp.acessos_auth_exp SET lojas_adicionais=v_lojas WHERE auth_id=v_uid;
  INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_usuario,'ativarFuncionario50',v_uid::text,'sucesso');
 END IF;
 RETURN jsonb_build_object('auth_id',v_uid,'chapa',v_chapa);
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_salvar_tipo_acesso_dev20(p_auth_id uuid,p_revisao text,p_nome text,p_perfil text,p_loja_id text,p_acoes text[],p_ativo boolean,p_modelo_id uuid,p_revisao_modelo uuid,p_tipo_acesso text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE res jsonb; atual text; a bigmais_exp.acessos_auth_exp%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso negado';END IF;
 PERFORM pg_advisory_xact_lock(902038,1);
 SELECT * INTO a FROM bigmais_exp.acessos_auth_exp WHERE auth_id=p_auth_id FOR UPDATE;
 IF p_tipo_acesso IS NULL OR p_tipo_acesso NOT IN ('individual','operacional','admin') OR p_acoes IS NULL OR p_ativo IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Tipo inválido';END IF;
 IF p_tipo_acesso IS DISTINCT FROM a.tipo_acesso AND NOT bigmais_exp.raiz54(auth.uid()) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Alteração de tipo restrita à administração global';END IF;
 IF p_tipo_acesso='individual' AND (p_perfil='admin' OR cardinality(p_acoes)<>0 OR p_ativo OR p_modelo_id IS NOT NULL OR p_revisao_modelo IS NOT NULL) OR p_tipo_acesso='operacional' AND (p_perfil='admin' OR cardinality(p_acoes)=0) OR p_tipo_acesso='admin' AND (p_perfil<>'admin' OR p_modelo_id IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Tipo incompatível com as permissões';END IF;
 res:=public.bigmais_exp_admin_salvar_acesso_dev7(p_auth_id,p_revisao,p_nome,p_perfil,p_loja_id,p_acoes,p_ativo,p_modelo_id,p_revisao_modelo);
 SELECT tipo_acesso INTO atual FROM bigmais_exp.acessos_auth_exp WHERE auth_id=p_auth_id;
 IF atual IS DISTINCT FROM p_tipo_acesso THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Classificação divergente';END IF;
 RETURN res||jsonb_build_object('tipo_acesso',atual);
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_salvar_tipo_acesso_dev20(uuid,text,text,text,text,text[],boolean,uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_salvar_tipo_acesso_dev20(uuid,text,text,text,text,text[],boolean,uuid,uuid,text) TO authenticated;

-- Mesmo mecanismo de vínculo para o caminho antigo de aplicação de modelo.
CREATE OR REPLACE FUNCTION public.bigmais_exp_admin_aplicar_modelo(p_auth_id uuid,p_revisao_acesso text,p_modelo_id uuid,p_revisao_modelo uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' SET "TimeZone" TO 'UTC' AS $fn$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; b bigmais_exp.acessos_auth_exp%ROWTYPE; m bigmais_exp.modelos_perfil_exp%ROWTYPE; v bigmais_exp.perfil_aplicado_dev7%ROWTYPE; extras text[]; novas text[]; nome text; res jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(902038,1);
 PERFORM bigmais_exp.ator54('gerenciar_perfis');PERFORM bigmais_exp.ator54('editar_usuarios');PERFORM bigmais_exp.alvo54(auth.uid(),p_auth_id,NULL);
 SELECT * INTO a FROM bigmais_exp.acessos_auth_exp WHERE auth_id=p_auth_id FOR UPDATE;
 IF NOT FOUND OR a.tipo_acesso<>'operacional' OR NOT a.ativo OR p_auth_id=auth.uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Conta operacional ativa exigida';END IF;
 SELECT * INTO m FROM bigmais_exp.modelos_perfil_exp WHERE id=p_modelo_id AND ativo AND revisao=p_revisao_modelo FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Modelo alterado ou inativo';END IF;
 SELECT * INTO v FROM bigmais_exp.perfil_aplicado_dev7 WHERE auth_id=p_auth_id;
 extras:=CASE WHEN v.modelo_id IS NULL THEN ARRAY[]::text[] ELSE ARRAY(SELECT x FROM unnest(a.acoes) x WHERE NOT x=ANY(v.base_acoes)) END;
 novas:=ARRAY(SELECT DISTINCT x FROM unnest(m.acoes||extras) x ORDER BY x);
 IF cardinality(novas)=0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Perfil operacional sem permissões';END IF;
 SELECT u.nome INTO STRICT nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=a.usuario_id;
 res:=public.bigmais_exp_salvar_tipo_acesso_dev20(p_auth_id,p_revisao_acesso,nome,m.base,a.loja_id,novas,true,m.id,m.revisao,'operacional');
 SELECT * INTO STRICT b FROM bigmais_exp.acessos_auth_exp WHERE auth_id=p_auth_id;
 IF b.loja_id IS DISTINCT FROM a.loja_id OR b.lojas_adicionais IS DISTINCT FROM a.lojas_adicionais THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Escopo divergente';END IF;
 RETURN res||jsonb_build_object('modelo_id',m.id,'acoes',b.acoes,'lojas_adicionais',b.lojas_adicionais);
END $fn$;
