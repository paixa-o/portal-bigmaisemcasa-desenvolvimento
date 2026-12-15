-- DEV: consulta diária de eventos de preparo, sem alterar registros operacionais.
CREATE FUNCTION bigmais_exp.acougue_historico_v1(p_auth_id uuid,p_session_id uuid,p_dados jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO '' AS $f$
DECLARE dia date; inicio timestamptz; fim timestamptz; lojas text[]; r jsonb;
BEGIN
 IF NOT bigmais_exp.producao_piloto_real_ativo() OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR (p_dados-ARRAY['data'])<>'{}' OR coalesce(p_dados->>'data','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'Data inválida';END IF;
 SELECT u.lojas_adicionais INTO lojas FROM bigmais_exp.producao_identidades_separacao_v1 u JOIN auth.sessions s ON s.user_id=u.auth_id WHERE u.auth_id=p_auth_id AND u.ativo AND u.habilitado AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp());
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso não autorizado';END IF;
 dia:=(p_dados->>'data')::date;inicio:=dia::timestamp AT TIME ZONE 'America/Sao_Paulo';fim:=(dia+1)::timestamp AT TIME ZONE 'America/Sao_Paulo';
 WITH eventos AS (
 SELECT 'original:'||d.id||':'||di.item_id chave,'ORIGINAL' origem,p.pedido_id,p.loja_id,pi.descricao,pi.sku,pi.ean,di.unidade,di.quantidade solicitada,di.quantidade_separada quantidade,pi.observacao,di.concluido_em momento,
 CASE WHEN coalesce(di.quantidade_separada,0)>=di.quantidade THEN 'PREPARADO' WHEN coalesce(di.quantidade_separada,0)>0 THEN 'PARCIAL' ELSE 'INDISPONIVEL' END situacao,d.id::text designacao_id,NULL::text decisao_cliente
 FROM bigmais_exp.producao_designacoes d JOIN bigmais_exp.producao_designacao_itens di ON di.designacao_id=d.id JOIN bigmais_exp.pedidos_itens pi ON pi.id=di.item_id JOIN bigmais_exp.pedidos p ON p.id=pi.pedido_pk
 WHERE d.canal_inicio='ACOUGUE' AND d.separador_auth_id=p_auth_id AND d.loja_id=ANY(lojas) AND d.loja_id=p.loja_id AND bigmais_exp.producao_designacao_piloto_v1(d.id) AND di.concluido_em>=inicio AND di.concluido_em<fim
 UNION ALL
 SELECT 'sugestao:'||s.id,'SUGESTAO',p.pedido_id,p.loja_id,s.descricao,s.sku,s.ean,s.unidade,s.quantidade_autorizada,CASE WHEN s.situacao='PREPARADO' THEN coalesce(s.quantidade_autorizada,s.quantidade) ELSE 0 END,s.observacao_autorizada,s.concluido_em,
 CASE WHEN s.decisao_cliente='RECUSADA' THEN 'RECUSADA' ELSE s.situacao END,d.id::text,s.decisao_cliente
 FROM bigmais_exp.producao_acougue_sugestoes s JOIN bigmais_exp.producao_designacoes d ON d.id=s.designacao_id JOIN bigmais_exp.pedidos_itens pi ON pi.id=s.item_id JOIN bigmais_exp.pedidos p ON p.id=pi.pedido_pk
 WHERE d.canal_inicio='ACOUGUE' AND d.separador_auth_id=p_auth_id AND d.loja_id=ANY(lojas) AND d.loja_id=p.loja_id AND bigmais_exp.producao_designacao_piloto_v1(d.id) AND s.concluido_em>=inicio AND s.concluido_em<fim
 UNION ALL
 SELECT 'avulsa:'||v.id,'AVULSA',v.pedido_id,v.loja_id,v.descricao,v.sku,v.ean,v.unidade,v.quantidade,CASE WHEN v.situacao='PREPARADO' THEN v.quantidade ELSE 0 END,v.observacao,v.concluido_em,v.situacao,NULL::text,CASE WHEN v.cliente_confirmado_em IS NOT NULL THEN 'APROVADA' ELSE NULL END
 FROM bigmais_exp.producao_acougue_avulsas v WHERE v.separador_auth_id=p_auth_id AND v.loja_id=ANY(lojas) AND v.concluido_em>=inicio AND v.concluido_em<fim
 ) SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY momento DESC,chave),'[]') INTO r FROM eventos e;
 RETURN jsonb_build_object('modo','HISTORICO_ACOUGUE','homologacao',true,'data',dia,'eventos',r);
END $f$;
REVOKE ALL ON FUNCTION bigmais_exp.acougue_historico_v1(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
DO $m$ DECLARE f regprocedure:='public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)'::regprocedure;s text;a text;
BEGIN
 s:=pg_get_functiondef(f);
 a:='gestor:=p_canal=''GESTAO'';';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato alterado';END IF;
 s:=replace(s,a,a||E'\n IF p_operacao=''historico'' AND p_canal=''ACOUGUE'' THEN RETURN bigmais_exp.acougue_historico_v1(p_auth_id,p_session_id,p_dados);END IF;');
 a:='(coalesce(p_dados->>''pedido'','''')='''' AND d.finalizado_em IS NULL OR p.pedido_id=p_dados->>''pedido'')';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato gestão alterado';END IF;
 s:=replace(s,a,'(coalesce(p_dados->>''pedido'','''')='''' AND (d.finalizado_em IS NULL OR d.finalizado_em >= date_trunc(''day'',now() AT TIME ZONE ''America/Sao_Paulo'') AT TIME ZONE ''America/Sao_Paulo'') OR p.pedido_id=p_dados->>''pedido'')');
 EXECUTE s;
END $m$;