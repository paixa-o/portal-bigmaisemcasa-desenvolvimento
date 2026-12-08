-- DEV: reconhecimento explícito do cadastro importado, sem mesclar identidades ou credenciais.
CREATE TABLE bigmais_exp.usuarios_importados_reconhecidos_dev17(
 usuario_id text PRIMARY KEY REFERENCES bigmais_exp.usuarios_importados_dev89(usuario_id),
 auth_id uuid NOT NULL UNIQUE REFERENCES auth.users(id),
 entregador_id text NOT NULL UNIQUE REFERENCES bigmais_exp.entregadores(id),
 confirmado_por uuid NOT NULL,
 confirmado_em timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE bigmais_exp.usuarios_importados_reconhecidos_dev17 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp.usuarios_importados_reconhecidos_dev17 FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.bigmais_exp_usuarios_importados_dev89() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
BEGIN
 IF NOT bigmais_exp.raiz54(auth.uid()) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta restrita ao administrador';END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('usuario_id',i.usuario_id,'nome',i.nome,'cargo',i.cargo,'lojas',ARRAY(SELECT 'Loja '||l.numero||' - '||l.nome FROM bigmais_exp.lojas l WHERE l.id=ANY(i.lojas) ORDER BY l.numero),'admin_preservado',i.admin_preservado,'conta_vinculada',EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.usuario_id=i.usuario_id) OR EXISTS(SELECT 1 FROM bigmais_exp.usuarios_importados_reconhecidos_dev17 r JOIN bigmais_exp.acessos_entregador_exp v ON v.auth_id=r.auth_id AND v.entregador_id=r.entregador_id JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=r.auth_id WHERE r.usuario_id=i.usuario_id),'conta_existente',EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=l.auth_id JOIN bigmais_exp.acessos_entregador_exp v ON v.auth_id=a.auth_id WHERE l.login=lower(i.usuario_id))) ORDER BY i.nome),'[]'::jsonb) FROM bigmais_exp.usuarios_importados_dev89 i);
END $fn$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_reconhecer_importado_dev17(p_usuario_id text,p_chapa text,p_cpf text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_ator uuid:=auth.uid();v_sess uuid;v_importado bigmais_exp.usuarios_importados_dev89%ROWTYPE;v_auth uuid;v_func text;v_usuario text;v_atual bigmais_exp.usuarios_importados_reconhecidos_dev17%ROWTYPE;
BEGIN
 IF NOT bigmais_exp.raiz54(v_ator) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação restrita ao administrador';END IF;
 v_sess:=nullif(auth.jwt()->>'session_id','')::uuid;
 IF NOT EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=v_sess AND s.user_id=v_ator AND (s.not_after IS NULL OR s.not_after>clock_timestamp())) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sessão inválida';END IF;
 IF p_usuario_id IS NULL OR p_chapa IS NULL OR p_cpf IS NULL OR p_cpf !~ '^[0-9]{11}$' OR p_chapa !~ '^[A-Z0-9]{1,40}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Confira chapa e CPF';END IF;
 PERFORM pg_advisory_xact_lock(902038,1);PERFORM pg_advisory_xact_lock(902028,1);
 SELECT * INTO v_importado FROM bigmais_exp.usuarios_importados_dev89 WHERE usuario_id=p_usuario_id FOR UPDATE;
 IF NOT FOUND OR v_importado.admin_preservado THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Cadastro importado indisponível ou protegido';END IF;
 SELECT a.auth_id,e.id,a.usuario_id INTO v_auth,v_func,v_usuario
 FROM bigmais_exp.logins_exp l JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=l.auth_id JOIN bigmais_exp.acessos_entregador_exp v ON v.auth_id=a.auth_id JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id
 WHERE l.login=lower(p_usuario_id) AND e.chapa=p_chapa AND e.cpf=p_cpf AND a.perfil<>'admin' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.contas_teste_arquivadas_dev89 x WHERE x.auth_id=a.auth_id) FOR UPDATE OF l,a,v,e;
 IF v_auth IS NULL OR (SELECT count(*) FROM bigmais_exp.entregadores WHERE cpf=p_cpf)<>1 OR EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.usuario_id=p_usuario_id AND a.auth_id<>v_auth) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Identidade não confirmada. Confira o login, a chapa e o CPF do funcionário existente.';END IF;
 SELECT * INTO v_atual FROM bigmais_exp.usuarios_importados_reconhecidos_dev17 WHERE usuario_id=p_usuario_id;
 IF FOUND THEN
  IF v_atual.auth_id<>v_auth OR v_atual.entregador_id<>v_func THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Reconhecimento anterior divergente';END IF;
 ELSE
  INSERT INTO bigmais_exp.usuarios_importados_reconhecidos_dev17(usuario_id,auth_id,entregador_id,confirmado_por) VALUES(p_usuario_id,v_auth,v_func,v_ator);
  INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),bigmais_exp.ator54('editar_usuarios'),'reconhecerImportadoDev17',p_usuario_id,jsonb_build_object('conta',v_usuario,'funcionario',v_func)::text);
 END IF;
 RETURN jsonb_build_object('sucesso',true,'usuario_id',p_usuario_id,'auth_id',v_auth);
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_reconhecer_importado_dev17(text,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_reconhecer_importado_dev17(text,text,text) TO authenticated;
