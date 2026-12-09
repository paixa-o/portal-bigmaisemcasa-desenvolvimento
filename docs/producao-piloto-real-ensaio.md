# Ensaio integrado do piloto real

Somente em transação revertida. Pedidos sintéticos com identificadores fora da massa anterior. Treze cenários aprovados incluindo sugestão pelo catálogo real, sem dados de clientes. Não valida CSV original nem navegador.

```sql
CREATE OR REPLACE FUNCTION bigmais_exp.producao_piloto_real_ativo() RETURNS boolean LANGUAGE sql STABLE SET search_path TO '' AS $$ SELECT true $$;
DO $t$
DECLARE ad record; op record; sep uuid; sa uuid:=gen_random_uuid(); so uuid:=gen_random_uuid(); ss uuid:=gen_random_uuid(); loja text; outra text; prod record; item jsonb; lote jsonb; lote2 jsonb; r jsonb; v jsonb; rev bigint; pid text:='987654321012345678901'; pid2 text:='987654321012345678902'; di text; did text; h1 text:=repeat('c',64); h2 text:=repeat('d',64);
BEGIN
 SELECT a.* INTO STRICT ad FROM bigmais_exp.acessos_auth_exp a WHERE a.tipo_acesso='admin' AND a.ativo;
 SELECT a.* INTO STRICT op FROM bigmais_exp.acessos_auth_exp a WHERE a.tipo_acesso='operacional' AND a.ativo;
 loja:=op.loja_id;
 SELECT l.id INTO STRICT outra FROM bigmais_exp.lojas l WHERE l.id<>loja AND NOT bigmais_exp.loja_no_escopo_exp(op.perfil,op.loja_id,op.lojas_adicionais,'Loja '||l.numero||' - '||l.nome) LIMIT 1;
 SELECT a.auth_id INTO STRICT sep FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.ativo AND loja=ANY(a.lojas_adicionais) LIMIT 1;
 INSERT INTO auth.sessions(id,user_id,created_at,updated_at,not_after) VALUES(sa,ad.auth_id,now(),now(),now()+interval '10 minutes'),(so,op.auth_id,now(),now(),now()+interval '10 minutes'),(ss,sep,now(),now(),now()+interval '10 minutes');
 IF jsonb_array_length(public.bigmais_exp_producao_departamentos_v1(ad.auth_id,sa,'listar','{}')->'itens')<>0 OR jsonb_array_length(public.bigmais_exp_producao_coletor_v1(sep,ss,'listar','{}')->'itens')<>0 THEN RAISE EXCEPTION 'Massa fictícia visível';END IF;
 SELECT p.sku,p.ean,p.departamento INTO STRICT prod FROM bigmais_exp.produtos p WHERE p.unidade='UNIDADE' AND p.sku~'^[0-9]{1,32}$' AND p.departamento IS NOT NULL AND (SELECT count(*) FROM bigmais_exp.produtos p2 WHERE p2.sku=p.sku)=1 LIMIT 1;
 item:=jsonb_build_object('chave_item','sku:'||prod.sku,'sku',prod.sku,'ean',prod.ean,'descricao','Produto de ensaio sem dados pessoais','unidade','UN','qtd_original','5','qtd_origem','5','preco_venda','6.00','valor_original','30.00','valor_origem','30.00','item_incluido',false,'item_cortado',false,'item_ajustado',false);
 lote:=jsonb_build_array(jsonb_build_object('pedido',jsonb_build_object('loja_id',loja,'pedido_id',pid,'data_pedido','2026-12-09','data_prevista','2026-12-09','status_origem','PAGAMENTO AUTORIZADO','modalidade','RETIRADA','valor_original','30.00','valor_origem','30.00','taxa_origem','0.00'),'detalhes','{}'::jsonb,'itens',jsonb_build_array(item)));
 lote2:=jsonb_set(jsonb_set(lote,'{0,pedido,loja_id}',to_jsonb(outra)),'{0,pedido,pedido_id}',to_jsonb(pid2));
 SELECT coalesce(max(id),0) INTO rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 BEGIN PERFORM public.bigmais_exp_producao_homologar_v2(op.auth_id,so,'EXP',h1,h2,rev,lote);RAISE EXCEPTION 'Sem ação aceito';EXCEPTION WHEN SQLSTATE '42501' THEN NULL;END;
 UPDATE bigmais_exp.acessos_auth_exp SET acoes=ARRAY['importar_pedidos_producao','consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao','consultar_pedidos_producao'] WHERE auth_id=op.auth_id;
 BEGIN PERFORM public.bigmais_exp_producao_homologar_v2(op.auth_id,so,'EXP',h1,h2,rev,lote||lote2);RAISE EXCEPTION 'Lote misto aceito';EXCEPTION WHEN SQLSTATE '42501' THEN NULL;END;
 r:=public.bigmais_exp_producao_homologar_v2(op.auth_id,so,'EXP',h1,h2,rev,lote);
 IF r->>'piloto_real'<>'true' OR r->>'reenvio'<>'false' OR r->>'pedidos'<>'1' THEN RAISE EXCEPTION 'Importação divergente';END IF;
 IF public.bigmais_exp_producao_homologar_v2(op.auth_id,so,'EXP',h1,h2,rev,lote)->>'reenvio'<>'true' THEN RAISE EXCEPTION 'Reenvio divergente';END IF;
 SELECT coalesce(max(id),0) INTO rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 r:=public.bigmais_exp_producao_homologar_v2(ad.auth_id,sa,'EXP',repeat('e',64),repeat('f',64),rev,lote2);
 IF r->>'piloto_real'<>'true' THEN RAISE EXCEPTION 'Lote externo divergente';END IF;
 IF jsonb_array_length(public.bigmais_exp_producao_historico_v2(op.auth_id,so))<>1 OR jsonb_array_length(public.bigmais_exp_producao_lotes_homologacao_v1(ad.auth_id,sa))<>2 THEN RAISE EXCEPTION 'Histórico sem isolamento';END IF;
 r:=public.bigmais_exp_producao_consulta_v2(op.auth_id,so,'departamentos');
 IF jsonb_array_length(r->'itens')<>1 OR r->'itens'->0->>'pedido_id'<>pid THEN RAISE EXCEPTION 'Consulta operacional divergente';END IF;
 IF jsonb_array_length(public.bigmais_exp_producao_painel_v2(op.auth_id,so,'{}',NULL)->'pedidos')<>1 THEN RAISE EXCEPTION 'Painel operacional divergente';END IF;
 IF jsonb_array_length(public.bigmais_exp_producao_departamentos_v1(ad.auth_id,sa,'listar','{}')->'itens')<>2 THEN RAISE EXCEPTION 'Consulta admin divergente';END IF;
 v:=r->'itens'->0;di:=v->>'item_id';
 SELECT coalesce(max(id),0) INTO rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 r:=public.bigmais_exp_producao_mutacao_v2(op.auth_id,so,'designar',jsonb_build_object('revisao',rev::text,'chave',gen_random_uuid()::text,'separador',sep::text,'loja',loja,'rota','RETIRADA','departamento',v->>'departamento','itens',jsonb_build_array(di)));
 did:=r->>'id';
 r:=public.bigmais_exp_producao_coletor_v1(sep,ss,'listar','{}');
 IF jsonb_array_length(r->'itens')<>1 OR r->'itens'->0->>'pedido_id'<>pid OR (r->'itens'->0->>'valor_origem')::numeric<>30 OR (r->'itens'->0->>'preco_venda')::numeric<>6 OR r->'itens'->0->>'piloto_real'<>'true' THEN RAISE EXCEPTION 'Coletor divergente';END IF;
 PERFORM public.bigmais_exp_producao_coletor_v1(sep,ss,'abrir',jsonb_build_object('designacao_id',did));
 SELECT p.sku INTO STRICT di FROM bigmais_exp.produtos p WHERE p.unidade='UNIDADE' AND p.sku<>prod.sku AND p.sku~'^[0-9]{1,32}$' AND NOT (p.sku BETWEEN '990001' AND '990035' AND length(p.sku)=6) AND (SELECT count(*) FROM bigmais_exp.produtos p2 WHERE p2.sku=p.sku OR p2.ean=p.sku)=1 LIMIT 1;
 v:=public.bigmais_exp_producao_coletor_v1(sep,ss,'sugerir',jsonb_build_object('designacao_id',did,'item_id',r->'itens'->0->>'item_id','codigo',di));
 IF v->'produto'->>'sku' IS DISTINCT FROM di OR v->'produto'->>'unidade' IS DISTINCT FROM 'UN' THEN RAISE EXCEPTION 'Sugestão de catálogo divergente';END IF;
 di:=r->'itens'->0->>'item_id';
 PERFORM public.bigmais_exp_producao_coletor_v1(sep,ss,'baixar',jsonb_build_object('designacao_id',did,'item_id',di,'quantidade','5','motivo','','sugestao',''));
 PERFORM public.bigmais_exp_producao_coletor_v1(sep,ss,'finalizar',jsonb_build_object('designacao_id',did));
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes WHERE id=did::bigint AND finalizado_em IS NOT NULL) THEN RAISE EXCEPTION 'Finalização não gravada';END IF;
END $t$;
SELECT 13 AS cenarios_integrados;
ROLLBACK;

```
