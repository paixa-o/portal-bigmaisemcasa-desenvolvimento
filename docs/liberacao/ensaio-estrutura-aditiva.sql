-- RASCUNHO DE ENSAIO ISOLADO; NAO E MIGRACAO DE PRODUCAO.
-- Gerado do catalogo DEV em 2026-12-08. Apenas estrutura aditiva.
-- NAO executar em DEV ou producao. Nao contem dados, funcoes, views,
-- triggers, mudancas nas constraints existentes nem grants operacionais.
-- A transacao termina em ROLLBACK por projeto. Requer clone isolado
-- da estrutura oficial, incluindo auth.users e dependencias existentes.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '60s';

CREATE TABLE bigmais_exp."importacoes_pedidos" (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "criado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "iniciado_por" text,
  "hash_completo" text NOT NULL,
  "hash_rotas" text NOT NULL,
  "status" text DEFAULT 'PENDENTE'::text NOT NULL,
  "concluido_em" timestamp with time zone,
  "resumo" jsonb DEFAULT '{}'::jsonb NOT NULL
);
ALTER TABLE bigmais_exp."importacoes_pedidos" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp."importacoes_pedidos" FROM PUBLIC, anon, authenticated;

CREATE TABLE bigmais_exp."pedidos" (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "loja_id" text NOT NULL,
  "pedido_id" text NOT NULL,
  "pedido_erp" text,
  "data_pedido" date NOT NULL,
  "data_prevista" date,
  "status_origem" text NOT NULL,
  "modalidade" text,
  "rota" text,
  "turno" text,
  "hora_prevista_inicio" time without time zone,
  "hora_prevista_fim" time without time zone,
  "opcao_troca" text,
  "nota_fiscal" text,
  "data_nota_fiscal" date,
  "valor_original" numeric(14,2),
  "valor_origem" numeric(14,2),
  "taxa_origem" numeric(14,2),
  "desconto_promocao" numeric(14,2),
  "desconto_cupom" numeric(14,2),
  "desconto_total_produtos" numeric(14,2),
  "desconto_frete" numeric(14,2),
  "cashback" numeric(14,2),
  "criado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "ultima_importacao_id" bigint,
  "arquivo_id" bigint,
  "arquivado_em" timestamp with time zone
);
ALTER TABLE bigmais_exp."pedidos" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp."pedidos" FROM PUBLIC, anon, authenticated;

CREATE TABLE bigmais_exp."pedidos_arquivos" (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "criado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "drive_id" text NOT NULL,
  "sha256" text NOT NULL,
  "formato_versao" smallint DEFAULT 1 NOT NULL,
  "total_pedidos" integer NOT NULL,
  "total_itens" integer NOT NULL,
  "verificado_em" timestamp with time zone
);
ALTER TABLE bigmais_exp."pedidos_arquivos" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp."pedidos_arquivos" FROM PUBLIC, anon, authenticated;

CREATE TABLE bigmais_exp."pedidos_detalhes" (
  "pedido_pk" bigint NOT NULL,
  "nome_cliente" text,
  "forma_pagamento" text,
  "status_pagamento" text,
  "motivo_cancelamento" text
);
ALTER TABLE bigmais_exp."pedidos_detalhes" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp."pedidos_detalhes" FROM PUBLIC, anon, authenticated;

CREATE TABLE bigmais_exp."pedidos_historico" (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "pedido_pk" bigint NOT NULL,
  "importacao_id" bigint NOT NULL,
  "registrado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "tipo" text NOT NULL,
  "alteracoes" jsonb NOT NULL
);
ALTER TABLE bigmais_exp."pedidos_historico" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp."pedidos_historico" FROM PUBLIC, anon, authenticated;

CREATE TABLE bigmais_exp."pedidos_itens" (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "pedido_pk" bigint NOT NULL,
  "chave_item" text NOT NULL,
  "produto_id" text,
  "sku" text NOT NULL,
  "ean" text,
  "descricao" text NOT NULL,
  "departamento" text,
  "unidade" text NOT NULL,
  "qtd_original" numeric(14,3),
  "qtd_origem" numeric(14,3) NOT NULL,
  "preco_venda" numeric(14,4),
  "valor_original" numeric(14,2),
  "valor_origem" numeric(14,2),
  "desconto" numeric(14,2),
  "observacao" text,
  "item_incluido" boolean,
  "item_cortado" boolean,
  "motivo_corte" text,
  "item_ajustado" boolean,
  "motivo_ajuste" text,
  "categorias" text,
  "marca" text,
  "promocao" text,
  "promocao_vinculada" text,
  "atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE bigmais_exp."pedidos_itens" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp."pedidos_itens" FROM PUBLIC, anon, authenticated;

CREATE TABLE bigmais_exp."producao_designacao_itens" (
  "designacao_id" bigint NOT NULL,
  "item_id" bigint NOT NULL,
  "quantidade" numeric(14,3) NOT NULL,
  "unidade" text NOT NULL,
  "revisao_origem" text NOT NULL,
  "ativo" boolean DEFAULT true NOT NULL,
  "iniciado_em" timestamp with time zone,
  "iniciado_por" uuid,
  "concluido_em" timestamp with time zone,
  "concluido_por" uuid,
  "quantidade_separada" numeric(14,3),
  "motivo_divergencia" text,
  "sugestao_sku" text,
  "sugestao_ean" text,
  "sugestao_descricao" text,
  "revisao_execucao" integer DEFAULT 0 NOT NULL,
  "historico_correcoes" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "origem_superada" boolean DEFAULT false NOT NULL,
  "complemento_de" bigint,
  "saldo_anterior" numeric(14,3) DEFAULT 0 NOT NULL,
  "alvo_origem" numeric(14,3),
  "retirado_acumulado" numeric(14,3) DEFAULT 0 NOT NULL,
  "alvo_conferido" numeric(14,3),
  "revisao_conferida" text,
  "historico_retiradas" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "historico_conciliacoes" jsonb DEFAULT '[]'::jsonb NOT NULL
);
ALTER TABLE bigmais_exp."producao_designacao_itens" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp."producao_designacao_itens" FROM PUBLIC, anon, authenticated;

CREATE TABLE bigmais_exp."producao_designacoes" (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "chave_requisicao" uuid NOT NULL,
  "separador_auth_id" uuid NOT NULL,
  "criado_por" uuid NOT NULL,
  "loja_id" text NOT NULL,
  "rota_retirada" text NOT NULL,
  "departamento" text NOT NULL,
  "criado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "situacao" text DEFAULT 'RASCUNHO'::text NOT NULL,
  "finalizado_em" timestamp with time zone,
  "finalizado_por" uuid,
  "iniciado_coletor_em" timestamp with time zone
);
ALTER TABLE bigmais_exp."producao_designacoes" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp."producao_designacoes" FROM PUBLIC, anon, authenticated;

CREATE TABLE bigmais_exp."producao_habilitacoes_separador_v1" (
  "auth_id" uuid NOT NULL,
  "habilitado" boolean DEFAULT false NOT NULL,
  "alterado_por" uuid NOT NULL,
  "alterado_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "historico" jsonb DEFAULT '[]'::jsonb NOT NULL
);
ALTER TABLE bigmais_exp."producao_habilitacoes_separador_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp."producao_habilitacoes_separador_v1" FROM PUBLIC, anon, authenticated;

CREATE TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" (
  "usuario_id" text NOT NULL,
  "auth_id" uuid NOT NULL,
  "entregador_id" text NOT NULL,
  "confirmado_por" uuid NOT NULL,
  "confirmado_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" FROM PUBLIC, anon, authenticated;

ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_check" CHECK (((status <> 'CONCLUIDA'::text) OR (concluido_em IS NOT NULL)));
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_hash_completo_check" CHECK ((hash_completo ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_hash_rotas_check" CHECK ((hash_rotas ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_resumo_check" CHECK ((jsonb_typeof(resumo) = 'object'::text));
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_status_check" CHECK ((status = ANY (ARRAY['PENDENTE'::text, 'PROCESSANDO'::text, 'CONCLUIDA'::text, 'FALHA'::text])));
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_check" CHECK (((arquivo_id IS NULL) = (arquivado_em IS NULL)));
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_loja_id_pedido_id_key" UNIQUE (loja_id, pedido_id);
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_pedido_id_check" CHECK (((length(btrim(pedido_id)) > 0) AND (pedido_id = btrim(pedido_id))));
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_status_origem_check" CHECK ((length(btrim(status_origem)) > 0));
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_drive_id_check" CHECK ((length(btrim(drive_id)) > 0));
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_drive_id_key" UNIQUE (drive_id);
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_formato_versao_check" CHECK ((formato_versao > 0));
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_sha256_check" CHECK ((sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_total_itens_check" CHECK ((total_itens >= 0));
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_total_pedidos_check" CHECK ((total_pedidos > 0));
ALTER TABLE bigmais_exp."pedidos_detalhes" ADD CONSTRAINT "pedidos_detalhes_pkey" PRIMARY KEY (pedido_pk);
ALTER TABLE bigmais_exp."pedidos_historico" ADD CONSTRAINT "pedidos_historico_alteracoes_check" CHECK ((jsonb_typeof(alteracoes) = 'object'::text));
ALTER TABLE bigmais_exp."pedidos_historico" ADD CONSTRAINT "pedidos_historico_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_chave_item_check" CHECK ((length(btrim(chave_item)) > 0));
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_pedido_pk_chave_item_key" UNIQUE (pedido_pk, chave_item);
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_sku_check" CHECK ((length(btrim(sku)) > 0));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_complemento_coerente" CHECK ((((complemento_de IS NULL) AND (alvo_origem IS NULL) AND (saldo_anterior = (0)::numeric)) OR ((complemento_de IS NOT NULL) AND (alvo_origem IS NOT NULL) AND (complemento_de <> designacao_id) AND (alvo_origem = (saldo_anterior + quantidade)))));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_alvo_conferido_check" CHECK ((alvo_conferido >= (0)::numeric));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_alvo_origem_check" CHECK ((alvo_origem > (0)::numeric));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_check" CHECK (((jsonb_typeof(historico_correcoes) = 'array'::text) AND (jsonb_array_length(historico_correcoes) = revisao_execucao)));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_check1" CHECK (((retirado_acumulado >= (0)::numeric) AND (retirado_acumulado <= (saldo_anterior + COALESCE(quantidade_separada, (0)::numeric)))));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_historico_conciliacoes_check" CHECK ((jsonb_typeof(historico_conciliacoes) = 'array'::text));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_historico_retiradas_check" CHECK ((jsonb_typeof(historico_retiradas) = 'array'::text));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_pkey" PRIMARY KEY (designacao_id, item_id);
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_quantidade_check" CHECK ((quantidade > (0)::numeric));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_revisao_conferida_check" CHECK ((revisao_conferida ~ '^[0-9a-f]{32}$'::text));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_revisao_execucao_check" CHECK ((revisao_execucao >= 0));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_revisao_origem_check" CHECK ((revisao_origem ~ '^[0-9a-f]{32}$'::text));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_saldo_anterior_check" CHECK ((saldo_anterior >= (0)::numeric));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_unidade_check" CHECK ((unidade = ANY (ARRAY['UN'::text, 'KG'::text])));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_execucao_coerente" CHECK ((((iniciado_em IS NULL) = (iniciado_por IS NULL)) AND ((concluido_em IS NULL) = (concluido_por IS NULL)) AND ((concluido_em IS NULL) = (quantidade_separada IS NULL)) AND ((iniciado_em IS NULL) OR ativo) AND ((concluido_em IS NULL) OR ((iniciado_em IS NOT NULL) AND (concluido_em >= iniciado_em) AND (quantidade_separada >= (0)::numeric) AND ((unidade = 'KG'::text) OR (quantidade_separada <= quantidade)) AND ((unidade <> 'UN'::text) OR (quantidade_separada = trunc(quantidade_separada))))) AND ((motivo_divergencia IS NULL) OR ((concluido_em IS NOT NULL) AND ((length(btrim(motivo_divergencia)) >= 1) AND (length(btrim(motivo_divergencia)) <= 300))))));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_historico_superado" CHECK (((NOT origem_superada) OR (ativo AND (concluido_em IS NOT NULL))));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_retirada_auditada" CHECK ((((alvo_conferido IS NULL) AND (revisao_conferida IS NULL) AND (jsonb_array_length(historico_retiradas) = 0) AND (retirado_acumulado = (0)::numeric)) OR ((alvo_conferido IS NOT NULL) AND (revisao_conferida IS NOT NULL) AND (jsonb_array_length(historico_retiradas) > 0))));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_sugestao_coerente" CHECK ((((sugestao_sku IS NULL) AND (sugestao_ean IS NULL) AND (sugestao_descricao IS NULL)) OR ((sugestao_sku IS NOT NULL) AND (sugestao_descricao IS NOT NULL) AND (concluido_em IS NOT NULL) AND (quantidade_separada < quantidade))));
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_chave_requisicao_key" UNIQUE (chave_requisicao);
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_departamento_check" CHECK (((length(btrim(departamento)) >= 1) AND (length(btrim(departamento)) <= 120)));
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_id_loja_id_departamento_key" UNIQUE (id, loja_id, departamento);
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_rota_retirada_check" CHECK (((length(btrim(rota_retirada)) >= 1) AND (length(btrim(rota_retirada)) <= 120)));
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_situacao_check" CHECK ((situacao = ANY (ARRAY['RASCUNHO'::text, 'CANCELADA'::text])));
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_finalizacao_coerente" CHECK (((finalizado_em IS NULL) = (finalizado_por IS NULL)));
ALTER TABLE bigmais_exp."producao_habilitacoes_separador_v1" ADD CONSTRAINT "producao_habilitacoes_separador_v1_historico_check" CHECK ((jsonb_typeof(historico) = 'array'::text));
ALTER TABLE bigmais_exp."producao_habilitacoes_separador_v1" ADD CONSTRAINT "producao_habilitacoes_separador_v1_pkey" PRIMARY KEY (auth_id);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_auth_id_key" UNIQUE (auth_id);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_entregador_id_key" UNIQUE (entregador_id);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_pkey" PRIMARY KEY (usuario_id);
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_arquivo_id_fkey" FOREIGN KEY (arquivo_id) REFERENCES bigmais_exp.pedidos_arquivos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_ultima_importacao_id_fkey" FOREIGN KEY (ultima_importacao_id) REFERENCES bigmais_exp.importacoes_pedidos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos_detalhes" ADD CONSTRAINT "pedidos_detalhes_pedido_pk_fkey" FOREIGN KEY (pedido_pk) REFERENCES bigmais_exp.pedidos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos_historico" ADD CONSTRAINT "pedidos_historico_importacao_id_fkey" FOREIGN KEY (importacao_id) REFERENCES bigmais_exp.importacoes_pedidos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos_historico" ADD CONSTRAINT "pedidos_historico_pedido_pk_fkey" FOREIGN KEY (pedido_pk) REFERENCES bigmais_exp.pedidos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_pedido_pk_fkey" FOREIGN KEY (pedido_pk) REFERENCES bigmais_exp.pedidos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_produto_id_fkey" FOREIGN KEY (produto_id) REFERENCES bigmais_exp.produtos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_complemento_de_fkey" FOREIGN KEY (complemento_de) REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_designacao_id_fkey" FOREIGN KEY (designacao_id) REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_item_id_fkey" FOREIGN KEY (item_id) REFERENCES bigmais_exp.pedidos_itens(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_habilitacoes_separador_v1" ADD CONSTRAINT "producao_habilitacoes_separador_v1_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_entregador_id_fkey" FOREIGN KEY (entregador_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_usuario_id_fkey" FOREIGN KEY (usuario_id) REFERENCES bigmais_exp.usuarios_importados_dev89(usuario_id);

CREATE UNIQUE INDEX importacoes_pedidos_par_concluido_uq ON bigmais_exp.importacoes_pedidos USING btree (hash_completo, hash_rotas) WHERE (status = 'CONCLUIDA'::text);
CREATE INDEX pedidos_arquivo_idx ON bigmais_exp.pedidos USING btree (arquivo_id) WHERE (arquivo_id IS NOT NULL);
CREATE INDEX pedidos_loja_data_idx ON bigmais_exp.pedidos USING btree (loja_id, data_pedido);
CREATE INDEX pedidos_loja_prevista_idx ON bigmais_exp.pedidos USING btree (loja_id, data_prevista, status_origem);
CREATE INDEX pedidos_historico_pedido_idx ON bigmais_exp.pedidos_historico USING btree (pedido_pk, registrado_em);
CREATE INDEX pedidos_itens_produto_idx ON bigmais_exp.pedidos_itens USING btree (produto_id) WHERE (produto_id IS NOT NULL);
CREATE UNIQUE INDEX producao_um_complemento_por_origem_idx ON bigmais_exp.producao_designacao_itens USING btree (complemento_de, item_id) WHERE (complemento_de IS NOT NULL);
CREATE UNIQUE INDEX producao_um_item_ativo_idx ON bigmais_exp.producao_designacao_itens USING btree (item_id) WHERE (ativo AND (NOT origem_superada));

ALTER TABLE bigmais_exp.acessos_auth_exp ADD COLUMN tipo_acesso text GENERATED ALWAYS AS (
 CASE WHEN perfil = 'admin' THEN 'admin' WHEN cardinality(acoes) > 0 THEN 'operacional' ELSE 'individual' END
) STORED;

-- Verificacoes de catalogo antes do rollback; nenhum dado consultado.
SELECT count(*) AS tabelas_novas, count(*) FILTER (WHERE c.relrowsecurity) AS rls_habilitada
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='bigmais_exp' AND c.relkind='r' AND c.relname IN ('importacoes_pedidos','pedidos','pedidos_arquivos','pedidos_detalhes','pedidos_historico','pedidos_itens','producao_designacao_itens','producao_designacoes','producao_habilitacoes_separador_v1','usuarios_importados_reconhecidos_dev17');
ROLLBACK;
