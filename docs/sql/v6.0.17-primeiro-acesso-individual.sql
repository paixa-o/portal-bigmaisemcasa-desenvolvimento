-- Conta sem permissões operacionais permanece individual após primeiro acesso.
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
  UPDATE bigmais_exp.acessos_auth_exp SET ativo=(perfil='admin' OR cardinality(acoes)>0) WHERE auth_id=v_uid;
  UPDATE bigmais_exp.acessos_auth_exp SET lojas_adicionais=v_lojas WHERE auth_id=v_uid;
  INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_usuario,'ativarFuncionario50',v_uid::text,'sucesso');
 END IF;
 RETURN jsonb_build_object('auth_id',v_uid,'chapa',v_chapa);
END $function$;
