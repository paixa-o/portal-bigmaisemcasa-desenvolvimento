DO $test$
DECLARE u uuid;s uuid;other_id uuid;data jsonb;item jsonb;req jsonb;v jsonb;did text;ok boolean;
BEGIN
 SELECT a.auth_id,t.id INTO STRICT u,s FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions t ON t.user_id=a.auth_id WHERE a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes) AND (t.not_after IS NULL OR t.not_after>now()) ORDER BY t.created_at DESC LIMIT 1;
 data:=public.bigmais_exp_producao_departamentos_v1(u,s,'listar','{}');
 IF jsonb_array_length(data->'itens')<1152 THEN RAISE EXCEPTION 'Massa ausente';END IF;
 SELECT x INTO STRICT item FROM jsonb_array_elements(data->'itens') x WHERE x->>'pedido_id' LIKE '999999990%' AND x->>'situacao_separacao'='PENDENTE' AND x->>'loja_id'='loja-9-5181' LIMIT 1;
 SELECT a.auth_id INTO STRICT other_id FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id<>u AND a.ativo AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,item->>'loja') LIMIT 1;
 BEGIN
 v:=public.bigmais_exp_producao_departamentos_v1(u,s,'designar',jsonb_build_object('revisao',data->>'revisao','chave',gen_random_uuid()::text,'separador',other_id::text,'loja',item->>'loja_id','rota',item->>'rota','departamento',item->>'departamento','itens',jsonb_build_array(item->>'item_id')));
 req:=jsonb_build_object('designacao_id',v->>'id','item_id',item->>'item_id');
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(public.bigmais_exp_producao_coletor_v1(u,s,'listar','{}')->'itens') x WHERE x->>'item_id'=item->>'item_id') THEN RAISE EXCEPTION 'Vazamento';END IF;
 ok:=false;BEGIN PERFORM public.bigmais_exp_producao_coletor_v1(u,s,'iniciar',req);EXCEPTION WHEN raise_exception THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Execução alheia';END IF;
 PERFORM public.bigmais_exp_producao_departamentos_v1(u,s,'cancelar',jsonb_build_object('id',v->>'id'));
 v:=public.bigmais_exp_producao_departamentos_v1(u,s,'designar',jsonb_build_object('revisao',data->>'revisao','chave',gen_random_uuid()::text,'separador',u::text,'loja',item->>'loja_id','rota',item->>'rota','departamento',item->>'departamento','itens',jsonb_build_array(item->>'item_id')));
 req:=jsonb_build_object('designacao_id',v->>'id','item_id',item->>'item_id');
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.bigmais_exp_producao_coletor_v1(u,s,'listar','{}')->'itens') x WHERE x->>'item_id'=item->>'item_id' AND x->>'designacao_id'=v->>'id') THEN RAISE EXCEPTION 'Designação ausente';END IF;
 PERFORM public.bigmais_exp_producao_coletor_v1(u,s,'iniciar',req);
 PERFORM public.bigmais_exp_producao_coletor_v1(u,s,'concluir',req||jsonb_build_object('quantidade','0','motivo','Teste de indisponibilidade'));
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.bigmais_exp_producao_departamentos_v1(u,s,'listar','{}')->'itens') x WHERE x->>'item_id'=item->>'item_id' AND x->>'situacao_separacao'='DIVERGENCIA') THEN RAISE EXCEPTION 'Sincronização ausente';END IF;
 ok:=false;BEGIN PERFORM public.bigmais_exp_producao_coletor_v1(u,gen_random_uuid(),'listar','{}');EXCEPTION WHEN insufficient_privilege THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Sessão inválida';END IF;
 ok:=false;BEGIN PERFORM public.bigmais_exp_producao_coletor_v1(u,s,'cancelar','{}');EXCEPTION WHEN insufficient_privilege THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Operação administrativa liberada';END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='REVERTER';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;END;
END $test$;
SELECT 'OK: massa, isolamento, designação, execução, sincronização, sessão e bloqueio administrativo' resultado;