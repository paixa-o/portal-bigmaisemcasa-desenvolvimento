-- Apenas DEV: contratos internos VOLATILE de complemento em SOMBRA.
-- Não alterar RPCs públicas, nem grants, nem gatilhos desativados na Produção.
-- Não importar pedidos, usuários ou snapshots históricos entre ambientes.
DO $guard$ BEGIN
 IF to_regprocedure('bigmais_exp.producao_reservar_complemento_v740(uuid,uuid,bigint,bigint,text,uuid,boolean)') IS NOT NULL THEN RAISE EXCEPTION 'Contrato já existente producao_reservar_complemento_v740';END IF;
 IF to_regprocedure('bigmais_exp.producao_consumir_reserva_v740(uuid,uuid,uuid,boolean)') IS NOT NULL THEN RAISE EXCEPTION 'Contrato já existente producao_consumir_reserva_v740';END IF;
 IF to_regprocedure('bigmais_exp.producao_liberar_reserva_complemento_v740(uuid,uuid,uuid,text)') IS NOT NULL THEN RAISE EXCEPTION 'Contrato já existente producao_liberar_reserva_complemento_v740';END IF;
 IF to_regprocedure('bigmais_exp.producao_conferir_complemento_encerrado_v740(uuid,uuid,uuid,text,boolean)') IS NOT NULL THEN RAISE EXCEPTION 'Contrato já existente producao_conferir_complemento_encerrado_v740';END IF;
 IF to_regprocedure('bigmais_exp.producao_gestao_complemento_v740(uuid,uuid,text,jsonb)') IS NOT NULL THEN RAISE EXCEPTION 'Contrato já existente producao_gestao_complemento_v740';END IF;
 IF to_regprocedure('bigmais_exp.producao_impedir_liberacao_consumida_v740()') IS NULL
 OR (SELECT count(*) FROM pg_trigger WHERE tgname IN('producao_proteger_reserva_v740','producao_impedir_liberacao_consumida_v740') AND tgenabled='O')<>2
 THEN RAISE EXCEPTION 'Histórico de reserva sem proteções necessárias';END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_reservar_complemento_v740(p_ator uuid, p_sessao uuid, p_designacao bigint, p_item bigint, p_conferencia text, p_chave uuid, p_confirmado boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE;
 s bigmais_exp.producao_designacao_snapshot_v1%ROWTYPE;
 r bigmais_exp.producao_reservas_complemento_v740%ROWTYPE; previa jsonb;
BEGIN
 IF p_ator IS NULL OR p_chave IS NULL OR p_confirmado IS DISTINCT FROM true OR coalesce(p_conferencia,'') !~ '^[a-f0-9]{32}$' THEN RAISE EXCEPTION 'Confirme a conferência física e o saldo';END IF;
 a:=bigmais_exp.producao_autorizar_escrita_v2(p_ator,p_sessao,'complementar');
 IF a.auth_id IS DISTINCT FROM p_ator OR NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT * INTO s FROM bigmais_exp.producao_designacao_snapshot_v1 WHERE designacao_id=p_designacao AND item_id=p_item;
 IF NOT FOUND THEN RAISE EXCEPTION 'Envio independente indisponível';END IF;
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[s.loja_id]);
 SELECT * INTO r FROM bigmais_exp.producao_reservas_complemento_v740 WHERE chave=p_chave FOR UPDATE;
 IF FOUND THEN
  IF r.reservado_por IS DISTINCT FROM p_ator OR r.designacao_origem IS DISTINCT FROM p_designacao OR r.item_id IS DISTINCT FROM p_item OR r.conferencia IS DISTINCT FROM p_conferencia THEN RAISE EXCEPTION 'Chave de reserva em conflito';END IF;
  RETURN jsonb_build_object('modo','RESERVA_COMPLEMENTO','chave',r.chave,'quantidade',r.quantidade,'unidade',r.unidade,'situacao',CASE WHEN r.liberado_em IS NULL THEN 'RESERVADA' ELSE 'LIBERADA' END,'reenvio',true,'cria_designacao',false);
 END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_reservas_complemento_v740 z WHERE z.item_id=p_item AND z.liberado_em IS NULL) THEN RAISE EXCEPTION 'Saldo já reservado';END IF;
 -- Mesma ordem de trava que os fluxos de escrita; revalidar dentro da transação.
 PERFORM 1 FROM bigmais_exp.producao_designacoes WHERE id=p_designacao FOR UPDATE;
 PERFORM 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=p_designacao AND item_id=p_item FOR UPDATE;
 PERFORM 1 FROM bigmais_exp.pedidos WHERE id=s.pedido_pk FOR SHARE;
 PERFORM 1 FROM bigmais_exp.pedidos_itens WHERE id=p_item FOR SHARE;
 previa:=bigmais_exp.producao_previa_complemento_v740(p_designacao,p_item);
 IF previa->>'disponivel' IS DISTINCT FROM 'true' OR previa->>'conferencia' IS DISTINCT FROM p_conferencia THEN RAISE EXCEPTION 'Saldo indisponível ou conferência desatualizada';END IF;
 INSERT INTO bigmais_exp.producao_reservas_complemento_v740(chave,designacao_origem,item_id,loja_id,pedido_pk,conferencia,quantidade,quantidade_atual,quantidade_registrada,unidade,reservado_por)
 VALUES(p_chave,p_designacao,p_item,s.loja_id,s.pedido_pk,p_conferencia,(previa->>'quantidade_complementar')::numeric,(previa->>'quantidade_atual')::numeric,(previa->>'quantidade_registrada')::numeric,s.unidade,p_ator)
 RETURNING * INTO r;
 RETURN jsonb_build_object('modo','RESERVA_COMPLEMENTO','chave',r.chave,'quantidade',r.quantidade,'unidade',r.unidade,'situacao','RESERVADA','reenvio',false,'cria_designacao',false);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_reservar_complemento_v740(uuid,uuid,bigint,bigint,text,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_consumir_reserva_v740(p_ator uuid, p_sessao uuid, p_chave uuid, p_confirmado boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; r bigmais_exp.producao_reservas_complemento_v740%ROWTYPE;
 o bigmais_exp.producao_designacoes%ROWTYPE; did bigint; previa jsonb;
BEGIN
 IF p_ator IS NULL OR p_chave IS NULL OR p_confirmado IS DISTINCT FROM true THEN RAISE EXCEPTION 'Confirme o envio do complemento';END IF;
 a:=bigmais_exp.producao_autorizar_escrita_v2(p_ator,p_sessao,'complementar');
 IF a.auth_id IS DISTINCT FROM p_ator OR NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT * INTO r FROM bigmais_exp.producao_reservas_complemento_v740 WHERE chave=p_chave FOR UPDATE;
 IF NOT FOUND OR r.reservado_por IS DISTINCT FROM p_ator THEN RAISE EXCEPTION 'Reserva indisponível';END IF;
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[r.loja_id]);
 SELECT designacao_id INTO did FROM bigmais_exp.producao_designacao_itens WHERE reserva_complemento_v740=r.chave;
 IF FOUND THEN RETURN jsonb_build_object('modo','COMPLEMENTO','homologacao',true,'id',did::text,'quantidade',r.quantidade,'reenvio',true);END IF;
 IF r.liberado_em IS NOT NULL THEN RAISE EXCEPTION 'Reserva indisponível';END IF;
 SELECT * INTO STRICT o FROM bigmais_exp.producao_designacoes WHERE id=r.designacao_origem FOR UPDATE;
 PERFORM 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=o.id AND item_id=r.item_id FOR UPDATE;
 PERFORM 1 FROM bigmais_exp.pedidos WHERE id=r.pedido_pk FOR SHARE;
 PERFORM 1 FROM bigmais_exp.pedidos_itens WHERE id=r.item_id FOR SHARE;
 previa:=bigmais_exp.producao_previa_complemento_v740(o.id,r.item_id);
 IF previa->>'disponivel' IS DISTINCT FROM 'true' OR previa->>'conferencia' IS DISTINCT FROM r.conferencia THEN RAISE EXCEPTION 'Saldo indisponível ou conferência desatualizada';END IF;
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 u JOIN bigmais_exp.lojas l ON l.id=r.loja_id
 WHERE u.auth_id=o.separador_auth_id AND u.ativo AND u.habilitado AND u.elegivel
 AND bigmais_exp.loja_no_escopo_exp(u.perfil,u.loja_id,u.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)) THEN RAISE EXCEPTION 'Separador indisponível';END IF;
 INSERT INTO bigmais_exp.producao_designacoes(chave_requisicao,separador_auth_id,criado_por,loja_id,rota_retirada,departamento,modo_separacao)
 VALUES(r.chave,o.separador_auth_id,p_ator,o.loja_id,o.rota_retirada,o.departamento,o.modo_separacao) RETURNING id INTO did;
 INSERT INTO bigmais_exp.producao_designacao_itens(designacao_id,item_id,quantidade,unidade,revisao_origem,complemento_de,saldo_anterior,alvo_origem,reserva_complemento_v740)
 SELECT did,i.id,r.quantidade,r.unidade,md5((to_jsonb(i)-'atualizado_em')::text),o.id,r.quantidade_registrada,r.quantidade_atual,r.chave FROM bigmais_exp.pedidos_itens i WHERE i.id=r.item_id;
 RETURN jsonb_build_object('modo','COMPLEMENTO','homologacao',true,'id',did::text,'quantidade',r.quantidade,'reenvio',false);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_consumir_reserva_v740(uuid,uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_liberar_reserva_complemento_v740(p_ator uuid, p_sessao uuid, p_chave uuid, p_motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; r bigmais_exp.producao_reservas_complemento_v740%ROWTYPE;
BEGIN
 IF p_ator IS NULL OR p_chave IS NULL OR p_motivo IS NULL OR length(btrim(p_motivo)) NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'Informe a justificativa da liberação';END IF;
 a:=bigmais_exp.producao_autorizar_escrita_v2(p_ator,p_sessao,'complementar');
 IF a.auth_id IS DISTINCT FROM p_ator OR NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT * INTO r FROM bigmais_exp.producao_reservas_complemento_v740 WHERE chave=p_chave FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Reserva indisponível';END IF;
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[r.loja_id]);
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.reserva_complemento_v740=r.chave) THEN RAISE EXCEPTION 'Reserva consumida; utilize a conferência de encerramento';END IF;
 IF r.liberado_em IS NOT NULL THEN RETURN jsonb_build_object('modo','RESERVA_COMPLEMENTO','chave',r.chave,'situacao','LIBERADA','reenvio',true);END IF;
 UPDATE bigmais_exp.producao_reservas_complemento_v740 SET liberado_em=clock_timestamp(),liberado_por=p_ator,motivo_liberacao=btrim(p_motivo) WHERE chave=p_chave;
 RETURN jsonb_build_object('modo','RESERVA_COMPLEMENTO','chave',r.chave,'situacao','LIBERADA','reenvio',false);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_liberar_reserva_complemento_v740(uuid,uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_conferir_complemento_encerrado_v740(p_ator uuid, p_sessao uuid, p_chave uuid, p_motivo text, p_confirmado boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; r bigmais_exp.producao_reservas_complemento_v740%ROWTYPE;
 did bigint; d bigmais_exp.producao_designacoes%ROWTYPE;
BEGIN
 IF p_ator IS NULL OR p_chave IS NULL OR p_confirmado IS DISTINCT FROM true OR p_motivo IS NULL OR length(btrim(p_motivo)) NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'Confirme a conferência física, sincronização e justificativa';END IF;
 a:=bigmais_exp.producao_autorizar_escrita_v2(p_ator,p_sessao,'complementar');
 IF a.auth_id IS DISTINCT FROM p_ator OR NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT * INTO r FROM bigmais_exp.producao_reservas_complemento_v740 WHERE chave=p_chave FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Reserva indisponível';END IF;
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[r.loja_id]);
 SELECT designacao_id INTO did FROM bigmais_exp.producao_designacao_itens WHERE reserva_complemento_v740=p_chave;
 IF NOT FOUND THEN RAISE EXCEPTION 'Reserva ainda não consumida';END IF;
 IF r.liberado_em IS NOT NULL THEN RETURN jsonb_build_object('modo','CONFERENCIA_COMPLEMENTO','id',did::text,'situacao','CONFERIDO','reenvio',true);END IF;
 SELECT * INTO STRICT d FROM bigmais_exp.producao_designacoes WHERE id=did FOR UPDATE;
 IF d.finalizado_em IS NULL THEN RAISE EXCEPTION 'Encerre o complemento antes de conferir';END IF;
 IF EXISTS(SELECT 1 FROM (SELECT DISTINCT ON (m.equipamento) m.pendentes FROM bigmais_exp.producao_coletores_monitor_v1 m JOIN auth.sessions se ON se.id=m.sessao_id WHERE se.user_id=d.separador_auth_id ORDER BY m.equipamento,m.ultima_comunicacao DESC NULLS FIRST) q WHERE q.pendentes IS DISTINCT FROM 0) THEN RAISE EXCEPTION 'Concilie a sincronização antes de conferir';END IF;
 -- O trigger verifica o encerramento inequívoco; nunca apagar o vínculo anterior.
 UPDATE bigmais_exp.producao_reservas_complemento_v740 SET liberado_em=clock_timestamp(),liberado_por=p_ator,motivo_liberacao=btrim(p_motivo) WHERE chave=p_chave;
 RETURN jsonb_build_object('modo','CONFERENCIA_COMPLEMENTO','id',did::text,'situacao','CONFERIDO','reenvio',false);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_conferir_complemento_encerrado_v740(uuid,uuid,uuid,text,boolean) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_gestao_complemento_v740(p_ator uuid, p_sessao uuid, p_operacao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE;
 s bigmais_exp.producao_designacao_snapshot_v1%ROWTYPE;
 r jsonb; reservada jsonb; criada jsonb;
 did bigint; item bigint; chave uuid;
BEGIN
 IF p_dados IS NULL OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object'
  OR p_operacao NOT IN ('previa_complemento_v740','criar_complemento_v740','conferir_complemento_v740')
 THEN RAISE EXCEPTION 'Operação inválida';END IF;
 a:=bigmais_exp.producao_autorizar_escrita_v2(p_ator,p_sessao,'complementar');
 IF p_ator IS NULL OR a.auth_id IS DISTINCT FROM p_ator OR NOT bigmais_exp.producao_piloto_real_ativo()
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 IF p_operacao IN ('previa_complemento_v740','criar_complemento_v740') THEN
  IF (p_dados-ARRAY['designacao_id','item_id','conferencia','chave','confirmacao'])<>'{}'::jsonb
    OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$'
    OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$'
  THEN RAISE EXCEPTION 'Item ou designação inválido';END IF;
  did:=(p_dados->>'designacao_id')::bigint; item:=(p_dados->>'item_id')::bigint;
  SELECT * INTO s FROM bigmais_exp.producao_designacao_snapshot_v1
   WHERE designacao_id=did AND item_id=item;
  IF NOT FOUND THEN RAISE EXCEPTION 'Envio independente indisponível';END IF;
  PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[s.loja_id]);
  IF p_operacao='previa_complemento_v740' THEN
   IF p_dados ?| ARRAY['conferencia','chave','confirmacao'] THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   RETURN bigmais_exp.producao_previa_complemento_v740(did,item)||jsonb_build_object('homologacao',true);
  END IF;
  IF coalesce(p_dados->>'conferencia','') !~ '^[a-f0-9]{32}$'
   OR coalesce(p_dados->>'chave','') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
   OR p_dados->'confirmacao' IS DISTINCT FROM 'true'::jsonb
  THEN RAISE EXCEPTION 'Confirmação física ou chave inválida';END IF;
  chave:=(p_dados->>'chave')::uuid;
  -- Única transação PostgreSQL: uma falha no consumo desfaz também a reserva.
  -- A trava de produção é compartilhada com ambas as rotinas privadas.
  PERFORM pg_advisory_xact_lock(6192026,2);
  -- A reconsulta idempotente de chave já consumida não é bloqueada.
  -- Um novo complemento não pode disputar execução com baixa offline conhecida.
  IF NOT EXISTS(
   SELECT 1 FROM bigmais_exp.producao_reservas_complemento_v740 z
   JOIN bigmais_exp.producao_designacao_itens di ON di.reserva_complemento_v740=z.chave
   WHERE z.chave=(p_dados->>'chave')::uuid AND z.item_id=item AND z.designacao_origem=did
    AND z.reservado_por=p_ator
  ) AND EXISTS(
   SELECT 1 FROM bigmais_exp.producao_designacoes d
   WHERE d.id=did
     AND bigmais_exp.producao_coletor_tem_pendencias_v740(d.separador_auth_id)
  ) THEN
   RAISE EXCEPTION 'Concilie as separações offline do colaborador antes de criar um complemento';
  END IF;
  reservada:=bigmais_exp.producao_reservar_complemento_v740(
   p_ator,p_sessao,did,item,p_dados->>'conferencia',chave,true);
  criada:=bigmais_exp.producao_consumir_reserva_v740(p_ator,p_sessao,chave,true);
  RETURN criada||jsonb_build_object('homologacao',true,'modo','COMPLEMENTO',
   'reserva',chave::text,'reserva_situacao',reservada->>'situacao');
 END IF;
 IF (p_dados-ARRAY['chave','motivo','confirmacao'])<>'{}'::jsonb
  OR coalesce(p_dados->>'chave','') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
  OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string'
  OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 300
  OR p_dados->'confirmacao' IS DISTINCT FROM 'true'::jsonb
 THEN RAISE EXCEPTION 'Conferência inválida';END IF;
 chave:=(p_dados->>'chave')::uuid;
 r:=bigmais_exp.producao_conferir_complemento_encerrado_v740(
   p_ator,p_sessao,chave,p_dados->>'motivo',true);
 RETURN r||jsonb_build_object('homologacao',true,'modo','CONFERENCIA_COMPLEMENTO');
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_gestao_complemento_v740(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
DO $verify$ BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_reservar_complemento_v740(uuid,uuid,bigint,bigint,text,uuid,boolean)'::regprocedure))) IS DISTINCT FROM '76ab9e288c6d7f06184fbb597c09c861' THEN RAISE EXCEPTION 'Divergência producao_reservar_complemento_v740';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_consumir_reserva_v740(uuid,uuid,uuid,boolean)'::regprocedure))) IS DISTINCT FROM '68b98615affdb690e80d33ed3b553524' THEN RAISE EXCEPTION 'Divergência producao_consumir_reserva_v740';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_liberar_reserva_complemento_v740(uuid,uuid,uuid,text)'::regprocedure))) IS DISTINCT FROM 'fe34cadf9716b90d95957e46baf6ee58' THEN RAISE EXCEPTION 'Divergência producao_liberar_reserva_complemento_v740';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_conferir_complemento_encerrado_v740(uuid,uuid,uuid,text,boolean)'::regprocedure))) IS DISTINCT FROM 'c71e35cbc1a3eddd19a432dabecc24b3' THEN RAISE EXCEPTION 'Divergência producao_conferir_complemento_encerrado_v740';END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_gestao_complemento_v740(uuid,uuid,text,jsonb)'::regprocedure))) IS DISTINCT FROM '585964180f075660172a9e747d3e7fe5' THEN RAISE EXCEPTION 'Divergência producao_gestao_complemento_v740';END IF;
END $verify$;
