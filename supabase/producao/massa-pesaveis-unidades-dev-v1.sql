-- Apenas massa fictícia DEV já existente; não altera linhas com qualquer designação.
DO $teste$
DECLARE n integer;
BEGIN
 LOCK TABLE bigmais_exp.producao_designacao_itens IN SHARE ROW EXCLUSIVE MODE;
 WITH casos(pedido,sku,peso,unidades) AS (VALUES
 ('999999990025','990008',2.100::numeric,1),('999999990050','990008',4.200,2),('999999990055','990008',2.300,1),
 ('999999990025','990001',1.200,8),('999999990050','990001',0.750,5),('999999990055','990001',1.500,10),
 ('999999990025','990003',0.800,5),('999999990050','990003',0.480,3),('999999990055','990003',1.600,10)
 ), atualizados AS (
 UPDATE bigmais_exp.pedidos_itens i SET qtd_original=c.peso,qtd_origem=c.peso,observacao=c.unidades::text||' unidade(s).'
 FROM casos c,bigmais_exp.pedidos p,bigmais_exp.importacoes_pedidos imp
 WHERE i.pedido_pk=p.id AND p.ultima_importacao_id=imp.id AND p.pedido_id=c.pedido AND i.sku=c.sku AND p.loja_id='loja-9-5181' AND p.rota='Rota teste 01' AND p.arquivo_id IS NULL AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND imp.status='CONCLUIDA' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1' AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND i.unidade='KG' AND i.qtd_origem>0 AND NOT i.item_cortado AND i.observacao='Peso fictício para teste' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens d WHERE d.item_id=i.id)
 RETURNING i.id)
 SELECT count(*) INTO n FROM atualizados;
 IF n<>9 THEN RAISE EXCEPTION 'Esperadas 9 linhas fictícias livres, encontradas %; operação revertida',n; END IF;
END $teste$;