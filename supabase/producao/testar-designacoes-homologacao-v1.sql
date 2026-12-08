DO $test$
DECLARE u uuid;s uuid;r jsonb;v jsonb;pk text;sep text;rev text;k uuid:=gen_random_uuid();d jsonb;ok boolean;
BEGIN
 SELECT a.auth_id,t.id INTO STRICT u,s FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions t ON t.user_id=a.auth_id WHERE a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes) AND (t.not_after IS NULL OR t.not_after>now()) ORDER BY t.created_at DESC LIMIT 1;
 r:=public.bigmais_exp_producao_departamentos_v1(u,s,'listar','{}');
 IF jsonb_array_length(r->'itens')<>3 OR (SELECT count(*) FROM jsonb_array_elements(r->'itens') x WHERE x->>'situacao_separacao'='PENDENTE')<>2 THEN RAISE EXCEPTION 'Lista incorreta';END IF;
 SELECT x->>'item_id' INTO STRICT pk FROM jsonb_array_elements(r->'itens') x WHERE x->>'pedido_id'='999999999001' AND x->>'sku'='1354';
 SELECT x->>'id' INTO sep FROM jsonb_array_elements(r->'colaboradores') x WHERE x->'lojas' ? 'loja-9-5181' LIMIT 1;
 rev:=r->>'revisao';d:=jsonb_build_object('revisao',rev,'chave',k::text,'separador',sep,'loja','loja-9-5181','rota','Rota teste','departamento','MERCEARIA DOCE','itens',jsonb_build_array(pk));
 BEGIN
 ok:=false;BEGIN PERFORM public.bigmais_exp_producao_departamentos_v1(u,s,'designar',jsonb_set(d,'{revisao}','"0"'));EXCEPTION WHEN raise_exception THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Revisão antiga aceita';END IF;
 v:=public.bigmais_exp_producao_departamentos_v1(u,s,'designar',d);
 IF v->>'modo' IS DISTINCT FROM 'DESIGNACAO' OR v->>'itens' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Designação incorreta';END IF;
 r:=public.bigmais_exp_producao_departamentos_v1(u,s,'listar','{}');
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'itens') x WHERE x->>'item_id'=pk AND x->>'situacao_separacao'='DESIGNADO') THEN RAISE EXCEPTION 'Designação ausente';END IF;
 r:=public.bigmais_exp_producao_departamentos_v1(u,s,'cancelar',jsonb_build_object('id',v->>'id'));
 IF r->>'situacao' IS DISTINCT FROM 'CANCELADA' THEN RAISE EXCEPTION 'Cancelamento incorreto';END IF;
 r:=public.bigmais_exp_producao_departamentos_v1(u,s,'listar','{}');
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'itens') x WHERE x->>'item_id'=pk AND x->>'situacao_separacao'='PENDENTE') THEN RAISE EXCEPTION 'Item não liberado';END IF;
 ok:=false;BEGIN PERFORM public.bigmais_exp_producao_departamentos_v1(u,gen_random_uuid(),'listar','{}');EXCEPTION WHEN insufficient_privilege THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Sessão inválida aceita';END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='REVERTER_TESTE';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;END;
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes) OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens) THEN RAISE EXCEPTION 'Reversão incompleta';END IF;
END $test$;