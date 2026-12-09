# Ativação das operações de designação e retirada — etapa de servidor DEV

Candidato para instalação aditiva das funções de mutação, sem liberar importação. Reutiliza os contratos ensaiados, reforça a verificação da massa fictícia em todas as designações existentes, e projeta campos de conferência/complemento somente na aba Designações conforme ação e dependências. A lista de colaboradores segue a interseção de lojas e só é entregue ao gestor em Separação. Nenhuma função interna é concedida aos papéis da API. A RPC de mutação é exclusiva do serviço autenticador. O catálogo permanece em 36 até a interface compatível e a Edge serem publicadas. A conferência e complementação positivas foram ensaiadas em transação revertida sobre itens UN fictícios concluídos; não houve movimento físico real.

```sql
-- Candidato DEV. Somente funções internas, sem execução pelos papéis da API.
CREATE FUNCTION bigmais_exp.producao_autorizar_escrita_v2(p_ator uuid,p_sessao uuid,p_operacao text)
RETURNS bigmais_exp.acessos_auth_exp
LANGUAGE plpgsql SET search_path TO '' AS $fn$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; requisitos text[];
BEGIN
 requisitos:=CASE p_operacao
 WHEN 'designar' THEN ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']
 WHEN 'cancelar' THEN ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']
 WHEN 'complementar' THEN ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']
 WHEN 'conferir_retirada' THEN ARRAY['consultar_designacoes_producao','conferir_retiradas_producao']
 WHEN 'importar' THEN ARRAY['importar_pedidos_producao']
 ELSE NULL END;
 IF requisitos IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 PERFORM 1 FROM auth.sessions s WHERE s.id=p_sessao AND s.user_id=p_ator AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 SELECT x.* INTO a FROM bigmais_exp.acessos_auth_exp x WHERE x.auth_id=p_ator AND x.ativo FOR SHARE;
 IF NOT FOUND OR NOT ((a.tipo_acesso='admin' AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) OR
 (a.tipo_acesso='operacional' AND a.perfil IN ('atendimento','financeiro') AND NOT ('gerenciar_usuarios'=ANY(a.acoes)) AND requisitos <@ a.acoes))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 RETURN a;
END $fn$;

CREATE FUNCTION bigmais_exp.producao_exigir_lojas_v2(a bigmais_exp.acessos_auth_exp,p_lojas text[])
RETURNS void LANGUAGE plpgsql STABLE SET search_path TO '' AS $fn$
BEGIN
 IF coalesce(cardinality(p_lojas),0)=0 OR array_position(p_lojas,NULL::text) IS NOT NULL OR EXISTS(
 SELECT 1 FROM unnest(p_lojas) x(id) LEFT JOIN bigmais_exp.lojas l ON l.id=x.id
 WHERE l.id IS NULL OR NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Registro indisponível para esta operação';END IF;
END $fn$;

CREATE FUNCTION bigmais_exp.producao_exigir_itens_v2(a bigmais_exp.acessos_auth_exp,p_itens bigint[],p_loja text)
RETURNS void LANGUAGE plpgsql STABLE SET search_path TO '' AS $fn$
BEGIN
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[p_loja]);
 IF coalesce(cardinality(p_itens),0) NOT BETWEEN 1 AND 1000 OR array_position(p_itens,NULL::bigint) IS NOT NULL OR
 EXISTS(SELECT 1 FROM unnest(p_itens) x(id) LEFT JOIN bigmais_exp.pedidos_itens i ON i.id=x.id LEFT JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk
 WHERE p.id IS NULL OR p.loja_id IS DISTINCT FROM p_loja)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Registro indisponível para esta operação';END IF;
END $fn$;

CREATE FUNCTION bigmais_exp.producao_exigir_designacao_v2(a bigmais_exp.acessos_auth_exp,p_designacao bigint,p_item bigint DEFAULT NULL)
RETURNS void LANGUAGE plpgsql STABLE SET search_path TO '' AS $fn$
DECLARE loja text;
BEGIN
 SELECT d.loja_id INTO loja FROM bigmais_exp.producao_designacoes d WHERE d.id=p_designacao;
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
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[loja]);
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di LEFT JOIN bigmais_exp.pedidos_itens i ON i.id=di.item_id LEFT JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE di.designacao_id=p_designacao AND (p.id IS NULL OR p.loja_id IS DISTINCT FROM loja))
 OR (p_item IS NOT NULL AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=p_designacao AND di.item_id=p_item))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Registro indisponível para esta operação';END IF;
END $fn$;

CREATE FUNCTION bigmais_exp.producao_exigir_lote_v2(a bigmais_exp.acessos_auth_exp,p_lote jsonb)
RETURNS void LANGUAGE plpgsql STABLE SET search_path TO '' AS $fn$
BEGIN
 IF jsonb_typeof(p_lote) IS DISTINCT FROM 'array' OR octet_length(p_lote::text)>30000000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Lote inválido';END IF;
 IF jsonb_array_length(p_lote) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Lote inválido';END IF;
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY(SELECT x->'pedido'->>'loja_id' FROM jsonb_array_elements(p_lote) x));
END $fn$;

REVOKE ALL ON FUNCTION bigmais_exp.producao_autorizar_escrita_v2(uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION bigmais_exp.producao_exigir_lojas_v2(bigmais_exp.acessos_auth_exp,text[]) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION bigmais_exp.producao_exigir_itens_v2(bigmais_exp.acessos_auth_exp,bigint[],text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION bigmais_exp.producao_exigir_designacao_v2(bigmais_exp.acessos_auth_exp,bigint,bigint) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION bigmais_exp.producao_exigir_lote_v2(bigmais_exp.acessos_auth_exp,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION bigmais_exp.producao_itens_internos_v2(v_acesso bigmais_exp.acessos_auth_exp) RETURNS jsonb LANGUAGE sql STABLE SET search_path TO '' AS $fn$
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
   WHERE p.arquivo_id IS NULL AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
   AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))
  AND bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
  AND (d.id IS NULL OR d.loja_id=p.loja_id)
  )
 SELECT jsonb_build_object('itens',coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.loja_id,b.departamento,b.rota,b.pedido_id,b.sku),'[]')) FROM base b;
$fn$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_itens_internos_v2(bigmais_exp.acessos_auth_exp) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION bigmais_exp.producao_designar_rascunho_v2(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid)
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
 AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
 AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.item_id=i.id AND di.ativo);
 IF v_n<>cardinality(p_itens) THEN RAISE EXCEPTION 'Itens indisponíveis, incompatíveis ou já designados';END IF;
 INSERT INTO bigmais_exp.producao_designacoes(chave_requisicao,separador_auth_id,criado_por,loja_id,rota_retirada,departamento) VALUES(p_chave,p_separador,p_ator,p_loja,p_rota,p_departamento) RETURNING id INTO v_id;
 INSERT INTO bigmais_exp.producao_designacao_itens(designacao_id,item_id,quantidade,unidade,revisao_origem)
 SELECT v_id,i.id,i.qtd_origem,i.unidade,md5((to_jsonb(i)-'atualizado_em')::text) FROM bigmais_exp.pedidos_itens i WHERE i.id=ANY(p_itens);
 GET DIAGNOSTICS v_n=ROW_COUNT;IF v_n<>cardinality(p_itens) THEN RAISE EXCEPTION 'Designação incompleta';END IF;
 RETURN jsonb_build_object('id',v_id::text,'itens',v_n,'reenvio',false,'situacao','RASCUNHO');
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_designar_rascunho_v2(uuid,uuid,uuid,text,text,text,bigint[],uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.bigmais_exp_producao_mutacao_v2(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;v_rev bigint;v_result jsonb;v_ids bigint[];v_chave uuid;v_sep uuid;v_id bigint;v_d bigmais_exp.producao_designacoes%ROWTYPE;v_item jsonb;v_q numeric;v_motivo text;v_item_id bigint;
BEGIN
 v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,p_operacao);
 IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 IF p_operacao='designar' THEN
  IF (p_dados-ARRAY['revisao','chave','separador','loja','rota','departamento','itens'])<>'{}' OR jsonb_typeof(p_dados->'itens') IS DISTINCT FROM 'array' OR jsonb_array_length(p_dados->'itens') NOT BETWEEN 1 AND 1000 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_dados->'itens') x WHERE jsonb_typeof(x)<>'string' OR x#>>'{}' !~ '^[1-9][0-9]{0,17}$') THEN RAISE EXCEPTION 'Seleção inválida';END IF;
  v_chave:=(p_dados->>'chave')::uuid;v_sep:=(p_dados->>'separador')::uuid;
  SELECT array_agg((x#>>'{}')::bigint) INTO v_ids FROM jsonb_array_elements(p_dados->'itens') x;
  PERFORM bigmais_exp.producao_exigir_itens_v2(v_acesso,v_ids,p_dados->>'loja');
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=v_chave) THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  RETURN bigmais_exp.producao_designar_rascunho_v2(p_auth_id,p_session_id,v_sep,p_dados->>'loja',p_dados->>'rota',p_dados->>'departamento',v_ids,v_chave)||jsonb_build_object('modo','DESIGNACAO','homologacao',true);
 ELSIF p_operacao='conferir_retirada' THEN
  IF (p_dados-ARRAY['designacao_id','item_id','revisao','conferencia','chave','quantidade','motivo'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'conferencia','') !~ '^[a-f0-9]{32}$' OR coalesce(p_dados->>'chave','') !~ '^[a-fA-F0-9-]{36}$' OR jsonb_typeof(p_dados->'quantidade') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'Conferência inválida';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;v_item_id:=(p_dados->>'item_id')::bigint;v_chave:=(p_dados->>'chave')::uuid;v_q:=(p_dados->>'quantidade')::numeric;v_motivo:=btrim(p_dados->>'motivo');
  PERFORM bigmais_exp.producao_exigir_designacao_v2(v_acesso,v_id,v_item_id);
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di CROSS JOIN LATERAL jsonb_array_elements(di.historico_retiradas) h WHERE di.designacao_id=v_id AND di.item_id=v_item_id AND h->>'chave'=v_chave::text AND h->>'por'=p_auth_id::text AND h->>'conferencia'=p_dados->>'conferencia' AND (h->>'retirada')::numeric=v_q AND h->>'motivo'=v_motivo) THEN
   RETURN jsonb_build_object('modo','RETIRADA','homologacao',true,'id',v_id::text,'reenvio',true);
  END IF;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  v_result:=bigmais_exp.producao_itens_internos_v2(v_acesso);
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
  PERFORM bigmais_exp.producao_exigir_designacao_v2(v_acesso,v_id,v_item_id);
  SELECT * INTO v_d FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=v_chave;
  IF FOUND THEN
   PERFORM bigmais_exp.producao_exigir_designacao_v2(v_acesso,v_d.id,v_item_id);
   IF v_d.criado_por<>p_auth_id OR NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_d.id AND item_id=v_item_id AND complemento_de=v_id) THEN RAISE EXCEPTION 'Chave em conflito';END IF;
   RETURN jsonb_build_object('modo','COMPLEMENTO','homologacao',true,'id',v_d.id::text,'reenvio',true);
  END IF;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  v_result:=bigmais_exp.producao_itens_internos_v2(v_acesso);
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
  PERFORM bigmais_exp.producao_exigir_designacao_v2(v_acesso,v_id);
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
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_mutacao_v2(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_mutacao_v2(uuid,uuid,text,jsonb) TO service_role;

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
   WHERE p.arquivo_id IS NULL AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
   AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))
  AND bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
  AND (d.id IS NULL OR d.loja_id=p.loja_id)
  )
  SELECT jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'revisao',v_rev::text,
    'itens',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.loja_id,b.departamento,b.rota,b.pedido_id,b.sku),'[]') FROM base b),
    'colaboradores',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',a.nome,'lojas',(SELECT coalesce(jsonb_agg(l.id ORDER BY l.id),'[]') FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.ativo AND a.nome IS NOT NULL),
    'habilitacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',coalesce(a.nome,'Cadastro indisponível'),'lojas',(SELECT coalesce(jsonb_agg('Loja '||l.numero||' - '||l.nome ORDER BY l.numero),'[]') FROM bigmais_exp.lojas l WHERE l.id=ANY(a.lojas_adicionais)),'elegivel',a.elegivel,'habilitado',a.habilitado,'ativo',a.ativo) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.elegivel OR a.habilitado),
    'designacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',d.id::text,'loja_id',d.loja_id,'departamento',d.departamento,'rota',d.rota_retirada,'separador',a.nome,'situacao',d.situacao,'criado_em',d.criado_em,'itens',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id AND (di.ativo OR d.situacao='CANCELADA')),'retiradas',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id AND jsonb_array_length(di.historico_retiradas)>0)) ORDER BY d.id DESC),'[]') FROM bigmais_exp.producao_designacoes d LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id JOIN bigmais_exp.lojas ld ON ld.id=d.loja_id WHERE bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||ld.numero||' - '||ld.nome)))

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
```
