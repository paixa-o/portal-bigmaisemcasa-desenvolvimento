# Piloto de pedidos reais — DEV (candidato inicialmente desligado)

Funções propostas preservam os dados fictícios e passam a distinguir lotes reais por marcador e lojas efetivas. Não aplicar até ensaio completo. Sugestões baseadas nos pedidos importados da loja; não há garantia de estoque ou preço atual. Vínculos de etiquetas fictícios não se aplicam a pedidos reais. Nenhuma alteração no ambiente oficial.

```sql
CREATE FUNCTION bigmais_exp.producao_piloto_real_ativo() RETURNS boolean LANGUAGE sql STABLE SET search_path TO '' AS $$ SELECT false $$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_piloto_real_ativo() FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION bigmais_exp.producao_lote_piloto_v1(r jsonb, loja text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT coalesce(r->>'origem'='PILOTO_REAL_DEV_V1' AND jsonb_typeof(r->'lojas_piloto')='array' AND (r->'lojas_piloto') ? loja,false) $$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_lote_piloto_v1(jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION bigmais_exp.producao_designacao_piloto_v1(p_id bigint) RETURNS boolean LANGUAGE sql STABLE SET search_path TO '' AS $$ SELECT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=p_id) AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di LEFT JOIN bigmais_exp.pedidos_itens i ON i.id=di.item_id LEFT JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk LEFT JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id WHERE di.designacao_id=p_id AND NOT coalesce(imp.status='CONCLUIDA' AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id),false)) $$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_designacao_piloto_v1(bigint) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_coletor_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_rev bigint;v_result jsonb;v_ids bigint[];v_chave uuid;v_sep uuid;v_id bigint;v_d bigmais_exp.producao_designacoes%ROWTYPE;v_item jsonb;v_q numeric;v_motivo text;v_item_id bigint;v_sug jsonb;v_codigo text;v_catalogo jsonb;v_final timestamptz;v_bloco text;v_sku_balanca text;v_dv integer;v_erro_sug text;v_conciliar boolean:=false;v_antes jsonb;v_chave_conc uuid;v_payload jsonb;v_estado text;v_fisico jsonb;v_encerrar_revisao boolean:=false;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 a JOIN auth.sessions s ON s.user_id=a.auth_id WHERE a.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) AND a.ativo) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso não autorizado';END IF;
 IF p_operacao NOT IN ('listar','iniciar','concluir','baixar','sugerir','finalizar','corrigir','abrir','conciliar','finalizar_revisao') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 -- Operação própria do coletor: baixa física anterior à alteração, com comparação otimista e auditoria.
 IF p_operacao='conciliar' THEN
  IF (p_dados-ARRAY['acao','antes','chave','registro'])<>'{}' OR p_dados->>'acao' NOT IN ('baixar','corrigir') OR jsonb_typeof(p_dados->'antes') IS DISTINCT FROM 'array' OR jsonb_array_length(p_dados->'antes')<>12 OR jsonb_typeof(p_dados->'registro') IS DISTINCT FROM 'object' OR coalesce(p_dados->>'chave','') !~ '^[a-fA-F0-9-]{36}$' THEN RAISE EXCEPTION 'Conciliação inválida';END IF;
  v_conciliar:=true;v_antes:=p_dados->'antes';v_chave_conc:=(p_dados->>'chave')::uuid;v_payload:=p_dados;p_operacao:=p_dados->>'acao';p_dados:=p_dados->'registro';
 END IF;
 IF p_operacao='finalizar_revisao' THEN
  IF (p_dados-ARRAY['designacao_id','antes'])<>'{}' OR jsonb_typeof(p_dados->'antes') IS DISTINCT FROM 'array' OR jsonb_array_length(p_dados->'antes') NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Encerramento inválido';END IF;
  v_encerrar_revisao:=true;v_antes:=p_dados->'antes';p_operacao:='finalizar';p_dados:=p_dados-'antes';
 END IF;
 IF p_operacao='listar' THEN
  IF p_dados<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos inesperados';END IF;
  WITH base AS (
   SELECT i.id::text item_id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_prevista,p.status_origem,p.modalidade,CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END rota,p.turno,
   i.sku,i.ean,i.descricao,i.departamento,i.unidade,i.qtd_original,i.qtd_origem,i.valor_origem::text valor_origem,i.preco_venda::text preco_venda,bigmais_exp.producao_piloto_real_ativo() piloto_real,i.item_incluido,i.item_ajustado,i.item_cortado,i.observacao,
   di.designacao_id::text designacao_id,d.separador_auth_id::text separador_id,a.nome separador,di.quantidade quantidade_designada,di.unidade unidade_designada,di.iniciado_em,di.concluido_em,di.quantidade_separada,di.motivo_divergencia,di.sugestao_sku,di.sugestao_ean,di.sugestao_descricao,d.finalizado_em,d.iniciado_coletor_em,di.revisao_execucao,(di.concluido_por=d.separador_auth_id) concluido_pelo_separador,
   di.origem_superada,di.complemento_de::text complemento_de,di.saldo_anterior,di.alvo_origem,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) saldo_separado_acumulado,md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) revisao_conferencia,
   di.retirado_acumulado,di.alvo_conferido,di.revisao_conferida,di.historico_retiradas,jsonb_array_length(di.historico_conciliacoes) conciliacoes_fisicas,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 'LIBERAR' WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN 'CONFERIR' ELSE NULL END acao_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN greatest(0,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))-(CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)) WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 0 ELSE NULL END quantidade_retirar,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL OR di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END) ELSE NULL END alvo_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0
   AND i.qtd_origem>coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade) AND i.qtd_origem>(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))
   AND di.sugestao_sku IS NULL AND (i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade')
   AND a.ativo IS TRUE AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
   THEN i.qtd_origem-(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) ELSE NULL END quantidade_complementar,
   CASE WHEN di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND di.revisao_conferida=md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) AND di.revisao_origem=md5((to_jsonb(i)-'atualizado_em')::text) THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND di.alvo_conferido IS NOT NULL AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)<>di.alvo_conferido THEN 'REVISAR'
   WHEN di.item_id IS NOT NULL AND (di.revisao_origem<>md5((to_jsonb(i)-'atualizado_em')::text) OR a.ativo IS NOT TRUE OR NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome) OR d.loja_id<>p.loja_id OR d.departamento IS DISTINCT FROM i.departamento OR d.rota_retirada IS DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END OR (p.status_origem NOT IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND NOT (di.concluido_em IS NOT NULL AND p.status_origem IN ('EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA','ENTREGUE'))) OR p.arquivo_id IS NOT NULL) THEN 'REVISAR'
   WHEN di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.iniciado_em IS NOT NULL THEN 'EM_SEPARACAO'
   WHEN di.item_id IS NOT NULL THEN 'DESIGNADO'
   WHEN p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.qtd_origem>0 AND i.item_cortado IS NOT TRUE AND i.departamento IS NOT NULL AND btrim(i.departamento)<>'' AND (p.modalidade='RETIRADA' OR nullif(btrim(p.rota),'') IS NOT NULL) THEN 'PENDENTE'
   ELSE 'NAO_ELEGIVEL' END situacao_separacao
   FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.lojas l ON l.id=p.loja_id JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
   LEFT JOIN bigmais_exp.producao_designacao_itens di ON di.item_id=i.id AND di.ativo LEFT JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id
   WHERE di.ativo AND a.ativo IS TRUE AND d.loja_id=ANY(a.lojas_adicionais) AND p.loja_id=ANY(a.lojas_adicionais) AND d.separador_auth_id=p_auth_id AND d.situacao='RASCUNHO' AND p.arquivo_id IS NULL AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
   AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))
  )
  SELECT jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'revisao',v_rev::text,
    'itens',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.loja_id,b.departamento,b.rota,b.pedido_id,b.sku),'[]') FROM base b),
    'colaboradores','[]'::jsonb,'designacoes','[]'::jsonb)
 INTO v_result;
  RETURN v_result;
 ELSIF p_operacao='abrir' THEN
  IF (p_dados-ARRAY['designacao_id'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Designação inválida';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;
  v_result:=public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,'listar','{}');
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'situacao_separacao' IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA')) THEN RAISE EXCEPTION 'Designação indisponível';END IF;
  UPDATE bigmais_exp.producao_designacoes SET iniciado_coletor_em=coalesce(iniciado_coletor_em,clock_timestamp()) WHERE id=v_id AND separador_auth_id=p_auth_id AND situacao='RASCUNHO' AND finalizado_em IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Designação indisponível';END IF;
  RETURN jsonb_build_object('modo','ABERTURA','homologacao',true,'designacao_id',v_id::text);
 ELSIF p_operacao='finalizar' THEN
  IF (p_dados-ARRAY['designacao_id'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Designação inválida';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;
  v_result:=public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,'listar','{}');
  SELECT count(*) INTO v_item_id FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND ativo;
  IF v_encerrar_revisao THEN
   IF v_item_id=0 OR v_item_id<>jsonb_array_length(v_antes) OR v_item_id<>(SELECT count(*) FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'concluido_em' IS NOT NULL AND x->>'finalizado_em' IS NULL AND EXISTS(SELECT 1 FROM jsonb_array_elements(v_antes) a WHERE a=jsonb_build_array(x->>'designacao_id',x->>'item_id',x->>'sku',x->>'pedido_id',x->>'unidade_designada',(x->>'quantidade_designada')::numeric,CASE WHEN x->>'situacao_separacao'<>'REVISAR' THEN x->>'situacao_separacao' WHEN x->>'concluido_em' IS NOT NULL THEN CASE WHEN (x->>'quantidade_separada')::numeric>=(x->>'quantidade_designada')::numeric THEN 'SEPARADO' ELSE 'DIVERGENCIA' END WHEN x->>'iniciado_em' IS NOT NULL THEN 'EM_SEPARACAO' ELSE 'DESIGNADO' END,(x->>'quantidade_separada')::numeric,coalesce(x->>'motivo_divergencia',''),coalesce(x->>'sugestao_sku',''),coalesce((x->>'revisao_execucao')::int,0),x->>'finalizado_em' IS NOT NULL))) OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'situacao_separacao'='REVISAR') THEN RAISE EXCEPTION 'Existem registros pendentes ou alterados; atualize a conferência';END IF;
  ELSIF v_item_id=0 OR v_item_id<>(SELECT count(*) FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'situacao_separacao' IN ('SEPARADO','DIVERGENCIA')) THEN RAISE EXCEPTION 'Existem itens pendentes ou em revisão';END IF;
  UPDATE bigmais_exp.producao_designacoes SET finalizado_em=coalesce(finalizado_em,clock_timestamp()),finalizado_por=coalesce(finalizado_por,p_auth_id) WHERE id=v_id AND separador_auth_id=p_auth_id AND situacao='RASCUNHO' RETURNING finalizado_em INTO v_final;
  IF NOT FOUND THEN RAISE EXCEPTION 'Designação indisponível';END IF;
  RETURN jsonb_build_object('modo','FINALIZACAO','homologacao',true,'designacao_id',v_id::text,'finalizado_em',v_final);
 ELSIF p_operacao IN ('iniciar','concluir','baixar','sugerir','corrigir') THEN
  IF (p_dados-ARRAY['designacao_id','item_id','quantidade','motivo','sugestao','codigo','revisao'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Item inválido';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;v_item_id:=(p_dados->>'item_id')::bigint;
  v_result:=public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,'listar','{}');
  SELECT x INTO v_item FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'item_id'=v_item_id::text AND x->>'designacao_id'=v_id::text;
  IF v_conciliar THEN
   IF v_item IS NULL OR v_item->>'finalizado_em' IS NOT NULL OR v_item->>'iniciado_coletor_em' IS NULL OR v_item->>'origem_superada'='true' THEN RAISE EXCEPTION 'Conciliação indisponível';END IF;
   IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di CROSS JOIN LATERAL jsonb_array_elements(di.historico_conciliacoes) h WHERE di.designacao_id=v_id AND di.item_id=v_item_id AND h->>'chave'=v_chave_conc::text AND h->>'por'=p_auth_id::text AND h->'payload'=v_payload) THEN
    RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
   END IF;
   IF v_item->>'situacao_separacao'<>'REVISAR' THEN RAISE EXCEPTION 'Item não está em revisão';END IF;
   -- Valida vínculo e unidade original; não autoriza execução em outra loja, por usuário revogado ou rota transferida.
   IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id JOIN bigmais_exp.pedidos_itens i ON i.id=di.item_id JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.lojas l ON l.id=p.loja_id JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id WHERE di.designacao_id=v_id AND di.item_id=v_item_id AND di.ativo AND NOT di.origem_superada AND d.separador_auth_id=p_auth_id AND a.ativo AND d.situacao='RASCUNHO' AND d.finalizado_em IS NULL AND d.loja_id=p.loja_id AND di.unidade=i.unidade AND d.departamento=i.departamento AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)) THEN RAISE EXCEPTION 'Vínculo ou unidade alterados. Conferência manual necessária';END IF;
   SELECT jsonb_build_array(x->>'designacao_id',x->>'item_id',x->>'sku',x->>'pedido_id',x->>'unidade_designada',(x->>'quantidade_designada')::numeric,CASE WHEN x->>'situacao_separacao'<>'REVISAR' THEN x->>'situacao_separacao' WHEN x->>'concluido_em' IS NOT NULL THEN CASE WHEN (x->>'quantidade_separada')::numeric>=(x->>'quantidade_designada')::numeric THEN 'SEPARADO' ELSE 'DIVERGENCIA' END WHEN x->>'iniciado_em' IS NOT NULL THEN 'EM_SEPARACAO' ELSE 'DESIGNADO' END,(x->>'quantidade_separada')::numeric,coalesce(x->>'motivo_divergencia',''),coalesce(x->>'sugestao_sku',''),coalesce((x->>'revisao_execucao')::int,0),x->>'finalizado_em' IS NOT NULL) INTO v_fisico FROM jsonb_array_elements(jsonb_build_array(v_item)) x;
   IF v_fisico IS DISTINCT FROM v_antes THEN RAISE EXCEPTION 'Registro físico alterado. Conferência manual necessária';END IF;
   v_estado:=v_fisico->>6;
   IF (p_operacao='baixar' AND v_estado NOT IN ('DESIGNADO','EM_SEPARACAO')) OR (p_operacao='corrigir' AND v_estado NOT IN ('SEPARADO','DIVERGENCIA')) THEN RAISE EXCEPTION 'Estado físico inválido';END IF;
   v_item:=jsonb_set(v_item,'{situacao_separacao}',to_jsonb(v_estado));
  END IF;
  IF v_item IS NULL OR v_item->>'situacao_separacao' NOT IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA') THEN RAISE EXCEPTION 'Item indisponível ou em revisão';END IF;
  IF v_item->>'finalizado_em' IS NOT NULL OR v_item->>'origem_superada'='true' THEN RAISE EXCEPTION 'Designação finalizada';END IF;
  IF p_operacao='corrigir' AND (v_item->>'finalizado_em' IS NOT NULL OR v_item->>'situacao_separacao' NOT IN ('SEPARADO','DIVERGENCIA')) THEN RAISE EXCEPTION 'Correção indisponível';END IF;
  IF p_operacao IN ('sugerir','baixar','corrigir') THEN
   IF p_operacao='sugerir' THEN
    IF (p_dados-ARRAY['designacao_id','item_id','codigo'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
    IF v_item->>'finalizado_em' IS NOT NULL OR v_item->>'situacao_separacao' NOT IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA') THEN RAISE EXCEPTION 'Sugestão indisponível';END IF;
    v_codigo:=btrim(coalesce(p_dados->>'codigo',''));
   ELSE
    IF (p_dados-CASE WHEN p_operacao='corrigir' THEN ARRAY['designacao_id','item_id','quantidade','motivo','sugestao','revisao'] ELSE ARRAY['designacao_id','item_id','quantidade','motivo','sugestao'] END)<>'{}' OR jsonb_typeof(p_dados->'sugestao') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
    v_codigo:=btrim(p_dados->>'sugestao');
   END IF;
   IF length(v_codigo)>64 THEN RAISE EXCEPTION 'Código inválido';END IF;
   IF v_codigo<>'' THEN
    -- Somente catálogo fictício da loja. Prioridade ao código completo (SKU/EAN).
    -- Etiqueta de balança: 2 + 6 de identificação + 5 variáveis + DV.
    -- O campo variável não representa uma quantidade confiável.
    v_bloco:=NULL;v_sku_balanca:=NULL;
    IF NOT bigmais_exp.producao_piloto_real_ativo() AND v_codigo ~ '^2[0-9]{12}
     SELECT (10-(sum(substring(v_codigo from n for 1)::int * CASE WHEN n%2=0 THEN 3 ELSE 1 END)%10))%10 INTO v_dv FROM generate_series(1,12) n;
     IF v_dv=substring(v_codigo from 13 for 1)::int THEN
      v_bloco:=substring(v_codigo from 2 for 6);
      v_sku_balanca:=CASE v_bloco WHEN '084770' THEN '990031' WHEN '000090' THEN '990032' WHEN '000680' THEN '990033' ELSE NULL END;
     END IF;
    END IF;
    WITH catalogo AS (
     SELECT DISTINCT i.sku,i.ean,i.descricao,i.unidade FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
     WHERE p.loja_id=v_item->>'loja_id' AND p.arquivo_id IS NULL AND imp.status='CONCLUIDA' AND ((bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)) OR (NOT bigmais_exp.producao_piloto_real_ativo() AND (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND imp.status='CONCLUIDA' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1' AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2')))
    ), exatos AS (
     SELECT * FROM catalogo c WHERE c.sku=v_codigo OR c.ean=v_codigo
    ), encontrados AS (
     SELECT * FROM exatos
     UNION ALL
     SELECT * FROM catalogo c WHERE NOT EXISTS(SELECT 1 FROM exatos) AND c.sku=v_sku_balanca AND c.ean=v_bloco AND c.unidade='KG'
    )
    SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') INTO v_catalogo FROM encontrados c;
    -- Sugestão apenas informativa: KG/UN podem diferir, sem conversão ou alteração do pedido.
    v_erro_sug:=CASE
     WHEN jsonb_array_length(v_catalogo)>1 THEN 'AMBIGUO'
     WHEN jsonb_array_length(v_catalogo)=0 THEN CASE
      WHEN NOT bigmais_exp.producao_piloto_real_ativo() AND v_codigo ~ '^2[0-9]{12} IS DISTINCT FROM substring(v_codigo from 13 for 1)::int THEN 'DV_INVALIDO'
      WHEN v_codigo ~ '^2[0-9]{12}$' THEN 'SEM_VINCULO'
      ELSE 'NAO_LOCALIZADO' END
     WHEN v_catalogo->0->>'sku'=v_item->>'sku' THEN 'MESMO_PRODUTO'
     ELSE NULL END;
    IF v_erro_sug IS NOT NULL THEN
     IF p_operacao='sugerir' THEN RETURN jsonb_build_object('modo','SUGESTAO','homologacao',true,'produto',NULL,'motivo',v_erro_sug);END IF;
     RAISE EXCEPTION 'Sugestão inválida';
    END IF;
    v_sug:=v_catalogo->0;
   END IF;
   IF p_operacao='sugerir' THEN
    IF v_sug IS NULL OR v_item->>'finalizado_em' IS NOT NULL OR v_item->>'situacao_separacao' NOT IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA') THEN RAISE EXCEPTION 'Sugestão indisponível';END IF;
    RETURN jsonb_build_object('modo','SUGESTAO','homologacao',true,'produto',v_sug);
   END IF;
  END IF;
  IF p_operacao='iniciar' THEN
   IF (p_dados-ARRAY['designacao_id','item_id'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   IF v_item->>'situacao_separacao'='DESIGNADO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=clock_timestamp(),iniciado_por=p_auth_id WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Início não confirmado';END IF;
   ELSIF v_item->>'situacao_separacao'<>'EM_SEPARACAO' THEN RAISE EXCEPTION 'Item já concluído';END IF;
  ELSE
   IF p_operacao='concluir' AND (p_dados-ARRAY['designacao_id','item_id','quantidade','motivo'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   IF jsonb_typeof(p_dados->'quantidade') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Quantidade ou motivo inválido';END IF;
   v_q:=(p_dados->>'quantidade')::numeric;v_motivo:=nullif(btrim(p_dados->>'motivo'),'');
   IF (v_item->>'unidade_designada'<>'KG' AND v_q>(v_item->>'quantidade_designada')::numeric) OR (v_item->>'unidade_designada'='UN' AND v_q<>trunc(v_q)) OR coalesce(length(v_motivo),0)>300 THEN RAISE EXCEPTION 'Confira a quantidade';END IF;
   IF v_sug IS NOT NULL AND v_q>=(v_item->>'quantidade_designada')::numeric THEN RAISE EXCEPTION 'Sugestão somente em divergência';END IF;
   IF p_operacao='corrigir' THEN
    IF jsonb_typeof(p_dados->'revisao') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'revisao','') !~ '^[0-9]{1,9}$' OR p_dados->>'revisao' IS DISTINCT FROM v_item->>'revisao_execucao' THEN RAISE EXCEPTION 'Registro atualizado, consulte novamente';END IF;
    IF (v_item->>'quantidade_separada')::numeric IS DISTINCT FROM v_q OR v_item->>'motivo_divergencia' IS DISTINCT FROM v_motivo OR v_item->>'sugestao_sku' IS DISTINCT FROM v_sug->>'sku' THEN
     UPDATE bigmais_exp.producao_designacao_itens SET historico_correcoes=historico_correcoes||jsonb_build_array(jsonb_build_object('em',clock_timestamp(),'por',p_auth_id,'revisao',revisao_execucao,'anterior',jsonb_build_object('quantidade',quantidade_separada,'motivo',motivo_divergencia,'sku',sugestao_sku,'ean',sugestao_ean,'descricao',sugestao_descricao),'novo',jsonb_build_object('quantidade',v_q,'motivo',v_motivo,'sku',v_sug->>'sku','ean',v_sug->>'ean','descricao',v_sug->>'descricao'))),revisao_execucao=revisao_execucao+1,quantidade_separada=v_q,motivo_divergencia=v_motivo,sugestao_sku=v_sug->>'sku',sugestao_ean=v_sug->>'ean',sugestao_descricao=v_sug->>'descricao' WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND concluido_em IS NOT NULL AND revisao_execucao=(p_dados->>'revisao')::int;
     IF NOT FOUND THEN RAISE EXCEPTION 'Registro atualizado, consulte novamente';END IF;
    END IF;
    IF v_conciliar THEN UPDATE bigmais_exp.producao_designacao_itens SET historico_conciliacoes=historico_conciliacoes||jsonb_build_array(jsonb_build_object('chave',v_chave_conc,'por',p_auth_id,'em',clock_timestamp(),'payload',v_payload)) WHERE designacao_id=v_id AND item_id=v_item_id AND ativo;END IF;
    RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
   END IF;
   IF p_operacao='baixar' AND v_item->>'situacao_separacao'='DESIGNADO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=clock_timestamp(),iniciado_por=p_auth_id WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Início não confirmado';END IF;
    v_item:=jsonb_set(v_item,'{situacao_separacao}','"EM_SEPARACAO"');
   END IF;
   IF v_item->>'situacao_separacao'='EM_SEPARACAO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET concluido_em=clock_timestamp(),concluido_por=p_auth_id,quantidade_separada=v_q,motivo_divergencia=v_motivo,sugestao_sku=v_sug->>'sku',sugestao_ean=v_sug->>'ean',sugestao_descricao=v_sug->>'descricao' WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NOT NULL AND concluido_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Conclusão não confirmada';END IF;
   ELSIF v_item->>'situacao_separacao' NOT IN ('SEPARADO','DIVERGENCIA') OR (v_item->>'quantidade_separada')::numeric IS DISTINCT FROM v_q OR v_item->>'motivo_divergencia' IS DISTINCT FROM v_motivo OR v_item->>'sugestao_sku' IS DISTINCT FROM v_sug->>'sku' THEN RAISE EXCEPTION 'Inicie o item ou confira o registro já concluído';END IF;
  END IF;
  IF v_conciliar THEN UPDATE bigmais_exp.producao_designacao_itens SET historico_conciliacoes=historico_conciliacoes||jsonb_build_array(jsonb_build_object('chave',v_chave_conc,'por',p_auth_id,'em',clock_timestamp(),'payload',v_payload)) WHERE designacao_id=v_id AND item_id=v_item_id AND ativo;END IF;
  RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
 ELSE RAISE EXCEPTION 'Operação inválida';END IF;
END $function$
 AND v_item->>'loja_id'='loja-9-5181' THEN
     SELECT (10-(sum(substring(v_codigo from n for 1)::int * CASE WHEN n%2=0 THEN 3 ELSE 1 END)%10))%10 INTO v_dv FROM generate_series(1,12) n;
     IF v_dv=substring(v_codigo from 13 for 1)::int THEN
      v_bloco:=substring(v_codigo from 2 for 6);
      v_sku_balanca:=CASE v_bloco WHEN '084770' THEN '990031' WHEN '000090' THEN '990032' WHEN '000680' THEN '990033' ELSE NULL END;
     END IF;
    END IF;
    WITH catalogo AS (
     SELECT DISTINCT i.sku,i.ean,i.descricao,i.unidade FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
     WHERE p.loja_id=v_item->>'loja_id' AND p.arquivo_id IS NULL AND p.pedido_id BETWEEN '999999990001' AND '999999990096' AND imp.status='CONCLUIDA' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1' AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2'
    ), exatos AS (
     SELECT * FROM catalogo c WHERE c.sku=v_codigo OR c.ean=v_codigo
    ), encontrados AS (
     SELECT * FROM exatos
     UNION ALL
     SELECT * FROM catalogo c WHERE NOT EXISTS(SELECT 1 FROM exatos) AND c.sku=v_sku_balanca AND c.ean=v_bloco AND c.unidade='KG'
    )
    SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') INTO v_catalogo FROM encontrados c;
    -- Sugestão apenas informativa: KG/UN podem diferir, sem conversão ou alteração do pedido.
    v_erro_sug:=CASE
     WHEN jsonb_array_length(v_catalogo)>1 THEN 'AMBIGUO'
     WHEN jsonb_array_length(v_catalogo)=0 THEN CASE
      WHEN v_codigo ~ '^2[0-9]{12}$' AND v_item->>'loja_id'='loja-9-5181' AND v_dv IS DISTINCT FROM substring(v_codigo from 13 for 1)::int THEN 'DV_INVALIDO'
      WHEN v_codigo ~ '^2[0-9]{12}$' THEN 'SEM_VINCULO'
      ELSE 'NAO_LOCALIZADO' END
     WHEN v_catalogo->0->>'sku'=v_item->>'sku' THEN 'MESMO_PRODUTO'
     ELSE NULL END;
    IF v_erro_sug IS NOT NULL THEN
     IF p_operacao='sugerir' THEN RETURN jsonb_build_object('modo','SUGESTAO','homologacao',true,'produto',NULL,'motivo',v_erro_sug);END IF;
     RAISE EXCEPTION 'Sugestão inválida';
    END IF;
    v_sug:=v_catalogo->0;
   END IF;
   IF p_operacao='sugerir' THEN
    IF v_sug IS NULL OR v_item->>'finalizado_em' IS NOT NULL OR v_item->>'situacao_separacao' NOT IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA') THEN RAISE EXCEPTION 'Sugestão indisponível';END IF;
    RETURN jsonb_build_object('modo','SUGESTAO','homologacao',true,'produto',v_sug);
   END IF;
  END IF;
  IF p_operacao='iniciar' THEN
   IF (p_dados-ARRAY['designacao_id','item_id'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   IF v_item->>'situacao_separacao'='DESIGNADO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=clock_timestamp(),iniciado_por=p_auth_id WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Início não confirmado';END IF;
   ELSIF v_item->>'situacao_separacao'<>'EM_SEPARACAO' THEN RAISE EXCEPTION 'Item já concluído';END IF;
  ELSE
   IF p_operacao='concluir' AND (p_dados-ARRAY['designacao_id','item_id','quantidade','motivo'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   IF jsonb_typeof(p_dados->'quantidade') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Quantidade ou motivo inválido';END IF;
   v_q:=(p_dados->>'quantidade')::numeric;v_motivo:=nullif(btrim(p_dados->>'motivo'),'');
   IF (v_item->>'unidade_designada'<>'KG' AND v_q>(v_item->>'quantidade_designada')::numeric) OR (v_item->>'unidade_designada'='UN' AND v_q<>trunc(v_q)) OR coalesce(length(v_motivo),0)>300 THEN RAISE EXCEPTION 'Confira a quantidade';END IF;
   IF v_sug IS NOT NULL AND v_q>=(v_item->>'quantidade_designada')::numeric THEN RAISE EXCEPTION 'Sugestão somente em divergência';END IF;
   IF p_operacao='corrigir' THEN
    IF jsonb_typeof(p_dados->'revisao') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'revisao','') !~ '^[0-9]{1,9}$' OR p_dados->>'revisao' IS DISTINCT FROM v_item->>'revisao_execucao' THEN RAISE EXCEPTION 'Registro atualizado, consulte novamente';END IF;
    IF (v_item->>'quantidade_separada')::numeric IS DISTINCT FROM v_q OR v_item->>'motivo_divergencia' IS DISTINCT FROM v_motivo OR v_item->>'sugestao_sku' IS DISTINCT FROM v_sug->>'sku' THEN
     UPDATE bigmais_exp.producao_designacao_itens SET historico_correcoes=historico_correcoes||jsonb_build_array(jsonb_build_object('em',clock_timestamp(),'por',p_auth_id,'revisao',revisao_execucao,'anterior',jsonb_build_object('quantidade',quantidade_separada,'motivo',motivo_divergencia,'sku',sugestao_sku,'ean',sugestao_ean,'descricao',sugestao_descricao),'novo',jsonb_build_object('quantidade',v_q,'motivo',v_motivo,'sku',v_sug->>'sku','ean',v_sug->>'ean','descricao',v_sug->>'descricao'))),revisao_execucao=revisao_execucao+1,quantidade_separada=v_q,motivo_divergencia=v_motivo,sugestao_sku=v_sug->>'sku',sugestao_ean=v_sug->>'ean',sugestao_descricao=v_sug->>'descricao' WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND concluido_em IS NOT NULL AND revisao_execucao=(p_dados->>'revisao')::int;
     IF NOT FOUND THEN RAISE EXCEPTION 'Registro atualizado, consulte novamente';END IF;
    END IF;
    IF v_conciliar THEN UPDATE bigmais_exp.producao_designacao_itens SET historico_conciliacoes=historico_conciliacoes||jsonb_build_array(jsonb_build_object('chave',v_chave_conc,'por',p_auth_id,'em',clock_timestamp(),'payload',v_payload)) WHERE designacao_id=v_id AND item_id=v_item_id AND ativo;END IF;
    RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
   END IF;
   IF p_operacao='baixar' AND v_item->>'situacao_separacao'='DESIGNADO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=clock_timestamp(),iniciado_por=p_auth_id WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Início não confirmado';END IF;
    v_item:=jsonb_set(v_item,'{situacao_separacao}','"EM_SEPARACAO"');
   END IF;
   IF v_item->>'situacao_separacao'='EM_SEPARACAO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET concluido_em=clock_timestamp(),concluido_por=p_auth_id,quantidade_separada=v_q,motivo_divergencia=v_motivo,sugestao_sku=v_sug->>'sku',sugestao_ean=v_sug->>'ean',sugestao_descricao=v_sug->>'descricao' WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NOT NULL AND concluido_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Conclusão não confirmada';END IF;
   ELSIF v_item->>'situacao_separacao' NOT IN ('SEPARADO','DIVERGENCIA') OR (v_item->>'quantidade_separada')::numeric IS DISTINCT FROM v_q OR v_item->>'motivo_divergencia' IS DISTINCT FROM v_motivo OR v_item->>'sugestao_sku' IS DISTINCT FROM v_sug->>'sku' THEN RAISE EXCEPTION 'Inicie o item ou confira o registro já concluído';END IF;
  END IF;
  IF v_conciliar THEN UPDATE bigmais_exp.producao_designacao_itens SET historico_conciliacoes=historico_conciliacoes||jsonb_build_array(jsonb_build_object('chave',v_chave_conc,'por',p_auth_id,'em',clock_timestamp(),'payload',v_payload)) WHERE designacao_id=v_id AND item_id=v_item_id AND ativo;END IF;
  RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
 ELSE RAISE EXCEPTION 'Operação inválida';END IF;
END $function$
 AND v_item->>'loja_id'='loja-9-5181' AND v_dv IS DISTINCT FROM substring(v_codigo from 13 for 1)::int THEN 'DV_INVALIDO'
      WHEN v_codigo ~ '^2[0-9]{12}$' THEN 'SEM_VINCULO'
      ELSE 'NAO_LOCALIZADO' END
     WHEN v_catalogo->0->>'sku'=v_item->>'sku' THEN 'MESMO_PRODUTO'
     ELSE NULL END;
    IF v_erro_sug IS NOT NULL THEN
     IF p_operacao='sugerir' THEN RETURN jsonb_build_object('modo','SUGESTAO','homologacao',true,'produto',NULL,'motivo',v_erro_sug);END IF;
     RAISE EXCEPTION 'Sugestão inválida';
    END IF;
    v_sug:=v_catalogo->0;
   END IF;
   IF p_operacao='sugerir' THEN
    IF v_sug IS NULL OR v_item->>'finalizado_em' IS NOT NULL OR v_item->>'situacao_separacao' NOT IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA') THEN RAISE EXCEPTION 'Sugestão indisponível';END IF;
    RETURN jsonb_build_object('modo','SUGESTAO','homologacao',true,'produto',v_sug);
   END IF;
  END IF;
  IF p_operacao='iniciar' THEN
   IF (p_dados-ARRAY['designacao_id','item_id'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   IF v_item->>'situacao_separacao'='DESIGNADO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=clock_timestamp(),iniciado_por=p_auth_id WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Início não confirmado';END IF;
   ELSIF v_item->>'situacao_separacao'<>'EM_SEPARACAO' THEN RAISE EXCEPTION 'Item já concluído';END IF;
  ELSE
   IF p_operacao='concluir' AND (p_dados-ARRAY['designacao_id','item_id','quantidade','motivo'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   IF jsonb_typeof(p_dados->'quantidade') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Quantidade ou motivo inválido';END IF;
   v_q:=(p_dados->>'quantidade')::numeric;v_motivo:=nullif(btrim(p_dados->>'motivo'),'');
   IF (v_item->>'unidade_designada'<>'KG' AND v_q>(v_item->>'quantidade_designada')::numeric) OR (v_item->>'unidade_designada'='UN' AND v_q<>trunc(v_q)) OR coalesce(length(v_motivo),0)>300 THEN RAISE EXCEPTION 'Confira a quantidade';END IF;
   IF v_sug IS NOT NULL AND v_q>=(v_item->>'quantidade_designada')::numeric THEN RAISE EXCEPTION 'Sugestão somente em divergência';END IF;
   IF p_operacao='corrigir' THEN
    IF jsonb_typeof(p_dados->'revisao') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'revisao','') !~ '^[0-9]{1,9}$' OR p_dados->>'revisao' IS DISTINCT FROM v_item->>'revisao_execucao' THEN RAISE EXCEPTION 'Registro atualizado, consulte novamente';END IF;
    IF (v_item->>'quantidade_separada')::numeric IS DISTINCT FROM v_q OR v_item->>'motivo_divergencia' IS DISTINCT FROM v_motivo OR v_item->>'sugestao_sku' IS DISTINCT FROM v_sug->>'sku' THEN
     UPDATE bigmais_exp.producao_designacao_itens SET historico_correcoes=historico_correcoes||jsonb_build_array(jsonb_build_object('em',clock_timestamp(),'por',p_auth_id,'revisao',revisao_execucao,'anterior',jsonb_build_object('quantidade',quantidade_separada,'motivo',motivo_divergencia,'sku',sugestao_sku,'ean',sugestao_ean,'descricao',sugestao_descricao),'novo',jsonb_build_object('quantidade',v_q,'motivo',v_motivo,'sku',v_sug->>'sku','ean',v_sug->>'ean','descricao',v_sug->>'descricao'))),revisao_execucao=revisao_execucao+1,quantidade_separada=v_q,motivo_divergencia=v_motivo,sugestao_sku=v_sug->>'sku',sugestao_ean=v_sug->>'ean',sugestao_descricao=v_sug->>'descricao' WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND concluido_em IS NOT NULL AND revisao_execucao=(p_dados->>'revisao')::int;
     IF NOT FOUND THEN RAISE EXCEPTION 'Registro atualizado, consulte novamente';END IF;
    END IF;
    IF v_conciliar THEN UPDATE bigmais_exp.producao_designacao_itens SET historico_conciliacoes=historico_conciliacoes||jsonb_build_array(jsonb_build_object('chave',v_chave_conc,'por',p_auth_id,'em',clock_timestamp(),'payload',v_payload)) WHERE designacao_id=v_id AND item_id=v_item_id AND ativo;END IF;
    RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
   END IF;
   IF p_operacao='baixar' AND v_item->>'situacao_separacao'='DESIGNADO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=clock_timestamp(),iniciado_por=p_auth_id WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Início não confirmado';END IF;
    v_item:=jsonb_set(v_item,'{situacao_separacao}','"EM_SEPARACAO"');
   END IF;
   IF v_item->>'situacao_separacao'='EM_SEPARACAO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET concluido_em=clock_timestamp(),concluido_por=p_auth_id,quantidade_separada=v_q,motivo_divergencia=v_motivo,sugestao_sku=v_sug->>'sku',sugestao_ean=v_sug->>'ean',sugestao_descricao=v_sug->>'descricao' WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NOT NULL AND concluido_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Conclusão não confirmada';END IF;
   ELSIF v_item->>'situacao_separacao' NOT IN ('SEPARADO','DIVERGENCIA') OR (v_item->>'quantidade_separada')::numeric IS DISTINCT FROM v_q OR v_item->>'motivo_divergencia' IS DISTINCT FROM v_motivo OR v_item->>'sugestao_sku' IS DISTINCT FROM v_sug->>'sku' THEN RAISE EXCEPTION 'Inicie o item ou confira o registro já concluído';END IF;
  END IF;
  IF v_conciliar THEN UPDATE bigmais_exp.producao_designacao_itens SET historico_conciliacoes=historico_conciliacoes||jsonb_build_array(jsonb_build_object('chave',v_chave_conc,'por',p_auth_id,'em',clock_timestamp(),'payload',v_payload)) WHERE designacao_id=v_id AND item_id=v_item_id AND ativo;END IF;
  RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
 ELSE RAISE EXCEPTION 'Operação inválida';END IF;
END $function$
 AND v_item->>'loja_id'='loja-9-5181' THEN
     SELECT (10-(sum(substring(v_codigo from n for 1)::int * CASE WHEN n%2=0 THEN 3 ELSE 1 END)%10))%10 INTO v_dv FROM generate_series(1,12) n;
     IF v_dv=substring(v_codigo from 13 for 1)::int THEN
      v_bloco:=substring(v_codigo from 2 for 6);
      v_sku_balanca:=CASE v_bloco WHEN '084770' THEN '990031' WHEN '000090' THEN '990032' WHEN '000680' THEN '990033' ELSE NULL END;
     END IF;
    END IF;
    WITH catalogo AS (
     SELECT DISTINCT i.sku,i.ean,i.descricao,i.unidade FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
     WHERE p.loja_id=v_item->>'loja_id' AND p.arquivo_id IS NULL AND p.pedido_id BETWEEN '999999990001' AND '999999990096' AND imp.status='CONCLUIDA' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1' AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2'
    ), exatos AS (
     SELECT * FROM catalogo c WHERE c.sku=v_codigo OR c.ean=v_codigo
    ), encontrados AS (
     SELECT * FROM exatos
     UNION ALL
     SELECT * FROM catalogo c WHERE NOT EXISTS(SELECT 1 FROM exatos) AND c.sku=v_sku_balanca AND c.ean=v_bloco AND c.unidade='KG'
    )
    SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') INTO v_catalogo FROM encontrados c;
    -- Sugestão apenas informativa: KG/UN podem diferir, sem conversão ou alteração do pedido.
    v_erro_sug:=CASE
     WHEN jsonb_array_length(v_catalogo)>1 THEN 'AMBIGUO'
     WHEN jsonb_array_length(v_catalogo)=0 THEN CASE
      WHEN v_codigo ~ '^2[0-9]{12}$' AND v_item->>'loja_id'='loja-9-5181' AND v_dv IS DISTINCT FROM substring(v_codigo from 13 for 1)::int THEN 'DV_INVALIDO'
      WHEN v_codigo ~ '^2[0-9]{12}$' THEN 'SEM_VINCULO'
      ELSE 'NAO_LOCALIZADO' END
     WHEN v_catalogo->0->>'sku'=v_item->>'sku' THEN 'MESMO_PRODUTO'
     ELSE NULL END;
    IF v_erro_sug IS NOT NULL THEN
     IF p_operacao='sugerir' THEN RETURN jsonb_build_object('modo','SUGESTAO','homologacao',true,'produto',NULL,'motivo',v_erro_sug);END IF;
     RAISE EXCEPTION 'Sugestão inválida';
    END IF;
    v_sug:=v_catalogo->0;
   END IF;
   IF p_operacao='sugerir' THEN
    IF v_sug IS NULL OR v_item->>'finalizado_em' IS NOT NULL OR v_item->>'situacao_separacao' NOT IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA') THEN RAISE EXCEPTION 'Sugestão indisponível';END IF;
    RETURN jsonb_build_object('modo','SUGESTAO','homologacao',true,'produto',v_sug);
   END IF;
  END IF;
  IF p_operacao='iniciar' THEN
   IF (p_dados-ARRAY['designacao_id','item_id'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   IF v_item->>'situacao_separacao'='DESIGNADO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=clock_timestamp(),iniciado_por=p_auth_id WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Início não confirmado';END IF;
   ELSIF v_item->>'situacao_separacao'<>'EM_SEPARACAO' THEN RAISE EXCEPTION 'Item já concluído';END IF;
  ELSE
   IF p_operacao='concluir' AND (p_dados-ARRAY['designacao_id','item_id','quantidade','motivo'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   IF jsonb_typeof(p_dados->'quantidade') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Quantidade ou motivo inválido';END IF;
   v_q:=(p_dados->>'quantidade')::numeric;v_motivo:=nullif(btrim(p_dados->>'motivo'),'');
   IF (v_item->>'unidade_designada'<>'KG' AND v_q>(v_item->>'quantidade_designada')::numeric) OR (v_item->>'unidade_designada'='UN' AND v_q<>trunc(v_q)) OR coalesce(length(v_motivo),0)>300 THEN RAISE EXCEPTION 'Confira a quantidade';END IF;
   IF v_sug IS NOT NULL AND v_q>=(v_item->>'quantidade_designada')::numeric THEN RAISE EXCEPTION 'Sugestão somente em divergência';END IF;
   IF p_operacao='corrigir' THEN
    IF jsonb_typeof(p_dados->'revisao') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'revisao','') !~ '^[0-9]{1,9}$' OR p_dados->>'revisao' IS DISTINCT FROM v_item->>'revisao_execucao' THEN RAISE EXCEPTION 'Registro atualizado, consulte novamente';END IF;
    IF (v_item->>'quantidade_separada')::numeric IS DISTINCT FROM v_q OR v_item->>'motivo_divergencia' IS DISTINCT FROM v_motivo OR v_item->>'sugestao_sku' IS DISTINCT FROM v_sug->>'sku' THEN
     UPDATE bigmais_exp.producao_designacao_itens SET historico_correcoes=historico_correcoes||jsonb_build_array(jsonb_build_object('em',clock_timestamp(),'por',p_auth_id,'revisao',revisao_execucao,'anterior',jsonb_build_object('quantidade',quantidade_separada,'motivo',motivo_divergencia,'sku',sugestao_sku,'ean',sugestao_ean,'descricao',sugestao_descricao),'novo',jsonb_build_object('quantidade',v_q,'motivo',v_motivo,'sku',v_sug->>'sku','ean',v_sug->>'ean','descricao',v_sug->>'descricao'))),revisao_execucao=revisao_execucao+1,quantidade_separada=v_q,motivo_divergencia=v_motivo,sugestao_sku=v_sug->>'sku',sugestao_ean=v_sug->>'ean',sugestao_descricao=v_sug->>'descricao' WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND concluido_em IS NOT NULL AND revisao_execucao=(p_dados->>'revisao')::int;
     IF NOT FOUND THEN RAISE EXCEPTION 'Registro atualizado, consulte novamente';END IF;
    END IF;
    IF v_conciliar THEN UPDATE bigmais_exp.producao_designacao_itens SET historico_conciliacoes=historico_conciliacoes||jsonb_build_array(jsonb_build_object('chave',v_chave_conc,'por',p_auth_id,'em',clock_timestamp(),'payload',v_payload)) WHERE designacao_id=v_id AND item_id=v_item_id AND ativo;END IF;
    RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
   END IF;
   IF p_operacao='baixar' AND v_item->>'situacao_separacao'='DESIGNADO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=clock_timestamp(),iniciado_por=p_auth_id WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Início não confirmado';END IF;
    v_item:=jsonb_set(v_item,'{situacao_separacao}','"EM_SEPARACAO"');
   END IF;
   IF v_item->>'situacao_separacao'='EM_SEPARACAO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET concluido_em=clock_timestamp(),concluido_por=p_auth_id,quantidade_separada=v_q,motivo_divergencia=v_motivo,sugestao_sku=v_sug->>'sku',sugestao_ean=v_sug->>'ean',sugestao_descricao=v_sug->>'descricao' WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NOT NULL AND concluido_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Conclusão não confirmada';END IF;
   ELSIF v_item->>'situacao_separacao' NOT IN ('SEPARADO','DIVERGENCIA') OR (v_item->>'quantidade_separada')::numeric IS DISTINCT FROM v_q OR v_item->>'motivo_divergencia' IS DISTINCT FROM v_motivo OR v_item->>'sugestao_sku' IS DISTINCT FROM v_sug->>'sku' THEN RAISE EXCEPTION 'Inicie o item ou confira o registro já concluído';END IF;
  END IF;
  IF v_conciliar THEN UPDATE bigmais_exp.producao_designacao_itens SET historico_conciliacoes=historico_conciliacoes||jsonb_build_array(jsonb_build_object('chave',v_chave_conc,'por',p_auth_id,'em',clock_timestamp(),'payload',v_payload)) WHERE designacao_id=v_id AND item_id=v_item_id AND ativo;END IF;
  RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
 ELSE RAISE EXCEPTION 'Operação inválida';END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_consulta_v2(p_auth_id uuid, p_session_id uuid, p_area text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE; v_result jsonb; v_rev bigint; v_acao text; v_raiz boolean; v_lojas text[];
BEGIN
 v_acao:=CASE p_area WHEN 'departamentos' THEN 'consultar_separacao_producao' WHEN 'designacoes' THEN 'consultar_designacoes_producao' WHEN 'mapas' THEN 'emitir_mapas_producao' WHEN 'relatorio' THEN 'consultar_relatorios_producao' ELSE NULL END;
 SELECT a.* INTO v_acesso FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions s ON s.user_id=a.auth_id
 WHERE a.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>now()) AND a.ativo;
 IF NOT FOUND OR v_acao IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada'; END IF;
 v_raiz:=v_acesso.perfil='admin' AND v_acesso.tipo_acesso='admin' AND 'gerenciar_usuarios'=ANY(v_acesso.acoes);
 IF NOT v_raiz AND NOT (v_acesso.tipo_acesso='operacional' AND v_acesso.perfil IN ('atendimento','financeiro') AND NOT ('gerenciar_usuarios'=ANY(v_acesso.acoes)) AND v_acao=ANY(v_acesso.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada'; END IF;
 SELECT coalesce(array_agg(l.id),ARRAY[]::text[]) INTO v_lojas FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome);
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
  WITH base AS (
   SELECT i.id::text item_id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_prevista,p.status_origem,p.modalidade,CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END rota,p.turno,
   i.sku,i.ean,i.descricao,i.departamento,i.unidade,i.qtd_original,i.qtd_origem,i.item_incluido,i.item_ajustado,i.item_cortado,i.observacao,
   di.designacao_id::text designacao_id,d.separador_auth_id::text separador_id,a.nome separador,di.quantidade quantidade_designada,di.unidade unidade_designada,di.iniciado_em,di.concluido_em,di.quantidade_separada,di.motivo_divergencia,di.sugestao_sku,di.sugestao_ean,di.sugestao_descricao,d.finalizado_em,d.iniciado_coletor_em,di.revisao_execucao,(di.concluido_por=d.separador_auth_id) concluido_pelo_separador,
   di.origem_superada,di.complemento_de::text complemento_de,di.saldo_anterior,di.alvo_origem,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) saldo_separado_acumulado,md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) revisao_conferencia,
   di.retirado_acumulado,di.alvo_conferido,di.revisao_conferida,di.historico_retiradas,jsonb_array_length(di.historico_conciliacoes) conciliacoes_fisicas,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 'LIBERAR' WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN 'CONFERIR' ELSE NULL END acao_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN greatest(0,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))-(CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)) WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 0 ELSE NULL END quantidade_retirar,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL OR di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END) ELSE NULL END alvo_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0
   AND i.qtd_origem>coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade) AND i.qtd_origem>(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))
   AND di.sugestao_sku IS NULL AND (i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade')
   AND a.ativo IS TRUE AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
   THEN i.qtd_origem-(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) ELSE NULL END quantidade_complementar,
   CASE WHEN di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND di.revisao_conferida=md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) AND di.revisao_origem=md5((to_jsonb(i)-'atualizado_em')::text) THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND di.alvo_conferido IS NOT NULL AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)<>di.alvo_conferido THEN 'REVISAR'
   WHEN di.item_id IS NOT NULL AND (di.revisao_origem<>md5((to_jsonb(i)-'atualizado_em')::text) OR (d.finalizado_em IS NULL AND (a.ativo IS NOT TRUE OR NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) OR d.loja_id<>p.loja_id OR d.departamento IS DISTINCT FROM i.departamento OR d.rota_retirada IS DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END OR (p.status_origem NOT IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND NOT (di.concluido_em IS NOT NULL AND p.status_origem IN ('EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA','ENTREGUE'))) OR p.arquivo_id IS NOT NULL) THEN 'REVISAR'
   WHEN di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.iniciado_em IS NOT NULL THEN 'EM_SEPARACAO'
   WHEN di.item_id IS NOT NULL THEN 'DESIGNADO'
   WHEN p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.qtd_origem>0 AND i.item_cortado IS NOT TRUE AND i.departamento IS NOT NULL AND btrim(i.departamento)<>'' AND (p.modalidade='RETIRADA' OR nullif(btrim(p.rota),'') IS NOT NULL) THEN 'PENDENTE'
   ELSE 'NAO_ELEGIVEL' END situacao_separacao
   FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.lojas l ON l.id=p.loja_id JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
   LEFT JOIN bigmais_exp.producao_designacao_itens di ON di.item_id=i.id AND di.ativo LEFT JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id
   WHERE p.arquivo_id IS NULL AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
   AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))
  AND bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
  AND (d.id IS NULL OR d.loja_id=p.loja_id)
  )
  SELECT jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'revisao',v_rev::text,
    'itens',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.loja_id,b.departamento,b.rota,b.pedido_id,b.sku),'[]') FROM base b),
    'colaboradores',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',a.nome,'lojas',(SELECT coalesce(jsonb_agg(l.id ORDER BY l.id),'[]') FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.ativo AND a.nome IS NOT NULL),
    'habilitacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',coalesce(a.nome,'Cadastro indisponível'),'lojas',(SELECT coalesce(jsonb_agg('Loja '||l.numero||' - '||l.nome ORDER BY l.numero),'[]') FROM bigmais_exp.lojas l WHERE l.id=ANY(a.lojas_adicionais)),'elegivel',a.elegivel,'habilitado',a.habilitado,'ativo',a.ativo) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.elegivel OR a.habilitado),
    'designacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',d.id::text,'loja_id',d.loja_id,'departamento',d.departamento,'rota',d.rota_retirada,'separador',a.nome,'situacao',d.situacao,'criado_em',d.criado_em,'itens',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id AND (di.ativo OR d.situacao='CANCELADA')),'retiradas',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id AND jsonb_array_length(di.historico_retiradas)>0)) ORDER BY d.id DESC),'[]') FROM bigmais_exp.producao_designacoes d LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id JOIN bigmais_exp.lojas ld ON ld.id=d.loja_id WHERE (NOT bigmais_exp.producao_piloto_real_ativo() OR bigmais_exp.producao_designacao_piloto_v1(d.id)) AND bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||ld.numero||' - '||ld.nome)))

 INTO v_result;
 -- Projeção por área. A resposta antiga integral permanece na RPC v1 para o administrador.
 -- Não expor histórico de outros usuários, IDs de habilitação nem chaves de requisição a leitores.
 v_result:=jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'area',p_area,'revisao',v_rev::text,
 'itens',(SELECT coalesce(jsonb_agg(
 CASE WHEN p_area='mapas' THEN (SELECT jsonb_object_agg(k.key,k.value) FROM jsonb_each(j) k WHERE k.key=ANY(ARRAY['item_id','loja_id','loja','pedido_id','data_prevista','status_origem','modalidade','rota','turno','sku','ean','descricao','departamento','unidade','qtd_origem','item_cortado','observacao','separador','separador_id','situacao_separacao','origem_superada','complemento_de','quantidade_designada']))
 ELSE j-ARRAY['historico_retiradas','revisao_conferida']
 - CASE WHEN p_area='designacoes' AND (v_raiz OR ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']::text[] <@ v_acesso.acoes) THEN ARRAY[]::text[] ELSE ARRAY['quantidade_complementar'] END
 - CASE WHEN p_area='designacoes' AND (v_raiz OR ARRAY['consultar_designacoes_producao','conferir_retiradas_producao']::text[] <@ v_acesso.acoes) THEN ARRAY[]::text[] ELSE ARRAY['acao_retirada','quantidade_retirar','alvo_retirada'] END
 - CASE WHEN p_area='designacoes' AND (v_raiz OR ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']::text[] <@ v_acesso.acoes OR ARRAY['consultar_designacoes_producao','conferir_retiradas_producao']::text[] <@ v_acesso.acoes) THEN ARRAY[]::text[] ELSE ARRAY['revisao_conferencia'] END END ORDER BY ord),'[]')
 FROM jsonb_array_elements(v_result->'itens') WITH ORDINALITY e(j,ord)
 WHERE j->>'loja_id'=ANY(v_lojas)
 AND (p_area<>'mapas' OR j->>'situacao_separacao' IN ('PENDENTE','DESIGNADO','EM_SEPARACAO'))
 AND (p_area NOT IN ('designacoes','relatorio') OR j->>'designacao_id' IS NOT NULL)),
 'designacoes',CASE WHEN p_area='designacoes' THEN v_result->'designacoes' ELSE '[]'::jsonb END,
 'colaboradores',CASE WHEN p_area='departamentos' AND (v_raiz OR ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']::text[] <@ v_acesso.acoes) THEN
 (SELECT coalesce(jsonb_agg(jsonb_build_object('id',j->>'id','nome',j->>'nome','lojas',(SELECT coalesce(jsonb_agg(x),'[]') FROM jsonb_array_elements_text(j->'lojas') x WHERE x=ANY(v_lojas)))),'[]') FROM jsonb_array_elements(v_result->'colaboradores') j WHERE EXISTS(SELECT 1 FROM jsonb_array_elements_text(j->'lojas') x WHERE x=ANY(v_lojas))) ELSE '[]'::jsonb END,
 'habilitacoes','[]'::jsonb);
 RETURN v_result;
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_contexto_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 v_uid uuid:=auth.uid(); v_session text:=auth.jwt()->>'session_id'; v_lojas jsonb; v_rev bigint;
BEGIN
 IF v_uid IS NULL OR auth.jwt()->>'role' IS DISTINCT FROM 'authenticated' OR v_session IS NULL OR v_session !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso à prévia indisponível';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id=v_session::uuid AND s.user_id=v_uid AND (s.not_after IS NULL OR s.not_after>now())) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso à prévia indisponível';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso à prévia indisponível';
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'numero',l.numero,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) INTO v_lojas FROM bigmais_exp.lojas l;
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 RETURN jsonb_build_object('modo','PREVIA','piloto_real',bigmais_exp.producao_piloto_real_ativo(),'gravacao_liberada',false,'revisao',v_rev::text,'lojas',v_lojas);
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_contexto_v2(p_auth_id uuid, p_session_id uuid, p_area text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; v_lojas jsonb; v_rev bigint; acao text; raiz boolean;
BEGIN
 acao:=CASE p_area WHEN 'departamentos' THEN 'consultar_separacao_producao' WHEN 'designacoes' THEN 'consultar_designacoes_producao' WHEN 'mapas' THEN 'emitir_mapas_producao' WHEN 'relatorio' THEN 'consultar_relatorios_producao' WHEN 'painel' THEN 'consultar_pedidos_producao' WHEN 'importacao' THEN 'importar_pedidos_producao' ELSE NULL END;
 SELECT x.* INTO a FROM bigmais_exp.acessos_auth_exp x JOIN auth.sessions s ON s.user_id=x.auth_id WHERE x.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>now()) AND x.ativo;
 IF NOT FOUND OR acao IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 raiz:=a.tipo_acesso='admin' AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes);
 IF NOT raiz AND NOT (a.tipo_acesso='operacional' AND a.perfil IN ('atendimento','financeiro') AND NOT ('gerenciar_usuarios'=ANY(a.acoes)) AND acao=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'numero',l.numero,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) INTO v_lojas FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome);
 IF jsonb_array_length(v_lojas)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 RETURN jsonb_build_object('modo','PREVIA','piloto_real',bigmais_exp.producao_piloto_real_ativo(),'gravacao_liberada',false,'revisao',v_rev::text,'lojas',v_lojas,'area',p_area,'administrador',raiz,'acoes',to_jsonb(a.acoes));
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_departamentos_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_rev bigint;v_result jsonb;v_ids bigint[];v_chave uuid;v_sep uuid;v_id bigint;v_d bigmais_exp.producao_designacoes%ROWTYPE;v_item jsonb;v_q numeric;v_motivo text;v_item_id bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions s ON s.user_id=a.auth_id WHERE a.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso não autorizado';END IF;
 IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 IF bigmais_exp.producao_piloto_real_ativo() AND p_operacao IN ('designar','cancelar','complementar','conferir_retirada') THEN RETURN public.bigmais_exp_producao_mutacao_v2(p_auth_id,p_session_id,p_operacao,p_dados);END IF;
 IF p_operacao='habilitar_separador' THEN
  IF (p_dados-ARRAY['auth_id','habilitado'])<>'{}' OR coalesce(p_dados->>'auth_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR jsonb_typeof(p_dados->'habilitado') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Habilitação inválida';END IF;
  v_sep:=(p_dados->>'auth_id')::uuid;
  IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.auth_id=v_sep AND (CASE WHEN (p_dados->>'habilitado')::boolean THEN a.elegivel ELSE a.habilitado END)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Colaborador indisponível para esta alteração';END IF;
  INSERT INTO bigmais_exp.producao_habilitacoes_separador_v1(auth_id,habilitado,alterado_por,alterado_em,historico)
  VALUES(v_sep,(p_dados->>'habilitado')::boolean,p_auth_id,clock_timestamp(),jsonb_build_array(jsonb_build_object('por',p_auth_id,'em',clock_timestamp(),'habilitado',(p_dados->>'habilitado')::boolean)))
  ON CONFLICT(auth_id) DO UPDATE SET habilitado=excluded.habilitado,alterado_por=excluded.alterado_por,alterado_em=excluded.alterado_em,historico=bigmais_exp.producao_habilitacoes_separador_v1.historico||excluded.historico
  WHERE bigmais_exp.producao_habilitacoes_separador_v1.habilitado IS DISTINCT FROM excluded.habilitado;
  RETURN jsonb_build_object('modo','HABILITACAO','homologacao',true,'auth_id',v_sep::text,'habilitado',(p_dados->>'habilitado')::boolean);
 ELSIF p_operacao='listar' THEN
  IF p_dados<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos inesperados';END IF;
  WITH base AS (
   SELECT i.id::text item_id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_prevista,p.status_origem,p.modalidade,CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END rota,p.turno,
   i.sku,i.ean,i.descricao,i.departamento,i.unidade,i.qtd_original,i.qtd_origem,i.item_incluido,i.item_ajustado,i.item_cortado,i.observacao,
   di.designacao_id::text designacao_id,d.separador_auth_id::text separador_id,a.nome separador,di.quantidade quantidade_designada,di.unidade unidade_designada,di.iniciado_em,di.concluido_em,di.quantidade_separada,di.motivo_divergencia,di.sugestao_sku,di.sugestao_ean,di.sugestao_descricao,d.finalizado_em,d.iniciado_coletor_em,di.revisao_execucao,(di.concluido_por=d.separador_auth_id) concluido_pelo_separador,
   di.origem_superada,di.complemento_de::text complemento_de,di.saldo_anterior,di.alvo_origem,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) saldo_separado_acumulado,md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) revisao_conferencia,
   di.retirado_acumulado,di.alvo_conferido,di.revisao_conferida,di.historico_retiradas,jsonb_array_length(di.historico_conciliacoes) conciliacoes_fisicas,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 'LIBERAR' WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN 'CONFERIR' ELSE NULL END acao_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN greatest(0,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))-(CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)) WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 0 ELSE NULL END quantidade_retirar,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL OR di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END) ELSE NULL END alvo_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0
   AND i.qtd_origem>coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade) AND i.qtd_origem>(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))
   AND di.sugestao_sku IS NULL AND (i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade')
   AND a.ativo IS TRUE AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
   THEN i.qtd_origem-(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) ELSE NULL END quantidade_complementar,
   CASE WHEN di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND di.revisao_conferida=md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) AND di.revisao_origem=md5((to_jsonb(i)-'atualizado_em')::text) THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND di.alvo_conferido IS NOT NULL AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)<>di.alvo_conferido THEN 'REVISAR'
   WHEN di.item_id IS NOT NULL AND (di.revisao_origem<>md5((to_jsonb(i)-'atualizado_em')::text) OR (d.finalizado_em IS NULL AND (a.ativo IS NOT TRUE OR NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) OR d.loja_id<>p.loja_id OR d.departamento IS DISTINCT FROM i.departamento OR d.rota_retirada IS DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END OR (p.status_origem NOT IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND NOT (di.concluido_em IS NOT NULL AND p.status_origem IN ('EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA','ENTREGUE'))) OR p.arquivo_id IS NOT NULL) THEN 'REVISAR'
   WHEN di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.iniciado_em IS NOT NULL THEN 'EM_SEPARACAO'
   WHEN di.item_id IS NOT NULL THEN 'DESIGNADO'
   WHEN p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.qtd_origem>0 AND i.item_cortado IS NOT TRUE AND i.departamento IS NOT NULL AND btrim(i.departamento)<>'' AND (p.modalidade='RETIRADA' OR nullif(btrim(p.rota),'') IS NOT NULL) THEN 'PENDENTE'
   ELSE 'NAO_ELEGIVEL' END situacao_separacao
   FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.lojas l ON l.id=p.loja_id JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
   LEFT JOIN bigmais_exp.producao_designacao_itens di ON di.item_id=i.id AND di.ativo LEFT JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id
   WHERE p.arquivo_id IS NULL AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
   AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))
  )
  SELECT jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'revisao',v_rev::text,
    'itens',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.loja_id,b.departamento,b.rota,b.pedido_id,b.sku),'[]') FROM base b),
    'colaboradores',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',a.nome,'lojas',(SELECT coalesce(jsonb_agg(l.id ORDER BY l.id),'[]') FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.ativo AND a.nome IS NOT NULL),
    'habilitacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',coalesce(a.nome,'Cadastro indisponível'),'lojas',(SELECT coalesce(jsonb_agg('Loja '||l.numero||' - '||l.nome ORDER BY l.numero),'[]') FROM bigmais_exp.lojas l WHERE l.id=ANY(a.lojas_adicionais)),'elegivel',a.elegivel,'habilitado',a.habilitado,'ativo',a.ativo) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.elegivel OR a.habilitado),
    'designacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',d.id::text,'loja_id',d.loja_id,'departamento',d.departamento,'rota',d.rota_retirada,'separador',a.nome,'situacao',d.situacao,'criado_em',d.criado_em,'itens',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id AND (di.ativo OR d.situacao='CANCELADA')),'retiradas',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id AND jsonb_array_length(di.historico_retiradas)>0)) ORDER BY d.id DESC),'[]') FROM bigmais_exp.producao_designacoes d LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id WHERE NOT bigmais_exp.producao_piloto_real_ativo() OR bigmais_exp.producao_designacao_piloto_v1(d.id)))
  INTO v_result;
  RETURN v_result;
 ELSIF p_operacao='designar' THEN
  IF (p_dados-ARRAY['revisao','chave','separador','loja','rota','departamento','itens'])<>'{}' OR jsonb_typeof(p_dados->'itens') IS DISTINCT FROM 'array' OR jsonb_array_length(p_dados->'itens') NOT BETWEEN 1 AND 1000 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_dados->'itens') x WHERE jsonb_typeof(x)<>'string' OR x#>>'{}' !~ '^[1-9][0-9]{0,17}$') THEN RAISE EXCEPTION 'Seleção inválida';END IF;
  v_chave:=(p_dados->>'chave')::uuid;v_sep:=(p_dados->>'separador')::uuid;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=v_chave) THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  SELECT array_agg((x#>>'{}')::bigint) INTO v_ids FROM jsonb_array_elements(p_dados->'itens') x;
  RETURN bigmais_exp.producao_designar_rascunho_v1(p_auth_id,p_session_id,v_sep,p_dados->>'loja',p_dados->>'rota',p_dados->>'departamento',v_ids,v_chave)||jsonb_build_object('modo','DESIGNACAO','homologacao',true);
 ELSIF p_operacao='conferir_retirada' THEN
  IF (p_dados-ARRAY['designacao_id','item_id','revisao','conferencia','chave','quantidade','motivo'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'conferencia','') !~ '^[a-f0-9]{32}$' OR coalesce(p_dados->>'chave','') !~ '^[a-fA-F0-9-]{36}$' OR jsonb_typeof(p_dados->'quantidade') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'Conferência inválida';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;v_item_id:=(p_dados->>'item_id')::bigint;v_chave:=(p_dados->>'chave')::uuid;v_q:=(p_dados->>'quantidade')::numeric;v_motivo:=btrim(p_dados->>'motivo');
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di CROSS JOIN LATERAL jsonb_array_elements(di.historico_retiradas) h WHERE di.designacao_id=v_id AND di.item_id=v_item_id AND h->>'chave'=v_chave::text AND h->>'por'=p_auth_id::text AND h->>'conferencia'=p_dados->>'conferencia' AND (h->>'retirada')::numeric=v_q AND h->>'motivo'=v_motivo) THEN
   RETURN jsonb_build_object('modo','RETIRADA','homologacao',true,'id',v_id::text,'reenvio',true);
  END IF;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  v_result:=public.bigmais_exp_producao_departamentos_v1(p_auth_id,p_session_id,'listar','{}');
  SELECT x INTO v_item FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'item_id'=v_item_id::text;
  IF v_item IS NULL OR v_item->>'situacao_separacao'<>'REVISAR' OR v_item->>'revisao_conferencia' IS DISTINCT FROM p_dados->>'conferencia' OR v_item->>'acao_retirada' IS NULL THEN RAISE EXCEPTION 'Item indisponível para conferência';END IF;
  IF v_q>(v_item->>'saldo_separado_acumulado')::numeric OR (v_item->>'unidade_designada'='UN' AND (v_q<>trunc(v_q) OR v_q<>(v_item->>'quantidade_retirar')::numeric)) OR ((v_item->>'alvo_retirada')::numeric=0 AND v_q<>(v_item->>'saldo_separado_acumulado')::numeric) OR ((v_item->>'quantidade_retirar')::numeric=0 AND v_q<>0) THEN RAISE EXCEPTION 'Confira a quantidade retirada';END IF;
  -- As baixas originais nunca são editadas. O movimento físico é registrado separadamente.
  UPDATE bigmais_exp.producao_designacao_itens di SET
   retirado_acumulado=di.retirado_acumulado+v_q,alvo_conferido=(v_item->>'alvo_retirada')::numeric,revisao_conferida=p_dados->>'conferencia',
   revisao_origem=md5((to_jsonb(i)-'atualizado_em')::text),
   ativo=CASE WHEN v_item->>'acao_retirada'='LIBERAR' THEN false ELSE di.ativo END,
   historico_retiradas=di.historico_retiradas||jsonb_build_array(jsonb_build_object('chave',v_chave,'por',p_auth_id,'em',clock_timestamp(),'conferencia',p_dados->>'conferencia','acao',v_item->>'acao_retirada','motivo',v_motivo,'anterior',coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade),'atual',(v_item->>'alvo_retirada')::numeric,'retirada',v_q,'saldo_antes',(v_item->>'saldo_separado_acumulado')::numeric,'saldo_depois',(v_item->>'saldo_separado_acumulado')::numeric-v_q))
   FROM bigmais_exp.pedidos_itens i WHERE di.designacao_id=v_id AND di.item_id=v_item_id AND di.ativo AND NOT di.origem_superada AND i.id=di.item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conferência não registrada';END IF;
  IF v_item->>'acao_retirada'='LIBERAR' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND ativo) THEN UPDATE bigmais_exp.producao_designacoes SET situacao='CANCELADA' WHERE id=v_id AND iniciado_coletor_em IS NULL AND finalizado_em IS NULL;END IF;
  RETURN jsonb_build_object('modo','RETIRADA','homologacao',true,'id',v_id::text,'retirada',v_q,'reenvio',false);
 ELSIF p_operacao='complementar' THEN
  IF (p_dados-ARRAY['designacao_id','item_id','revisao','conferencia','chave'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'conferencia','') !~ '^[a-f0-9]{32}$' OR coalesce(p_dados->>'chave','') !~ '^[a-fA-F0-9-]{36}$' THEN RAISE EXCEPTION 'Revisão inválida';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;v_item_id:=(p_dados->>'item_id')::bigint;v_chave:=(p_dados->>'chave')::uuid;
  SELECT * INTO v_d FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=v_chave;
  IF FOUND THEN
   IF v_d.criado_por<>p_auth_id OR NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_d.id AND item_id=v_item_id AND complemento_de=v_id) THEN RAISE EXCEPTION 'Chave em conflito';END IF;
   RETURN jsonb_build_object('modo','COMPLEMENTO','homologacao',true,'id',v_d.id::text,'reenvio',true);
  END IF;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  v_result:=public.bigmais_exp_producao_departamentos_v1(p_auth_id,p_session_id,'listar','{}');
  SELECT x INTO v_item FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'item_id'=v_item_id::text;
  IF v_item IS NULL OR v_item->>'situacao_separacao'<>'REVISAR' OR v_item->>'revisao_conferencia' IS DISTINCT FROM p_dados->>'conferencia' OR v_item->>'quantidade_complementar' IS NULL THEN RAISE EXCEPTION 'Item indisponível para complemento. Atualize a consulta';END IF;
  v_q:=(v_item->>'quantidade_complementar')::numeric;
  IF v_q<=0 THEN RAISE EXCEPTION 'Saldo inválido';END IF;
  UPDATE bigmais_exp.producao_designacao_itens SET origem_superada=true WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND NOT origem_superada AND concluido_em IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Revisão já tratada';END IF;
  INSERT INTO bigmais_exp.producao_designacoes(chave_requisicao,separador_auth_id,criado_por,loja_id,rota_retirada,departamento)
  SELECT v_chave,separador_auth_id,p_auth_id,loja_id,rota_retirada,departamento FROM bigmais_exp.producao_designacoes WHERE id=v_id AND finalizado_em IS NOT NULL AND situacao='RASCUNHO'
  RETURNING id INTO v_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Designação anterior não finalizada';END IF;
  INSERT INTO bigmais_exp.producao_designacao_itens(designacao_id,item_id,quantidade,unidade,revisao_origem,complemento_de,saldo_anterior,alvo_origem)
  SELECT v_id,i.id,v_q,i.unidade,md5((to_jsonb(i)-'atualizado_em')::text),(p_dados->>'designacao_id')::bigint,(v_item->>'saldo_separado_acumulado')::numeric,i.qtd_origem FROM bigmais_exp.pedidos_itens i WHERE i.id=v_item_id;
  RETURN jsonb_build_object('modo','COMPLEMENTO','homologacao',true,'id',v_id::text,'quantidade',v_q,'reenvio',false);
 ELSIF p_operacao IN ('iniciar','concluir') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='A execução deve ser realizada exclusivamente pelo coletor';
 ELSIF p_operacao='cancelar' THEN
  IF (p_dados-ARRAY['id'])<>'{}' OR coalesce(p_dados->>'id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Designação inválida';END IF;
  v_id:=(p_dados->>'id')::bigint;
  SELECT * INTO v_d FROM bigmais_exp.producao_designacoes WHERE id=v_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Designação indisponível';END IF;
  IF v_d.situacao='RASCUNHO' THEN
   IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND complemento_de IS NOT NULL) THEN RAISE EXCEPTION 'Complemento exige revisão específica; não pode ser cancelado por esta operação';END IF;
   IF v_d.iniciado_coletor_em IS NOT NULL OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND iniciado_em IS NOT NULL) THEN RAISE EXCEPTION 'Designação com execução iniciada não pode ser cancelada';END IF;
   UPDATE bigmais_exp.producao_designacao_itens SET ativo=false WHERE designacao_id=v_id AND ativo;
   UPDATE bigmais_exp.producao_designacoes SET situacao='CANCELADA' WHERE id=v_id;
  END IF;
  RETURN jsonb_build_object('modo','CANCELAMENTO','homologacao',true,'id',v_id::text,'situacao','CANCELADA');
 ELSE RAISE EXCEPTION 'Operação inválida';END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_historico_v2(p_auth_id uuid, p_session_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c jsonb;
BEGIN
 c:=public.bigmais_exp_producao_contexto_v2(p_auth_id,p_session_id,'importacao');
 IF bigmais_exp.producao_piloto_real_ativo() THEN
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',i.id::text,'concluido_em',i.concluido_em,'responsavel',coalesce(u.nome,i.iniciado_por),'pedidos',i.resumo->'pedidos','itens',i.resumo->'itens','novos',i.resumo->'novos','alterados',i.resumo->'alterados','inalterados',i.resumo->'inalterados') ORDER BY i.id DESC),'[]'::jsonb) FROM bigmais_exp.importacoes_pedidos i LEFT JOIN bigmais_exp.usuarios u ON u.usuario_id=i.iniciado_por WHERE i.status='CONCLUIDA' AND i.resumo->>'origem'='PILOTO_REAL_DEV_V1' AND jsonb_typeof(i.resumo->'lojas_piloto')='array' AND jsonb_array_length(i.resumo->'lojas_piloto')>0 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements_text(i.resumo->'lojas_piloto') l(id) WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(c->'lojas') cl WHERE cl->>'id'=l.id)));
 END IF;
 -- Os dois pares de homologação contêm ambas as lojas. Não retornar totais parciais,
 -- nomes ou metadados de lotes a operadores sem escopo para o lote inteiro.
 IF NOT (EXISTS(SELECT 1 FROM jsonb_array_elements(c->'lojas') l WHERE l->>'id'='loja-8-3408') AND EXISTS(SELECT 1 FROM jsonb_array_elements(c->'lojas') l WHERE l->>'id'='loja-9-5181')) THEN RETURN '[]'::jsonb;END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',i.id::text,'concluido_em',i.concluido_em,'responsavel',coalesce(u.nome,i.iniciado_por),'pedidos',i.resumo->'pedidos','itens',i.resumo->'itens','novos',i.resumo->'novos','alterados',i.resumo->'alterados','inalterados',i.resumo->'inalterados') ORDER BY i.id DESC),'[]'::jsonb)
 FROM bigmais_exp.importacoes_pedidos i LEFT JOIN bigmais_exp.usuarios u ON u.usuario_id=i.iniciado_por WHERE i.status='CONCLUIDA' AND ((i.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND i.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (i.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND i.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6')));
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_homologar_v2(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;r jsonb; v_id bigint; v_reg bigmais_exp.importacoes_pedidos%ROWTYPE; v_nome text;
BEGIN
 IF bigmais_exp.producao_piloto_real_ativo() THEN
  IF p_confirmacao IS DISTINCT FROM 'EXP' OR p_hash_completo IS NULL OR p_hash_rotas IS NULL OR p_hash_completo !~ '^[0-9a-f]{64} IS NULL OR p_hash_rotas IS NULL OR NOT ((p_hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND p_hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (p_hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND p_hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Somente arquivos de homologação autorizados'; END IF;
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
END $function$
 OR p_hash_rotas !~ '^[0-9a-f]{64} IS NULL OR p_hash_rotas IS NULL OR NOT ((p_hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND p_hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (p_hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND p_hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Somente arquivos de homologação autorizados'; END IF;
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
END $function$
 OR p_hash_completo=p_hash_rotas THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada';END IF;
  v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'importar');
  PERFORM pg_advisory_xact_lock(6192026,2);
  PERFORM bigmais_exp.producao_exigir_lote_v2(v_acesso,p_lote);
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x->'pedido'->>'pedido_id' IN ('999999999001','999999999002') OR (x->'pedido'->>'pedido_id' BETWEEN '999999990001' AND '999999990096' AND length(x->'pedido'->>'pedido_id')=12)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Identificador reservado à massa fictícia';END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos imp WHERE imp.hash_completo=p_hash_completo AND imp.hash_rotas=p_hash_rotas AND imp.resumo->>'origem' IS DISTINCT FROM 'PILOTO_REAL_DEV_V1') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Lote de outro ambiente de homologação';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x JOIN bigmais_exp.pedidos p ON p.loja_id=x->'pedido'->>'loja_id' AND p.pedido_id=x->'pedido'->>'pedido_id' LEFT JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id WHERE NOT bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Pedido pertence a outro conjunto de dados';END IF;
  r:=public.bigmais_exp_producao_importar_servidor_v2(p_auth_id,p_session_id,p_confirmacao,p_hash_completo,p_hash_rotas,p_revisao,p_lote);
  v_id:=(r->>'importacao_id')::bigint;
  IF NOT coalesce((r->>'reenvio')::boolean,false) THEN
   UPDATE bigmais_exp.importacoes_pedidos SET resumo=resumo||jsonb_build_object('origem','PILOTO_REAL_DEV_V1','lojas_piloto',(SELECT jsonb_agg(loja ORDER BY loja) FROM (SELECT DISTINCT x->'pedido'->>'loja_id' loja FROM jsonb_array_elements(p_lote) x) t)) WHERE id=v_id AND status='CONCLUIDA';
  END IF;
  SELECT * INTO STRICT v_reg FROM bigmais_exp.importacoes_pedidos WHERE id=v_id AND status='CONCLUIDA' AND resumo->>'origem'='PILOTO_REAL_DEV_V1';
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

CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_lotes_homologacao_v1(p_auth_id uuid, p_session_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM auth.sessions s JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=s.user_id WHERE s.id=p_session_id AND s.user_id=p_auth_id AND (s.not_after IS NULL OR s.not_after>now()) AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada'; END IF;
 IF bigmais_exp.producao_piloto_real_ativo() THEN RETURN public.bigmais_exp_producao_historico_v2(p_auth_id,p_session_id);END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',i.id::text,'concluido_em',i.concluido_em,'responsavel',coalesce(u.nome,i.iniciado_por),'pedidos',i.resumo->'pedidos','itens',i.resumo->'itens','novos',i.resumo->'novos','alterados',i.resumo->'alterados','inalterados',i.resumo->'inalterados') ORDER BY i.id DESC),'[]'::jsonb)
 FROM bigmais_exp.importacoes_pedidos i LEFT JOIN bigmais_exp.usuarios u ON u.usuario_id=i.iniciado_por WHERE i.status='CONCLUIDA' AND ((i.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND i.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (i.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND i.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6')));
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_painel_v1(p_auth_id uuid, p_session_id uuid, p_filtros jsonb, p_pedido_pk text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_perfil text;v_loja text;v_adicionais text[];v_result jsonb;v_id bigint;v_offset int;
BEGIN
 SELECT a.perfil,a.loja_id,a.lojas_adicionais INTO v_perfil,v_loja,v_adicionais
 FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions s ON s.user_id=a.auth_id
 WHERE a.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>now())
 AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada'; END IF;
 IF jsonb_typeof(p_filtros) IS DISTINCT FROM 'object' OR (p_filtros-ARRAY['loja','status','modalidade','inicio','fim','turno','busca','offset'])<>'{}'::jsonb OR octet_length(p_filtros::text)>4096 THEN RAISE EXCEPTION 'Filtros inválidos';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each(p_filtros) x WHERE jsonb_typeof(x.value)<>'string' OR length(x.value#>>'{}')>120) THEN RAISE EXCEPTION 'Filtros inválidos';END IF;
 IF coalesce(p_filtros->>'offset','0') !~ '^(0|[1-9][0-9]{0,4})$' THEN RAISE EXCEPTION 'Página inválida';END IF;
 v_offset:=coalesce(p_filtros->>'offset','0')::int;IF v_offset>10000 THEN RAISE EXCEPTION 'Página inválida';END IF;
 IF coalesce(p_filtros->>'inicio','')<>'' AND p_filtros->>'inicio' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR coalesce(p_filtros->>'fim','')<>'' AND p_filtros->>'fim' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'Data inválida';END IF;
 IF nullif(p_filtros->>'inicio','')::date>nullif(p_filtros->>'fim','')::date THEN RAISE EXCEPTION 'Período inválido';END IF;
 IF p_pedido_pk IS NOT NULL THEN
  IF p_pedido_pk !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Pedido inválido';END IF;
  v_id:=p_pedido_pk::bigint;
 END IF;
 WITH base AS MATERIALIZED (
 SELECT p.id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_pedido,p.data_prevista,p.status_origem,p.modalidade,p.rota,p.turno,p.hora_prevista_inicio,p.hora_prevista_fim,p.valor_origem,p.atualizado_em
 FROM bigmais_exp.pedidos p JOIN bigmais_exp.lojas l ON l.id=p.loja_id
 JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
 WHERE p.arquivo_id IS NULL AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
 AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))
 AND bigmais_exp.loja_no_escopo_exp(v_perfil,v_loja,v_adicionais,'Loja '||l.numero||' - '||l.nome)
 ), filtrados AS MATERIALIZED (
 SELECT b.*,(SELECT count(*) FROM bigmais_exp.pedidos_itens i WHERE i.pedido_pk=b.id) itens FROM base b
 WHERE (coalesce(p_filtros->>'loja','')='' OR b.loja_id=p_filtros->>'loja')
 AND (coalesce(p_filtros->>'status','')='' OR b.status_origem=p_filtros->>'status')
 AND (coalesce(p_filtros->>'modalidade','')='' OR b.modalidade=p_filtros->>'modalidade')
 AND (coalesce(p_filtros->>'turno','')='' OR b.turno=p_filtros->>'turno')
 AND (nullif(p_filtros->>'inicio','') IS NULL OR b.data_prevista>=nullif(p_filtros->>'inicio','')::date)
 AND (nullif(p_filtros->>'fim','') IS NULL OR b.data_prevista<=nullif(p_filtros->>'fim','')::date)
 AND (coalesce(p_filtros->>'busca','')='' OR strpos(b.pedido_id,p_filtros->>'busca')>0 OR strpos(coalesce(b.pedido_erp,''),p_filtros->>'busca')>0)
 ), pagina AS (
 SELECT * FROM filtrados ORDER BY data_prevista NULLS LAST,hora_prevista_inicio NULLS LAST,loja_id,pedido_id,id LIMIT 50 OFFSET v_offset
 )
 SELECT CASE WHEN v_id IS NULL THEN jsonb_build_object('modo','PAINEL','homologacao',true,'offset',v_offset,'limite',50,
 'resumo',(SELECT jsonb_build_object('pedidos',count(*),'itens',coalesce(sum(itens),0),'elegiveis',count(*) FILTER(WHERE status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO')),'entregas',count(*) FILTER(WHERE modalidade='ENTREGA'),'retiradas',count(*) FILTER(WHERE modalidade='RETIRADA')) FROM filtrados),
 'opcoes',jsonb_build_object('status',(SELECT coalesce(jsonb_agg(DISTINCT status_origem),'[]') FROM base),'turnos',(SELECT coalesce(jsonb_agg(DISTINCT turno) FILTER(WHERE turno IS NOT NULL AND turno<>''),'[]') FROM base)),
 'pedidos',(SELECT coalesce(jsonb_agg((to_jsonb(p)-'id')||jsonb_build_object('id',p.id::text) ORDER BY p.data_prevista NULLS LAST,p.hora_prevista_inicio NULLS LAST,p.loja_id,p.pedido_id,p.id),'[]') FROM pagina p))
 ELSE (SELECT jsonb_build_object('modo','DETALHE','homologacao',true,'pedido',(to_jsonb(b)-'id')||jsonb_build_object('id',b.id::text),
 'itens',(SELECT coalesce(jsonb_agg(jsonb_build_object('sku',i.sku,'ean',i.ean,'descricao',i.descricao,'departamento',i.departamento,'unidade',i.unidade,'qtd_original',i.qtd_original,'qtd_origem',i.qtd_origem,'preco_venda',i.preco_venda,'valor_origem',i.valor_origem,'item_cortado',i.item_cortado,'item_ajustado',i.item_ajustado,'item_incluido',i.item_incluido,'observacao',i.observacao,'motivo_corte',i.motivo_corte,'motivo_ajuste',i.motivo_ajuste) ORDER BY i.sku,i.id),'[]') FROM bigmais_exp.pedidos_itens i WHERE i.pedido_pk=b.id))
 FROM base b WHERE b.id=v_id) END INTO v_result;
 IF v_result IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Pedido indisponível';END IF;
 RETURN v_result;
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_painel_v2(p_auth_id uuid, p_session_id uuid, p_filtros jsonb, p_pedido_pk text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_perfil text;v_loja text;v_adicionais text[];v_result jsonb;v_id bigint;v_offset int;
BEGIN
 SELECT a.perfil,a.loja_id,a.lojas_adicionais INTO v_perfil,v_loja,v_adicionais
 FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions s ON s.user_id=a.auth_id
 WHERE a.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>now())
 AND a.ativo AND ((a.tipo_acesso='admin' AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) OR (a.tipo_acesso='operacional' AND a.perfil IN ('atendimento','financeiro') AND 'consultar_pedidos_producao'=ANY(a.acoes) AND NOT ('gerenciar_usuarios'=ANY(a.acoes))));
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada'; END IF;
 IF jsonb_typeof(p_filtros) IS DISTINCT FROM 'object' OR (p_filtros-ARRAY['loja','status','modalidade','inicio','fim','turno','busca','offset'])<>'{}'::jsonb OR octet_length(p_filtros::text)>4096 THEN RAISE EXCEPTION 'Filtros inválidos';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each(p_filtros) x WHERE jsonb_typeof(x.value)<>'string' OR length(x.value#>>'{}')>120) THEN RAISE EXCEPTION 'Filtros inválidos';END IF;
 IF coalesce(p_filtros->>'loja','')<>'' AND NOT EXISTS (SELECT 1 FROM bigmais_exp.lojas l WHERE l.id=p_filtros->>'loja' AND bigmais_exp.loja_no_escopo_exp(v_perfil,v_loja,v_adicionais,'Loja '||l.numero||' - '||l.nome)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada';END IF;
 IF coalesce(p_filtros->>'offset','0') !~ '^(0|[1-9][0-9]{0,4})$' THEN RAISE EXCEPTION 'Página inválida';END IF;
 v_offset:=coalesce(p_filtros->>'offset','0')::int;IF v_offset>10000 THEN RAISE EXCEPTION 'Página inválida';END IF;
 IF coalesce(p_filtros->>'inicio','')<>'' AND p_filtros->>'inicio' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR coalesce(p_filtros->>'fim','')<>'' AND p_filtros->>'fim' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'Data inválida';END IF;
 IF nullif(p_filtros->>'inicio','')::date>nullif(p_filtros->>'fim','')::date THEN RAISE EXCEPTION 'Período inválido';END IF;
 IF p_pedido_pk IS NOT NULL THEN
  IF p_pedido_pk !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Pedido inválido';END IF;
  v_id:=p_pedido_pk::bigint;
 END IF;
 WITH base AS MATERIALIZED (
 SELECT p.id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_pedido,p.data_prevista,p.status_origem,p.modalidade,p.rota,p.turno,p.hora_prevista_inicio,p.hora_prevista_fim,p.valor_origem,p.atualizado_em
 FROM bigmais_exp.pedidos p JOIN bigmais_exp.lojas l ON l.id=p.loja_id
 JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
 WHERE p.arquivo_id IS NULL AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
 AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))
 AND bigmais_exp.loja_no_escopo_exp(v_perfil,v_loja,v_adicionais,'Loja '||l.numero||' - '||l.nome)
 ), filtrados AS MATERIALIZED (
 SELECT b.*,(SELECT count(*) FROM bigmais_exp.pedidos_itens i WHERE i.pedido_pk=b.id) itens FROM base b
 WHERE (coalesce(p_filtros->>'loja','')='' OR b.loja_id=p_filtros->>'loja')
 AND (coalesce(p_filtros->>'status','')='' OR b.status_origem=p_filtros->>'status')
 AND (coalesce(p_filtros->>'modalidade','')='' OR b.modalidade=p_filtros->>'modalidade')
 AND (coalesce(p_filtros->>'turno','')='' OR b.turno=p_filtros->>'turno')
 AND (nullif(p_filtros->>'inicio','') IS NULL OR b.data_prevista>=nullif(p_filtros->>'inicio','')::date)
 AND (nullif(p_filtros->>'fim','') IS NULL OR b.data_prevista<=nullif(p_filtros->>'fim','')::date)
 AND (coalesce(p_filtros->>'busca','')='' OR strpos(b.pedido_id,p_filtros->>'busca')>0 OR strpos(coalesce(b.pedido_erp,''),p_filtros->>'busca')>0)
 ), pagina AS (
 SELECT * FROM filtrados ORDER BY data_prevista NULLS LAST,hora_prevista_inicio NULLS LAST,loja_id,pedido_id,id LIMIT 50 OFFSET v_offset
 )
 SELECT CASE WHEN v_id IS NULL THEN jsonb_build_object('modo','PAINEL','homologacao',true,'offset',v_offset,'limite',50,
 'resumo',(SELECT jsonb_build_object('pedidos',count(*),'itens',coalesce(sum(itens),0),'elegiveis',count(*) FILTER(WHERE status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO')),'entregas',count(*) FILTER(WHERE modalidade='ENTREGA'),'retiradas',count(*) FILTER(WHERE modalidade='RETIRADA')) FROM filtrados),
 'opcoes',jsonb_build_object('status',(SELECT coalesce(jsonb_agg(DISTINCT status_origem),'[]') FROM base),'turnos',(SELECT coalesce(jsonb_agg(DISTINCT turno) FILTER(WHERE turno IS NOT NULL AND turno<>''),'[]') FROM base)),
 'pedidos',(SELECT coalesce(jsonb_agg((to_jsonb(p)-'id')||jsonb_build_object('id',p.id::text) ORDER BY p.data_prevista NULLS LAST,p.hora_prevista_inicio NULLS LAST,p.loja_id,p.pedido_id,p.id),'[]') FROM pagina p))
 ELSE (SELECT jsonb_build_object('modo','DETALHE','homologacao',true,'pedido',(to_jsonb(b)-'id')||jsonb_build_object('id',b.id::text),
 'itens',(SELECT coalesce(jsonb_agg(jsonb_build_object('sku',i.sku,'ean',i.ean,'descricao',i.descricao,'departamento',i.departamento,'unidade',i.unidade,'qtd_original',i.qtd_original,'qtd_origem',i.qtd_origem,'preco_venda',i.preco_venda,'valor_origem',i.valor_origem,'item_cortado',i.item_cortado,'item_ajustado',i.item_ajustado,'item_incluido',i.item_incluido,'observacao',i.observacao,'motivo_corte',i.motivo_corte,'motivo_ajuste',i.motivo_ajuste) ORDER BY i.sku,i.id),'[]') FROM bigmais_exp.pedidos_itens i WHERE i.pedido_pk=b.id))
 FROM base b WHERE b.id=v_id) END INTO v_result;
 IF v_result IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Pedido indisponível';END IF;
 RETURN v_result;
END $function$;

CREATE OR REPLACE FUNCTION bigmais_exp.producao_designar_rascunho_v1(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_id bigint;v_exist bigmais_exp.producao_designacoes%ROWTYPE;v_n int;v_rotulo text;v_old bigint[];
BEGIN
 IF current_user<>'postgres' OR p_ator IS NULL OR p_sessao IS NULL OR p_separador IS NULL OR p_chave IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação não autorizada'; END IF;
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions s ON s.user_id=a.auth_id WHERE a.auth_id=p_ator AND s.id=p_sessao AND (s.not_after IS NULL OR s.not_after>now()) AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação não autorizada';END IF;
 IF p_loja IS NULL OR p_rota IS NULL OR p_departamento IS NULL OR length(btrim(p_rota)) NOT BETWEEN 1 AND 120 OR length(btrim(p_departamento)) NOT BETWEEN 1 AND 120 OR coalesce(cardinality(p_itens),0) NOT BETWEEN 1 AND 1000 OR array_position(p_itens,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(p_itens) x)<>cardinality(p_itens) THEN RAISE EXCEPTION 'Seleção inválida';END IF;
 SELECT 'Loja '||numero||' - '||nome INTO v_rotulo FROM bigmais_exp.lojas WHERE id=p_loja;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.auth_id=p_separador AND a.ativo AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,v_rotulo)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Separador sem acesso à loja';END IF;
 -- Mesmo bloqueio da importação para não atribuir uma linha durante atualização.
 PERFORM pg_advisory_xact_lock(6192026,2);
 LOCK TABLE bigmais_exp.producao_designacoes,bigmais_exp.producao_designacao_itens IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO v_exist FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=p_chave;
 IF FOUND THEN
  SELECT array_agg(item_id ORDER BY item_id) INTO v_old FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_exist.id;
  IF v_exist.criado_por IS DISTINCT FROM p_ator OR v_exist.separador_auth_id IS DISTINCT FROM p_separador OR v_exist.loja_id IS DISTINCT FROM p_loja OR v_exist.rota_retirada IS DISTINCT FROM p_rota OR v_exist.departamento IS DISTINCT FROM p_departamento OR v_old IS DISTINCT FROM ARRAY(SELECT unnest(p_itens) ORDER BY 1) THEN RAISE EXCEPTION 'Chave de requisição em conflito';END IF;
  RETURN jsonb_build_object('id',v_exist.id::text,'itens',cardinality(v_old),'reenvio',true,'situacao',v_exist.situacao);
 END IF;
 SELECT count(*) INTO v_n FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
 WHERE i.id=ANY(p_itens) AND p.loja_id=p_loja AND i.departamento=p_departamento
 AND CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END=p_rota
 AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND p.arquivo_id IS NULL
 AND i.qtd_origem>0 AND i.unidade IN ('UN','KG') AND i.item_cortado IS NOT TRUE
 AND imp.status='CONCLUIDA'
 AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
 AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.item_id=i.id AND di.ativo);
 IF v_n<>cardinality(p_itens) THEN RAISE EXCEPTION 'Itens indisponíveis, incompatíveis ou já designados';END IF;
 INSERT INTO bigmais_exp.producao_designacoes(chave_requisicao,separador_auth_id,criado_por,loja_id,rota_retirada,departamento) VALUES(p_chave,p_separador,p_ator,p_loja,p_rota,p_departamento) RETURNING id INTO v_id;
 INSERT INTO bigmais_exp.producao_designacao_itens(designacao_id,item_id,quantidade,unidade,revisao_origem)
 SELECT v_id,i.id,i.qtd_origem,i.unidade,md5((to_jsonb(i)-'atualizado_em')::text) FROM bigmais_exp.pedidos_itens i WHERE i.id=ANY(p_itens);
 GET DIAGNOSTICS v_n=ROW_COUNT;IF v_n<>cardinality(p_itens) THEN RAISE EXCEPTION 'Designação incompleta';END IF;
 RETURN jsonb_build_object('id',v_id::text,'itens',v_n,'reenvio',false,'situacao','RASCUNHO');
END $function$;

CREATE OR REPLACE FUNCTION bigmais_exp.producao_designar_rascunho_v2(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;v_id bigint;v_exist bigmais_exp.producao_designacoes%ROWTYPE;v_n int;v_rotulo text;v_old bigint[];
BEGIN
 IF current_user<>'postgres' OR p_ator IS NULL OR p_sessao IS NULL OR p_separador IS NULL OR p_chave IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação não autorizada'; END IF;
 v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_ator,p_sessao,'designar');
 IF p_loja IS NULL OR p_rota IS NULL OR p_departamento IS NULL OR length(btrim(p_rota)) NOT BETWEEN 1 AND 120 OR length(btrim(p_departamento)) NOT BETWEEN 1 AND 120 OR coalesce(cardinality(p_itens),0) NOT BETWEEN 1 AND 1000 OR array_position(p_itens,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(p_itens) x)<>cardinality(p_itens) THEN RAISE EXCEPTION 'Seleção inválida';END IF;
 SELECT 'Loja '||numero||' - '||nome INTO v_rotulo FROM bigmais_exp.lojas WHERE id=p_loja;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.auth_id=p_separador AND a.ativo AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,v_rotulo)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Separador sem acesso à loja';END IF;
 -- Mesmo bloqueio da importação para não atribuir uma linha durante atualização.
 PERFORM pg_advisory_xact_lock(6192026,2);
 PERFORM bigmais_exp.producao_exigir_itens_v2(v_acesso,p_itens,p_loja);
 LOCK TABLE bigmais_exp.producao_designacoes,bigmais_exp.producao_designacao_itens IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO v_exist FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=p_chave;
 IF FOUND THEN
  PERFORM bigmais_exp.producao_exigir_designacao_v2(v_acesso,v_exist.id);
  SELECT array_agg(item_id ORDER BY item_id) INTO v_old FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_exist.id;
  IF v_exist.criado_por IS DISTINCT FROM p_ator OR v_exist.separador_auth_id IS DISTINCT FROM p_separador OR v_exist.loja_id IS DISTINCT FROM p_loja OR v_exist.rota_retirada IS DISTINCT FROM p_rota OR v_exist.departamento IS DISTINCT FROM p_departamento OR v_old IS DISTINCT FROM ARRAY(SELECT unnest(p_itens) ORDER BY 1) THEN RAISE EXCEPTION 'Chave de requisição em conflito';END IF;
  RETURN jsonb_build_object('id',v_exist.id::text,'itens',cardinality(v_old),'reenvio',true,'situacao',v_exist.situacao);
 END IF;
 SELECT count(*) INTO v_n FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
 WHERE i.id=ANY(p_itens) AND p.loja_id=p_loja AND i.departamento=p_departamento
 AND CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END=p_rota
 AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND p.arquivo_id IS NULL
 AND i.qtd_origem>0 AND i.unidade IN ('UN','KG') AND i.item_cortado IS NOT TRUE
 AND imp.status='CONCLUIDA'
 AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
 AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.item_id=i.id AND di.ativo);
 IF v_n<>cardinality(p_itens) THEN RAISE EXCEPTION 'Itens indisponíveis, incompatíveis ou já designados';END IF;
 INSERT INTO bigmais_exp.producao_designacoes(chave_requisicao,separador_auth_id,criado_por,loja_id,rota_retirada,departamento) VALUES(p_chave,p_separador,p_ator,p_loja,p_rota,p_departamento) RETURNING id INTO v_id;
 INSERT INTO bigmais_exp.producao_designacao_itens(designacao_id,item_id,quantidade,unidade,revisao_origem)
 SELECT v_id,i.id,i.qtd_origem,i.unidade,md5((to_jsonb(i)-'atualizado_em')::text) FROM bigmais_exp.pedidos_itens i WHERE i.id=ANY(p_itens);
 GET DIAGNOSTICS v_n=ROW_COUNT;IF v_n<>cardinality(p_itens) THEN RAISE EXCEPTION 'Designação incompleta';END IF;
 RETURN jsonb_build_object('id',v_id::text,'itens',v_n,'reenvio',false,'situacao','RASCUNHO');
END $function$;

CREATE OR REPLACE FUNCTION bigmais_exp.producao_exigir_designacao_v2(a bigmais_exp.acessos_auth_exp, p_designacao bigint, p_item bigint DEFAULT NULL::bigint)
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE loja text;
BEGIN
 SELECT d.loja_id INTO loja FROM bigmais_exp.producao_designacoes d WHERE d.id=p_designacao;
 IF bigmais_exp.producao_piloto_real_ativo() THEN
 IF NOT bigmais_exp.producao_designacao_piloto_v1(p_designacao) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação fora do piloto';END IF;
 ELSE
 -- Toda designação alterável deve continuar vinculada à massa fictícia autorizada.
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=p_designacao)
 OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di
 LEFT JOIN bigmais_exp.pedidos_itens i ON i.id=di.item_id LEFT JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk
 LEFT JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
 WHERE di.designacao_id=p_designacao AND NOT coalesce(
 imp.status='CONCLUIDA' AND (
 (((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408')) AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6')))
 OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1')),false))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Registro indisponível para esta operação';END IF;
 END IF;
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[loja]);
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di LEFT JOIN bigmais_exp.pedidos_itens i ON i.id=di.item_id LEFT JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE di.designacao_id=p_designacao AND (p.id IS NULL OR p.loja_id IS DISTINCT FROM loja))
 OR (p_item IS NOT NULL AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=p_designacao AND di.item_id=p_item))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Registro indisponível para esta operação';END IF;
END $function$;

CREATE OR REPLACE FUNCTION bigmais_exp.producao_itens_internos_v2(v_acesso bigmais_exp.acessos_auth_exp)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH base AS (
   SELECT i.id::text item_id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_prevista,p.status_origem,p.modalidade,CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END rota,p.turno,
   i.sku,i.ean,i.descricao,i.departamento,i.unidade,i.qtd_original,i.qtd_origem,i.item_incluido,i.item_ajustado,i.item_cortado,i.observacao,
   di.designacao_id::text designacao_id,d.separador_auth_id::text separador_id,a.nome separador,di.quantidade quantidade_designada,di.unidade unidade_designada,di.iniciado_em,di.concluido_em,di.quantidade_separada,di.motivo_divergencia,di.sugestao_sku,di.sugestao_ean,di.sugestao_descricao,d.finalizado_em,d.iniciado_coletor_em,di.revisao_execucao,(di.concluido_por=d.separador_auth_id) concluido_pelo_separador,
   di.origem_superada,di.complemento_de::text complemento_de,di.saldo_anterior,di.alvo_origem,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) saldo_separado_acumulado,md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) revisao_conferencia,
   di.retirado_acumulado,di.alvo_conferido,di.revisao_conferida,di.historico_retiradas,jsonb_array_length(di.historico_conciliacoes) conciliacoes_fisicas,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 'LIBERAR' WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN 'CONFERIR' ELSE NULL END acao_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN greatest(0,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))-(CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)) WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 0 ELSE NULL END quantidade_retirar,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL OR di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END) ELSE NULL END alvo_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0
   AND i.qtd_origem>coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade) AND i.qtd_origem>(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))
   AND di.sugestao_sku IS NULL AND (i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade')
   AND a.ativo IS TRUE AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
   THEN i.qtd_origem-(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) ELSE NULL END quantidade_complementar,
   CASE WHEN di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND di.revisao_conferida=md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) AND di.revisao_origem=md5((to_jsonb(i)-'atualizado_em')::text) THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND di.alvo_conferido IS NOT NULL AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)<>di.alvo_conferido THEN 'REVISAR'
   WHEN di.item_id IS NOT NULL AND (di.revisao_origem<>md5((to_jsonb(i)-'atualizado_em')::text) OR (d.finalizado_em IS NULL AND (a.ativo IS NOT TRUE OR NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) OR d.loja_id<>p.loja_id OR d.departamento IS DISTINCT FROM i.departamento OR d.rota_retirada IS DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END OR (p.status_origem NOT IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND NOT (di.concluido_em IS NOT NULL AND p.status_origem IN ('EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA','ENTREGUE'))) OR p.arquivo_id IS NOT NULL) THEN 'REVISAR'
   WHEN di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.iniciado_em IS NOT NULL THEN 'EM_SEPARACAO'
   WHEN di.item_id IS NOT NULL THEN 'DESIGNADO'
   WHEN p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.qtd_origem>0 AND i.item_cortado IS NOT TRUE AND i.departamento IS NOT NULL AND btrim(i.departamento)<>'' AND (p.modalidade='RETIRADA' OR nullif(btrim(p.rota),'') IS NOT NULL) THEN 'PENDENTE'
   ELSE 'NAO_ELEGIVEL' END situacao_separacao
   FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.lojas l ON l.id=p.loja_id JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
   LEFT JOIN bigmais_exp.producao_designacao_itens di ON di.item_id=i.id AND di.ativo LEFT JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id
   WHERE p.arquivo_id IS NULL AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
   AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))
  AND bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
  AND (d.id IS NULL OR d.loja_id=p.loja_id)
  )
 SELECT jsonb_build_object('itens',coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.loja_id,b.departamento,b.rota,b.pedido_id,b.sku),'[]')) FROM base b;
$function$;
```
