-- Somente Supabase DEV: paridade de 7 funções ausentes da operação e 4 gatilhos espelhados DESATIVADOS.
-- Gatilhos desativados não executam; NÃO criar agenda pg_cron para expiração (DEV não tem pg_cron).
-- Açougue v740 permanece DESATIVADO no DEV, sem rotas públicas integradas.
DO $guard$
BEGIN
 IF to_regprocedure('bigmais_exp.acougue_expirar_aguardando_v731()') IS NOT NULL THEN RAISE EXCEPTION 'Função já instalada: acougue_expirar_aguardando_v731'; END IF;
 IF to_regprocedure('bigmais_exp.producao_acougue_operar_v740(uuid,uuid,text,jsonb)') IS NOT NULL THEN RAISE EXCEPTION 'Função já instalada: producao_acougue_operar_v740'; END IF;
 IF to_regprocedure('bigmais_exp.producao_acougue_sugestoes_operar_v740(uuid,uuid,text,jsonb,text)') IS NOT NULL THEN RAISE EXCEPTION 'Função já instalada: producao_acougue_sugestoes_operar_v740'; END IF;
 IF to_regprocedure('bigmais_exp.producao_bloquear_alternativa_duplicada_v740()') IS NOT NULL THEN RAISE EXCEPTION 'Função já instalada: producao_bloquear_alternativa_duplicada_v740'; END IF;
 IF to_regprocedure('bigmais_exp.producao_bloquear_envio_reservado_v740()') IS NOT NULL THEN RAISE EXCEPTION 'Função já instalada: producao_bloquear_envio_reservado_v740'; END IF;
 IF to_regprocedure('bigmais_exp.producao_coletor_operar_v740(uuid,uuid,text,jsonb)') IS NOT NULL THEN RAISE EXCEPTION 'Função já instalada: producao_coletor_operar_v740'; END IF;
 IF to_regprocedure('bigmais_exp.producao_conferir_cancelamento_item_v740()') IS NOT NULL THEN RAISE EXCEPTION 'Função já instalada: producao_conferir_cancelamento_item_v740'; END IF;
 IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgname IN ('producao_bloquear_alternativa_duplicada_v740','producao_bloquear_envio_reservado_v740','producao_conferir_cancelamento_item_v740','producao_proteger_vinculo_reserva_v740'))
 THEN RAISE EXCEPTION 'Gatilhos existentes, revisar antes de instalar';END IF;
 IF (SELECT ativo FROM bigmais_exp.producao_acougue_config_v1 WHERE id=true) IS DISTINCT FROM false
 THEN RAISE EXCEPTION 'Açougue independente DEV deve começar desativado';END IF;
 IF to_regclass('cron.job') IS NOT NULL THEN RAISE EXCEPTION 'Cron DEV existe; verificar agendamentos antes';END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.acougue_expirar_aguardando_v731()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_total integer;
BEGIN
 WITH vencidas AS (
  SELECT s.id FROM bigmais_exp.producao_acougue_sugestoes s
  WHERE s.situacao='PENDENTE' AND s.decisao_cliente='AGUARDANDO'
    AND s.criado_em <= statement_timestamp()-interval '2 hours'
  ORDER BY s.criado_em,s.id
  LIMIT 200 FOR UPDATE SKIP LOCKED
 )
 UPDATE bigmais_exp.producao_acougue_sugestoes s
 SET decisao_cliente='RECUSADA',decisao_em=statement_timestamp(),
     decisao_por=NULL,quantidade_autorizada=NULL,observacao_autorizada=NULL,
     situacao='INDISPONIVEL',concluido_em=statement_timestamp(),concluido_por=NULL,
     expirou_automaticamente_em=statement_timestamp()
 FROM vencidas v WHERE s.id=v.id AND s.situacao='PENDENTE'
   AND s.decisao_cliente='AGUARDANDO';
 GET DIAGNOSTICS v_total=ROW_COUNT;
 RETURN v_total;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.acougue_expirar_aguardando_v731() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_acougue_operar_v740(p_ator uuid, p_sessao uuid, p_operacao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE did bigint; iid bigint; sid bigint; d bigmais_exp.producao_designacoes%ROWTYPE;
 i bigmais_exp.producao_designacao_itens%ROWTYPE; s bigmais_exp.producao_designacao_snapshot_v1%ROWTYPE;
 sug bigmais_exp.producao_acougue_sugestoes%ROWTYPE; q numeric; motivo text; momento timestamptz; linhas jsonb;
 dia date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF p_operacao IS NULL OR p_operacao NOT IN ('listar','abrir','baixar','resolver','finalizar') OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;
 IF NOT bigmais_exp.producao_piloto_real_ativo() OR NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_config_v1 c WHERE c.id AND c.ativo) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Açougue oficial não habilitado';END IF;
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 a JOIN auth.sessions se ON se.user_id=a.auth_id WHERE a.auth_id=p_ator AND a.ativo AND a.habilitado AND se.id=p_sessao AND (se.not_after IS NULL OR se.not_after>clock_timestamp())) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso não autorizado';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 IF p_operacao='listar' THEN
  IF p_dados<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos inesperados';END IF;
  SELECT coalesce(jsonb_agg(j.estado||jsonb_build_object('painel_preparo',true) ORDER BY dd.criado_em,dd.id,ss.item_id),'[]'::jsonb) INTO linhas
  FROM bigmais_exp.producao_designacoes dd JOIN bigmais_exp.producao_designacao_snapshot_v1 ss ON ss.designacao_id=dd.id
  CROSS JOIN LATERAL (SELECT bigmais_exp.producao_acougue_estado_efetivo_v740(dd.id,ss.item_id) estado) j
  WHERE dd.separador_auth_id=p_ator AND dd.situacao='RASCUNHO' AND (ss.origem->>'data_prevista')::date=dia
   AND bigmais_exp.producao_acougue_envio_elegivel_v740(dd.id,p_ator);
  RETURN jsonb_build_object('modo','ACOUGUE_INDEPENDENTE','itens',linhas);
 END IF;
 IF coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Designação inválida';END IF;
 did:=(p_dados->>'designacao_id')::bigint;
 SELECT * INTO d FROM bigmais_exp.producao_designacoes WHERE id=did FOR UPDATE;
 IF NOT FOUND OR NOT bigmais_exp.producao_acougue_envio_elegivel_v740(did,p_ator) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação indisponível para este separador';END IF;
 IF d.situacao<>'RASCUNHO' THEN RAISE EXCEPTION 'Designação encerrada';END IF;
 IF p_operacao IN ('abrir','finalizar') AND (p_dados-ARRAY['designacao_id'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
 IF p_operacao='finalizar' AND d.finalizado_em IS NOT NULL AND d.canal_inicio='ACOUGUE' THEN RETURN jsonb_build_object('modo','FINALIZACAO','homologacao',true,'designacao_id',did::text,'finalizado_em',d.finalizado_em);END IF;
 IF d.finalizado_em IS NOT NULL THEN RAISE EXCEPTION 'Designação encerrada';END IF;
 IF p_operacao='abrir' THEN
  IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 ss JOIN bigmais_exp.producao_designacao_itens di USING(designacao_id,item_id) WHERE ss.designacao_id=did AND di.ativo AND NOT di.origem_superada AND (ss.origem->>'data_prevista')::date=dia AND NOT bigmais_exp.producao_pedido_retirado_v740(did,ss.item_id)) THEN RAISE EXCEPTION 'Nenhum item vigente para abrir';END IF;
  UPDATE bigmais_exp.producao_designacoes SET canal_inicio='ACOUGUE',iniciado_coletor_em=coalesce(iniciado_coletor_em,clock_timestamp()) WHERE id=did;
  RETURN jsonb_build_object('modo','ABERTURA','homologacao',true,'designacao_id',did::text);
 END IF;
 IF d.canal_inicio IS DISTINCT FROM 'ACOUGUE' OR d.iniciado_coletor_em IS NULL THEN RAISE EXCEPTION 'Abra a designação antes de operar';END IF;
 IF p_operacao='finalizar' THEN
  IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=did AND di.ativo AND NOT di.origem_superada AND NOT bigmais_exp.producao_pedido_retirado_v740(did,di.item_id)) THEN RAISE EXCEPTION 'Sem pedidos restantes; consulte a gestão';END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=did AND NOT bigmais_exp.producao_pedido_retirado_v740(did,di.item_id) AND (NOT di.ativo OR di.origem_superada OR di.concluido_em IS NULL OR di.quantidade_separada IS NULL))
   OR EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes z WHERE z.designacao_id=did AND z.situacao='PENDENTE' AND NOT bigmais_exp.producao_pedido_retirado_v740(did,z.item_id)) THEN RAISE EXCEPTION 'Existem itens ou sugestões pendentes';END IF;
  -- Fixar evidência do envio e resultado ANTES do trigger legado de encerramento.
  -- Não copiar os valores comerciais atuais para o histórico.
  UPDATE bigmais_exp.producao_designacao_itens di SET registro_encerramento=
   (bigmais_exp.producao_acougue_estado_efetivo_v740(did,di.item_id)-ARRAY['alertas_origem','bloqueio_origem','sugestoes']) ||
   jsonb_build_object('reconstituido',false,'capturado_em',clock_timestamp(),'separador',ss.origem->>'separador',
    'separador_id',d.separador_auth_id::text,'status_origem',ss.origem->>'status_origem_no_envio',
    'historico_retiradas',di.historico_retiradas,'conciliacoes_fisicas',jsonb_array_length(di.historico_conciliacoes))
  FROM bigmais_exp.producao_designacao_snapshot_v1 ss WHERE di.designacao_id=did AND ss.designacao_id=did AND ss.item_id=di.item_id AND di.registro_encerramento IS NULL;
  UPDATE bigmais_exp.producao_designacoes SET finalizado_em=clock_timestamp(),finalizado_por=p_ator WHERE id=did RETURNING finalizado_em INTO momento;
  RETURN jsonb_build_object('modo','FINALIZACAO','homologacao',true,'designacao_id',did::text,'finalizado_em',momento);
 END IF;
 IF coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Item inválido';END IF;
 iid:=(p_dados->>'item_id')::bigint;
 SELECT * INTO i FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=did AND item_id=iid FOR UPDATE;
 IF NOT FOUND OR NOT i.ativo OR i.origem_superada OR bigmais_exp.producao_pedido_retirado_v740(did,iid) THEN RAISE EXCEPTION 'Item indisponível ou pedido retirado';END IF;
 SELECT * INTO STRICT s FROM bigmais_exp.producao_designacao_snapshot_v1 WHERE designacao_id=did AND item_id=iid;
 IF (s.origem->>'data_prevista')::date IS DISTINCT FROM dia THEN RAISE EXCEPTION 'Preparo fora do dia vigente';END IF;
 IF p_operacao='baixar' THEN
  IF (p_dados-ARRAY['designacao_id','item_id','quantidade','motivo'])<>'{}' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' THEN RAISE EXCEPTION 'Quantidade inválida';END IF;
  q:=(p_dados->>'quantidade')::numeric;motivo:=nullif(btrim(coalesce(p_dados->>'motivo','')),'');
  IF q NOT IN (0,s.quantidade) OR length(coalesce(motivo,''))>300 OR (q=0 AND motivo IS NULL) OR (q>0 AND motivo IS NOT NULL) THEN RAISE EXCEPTION 'Baixa inválida';END IF;
  IF i.concluido_em IS NOT NULL THEN
   IF i.quantidade_separada IS DISTINCT FROM q OR i.motivo_divergencia IS DISTINCT FROM motivo THEN RAISE EXCEPTION 'Item já registrado com outro resultado';END IF;
  ELSE
   IF EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes z WHERE z.designacao_id=did AND z.item_id=iid AND z.situacao IN ('PENDENTE','PREPARADO')) THEN RAISE EXCEPTION 'Já existe alternativa';END IF;
   momento:=clock_timestamp();
   UPDATE bigmais_exp.producao_designacao_itens SET iniciado_em=coalesce(iniciado_em,momento),iniciado_por=coalesce(iniciado_por,p_ator),concluido_em=momento,concluido_por=p_ator,quantidade_separada=q,motivo_divergencia=motivo WHERE designacao_id=did AND item_id=iid;
  END IF;
  RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',did::text,'item_id',iid::text);
 END IF;
 IF (p_dados-ARRAY['designacao_id','item_id','sugestao_id','situacao','decisao_em'])<>'{}' OR coalesce(p_dados->>'sugestao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'situacao','') NOT IN ('PREPARADO','INDISPONIVEL') THEN RAISE EXCEPTION 'Sugestão inválida';END IF;
 sid:=(p_dados->>'sugestao_id')::bigint;
 SELECT * INTO sug FROM bigmais_exp.producao_acougue_sugestoes WHERE id=sid AND designacao_id=did AND item_id=iid FOR UPDATE;
 IF NOT FOUND OR sug.decisao_cliente<>'APROVADA' OR sug.quantidade_autorizada IS NULL OR sug.quantidade_autorizada<=0 OR i.concluido_em IS NULL OR i.quantidade_separada>=s.quantidade THEN RAISE EXCEPTION 'Sugestão não autorizada';END IF;
 IF p_dados->>'decisao_em' IS NULL OR (p_dados->>'decisao_em')::timestamptz IS DISTINCT FROM sug.decisao_em THEN RAISE EXCEPTION 'Instruções alteradas; atualize o painel';END IF;
 IF sug.situacao='PENDENTE' THEN
  UPDATE bigmais_exp.producao_acougue_sugestoes SET situacao=p_dados->>'situacao',concluido_em=clock_timestamp(),concluido_por=p_ator WHERE id=sid;
 ELSIF sug.situacao IS DISTINCT FROM p_dados->>'situacao' THEN RAISE EXCEPTION 'Sugestão já registrada com outro resultado';END IF;
 RETURN jsonb_build_object('modo','SUGESTAO_RESOLVIDA','homologacao',true,'sugestao_id',sid::text);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_acougue_operar_v740(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_acougue_sugestoes_operar_v740(p_ator uuid, p_sessao uuid, p_operacao text, p_dados jsonb, p_canal text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE gestor boolean; a bigmais_exp.acessos_auth_exp%ROWTYPE;
 d bigmais_exp.producao_designacoes%ROWTYPE; i bigmais_exp.producao_designacao_itens%ROWTYPE;
 s bigmais_exp.producao_designacao_snapshot_v1%ROWTYPE; sug bigmais_exp.producao_acougue_sugestoes%ROWTYPE;
 did bigint; iid bigint; sid bigint; codigo text; obs text; motivo text; qtd numeric;
 produtos jsonb; prod jsonb; r jsonb; momento timestamptz;
BEGIN
 IF coalesce(p_canal,'') NOT IN ('ACOUGUE','GESTAO') OR coalesce(p_operacao,'') NOT IN ('buscar','enviar','baixar','decidir_sugestao') OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;
 gestor:=p_canal='GESTAO';
 IF (gestor AND p_operacao='baixar') OR (NOT gestor AND p_operacao IN ('enviar','decidir_sugestao')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 IF NOT bigmais_exp.producao_piloto_real_ativo() OR NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_config_v1 c WHERE c.id AND c.ativo) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Açougue oficial não habilitado';END IF;
 IF gestor THEN
  a:=bigmais_exp.producao_autorizar_escrita_v2(p_ator,p_sessao,'designar');
  IF p_ator IS NULL OR a.auth_id IS DISTINCT FROM p_ator THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 x JOIN auth.sessions se ON se.user_id=x.auth_id WHERE x.auth_id=p_ator AND x.ativo AND x.habilitado AND se.id=p_sessao AND (se.not_after IS NULL OR se.not_after>clock_timestamp())) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso não autorizado';END IF;
 END IF;
 IF coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Item inválido';END IF;
 did:=(p_dados->>'designacao_id')::bigint;iid:=(p_dados->>'item_id')::bigint;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT * INTO d FROM bigmais_exp.producao_designacoes WHERE id=did FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Designação indisponível';END IF;
 IF gestor THEN
  PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[d.loja_id]);
 ELSE
  IF d.separador_auth_id IS DISTINCT FROM p_ator THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação de outro separador';END IF;
 END IF;
 IF d.canal_inicio IS DISTINCT FROM 'ACOUGUE' OR d.iniciado_coletor_em IS NULL OR d.situacao<>'RASCUNHO' OR d.finalizado_em IS NOT NULL OR NOT bigmais_exp.producao_acougue_envio_elegivel_v740(did,d.separador_auth_id) THEN RAISE EXCEPTION 'Designação indisponível para sugestões';END IF;
 SELECT * INTO i FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=did AND item_id=iid FOR UPDATE;
 IF NOT FOUND OR NOT i.ativo OR i.origem_superada OR bigmais_exp.producao_pedido_retirado_v740(did,iid) THEN RAISE EXCEPTION 'Item indisponível ou pedido retirado';END IF;
 SELECT * INTO STRICT s FROM bigmais_exp.producao_designacao_snapshot_v1 WHERE designacao_id=did AND item_id=iid;
 IF NOT gestor AND (s.origem->>'data_prevista')::date IS DISTINCT FROM (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN RAISE EXCEPTION 'Preparo fora do dia vigente';END IF;
 -- Catálogo atual é permitido para ALTERNATIVAS, mas o SKU original vem do envio.
 IF p_operacao='buscar' THEN
  codigo:=btrim(coalesce(p_dados->>'codigo',''));
  IF length(codigo) NOT BETWEEN 2 AND 100 OR (p_dados-ARRAY['designacao_id','item_id','codigo'])<>'{}' THEN RAISE EXCEPTION 'Pesquisa inválida';END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.prioridade,c.descricao,c.sku),'[]') INTO produtos FROM (
   SELECT DISTINCT pr.sku,pr.ean,pr.descricao,CASE pr.unidade WHEN 'PESO' THEN 'KG' ELSE 'UN' END unidade,
    CASE WHEN pr.sku=codigo OR pr.ean=codigo THEN 0
    WHEN pr.unidade='PESO' AND pr.ean ~ '^[0-9]{2,32}$' AND codigo ~ '^[0-9]+$' AND (left(pr.ean,-1)=codigo OR (ltrim(left(pr.ean,-1),'0')<>'' AND ltrim(left(pr.ean,-1),'0')=ltrim(codigo,'0'))) THEN 1 ELSE 2 END prioridade
   FROM bigmais_exp.produtos pr WHERE pr.unidade IN ('PESO','UNIDADE') AND pr.sku~'^[0-9]{1,32}$' AND coalesce(pr.ean,'')<>'' AND NOT (pr.sku BETWEEN '990001' AND '990035' AND length(pr.sku)=6) AND pr.sku<>s.origem->>'sku'
    AND (pr.sku=codigo OR pr.ean=codigo OR (pr.unidade='PESO' AND pr.ean ~ '^[0-9]{2,32}$' AND codigo ~ '^[0-9]+$' AND (left(pr.ean,-1)=codigo OR (ltrim(left(pr.ean,-1),'0')<>'' AND ltrim(left(pr.ean,-1),'0')=ltrim(codigo,'0')))) OR position(lower(codigo) in lower(pr.descricao))>0)
   ORDER BY prioridade,pr.descricao,pr.sku LIMIT 30) c;
  RETURN jsonb_build_object('modo','CATALOGO_ACOUGUE','homologacao',true,'produtos',produtos);
 END IF;
 IF p_operacao='decidir_sugestao' THEN
  IF (p_dados-ARRAY['designacao_id','item_id','sugestao_id','decisao','quantidade_autorizada','observacao_autorizada'])<>'{}' OR coalesce(p_dados->>'sugestao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'decisao','') NOT IN ('APROVADA','RECUSADA') THEN RAISE EXCEPTION 'Decisão inválida';END IF;
  sid:=(p_dados->>'sugestao_id')::bigint;
  SELECT * INTO sug FROM bigmais_exp.producao_acougue_sugestoes WHERE id=sid AND designacao_id=did AND item_id=iid FOR UPDATE;
  IF NOT FOUND OR i.concluido_em IS NULL OR i.quantidade_separada>=s.quantidade THEN RAISE EXCEPTION 'Sugestão indisponível';END IF;
  IF p_dados->>'decisao'='APROVADA' THEN
   IF coalesce(p_dados->>'quantidade_autorizada','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'observacao_autorizada') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Informe quantidade e instruções de preparo autorizadas';END IF;
   qtd:=(p_dados->>'quantidade_autorizada')::numeric;obs:=btrim(p_dados->>'observacao_autorizada');
   IF qtd<=0 OR (sug.unidade='UN' AND qtd<>trunc(qtd)) OR length(obs)>300 THEN RAISE EXCEPTION 'Quantidade ou instruções inválidas';END IF;
  ELSE qtd:=NULL;obs:=NULL;END IF;
  IF sug.decisao_cliente=p_dados->>'decisao' AND sug.quantidade_autorizada IS NOT DISTINCT FROM qtd AND sug.observacao_autorizada IS NOT DISTINCT FROM obs THEN
   RETURN jsonb_build_object('modo','DECISAO_CLIENTE','homologacao',true,'sugestao_id',sid::text,'reenvio',true);
  END IF;
  IF sug.situacao<>'PENDENTE' OR NOT (sug.decisao_cliente='AGUARDANDO' OR (sug.decisao_cliente='APROVADA' AND sug.quantidade_autorizada IS NULL AND p_dados->>'decisao'='APROVADA')) THEN RAISE EXCEPTION 'Sugestão já decidida ou indisponível';END IF;
  momento:=clock_timestamp();
  UPDATE bigmais_exp.producao_acougue_sugestoes SET decisao_cliente=p_dados->>'decisao',decisao_em=momento,decisao_por=p_ator,quantidade_autorizada=qtd,observacao_autorizada=obs,
   situacao=CASE WHEN p_dados->>'decisao'='RECUSADA' THEN 'INDISPONIVEL' ELSE 'PENDENTE' END,
   concluido_em=CASE WHEN p_dados->>'decisao'='RECUSADA' THEN momento ELSE NULL END,
   concluido_por=CASE WHEN p_dados->>'decisao'='RECUSADA' THEN p_ator ELSE NULL END WHERE id=sid;
  RETURN jsonb_build_object('modo','DECISAO_CLIENTE','homologacao',true,'sugestao_id',sid::text);
 END IF;
 IF (p_dados-ARRAY['designacao_id','item_id','quantidade','motivo','sugestao','quantidade_sugestao','observacao_sugestao'])<>'{}' OR (gestor AND (p_dados ? 'quantidade' OR p_dados ? 'motivo')) THEN RAISE EXCEPTION 'Campos inesperados';END IF;
 codigo:=btrim(coalesce(p_dados->>'sugestao',''));motivo:=btrim(coalesce(p_dados->>'motivo',''));obs:=btrim(coalesce(p_dados->>'observacao_sugestao',''));
 IF length(motivo)>300 OR length(obs)>300 THEN RAISE EXCEPTION 'Observação inválida';END IF;
 IF codigo='' THEN
  IF gestor THEN RAISE EXCEPTION 'Informe um produto';END IF;
  RETURN bigmais_exp.producao_acougue_operar_v740(p_ator,p_sessao,'baixar',p_dados-ARRAY['sugestao','quantidade_sugestao','observacao_sugestao']);
 END IF;
 IF gestor THEN
  IF i.concluido_em IS NULL OR coalesce(i.quantidade_separada,0)>=s.quantidade THEN RAISE EXCEPTION 'Registre a falta do original antes de sugerir';END IF;
 ELSE
  IF coalesce(p_dados->>'quantidade','') !~ '^0([.]0{1,3})?$' OR motivo='' THEN RAISE EXCEPTION 'Alternativa somente para falta';END IF;
 END IF;
 -- Reenvio idêntico: não criar outra sugestão nem recalcular a quantidade.
 SELECT * INTO sug FROM bigmais_exp.producao_acougue_sugestoes WHERE designacao_id=did AND item_id=iid AND situacao IN ('PENDENTE','PREPARADO') ORDER BY id DESC LIMIT 1 FOR UPDATE;
 IF FOUND THEN
  IF sug.sku=codigo AND sug.observacao=obs AND sug.origem=p_canal AND sug.criado_por=p_ator
   AND (CASE WHEN coalesce(p_dados->>'quantidade_sugestao','')='' THEN (NOT gestor AND sug.quantidade IS NULL) OR (gestor AND sug.quantidade=s.quantidade-coalesce(i.quantidade_separada,0)) WHEN p_dados->>'quantidade_sugestao'~'^[0-9]{1,11}([.][0-9]{1,3})?$' THEN sug.quantidade=(p_dados->>'quantidade_sugestao')::numeric ELSE false END)
   AND (gestor OR (i.quantidade_separada=0 AND i.motivo_divergencia=motivo)) THEN
    RETURN jsonb_build_object('modo',CASE WHEN gestor THEN 'SUGESTAO_ENVIADA' ELSE 'EXECUCAO' END,'homologacao',true,'designacao_id',did::text,'item_id',iid::text,'sugestao_id',sug.id::text,'reenvio',true);
  END IF;
  RAISE EXCEPTION 'Já existe alternativa pendente ou preparada';
 END IF;
 SELECT jsonb_agg(to_jsonb(c)) INTO produtos FROM (
  SELECT DISTINCT pr.sku,pr.ean,pr.descricao,CASE pr.unidade WHEN 'PESO' THEN 'KG' ELSE 'UN' END unidade
  FROM bigmais_exp.produtos pr WHERE pr.sku=codigo AND pr.sku~'^[0-9]{1,32}$' AND pr.unidade IN ('PESO','UNIDADE') AND coalesce(pr.ean,'')<>'' AND NOT (pr.sku BETWEEN '990001' AND '990035' AND length(pr.sku)=6) AND pr.sku<>s.origem->>'sku') c;
 IF coalesce(jsonb_array_length(produtos),0)<>1 THEN RAISE EXCEPTION 'Sugestão inválida ou ambígua';END IF;
 prod:=produtos->0;
 IF coalesce(p_dados->>'quantidade_sugestao','') ~ '^[0-9]{1,11}([.][0-9]{1,3})?$' THEN qtd:=(p_dados->>'quantidade_sugestao')::numeric;
 ELSIF coalesce(p_dados->>'quantidade_sugestao','')<>'' THEN RAISE EXCEPTION 'Quantidade inválida';
 ELSIF NOT gestor THEN qtd:=NULL;
 ELSIF prod->>'unidade'=s.unidade THEN qtd:=s.quantidade-coalesce(i.quantidade_separada,0);
 ELSE RAISE EXCEPTION 'Informe quantidade da alternativa';END IF;
 IF qtd<=0 OR (prod->>'unidade'='UN' AND qtd<>trunc(qtd)) THEN RAISE EXCEPTION 'Quantidade inválida';END IF;
 IF NOT gestor THEN
  IF i.concluido_em IS NOT NULL THEN RAISE EXCEPTION 'Item já registrado';END IF;
  r:=bigmais_exp.producao_acougue_operar_v740(p_ator,p_sessao,'baixar',jsonb_build_object('designacao_id',did::text,'item_id',iid::text,'quantidade','0','motivo',motivo));
 ELSE r:=jsonb_build_object('modo','SUGESTAO_ENVIADA','homologacao',true);END IF;
 -- Baixa e sugestão são gravadas atomicamente; falha na inclusão reverte a baixa.
 INSERT INTO bigmais_exp.producao_acougue_sugestoes(designacao_id,item_id,sku,ean,descricao,unidade,quantidade,observacao,origem,criado_por)
 VALUES(did,iid,prod->>'sku',prod->>'ean',prod->>'descricao',prod->>'unidade',qtd,obs,p_canal,p_ator) RETURNING id INTO sid;
 RETURN r||jsonb_build_object('sugestao_id',sid::text);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_acougue_sugestoes_operar_v740(uuid,uuid,text,jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_bloquear_alternativa_duplicada_v740()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 IF EXISTS(
  SELECT 1 FROM bigmais_exp.pedidos_itens sub
  JOIN bigmais_exp.pedidos p ON p.id=sub.pedido_pk
  JOIN bigmais_exp.producao_designacao_snapshot_v1 s ON s.pedido_pk=p.id AND s.pedido_id=p.pedido_id AND s.loja_id=p.loja_id
  JOIN bigmais_exp.producao_acougue_sugestoes a ON a.designacao_id=s.designacao_id AND a.item_id=s.item_id AND a.sku=sub.sku
  JOIN bigmais_exp.producao_designacoes d ON d.id=s.designacao_id AND d.situacao<>'CANCELADA'
  JOIN bigmais_exp.producao_designacao_itens di ON di.designacao_id=s.designacao_id AND di.item_id=s.item_id AND di.ativo
  WHERE sub.id=NEW.item_id AND sub.item_incluido IS TRUE AND sub.item_cortado IS NOT TRUE AND sub.qtd_origem>0
   AND a.decisao_cliente='APROVADA' AND a.quantidade_autorizada>0 AND a.situacao IN ('PENDENTE','PREPARADO')
   AND NOT bigmais_exp.producao_pedido_retirado_v740(s.designacao_id,s.item_id)
 ) THEN RAISE EXCEPTION 'Produto incluído corresponde a alternativa autorizada; confira a designação original antes de enviar novamente';END IF;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_bloquear_alternativa_duplicada_v740() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_bloquear_envio_reservado_v740()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE r bigmais_exp.producao_reservas_complemento_v740%ROWTYPE;
 d bigmais_exp.producao_designacoes%ROWTYPE; o bigmais_exp.producao_designacoes%ROWTYPE; previa jsonb;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.reserva_complemento_v740 IS DISTINCT FROM OLD.reserva_complemento_v740 THEN RAISE EXCEPTION 'Vínculo de reserva imutável';END IF;
  RETURN NEW;
 END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 IF NEW.reserva_complemento_v740 IS NULL THEN
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes h JOIN bigmais_exp.producao_reservas_complemento_v740 z ON z.chave=h.chave_requisicao WHERE h.id=NEW.designacao_id) THEN RAISE EXCEPTION 'Envio de complemento exige vínculo de reserva';END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_reservas_complemento_v740 z WHERE z.item_id=NEW.item_id AND z.liberado_em IS NULL) THEN RAISE EXCEPTION 'Saldo reservado para complemento; não enviar novamente';END IF;
  -- Complementos antigos de envios selados não podem usar a exceção legada.
  IF NEW.complemento_de IS NOT NULL AND EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s WHERE s.designacao_id=NEW.complemento_de AND s.item_id=NEW.item_id) THEN RAISE EXCEPTION 'Complemento independente exige reserva válida';END IF;
  RETURN NEW;
 END IF;
 SELECT * INTO r FROM bigmais_exp.producao_reservas_complemento_v740 WHERE chave=NEW.reserva_complemento_v740 FOR UPDATE;
 IF NOT FOUND OR r.liberado_em IS NOT NULL OR r.item_id IS DISTINCT FROM NEW.item_id OR r.designacao_origem IS DISTINCT FROM NEW.complemento_de
  OR r.quantidade IS DISTINCT FROM NEW.quantidade OR r.unidade IS DISTINCT FROM NEW.unidade OR r.quantidade_registrada IS DISTINCT FROM NEW.saldo_anterior
  OR r.quantidade_atual IS DISTINCT FROM NEW.alvo_origem OR NOT NEW.ativo OR NEW.origem_superada THEN RAISE EXCEPTION 'Complemento incompatível com a reserva';END IF;
 SELECT * INTO STRICT d FROM bigmais_exp.producao_designacoes WHERE id=NEW.designacao_id;
 SELECT * INTO STRICT o FROM bigmais_exp.producao_designacoes WHERE id=r.designacao_origem;
 IF d.chave_requisicao IS DISTINCT FROM r.chave OR d.criado_por IS DISTINCT FROM r.reservado_por OR d.loja_id IS DISTINCT FROM r.loja_id
  OR ROW(d.separador_auth_id,d.rota_retirada,d.departamento,d.modo_separacao) IS DISTINCT FROM ROW(o.separador_auth_id,o.rota_retirada,o.departamento,o.modo_separacao)
  OR d.situacao IS DISTINCT FROM 'RASCUNHO' OR d.finalizado_em IS NOT NULL OR d.iniciado_coletor_em IS NOT NULL
  OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens x WHERE x.designacao_id=d.id)
 THEN RAISE EXCEPTION 'Cabeçalho incompatível com a reserva';END IF;
 previa:=bigmais_exp.producao_previa_complemento_v740(r.designacao_origem,r.item_id);
 IF previa->>'disponivel' IS DISTINCT FROM 'true' OR previa->>'conferencia' IS DISTINCT FROM r.conferencia THEN RAISE EXCEPTION 'Saldo indisponível ou conferência desatualizada';END IF;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_bloquear_envio_reservado_v740() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_coletor_operar_v740(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_id bigint;v_item_id bigint;v_d bigmais_exp.producao_designacoes%ROWTYPE;
 v_item jsonb;v_result jsonb;v_q numeric;v_motivo text;v_sug jsonb;v_codigo text;v_catalogo jsonb;
 v_final timestamptz;v_bloco text;v_sku_balanca text;v_dv integer;v_erro_sug text;
BEGIN
 IF coalesce(p_operacao,'') NOT IN ('abrir','iniciar','concluir','baixar','corrigir','sugerir','finalizar','conciliar','finalizar_revisao')
  OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;
 -- Mesma trava das rotinas de criação, importação, retirada e execução.
 PERFORM pg_advisory_xact_lock(6192026,2);
 v_result:=bigmais_exp.producao_coletor_envios_v740(p_auth_id,p_session_id);
 IF p_operacao IN ('conciliar','finalizar_revisao') THEN
  -- A cópia de envio não entra em revisão comercial. Nunca use a conciliação
  -- de origem antiga para sobrescrever uma divergência física de um envio selado.
  RAISE EXCEPTION 'Designação independente: preserve a fila local e confira o registro físico na gestão';
 END IF;
 IF coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Designação inválida';END IF;
 v_id:=(p_dados->>'designacao_id')::bigint;
 SELECT * INTO v_d FROM bigmais_exp.producao_designacoes WHERE id=v_id FOR UPDATE;
 IF NOT FOUND OR v_d.separador_auth_id IS DISTINCT FROM p_auth_id OR v_d.situacao IS DISTINCT FROM 'RASCUNHO'
  OR v_d.canal_inicio='ACOUGUE' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação indisponível para este separador';END IF;
 IF p_operacao IN ('abrir','finalizar') THEN
  IF (p_dados-ARRAY['designacao_id'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
  IF p_operacao='finalizar' AND v_d.finalizado_em IS NOT NULL AND v_d.canal_inicio='COLETOR' THEN
   RETURN jsonb_build_object('modo','FINALIZACAO','homologacao',true,'designacao_id',v_id::text,'finalizado_em',v_d.finalizado_em);
  END IF;
  IF v_d.finalizado_em IS NOT NULL THEN RAISE EXCEPTION 'Designação encerrada';END IF;
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text
   AND x->>'pedido_retirado' IS DISTINCT FROM 'true' AND x->>'situacao_separacao' IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA'))
   THEN RAISE EXCEPTION 'Sem pedidos restantes; consulte a gestão';END IF;
  IF p_operacao='abrir' THEN
   UPDATE bigmais_exp.producao_designacoes SET canal_inicio='COLETOR',iniciado_coletor_em=coalesce(iniciado_coletor_em,clock_timestamp()) WHERE id=v_id;
   RETURN jsonb_build_object('modo','ABERTURA','homologacao',true,'designacao_id',v_id::text);
  END IF;
  IF v_d.canal_inicio IS DISTINCT FROM 'COLETOR' OR v_d.iniciado_coletor_em IS NULL THEN RAISE EXCEPTION 'Abra a designação antes de operar';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'pedido_retirado' IS DISTINCT FROM 'true' AND (x->>'situacao_separacao' NOT IN ('SEPARADO','DIVERGENCIA') OR x->>'concluido_em' IS NULL OR x->>'quantidade_separada' IS NULL))
   OR EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes z WHERE z.designacao_id=v_id AND z.situacao='PENDENTE' AND NOT bigmais_exp.producao_pedido_retirado_v740(v_id,z.item_id))
   THEN RAISE EXCEPTION 'Existem itens ou sugestões pendentes';END IF;
  v_final:=clock_timestamp();
  -- Congelar o resultado antes do gatilho legado de encerramento.
  UPDATE bigmais_exp.producao_designacao_itens di SET registro_encerramento=
   (x-ARRAY['alertas_origem','registro_encerramento'])||jsonb_build_object('reconstituido',false,'capturado_em',v_final,'finalizado_em',v_final,
    'historico_retiradas',di.historico_retiradas,'conciliacoes_fisicas',jsonb_array_length(di.historico_conciliacoes))
  FROM jsonb_array_elements(v_result->'itens') x
  WHERE di.designacao_id=v_id AND x->>'designacao_id'=v_id::text AND x->>'item_id'=di.item_id::text AND di.registro_encerramento IS NULL;
  UPDATE bigmais_exp.producao_designacoes SET finalizado_em=v_final,finalizado_por=p_auth_id WHERE id=v_id;
  RETURN jsonb_build_object('modo','FINALIZACAO','homologacao',true,'designacao_id',v_id::text,'finalizado_em',v_final);
 END IF;
 IF v_d.finalizado_em IS NOT NULL OR v_d.canal_inicio IS DISTINCT FROM 'COLETOR' OR v_d.iniciado_coletor_em IS NULL THEN RAISE EXCEPTION 'Abra uma designação vigente antes de operar';END IF;
 IF coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' OR (p_dados-ARRAY['designacao_id','item_id','quantidade','motivo','sugestao','codigo','revisao'])<>'{}' THEN RAISE EXCEPTION 'Item inválido';END IF;
 v_item_id:=(p_dados->>'item_id')::bigint;
 SELECT x INTO v_item FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'item_id'=v_item_id::text AND x->>'designacao_id'=v_id::text;
 IF v_item IS NULL OR v_item->>'pedido_retirado'='true' OR v_item->>'origem_superada'='true' OR v_item->>'situacao_separacao' NOT IN ('DESIGNADO','EM_SEPARACAO','SEPARADO','DIVERGENCIA') THEN RAISE EXCEPTION 'Item indisponível ou pedido retirado';END IF;
 IF p_operacao='corrigir' AND v_item->>'situacao_separacao' NOT IN ('SEPARADO','DIVERGENCIA') THEN RAISE EXCEPTION 'Correção indisponível';END IF;
 -- Reutilização literal da validação de catálogo, quantidades, revisão e gravação
 -- do coletor 7.3.0; a variável v_item vem exclusivamente da cópia de envio.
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
    -- Catálogo oficial. Prioridade ao código completo (SKU/EAN).
    -- Etiqueta de balança: 2 + 6 de identificação + 5 variáveis + DV.
    -- O campo variável não representa uma quantidade confiável.
    v_bloco:=NULL;v_sku_balanca:=NULL;
    IF v_codigo ~ '^2[0-9]{12}$' AND bigmais_exp.producao_piloto_real_ativo() THEN
     SELECT (10-(sum(substring(v_codigo from n for 1)::int * CASE WHEN n%2=0 THEN 3 ELSE 1 END)%10))%10 INTO v_dv FROM generate_series(1,12) n;
     IF v_dv=substring(v_codigo from 13 for 1)::int THEN
      v_bloco:=substring(v_codigo from 2 for 6);
     END IF;
    END IF;
    WITH catalogo AS (
     SELECT pr.sku,pr.ean,pr.descricao,CASE pr.unidade WHEN 'PESO' THEN 'KG' ELSE 'UN' END AS unidade,
     CASE WHEN pr.sku=v_codigo OR pr.ean=v_codigo THEN 1
     WHEN pr.ean ~ '^[0-9]{8,14}$' AND v_codigo ~ '^[0-9]{8,14}$' AND ltrim(pr.ean,'0')<>'' AND ltrim(pr.ean,'0')=ltrim(v_codigo,'0') THEN 2
     WHEN v_bloco IS NOT NULL AND pr.unidade='PESO' AND (pr.ean=v_bloco OR (pr.ean~'^[0-9]+$' AND length(ltrim(pr.ean,'0')) BETWEEN 2 AND 6 AND ltrim(substring(v_bloco from 1 for 5),'0')<>'' AND ltrim(left(pr.ean,-1),'0')=ltrim(substring(v_bloco from 1 for 5),'0'))) THEN 3 END AS prioridade
     FROM bigmais_exp.produtos pr
     WHERE bigmais_exp.producao_piloto_real_ativo() AND pr.unidade IN ('PESO','UNIDADE') AND pr.sku~'^[0-9]{1,32}$'
     AND NOT (pr.sku BETWEEN '990001' AND '990035' AND length(pr.sku)=6)
    ), encontrados AS (
     SELECT sku,ean,descricao,unidade FROM catalogo WHERE prioridade=(SELECT min(prioridade) FROM catalogo)
    )
    SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') INTO v_catalogo FROM encontrados c;
    -- Sugestão apenas informativa: KG/UN podem diferir, sem conversão ou alteração do pedido.
    v_erro_sug:=CASE
     WHEN jsonb_array_length(v_catalogo)>1 THEN 'AMBIGUO'
     WHEN jsonb_array_length(v_catalogo)=0 THEN CASE
      WHEN v_codigo ~ '^2[0-9]{12}$' AND bigmais_exp.producao_piloto_real_ativo() AND v_dv IS DISTINCT FROM substring(v_codigo from 13 for 1)::int THEN 'DV_INVALIDO'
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
  RETURN jsonb_build_object('modo','EXECUCAO','homologacao',true,'designacao_id',v_id::text,'item_id',v_item_id::text);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_coletor_operar_v740(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_conferir_cancelamento_item_v740()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s
   WHERE s.designacao_id=OLD.designacao_id AND s.item_id=OLD.item_id)
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes d
   WHERE d.id=OLD.designacao_id AND d.situacao='CANCELADA') THEN
  RAISE EXCEPTION 'Designação enviada: retirada de item exige cancelamento da designação';
 END IF;
 RETURN NULL;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_conferir_cancelamento_item_v740() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER producao_bloquear_alternativa_duplicada_v740 BEFORE INSERT ON bigmais_exp.producao_designacao_itens FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_bloquear_alternativa_duplicada_v740();
ALTER TABLE bigmais_exp.producao_designacao_itens DISABLE TRIGGER producao_bloquear_alternativa_duplicada_v740;
CREATE TRIGGER producao_bloquear_envio_reservado_v740 BEFORE INSERT ON bigmais_exp.producao_designacao_itens FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_bloquear_envio_reservado_v740();
ALTER TABLE bigmais_exp.producao_designacao_itens DISABLE TRIGGER producao_bloquear_envio_reservado_v740;
CREATE CONSTRAINT TRIGGER producao_conferir_cancelamento_item_v740 AFTER UPDATE OF ativo ON bigmais_exp.producao_designacao_itens DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN ((old.ativo AND (NOT new.ativo))) EXECUTE FUNCTION bigmais_exp.producao_conferir_cancelamento_item_v740();
ALTER TABLE bigmais_exp.producao_designacao_itens DISABLE TRIGGER producao_conferir_cancelamento_item_v740;
CREATE TRIGGER producao_proteger_vinculo_reserva_v740 BEFORE UPDATE OF reserva_complemento_v740 ON bigmais_exp.producao_designacao_itens FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_bloquear_envio_reservado_v740();
ALTER TABLE bigmais_exp.producao_designacao_itens DISABLE TRIGGER producao_proteger_vinculo_reserva_v740;
DO $check$
BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.acougue_expirar_aguardando_v731()'::regprocedure))) IS DISTINCT FROM '04fe4727e6fc08e02fc1e7ad07ac0e76' THEN RAISE EXCEPTION 'Definição acougue_expirar_aguardando_v731 divergiu';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_acougue_operar_v740(uuid,uuid,text,jsonb)'::regprocedure))) IS DISTINCT FROM '5b576330f59da4b99bb8986c2df2c327' THEN RAISE EXCEPTION 'Definição producao_acougue_operar_v740 divergiu';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_acougue_sugestoes_operar_v740(uuid,uuid,text,jsonb,text)'::regprocedure))) IS DISTINCT FROM '7c83fc14d581b18e707f060658a4c211' THEN RAISE EXCEPTION 'Definição producao_acougue_sugestoes_operar_v740 divergiu';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_bloquear_alternativa_duplicada_v740()'::regprocedure))) IS DISTINCT FROM 'a280815b309c358e494971d9bc0d5e12' THEN RAISE EXCEPTION 'Definição producao_bloquear_alternativa_duplicada_v740 divergiu';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_bloquear_envio_reservado_v740()'::regprocedure))) IS DISTINCT FROM '543ad442904634979a5ddfdc1f75280f' THEN RAISE EXCEPTION 'Definição producao_bloquear_envio_reservado_v740 divergiu';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_coletor_operar_v740(uuid,uuid,text,jsonb)'::regprocedure))) IS DISTINCT FROM 'ac0eb88223dd0d0f95b683b94b6f4f67' THEN RAISE EXCEPTION 'Definição producao_coletor_operar_v740 divergiu';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_conferir_cancelamento_item_v740()'::regprocedure))) IS DISTINCT FROM '2d594e2e63220174d1544e5723af285f' THEN RAISE EXCEPTION 'Definição producao_conferir_cancelamento_item_v740 divergiu';END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgrelid='bigmais_exp.producao_designacao_itens'::regclass
    AND tgname IN ('producao_bloquear_alternativa_duplicada_v740','producao_bloquear_envio_reservado_v740','producao_conferir_cancelamento_item_v740','producao_proteger_vinculo_reserva_v740') AND tgenabled='D')<>4
 THEN RAISE EXCEPTION 'Gatilhos opcionais não estão todos desativados';END IF;
 IF (SELECT ativo FROM bigmais_exp.producao_acougue_config_v1 WHERE id=true) IS DISTINCT FROM false
 THEN RAISE EXCEPTION 'Novo Açougue ativado sem autorização';END IF;
END $check$;
