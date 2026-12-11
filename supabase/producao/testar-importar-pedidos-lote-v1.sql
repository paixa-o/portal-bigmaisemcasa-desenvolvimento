DO $test$
DECLARE
 b jsonb; c jsonb; d jsonb; r jsonb; a bigint; rev bigint; pk bigint; iid bigint; msg text; ok boolean; n integer; 
BEGIN
 IF EXISTS(SELECT 1 FROM bigmais_exp.pedidos) OR EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos) THEN RAISE EXCEPTION 'Base não vazia: teste interrompido'; END IF;
 BEGIN
 b:='[{"pedido":{"loja_id":"loja-9-5181","pedido_id":"999999999999999001","data_pedido":"2026-12-07","data_prevista":"2026-12-08","status_origem":"PAGAMENTO AUTORIZADO","modalidade":"ENTREGA","valor_origem":"12.34"},"detalhes":{"forma_pagamento":"PIX","status_pagamento":"PAGO"},"itens":[{"chave_item":"sku:1354","sku":"1354","descricao":"Produto fictício","unidade":"UN","qtd_original":"2","qtd_origem":"2","preco_venda":"6.17","item_cortado":false}]}]'::jsonb;
 r:=bigmais_exp.importar_pedidos_lote_v1(repeat('a',64),repeat('b',64),0,'TESTE SEM VALOR COMERCIAL',b);
 a:=(r->>'importacao_id')::bigint;
 IF (r->>'novos')::int<>1 OR (r->>'itens')::int<>1 OR (r->>'itens_sem_catalogo')::int<>0 THEN RAISE EXCEPTION 'Criação inicial falhou'; END IF;
 SELECT id INTO STRICT pk FROM bigmais_exp.pedidos WHERE pedido_id='999999999999999001';
 SELECT id INTO STRICT iid FROM bigmais_exp.pedidos_itens WHERE pedido_pk=pk;
 r:=bigmais_exp.importar_pedidos_lote_v1(repeat('a',64),repeat('b',64),0,'TESTE SEM VALOR COMERCIAL',b);
 IF r->>'reenvio'<>'true' OR (r->>'importacao_id')::bigint<>a OR (SELECT count(*) FROM bigmais_exp.importacoes_pedidos)<>1 THEN RAISE EXCEPTION 'Reenvio falhou'; END IF;
 c:=jsonb_set(b,'{0,itens,0,qtd_origem}','"1"');
 ok:=false; BEGIN PERFORM bigmais_exp.importar_pedidos_lote_v1(repeat('a',64),repeat('b',64),a,'TESTE',c); EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg=MESSAGE_TEXT; ok:=msg='Par de arquivos já registrado com conteúdo diferente'; END;
 IF NOT ok THEN RAISE EXCEPTION 'Hash conflitante não bloqueado'; END IF;
 r:=bigmais_exp.importar_pedidos_lote_v1(repeat('c',64),repeat('d',64),a,'TESTE',b); rev:=(r->>'importacao_id')::bigint;
 IF (r->>'inalterados')::int<>1 OR (SELECT count(*) FROM bigmais_exp.pedidos_historico)<>1 THEN RAISE EXCEPTION 'Lote igual com hash novo falhou'; END IF;
 c:=jsonb_set(c,'{0,pedido,status_origem}','"EM SEPARACAO"');
 c:=jsonb_set(c,'{0,itens,0,item_ajustado}','true');
 c:=jsonb_set(c,'{0,itens,0,qtd_original}','"0.300"');
 d:=jsonb_set(c,'{0,itens,0,item_ajustado}','false');
 ok:=false;BEGIN PERFORM bigmais_exp.importar_pedidos_lote_v1(repeat('a',64),repeat('c',64),rev,'TESTE',d); EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg=MESSAGE_TEXT;ok:=msg='Item inválido';END;
 IF NOT ok THEN RAISE EXCEPTION 'UN original fracionária sem ajuste aceita'; END IF;
 d:=jsonb_set(c,'{0,itens,0,qtd_origem}','"0.300"');
 ok:=false;BEGIN PERFORM bigmais_exp.importar_pedidos_lote_v1(repeat('a',64),repeat('d',64),rev,'TESTE',d); EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg=MESSAGE_TEXT;ok:=msg='Item inválido';END;
 IF NOT ok THEN RAISE EXCEPTION 'UN final fracionária aceita'; END IF;
 c:=jsonb_set(c,'{0,itens,0,motivo_ajuste}','"Teste de ajuste"');
 c:=jsonb_set(c,'{0,itens}',(c#>'{0,itens}')||'[{"chave_item":"sku:99999999999999999999999999","sku":"99999999999999999999999999","descricao":"Produto fictício fora do catálogo","unidade":"KG","qtd_origem":"0.125","item_incluido":true}]'::jsonb);
 r:=bigmais_exp.importar_pedidos_lote_v1(repeat('e',64),repeat('f',64),rev,'TESTE',c);rev:=(r->>'importacao_id')::bigint;
 IF (r->>'alterados')::int<>1 OR (r->>'itens_sem_catalogo')::int<>1 OR (SELECT count(*) FROM bigmais_exp.pedidos_itens WHERE pedido_pk=pk)<>2 OR NOT EXISTS(SELECT 1 FROM bigmais_exp.pedidos_itens WHERE id=iid AND qtd_origem=1 AND qtd_original=0.300 AND item_ajustado) OR (SELECT count(*) FROM bigmais_exp.pedidos_historico)<>2 THEN RAISE EXCEPTION 'Reconciliação falhou'; END IF;
 ok:=false;BEGIN PERFORM bigmais_exp.importar_pedidos_lote_v1(repeat('1',64),repeat('2',64),a,'TESTE',c); EXCEPTION WHEN serialization_failure THEN ok:=true;END;
 IF NOT ok THEN RAISE EXCEPTION 'Revisão antiga não bloqueada'; END IF;
 d:=jsonb_set(c,'{0,itens}',jsonb_build_array(c#>'{0,itens,0}'));
 ok:=false;BEGIN PERFORM bigmais_exp.importar_pedidos_lote_v1(repeat('3',64),repeat('4',64),rev,'TESTE',d); EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg=MESSAGE_TEXT;ok:=msg='Item ausente na reimportação; não será excluído automaticamente';END;
 IF NOT ok OR (SELECT count(*) FROM bigmais_exp.pedidos_itens WHERE pedido_pk=pk)<>2 THEN RAISE EXCEPTION 'Ausência de item não bloqueada'; END IF;
 d:=jsonb_set(c,'{0,itens}',(c#>'{0,itens}')||jsonb_build_array(c#>'{0,itens,0}'));
 ok:=false;BEGIN PERFORM bigmais_exp.importar_pedidos_lote_v1(repeat('5',64),repeat('6',64),rev,'TESTE',d); EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg=MESSAGE_TEXT;ok:=msg='SKU repetido no pedido; revisão necessária';END;
 IF NOT ok THEN RAISE EXCEPTION 'SKU duplicado não bloqueado'; END IF;
 d:=jsonb_set(c,'{0,pedido,status_origem}','"ENTREGUE"');r:=bigmais_exp.importar_pedidos_lote_v1(repeat('7',64),repeat('8',64),rev,'TESTE',d);rev:=(r->>'importacao_id')::bigint;
 ok:=false;BEGIN PERFORM bigmais_exp.importar_pedidos_lote_v1(repeat('9',64),repeat('0',64),rev,'TESTE',c);EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg=MESSAGE_TEXT;ok:=msg='Identidade ou situação final divergente; revisão necessária';END;
 IF NOT ok THEN RAISE EXCEPTION 'Regressão terminal não bloqueada'; END IF;
 -- Primeiro pedido válido e segundo conflitante: ambos devem ser revertidos.
 d:=jsonb_build_array(jsonb_set(c->0,'{pedido,pedido_id}','"999999999999999002"'),c->0);
 SELECT count(*) INTO n FROM bigmais_exp.importacoes_pedidos;
 ok:=false;BEGIN PERFORM bigmais_exp.importar_pedidos_lote_v1(repeat('0',64),repeat('1',64),rev,'TESTE',d);EXCEPTION WHEN raise_exception THEN GET STACKED DIAGNOSTICS msg=MESSAGE_TEXT;ok:=msg='Identidade ou situação final divergente; revisão necessária';END;
 IF NOT ok OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos WHERE pedido_id='999999999999999002') OR (SELECT count(*) FROM bigmais_exp.importacoes_pedidos)<>n THEN RAISE EXCEPTION 'Atomicidade falhou'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='TESTE_VALIDADO_REVERTER';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM bigmais_exp.pedidos) OR EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos) OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos_itens) OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos_historico) OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos_detalhes) THEN RAISE EXCEPTION 'Teste deixou dados'; END IF;
END $test$;