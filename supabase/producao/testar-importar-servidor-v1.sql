DO $test$
DECLARE u uuid; s uuid; other_id uuid; b jsonb; r jsonb; denied boolean; v bigint;
BEGIN
 IF EXISTS(SELECT 1 FROM bigmais_exp.pedidos) OR EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos) THEN RAISE EXCEPTION 'Base não vazia'; END IF;
 SELECT a.auth_id,t.id INTO STRICT u,s FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions t ON t.user_id=a.auth_id WHERE a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes) AND (t.not_after IS NULL OR t.not_after>now()) ORDER BY t.created_at DESC LIMIT 1;
 SELECT auth_id INTO STRICT other_id FROM bigmais_exp.acessos_auth_exp WHERE perfil<>'admin' AND ativo LIMIT 1;
 b:='[{"pedido":{"loja_id":"loja-9-5181","pedido_id":"999999999999999101","data_pedido":"2026-12-07","data_prevista":"2026-12-08","status_origem":"PAGAMENTO AUTORIZADO","modalidade":"ENTREGA","valor_origem":"2.50"},"detalhes":{"forma_pagamento":"PIX","status_pagamento":"PAGO"},"itens":[{"chave_item":"sku:1354","sku":"1354","descricao":"Produto fictício","unidade":"UN","qtd_origem":"1","preco_venda":"2.5000","observacao":"Teste fictício","motivo_ajuste":"Teste"}]}]'::jsonb;
 BEGIN
  r:=public.bigmais_exp_producao_importar_servidor_v1(u,s,'EXP',repeat('a',64),repeat('b',64),0,b);
  v:=(r->>'importacao_id')::bigint;
  IF (r->>'novos')::int<>1 OR NOT EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos i JOIN bigmais_exp.acessos_auth_exp a ON a.usuario_id=i.iniciado_por WHERE i.id=v AND a.auth_id=u) THEN RAISE EXCEPTION 'Gravação ou autoria incorreta'; END IF;
  r:=public.bigmais_exp_producao_importar_servidor_v1(u,s,'EXP',repeat('a',64),repeat('b',64),0,b);
  IF r->>'reenvio'<>'true' OR (r->>'importacao_id')::bigint<>v THEN RAISE EXCEPTION 'Reenvio incorreto'; END IF;
  denied:=false;BEGIN PERFORM public.bigmais_exp_producao_importar_servidor_v1(u,gen_random_uuid(),'EXP',repeat('c',64),repeat('d',64),v,b); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Sessão inexistente aceita'; END IF;
  denied:=false;BEGIN PERFORM public.bigmais_exp_producao_importar_servidor_v1(other_id,s,'EXP',repeat('c',64),repeat('d',64),v,b); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Sessão de outro usuário aceita'; END IF;
  denied:=false;BEGIN PERFORM public.bigmais_exp_producao_importar_servidor_v1(u,s,'PROD',repeat('c',64),repeat('d',64),v,b); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Confirmação não experimental aceita'; END IF;
  denied:=false;BEGIN PERFORM public.bigmais_exp_producao_importar_servidor_v1(u,s,'EXP',repeat('c',64),repeat('d',64),v,jsonb_set(b,'{0,pedido,loja_id}','"loja-inexistente"')); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Loja inexistente aceita'; END IF;
  BEGIN
   UPDATE bigmais_exp.acessos_auth_exp SET ativo=false WHERE auth_id=u;
   denied:=false;BEGIN PERFORM public.bigmais_exp_producao_importar_servidor_v1(u,s,'EXP',repeat('c',64),repeat('d',64),v,b); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
   IF NOT denied THEN RAISE EXCEPTION 'Conta inativa aceita'; END IF;
   RAISE EXCEPTION USING ERRCODE='PZ002',MESSAGE='REVERTER_ACESSO';
  EXCEPTION WHEN SQLSTATE 'PZ002' THEN NULL; END;
  RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='REVERTER_TESTE';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL; END;
 IF EXISTS(SELECT 1 FROM bigmais_exp.pedidos) OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos_itens) OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos_detalhes) OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos_historico) OR EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos) OR NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp WHERE auth_id=u AND ativo) THEN RAISE EXCEPTION 'Reversão incompleta'; END IF;
END $test$;