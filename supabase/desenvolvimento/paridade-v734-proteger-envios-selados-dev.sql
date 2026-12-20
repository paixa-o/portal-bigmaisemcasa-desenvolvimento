-- Somente Supabase DEV. Aplica proteção de cabeçalho, item e grupo em designações com snapshot.
-- Designações LEGADAS sem snapshot permanecem sem backfill e sem reescrita.
-- Não ativa proteção de reservas/complementos nem operações de cancelamento da 7.4.0.
DO $guard$
BEGIN
 IF (SELECT count(*) FROM pg_trigger WHERE tgname IN
 ('producao_proteger_envio_cabecalho_v740','producao_proteger_envio_item_v740','producao_proteger_envio_grupo_v740'))<>0
 OR to_regprocedure('bigmais_exp.producao_proteger_envio_cabecalho_v740()') IS NOT NULL
 OR to_regprocedure('bigmais_exp.producao_proteger_envio_item_v740()') IS NOT NULL
 OR to_regprocedure('bigmais_exp.producao_proteger_envio_grupo_v740()') IS NOT NULL
 THEN RAISE EXCEPTION 'Proteção já existente; rever antes de aplicar'; END IF;
 IF to_regprocedure('bigmais_exp.producao_capturar_snapshot_v1()') IS NULL
 OR to_regprocedure('bigmais_exp.producao_proteger_snapshot_v1()') IS NULL
 OR (SELECT count(*) FROM pg_trigger WHERE tgname IN
 ('producao_capturar_snapshot_v1','producao_proteger_snapshot_v1') AND tgenabled='O')<>2
 THEN RAISE EXCEPTION 'Captura/imutabilidade dos snapshots deve estar ativa primeiro'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_proteger_envio_cabecalho_v740()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s WHERE s.designacao_id=OLD.id) THEN
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
 END IF;
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Designação enviada: preserve o histórico';END IF;
 IF ROW(NEW.id,NEW.chave_requisicao,NEW.separador_auth_id,NEW.criado_por,NEW.loja_id,
        NEW.rota_retirada,NEW.departamento,NEW.modo_separacao,NEW.criado_em)
    IS DISTINCT FROM
    ROW(OLD.id,OLD.chave_requisicao,OLD.separador_auth_id,OLD.criado_por,OLD.loja_id,
        OLD.rota_retirada,OLD.departamento,OLD.modo_separacao,OLD.criado_em) THEN
  RAISE EXCEPTION 'Designação enviada: cabeçalho imutável';
 END IF;
 IF OLD.finalizado_em IS NOT NULL AND NEW.finalizado_em IS DISTINCT FROM OLD.finalizado_em THEN
  RAISE EXCEPTION 'Designação encerrada: preserve o encerramento';
 END IF;
 IF OLD.canal_inicio IS NOT NULL AND NEW.canal_inicio IS DISTINCT FROM OLD.canal_inicio THEN
  RAISE EXCEPTION 'Designação iniciada: preserve o canal de execução';
 END IF;
 IF OLD.situacao='CANCELADA' AND NEW.situacao IS DISTINCT FROM OLD.situacao THEN
  RAISE EXCEPTION 'Designação cancelada não pode ser reaberta';
 END IF;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_proteger_envio_cabecalho_v740() FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_proteger_envio_item_v740()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 IF TG_OP='INSERT' THEN
  -- Todos os itens de um envio são criados na mesma transação.
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s
    WHERE s.designacao_id=NEW.designacao_id AND s.transacao_envio<>txid_current()) THEN
    RAISE EXCEPTION 'Designação enviada: não é permitido acrescentar produtos';
  END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s JOIN bigmais_exp.producao_designacoes d ON d.id=s.designacao_id WHERE d.id=NEW.designacao_id AND (d.situacao='CANCELADA' OR d.finalizado_em IS NOT NULL OR d.iniciado_coletor_em IS NOT NULL)) THEN
   RAISE EXCEPTION 'Designação enviada: não é permitido acrescentar produtos';
  END IF;
  RETURN NEW;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s
   WHERE s.designacao_id=OLD.designacao_id AND s.item_id=OLD.item_id) THEN
   IF TG_OP='DELETE' THEN RETURN OLD; END IF;
   RETURN NEW;
 END IF;
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Designação enviada: preserve o histórico do item'; END IF;
 IF ROW(NEW.designacao_id,NEW.item_id,NEW.quantidade,NEW.unidade,NEW.revisao_origem,
        NEW.rota_origem,NEW.departamento_origem,NEW.grupo_origem,NEW.complemento_de,
        NEW.saldo_anterior,NEW.alvo_origem,NEW.origem_superada)
    IS DISTINCT FROM
    ROW(OLD.designacao_id,OLD.item_id,OLD.quantidade,OLD.unidade,OLD.revisao_origem,
        OLD.rota_origem,OLD.departamento_origem,OLD.grupo_origem,OLD.complemento_de,
        OLD.saldo_anterior,OLD.alvo_origem,OLD.origem_superada) THEN
   RAISE EXCEPTION 'Designação enviada: instruções e composição são imutáveis';
 END IF;
 IF NOT OLD.ativo AND NEW.ativo THEN RAISE EXCEPTION 'Designação enviada: item desativado não pode ser reativado'; END IF;
 IF OLD.ativo AND NOT NEW.ativo AND (OLD.iniciado_em IS NOT NULL OR OLD.concluido_em IS NOT NULL OR OLD.quantidade_separada IS NOT NULL) THEN
  RAISE EXCEPTION 'Designação enviada: preservar registro de execução';
 END IF;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_proteger_envio_item_v740() FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_proteger_envio_grupo_v740()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE did bigint;
BEGIN
 did:=CASE WHEN TG_OP='INSERT' THEN NEW.designacao_id ELSE OLD.designacao_id END;
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s WHERE s.designacao_id=did) THEN
  IF TG_OP='INSERT' AND EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes_grupos_v1 g WHERE g.designacao_id=did AND g.grupo=NEW.grupo) THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Designação enviada: grupo imutável';
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_proteger_envio_grupo_v740() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER producao_proteger_envio_cabecalho_v740
 BEFORE DELETE OR UPDATE ON bigmais_exp.producao_designacoes
 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_proteger_envio_cabecalho_v740();
CREATE TRIGGER producao_proteger_envio_item_v740
 BEFORE INSERT OR DELETE OR UPDATE ON bigmais_exp.producao_designacao_itens
 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_proteger_envio_item_v740();
CREATE TRIGGER producao_proteger_envio_grupo_v740
 BEFORE INSERT OR DELETE OR UPDATE ON bigmais_exp.producao_designacoes_grupos_v1
 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_proteger_envio_grupo_v740();
DO $verify$
BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_proteger_envio_cabecalho_v740()'::regprocedure))) IS DISTINCT FROM '4e5c6568d0abd6cdafa410fd51e4e278' THEN RAISE EXCEPTION 'Definição incorreta: producao_proteger_envio_cabecalho_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_proteger_envio_item_v740()'::regprocedure))) IS DISTINCT FROM '8b7e56656bb634b68532b9d5a7251dfd' THEN RAISE EXCEPTION 'Definição incorreta: producao_proteger_envio_item_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_proteger_envio_grupo_v740()'::regprocedure))) IS DISTINCT FROM 'e97a03a7b96716829e7a03b699a8626b' THEN RAISE EXCEPTION 'Definição incorreta: producao_proteger_envio_grupo_v740'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgname IN
 ('producao_proteger_envio_cabecalho_v740','producao_proteger_envio_item_v740','producao_proteger_envio_grupo_v740') AND tgenabled='O')<>3
 THEN RAISE EXCEPTION 'Três gatilhos de proteção não ativos'; END IF;
END $verify$;
