-- Apenas dados sintéticos, em PostgreSQL descartável.
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
INSERT INTO auth.sessions VALUES ('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001',NULL),('00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000002',NULL);
INSERT INTO bigmais_exp.lojas(id,numero,nome) VALUES ('loja-ensaio-a','8','Ensaio A'),('loja-ensaio-b','9','Ensaio B');
INSERT INTO bigmais_exp.usuarios(usuario_id,nome,cargo) VALUES ('ensaio-a','Ensaio A','Atendimento'),('ensaio-b','Ensaio B','Atendimento');
INSERT INTO bigmais_exp.acessos_auth_exp(auth_id,usuario_id,perfil,loja_id,acoes) VALUES ('00000000-0000-4000-8000-000000000001','ensaio-a','atendimento','loja-ensaio-a',ARRAY['consultar','criar_dev_trc','importar_pedidos_producao']),('00000000-0000-4000-8000-000000000002','ensaio-b','atendimento','loja-ensaio-b',ARRAY['consultar','criar_dev_trc']);
INSERT INTO bigmais_exp.produtos(id,sku,descricao,unidade,departamento) VALUES ('produto-ensaio','123','Produto de ensaio','UN','Mercearia');
DO $test$
DECLARE a uuid:='00000000-0000-4000-8000-000000000001'; s uuid:='00000000-0000-4000-8000-000000000011'; b uuid:='00000000-0000-4000-8000-000000000002'; sb uuid:='00000000-0000-4000-8000-000000000012'; lote jsonb; r jsonb; v_id bigint; v_qtd bigint;
BEGIN
 lote:='[{"pedido":{"loja_id":"loja-ensaio-a","pedido_id":"123456789","pedido_erp":"987654321","data_pedido":"2026-12-13","data_prevista":"2026-12-14","status_origem":"PAGAMENTO AUTORIZADO","modalidade":"ENTREGA","nota_fiscal":"0"},"detalhes":{},"itens":[{"chave_item":"sku:123","sku":"123","descricao":"Produto de ensaio","unidade":"UN","qtd_origem":"2","qtd_original":"2"}],"cliente_posvenda":{"nome":"CLIENTE DE ENSAIO","cpf":"","cpf_sugerido":"00000000000","cnpj_sugerido":"00000000000000"}}]'::jsonb;
 r:=public.bigmais_exp_atualizar_base_pedidos_v1(a,s,repeat('a',64),repeat('b',64),0,lote,'SOLICITACOES');
 IF r->>'piloto_real'<>'true' OR r->>'reenvio'<>'false' OR r->>'novos'<>'1' THEN RAISE EXCEPTION 'Falha na importação: %',r; END IF;
 v_id:=(r->>'importacao_id')::bigint;
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos WHERE id=v_id AND resumo->>'origem'='OPERACAO_OFICIAL_V1' AND resumo->>'modulo_origem'='SOLICITACOES') THEN RAISE EXCEPTION 'Origem incorreta'; END IF;
 r:=public.bigmais_exp_atualizar_base_pedidos_v1(a,s,repeat('a',64),repeat('b',64),0,lote,'PRODUCAO');
 IF r->>'reenvio'<>'true' OR (SELECT count(*) FROM bigmais_exp.pedidos)<>1 THEN RAISE EXCEPTION 'Duplicação'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',s,'role','authenticated')::text,true);
 r:=public.bigmais_exp_posvenda_buscar_pedido_v1(NULL,'987654321');
 IF jsonb_array_length(r->'pedidos')<>1 OR r#>>'{pedidos,0,cliente_posvenda,nome}'<>'CLIENTE DE ENSAIO' OR r#>>'{pedidos,0,nota_fiscal}' IS NOT NULL THEN RAISE EXCEPTION 'Consulta inconsistente'; END IF;
 BEGIN PERFORM bigmais_exp.posvenda_validar_loja_pedido_v1('Loja 9 - Ensaio B','123456789'); RAISE EXCEPTION 'Loja indevida aceita'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',b,'session_id',sb,'role','authenticated')::text,true);
 r:=public.bigmais_exp_posvenda_buscar_pedido_v1(NULL,'123456789');
 IF jsonb_array_length(r->'pedidos')<>0 THEN RAISE EXCEPTION 'Vazamento entre lojas'; END IF;
 BEGIN PERFORM public.bigmais_exp_atualizar_base_pedidos_v1(b,sb,repeat('c',64),repeat('d',64),v_id,lote,'SOLICITACOES'); RAISE EXCEPTION 'Sem permissão aceito'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.bigmais_exp_atualizar_base_pedidos_v1(a,s,repeat('c',64),repeat('d',64),v_id,jsonb_set(lote,'{0,pedido,loja_id}','"loja-ensaio-b"'),'PRODUCAO'); RAISE EXCEPTION 'Loja externa aceita'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.bigmais_exp_atualizar_base_pedidos_v1(a,NULL,repeat('c',64),repeat('d',64),v_id,lote,'PRODUCAO'); RAISE EXCEPTION 'Sessão inválida aceita'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF has_table_privilege('authenticated','bigmais_exp.pedidos_clientes_posvenda_v1','SELECT') OR has_function_privilege('anon','public.bigmais_exp_posvenda_buscar_pedido_v1(text,text)','EXECUTE') OR has_function_privilege('authenticated','public.bigmais_exp_atualizar_base_pedidos_v1(uuid,uuid,text,text,bigint,jsonb,text)','EXECUTE') THEN RAISE EXCEPTION 'Grant excessivo'; END IF;
 RAISE NOTICE 'ENSAIO_SQL_720_OK: importação, reenvio, consulta por ERP, NF zero, escopo e grants';
END $test$;
