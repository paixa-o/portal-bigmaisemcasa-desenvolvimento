-- MIGRAÇÃO ADITIVA SOMENTE NO BANCO EXPERIMENTAL lnvasplogizmwksncqhs.
-- Paridade de COLUNAS com a interface 7.3.4 (sem ativar triggers/funções de escrita).
-- Preserva designações legadas; antes do modo PEDIDO, classificadas como DEPARTAMENTO.
DO $guard$
BEGIN
 IF EXISTS (
   SELECT 1 FROM information_schema.columns
   WHERE table_schema='bigmais_exp' AND
     ((table_name='producao_designacoes' AND column_name IN ('modo_separacao','motivo_encerramento_admin'))
       OR (table_name='producao_designacao_itens' AND column_name IN ('rota_origem','departamento_origem','grupo_origem','registro_encerramento','reserva_complemento_v740'))
       OR (table_name='producao_acougue_sugestoes' AND column_name='expirou_automaticamente_em'))
 ) THEN RAISE EXCEPTION 'Uma das colunas já existe: revisão obrigatória'; END IF;
END $guard$;
ALTER TABLE bigmais_exp.producao_designacoes
 ADD COLUMN modo_separacao text NOT NULL DEFAULT 'DEPARTAMENTO'
  CHECK (modo_separacao IN ('DEPARTAMENTO','PEDIDO')),
 ADD COLUMN motivo_encerramento_admin text;
ALTER TABLE bigmais_exp.producao_designacao_itens
 ADD COLUMN rota_origem text,
 ADD COLUMN departamento_origem text,
 ADD COLUMN grupo_origem jsonb,
 ADD COLUMN registro_encerramento jsonb,
 ADD COLUMN reserva_complemento_v740 uuid;
ALTER TABLE bigmais_exp.producao_acougue_sugestoes
 ADD COLUMN expirou_automaticamente_em timestamptz;
-- Nenhuma designação existente foi excluída, cancelada ou recalculada.
