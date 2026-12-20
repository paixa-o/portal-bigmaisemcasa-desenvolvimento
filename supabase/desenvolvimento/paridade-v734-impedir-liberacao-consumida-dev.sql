-- Somente Supabase DEV. Gatilho ATIVO na produção: impedimento de liberação de reserva consumida sem fechamento inequívoco.
-- Não habilitar os triggers de reserva/alternativa que estão DESABILITADOS no oficial.
DO $guard$
BEGIN
 IF to_regprocedure('bigmais_exp.producao_impedir_liberacao_consumida_v740()') IS NOT NULL
 OR EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='producao_impedir_liberacao_consumida_v740'
  AND tgrelid='bigmais_exp.producao_reservas_complemento_v740'::regclass)
 THEN RAISE EXCEPTION 'Proteção já instalada, revisar'; END IF;
 IF to_regprocedure('bigmais_exp.producao_proteger_reserva_v740()') IS NULL
 OR to_regprocedure('bigmais_exp.producao_pedido_retirado_v740(bigint,bigint)') IS NULL
 THEN RAISE EXCEPTION 'Dependências de proteção ausentes'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_impedir_liberacao_consumida_v740()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.reserva_complemento_v740=OLD.chave) AND NOT EXISTS(
 SELECT 1 FROM bigmais_exp.producao_designacao_itens di JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id
 WHERE di.reserva_complemento_v740=OLD.chave AND di.registro_encerramento IS NOT NULL AND d.finalizado_em IS NOT NULL
 AND NOT bigmais_exp.producao_pedido_retirado_v740(d.id,di.item_id)
 AND NOT di.origem_superada AND di.alvo_conferido IS NULL AND coalesce(di.retirado_acumulado,0)=0
 AND di.sugestao_sku IS NULL AND di.sugestao_ean IS NULL AND di.sugestao_descricao IS NULL
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes z WHERE z.designacao_id=d.id AND z.item_id=di.item_id)
 AND ((d.situacao='CANCELADA' AND NOT di.ativo AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.quantidade_separada IS NULL)
 OR (d.situacao='RASCUNHO' AND di.ativo AND di.concluido_em IS NOT NULL AND di.quantidade_separada=di.quantidade))
 ) THEN RAISE EXCEPTION 'Reserva consumida exige encerramento físico inequívoco';END IF;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_impedir_liberacao_consumida_v740() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER producao_impedir_liberacao_consumida_v740
 BEFORE UPDATE OF liberado_em ON bigmais_exp.producao_reservas_complemento_v740
 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_impedir_liberacao_consumida_v740();
DO $verify$ BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_impedir_liberacao_consumida_v740()'::regprocedure)))
 IS DISTINCT FROM '60cc36461541c637cb436069cf723f0d' THEN RAISE EXCEPTION 'Função divergente';END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='producao_impedir_liberacao_consumida_v740'
 AND tgrelid='bigmais_exp.producao_reservas_complemento_v740'::regclass AND tgenabled='O') THEN RAISE EXCEPTION 'Gatilho não ativo';END IF;
END $verify$;