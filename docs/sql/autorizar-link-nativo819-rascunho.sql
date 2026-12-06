-- Rascunho: autorização do link nativo (não aplicado).
-- A função não gera códigos, não altera auth.users e não modifica permissões.
BEGIN;
CREATE OR REPLACE FUNCTION public.bigmais_exp_autorizar_link_nativo819(p_ator uuid,p_auth_id uuid,p_revisao text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_ator text; v_target bigmais_exp.acessos_auth_exp%ROWTYPE; v_login text; v_email text;
BEGIN
 IF p_ator IS NULL OR p_auth_id IS NULL OR p_ator=p_auth_id OR p_revisao IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Recuperacao nao autorizada';
 END IF;
 v_ator:=bigmais_exp.ator54('redefinir_senhas',p_ator);
 IF NOT bigmais_exp.alvo54(p_ator,p_auth_id,NULL) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Recuperacao nao autorizada'; END IF;
 SELECT * INTO v_target FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=p_auth_id FOR UPDATE;
 IF NOT FOUND OR NOT v_target.ativo OR v_target.perfil='admin' OR p_revisao IS DISTINCT FROM md5(to_jsonb(v_target)::text) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Recuperacao nao autorizada';
 END IF;
 SELECT u.email INTO v_email FROM auth.users u WHERE u.id=p_auth_id AND lower(u.email) LIKE '%@example.com';
 SELECT min(l.login) INTO v_login FROM bigmais_exp.logins_exp l WHERE l.auth_id=p_auth_id;
 IF v_email IS NULL OR v_login IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Recuperacao nao autorizada'; END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.auditoria a WHERE a.acao='autorizarLinkNativo819' AND a.referencia=v_target.usuario_id AND a.data_hora>clock_timestamp()-interval '60 seconds') THEN
  RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='Aguarde antes de solicitar outro link';
 END IF;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,'autorizarLinkNativo819',v_target.usuario_id,'autorizado');
 RETURN jsonb_build_object('auth_id',p_auth_id,'email',v_email,'login',v_login);
END;
$$;
REVOKE ALL ON FUNCTION public.bigmais_exp_autorizar_link_nativo819(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_autorizar_link_nativo819(uuid,uuid,text) TO service_role;
COMMIT;
