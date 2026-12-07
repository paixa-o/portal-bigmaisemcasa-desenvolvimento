-- Prévia de Produção: somente administrador ativo com sessão atual.
-- Não concede acesso direto às tabelas nem permite gravação.
CREATE FUNCTION public.bigmais_exp_producao_contexto_v1()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE
 v_uid uuid:=auth.uid(); v_session text:=auth.jwt()->>'session_id'; v_lojas jsonb; v_rev bigint;
BEGIN
 IF v_uid IS NULL OR auth.jwt()->>'role' IS DISTINCT FROM 'authenticated' OR v_session IS NULL OR v_session !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso à prévia indisponível';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id=v_session::uuid AND s.user_id=v_uid AND (s.not_after IS NULL OR s.not_after>now())) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso à prévia indisponível';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso à prévia indisponível';
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'numero',l.numero,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) INTO v_lojas FROM bigmais_exp.lojas l;
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 RETURN jsonb_build_object('modo','PREVIA','gravacao_liberada',false,'revisao',v_rev::text,'lojas',v_lojas);
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_contexto_v1() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_contexto_v1() TO authenticated;
