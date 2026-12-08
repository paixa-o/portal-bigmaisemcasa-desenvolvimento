-- Amostras físicas com SKUs FICTÍCIOS dedicados; os EANs/blocos servem exclusivamente à homologação DEV.
DO $seed$
DECLARE n integer;
BEGIN
 IF EXISTS(SELECT 1 FROM bigmais_exp.pedidos_itens WHERE sku IN ('990031','990032','990033','990034','990035') OR ean IN ('084770','000090','000680','7896505600011','000123')) THEN RAISE EXCEPTION 'Código de amostra já utilizado'; END IF;
 WITH v(pedido,sku,ean,descricao,departamento,unidade,qtd) AS (VALUES
 ('999999990025','990031','084770','TESTE - Acém embalado (etiqueta física)','AÇOUGUE','KG',0.312::numeric),
 ('999999990050','990031','084770','TESTE - Acém embalado (etiqueta física)','AÇOUGUE','KG',0.500),
 ('999999990025','990032','000090','TESTE - Banana caturra (etiqueta física)','HORTIFRUTI','KG',0.314),
 ('999999990050','990032','000090','TESTE - Banana caturra (etiqueta física)','HORTIFRUTI','KG',0.500),
 ('999999990025','990033','000680','TESTE - Salsicha Pif Paf (etiqueta física)','PERECÍVEIS','KG',0.316),
 ('999999990050','990033','000680','TESTE - Salsicha Pif Paf (etiqueta física)','PERECÍVEIS','KG',0.500),
 ('999999990025','990034','7896505600011','TESTE - Produto industrial (amostra física)','MERCEARIA SALGADA','UN',2),
 ('999999990025','990035','000123','TESTE - Produto industrial (código curto fictício)','MERCEARIA SALGADA','UN',2)
 ), inseridos AS (
 INSERT INTO bigmais_exp.pedidos_itens(pedido_pk,chave_item,sku,ean,descricao,departamento,unidade,qtd_original,qtd_origem,item_cortado,observacao)
 SELECT p.id,'sku:'||v.sku,v.sku,v.ean,v.descricao,v.departamento,v.unidade,v.qtd,v.qtd,false,'Homologação de leitura física'
 FROM v JOIN bigmais_exp.pedidos p ON p.pedido_id=v.pedido JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
 WHERE p.loja_id='loja-9-5181' AND p.rota='Rota teste 01' AND p.arquivo_id IS NULL AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND imp.status='CONCLUIDA' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1' AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2'
 RETURNING id)
 SELECT count(*) INTO n FROM inseridos;
 IF n<>8 THEN RAISE EXCEPTION 'Esperadas 8 linhas fictícias, obtidas %',n; END IF;
END $seed$;