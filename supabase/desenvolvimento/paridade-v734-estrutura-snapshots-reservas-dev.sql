-- Supabase DEV apenas (lnvasplogizmwksncqhs). Estrutura v7.3.4 sem dados reais, sem backfill,
-- sem ativar triggers ou mutações v7.4.0. NÃO APLICAR no projeto oficial.
DO $guard$
BEGIN
 IF to_regclass('bigmais_exp.producao_acougue_config_v1') IS NOT NULL
 OR to_regclass('bigmais_exp.producao_designacao_pedidos_retirados_v740') IS NOT NULL
 OR to_regclass('bigmais_exp.producao_designacao_snapshot_v1') IS NOT NULL
 OR to_regclass('bigmais_exp.producao_reservas_complemento_v740') IS NOT NULL
 THEN RAISE EXCEPTION 'Estrutura já existente; revisar antes de aplicar'; END IF;
 IF to_regclass('bigmais_exp.producao_designacao_itens') IS NULL
 OR to_regclass('bigmais_exp.producao_designacoes') IS NULL
 THEN RAISE EXCEPTION 'Dependências de designação ausentes'; END IF;
END $guard$;
CREATE TABLE bigmais_exp.producao_acougue_config_v1 (
 id boolean NOT NULL DEFAULT true,
 ativo boolean NOT NULL DEFAULT false,
 CONSTRAINT producao_acougue_config_v1_pkey PRIMARY KEY (id),
 CONSTRAINT producao_acougue_config_v1_id_check CHECK (id)
);
INSERT INTO bigmais_exp.producao_acougue_config_v1(id,ativo) VALUES (true,false);
CREATE TABLE bigmais_exp.producao_designacao_pedidos_retirados_v740 (
 designacao_id bigint NOT NULL,
 pedido_pk bigint NOT NULL,
 pedido_id text NOT NULL,
 loja_id text NOT NULL,
 retirado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 retirado_por uuid NOT NULL,
 motivo text NOT NULL,
 CONSTRAINT producao_designacao_pedidos_retirados_v740_pkey PRIMARY KEY (designacao_id,pedido_pk),
 CONSTRAINT producao_designacao_pedidos_retirados_v740_designacao_id_fkey
  FOREIGN KEY (designacao_id) REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT,
 CONSTRAINT producao_designacao_pedidos_retirados_v740_motivo_check
  CHECK (length(btrim(motivo)) BETWEEN 1 AND 300)
);
CREATE TABLE bigmais_exp.producao_designacao_snapshot_v1 (
 designacao_id bigint NOT NULL,
 item_id bigint NOT NULL,
 capturado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 transacao_envio bigint NOT NULL DEFAULT txid_current(),
 versao smallint NOT NULL DEFAULT 1,
 procedencia text NOT NULL DEFAULT 'ENVIO',
 pedido_pk bigint NOT NULL,
 pedido_id text NOT NULL,
 loja_id text NOT NULL,
 quantidade numeric NOT NULL,
 unidade text NOT NULL,
 origem jsonb NOT NULL,
 CONSTRAINT producao_designacao_snapshot_v1_pkey PRIMARY KEY (designacao_id,item_id),
 CONSTRAINT producao_designacao_snapshot_v1_designacao_id_item_id_fkey
  FOREIGN KEY (designacao_id,item_id) REFERENCES bigmais_exp.producao_designacao_itens(designacao_id,item_id) ON DELETE RESTRICT,
 CONSTRAINT producao_designacao_snapshot_v1_origem_check CHECK (jsonb_typeof(origem)='object'),
 CONSTRAINT producao_designacao_snapshot_v1_procedencia_check CHECK (procedencia='ENVIO'),
 CONSTRAINT producao_designacao_snapshot_v1_quantidade_check CHECK (quantidade>0),
 CONSTRAINT producao_designacao_snapshot_v1_unidade_check CHECK (unidade IN ('KG','UN')),
 CONSTRAINT producao_designacao_snapshot_v1_versao_check CHECK (versao=1)
);
CREATE INDEX producao_designacao_snapshot_pedido_v1
 ON bigmais_exp.producao_designacao_snapshot_v1(pedido_pk,loja_id);
CREATE TABLE bigmais_exp.producao_reservas_complemento_v740 (
 chave uuid NOT NULL,
 designacao_origem bigint NOT NULL,
 item_id bigint NOT NULL,
 loja_id text NOT NULL,
 pedido_pk bigint NOT NULL,
 conferencia text NOT NULL,
 quantidade numeric NOT NULL,
 quantidade_atual numeric NOT NULL,
 quantidade_registrada numeric NOT NULL,
 unidade text NOT NULL,
 reservado_por uuid NOT NULL,
 reservado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 liberado_por uuid,
 liberado_em timestamptz,
 motivo_liberacao text,
 CONSTRAINT producao_reservas_complemento_v740_pkey PRIMARY KEY (chave),
 CONSTRAINT producao_reservas_complemento_v7_designacao_origem_item_id_fkey
  FOREIGN KEY (designacao_origem,item_id) REFERENCES bigmais_exp.producao_designacao_snapshot_v1(designacao_id,item_id) ON DELETE RESTRICT,
 CONSTRAINT producao_reservas_complemento_v740_check
  CHECK (quantidade=quantidade_atual-quantidade_registrada),
 CONSTRAINT producao_reservas_complemento_v740_check1
  CHECK (unidade<>'UN' OR (quantidade=trunc(quantidade) AND quantidade_atual=trunc(quantidade_atual) AND quantidade_registrada=trunc(quantidade_registrada))),
 CONSTRAINT producao_reservas_complemento_v740_check2
  CHECK ((liberado_em IS NULL AND liberado_por IS NULL AND motivo_liberacao IS NULL)
   OR (liberado_em IS NOT NULL AND liberado_por IS NOT NULL AND motivo_liberacao IS NOT NULL
       AND length(btrim(motivo_liberacao)) BETWEEN 1 AND 300)),
 CONSTRAINT producao_reservas_complemento_v740_conferencia_check
  CHECK (conferencia ~ '^[a-f0-9]{32}$'),
 CONSTRAINT producao_reservas_complemento_v740_quantidade_atual_check CHECK (quantidade_atual>0),
 CONSTRAINT producao_reservas_complemento_v740_quantidade_check CHECK (quantidade>0),
 CONSTRAINT producao_reservas_complemento_v740_quantidade_registrada_check CHECK (quantidade_registrada>=0),
 CONSTRAINT producao_reservas_complemento_v740_unidade_check CHECK (unidade IN ('KG','UN'))
);
CREATE UNIQUE INDEX producao_reserva_complemento_ativa_v740
 ON bigmais_exp.producao_reservas_complemento_v740(item_id) WHERE liberado_em IS NULL;
ALTER TABLE bigmais_exp.producao_acougue_config_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE bigmais_exp.producao_designacao_pedidos_retirados_v740 ENABLE ROW LEVEL SECURITY;
ALTER TABLE bigmais_exp.producao_designacao_snapshot_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE bigmais_exp.producao_reservas_complemento_v740 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bigmais_exp.producao_acougue_config_v1,
 bigmais_exp.producao_designacao_pedidos_retirados_v740,
 bigmais_exp.producao_designacao_snapshot_v1,
 bigmais_exp.producao_reservas_complemento_v740 FROM PUBLIC,anon,authenticated,service_role;
