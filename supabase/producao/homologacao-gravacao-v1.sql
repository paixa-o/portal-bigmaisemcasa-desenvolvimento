-- Homologação restrita a dois pares fictícios identificados por SHA-256.
CREATE FUNCTION public.bigmais_exp_producao_homologar_v1(p_auth_id uuid,p_session_id uuid,p_confirmacao text,p_hash_completo text,p_hash_rotas text,p_revisao bigint,p_lote jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE r jsonb; v_id bigint; v_reg bigmais_exp.importacoes_pedidos%ROWTYPE; v_nome text;
BEGIN
 IF p_hash_completo IS NULL OR p_hash_rotas IS NULL OR NOT ((p_hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND p_hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (p_hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND p_hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Somente arquivos de homologação autorizados'; END IF;
 IF jsonb_typeof(p_lote) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Lote inválido'; END IF;
 IF jsonb_array_length(p_lote)<>2 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x->'pedido'->>'pedido_id' IS NULL OR NOT ((x->'pedido'->>'pedido_id'='999999999001' AND x->'pedido'->>'loja_id'='loja-9-5181') OR (x->'pedido'->>'pedido_id'='999999999002' AND x->'pedido'->>'loja_id'='loja-8-3408'))) THEN RAISE EXCEPTION 'Lote fictício divergente'; END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 IF p_hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos WHERE hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb' AND status='CONCLUIDA') THEN RAISE EXCEPTION 'Importe primeiro o lote inicial de homologação'; END IF;
 r:=public.bigmais_exp_producao_importar_servidor_v1(p_auth_id,p_session_id,p_confirmacao,p_hash_completo,p_hash_rotas,p_revisao,p_lote);
 v_id:=(r->>'importacao_id')::bigint;
 SELECT * INTO STRICT v_reg FROM bigmais_exp.importacoes_pedidos WHERE id=v_id AND status='CONCLUIDA';
 SELECT u.nome INTO v_nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_reg.iniciado_por;
 RETURN r||jsonb_build_object('importacao_id',v_id::text,'concluido_em',v_reg.concluido_em,'responsavel',coalesce(v_nome,v_reg.iniciado_por),'homologacao',true);
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_homologar_v1(uuid,uuid,text,text,text,bigint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_homologar_v1(uuid,uuid,text,text,text,bigint,jsonb) TO service_role;
REVOKE EXECUTE ON FUNCTION public.bigmais_exp_producao_importar_servidor_v1(uuid,uuid,text,text,text,bigint,jsonb) FROM service_role;
CREATE FUNCTION public.bigmais_exp_producao_lotes_homologacao_v1(p_auth_id uuid,p_session_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM auth.sessions s JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=s.user_id WHERE s.id=p_session_id AND s.user_id=p_auth_id AND (s.not_after IS NULL OR s.not_after>now()) AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',i.id::text,'concluido_em',i.concluido_em,'responsavel',coalesce(u.nome,i.iniciado_por),'pedidos',i.resumo->'pedidos','itens',i.resumo->'itens','novos',i.resumo->'novos','alterados',i.resumo->'alterados','inalterados',i.resumo->'inalterados') ORDER BY i.id DESC),'[]'::jsonb)
 FROM bigmais_exp.importacoes_pedidos i LEFT JOIN bigmais_exp.usuarios u ON u.usuario_id=i.iniciado_por WHERE i.status='CONCLUIDA' AND ((i.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND i.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (i.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND i.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6')));
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_lotes_homologacao_v1(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_lotes_homologacao_v1(uuid,uuid) TO service_role;
