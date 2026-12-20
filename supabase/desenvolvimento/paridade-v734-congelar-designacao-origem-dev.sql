-- DEV: preservar designações após alterações comerciais dos pedidos.
-- Sem backfill, sem atualizar pedidos, itens ou snapshots; apenas troca o corpo do gatilho
-- já existente para o mesmo RETURN NEW da Produção (7.3.4).
DO $guard$
BEGIN
 IF to_regprocedure('bigmais_exp.producao_reconciliar_origem_v1()') IS NULL
 OR (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p
     WHERE p.oid='bigmais_exp.producao_reconciliar_origem_v1()'::regprocedure)
     IS DISTINCT FROM '1d69678f3e553afca83590a17c2ce16f'
 THEN RAISE EXCEPTION 'Função DEV alterada; inspecionar antes de aplicar';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_trigger
   WHERE tgname='producao_reconciliar_origem_v1'
     AND tgrelid='bigmais_exp.pedidos_itens'::regclass AND tgenabled='O')
 THEN RAISE EXCEPTION 'Gatilho divergente; inspecionar antes de aplicar';
 END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_reconciliar_origem_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_reconciliar_origem_v1()
  FROM PUBLIC, anon, authenticated, service_role;
DO $check$
BEGIN
 IF (SELECT md5(pg_get_functiondef(p.oid)) FROM pg_proc p
     WHERE p.oid='bigmais_exp.producao_reconciliar_origem_v1()'::regprocedure)
    IS DISTINCT FROM '7a2e308e852e5701f65a14b397fa0c52'
 THEN RAISE EXCEPTION 'O corpo não corresponde ao oficial'; END IF;
END $check$;
