-- DEV: separar motivo da falta, proposta e instruções efetivamente autorizadas.
ALTER TABLE bigmais_exp.producao_acougue_sugestoes
 ADD COLUMN quantidade_autorizada numeric(14,3),
 ADD COLUMN observacao_autorizada text,
 ADD CONSTRAINT acougue_detalhes_autorizados CHECK (
  (quantidade_autorizada IS NULL AND observacao_autorizada IS NULL) OR
  (decisao_cliente='APROVADA' AND quantidade_autorizada>0 AND (unidade='KG' OR quantidade_autorizada=trunc(quantidade_autorizada)) AND observacao_autorizada IS NOT NULL AND length(observacao_autorizada)<=300));
DO $m$
DECLARE f regprocedure:='public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)'::regprocedure; s text; a text;
BEGIN
 s:=pg_get_functiondef(f);
 a:='AND s.situacao=''PENDENTE'' AND s.decisao_cliente=''AGUARDANDO'')';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato espera alterado';END IF;
 s:=replace(s,a,'AND s.situacao=''PENDENTE'' AND (s.decisao_cliente=''AGUARDANDO'' OR (s.decisao_cliente=''APROVADA'' AND s.quantidade_autorizada IS NULL)))');
 a:='AND s.decisao_cliente=''APROVADA'')';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato fila alterado';END IF;
 s:=replace(s,a,'AND s.decisao_cliente=''APROVADA'' AND s.quantidade_autorizada IS NOT NULL)');
 a:='ARRAY[''designacao_id'',''item_id'',''sugestao_id'',''decisao'']';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato decisão alterado';END IF;
 s:=replace(s,a,'ARRAY[''designacao_id'',''item_id'',''sugestao_id'',''decisao'',''quantidade_autorizada'',''observacao_autorizada'']');
 a:='IF NOT FOUND OR sug.situacao<>''PENDENTE'' OR sug.decisao_cliente<>''AGUARDANDO'' THEN RAISE EXCEPTION ''Sugestão já decidida ou indisponível'';END IF;';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato decisão existente alterado';END IF;
 s:=replace(s,a,$patch$
  IF NOT FOUND OR sug.situacao<>'PENDENTE' OR NOT (sug.decisao_cliente='AGUARDANDO' OR (sug.decisao_cliente='APROVADA' AND sug.quantidade_autorizada IS NULL AND p_dados->>'decisao'='APROVADA')) THEN RAISE EXCEPTION 'Sugestão já decidida ou indisponível';END IF;
  IF p_dados->>'decisao'='APROVADA' THEN
   IF coalesce(p_dados->>'quantidade_autorizada','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'observacao_autorizada') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Informe quantidade e instruções de preparo autorizadas';END IF;
   qtd:=(p_dados->>'quantidade_autorizada')::numeric; obs:=btrim(p_dados->>'observacao_autorizada');
   IF qtd<=0 OR (sug.unidade='UN' AND qtd<>trunc(qtd)) OR length(obs)>300 THEN RAISE EXCEPTION 'Quantidade ou instruções inválidas';END IF;
  ELSE qtd:=NULL;obs:=NULL;END IF;
$patch$);
 a:='SET decisao_cliente=p_dados->>''decisao'',decisao_em=clock_timestamp(),decisao_por=p_auth_id,';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato gravação alterado';END IF;
 s:=replace(s,a,a||'quantidade_autorizada=qtd,observacao_autorizada=obs,');
 a:='qtd,obs,p_canal,p_auth_id) RETURNING id INTO sid;';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato proposta alterado';END IF;
 s:=replace(s,a,'qtd,btrim(coalesce(p_dados->>''observacao_sugestao'','''')),p_canal,p_auth_id) RETURNING id INTO sid;');
 a:='IF length(obs)>300 THEN RAISE EXCEPTION ''Observação inválida'';END IF;';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato observação alterado';END IF;
 s:=replace(s,a,'IF length(obs)>300 OR length(coalesce(p_dados->>''observacao_sugestao'',''''))>300 THEN RAISE EXCEPTION ''Observação inválida'';END IF;');
 a:='IF NOT FOUND OR sug.situacao<>''PENDENTE'' OR sug.decisao_cliente<>''APROVADA'' THEN RAISE EXCEPTION ''Sugestão já resolvida'';END IF;';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato baixa alterado';END IF;
 s:=replace(s,a,$patch$
  IF NOT FOUND OR sug.situacao<>'PENDENTE' OR sug.decisao_cliente<>'APROVADA' OR sug.quantidade_autorizada IS NULL THEN RAISE EXCEPTION 'Sugestão ainda não liberada ou já resolvida';END IF;
  IF p_dados->>'decisao_em' IS NULL OR (p_dados->>'decisao_em')::timestamptz IS DISTINCT FROM sug.decisao_em THEN RAISE EXCEPTION 'Instruções alteradas. Atualize o painel antes de registrar';END IF;
$patch$);
 s:=replace(s,'left(sug.observacao,250)','left(sug.observacao_autorizada,250)');
 EXECUTE s;
END $m$;