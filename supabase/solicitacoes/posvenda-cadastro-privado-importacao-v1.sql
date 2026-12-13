-- DEV: cadastro privado de referência, sem replicação em relatórios ou histórico comercial.
CREATE TABLE bigmais_exp.pedidos_clientes_posvenda_v1 (
 pedido_pk bigint PRIMARY KEY REFERENCES bigmais_exp.pedidos(id) ON DELETE CASCADE,
 importacao_id bigint NOT NULL REFERENCES bigmais_exp.importacoes_pedidos(id),
 dados jsonb NOT NULL CHECK (jsonb_typeof(dados)='object' AND octet_length(dados::text)<=4000)
);
ALTER TABLE bigmais_exp.pedidos_clientes_posvenda_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp.pedidos_clientes_posvenda_v1 FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_homologar_v2(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '55s'
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;r jsonb; v_id bigint; v_reg bigmais_exp.importacoes_pedidos%ROWTYPE; v_nome text;
BEGIN
 IF bigmais_exp.producao_piloto_real_ativo() THEN
  IF p_confirmacao IS DISTINCT FROM 'EXP' OR p_hash_completo IS NULL OR p_hash_rotas IS NULL OR p_hash_completo !~ '^[0-9a-f]{64}$' OR p_hash_rotas !~ '^[0-9a-f]{64}$' OR p_hash_completo=p_hash_rotas THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada';END IF;
  v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'importar');
  PERFORM pg_advisory_xact_lock(6192026,2);
  PERFORM bigmais_exp.producao_exigir_lote_v2(v_acesso,p_lote);
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x->'pedido'->>'pedido_id' IN ('999999999001','999999999002') OR (x->'pedido'->>'pedido_id' BETWEEN '999999990001' AND '999999990096' AND length(x->'pedido'->>'pedido_id')=12)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Identificador reservado à massa fictícia';END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos imp WHERE imp.hash_completo=p_hash_completo AND imp.hash_rotas=p_hash_rotas AND imp.resumo->>'origem' IS DISTINCT FROM 'PILOTO_REAL_DEV_V1') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Lote de outro ambiente de homologação';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x JOIN bigmais_exp.pedidos p ON p.loja_id=x->'pedido'->>'loja_id' AND p.pedido_id=x->'pedido'->>'pedido_id' LEFT JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id WHERE NOT bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Pedido pertence a outro conjunto de dados';END IF;
  -- A informação pessoal não integra o hash normalizado, histórico ou filas de produção.
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x ? 'cliente_posvenda' AND
     (jsonb_typeof(x->'cliente_posvenda') IS DISTINCT FROM 'object' OR
      octet_length((x->'cliente_posvenda')::text)>4000 OR
      (x->'cliente_posvenda')-ARRAY['nome','cpf','telefone','rua','numero','bairro','cidade','estado','cep','complemento'] <> '{}'::jsonb OR
      EXISTS (SELECT 1 FROM jsonb_each(CASE WHEN jsonb_typeof(x->'cliente_posvenda')='object' THEN x->'cliente_posvenda' ELSE '{}'::jsonb END) e WHERE jsonb_typeof(e.value) IS DISTINCT FROM 'string' OR length(e.value #>> '{}')>500))) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados cadastrais do lote inválidos';
  END IF;
  r:=public.bigmais_exp_producao_importar_servidor_v2(p_auth_id,p_session_id,p_confirmacao,p_hash_completo,p_hash_rotas,p_revisao,
    (SELECT jsonb_agg(x.value-'cliente_posvenda' ORDER BY x.ord) FROM jsonb_array_elements(p_lote) WITH ORDINALITY x(value,ord)));
  v_id:=(r->>'importacao_id')::bigint;
  IF NOT coalesce((r->>'reenvio')::boolean,false) THEN
   UPDATE bigmais_exp.importacoes_pedidos SET resumo=resumo||jsonb_build_object('origem','PILOTO_REAL_DEV_V1','lojas_piloto',(SELECT jsonb_agg(loja ORDER BY loja) FROM (SELECT DISTINCT x->'pedido'->>'loja_id' loja FROM jsonb_array_elements(p_lote) x) t)) WHERE id=v_id AND status='CONCLUIDA';
  END IF;
  SELECT * INTO STRICT v_reg FROM bigmais_exp.importacoes_pedidos WHERE id=v_id AND status='CONCLUIDA' AND resumo->>'origem'='PILOTO_REAL_DEV_V1';
  -- Reenvio de um lote antigo não sobrescreve cadastro de importação posterior.
  INSERT INTO bigmais_exp.pedidos_clientes_posvenda_v1(pedido_pk,importacao_id,dados)
  SELECT p.id,v_id,x->'cliente_posvenda'
  FROM jsonb_array_elements(p_lote) x JOIN bigmais_exp.pedidos p
    ON p.loja_id=x->'pedido'->>'loja_id' AND p.pedido_id=x->'pedido'->>'pedido_id'
  WHERE p.ultima_importacao_id=v_id AND p.arquivo_id IS NULL AND x ? 'cliente_posvenda'
  ON CONFLICT(pedido_pk) DO UPDATE SET importacao_id=excluded.importacao_id,dados=excluded.dados
  WHERE bigmais_exp.pedidos_clientes_posvenda_v1.importacao_id<=excluded.importacao_id;
  SELECT u.nome INTO v_nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_reg.iniciado_por;
  RETURN r||jsonb_build_object('importacao_id',v_id::text,'concluido_em',v_reg.concluido_em,'responsavel',coalesce(v_nome,v_reg.iniciado_por),'homologacao',true,'piloto_real',true);
 END IF;
 IF p_hash_completo IS NULL OR p_hash_rotas IS NULL OR NOT ((p_hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND p_hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (p_hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND p_hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Somente arquivos de homologação autorizados'; END IF;
 IF jsonb_typeof(p_lote) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Lote inválido'; END IF;
 IF jsonb_array_length(p_lote)<>2 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x->'pedido'->>'pedido_id' IS NULL OR NOT ((x->'pedido'->>'pedido_id'='999999999001' AND x->'pedido'->>'loja_id'='loja-9-5181') OR (x->'pedido'->>'pedido_id'='999999999002' AND x->'pedido'->>'loja_id'='loja-8-3408'))) THEN RAISE EXCEPTION 'Lote fictício divergente'; END IF;
 v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'importar');
 PERFORM pg_advisory_xact_lock(6192026,2);
 PERFORM bigmais_exp.producao_exigir_lote_v2(v_acesso,p_lote);
 IF (SELECT count(DISTINCT x->'pedido'->>'loja_id') FROM jsonb_array_elements(p_lote) x)<>2 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Lote fictício divergente';END IF;
 IF p_hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos WHERE hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb' AND status='CONCLUIDA') THEN RAISE EXCEPTION 'Importe primeiro o lote inicial de homologação'; END IF;
 r:=public.bigmais_exp_producao_importar_servidor_v2(p_auth_id,p_session_id,p_confirmacao,p_hash_completo,p_hash_rotas,p_revisao,p_lote);
 v_id:=(r->>'importacao_id')::bigint;
 SELECT * INTO STRICT v_reg FROM bigmais_exp.importacoes_pedidos WHERE id=v_id AND status='CONCLUIDA';
 SELECT u.nome INTO v_nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_reg.iniciado_por;
 RETURN r||jsonb_build_object('importacao_id',v_id::text,'concluido_em',v_reg.concluido_em,'responsavel',coalesce(v_nome,v_reg.iniciado_por),'homologacao',true);
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_posvenda_buscar_pedido_v1(p_loja text, p_pedido text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '10s'
AS $function$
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
   coalesce(imp.concluido_em,imp.criado_em) importado_em,coalesce(nullif(c.dados->>'nome',''),d.nome_cliente) nome_cliente,c.dados cliente_posvenda
  FROM bigmais_exp.pedidos p
  JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
  LEFT JOIN bigmais_exp.pedidos_detalhes d ON d.pedido_pk=p.id
  LEFT JOIN bigmais_exp.pedidos_clientes_posvenda_v1 c ON c.pedido_pk=p.id AND c.importacao_id=p.ultima_importacao_id
  WHERE p.loja_id=v_loja AND p.arquivo_id IS NULL
   AND (p.pedido_id=p_pedido OR p.pedido_erp=p_pedido)
   AND imp.status='CONCLUIDA' AND bigmais_exp.producao_piloto_real_ativo()
   AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)
  ORDER BY p.data_pedido DESC NULLS LAST,p.id DESC LIMIT 11
 )
 SELECT jsonb_build_object('pedidos',coalesce(jsonb_agg(
  jsonb_build_object('id',b.id::text,'pedido_id',b.pedido_id,'pedido_erp',b.pedido_erp,
   'data_pedido',b.data_pedido,'status_origem',b.status_origem,'nota_fiscal',b.nota_fiscal,
   'importado_em',b.importado_em,'nome_cliente',b.nome_cliente,'cliente_posvenda',b.cliente_posvenda,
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
$function$;
REVOKE ALL ON FUNCTION public.bigmais_exp_posvenda_buscar_pedido_v1(text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_posvenda_buscar_pedido_v1(text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_homologar_v2(uuid,uuid,text,text,text,bigint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_homologar_v2(uuid,uuid,text,text,text,bigint,jsonb) TO service_role;
