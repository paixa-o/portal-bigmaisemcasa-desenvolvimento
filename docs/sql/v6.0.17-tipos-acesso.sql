-- Contas sem permissões operacionais não entram no portal, inclusive contas individuais legadas.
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
 IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.ativo AND (a.perfil='admin' OR cardinality(a.acoes)>0) AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id WHERE v.auth_id=v_uid AND e.status IS DISTINCT FROM 'Ativo')) THEN v_tipo:='interno';
 ELSIF EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp a JOIN bigmais_exp.entregadores e ON e.id=a.entregador_id WHERE a.auth_id=v_uid AND a.ativo AND e.status='Ativo')
 THEN v_tipo:='entregador';
 ELSE RETURN NULL; END IF;
 RETURN jsonb_build_object('auth_id',v_uid,'email',v_email,'tipo',v_tipo);
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_contexto_acesso()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;
BEGIN
 SELECT a.* INTO v_acesso FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=auth.uid() AND a.ativo AND (a.perfil='admin' OR cardinality(a.acoes)>0);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso administrativo indisponivel'; END IF;
 RETURN jsonb_build_object('nome',(select u.nome from bigmais_exp.usuarios u where u.usuario_id=v_acesso.usuario_id),'perfil',v_acesso.perfil,'acoes',v_acesso.acoes,'escopo_global',NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE NOT bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)),'lojas',
 (SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)));
END $function$;
