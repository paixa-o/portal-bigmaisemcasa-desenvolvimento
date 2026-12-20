-- Paridade de proteção somente no projeto SUPABASE DEV. Dados de produção não copiados.
-- Registros de pedidos removidos e reservas ficam imutáveis, exceto liberação auditada única.
DO $guard$
BEGIN
 IF to_regprocedure('bigmais_exp.producao_proteger_reserva_v740()') IS NOT NULL
 OR EXISTS(SELECT 1 FROM pg_trigger WHERE tgname IN ('producao_proteger_reserva_v740','producao_proteger_pedido_retirado_v740'))
 THEN RAISE EXCEPTION 'Proteção já instalada; reavaliar'; END IF;
 IF to_regprocedure('bigmais_exp.producao_proteger_snapshot_v1()') IS NULL
 OR to_regclass('bigmais_exp.producao_reservas_complemento_v740') IS NULL
 OR to_regclass('bigmais_exp.producao_designacao_pedidos_retirados_v740') IS NULL
 THEN RAISE EXCEPTION 'Dependências ausentes'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_proteger_reserva_v740()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Preserve o histórico da reserva';END IF;
 IF OLD.liberado_em IS NOT NULL OR NEW.liberado_em IS NULL OR
  (to_jsonb(NEW)-ARRAY['liberado_em','liberado_por','motivo_liberacao']) IS DISTINCT FROM
  (to_jsonb(OLD)-ARRAY['liberado_em','liberado_por','motivo_liberacao'])
 THEN RAISE EXCEPTION 'Reserva imutável; somente liberação auditada permitida';END IF;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_proteger_reserva_v740()
 FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER producao_proteger_reserva_v740 BEFORE DELETE OR UPDATE
 ON bigmais_exp.producao_reservas_complemento_v740
 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_proteger_reserva_v740();
CREATE TRIGGER producao_proteger_pedido_retirado_v740 BEFORE DELETE OR UPDATE
 ON bigmais_exp.producao_designacao_pedidos_retirados_v740
 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_proteger_snapshot_v1();
DO $verify$
BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_proteger_reserva_v740()'::regprocedure))) IS DISTINCT FROM '6fd23a7ec44416b75e33fc2376993703' THEN RAISE EXCEPTION 'Definição da reserva diverge da referência'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgenabled='O' AND tgname IN('producao_proteger_reserva_v740','producao_proteger_pedido_retirado_v740'))<>2 THEN RAISE EXCEPTION 'Gatilhos não ativos';END IF;
END $verify$;
