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
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=p_separador AND a.ativo AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,v_rotulo)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Separador sem acesso à loja';END IF;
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
 IF p_operacao='listar' THEN
  IF p_dados<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos inesperados';END IF;
  WITH base AS (
   SELECT i.id::text item_id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_prevista,p.status_origem,p.modalidade,CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END rota,p.turno,
   i.sku,i.ean,i.descricao,i.departamento,i.unidade,i.qtd_origem,i.item_cortado,i.observacao,
   di.designacao_id::text designacao_id,d.separador_auth_id::text separador_id,u.nome separador,di.quantidade quantidade_designada,di.unidade unidade_designada,di.iniciado_em,di.concluido_em,di.quantidade_separada,di.motivo_divergencia,
   CASE WHEN di.item_id IS NOT NULL AND (di.revisao_origem<>md5((to_jsonb(i)-'atualizado_em')::text) OR a.ativo IS NOT TRUE OR NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome) OR d.loja_id<>p.loja_id OR d.departamento IS DISTINCT FROM i.departamento OR d.rota_retirada IS DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END OR p.status_origem NOT IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') OR p.arquivo_id IS NOT NULL) THEN 'REVISAR'
   WHEN di.concluido_em IS NOT NULL THEN CASE WHEN di.quantidade_separada=di.quantidade THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.iniciado_em IS NOT NULL THEN 'EM_SEPARACAO'
   WHEN di.item_id IS NOT NULL THEN 'DESIGNADO'
   WHEN p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.qtd_origem>0 AND i.item_cortado IS NOT TRUE AND i.departamento IS NOT NULL AND btrim(i.departamento)<>'' AND (p.modalidade='RETIRADA' OR nullif(btrim(p.rota),'') IS NOT NULL) THEN 'PENDENTE'
   ELSE 'NAO_ELEGIVEL' END situacao_separacao
   FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.lojas l ON l.id=p.loja_id JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
   LEFT JOIN bigmais_exp.producao_designacao_itens di ON di.item_id=i.id AND di.ativo LEFT JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id LEFT JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=d.separador_auth_id LEFT JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id
   WHERE p.arquivo_id IS NULL AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
   AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))
  )
  SELECT jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'revisao',v_rev::text,
    'itens',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.loja_id,b.departamento,b.rota,b.pedido_id,b.sku),'[]') FROM base b),
    'colaboradores',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',u.nome,'lojas',(SELECT coalesce(jsonb_agg(l.id ORDER BY l.id),'[]') FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) ORDER BY u.nome,a.auth_id),'[]') FROM bigmais_exp.acessos_auth_exp a JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id WHERE a.ativo AND u.nome IS NOT NULL),
    'designacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',d.id::text,'loja_id',d.loja_id,'departamento',d.departamento,'rota',d.rota_retirada,'separador',u.nome,'situacao',d.situacao,'criado_em',d.criado_em,'itens',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id)) ORDER BY d.id DESC),'[]') FROM bigmais_exp.producao_designacoes d LEFT JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=d.separador_auth_id LEFT JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id))
  INTO v_result;
  RETURN v_result;
 ELSIF p_operacao='designar' THEN
  IF (p_dados-ARRAY['revisao','chave','separador','loja','rota','departamento','itens'])<>'{}' OR jsonb_typeof(p_dados->'itens') IS DISTINCT FROM 'array' OR jsonb_array_length(p_dados->'itens') NOT BETWEEN 1 AND 1000 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_dados->'itens') x WHERE jsonb_typeof(x)<>'string' OR x#>>'{}' !~ '^[1-9][0-9]{0,17}$') THEN RAISE EXCEPTION 'Seleção inválida';END IF;
  v_chave:=(p_dados->>'chave')::uuid;v_sep:=(p_dados->>'separador')::uuid;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=v_chave) THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  SELECT array_agg((x#>>'{}')::bigint) INTO v_ids FROM jsonb_array_elements(p_dados->'itens') x;
  RETURN bigmais_exp.producao_designar_rascunho_v1(p_auth_id,p_session_id,v_sep,p_dados->>'loja',p_dados->>'rota',p_dados->>'departamento',v_ids,v_chave)||jsonb_build_object('modo','DESIGNACAO','homologacao',true);
 ELSIF p_operacao IN ('iniciar','concluir') THEN
  IF (p_dados-ARRAY['designacao_id','item_id','quantidade','motivo'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Item inválido';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;v_item_id:=(p_dados->>'item_id')::bigint;
  v_result:=public.bigmais_exp_producao_departamentos_v1(p_auth_id,p_session_id,'listar','{}');
  SELECT x INTO v_item FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'item_id'=v_item_id::text AND x->>'designacao_id'=v_id::text;
  IF v_item IS NULL OR v_item->>'situacao_separacao' NOT IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA') THEN RAISE EXCEPTION 'Item indisponível ou em revisão';END IF;
  IF p_operacao='iniciar' THEN
   IF (p_dados-ARRAY['designacao_id','item_id'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   IF v_item->>'situacao_separacao'='DESIGNADO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=clock_timestamp(),iniciado_por=p_auth_id WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Início não confirmado';END IF;
   ELSIF v_item->>'situacao_separacao'<>'EM_SEPARACAO' THEN RAISE EXCEPTION 'Item já concluído';END IF;
  ELSE
   IF jsonb_typeof(p_dados->'quantidade') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Quantidade ou motivo inválido';END IF;
   v_q:=(p_dados->>'quantidade')::numeric;v_motivo:=nullif(btrim(p_dados->>'motivo'),'');
   IF v_q>(v_item->>'quantidade_designada')::numeric OR (v_item->>'unidade_designada'='UN' AND v_q<>trunc(v_q)) OR coalesce(length(v_motivo),0)>300 OR (v_q<>(v_item->>'quantidade_designada')::numeric AND v_motivo IS NULL) THEN RAISE EXCEPTION 'Confira a quantidade e justifique divergências';END IF;
   IF v_item->>'situacao_separacao'='EM_SEPARACAO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET concluido_em=clock_timestamp(),concluido_por=p_auth_id,quantidade_separada=v_q,motivo_divergencia=v_motivo WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NOT NULL AND concluido_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Conclusão não confirmada';END IF;
   ELSIF v_item->>'situacao_separacao' NOT IN ('SEPARADO','DIVERGENCIA') OR (v_item->>'quantidade_separada')::numeric IS DISTINCT FROM v_q OR v_item->>'motivo_divergencia' IS DISTINCT FROM v_motivo THEN RAISE EXCEPTION 'Inicie o item ou confira o registro já concluído';END IF;
  END IF;
  RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
 ELSIF p_operacao='cancelar' THEN
  IF (p_dados-ARRAY['id'])<>'{}' OR coalesce(p_dados->>'id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Designação inválida';END IF;
  v_id:=(p_dados->>'id')::bigint;
  SELECT * INTO v_d FROM bigmais_exp.producao_designacoes WHERE id=v_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Designação indisponível';END IF;
  IF v_d.situacao='RASCUNHO' THEN
   IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND iniciado_em IS NOT NULL) THEN RAISE EXCEPTION 'Designação com execução iniciada não pode ser cancelada';END IF;
   UPDATE bigmais_exp.producao_designacao_itens SET ativo=false WHERE designacao_id=v_id AND ativo;
   UPDATE bigmais_exp.producao_designacoes SET situacao='CANCELADA' WHERE id=v_id;
  END IF;
  RETURN jsonb_build_object('modo','CANCELAMENTO','homologacao',true,'id',v_id::text,'situacao','CANCELADA');
 ELSE RAISE EXCEPTION 'Operação inválida';END IF;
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
 WHERE p.arquivo_id IS NULL AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
 AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))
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
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_coletor_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_rev bigint;v_result jsonb;v_ids bigint[];v_chave uuid;v_sep uuid;v_id bigint;v_d bigmais_exp.producao_designacoes%ROWTYPE;v_item jsonb;v_q numeric;v_motivo text;v_item_id bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions s ON s.user_id=a.auth_id WHERE a.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) AND a.ativo) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso não autorizado';END IF;
 IF p_operacao NOT IN ('listar','iniciar','concluir') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 IF p_operacao='listar' THEN
  IF p_dados<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos inesperados';END IF;
  WITH base AS (
   SELECT i.id::text item_id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_prevista,p.status_origem,p.modalidade,CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END rota,p.turno,
   i.sku,i.ean,i.descricao,i.departamento,i.unidade,i.qtd_origem,i.item_cortado,i.observacao,
   di.designacao_id::text designacao_id,d.separador_auth_id::text separador_id,u.nome separador,di.quantidade quantidade_designada,di.unidade unidade_designada,di.iniciado_em,di.concluido_em,di.quantidade_separada,di.motivo_divergencia,
   CASE WHEN di.item_id IS NOT NULL AND (di.revisao_origem<>md5((to_jsonb(i)-'atualizado_em')::text) OR a.ativo IS NOT TRUE OR NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome) OR d.loja_id<>p.loja_id OR d.departamento IS DISTINCT FROM i.departamento OR d.rota_retirada IS DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END OR p.status_origem NOT IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') OR p.arquivo_id IS NOT NULL) THEN 'REVISAR'
   WHEN di.concluido_em IS NOT NULL THEN CASE WHEN di.quantidade_separada=di.quantidade THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.iniciado_em IS NOT NULL THEN 'EM_SEPARACAO'
   WHEN di.item_id IS NOT NULL THEN 'DESIGNADO'
   WHEN p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.qtd_origem>0 AND i.item_cortado IS NOT TRUE AND i.departamento IS NOT NULL AND btrim(i.departamento)<>'' AND (p.modalidade='RETIRADA' OR nullif(btrim(p.rota),'') IS NOT NULL) THEN 'PENDENTE'
   ELSE 'NAO_ELEGIVEL' END situacao_separacao
   FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.lojas l ON l.id=p.loja_id JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
   LEFT JOIN bigmais_exp.producao_designacao_itens di ON di.item_id=i.id AND di.ativo LEFT JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id LEFT JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=d.separador_auth_id LEFT JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id
   WHERE di.ativo AND d.separador_auth_id=p_auth_id AND d.situacao='RASCUNHO' AND p.arquivo_id IS NULL AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
   AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))
  )
  SELECT jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'revisao',v_rev::text,
    'itens',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.loja_id,b.departamento,b.rota,b.pedido_id,b.sku),'[]') FROM base b),
    'colaboradores','[]'::jsonb,'designacoes','[]'::jsonb)
 INTO v_result;
  RETURN v_result;
 ELSIF p_operacao IN ('iniciar','concluir') THEN
  IF (p_dados-ARRAY['designacao_id','item_id','quantidade','motivo'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Item inválido';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;v_item_id:=(p_dados->>'item_id')::bigint;
  v_result:=public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,'listar','{}');
  SELECT x INTO v_item FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'item_id'=v_item_id::text AND x->>'designacao_id'=v_id::text;
  IF v_item IS NULL OR v_item->>'situacao_separacao' NOT IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA') THEN RAISE EXCEPTION 'Item indisponível ou em revisão';END IF;
  IF p_operacao='iniciar' THEN
   IF (p_dados-ARRAY['designacao_id','item_id'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   IF v_item->>'situacao_separacao'='DESIGNADO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=clock_timestamp(),iniciado_por=p_auth_id WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Início não confirmado';END IF;
   ELSIF v_item->>'situacao_separacao'<>'EM_SEPARACAO' THEN RAISE EXCEPTION 'Item já concluído';END IF;
  ELSE
   IF jsonb_typeof(p_dados->'quantidade') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Quantidade ou motivo inválido';END IF;
   v_q:=(p_dados->>'quantidade')::numeric;v_motivo:=nullif(btrim(p_dados->>'motivo'),'');
   IF v_q>(v_item->>'quantidade_designada')::numeric OR (v_item->>'unidade_designada'='UN' AND v_q<>trunc(v_q)) OR coalesce(length(v_motivo),0)>300 OR (v_q<>(v_item->>'quantidade_designada')::numeric AND v_motivo IS NULL) THEN RAISE EXCEPTION 'Confira a quantidade e justifique divergências';END IF;
   IF v_item->>'situacao_separacao'='EM_SEPARACAO' THEN
    UPDATE bigmais_exp.producao_designacao_itens SET concluido_em=clock_timestamp(),concluido_por=p_auth_id,quantidade_separada=v_q,motivo_divergencia=v_motivo WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND iniciado_em IS NOT NULL AND concluido_em IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Conclusão não confirmada';END IF;
   ELSIF v_item->>'situacao_separacao' NOT IN ('SEPARADO','DIVERGENCIA') OR (v_item->>'quantidade_separada')::numeric IS DISTINCT FROM v_q OR v_item->>'motivo_divergencia' IS DISTINCT FROM v_motivo THEN RAISE EXCEPTION 'Inicie o item ou confira o registro já concluído';END IF;
  END IF;
  RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
 ELSE RAISE EXCEPTION 'Operação inválida';END IF;
END $function$;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_coletor_v1(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_coletor_v1(uuid,uuid,text,jsonb) TO service_role;
DO $seed$
DECLARE lote bigint; hoje date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 PERFORM pg_advisory_xact_lock(6192026,2);
 IF EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos WHERE hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' OR hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2') OR EXISTS(SELECT 1 FROM bigmais_exp.pedidos WHERE pedido_id BETWEEN '999999990001' AND '999999990096') THEN RAISE EXCEPTION 'Massa já criada ou faixa ocupada'; END IF;
 INSERT INTO bigmais_exp.importacoes_pedidos(hash_completo,hash_rotas,status,concluido_em,resumo,iniciado_por) VALUES('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2','CONCLUIDA',now(),jsonb_build_object('origem','MASSA_FICTICIA_DEV_V1','pedidos',96,'itens',1152),'SEED DEV') RETURNING id INTO lote;
 INSERT INTO bigmais_exp.pedidos(loja_id,pedido_id,data_pedido,data_prevista,status_origem,modalidade,rota,turno,hora_prevista_inicio,hora_prevista_fim,ultima_importacao_id)
 SELECT CASE WHEN n%4=0 THEN 'loja-8-3408' ELSE 'loja-9-5181' END,(999999990000+n)::text,hoje,hoje+CASE WHEN n>72 THEN 1 ELSE 0 END,CASE WHEN n%16=0 THEN 'CANCELADO' WHEN n%15=0 THEN 'ENTREGUE' WHEN n%3=0 THEN 'EM SEPARACAO' ELSE 'PAGAMENTO AUTORIZADO' END,CASE WHEN n%7=0 THEN 'RETIRADA' ELSE 'ENTREGA' END,CASE WHEN n%7=0 THEN NULL ELSE 'Rota teste '||lpad((1+n%5)::text,2,'0') END,CASE WHEN n%2=0 THEN 'Manhã' ELSE 'Tarde' END,CASE WHEN n%2=0 THEN time '08:00' ELSE time '13:00' END,CASE WHEN n%2=0 THEN time '12:00' ELSE time '18:00' END,lote FROM generate_series(1,96) n;
 INSERT INTO bigmais_exp.pedidos_itens(pedido_pk,chave_item,sku,ean,descricao,departamento,unidade,qtd_original,qtd_origem,item_cortado,observacao)
 SELECT p.id,'sku:'||(990000+k)::text,(990000+k)::text,'200'||lpad(k::text,10,'0'),'TESTE - '||v.nome,v.depto,v.un,qt,CASE WHEN corte THEN 0 ELSE qt END,corte,CASE WHEN corte THEN 'Item cortado fictício' WHEN v.un='KG' THEN 'Peso fictício para teste' ELSE NULL END
 FROM bigmais_exp.pedidos p CROSS JOIN generate_series(0,11) j
 CROSS JOIN LATERAL (SELECT ((p.pedido_id::bigint-999999990000+j*7)%30+1)::int k) x
 JOIN (VALUES (1,'Banana prata','HORTIFRUTI','KG'),(2,'Maçã gala','HORTIFRUTI','KG'),(3,'Tomate','HORTIFRUTI','KG'),(4,'Batata','HORTIFRUTI','KG'),(5,'Cenoura','HORTIFRUTI','KG'),(6,'Acém','AÇOUGUE','KG'),(7,'Patinho','AÇOUGUE','KG'),(8,'Frango','AÇOUGUE','KG'),(9,'Lombo','AÇOUGUE','KG'),(10,'Carne moída','AÇOUGUE','KG'),(11,'Pão francês','PADARIA','UN'),(12,'Pão de forma','PADARIA','UN'),(13,'Bolo','PADARIA','UN'),(14,'Rosca','PADARIA','UN'),(15,'Bisnaguinha','PADARIA','UN'),(16,'Leite','PERECÍVEIS','UN'),(17,'Iogurte','PERECÍVEIS','UN'),(18,'Queijo','PERECÍVEIS','UN'),(19,'Presunto','PERECÍVEIS','UN'),(20,'Manteiga','PERECÍVEIS','UN'),(21,'Açúcar','MERCEARIA DOCE','UN'),(22,'Chocolate','MERCEARIA DOCE','UN'),(23,'Biscoito doce','MERCEARIA DOCE','UN'),(24,'Café','MERCEARIA DOCE','UN'),(25,'Geleia','MERCEARIA DOCE','UN'),(26,'Arroz','MERCEARIA SALGADA','UN'),(27,'Feijão','MERCEARIA SALGADA','UN'),(28,'Macarrão','MERCEARIA SALGADA','UN'),(29,'Óleo','MERCEARIA SALGADA','UN'),(30,'Sal','MERCEARIA SALGADA','UN')) v(id,nome,depto,un) ON v.id=x.k
 CROSS JOIN LATERAL (SELECT CASE WHEN v.un='KG' THEN ((p.pedido_id::bigint+j)%13+1)*0.125 ELSE ((p.pedido_id::bigint+j)%6+1)::numeric END qt, (p.pedido_id::bigint+j)%43=0 corte) q
 WHERE p.ultima_importacao_id=lote;
 IF (SELECT count(*) FROM bigmais_exp.pedidos WHERE ultima_importacao_id=lote)<>96 OR (SELECT count(*) FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE p.ultima_importacao_id=lote)<>1152 THEN RAISE EXCEPTION 'Massa incompleta';END IF;
END $seed$;