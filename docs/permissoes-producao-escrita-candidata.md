# Produção — autorização de escrita e escopo dos registros (candidato DEV)

09/12/2026. Cinco auxiliares privados, sem grants aos papéis API. O primeiro resolve identidade, sessão e ações no banco, bloqueia linhas da sessão e acesso durante a transação e não permite habilitar separadores ou executar coletor. Os demais exigem escopo de loja, correspondência de todos os itens ao pedido/loja, correspondência de designação e item e escopo de todo lote. O chamador deve passar exclusivamente o registro retornado pelo primeiro auxiliar, nunca dados do navegador. Executar sob os bloqueios transacionais do fluxo existente. São pré-condições, não substituem as validações de elegibilidade, idempotência, hashes fictícios, revisão e integridade. Não são RPCs liberadas, nem concedem acesso. O histórico de importação misto não pode expor contagens ou nomes a usuário com escopo parcial. A confirmação dos pares fictícios atuais exige ambas as lojas 8 e 9; não dividir lote nem liberar pedidos reais. A integração de cada RPC e Edge permanece necessária.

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
```
