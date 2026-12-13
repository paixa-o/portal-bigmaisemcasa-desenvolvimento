-- DEV: conferir loja conhecida antes de importar referência pelo pós-venda.
CREATE OR REPLACE FUNCTION public.bigmais_exp_posvenda_importar_referencia_v1(p_auth_id uuid, p_session_id uuid, p_pedido text, p_hash text, p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '30s'
AS $function$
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
 -- Não permitir que um arquivo atribua um pedido conhecido exclusivamente em outra loja à loja do operador.
 PERFORM bigmais_exp.posvenda_validar_loja_pedido_v1((SELECT j->>'rotulo' FROM jsonb_array_elements(lojas) j WHERE j->>'id'=l),pid);
 IF erp ~ '^[0-9]{1,20}$' AND erp<>pid THEN
  PERFORM bigmais_exp.posvenda_validar_loja_pedido_v1((SELECT j->>'rotulo' FROM jsonb_array_elements(lojas) j WHERE j->>'id'=l),erp);
 END IF;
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
END $function$;
