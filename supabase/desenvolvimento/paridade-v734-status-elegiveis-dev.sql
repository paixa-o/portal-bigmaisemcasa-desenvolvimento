-- Paridade DEV v7.3.4: configuração operacional de elegibilidade.
-- Somente projeto lnvasplogizmwksncqhs. Não aplicar no oficial.
-- Sem cópia de pedidos, usuários, designações ou dados pessoais.
-- Status de referência públicos da configuração funcional vigente em 19/12/2026.
DO $guard$
BEGIN
 IF to_regclass('bigmais_exp.producao_elegibilidade_v1') IS NOT NULL THEN
  RAISE EXCEPTION 'A configuração já existe; revisar antes de prosseguir';
 END IF;
 IF to_regprocedure('bigmais_exp.producao_status_elegiveis_v1()') IS NOT NULL THEN
  RAISE EXCEPTION 'A função já existe; revisar antes de prosseguir';
 END IF;
END $guard$;
CREATE TABLE bigmais_exp.producao_elegibilidade_v1 (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 status text[] NOT NULL CHECK (
    cardinality(status) BETWEEN 1 AND 6
    AND status <@ ARRAY['PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO','EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA']::text[]
    AND array_position(status, null::text) IS NULL
 ),
 revisao bigint NOT NULL DEFAULT 1,
 atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 atualizado_por uuid,
 historico jsonb NOT NULL DEFAULT '[]'::jsonb
);
ALTER TABLE bigmais_exp.producao_elegibilidade_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bigmais_exp.producao_elegibilidade_v1 FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO bigmais_exp.producao_elegibilidade_v1 (id,status)
 VALUES (true, ARRAY['PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO']::text[]);
CREATE FUNCTION bigmais_exp.producao_status_elegiveis_v1()
RETURNS text[]
LANGUAGE sql STABLE
SET search_path TO ''
AS $body$
 SELECT coalesce((SELECT status FROM bigmais_exp.producao_elegibilidade_v1 WHERE id),ARRAY[]::text[])
$body$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_status_elegiveis_v1() FROM PUBLIC, anon, authenticated, service_role;
DO $validation$
DECLARE v_status text[];
BEGIN
 SELECT bigmais_exp.producao_status_elegiveis_v1() INTO v_status;
 IF v_status IS DISTINCT FROM ARRAY['PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO']::text[]
 THEN RAISE EXCEPTION 'Pré-validação dos status falhou'; END IF;
END $validation$;
