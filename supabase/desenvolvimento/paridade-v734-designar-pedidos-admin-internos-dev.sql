-- Contratos de escrita SOMENTE no Supabase experimental DEV.
-- Permanecem internos, sem EXECUTE para clientes. Não remove guarda de massa fictícia do DEV.
-- O uso real depende de autenticação e sessão válidas nas RPCs públicas.
DO $guard$
BEGIN
 IF to_regprocedure('bigmais_exp.producao_designar_pedidos_v1(uuid,uuid,uuid,text,text,text,bigint[],uuid)') IS NOT NULL
 OR to_regprocedure('bigmais_exp.producao_elegibilidade_admin_v1(uuid,text,jsonb)') IS NOT NULL
 THEN RAISE EXCEPTION 'Já existem contratos que exigem revisão'; END IF;
 IF to_regprocedure('bigmais_exp.producao_autorizar_escrita_v2(uuid,uuid,text)') IS NULL
 OR to_regprocedure('bigmais_exp.producao_status_elegiveis_v1()') IS NULL
 THEN RAISE EXCEPTION 'Dependências de segurança ausentes'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_designar_pedidos_v1(p_ator uuid, p_sessao uuid, p_separador uuid, p_loja text, p_rota text, p_departamento text, p_itens bigint[], p_chave uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;v_id bigint;v_exist bigmais_exp.producao_designacoes%ROWTYPE;v_n int;v_rotulo text;v_old bigint[];
BEGIN
 IF current_user<>'postgres' OR p_ator IS NULL OR p_sessao IS NULL OR p_separador IS NULL OR p_chave IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação não autorizada'; END IF;
 v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_ator,p_sessao,'designar');
 IF p_rota IS DISTINCT FROM 'ROTAS DIVERSAS' OR p_departamento IS DISTINCT FROM 'POR PEDIDO' OR p_loja IS NULL OR p_rota IS NULL OR p_departamento IS NULL OR length(btrim(p_rota)) NOT BETWEEN 1 AND 120 OR length(btrim(p_departamento)) NOT BETWEEN 1 AND 120 OR coalesce(cardinality(p_itens),0) NOT BETWEEN 1 AND 1000 OR array_position(p_itens,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(p_itens) x)<>cardinality(p_itens) THEN RAISE EXCEPTION 'Seleção inválida';END IF;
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
  IF v_exist.modo_separacao IS DISTINCT FROM 'PEDIDO' OR v_exist.criado_por IS DISTINCT FROM p_ator OR v_exist.separador_auth_id IS DISTINCT FROM p_separador OR v_exist.loja_id IS DISTINCT FROM p_loja OR v_exist.rota_retirada IS DISTINCT FROM p_rota OR v_exist.departamento IS DISTINCT FROM p_departamento OR v_old IS DISTINCT FROM ARRAY(SELECT unnest(p_itens) ORDER BY 1) THEN RAISE EXCEPTION 'Chave de requisição em conflito';END IF;
  RETURN jsonb_build_object('id',v_exist.id::text,'itens',cardinality(v_old),'reenvio',true,'situacao',v_exist.situacao);
 END IF;
 SELECT count(*) INTO v_n FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
 WHERE i.id=ANY(p_itens) AND p.loja_id=p_loja AND nullif(btrim(i.departamento),'') IS NOT NULL
 AND nullif(btrim(CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END),'') IS NOT NULL
 AND p.status_origem IN (SELECT unnest(bigmais_exp.producao_status_elegiveis_v1())) AND p.arquivo_id IS NULL
 AND i.qtd_origem>0 AND i.unidade IN ('UN','KG') AND i.item_cortado IS NOT TRUE AND i.item_incluido IS NOT TRUE
 AND imp.status='CONCLUIDA'
 AND (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id))
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.item_id=i.id AND di.ativo);
 IF v_n<>cardinality(p_itens) THEN RAISE EXCEPTION 'Itens indisponíveis, incompatíveis ou já designados';END IF;
 INSERT INTO bigmais_exp.producao_designacoes(chave_requisicao,separador_auth_id,criado_por,loja_id,rota_retirada,departamento,modo_separacao) VALUES(p_chave,p_separador,p_ator,p_loja,p_rota,p_departamento,'PEDIDO') RETURNING id INTO v_id;
 INSERT INTO bigmais_exp.producao_designacao_itens(designacao_id,item_id,quantidade,unidade,revisao_origem)
 SELECT v_id,i.id,i.qtd_origem,i.unidade,md5((to_jsonb(i)-'atualizado_em')::text) FROM bigmais_exp.pedidos_itens i WHERE i.id=ANY(p_itens);
 GET DIAGNOSTICS v_n=ROW_COUNT;IF v_n<>cardinality(p_itens) THEN RAISE EXCEPTION 'Designação incompleta';END IF;
 RETURN jsonb_build_object('id',v_id::text,'itens',v_n,'reenvio',false,'situacao','RASCUNHO');
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_designar_pedidos_v1(uuid,uuid,uuid,text,text,text,bigint[],uuid) FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_elegibilidade_admin_v1(u uuid, op text, dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE c bigmais_exp.producao_elegibilidade_v1%ROWTYPE; novo text[]; permitidos text[]:=ARRAY['PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO','EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA'];
BEGIN
 IF u IS DISTINCT FROM bigmais_exp.producao_grupos_admin_v1() OR NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Configuração não autorizada'; END IF;
 IF jsonb_typeof(dados) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Configuração inválida';END IF;
 IF op='elegibilidade_salvar' THEN
  IF (dados-ARRAY['status','revisao'])<>'{}' OR jsonb_typeof(dados->'status') IS DISTINCT FROM 'array' OR coalesce(dados->>'revisao','') !~ '^[0-9]{1,18}$' THEN RAISE EXCEPTION 'Configuração inválida';END IF;
  IF jsonb_array_length(dados->'status') NOT BETWEEN 1 AND 6 OR EXISTS(SELECT 1 FROM jsonb_array_elements(dados->'status') x WHERE jsonb_typeof(x)<>'string') THEN RAISE EXCEPTION 'Selecione status válidos';END IF;
  SELECT array_agg(x ORDER BY array_position(permitidos,x)) INTO novo FROM jsonb_array_elements_text(dados->'status') x;
  IF NOT novo <@ permitidos OR cardinality(novo)<>(SELECT count(DISTINCT x) FROM unnest(novo) x) THEN RAISE EXCEPTION 'Status inválido ou bloqueado';END IF;
  PERFORM pg_advisory_xact_lock(6192026,2);
  SELECT * INTO STRICT c FROM bigmais_exp.producao_elegibilidade_v1 WHERE id FOR UPDATE;
  IF c.revisao<>(dados->>'revisao')::bigint THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Configuração alterada. Atualize e tente novamente';END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id JOIN bigmais_exp.pedidos_itens i ON i.id=di.item_id JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE di.ativo AND d.situacao NOT IN ('FINALIZADA','CANCELADA') AND d.finalizado_em IS NULL AND p.status_origem=ANY(c.status) AND NOT p.status_origem=ANY(novo)) THEN RAISE EXCEPTION 'Existem designações abertas em status que seriam desabilitados';END IF;
  IF c.status IS DISTINCT FROM novo THEN
   UPDATE bigmais_exp.producao_elegibilidade_v1 SET status=novo,revisao=revisao+1,atualizado_em=clock_timestamp(),atualizado_por=u,historico=historico||jsonb_build_array(jsonb_build_object('por',u,'em',clock_timestamp(),'antes',c.status,'depois',novo)) WHERE id;
  END IF;
 ELSIF op<>'elegibilidade_listar' OR dados<>'{}' THEN RAISE EXCEPTION 'Operação inválida';END IF;
 SELECT * INTO STRICT c FROM bigmais_exp.producao_elegibilidade_v1 WHERE id;
 RETURN jsonb_build_object('modo','ELEGIBILIDADE','status',c.status,'revisao',c.revisao::text);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_elegibilidade_admin_v1(uuid,text,jsonb) FROM PUBLIC, anon, authenticated, service_role;
DO $post$
BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_designar_pedidos_v1(uuid,uuid,uuid,text,text,text,bigint[],uuid)'::regprocedure))) IS DISTINCT FROM 'c17aa30794a2be9857f2dd9275e2d38e' THEN RAISE EXCEPTION 'Definição producao_designar_pedidos_v1 divergente';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_elegibilidade_admin_v1(uuid,text,jsonb)'::regprocedure))) IS DISTINCT FROM '77291058da95614897ec919208bfe7b2' THEN RAISE EXCEPTION 'Definição producao_elegibilidade_admin_v1 divergente';END IF;
END $post$;