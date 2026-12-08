DO $test$
DECLARE u uuid;s uuid;r jsonb;pk text;denied boolean;
BEGIN
 SELECT a.auth_id,t.id INTO STRICT u,s FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions t ON t.user_id=a.auth_id WHERE a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes) AND (t.not_after IS NULL OR t.not_after>now()) ORDER BY t.created_at DESC LIMIT 1;
 r:=public.bigmais_exp_producao_painel_v1(u,s,'{}',NULL);
 IF r#>>'{resumo,pedidos}' IS DISTINCT FROM '2' OR r#>>'{resumo,itens}' IS DISTINCT FROM '3' OR r#>>'{resumo,elegiveis}' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Resumo incorreto';END IF;
 r:=public.bigmais_exp_producao_painel_v1(u,s,'{"loja":"loja-9-5181","status":"EM SEPARACAO","modalidade":"ENTREGA","busca":"999999999001"}',NULL);
 IF r#>>'{resumo,pedidos}' IS DISTINCT FROM '1' OR r#>>'{resumo,itens}' IS DISTINCT FROM '2' THEN RAISE EXCEPTION 'Filtro incorreto';END IF;
 pk:=r#>>'{pedidos,0,id}';
 r:=public.bigmais_exp_producao_painel_v1(u,s,'{}',pk);
 IF r#>>'{pedido,pedido_id}' IS DISTINCT FROM '999999999001' OR jsonb_array_length(r->'itens') IS DISTINCT FROM 2 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'itens') x WHERE x->>'sku'='1355' AND (x->>'qtd_origem')::numeric=1) THEN RAISE EXCEPTION 'Detalhe incorreto';END IF;
 r:=public.bigmais_exp_producao_painel_v1(u,s,'{"inicio":"2099-01-01"}',NULL);
 IF r#>>'{resumo,pedidos}' IS DISTINCT FROM '0' OR jsonb_array_length(r->'pedidos') IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Filtro vazio incorreto';END IF;
 r:=public.bigmais_exp_producao_painel_v1(u,s,'{"offset":"50"}',NULL);
 IF r#>>'{resumo,pedidos}' IS DISTINCT FROM '2' OR jsonb_array_length(r->'pedidos') IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Paginação incorreta';END IF;
 denied:=false;BEGIN PERFORM public.bigmais_exp_producao_painel_v1(u,gen_random_uuid(),'{}',NULL);EXCEPTION WHEN insufficient_privilege THEN denied:=true;END;
 IF NOT denied THEN RAISE EXCEPTION 'Sessão inválida aceita';END IF;
 denied:=false;BEGIN PERFORM public.bigmais_exp_producao_painel_v1(u,s,'{}','999999999999999999');EXCEPTION WHEN insufficient_privilege THEN denied:=true;END;
 IF NOT denied THEN RAISE EXCEPTION 'Pedido inexistente aceito';END IF;
END $test$;