-- DEV: referência de pós-venda isolada das tabelas e filas de produção.
CREATE TABLE bigmais_exp.posvenda_referencias_v1 (
 loja_id text NOT NULL REFERENCES bigmais_exp.lojas(id),
 pedido_id text NOT NULL CHECK(pedido_id ~ '^[0-9]{1,20}$'),
 pedido_erp text,
 dados jsonb NOT NULL CHECK(jsonb_typeof(dados)='object' AND octet_length(dados::text)<=2000000),
 importado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 importado_por text NOT NULL,
 hashes text[] NOT NULL,
 PRIMARY KEY(loja_id,pedido_id)
);
ALTER TABLE bigmais_exp.posvenda_referencias_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bigmais_exp.posvenda_referencias_v1 FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.bigmais_exp_posvenda_importar_referencia_v1(p_auth_id uuid,p_session_id uuid,p_pedido text,p_hash text,p_lote jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='30s' AS $$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; lojas jsonb; h jsonb; c jsonb; itens jsonb; l text; pid text; erp text; v_dados jsonb; alterou int;
BEGIN
 SELECT x.* INTO a FROM bigmais_exp.acessos_auth_exp x
 JOIN auth.sessions s ON s.user_id=x.auth_id AND s.id=p_session_id
 WHERE x.auth_id=p_auth_id AND x.ativo AND (s.not_after IS NULL OR s.not_after>now())
 AND 'consultar'=ANY(x.acoes) AND 'criar_dev_trc'=ANY(x.acoes);
 IF NOT FOUND OR NOT bigmais_exp.producao_piloto_real_ativo() THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'numero',x.numero,'rotulo','Loja '||x.numero||' - '||x.nome) ORDER BY x.numero),'[]') INTO lojas
 FROM bigmais_exp.lojas x WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||x.numero||' - '||x.nome);
 IF jsonb_array_length(lojas)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada'; END IF;
 IF p_lote IS NULL THEN RETURN jsonb_build_object('lojas',lojas); END IF;
 IF p_pedido IS NULL OR p_pedido !~ '^[0-9]{1,20}$' OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' OR jsonb_typeof(p_lote) IS DISTINCT FROM 'object' OR octet_length(p_lote::text)>2000000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Arquivo inválido'; END IF;
 h:=p_lote->'pedido'; c:=p_lote->'cliente_posvenda'; itens:=p_lote->'itens';
 l:=h->>'loja_id'; pid:=h->>'pedido_id'; erp:=h->>'pedido_erp';
 IF pid IS NULL OR pid !~ '^[0-9]{1,20}$' OR (pid IS DISTINCT FROM p_pedido AND erp IS DISTINCT FROM p_pedido)
 OR pid IN ('999999999001','999999999002') OR (length(pid)=12 AND pid BETWEEN '999999990001' AND '999999990096')
 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(lojas) j WHERE j->>'id'=l)
 OR jsonb_typeof(itens) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Pedido não autorizado ou inválido'; END IF;
 IF jsonb_array_length(itens) NOT BETWEEN 1 AND 1000 OR EXISTS(SELECT 1 FROM jsonb_array_elements(itens) j WHERE jsonb_typeof(j) IS DISTINCT FROM 'object' OR coalesce(j->>'sku','') !~ '^[0-9]{1,32}$' OR coalesce(j->>'unidade','') NOT IN ('UN','KG') OR length(coalesce(j->>'descricao','')) NOT BETWEEN 1 AND 500) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Itens inválidos'; END IF;
 IF c IS NOT NULL AND (jsonb_typeof(c) IS DISTINCT FROM 'object' OR octet_length(c::text)>4000 OR (c-ARRAY['nome','cpf','telefone','rua','numero','bairro','cidade','estado','cep','complemento'])<>'{}'::jsonb) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Cadastro inválido'; END IF;
 -- Apenas os campos necessários para o atendimento, sem valores, observações ou meios de pagamento.
 SELECT jsonb_agg(jsonb_build_object('sku',j->>'sku','ean',j->>'ean','descricao',j->>'descricao','unidade',j->>'unidade','qtd_original',j->'qtd_original','qtd_origem',j->'qtd_origem','item_cortado',j->'item_cortado') ORDER BY ord) INTO itens FROM jsonb_array_elements(itens) WITH ORDINALITY x(j,ord);
 v_dados:=jsonb_build_object('data_pedido',h->>'data_pedido','status_origem',h->>'status_origem','nota_fiscal',CASE WHEN h->>'nota_fiscal' ~ '^[0-9]{1,12}$' AND h->>'nota_fiscal' !~ '^0+$' THEN h->>'nota_fiscal' END,'cliente_posvenda',c,'itens',itens);
 INSERT INTO bigmais_exp.posvenda_referencias_v1(loja_id,pedido_id,pedido_erp,dados,importado_por,hashes)
 VALUES(l,pid,erp,v_dados,a.usuario_id,ARRAY[p_hash])
 ON CONFLICT(loja_id,pedido_id) DO UPDATE SET pedido_erp=excluded.pedido_erp,dados=excluded.dados,importado_em=clock_timestamp(),importado_por=excluded.importado_por,hashes=array_append(bigmais_exp.posvenda_referencias_v1.hashes,p_hash)
 WHERE NOT (p_hash=ANY(bigmais_exp.posvenda_referencias_v1.hashes));
 GET DIAGNOSTICS alterou=ROW_COUNT;
 IF alterou>0 THEN
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),a.usuario_id,'importar_referencia_posvenda',l||':'||pid,'sucesso');
 END IF;
 RETURN jsonb_build_object('sucesso',true,'reenvio',alterou=0,'pedido_id',pid);
END $$;
REVOKE ALL ON FUNCTION public.bigmais_exp_posvenda_importar_referencia_v1(uuid,uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_posvenda_importar_referencia_v1(uuid,uuid,text,text,jsonb) TO service_role;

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
 ) OR (p_loja IS NOT NULL AND (NOT bigmais_exp.pode_exp('consultar',p_loja) OR NOT bigmais_exp.pode_exp('criar_dev_trc',p_loja))) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta de pós-venda não autorizada';
 END IF;
 IF p_pedido IS NULL OR p_pedido !~ '^[0-9]{1,20}$' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Número de pedido inválido';
 END IF;
 SELECT l.id INTO v_loja FROM bigmais_exp.lojas l WHERE 'Loja '||l.numero||' - '||l.nome=p_loja;
 IF p_loja IS NOT NULL AND v_loja IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Loja não autorizada'; END IF;
 WITH base AS (
  SELECT p.id,p.pedido_id,p.pedido_erp,'Loja '||l.numero||' - '||l.nome AS loja,p.data_pedido,p.status_origem,CASE WHEN p.nota_fiscal ~ '^0+$' THEN NULL ELSE nullif(p.nota_fiscal,'') END nota_fiscal,
   coalesce(imp.concluido_em,imp.criado_em) importado_em,coalesce(nullif(c.dados->>'nome',''),d.nome_cliente) nome_cliente,c.dados cliente_posvenda
  FROM bigmais_exp.pedidos p
  JOIN bigmais_exp.lojas l ON l.id=p.loja_id
  JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
  LEFT JOIN bigmais_exp.pedidos_detalhes d ON d.pedido_pk=p.id
  LEFT JOIN bigmais_exp.pedidos_clientes_posvenda_v1 c ON c.pedido_pk=p.id AND c.importacao_id=p.ultima_importacao_id
  WHERE (p_loja IS NULL OR p.loja_id=v_loja) AND p.arquivo_id IS NULL
   AND bigmais_exp.pode_exp('consultar','Loja '||l.numero||' - '||l.nome)
   AND bigmais_exp.pode_exp('criar_dev_trc','Loja '||l.numero||' - '||l.nome)
   AND (p.pedido_id=p_pedido OR p.pedido_erp=p_pedido)
   AND imp.status='CONCLUIDA' AND bigmais_exp.producao_piloto_real_ativo()
   AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)
  ORDER BY p.data_pedido DESC NULLS LAST,p.id DESC LIMIT 11
 )
 SELECT jsonb_build_object('pedidos',coalesce(jsonb_agg(
  jsonb_build_object('id',b.id::text,'loja',b.loja,'pedido_id',b.pedido_id,'pedido_erp',b.pedido_erp,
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
     FROM bigmais_exp.solicitacoes s WHERE s.loja=b.loja AND s.pedido IN (b.pedido_id,'#'||b.pedido_id)
     ORDER BY s.protocolo DESC LIMIT 20
   ) x)
  ) ORDER BY b.data_pedido DESC NULLS LAST,b.id DESC),'[]'::jsonb)) INTO v_result FROM base b;
 -- Unifica as referências por loja e pedido, preferindo a importação mais recente.
 WITH refs AS (
 SELECT jsonb_build_object('id','pv:'||r.loja_id||':'||r.pedido_id,'loja','Loja '||l.numero||' - '||l.nome,'pedido_id',r.pedido_id,'pedido_erp',r.pedido_erp,
 'data_pedido',r.dados->>'data_pedido','status_origem',r.dados->>'status_origem','nota_fiscal',r.dados->>'nota_fiscal',
 'importado_em',r.importado_em,'origem_referencia','POS_VENDA','nome_cliente',r.dados->'cliente_posvenda'->>'nome','cliente_posvenda',r.dados->'cliente_posvenda',
 'itens_total',jsonb_array_length(r.dados->'itens'),
 'itens',(SELECT coalesce(jsonb_agg(i||jsonb_build_object('id',ord::text,'sku_catalogado',(SELECT count(*)=1 FROM bigmais_exp.produtos c WHERE c.sku=i->>'sku')) ORDER BY ord),'[]') FROM jsonb_array_elements(r.dados->'itens') WITH ORDINALITY x(i,ord) WHERE ord<=500),
 'ocorrencias',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.protocolo DESC),'[]') FROM (SELECT s.protocolo,s.tipo,s.status,s.data_solicitacao FROM bigmais_exp.solicitacoes s WHERE s.loja='Loja '||l.numero||' - '||l.nome AND s.pedido IN(r.pedido_id,'#'||r.pedido_id) ORDER BY s.protocolo DESC LIMIT 20) x)) j
 FROM bigmais_exp.posvenda_referencias_v1 r JOIN bigmais_exp.lojas l ON l.id=r.loja_id
 WHERE (p_loja IS NULL OR l.id=v_loja) AND (r.pedido_id=p_pedido OR r.pedido_erp=p_pedido)
 AND bigmais_exp.pode_exp('consultar','Loja '||l.numero||' - '||l.nome) AND bigmais_exp.pode_exp('criar_dev_trc','Loja '||l.numero||' - '||l.nome)
 AND bigmais_exp.producao_piloto_real_ativo()
 ), uniao AS (
 SELECT j FROM refs UNION ALL SELECT j FROM jsonb_array_elements(v_result->'pedidos') j
 ), dedup AS (
 SELECT DISTINCT ON (j->>'loja',j->>'pedido_id') j FROM uniao ORDER BY j->>'loja',j->>'pedido_id',(j->>'importado_em')::timestamptz DESC NULLS LAST
 ) SELECT jsonb_build_object('pedidos',coalesce(jsonb_agg(j),'[]')) INTO v_result FROM (SELECT j FROM dedup ORDER BY j->>'data_pedido' DESC NULLS LAST LIMIT 11) q;
 RETURN v_result;
END;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.posvenda_validar_loja_pedido_v1(p_loja text, p_pedido text)
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
BEGIN
 IF EXISTS (
 SELECT 1 FROM (
  SELECT p.loja_id,p.pedido_id,p.pedido_erp FROM bigmais_exp.pedidos p JOIN bigmais_exp.importacoes_pedidos i ON i.id=p.ultima_importacao_id WHERE i.status='CONCLUIDA' AND bigmais_exp.producao_lote_piloto_v1(i.resumo,p.loja_id)
  UNION ALL SELECT r.loja_id,r.pedido_id,r.pedido_erp FROM bigmais_exp.posvenda_referencias_v1 r
 ) k WHERE k.pedido_id=p_pedido OR k.pedido_erp=p_pedido
 ) AND NOT EXISTS (
 SELECT 1 FROM (
  SELECT p.loja_id,p.pedido_id,p.pedido_erp FROM bigmais_exp.pedidos p JOIN bigmais_exp.importacoes_pedidos i ON i.id=p.ultima_importacao_id WHERE i.status='CONCLUIDA' AND bigmais_exp.producao_lote_piloto_v1(i.resumo,p.loja_id)
  UNION ALL SELECT r.loja_id,r.pedido_id,r.pedido_erp FROM bigmais_exp.posvenda_referencias_v1 r
 ) k JOIN bigmais_exp.lojas l ON l.id=k.loja_id WHERE 'Loja '||l.numero||' - '||l.nome=p_loja AND (k.pedido_id=p_pedido OR k.pedido_erp=p_pedido)
 ) THEN
 RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Pedido incompatível com a loja selecionada ou operação não autorizada';
 END IF;
END $function$;
