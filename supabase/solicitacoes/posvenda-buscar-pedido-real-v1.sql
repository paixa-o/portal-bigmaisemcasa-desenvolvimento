-- DEV: consulta de pedidos reais para abertura de troca/devolução.
-- Não grava nem altera pedidos, produção ou solicitações.
CREATE OR REPLACE FUNCTION public.bigmais_exp_posvenda_buscar_pedido_v1(p_loja text, p_pedido text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
SET statement_timeout = '10s'
AS $$
DECLARE v_loja text; v_result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (
  SELECT 1 FROM auth.sessions s
  WHERE s.user_id=auth.uid() AND s.id::text=auth.jwt()->>'session_id'
  AND (s.not_after IS NULL OR s.not_after>now())
 ) OR NOT bigmais_exp.pode_exp('consultar',p_loja)
   OR NOT bigmais_exp.pode_exp('criar_dev_trc',p_loja) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta de pós-venda não autorizada';
 END IF;
 IF p_pedido IS NULL OR p_pedido !~ '^[0-9]{1,20}$' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Número de pedido inválido';
 END IF;
 SELECT l.id INTO v_loja FROM bigmais_exp.lojas l WHERE 'Loja '||l.numero||' - '||l.nome=p_loja;
 IF v_loja IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Loja não autorizada'; END IF;
 WITH base AS (
  SELECT p.id,p.pedido_id,p.pedido_erp,p.data_pedido,p.status_origem,p.nota_fiscal,
   coalesce(imp.concluido_em,imp.criado_em) importado_em,d.nome_cliente
  FROM bigmais_exp.pedidos p
  JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
  LEFT JOIN bigmais_exp.pedidos_detalhes d ON d.pedido_pk=p.id
  WHERE p.loja_id=v_loja AND p.arquivo_id IS NULL
   AND (p.pedido_id=p_pedido OR p.pedido_erp=p_pedido)
   AND imp.status='CONCLUIDA' AND bigmais_exp.producao_piloto_real_ativo()
   AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)
  ORDER BY p.data_pedido DESC NULLS LAST,p.id DESC LIMIT 11
 )
 SELECT jsonb_build_object('pedidos',coalesce(jsonb_agg(
  jsonb_build_object('id',b.id::text,'pedido_id',b.pedido_id,'pedido_erp',b.pedido_erp,
   'data_pedido',b.data_pedido,'status_origem',b.status_origem,'nota_fiscal',b.nota_fiscal,
   'importado_em',b.importado_em,'nome_cliente',b.nome_cliente,
   'itens_total',(SELECT count(*) FROM bigmais_exp.pedidos_itens i WHERE i.pedido_pk=b.id),
   'itens',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.id),'[]'::jsonb) FROM (
     SELECT i.id::text id,i.sku,i.ean,i.descricao,i.unidade,i.qtd_original,i.qtd_origem,i.item_cortado,
       (SELECT count(*)=1 FROM bigmais_exp.produtos c WHERE c.sku=i.sku) sku_catalogado
     FROM bigmais_exp.pedidos_itens i WHERE i.pedido_pk=b.id ORDER BY i.id LIMIT 500
   ) x),
   'ocorrencias',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.protocolo DESC),'[]'::jsonb) FROM (
     SELECT s.protocolo,s.tipo,s.status,s.data_solicitacao
     FROM bigmais_exp.solicitacoes s WHERE s.loja=p_loja AND s.pedido IN (b.pedido_id,'#'||b.pedido_id)
     ORDER BY s.protocolo DESC LIMIT 20
   ) x)
  ) ORDER BY b.data_pedido DESC NULLS LAST,b.id DESC),'[]'::jsonb)) INTO v_result FROM base b;
 RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.bigmais_exp_posvenda_buscar_pedido_v1(text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_posvenda_buscar_pedido_v1(text,text) TO authenticated;
