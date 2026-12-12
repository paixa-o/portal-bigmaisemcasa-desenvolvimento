-- Paridade de segurança com produção; mantém o domínio de teste e não replica dados.
CREATE OR REPLACE FUNCTION public.bigmais_exp_admin_aplicar_modelo(p_auth_id uuid, p_revisao_acesso text, p_modelo_id uuid, p_revisao_modelo uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET "TimeZone" TO 'UTC'
AS $function$
DECLARE v_ator text; a bigmais_exp.acessos_auth_exp%ROWTYPE; b bigmais_exp.acessos_auth_exp%ROWTYPE; m bigmais_exp.modelos_perfil_exp%ROWTYPE; v bigmais_exp.perfil_aplicado_dev7%ROWTYPE; extras text[]; novas text[]; nome text; res jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Use READ COMMITTED'; END IF;
 PERFORM pg_advisory_xact_lock(902038,1);
 v_ator:=bigmais_exp.ator54('gerenciar_perfis');PERFORM bigmais_exp.ator54('editar_usuarios');PERFORM bigmais_exp.alvo54(auth.uid(),p_auth_id,NULL);
 SELECT * INTO a FROM bigmais_exp.acessos_auth_exp WHERE auth_id=p_auth_id FOR UPDATE;
 IF NOT FOUND OR a.tipo_acesso<>'operacional' OR NOT a.ativo OR p_auth_id=auth.uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Conta operacional ativa exigida';END IF;
 IF p_revisao_acesso IS DISTINCT FROM md5(to_jsonb(a)::text) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Acesso alterado. Atualize a lista'; END IF;
 SELECT * INTO m FROM bigmais_exp.modelos_perfil_exp WHERE id=p_modelo_id AND ativo AND revisao=p_revisao_modelo FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Modelo alterado ou inativo';END IF;
 SELECT * INTO v FROM bigmais_exp.perfil_aplicado_dev7 WHERE auth_id=p_auth_id;
 extras:=CASE WHEN v.modelo_id IS NULL THEN ARRAY[]::text[] ELSE ARRAY(SELECT x FROM unnest(a.acoes) x WHERE NOT x=ANY(v.base_acoes)) END;
 novas:=ARRAY(SELECT DISTINCT x FROM unnest(m.acoes||extras) x ORDER BY x);
 IF cardinality(novas)=0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Perfil operacional sem permissões';END IF;
 SELECT u.nome INTO STRICT nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=a.usuario_id;
 PERFORM bigmais_exp.alvo54(auth.uid(),p_auth_id,novas);
 res:=public.bigmais_exp_salvar_tipo_acesso_dev20(p_auth_id,p_revisao_acesso,nome,m.base,a.loja_id,novas,true,m.id,m.revisao,'operacional');
 SELECT * INTO STRICT b FROM bigmais_exp.acessos_auth_exp WHERE auth_id=p_auth_id;
 IF b.loja_id IS DISTINCT FROM a.loja_id OR b.lojas_adicionais IS DISTINCT FROM a.lojas_adicionais OR b.acoes IS DISTINCT FROM novas THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Escopo divergente';END IF;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,'aplicarModeloPerfilExp',a.usuario_id,jsonb_build_object('modelo',m.id,'revisao_modelo',m.revisao,'antes',to_jsonb(a),'depois',to_jsonb(b))::text);
 RETURN res||jsonb_build_object('modelo_id',m.id,'acoes',b.acoes,'lojas_adicionais',b.lojas_adicionais);
END $function$;

CREATE OR REPLACE FUNCTION bigmais_exp.identidade_entrega48()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT e.id FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id
 WHERE v.auth_id=auth.uid() AND v.ativo AND e.status='Ativo' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v.auth_id AND a.tipo_acesso IS DISTINCT FROM 'individual' AND NOT a.ativo);
$function$;

CREATE OR REPLACE FUNCTION bigmais_exp.validar_escopo_exp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_status text;
BEGIN
 SELECT e.status INTO v_status FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id WHERE v.auth_id=NEW.auth_id;
 IF v_status IS NOT NULL AND v_status<>'Ativo' AND NEW.ativo THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Funcionário inativo: reative o cadastro antes do acesso ao portal';END IF;
 -- Permissões, perfil não administrativo e suspensão não alteram escopo.
 IF TG_OP='UPDATE' THEN
  IF NEW.loja_id IS DISTINCT FROM OLD.loja_id AND NEW.lojas_adicionais IS NOT DISTINCT FROM OLD.lojas_adicionais THEN NEW.lojas_adicionais:=ARRAY[]::text[]; END IF;
 END IF;
 IF NEW.lojas_adicionais IS NULL OR cardinality(NEW.lojas_adicionais)>100 OR
  (cardinality(NEW.lojas_adicionais)>0 AND (array_ndims(NEW.lojas_adicionais) IS DISTINCT FROM 1 OR array_lower(NEW.lojas_adicionais,1) IS DISTINCT FROM 1)) OR
  array_position(NEW.lojas_adicionais,NULL::text) IS NOT NULL OR
  (SELECT count(DISTINCT x) FROM unnest(NEW.lojas_adicionais) x)<>cardinality(NEW.lojas_adicionais) OR
  EXISTS(SELECT 1 FROM unnest(NEW.lojas_adicionais) x WHERE x=NEW.loja_id OR NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE l.id=x)) OR
  (NEW.perfil='admin' AND cardinality(NEW.lojas_adicionais)>0)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Escopo de lojas invalido'; END IF;
 RETURN NEW;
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
 ELSIF EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp a JOIN bigmais_exp.entregadores e ON e.id=a.entregador_id WHERE a.auth_id=v_uid AND a.ativo AND e.status='Ativo') AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.tipo_acesso IS DISTINCT FROM 'individual') THEN v_tipo:='entregador';
 ELSE RETURN NULL; END IF;
 RETURN jsonb_build_object('auth_id',v_uid,'email',v_email,'tipo',v_tipo);
END $function$;

REVOKE EXECUTE ON FUNCTION public.bigmais_exp_editar_dev_trc(text,text,jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_admin_salvar_modelo(uuid,uuid,text,text,text[],boolean) TO authenticated;
