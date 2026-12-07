DO $test$
DECLARE u uuid;s uuid;b jsonb;c jsonb;r jsonb;v bigint;w bigint;ok boolean;h1 text:='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed';r1 text:='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb';h2 text:='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001';r2 text:='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6';
BEGIN
 IF EXISTS(SELECT 1 FROM bigmais_exp.pedidos) OR EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos) THEN RAISE EXCEPTION 'Base não vazia'; END IF;
 SELECT a.auth_id,t.id INTO STRICT u,s FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions t ON t.user_id=a.auth_id WHERE a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes) AND (t.not_after IS NULL OR t.not_after>now()) ORDER BY t.created_at DESC LIMIT 1;
 b:='[{"pedido":{"loja_id":"loja-9-5181","pedido_id":"999999999001","data_pedido":"2026-12-07","data_prevista":"2026-12-08","status_origem":"EM SEPARACAO","modalidade":"ENTREGA","valor_origem":"8.99"},"detalhes":{},"itens":[{"chave_item":"sku:1354","sku":"1354","descricao":"Fictício","unidade":"UN","qtd_origem":"1"},{"chave_item":"sku:1355","sku":"1355","descricao":"Fictício","unidade":"UN","qtd_origem":"2"}]},{"pedido":{"loja_id":"loja-8-3408","pedido_id":"999999999002","data_pedido":"2026-12-07","data_prevista":"2026-12-08","status_origem":"ENTREGUE","modalidade":"RETIRADA"},"detalhes":{},"itens":[{"chave_item":"sku:1354","sku":"1354","descricao":"Fictício","unidade":"UN","qtd_origem":"1"}]}]'::jsonb;
 c:=jsonb_set(jsonb_set(b,'{0,itens,1,qtd_origem}','"1"'),'{0,pedido,valor_origem}','"6.99"');
 BEGIN
  ok:=false;BEGIN PERFORM public.bigmais_exp_producao_homologar_v1(u,s,'EXP',repeat('a',64),r1,0,b);EXCEPTION WHEN insufficient_privilege THEN ok:=true;END;
  IF NOT ok THEN RAISE EXCEPTION 'Hash externo aceito';END IF;
  ok:=false;BEGIN PERFORM public.bigmais_exp_producao_homologar_v1(u,s,'EXP',h2,r2,0,c);EXCEPTION WHEN raise_exception THEN ok:=true;END;
  IF NOT ok THEN RAISE EXCEPTION 'Ajuste fora de ordem aceito';END IF;
  r:=public.bigmais_exp_producao_homologar_v1(u,s,'EXP',h1,r1,0,b);v:=(r->>'importacao_id')::bigint;
  IF (r->>'novos')::int<>2 OR (r->>'itens')::int<>3 OR r->>'homologacao'<>'true' OR r->>'responsavel' IS NULL OR r->>'concluido_em' IS NULL THEN RAISE EXCEPTION 'Cadastro inicial divergente';END IF;
  r:=public.bigmais_exp_producao_homologar_v1(u,s,'EXP',h1,r1,v,b);
  IF r->>'reenvio'<>'true' OR (r->>'importacao_id')::bigint<>v THEN RAISE EXCEPTION 'Reenvio divergente';END IF;
  r:=public.bigmais_exp_producao_homologar_v1(u,s,'EXP',h2,r2,v,c);w:=(r->>'importacao_id')::bigint;
  IF (r->>'alterados')::int<>1 OR (r->>'inalterados')::int<>1 OR (r->>'novos')::int<>0 THEN RAISE EXCEPTION 'Ajuste divergente';END IF;
  r:=public.bigmais_exp_producao_homologar_v1(u,s,'EXP',h1,r1,w,b);
  IF r->>'reenvio'<>'true' OR NOT EXISTS(SELECT 1 FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE p.pedido_id='999999999001' AND i.sku='1355' AND i.qtd_origem=1) THEN RAISE EXCEPTION 'Reenvio antigo reverteu ajuste';END IF;
  r:=public.bigmais_exp_producao_lotes_homologacao_v1(u,s);
  IF jsonb_array_length(r)<>2 OR r->0->>'id'<>w::text OR (SELECT count(*) FROM bigmais_exp.pedidos)<>2 OR (SELECT count(*) FROM bigmais_exp.pedidos_itens)<>3 OR (SELECT count(*) FROM bigmais_exp.pedidos_historico)<>3 THEN RAISE EXCEPTION 'Histórico divergente';END IF;
  ok:=false;BEGIN PERFORM public.bigmais_exp_producao_lotes_homologacao_v1(u,gen_random_uuid());EXCEPTION WHEN insufficient_privilege THEN ok:=true;END;
  IF NOT ok THEN RAISE EXCEPTION 'Histórico sem sessão aceito';END IF;
  RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='REVERTER_TESTE';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;END;
 IF EXISTS(SELECT 1 FROM bigmais_exp.pedidos) OR EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos) OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos_itens) OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos_historico) OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos_detalhes) THEN RAISE EXCEPTION 'Reversão incompleta';END IF;
END $test$;