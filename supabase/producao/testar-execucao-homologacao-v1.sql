DO $test$
DECLARE u uuid;s uuid;r jsonb;i jsonb;v jsonb;req jsonb;id text;sep text;ok boolean;n int:=0;q text;motivo text;
BEGIN
 SELECT a.auth_id,t.id INTO STRICT u,s FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions t ON t.user_id=a.auth_id WHERE a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes) AND (t.not_after IS NULL OR t.not_after>now()) ORDER BY t.created_at DESC LIMIT 1;
 r:=public.bigmais_exp_producao_departamentos_v1(u,s,'listar','{}');
 SELECT x->>'id' INTO STRICT sep FROM jsonb_array_elements(r->'colaboradores') x WHERE x->'lojas' ? 'loja-9-5181' LIMIT 1;
 BEGIN
 FOR i IN SELECT x FROM jsonb_array_elements(r->'itens') x WHERE x->>'pedido_id'='999999999001' AND x->>'situacao_separacao'='PENDENTE' ORDER BY x->>'sku' LOOP
  n:=n+1;
  v:=public.bigmais_exp_producao_departamentos_v1(u,s,'designar',jsonb_build_object('revisao',r->>'revisao','chave',gen_random_uuid()::text,'separador',sep,'loja',i->>'loja_id','rota',i->>'rota','departamento',i->>'departamento','itens',jsonb_build_array(i->>'item_id')));
  id:=v->>'id';req:=jsonb_build_object('designacao_id',id,'item_id',i->>'item_id');
  ok:=false;BEGIN PERFORM public.bigmais_exp_producao_departamentos_v1(u,s,'concluir',req||jsonb_build_object('quantidade',i->>'qtd_origem','motivo',''));EXCEPTION WHEN raise_exception THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Conclusão sem início aceita';END IF;
  PERFORM public.bigmais_exp_producao_departamentos_v1(u,s,'iniciar',req);
  PERFORM public.bigmais_exp_producao_departamentos_v1(u,s,'iniciar',req);
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.bigmais_exp_producao_departamentos_v1(u,s,'listar','{}')->'itens') x WHERE x->>'item_id'=i->>'item_id' AND x->>'situacao_separacao'='EM_SEPARACAO') THEN RAISE EXCEPTION 'Início ausente';END IF;
  ok:=false;BEGIN PERFORM public.bigmais_exp_producao_departamentos_v1(u,s,'cancelar',jsonb_build_object('id',id));EXCEPTION WHEN raise_exception THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Cancelamento iniciado aceito';END IF;
  ok:=false;BEGIN PERFORM public.bigmais_exp_producao_departamentos_v1(u,s,'concluir',req||jsonb_build_object('quantidade','0','motivo',''));EXCEPTION WHEN raise_exception THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Divergência sem motivo aceita';END IF;
  ok:=false;BEGIN PERFORM public.bigmais_exp_producao_departamentos_v1(u,s,'concluir',req||jsonb_build_object('quantidade','999999','motivo','teste'));EXCEPTION WHEN raise_exception THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Quantidade excessiva aceita';END IF;
  q:=CASE WHEN n=1 THEN i->>'qtd_origem' ELSE '0' END;motivo:=CASE WHEN n=1 THEN '' ELSE 'Indisponível (teste)' END;
  PERFORM public.bigmais_exp_producao_departamentos_v1(u,s,'concluir',req||jsonb_build_object('quantidade',q,'motivo',motivo));
  PERFORM public.bigmais_exp_producao_departamentos_v1(u,s,'concluir',req||jsonb_build_object('quantidade',q,'motivo',motivo));
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.bigmais_exp_producao_departamentos_v1(u,s,'listar','{}')->'itens') x WHERE x->>'item_id'=i->>'item_id' AND x->>'situacao_separacao'=CASE WHEN n=1 THEN 'SEPARADO' ELSE 'DIVERGENCIA' END AND (x->>'quantidade_separada')::numeric=q::numeric) THEN RAISE EXCEPTION 'Conclusão ausente';END IF;
 END LOOP;
 IF n<>2 THEN RAISE EXCEPTION 'Amostra incompleta: %',n;END IF;
 ok:=false;BEGIN PERFORM public.bigmais_exp_producao_departamentos_v1(u,gen_random_uuid(),'iniciar',req);EXCEPTION WHEN insufficient_privilege THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Sessão inválida aceita';END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='REVERTER_TESTE';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;END;
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes) OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens) THEN RAISE EXCEPTION 'Reversão incompleta';END IF;
END $test$;
SELECT 'OK: dois itens, início, conclusão, divergência, reenvio, bloqueios e reversão' AS resultado;