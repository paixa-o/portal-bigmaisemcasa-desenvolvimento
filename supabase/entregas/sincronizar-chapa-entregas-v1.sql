-- Preencher somente chapas ausentes em competências abertas, sem modificar dados financeiros.
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='90s';
SELECT pg_advisory_xact_lock(902038,1);
SELECT pg_advisory_xact_lock(902028,1);
DO $guard$ BEGIN
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_salvar_entregador(uuid, text, text, text, text, text, text, text, text, text)'))) IS DISTINCT FROM '3b65b4e45d78698e45b70ea5c6eb2d99' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_salvar_entregador'; END IF;
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_salvar_funcionario48(uuid, text, text, text, text, text, text)'))) IS DISTINCT FROM '8071d5c07e3a66f26ea775455e04a40d' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_salvar_funcionario48'; END IF;
IF to_regprocedure('bigmais_exp.competencia_bloqueada_v1(date,text)') IS NULL THEN RAISE EXCEPTION 'Instale primeiro fechamento mensal v2'; END IF;
END $guard$;

CREATE FUNCTION bigmais_exp.validar_chapa_inicial_v1(p_id text,p_chapa text,p_auth uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_chapa IS NULL OR p_chapa !~ '^[A-Z0-9]{1,40}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Chapa inválida'; END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.entregadores e WHERE e.id<>p_id AND upper(btrim(e.chapa))=p_chapa)
 OR EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l WHERE l.login=lower(p_chapa) AND l.auth_id IS DISTINCT FROM p_auth)
 THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Chapa ou login já utilizado'; END IF;
END $$;
REVOKE ALL ON FUNCTION bigmais_exp.validar_chapa_inicial_v1(text,text,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION bigmais_exp.sincronizar_chapa_entregas_v1() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_ator text; v_total bigint;
BEGIN
 -- Não executa para alteração de tarifa, cargo ou situação sem autorização de edição cadastral.
 IF auth.uid() IS NULL OR NEW.chapa IS NULL OR NEW.chapa !~ '^[A-Z0-9]{1,40}$'
 OR NOT (bigmais_exp.acao_global46('editar_entregadores') OR bigmais_exp.acao_global46('editar_usuarios'))
 THEN RETURN NEW; END IF;
 SELECT a.usuario_id INTO STRICT v_ator FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=auth.uid() AND a.ativo;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25000',MESSAGE='Sincronização requer READ COMMITTED'; END IF;
 PERFORM pg_advisory_xact_lock(902028,1);
 -- Uma chapa ambígua não pode ser propagada.
 IF EXISTS(SELECT 1 FROM bigmais_exp.entregadores e WHERE e.id<>NEW.id AND upper(btrim(e.chapa))=NEW.chapa) THEN RETURN NEW; END IF;
 WITH atualizados AS (
  UPDATE bigmais_exp.lancamentos_entregas x SET entregador_chapa=NEW.chapa
  WHERE x.entregador_id=NEW.id AND nullif(btrim(x.entregador_chapa),'') IS NULL
   AND NOT bigmais_exp.competencia_bloqueada_v1(x.data,x.loja)
   AND (bigmais_exp.pode_exp('editar_usuarios',x.loja) OR bigmais_exp.pode_exp('editar_entregadores',x.loja))
  RETURNING x.id
 )
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 SELECT 'exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,'sincronizarChapaEntrega',id,'chapa ausente preenchida pelo cadastro' FROM atualizados;
 GET DIAGNOSTICS v_total=ROW_COUNT;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bigmais_exp.sincronizar_chapa_entregas_v1() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER sincronizar_chapa_entregas_v1 AFTER UPDATE OF chapa ON bigmais_exp.entregadores
 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.sincronizar_chapa_entregas_v1();
CREATE OR REPLACE FUNCTION public.bigmais_exp_salvar_entregador(p_chave uuid, p_id text, p_revisao text, p_nome text, p_chapa text, p_funcao text, p_tarifa text, p_cpf text, p_telefone text, p_status text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET "TimeZone" TO 'UTC'
AS $function$
DECLARE v_usuario text; v_id text; v_nome text; v_tarifa numeric; v_old bigmais_exp.entregadores%ROWTYPE; v_new bigmais_exp.entregadores%ROWTYPE; v_revogados integer:=0;
BEGIN
 PERFORM pg_advisory_xact_lock(902038,1);
 v_usuario:=bigmais_exp.ator_cadastro46('consultar_entregadores');
 IF p_id IS NULL THEN PERFORM bigmais_exp.ator_cadastro46('cadastrar_entregadores'); END IF;
 v_nome:=bigmais_exp.texto_cadastro_exp(p_nome,160,true);
 IF p_chapa IS NULL OR p_chapa !~ '^[A-Z0-9]{1,40}$' OR p_funcao IS NULL OR p_funcao NOT IN ('Motorista','Ajudante') OR p_status IS NULL OR p_status NOT IN ('Ativo','Inativo')
 OR p_tarifa IS NULL OR p_tarifa !~ '^[0-9]{1,5}([.][0-9]{1,2})?$' OR p_cpf IS NULL OR p_cpf !~ '^([0-9]{11})?$' OR p_telefone IS NULL OR p_telefone !~ '^([0-9]{10,11})?$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados do entregador invalidos'; END IF;
 v_tarifa:=p_tarifa::numeric;
 IF v_tarifa<=0 OR v_tarifa>10000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Tarifa fora do limite'; END IF;
 -- Mesmo lock das gravacoes de entregas: uma tarifa/status nao muda durante o lancamento.
 PERFORM pg_advisory_xact_lock(902028,1);
 IF p_id IS NULL THEN
  IF p_chave IS NULL OR p_revisao IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Chave de criacao invalida'; END IF;
  v_id:='exp-cad-ent-'||p_chave::text;
  INSERT INTO bigmais_exp.entregadores(id,nome,chapa,funcao,tarifa,cpf,telefone,status) VALUES(v_id,v_nome,p_chapa,p_funcao,v_tarifa,nullif(p_cpf,''),nullif(p_telefone,''),p_status) RETURNING * INTO v_new;
 ELSE
  IF p_chave IS NOT NULL OR length(p_id) NOT BETWEEN 1 AND 100 OR p_revisao IS NULL OR p_revisao !~ '^[a-f0-9]{32}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Identificador ou revisao invalida'; END IF;
  SELECT * INTO v_old FROM bigmais_exp.entregadores e WHERE e.id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Entregador indisponivel'; END IF;
  IF md5(to_jsonb(v_old)::text) IS DISTINCT FROM p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Cadastro alterado. Recarregue antes de editar'; END IF;
  IF v_old.chapa IS DISTINCT FROM p_chapa THEN
   IF nullif(btrim(v_old.chapa),'') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Chapa fixa para preservar identidade'; END IF;
   PERFORM bigmais_exp.ator_cadastro46('editar_entregadores');
   IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp a WHERE a.entregador_id=p_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Preencha a chapa pela gestão de funcionários para preservar a conta vinculada'; END IF;
   PERFORM bigmais_exp.validar_chapa_inicial_v1(p_id,p_chapa,NULL);
  END IF;
  IF (v_old.nome,v_old.funcao,v_old.cpf,v_old.telefone) IS DISTINCT FROM (v_nome,p_funcao,nullif(p_cpf,''),nullif(p_telefone,'')) THEN PERFORM bigmais_exp.ator_cadastro46('editar_entregadores'); END IF;
  IF v_old.tarifa IS DISTINCT FROM v_tarifa THEN PERFORM bigmais_exp.ator_cadastro46('alterar_tarifas'); END IF;
  IF v_old.status IS DISTINCT FROM p_status THEN PERFORM bigmais_exp.ator_cadastro46('inativar_entregadores'); END IF;
  IF NOT (bigmais_exp.acao_global46('editar_entregadores') OR bigmais_exp.acao_global46('alterar_tarifas') OR bigmais_exp.acao_global46('inativar_entregadores')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Edicao nao autorizada'; END IF;
  UPDATE bigmais_exp.entregadores e SET chapa=p_chapa,nome=v_nome,funcao=p_funcao,tarifa=v_tarifa,tarifa_motorista=CASE WHEN p_funcao='Motorista' AND (v_old.funcao IS DISTINCT FROM p_funcao OR v_old.tarifa IS DISTINCT FROM v_tarifa) THEN v_tarifa ELSE e.tarifa_motorista END,tarifa_ajudante=CASE WHEN p_funcao='Ajudante' AND (v_old.funcao IS DISTINCT FROM p_funcao OR v_old.tarifa IS DISTINCT FROM v_tarifa) THEN v_tarifa ELSE e.tarifa_ajudante END,cpf=nullif(p_cpf,''),telefone=nullif(p_telefone,''),status=p_status WHERE e.id=p_id RETURNING * INTO v_new;
 END IF;
 IF p_status='Inativo' THEN
  UPDATE bigmais_exp.acessos_entregador_exp a SET ativo=false WHERE a.entregador_id=v_new.id AND a.ativo AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp x WHERE x.auth_id=a.auth_id);
  GET DIAGNOSTICS v_revogados=ROW_COUNT;
 END IF;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_usuario,'salvarEntregador',v_new.id,'sucesso');
 RETURN to_jsonb(v_new)||jsonb_build_object('sucesso',true,'revisao',md5(to_jsonb(v_new)::text),'acessosRevogados',v_revogados);
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_salvar_funcionario48(p_auth_id uuid, p_entregador_id text, p_revisao text, p_chapa text, p_cargo text, p_motorista text, p_ajudante text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_ator text; v_e bigmais_exp.entregadores%ROWTYPE; v_conta bigmais_exp.acessos_auth_exp%ROWTYPE; v_nome text; v_id text; v_m numeric; v_a numeric; v_cargo text; v_vinc uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(902038,1); PERFORM pg_advisory_xact_lock(902028,1);
 v_ator:=bigmais_exp.ator54('editar_usuarios');
 PERFORM bigmais_exp.alvo54(auth.uid(),p_auth_id,NULL);
 v_cargo:=bigmais_exp.texto_cadastro_exp(p_cargo,120,true);
 IF p_chapa IS NULL OR p_chapa !~ '^[A-Z0-9]{1,40}$' OR p_motorista IS NULL OR p_ajudante IS NULL OR p_motorista !~ '^([0-9]{1,5}([.][0-9]{1,2})?)?$' OR p_ajudante !~ '^([0-9]{1,5}([.][0-9]{1,2})?)?$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Chapa ou tarifa invalida'; END IF;
 v_m:=nullif(p_motorista,'')::numeric; v_a:=nullif(p_ajudante,'')::numeric;
 IF v_m<=0 OR v_m>10000 OR v_a<=0 OR v_a>10000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Tarifa fora do limite'; END IF;
 IF p_auth_id IS NOT NULL THEN
  SELECT a.* INTO v_conta FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=p_auth_id FOR UPDATE;
  IF FOUND THEN SELECT u.nome INTO STRICT v_nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_conta.usuario_id;
  ELSIF NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp a WHERE a.auth_id=p_auth_id AND a.entregador_id=p_entregador_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Conta sem cadastro autorizado'; END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp a WHERE a.auth_id=p_auth_id AND a.entregador_id IS DISTINCT FROM p_entregador_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Conta ja vinculada a outro funcionario'; END IF;
 END IF;
 IF p_entregador_id IS NULL THEN
  IF p_auth_id IS NULL OR v_nome IS NULL OR p_revisao IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Selecione conta existente'; END IF;
  v_id:='exp-func-'||gen_random_uuid()::text;
  INSERT INTO bigmais_exp.entregadores(id,nome,chapa,funcao,tarifa,status,cargo_profissional,tarifa_motorista,tarifa_ajudante)
   VALUES(v_id,v_nome,p_chapa,NULL,NULL,'Ativo',v_cargo,v_m,v_a) RETURNING * INTO v_e;
 ELSE
  SELECT * INTO v_e FROM bigmais_exp.entregadores e WHERE e.id=p_entregador_id FOR UPDATE;
  IF NOT FOUND OR md5(to_jsonb(v_e)::text) IS DISTINCT FROM p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Cadastro alterado. Recarregue'; END IF;
  SELECT a.auth_id INTO v_vinc FROM bigmais_exp.acessos_entregador_exp a WHERE a.entregador_id=v_e.id;
  IF v_vinc IS NOT NULL AND v_vinc IS DISTINCT FROM p_auth_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Funcionario ja vinculado a outra conta'; END IF;
  IF v_e.chapa IS DISTINCT FROM p_chapa THEN
   IF nullif(btrim(v_e.chapa),'') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Chapa existente preservada'; END IF;
   PERFORM bigmais_exp.validar_chapa_inicial_v1(p_entregador_id,p_chapa,p_auth_id);
  END IF;
  IF v_vinc IS NULL AND p_auth_id IS NOT NULL AND (v_nome IS NULL OR lower(btrim(v_nome)) IS DISTINCT FROM lower(btrim(v_e.nome))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Nomes diferentes: confira identidade antes de vincular'; END IF;
  -- A tarifa original nao pode ser retirada por este formulario; preserva compatibilidade legada.
  IF (v_e.funcao='Motorista' AND v_e.tarifa>0 AND v_m IS NULL) OR (v_e.funcao='Ajudante' AND v_e.tarifa>0 AND v_a IS NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Informe a tarifa original ou mantenha o valor existente'; END IF;
  UPDATE bigmais_exp.entregadores e SET chapa=p_chapa,cargo_profissional=v_cargo,tarifa_motorista=v_m,tarifa_ajudante=v_a,tarifa=CASE e.funcao WHEN 'Motorista' THEN v_m WHEN 'Ajudante' THEN v_a ELSE e.tarifa END WHERE e.id=p_entregador_id RETURNING * INTO v_e;
 END IF;
 IF p_auth_id IS NOT NULL THEN
  INSERT INTO bigmais_exp.acessos_entregador_exp(auth_id,entregador_id) VALUES(p_auth_id,v_e.id) ON CONFLICT(auth_id) DO NOTHING;
 END IF;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,'salvarFuncionario48',v_e.id,'sucesso');
 RETURN jsonb_build_object('sucesso',true,'id',v_e.id,'revisao',md5(to_jsonb(v_e)::text));
END $function$;
