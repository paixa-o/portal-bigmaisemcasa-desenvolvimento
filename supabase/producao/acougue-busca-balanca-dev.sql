-- DEV: pesquisa por código de balança (EAN sem o último dígito), sem modificar o catálogo.
DO $m$
DECLARE f regprocedure; s text; antigo text; novo text; c text;
BEGIN
 FOR f,c IN SELECT * FROM (VALUES ('public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)'::regprocedure,'codigo'),('bigmais_exp.acougue_avulsas_v1(uuid,uuid,text,jsonb,text)'::regprocedure,'v_sku')) x LOOP
  s:=pg_get_functiondef(f);
  antigo:=format('(pr.sku=%1$s OR pr.ean=%1$s OR position(lower(%1$s) in lower(pr.descricao))>0)',c);
  novo:=format('(pr.sku=%1$s OR pr.ean=%1$s OR (pr.unidade=''PESO'' AND pr.ean ~ ''^[0-9]{2,32}$'' AND %1$s ~ ''^[0-9]+$'' AND (left(pr.ean,-1)=%1$s OR (ltrim(left(pr.ean,-1),''0'')<>'''' AND ltrim(left(pr.ean,-1),''0'')=ltrim(%1$s,''0'')))) OR position(lower(%1$s) in lower(pr.descricao))>0)',c);
  IF position(antigo IN s)=0 THEN RAISE EXCEPTION 'Contrato de busca alterado: %',f;END IF;
  s:=replace(s,antigo,novo);
  IF c='codigo' THEN
   antigo:='CASE pr.unidade WHEN ''PESO'' THEN ''KG'' ELSE ''UN'' END unidade FROM bigmais_exp.produtos pr WHERE pr.unidade IN (''PESO'',''UNIDADE'') AND pr.sku~';
   novo:='CASE pr.unidade WHEN ''PESO'' THEN ''KG'' ELSE ''UN'' END unidade, CASE WHEN pr.sku=codigo OR pr.ean=codigo THEN 0 WHEN pr.unidade=''PESO'' AND pr.ean ~ ''^[0-9]{2,32}$'' AND codigo ~ ''^[0-9]+$'' AND (left(pr.ean,-1)=codigo OR (ltrim(left(pr.ean,-1),''0'')<>'''' AND ltrim(left(pr.ean,-1),''0'')=ltrim(codigo,''0''))) THEN 1 ELSE 2 END prioridade FROM bigmais_exp.produtos pr WHERE pr.unidade IN (''PESO'',''UNIDADE'') AND pr.sku~';
   IF position(antigo IN s)=0 THEN RAISE EXCEPTION 'Contrato de ordenação alterado';END IF;
   s:=replace(s,antigo,novo);
   s:=replace(s,'ORDER BY pr.descricao,pr.sku LIMIT 30) c;','ORDER BY prioridade,pr.descricao,pr.sku LIMIT 30) c;');
   s:=replace(s,'jsonb_agg(to_jsonb(c)),''[]'') INTO produtos FROM (SELECT DISTINCT pr.sku','jsonb_agg(to_jsonb(c) ORDER BY c.prioridade,c.descricao,c.sku),''[]'') INTO produtos FROM (SELECT DISTINCT pr.sku');
  ELSE
   antigo:='CASE WHEN pr.sku=v_sku OR pr.ean=v_sku THEN 0 WHEN translate(upper(pr.departamento),''Ç'',''C'')=''ACOUGUE'' THEN 1 ELSE 2 END prioridade';
   novo:='CASE WHEN pr.sku=v_sku OR pr.ean=v_sku THEN 0 WHEN pr.unidade=''PESO'' AND pr.ean ~ ''^[0-9]{2,32}$'' AND v_sku ~ ''^[0-9]+$'' AND (left(pr.ean,-1)=v_sku OR (ltrim(left(pr.ean,-1),''0'')<>'''' AND ltrim(left(pr.ean,-1),''0'')=ltrim(v_sku,''0''))) THEN 1 WHEN translate(upper(pr.departamento),''Ç'',''C'')=''ACOUGUE'' THEN 2 ELSE 3 END prioridade';
   IF position(antigo IN s)=0 THEN RAISE EXCEPTION 'Contrato de ordenação avulsa alterado';END IF;
   s:=replace(s,antigo,novo);
  END IF;
  EXECUTE s;
 END LOOP;
END $m$;