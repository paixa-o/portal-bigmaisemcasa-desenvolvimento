-- Único adaptador de gravação para a Edge experimental.
-- Nunca conceder EXECUTE a anon/authenticated; a Edge verifica o JWT
-- e reprocessa os bytes originais antes de encaminhar o lote.
CREATE FUNCTION public.bigmais_exp_producao_importar_servidor_v1(
 p_auth_id uuid,p_session_id uuid,p_confirmacao text,p_hash_completo text,p_hash_rotas text,p_revisao bigint,p_lote jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE
 v_usuario text; v_perfil text; v_loja text; v_adicionais text[];
BEGIN
 IF p_auth_id IS NULL OR p_session_id IS NULL OR p_confirmacao IS DISTINCT FROM 'EXP' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada';
 END IF;
 -- Bloqueios de linha durante a transação: não confirmar com sessão
 -- revogada ou acesso inativado entre a verificação e a gravação.
 PERFORM 1 FROM auth.sessions s WHERE s.id=p_session_id AND s.user_id=p_auth_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada'; END IF;
 SELECT a.usuario_id,a.perfil,a.loja_id,a.lojas_adicionais INTO v_usuario,v_perfil,v_loja,v_adicionais
 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=p_auth_id AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes) FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada'; END IF;
 IF jsonb_typeof(p_lote) IS DISTINCT FROM 'array' OR octet_length(p_lote::text)>30000000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Lote inválido'; END IF;
 IF jsonb_array_length(p_lote) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Lote inválido'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x
  LEFT JOIN bigmais_exp.lojas l ON l.id=x->'pedido'->>'loja_id'
  WHERE l.id IS NULL OR NOT bigmais_exp.loja_no_escopo_exp(v_perfil,v_loja,v_adicionais,'Loja '||l.numero||' - '||l.nome))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Loja não autorizada'; END IF;
 RETURN bigmais_exp.importar_pedidos_lote_v1(p_hash_completo,p_hash_rotas,p_revisao,v_usuario,p_lote);
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_importar_servidor_v1(uuid,uuid,text,text,text,bigint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_importar_servidor_v1(uuid,uuid,text,text,text,bigint,jsonb) TO service_role;
