DO $test$
DECLARE u uuid;s uuid;a uuid;b uuid;ids uuid[];i1 bigint;i2 bigint;i3 bigint;k uuid:=gen_random_uuid();r jsonb;d1 text;d2 text;ok boolean;
BEGIN
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes) OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens) THEN RAISE EXCEPTION 'Base não vazia';END IF;
 SELECT x.auth_id,t.id INTO STRICT u,s FROM bigmais_exp.acessos_auth_exp x JOIN auth.sessions t ON t.user_id=x.auth_id WHERE x.ativo AND x.perfil='admin' AND 'gerenciar_usuarios'=ANY(x.acoes) AND (t.not_after IS NULL OR t.not_after>now()) ORDER BY t.created_at DESC LIMIT 1;
 SELECT array_agg(auth_id ORDER BY auth_id) INTO ids FROM bigmais_exp.acessos_auth_exp x WHERE x.ativo AND x.perfil<>'admin' AND bigmais_exp.loja_no_escopo_exp(x.perfil,x.loja_id,x.lojas_adicionais,'Loja 9 - Bigmais São Pedro');
 IF cardinality(ids)<2 THEN RAISE EXCEPTION 'Dois perfis de teste necessários';END IF;a:=ids[1];b:=ids[2];
 SELECT i.id INTO STRICT i1 FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE p.pedido_id='999999999001' AND i.sku='1354';
 SELECT i.id INTO STRICT i2 FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE p.pedido_id='999999999001' AND i.sku='1355';
 SELECT i.id INTO STRICT i3 FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE p.pedido_id='999999999002';
 BEGIN
 r:=bigmais_exp.producao_designar_rascunho_v1(u,s,a,'loja-9-5181','Rota teste','MERCEARIA DOCE',ARRAY[i1],k);d1:=r->>'id';
 IF r->>'itens' IS DISTINCT FROM '1' OR r->>'reenvio' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Designação inicial incorreta';END IF;
 r:=bigmais_exp.producao_designar_rascunho_v1(u,s,a,'loja-9-5181','Rota teste','MERCEARIA DOCE',ARRAY[i1],k);
 IF r->>'id' IS DISTINCT FROM d1 OR r->>'reenvio' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Reenvio incorreto';END IF;
 r:=bigmais_exp.producao_designar_rascunho_v1(u,s,b,'loja-9-5181','Rota teste','MERCEARIA SALGADA',ARRAY[i2],gen_random_uuid());d2:=r->>'id';
 IF d1=d2 OR (SELECT count(*) FROM bigmais_exp.producao_designacao_itens WHERE ativo)<>2 THEN RAISE EXCEPTION 'Divisão do pedido incorreta';END IF;
 ok:=false;BEGIN PERFORM bigmais_exp.producao_designar_rascunho_v1(u,s,b,'loja-9-5181','Rota teste','MERCEARIA DOCE',ARRAY[i1],gen_random_uuid());EXCEPTION WHEN raise_exception THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Duplicação aceita';END IF;
 ok:=false;BEGIN PERFORM bigmais_exp.producao_designar_rascunho_v1(u,s,b,'loja-9-5181','Rota teste','MERCEARIA DOCE',ARRAY[i2],gen_random_uuid());EXCEPTION WHEN raise_exception THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Departamento incorreto aceito';END IF;
 ok:=false;BEGIN PERFORM bigmais_exp.producao_designar_rascunho_v1(u,s,a,'loja-8-3408','RETIRADA','MERCEARIA DOCE',ARRAY[i3],gen_random_uuid());EXCEPTION WHEN raise_exception OR insufficient_privilege THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Pedido entregue aceito';END IF;
 ok:=false;BEGIN PERFORM bigmais_exp.producao_designar_rascunho_v1(u,gen_random_uuid(),a,'loja-9-5181','Rota teste','MERCEARIA DOCE',ARRAY[i1],gen_random_uuid());EXCEPTION WHEN insufficient_privilege THEN ok:=true;END;IF NOT ok THEN RAISE EXCEPTION 'Sessão inválida aceita';END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='REVERTER_TESTE';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;END;
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes) OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens) THEN RAISE EXCEPTION 'Reversão incompleta';END IF;
END $test$;