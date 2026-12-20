-- Apenas Supabase DEV: contexto de Produção inclui status elegíveis configuráveis (igual ao contrato oficial).
-- Não muda a autorização, a lista de lojas ou os registros comerciais.
DO $guard$ BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp_producao_contexto_v1()'::regprocedure))) IS DISTINCT FROM 'b2b2b55db4a4d10c5ca0b62f36656a12' THEN RAISE EXCEPTION 'Contexto DEV alterado: bigmais_exp_producao_contexto_v1';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp_producao_contexto_v2(uuid,uuid,text)'::regprocedure))) IS DISTINCT FROM '683128e051822b79fdc1b435e75d4681' THEN RAISE EXCEPTION 'Contexto DEV alterado: bigmais_exp_producao_contexto_v2';END IF;
END $guard$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_contexto_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 RETURN jsonb_build_object('modo','PREVIA','piloto_real',bigmais_exp.producao_piloto_real_ativo(),'gravacao_liberada',false,'revisao',v_rev::text,'lojas',v_lojas,'status_elegiveis',bigmais_exp.producao_status_elegiveis_v1());
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_contexto_v2(p_auth_id uuid, p_session_id uuid, p_area text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; v_lojas jsonb; v_rev bigint; acao text; raiz boolean;
BEGIN
 acao:=CASE p_area WHEN 'departamentos' THEN 'consultar_separacao_producao' WHEN 'designacoes' THEN 'consultar_designacoes_producao' WHEN 'mapas' THEN 'emitir_mapas_producao' WHEN 'relatorio' THEN 'consultar_relatorios_producao' WHEN 'painel' THEN 'consultar_pedidos_producao' WHEN 'importacao' THEN 'importar_pedidos_producao' ELSE NULL END;
 SELECT x.* INTO a FROM bigmais_exp.acessos_auth_exp x JOIN auth.sessions s ON s.user_id=x.auth_id WHERE x.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>now()) AND x.ativo;
 IF NOT FOUND OR acao IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 raiz:=a.tipo_acesso='admin' AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes);
 IF NOT raiz AND NOT (a.tipo_acesso='operacional' AND a.perfil IN ('atendimento','financeiro') AND NOT ('gerenciar_usuarios'=ANY(a.acoes)) AND acao=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'numero',l.numero,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) INTO v_lojas FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome);
 IF jsonb_array_length(v_lojas)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 RETURN jsonb_build_object('modo','PREVIA','piloto_real',bigmais_exp.producao_piloto_real_ativo(),'gravacao_liberada',false,'revisao',v_rev::text,'lojas',v_lojas,'status_elegiveis',bigmais_exp.producao_status_elegiveis_v1(),'area',p_area,'administrador',raiz,'acoes',to_jsonb(a.acoes));
END $function$;
DO $check$ BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp_producao_contexto_v1()'::regprocedure))) IS DISTINCT FROM '51a84de20f4fdda7e032521f2a361477' THEN RAISE EXCEPTION 'Definição difere do oficial: bigmais_exp_producao_contexto_v1';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp_producao_contexto_v2(uuid,uuid,text)'::regprocedure))) IS DISTINCT FROM '5fc17fb20abceff9fe242b02c608b3c4' THEN RAISE EXCEPTION 'Definição difere do oficial: bigmais_exp_producao_contexto_v2';END IF;
END $check$;