-- DEV: consulta de catálogo e loja de pedido para sugestão avulsa.
DO $m$
DECLARE f regprocedure:='bigmais_exp.acougue_avulsas_v1(uuid,uuid,text,jsonb,text)'::regprocedure; s text; anchor text:=' IF p_operacao=''avulsas'' THEN'; valid text:='  IF v_q<=0 OR (v_un=''UN'' AND v_q<>trunc(v_q)) THEN RAISE EXCEPTION ''Quantidade inválida'';END IF;';
BEGIN
 s:=pg_get_functiondef(f);
 IF position(anchor IN s)=0 OR position(valid IN s)=0 THEN RAISE EXCEPTION 'Contrato alterado';END IF;
 s:=replace(s,anchor,$patch$
 IF p_operacao='consultar_avulsa' AND p_canal='GESTAO' THEN
  IF (p_dados-ARRAY['pedido','codigo'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
  PERFORM bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'designar');
  IF p_dados ? 'pedido' AND NOT p_dados ? 'codigo' THEN
   v_pedido:=coalesce(p_dados->>'pedido','');
   IF v_pedido !~ '^[0-9]{1,24}$' THEN RAISE EXCEPTION 'Pedido inválido';END IF;
   SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.loja_id),'[]') INTO r FROM (
    SELECT DISTINCT p.loja_id FROM bigmais_exp.pedidos p WHERE p.pedido_id=v_pedido AND p.loja_id=ANY(lojas) AND p.arquivo_id IS NULL
   ) x;
   RETURN jsonb_build_object('modo','PEDIDO_AVULSA','homologacao',true,'pedidos',r);
  ELSIF p_dados ? 'codigo' AND NOT p_dados ? 'pedido' THEN
   v_sku:=btrim(coalesce(p_dados->>'codigo',''));
   IF length(v_sku) NOT BETWEEN 2 AND 100 THEN RAISE EXCEPTION 'Pesquisa inválida';END IF;
   SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.prioridade,x.descricao,x.sku),'[]') INTO r FROM (
    SELECT DISTINCT pr.sku,pr.ean,pr.descricao,CASE pr.unidade WHEN 'PESO' THEN 'KG' ELSE 'UN' END unidade,
     CASE WHEN pr.sku=v_sku OR pr.ean=v_sku THEN 0 WHEN translate(upper(pr.departamento),'Ç','C')='ACOUGUE' THEN 1 ELSE 2 END prioridade
    FROM bigmais_exp.produtos pr WHERE pr.unidade IN ('PESO','UNIDADE') AND pr.sku~'^[0-9]{1,32}$' AND coalesce(pr.ean,'')<>'' AND NOT (pr.sku BETWEEN '990001' AND '990035' AND length(pr.sku)=6)
    AND (pr.sku=v_sku OR pr.ean=v_sku OR position(lower(v_sku) in lower(pr.descricao))>0)
    ORDER BY prioridade,pr.descricao,pr.sku LIMIT 30
   ) x;
   RETURN jsonb_build_object('modo','CATALOGO_AVULSA','homologacao',true,'produtos',r);
  ELSE RAISE EXCEPTION 'Pesquisa inválida';END IF;
 END IF;
$patch$||anchor);
 s:=replace(s,valid,valid||$patch$
  IF NOT EXISTS(SELECT 1 FROM bigmais_exp.produtos pr WHERE pr.sku=v_sku AND pr.ean=v_ean AND pr.descricao=v_desc AND pr.unidade=CASE v_un WHEN 'KG' THEN 'PESO' ELSE 'UNIDADE' END AND NOT (pr.sku BETWEEN '990001' AND '990035' AND length(pr.sku)=6)) THEN RAISE EXCEPTION 'Produto alterado ou não localizado; consulte o catálogo';END IF;
$patch$);
 EXECUTE s;
 f:='public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)'::regprocedure;
 s:=pg_get_functiondef(f);
 IF position('''avulsas'',''enviar_avulsa'',''resolver_avulsa''' IN s)=0 THEN RAISE EXCEPTION 'Entrada alterada';END IF;
 EXECUTE replace(s,'''avulsas'',''enviar_avulsa'',''resolver_avulsa''','''avulsas'',''enviar_avulsa'',''resolver_avulsa'',''consultar_avulsa''');
END $m$;