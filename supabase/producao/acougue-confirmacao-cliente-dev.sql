-- DEV: aprovação do cliente registrada pela gestão antes do preparo.
ALTER TABLE bigmais_exp.producao_acougue_sugestoes
 ADD COLUMN decisao_cliente text NOT NULL DEFAULT 'AGUARDANDO' CHECK (decisao_cliente IN ('AGUARDANDO','APROVADA','RECUSADA')),
 ADD COLUMN decisao_em timestamptz,
 ADD COLUMN decisao_por uuid,
 ADD CONSTRAINT acougue_decisao_auditavel CHECK ((decisao_cliente='AGUARDANDO' AND decisao_em IS NULL AND decisao_por IS NULL) OR (decisao_cliente IN ('APROVADA','RECUSADA') AND decisao_em IS NOT NULL AND decisao_por IS NOT NULL));
ALTER TABLE bigmais_exp.producao_acougue_avulsas ADD COLUMN cliente_confirmado_em timestamptz, ADD COLUMN cliente_confirmado_por uuid;
DO $m$
DECLARE f regprocedure:='public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)'::regprocedure; s text; a text; b text;
BEGIN
 s:=pg_get_functiondef(f);
 a:='WHERE s.designacao_id=de.id AND s.item_id=(x->>''item_id'')::bigint)';
 b:='WHERE s.designacao_id=de.id AND s.item_id=(x->>''item_id'')::bigint AND s.decisao_cliente=''APROVADA'')';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato da fila alterado';END IF;
 s:=replace(s,a,b);
 a:='''canal_inicio'',de.canal_inicio,''sugestoes''';
 b:='''canal_inicio'',de.canal_inicio,''aguardando_cliente'',EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes s WHERE s.designacao_id=de.id AND s.item_id=(x->>''item_id'')::bigint AND s.situacao=''PENDENTE'' AND s.decisao_cliente=''AGUARDANDO''),''sugestoes''';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato de espera alterado';END IF;
 s:=replace(s,a,b);
 a:=' IF p_operacao=''buscar'' THEN';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato de autorização alterado';END IF;
 s:=replace(s,a,$patch$
 IF gestor AND p_operacao='decidir_sugestao' THEN
  IF (p_dados-ARRAY['designacao_id','item_id','sugestao_id','decisao'])<>'{}' OR coalesce(p_dados->>'sugestao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'decisao','') NOT IN ('APROVADA','RECUSADA') THEN RAISE EXCEPTION 'Decisão inválida';END IF;
  sid:=(p_dados->>'sugestao_id')::bigint;
  SELECT * INTO sug FROM bigmais_exp.producao_acougue_sugestoes WHERE id=sid AND designacao_id=did AND item_id=iid FOR UPDATE;
  IF NOT FOUND OR sug.situacao<>'PENDENTE' OR sug.decisao_cliente<>'AGUARDANDO' THEN RAISE EXCEPTION 'Sugestão já decidida ou indisponível';END IF;
  UPDATE bigmais_exp.producao_acougue_sugestoes SET decisao_cliente=p_dados->>'decisao',decisao_em=clock_timestamp(),decisao_por=p_auth_id,
   situacao=CASE WHEN p_dados->>'decisao'='RECUSADA' THEN 'INDISPONIVEL' ELSE 'PENDENTE' END,
   concluido_em=CASE WHEN p_dados->>'decisao'='RECUSADA' THEN clock_timestamp() ELSE NULL END,
   concluido_por=CASE WHEN p_dados->>'decisao'='RECUSADA' THEN p_auth_id ELSE NULL END WHERE id=sid;
  RETURN jsonb_build_object('modo','DECISAO_CLIENTE','homologacao',true,'sugestao_id',sid::text);
 END IF;
$patch$||a);
 a:='IF NOT FOUND OR sug.situacao<>''PENDENTE'' THEN';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato de execução alterado';END IF;
 s:=replace(s,a,'IF NOT FOUND OR sug.situacao<>''PENDENTE'' OR sug.decisao_cliente<>''APROVADA'' THEN');
 EXECUTE s;
 f:='bigmais_exp.acougue_avulsas_v1(uuid,uuid,text,jsonb,text)'::regprocedure;
 s:=pg_get_functiondef(f);
 a:='(p_canal=''GESTAO'' OR v.separador_auth_id=p_auth_id)';
 b:='(p_canal=''GESTAO'' OR (v.separador_auth_id=p_auth_id AND (v.situacao<>''PENDENTE'' OR v.cliente_confirmado_em IS NOT NULL)))';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato avulsas alterado';END IF;
 s:=replace(s,a,b);
 a:='''valor_unitario'',''observacao''])';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Campos avulsos alterados';END IF;
 s:=replace(s,a,'''valor_unitario'',''observacao'',''cliente_confirmado''])');
 a:='  v_chave:=(p_dados->>''chave'')::uuid;';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato envio alterado';END IF;
 s:=replace(s,a,'  IF p_dados->''cliente_confirmado'' IS DISTINCT FROM ''true''::jsonb THEN RAISE EXCEPTION ''Confirme a autorização do cliente antes do envio'';END IF;'||chr(10)||a);
 a:='valor_unitario,observacao,criado_por)';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato insert alterado';END IF;
 s:=replace(s,a,'valor_unitario,observacao,criado_por,cliente_confirmado_em,cliente_confirmado_por)');
 a:='v_val,v_obs,p_auth_id) ON CONFLICT';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato valores alterado';END IF;
 s:=replace(s,a,'v_val,v_obs,p_auth_id,clock_timestamp(),p_auth_id) ON CONFLICT');
 a:='AND v.situacao=''PENDENTE'';';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato baixa avulsa alterado';END IF;
 s:=replace(s,a,'AND v.situacao=''PENDENTE'' AND v.cliente_confirmado_em IS NOT NULL;');
 EXECUTE s;
END $m$;