-- BIGMAIS v7.0.0 — estrutura aditiva atualizada em 12/12/2026.
-- RASCUNHO DE ENSAIO LOCAL; NÃO É MIGRAÇÃO DE PRODUÇÃO.
-- Gerado somente de metadados PostgreSQL; sem dados de linhas, credenciais ou corpos de funções.
-- Inclui 29 tabelas, 273 colunas, 150 constraints não-trigger, 22 índices explícitos e 10 identidades.
-- Fora do escopo: 3 constraints compartilhadas divergentes, 2 constraints-trigger, outros triggers,
-- view, funções, grants funcionais, carga inicial e reconciliação de dados. Não ativa recursos.
-- Se expressões dependerem de funções novas, o compositor integral deve instalá-las antes da fase dependente.
-- Executar somente em clone descartável local chamado bigmais_ensaio, com confirmação de sessão.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '120s';
DO $guard$ BEGIN
  IF current_database() <> 'bigmais_ensaio' OR (inet_server_addr() IS NOT NULL AND inet_server_addr() NOT IN ('127.0.0.1'::inet,'::1'::inet)) OR current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' THEN RAISE EXCEPTION 'Somente clone local isolado'; END IF;
  IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='bigmais_exp' AND c.relkind IN ('r','p')) <> 28 OR EXISTS (SELECT 1 FROM pg_namespace WHERE nspname='bigmais_consulta_privada') THEN RAISE EXCEPTION 'Base estrutural incompatível'; END IF;
  IF to_regclass('bigmais_exp.acessos_auth_exp') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.acessos_auth_exp'; END IF;
  IF to_regclass('bigmais_exp.acessos_entregador_exp') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.acessos_entregador_exp'; END IF;
  IF to_regclass('bigmais_exp.ativacoes_funcionario50') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.ativacoes_funcionario50'; END IF;
  IF to_regclass('bigmais_exp.auditoria') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.auditoria'; END IF;
  IF to_regclass('bigmais_exp.catalogo_permissoes_exp') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.catalogo_permissoes_exp'; END IF;
  IF to_regclass('bigmais_exp.codigos_acesso') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.codigos_acesso'; END IF;
  IF to_regclass('bigmais_exp.competencias_entregas') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.competencias_entregas'; END IF;
  IF to_regclass('bigmais_exp.consulta_ficticia5_sessoes') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.consulta_ficticia5_sessoes'; END IF;
  IF to_regclass('bigmais_exp.consulta_ficticia5_tentativas') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.consulta_ficticia5_tentativas'; END IF;
  IF to_regclass('bigmais_exp.contas_teste_arquivadas_dev89') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.contas_teste_arquivadas_dev89'; END IF;
  IF to_regclass('bigmais_exp.entregadores') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.entregadores'; END IF;
  IF to_regclass('bigmais_exp.entregas_excluidas') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.entregas_excluidas'; END IF;
  IF to_regclass('bigmais_exp.importacao_solicitacoes_legado') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.importacao_solicitacoes_legado'; END IF;
  IF to_regclass('bigmais_exp.lancamentos_entregas') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.lancamentos_entregas'; END IF;
  IF to_regclass('bigmais_exp.limite_fila_reset_dev819') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.limite_fila_reset_dev819'; END IF;
  IF to_regclass('bigmais_exp.logins_exp') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.logins_exp'; END IF;
  IF to_regclass('bigmais_exp.lojas') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.lojas'; END IF;
  IF to_regclass('bigmais_exp.modelos_perfil_exp') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.modelos_perfil_exp'; END IF;
  IF to_regclass('bigmais_exp.pereciveis_acougue') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.pereciveis_acougue'; END IF;
  IF to_regclass('bigmais_exp.perfil_aplicado_dev7') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.perfil_aplicado_dev7'; END IF;
  IF to_regclass('bigmais_exp.perfis') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.perfis'; END IF;
  IF to_regclass('bigmais_exp.produtos') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.produtos'; END IF;
  IF to_regclass('bigmais_exp.recuperacoes_senha_dev818') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.recuperacoes_senha_dev818'; END IF;
  IF to_regclass('bigmais_exp.sessoes') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.sessoes'; END IF;
  IF to_regclass('bigmais_exp.solicitacoes') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.solicitacoes'; END IF;
  IF to_regclass('bigmais_exp.solicitacoes_reset_senha') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.solicitacoes_reset_senha'; END IF;
  IF to_regclass('bigmais_exp.usuarios') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.usuarios'; END IF;
  IF to_regclass('bigmais_exp.usuarios_importados_dev89') IS NULL THEN RAISE EXCEPTION 'Tabela-base ausente: %', 'bigmais_exp.usuarios_importados_dev89'; END IF;
END $guard$;

CREATE SCHEMA bigmais_consulta_privada;
REVOKE ALL ON SCHEMA bigmais_consulta_privada FROM PUBLIC, anon, authenticated, service_role;

-- Fase 1: tabelas e colunas.
CREATE TABLE "bigmais_consulta_privada"."eventos_solicitacao" (
  "evento_id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "bigmais_consulta_privada"."eventos_solicitacao_evento_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
  "protocolo" text NOT NULL,
  "registro_id" text NOT NULL,
  "protocolo_anterior" text,
  "ocorrido_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "acao" text NOT NULL,
  "estado_anterior" text,
  "estado" text,
  "campos" text[] DEFAULT '{}'::text[] NOT NULL,
  "ator" uuid
);
ALTER TABLE "bigmais_consulta_privada"."eventos_solicitacao" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_consulta_privada"."eventos_solicitacao" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_consulta_privada"."limites" (
  "chave" text NOT NULL,
  "minuto" timestamp with time zone NOT NULL,
  "tentativas" integer NOT NULL
);
ALTER TABLE "bigmais_consulta_privada"."limites" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_consulta_privada"."limites" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_consulta_privada"."protocolos" (
  "protocolo" text NOT NULL,
  "codigo" text NOT NULL,
  "identidade" text NOT NULL,
  "expira_em" timestamp with time zone NOT NULL
);
ALTER TABLE "bigmais_consulta_privada"."protocolos" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_consulta_privada"."protocolos" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."agenda_alteracoes_v1" (
  "id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "bigmais_exp"."agenda_alteracoes_v1_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
  "registro_id" uuid NOT NULL,
  "escopo" text NOT NULL,
  "acao" text NOT NULL,
  "data_ref" date NOT NULL,
  "titulo" text,
  "hora_inicio" time without time zone,
  "hora_fim" time without time zone,
  "criado_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "criado_por" uuid NOT NULL
);
ALTER TABLE "bigmais_exp"."agenda_alteracoes_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."agenda_alteracoes_v1" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."cargos_funcionais" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "nome" text NOT NULL,
  "descricao" text DEFAULT ''::text NOT NULL,
  "revisao" uuid DEFAULT gen_random_uuid() NOT NULL,
  "criado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "ativo" boolean DEFAULT true NOT NULL
);
ALTER TABLE "bigmais_exp"."cargos_funcionais" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."cargos_funcionais" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."cargos_funcionais_alias" (
  "nome_chave" text NOT NULL,
  "cargo_id" uuid NOT NULL
);
ALTER TABLE "bigmais_exp"."cargos_funcionais_alias" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."cargos_funcionais_alias" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."cargos_funcionais_historico" (
  "id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "bigmais_exp"."cargos_funcionais_historico_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
  "cargo_id" uuid NOT NULL,
  "data_hora" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "ator" uuid,
  "acao" text NOT NULL,
  "nome" text NOT NULL,
  "descricao" text NOT NULL,
  "ativo" boolean NOT NULL
);
ALTER TABLE "bigmais_exp"."cargos_funcionais_historico" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."cargos_funcionais_historico" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."colaboradores_jornadas" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "pessoa_id" text NOT NULL,
  "vigencia_inicio" date NOT NULL,
  "vigencia_fim" date,
  "dia_semana" smallint NOT NULL,
  "entrada" time without time zone NOT NULL,
  "almoco_inicio" time without time zone,
  "almoco_fim" time without time zone,
  "saida" time without time zone NOT NULL,
  "criado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "criado_por" uuid NOT NULL,
  "loja_id" text NOT NULL,
  "ciclo_vinculo" timestamp with time zone NOT NULL
);
ALTER TABLE "bigmais_exp"."colaboradores_jornadas" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."colaboradores_jornadas" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."colaboradores_registros" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "pessoa_id" text NOT NULL,
  "tipo" text NOT NULL,
  "data_inicio" date NOT NULL,
  "data_fim" date,
  "observacao" text DEFAULT ''::text NOT NULL,
  "criado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "criado_por" uuid NOT NULL,
  "loja_id" text NOT NULL,
  "ciclo_vinculo" timestamp with time zone NOT NULL,
  "titulo" text,
  "hora_inicio" time without time zone,
  "hora_fim" time without time zone,
  "compartilhar_agenda" boolean DEFAULT false NOT NULL,
  "frequencia" text DEFAULT 'unica'::text NOT NULL,
  "repetir_ate" date,
  "agenda_revisao" uuid DEFAULT gen_random_uuid() NOT NULL,
  "alterado_em" timestamp with time zone,
  "excluido_em" timestamp with time zone,
  "excluido_por" uuid
);
ALTER TABLE "bigmais_exp"."colaboradores_registros" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."colaboradores_registros" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."colaboradores_registros_historico_v1" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "registro_id" uuid NOT NULL,
  "acao" text NOT NULL,
  "anterior" jsonb NOT NULL,
  "criado_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "criado_por" uuid NOT NULL
);
ALTER TABLE "bigmais_exp"."colaboradores_registros_historico_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."colaboradores_registros_historico_v1" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."colaboradores_vinculos" (
  "pessoa_id" text NOT NULL,
  "loja_id" text NOT NULL,
  "inicio_vinculo" date NOT NULL,
  "fim_vinculo" date,
  "criado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "criado_por" uuid NOT NULL
);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."colaboradores_vinculos" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."colaboradores_vinculos_historico" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "pessoa_id" text NOT NULL,
  "loja_id" text NOT NULL,
  "inicio" date NOT NULL,
  "fim" date NOT NULL,
  "criado_em" timestamp with time zone NOT NULL,
  "criado_por" uuid NOT NULL,
  "encerrado_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "encerrado_por" uuid NOT NULL
);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos_historico" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."colaboradores_vinculos_historico" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."competencias_entregas_historico_v1" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "mes" date NOT NULL,
  "loja" text,
  "acao" text NOT NULL,
  "ocorrido_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "ator" text NOT NULL,
  "justificativa" text,
  "snapshot" jsonb NOT NULL
);
ALTER TABLE "bigmais_exp"."competencias_entregas_historico_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."competencias_entregas_historico_v1" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."competencias_entregas_lojas_v1" (
  "mes" date NOT NULL,
  "loja_id" text NOT NULL,
  "loja" text NOT NULL,
  "fechado_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "fechado_por" text NOT NULL,
  "total_lancamentos" bigint NOT NULL,
  "total_comissao" numeric(22,2) NOT NULL,
  "revisao" text NOT NULL
);
ALTER TABLE "bigmais_exp"."competencias_entregas_lojas_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."competencias_entregas_lojas_v1" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."importacoes_pedidos" (
  "id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "bigmais_exp"."importacoes_pedidos_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
  "criado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "iniciado_por" text,
  "hash_completo" text NOT NULL,
  "hash_rotas" text NOT NULL,
  "status" text DEFAULT 'PENDENTE'::text NOT NULL,
  "concluido_em" timestamp with time zone,
  "resumo" jsonb DEFAULT '{}'::jsonb NOT NULL
);
ALTER TABLE "bigmais_exp"."importacoes_pedidos" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."importacoes_pedidos" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."pedidos" (
  "id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "bigmais_exp"."pedidos_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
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
ALTER TABLE "bigmais_exp"."pedidos" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."pedidos" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."pedidos_arquivos" (
  "id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "bigmais_exp"."pedidos_arquivos_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
  "criado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "drive_id" text NOT NULL,
  "sha256" text NOT NULL,
  "formato_versao" smallint DEFAULT 1 NOT NULL,
  "total_pedidos" integer NOT NULL,
  "total_itens" integer NOT NULL,
  "verificado_em" timestamp with time zone
);
ALTER TABLE "bigmais_exp"."pedidos_arquivos" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."pedidos_arquivos" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."pedidos_detalhes" (
  "pedido_pk" bigint NOT NULL,
  "nome_cliente" text,
  "forma_pagamento" text,
  "status_pagamento" text,
  "motivo_cancelamento" text
);
ALTER TABLE "bigmais_exp"."pedidos_detalhes" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."pedidos_detalhes" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."pedidos_historico" (
  "id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "bigmais_exp"."pedidos_historico_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
  "pedido_pk" bigint NOT NULL,
  "importacao_id" bigint NOT NULL,
  "registrado_em" timestamp with time zone DEFAULT now() NOT NULL,
  "tipo" text NOT NULL,
  "alteracoes" jsonb NOT NULL
);
ALTER TABLE "bigmais_exp"."pedidos_historico" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."pedidos_historico" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."pedidos_itens" (
  "id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "bigmais_exp"."pedidos_itens_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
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
ALTER TABLE "bigmais_exp"."pedidos_itens" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."pedidos_itens" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."producao_coletores_monitor_v1" (
  "sessao_id" uuid NOT NULL,
  "equipamento" uuid NOT NULL,
  "revisao" integer NOT NULL,
  "pendentes" integer,
  "ultima_comunicacao" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "ultima_falha" timestamp with time zone
);
ALTER TABLE "bigmais_exp"."producao_coletores_monitor_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."producao_coletores_monitor_v1" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."producao_designacao_itens" (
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
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."producao_designacao_itens" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."producao_designacoes" (
  "id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "bigmais_exp"."producao_designacoes_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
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
ALTER TABLE "bigmais_exp"."producao_designacoes" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."producao_designacoes" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."producao_designacoes_grupos_v1" (
  "designacao_id" bigint NOT NULL,
  "grupo" jsonb NOT NULL
);
ALTER TABLE "bigmais_exp"."producao_designacoes_grupos_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."producao_designacoes_grupos_v1" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."producao_grupos_historico_v1" (
  "id" bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME "bigmais_exp"."producao_grupos_historico_v1_id_seq" START WITH 1 INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 CACHE 1 NO CYCLE) NOT NULL,
  "grupo_id" uuid NOT NULL,
  "autor" uuid NOT NULL,
  "ocorrido_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "antes" jsonb,
  "depois" jsonb NOT NULL
);
ALTER TABLE "bigmais_exp"."producao_grupos_historico_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."producao_grupos_historico_v1" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."producao_grupos_produtos_v1" (
  "grupo_id" uuid NOT NULL,
  "loja_id" text NOT NULL,
  "departamento" text NOT NULL,
  "sku" text NOT NULL
);
ALTER TABLE "bigmais_exp"."producao_grupos_produtos_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."producao_grupos_produtos_v1" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."producao_grupos_separacao_v1" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "loja_id" text NOT NULL,
  "departamento" text NOT NULL,
  "nome" text NOT NULL,
  "ativo" boolean DEFAULT true NOT NULL,
  "revisao" bigint DEFAULT 1 NOT NULL,
  "atualizado_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "atualizado_por" uuid NOT NULL
);
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."producao_grupos_separacao_v1" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."producao_habilitacoes_separador_v1" (
  "auth_id" uuid NOT NULL,
  "habilitado" boolean DEFAULT false NOT NULL,
  "alterado_por" uuid NOT NULL,
  "alterado_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  "historico" jsonb DEFAULT '[]'::jsonb NOT NULL
);
ALTER TABLE "bigmais_exp"."producao_habilitacoes_separador_v1" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."producao_habilitacoes_separador_v1" FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" (
  "usuario_id" text NOT NULL,
  "auth_id" uuid NOT NULL,
  "entregador_id" text NOT NULL,
  "confirmado_por" uuid NOT NULL,
  "confirmado_em" timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);
ALTER TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE "bigmais_exp"."acessos_auth_exp" ADD COLUMN "tipo_acesso" text GENERATED ALWAYS AS (
CASE
    WHEN (perfil = 'admin'::text) THEN 'admin'::text
    WHEN (cardinality(acoes) > 0) THEN 'operacional'::text
    ELSE 'individual'::text
END) STORED;
ALTER TABLE "bigmais_exp"."catalogo_permissoes_exp" ADD COLUMN "dependencias" text[] DEFAULT '{}'::text[] NOT NULL;
ALTER TABLE "bigmais_exp"."catalogo_permissoes_exp" ADD COLUMN "sensivel" boolean DEFAULT false NOT NULL;
ALTER TABLE "bigmais_exp"."entregadores" ADD COLUMN "cargo_id" uuid;

-- Fase 2: constraints locais antes das chaves estrangeiras. Gatilhos ficam no compositor integral.
ALTER TABLE "bigmais_consulta_privada"."eventos_solicitacao" ADD CONSTRAINT "eventos_solicitacao_acao_check" CHECK ((acao = ANY (ARRAY['abertura'::text, 'importacao'::text, 'alteracao'::text, 'exclusao'::text])));
ALTER TABLE "bigmais_consulta_privada"."eventos_solicitacao" ADD CONSTRAINT "eventos_solicitacao_pkey" PRIMARY KEY (evento_id);
ALTER TABLE "bigmais_consulta_privada"."limites" ADD CONSTRAINT "limites_pkey" PRIMARY KEY (chave);
ALTER TABLE "bigmais_consulta_privada"."protocolos" ADD CONSTRAINT "protocolos_codigo_check" CHECK ((codigo ~ '^[0-9a-f]{32}$'::text));
ALTER TABLE "bigmais_consulta_privada"."protocolos" ADD CONSTRAINT "protocolos_codigo_key" UNIQUE (codigo);
ALTER TABLE "bigmais_consulta_privada"."protocolos" ADD CONSTRAINT "protocolos_pkey" PRIMARY KEY (protocolo);
ALTER TABLE "bigmais_exp"."agenda_alteracoes_v1" ADD CONSTRAINT "agenda_alteracoes_v1_acao_check" CHECK ((acao = ANY (ARRAY['editar'::text, 'cancelar'::text])));
ALTER TABLE "bigmais_exp"."agenda_alteracoes_v1" ADD CONSTRAINT "agenda_alteracoes_v1_check" CHECK ((((acao = 'cancelar'::text) AND (titulo IS NULL) AND (hora_inicio IS NULL) AND (hora_fim IS NULL)) OR ((acao = 'editar'::text) AND (titulo IS NOT NULL) AND ((length(titulo) >= 1) AND (length(titulo) <= 120)) AND ((hora_inicio IS NULL) = (hora_fim IS NULL)))));
ALTER TABLE "bigmais_exp"."agenda_alteracoes_v1" ADD CONSTRAINT "agenda_alteracoes_v1_escopo_check" CHECK ((escopo = ANY (ARRAY['ocorrencia'::text, 'serie'::text])));
ALTER TABLE "bigmais_exp"."agenda_alteracoes_v1" ADD CONSTRAINT "agenda_alteracoes_v1_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."cargos_funcionais" ADD CONSTRAINT "cargos_funcionais_descricao_check" CHECK ((char_length(descricao) <= 2000));
ALTER TABLE "bigmais_exp"."cargos_funcionais" ADD CONSTRAINT "cargos_funcionais_nome_check" CHECK (((nome = btrim(nome)) AND ((char_length(nome) >= 1) AND (char_length(nome) <= 120))));
ALTER TABLE "bigmais_exp"."cargos_funcionais" ADD CONSTRAINT "cargos_funcionais_nome_key" UNIQUE (nome);
ALTER TABLE "bigmais_exp"."cargos_funcionais" ADD CONSTRAINT "cargos_funcionais_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."cargos_funcionais_alias" ADD CONSTRAINT "cargos_funcionais_alias_pkey" PRIMARY KEY (nome_chave);
ALTER TABLE "bigmais_exp"."cargos_funcionais_historico" ADD CONSTRAINT "cargos_funcionais_historico_acao_check" CHECK ((acao = ANY (ARRAY['base'::text, 'criacao'::text, 'edicao'::text, 'inativacao'::text, 'reativacao'::text])));
ALTER TABLE "bigmais_exp"."cargos_funcionais_historico" ADD CONSTRAINT "cargos_funcionais_historico_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_check" CHECK (((vigencia_fim IS NULL) OR (vigencia_fim >= vigencia_inicio)));
ALTER TABLE "bigmais_exp"."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_check1" CHECK ((entrada < saida));
ALTER TABLE "bigmais_exp"."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_check2" CHECK ((((almoco_inicio IS NULL) AND (almoco_fim IS NULL)) OR ((almoco_inicio IS NOT NULL) AND (almoco_fim IS NOT NULL) AND (entrada <= almoco_inicio) AND (almoco_inicio < almoco_fim) AND (almoco_fim <= saida))));
ALTER TABLE "bigmais_exp"."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_dia_semana_check" CHECK (((dia_semana >= 1) AND (dia_semana <= 7)));
ALTER TABLE "bigmais_exp"."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_pessoa_id_ciclo_vinculo_dia_semana_v_key" UNIQUE (pessoa_id, ciclo_vinculo, dia_semana, vigencia_inicio);
ALTER TABLE "bigmais_exp"."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_agenda_check" CHECK (((frequencia = ANY (ARRAY['unica'::text, 'diaria'::text, 'semanal'::text, 'quinzenal'::text, 'mensal'::text, 'anual'::text])) AND ((compartilhar_agenda = false) OR (tipo = ANY (ARRAY['reuniao'::text, 'alinhamento'::text, 'treinamento'::text, 'reconhecimento'::text, 'compromisso'::text, 'demanda'::text]))) AND ((frequencia = 'unica'::text) OR compartilhar_agenda) AND ((repetir_ate IS NULL) OR ((frequencia <> 'unica'::text) AND (repetir_ate >= data_inicio))) AND (((hora_inicio IS NULL) AND (hora_fim IS NULL)) OR ((hora_inicio IS NOT NULL) AND (hora_fim IS NOT NULL) AND ((COALESCE(data_fim, data_inicio) > data_inicio) OR (hora_fim > hora_inicio))))));
ALTER TABLE "bigmais_exp"."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_check" CHECK (((data_fim IS NULL) OR (data_fim >= data_inicio)));
ALTER TABLE "bigmais_exp"."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_datas_agenda_v1" CHECK (((NOT compartilhar_agenda) OR (((data_inicio >= '0001-01-01'::date) AND (data_inicio <= '9999-12-31'::date)) AND ((COALESCE(data_fim, data_inicio) >= data_inicio) AND (COALESCE(data_fim, data_inicio) <= '9999-12-31'::date)) AND ((repetir_ate IS NULL) OR (repetir_ate <= '9999-12-31'::date)) AND ((frequencia = 'unica'::text) OR ((COALESCE(data_fim, data_inicio) - data_inicio) <= 366)))));
ALTER TABLE "bigmais_exp"."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_observacao_check" CHECK ((length(observacao) <= 2000));
ALTER TABLE "bigmais_exp"."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_tipo_check" CHECK ((tipo = ANY (ARRAY['falta_justificada'::text, 'falta_injustificada'::text, 'atraso'::text, 'advertencia_verbal'::text, 'advertencia_escrita'::text, 'atestado'::text, 'suspensao'::text, 'ferias'::text, 'folga'::text, 'outro'::text, 'reuniao'::text, 'alinhamento'::text, 'treinamento'::text, 'feedback'::text, 'reconhecimento'::text, 'compromisso'::text, 'demanda'::text, 'acompanhamento'::text])));
ALTER TABLE "bigmais_exp"."colaboradores_registros_historico_v1" ADD CONSTRAINT "colaboradores_registros_historico_v1_acao_check" CHECK ((acao = ANY (ARRAY['editar'::text, 'excluir'::text])));
ALTER TABLE "bigmais_exp"."colaboradores_registros_historico_v1" ADD CONSTRAINT "colaboradores_registros_historico_v1_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos" ADD CONSTRAINT "colaboradores_vinculos_check" CHECK (((fim_vinculo IS NULL) OR (fim_vinculo >= inicio_vinculo)));
ALTER TABLE "bigmais_exp"."colaboradores_vinculos" ADD CONSTRAINT "colaboradores_vinculos_pkey" PRIMARY KEY (pessoa_id);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos_historico" ADD CONSTRAINT "colaboradores_vinculos_historico_check" CHECK ((fim >= inicio));
ALTER TABLE "bigmais_exp"."colaboradores_vinculos_historico" ADD CONSTRAINT "colaboradores_vinculos_historico_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."competencias_entregas_historico_v1" ADD CONSTRAINT "competencias_entregas_historico_v1_acao_check" CHECK ((acao = ANY (ARRAY['fechar'::text, 'reabrir'::text])));
ALTER TABLE "bigmais_exp"."competencias_entregas_historico_v1" ADD CONSTRAINT "competencias_entregas_historico_v1_check" CHECK (((acao = 'fechar'::text) OR ((justificativa IS NOT NULL) AND ((char_length(btrim(justificativa)) >= 10) AND (char_length(btrim(justificativa)) <= 500)))));
ALTER TABLE "bigmais_exp"."competencias_entregas_historico_v1" ADD CONSTRAINT "competencias_entregas_historico_v1_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_mes_check" CHECK ((((mes >= '2000-01-01'::date) AND (mes <= '2100-12-01'::date)) AND (EXTRACT(day FROM mes) = (1)::numeric)));
ALTER TABLE "bigmais_exp"."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_pkey" PRIMARY KEY (mes, loja_id);
ALTER TABLE "bigmais_exp"."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_revisao_check" CHECK ((revisao ~ '^[a-f0-9]{32}$'::text));
ALTER TABLE "bigmais_exp"."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_total_comissao_check" CHECK ((total_comissao > (0)::numeric));
ALTER TABLE "bigmais_exp"."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_total_lancamentos_check" CHECK ((total_lancamentos > 0));
ALTER TABLE "bigmais_exp"."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_check" CHECK (((status <> 'CONCLUIDA'::text) OR (concluido_em IS NOT NULL)));
ALTER TABLE "bigmais_exp"."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_hash_completo_check" CHECK ((hash_completo ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE "bigmais_exp"."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_hash_rotas_check" CHECK ((hash_rotas ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE "bigmais_exp"."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_resumo_check" CHECK ((jsonb_typeof(resumo) = 'object'::text));
ALTER TABLE "bigmais_exp"."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_status_check" CHECK ((status = ANY (ARRAY['PENDENTE'::text, 'PROCESSANDO'::text, 'CONCLUIDA'::text, 'FALHA'::text])));
ALTER TABLE "bigmais_exp"."pedidos" ADD CONSTRAINT "pedidos_check" CHECK (((arquivo_id IS NULL) = (arquivado_em IS NULL)));
ALTER TABLE "bigmais_exp"."pedidos" ADD CONSTRAINT "pedidos_loja_id_pedido_id_key" UNIQUE (loja_id, pedido_id);
ALTER TABLE "bigmais_exp"."pedidos" ADD CONSTRAINT "pedidos_pedido_id_check" CHECK (((length(btrim(pedido_id)) > 0) AND (pedido_id = btrim(pedido_id))));
ALTER TABLE "bigmais_exp"."pedidos" ADD CONSTRAINT "pedidos_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."pedidos" ADD CONSTRAINT "pedidos_status_origem_check" CHECK ((length(btrim(status_origem)) > 0));
ALTER TABLE "bigmais_exp"."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_drive_id_check" CHECK ((length(btrim(drive_id)) > 0));
ALTER TABLE "bigmais_exp"."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_drive_id_key" UNIQUE (drive_id);
ALTER TABLE "bigmais_exp"."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_formato_versao_check" CHECK ((formato_versao > 0));
ALTER TABLE "bigmais_exp"."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_sha256_check" CHECK ((sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE "bigmais_exp"."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_total_itens_check" CHECK ((total_itens >= 0));
ALTER TABLE "bigmais_exp"."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_total_pedidos_check" CHECK ((total_pedidos > 0));
ALTER TABLE "bigmais_exp"."pedidos_detalhes" ADD CONSTRAINT "pedidos_detalhes_pkey" PRIMARY KEY (pedido_pk);
ALTER TABLE "bigmais_exp"."pedidos_historico" ADD CONSTRAINT "pedidos_historico_alteracoes_check" CHECK ((jsonb_typeof(alteracoes) = 'object'::text));
ALTER TABLE "bigmais_exp"."pedidos_historico" ADD CONSTRAINT "pedidos_historico_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."pedidos_itens" ADD CONSTRAINT "pedidos_itens_chave_item_check" CHECK ((length(btrim(chave_item)) > 0));
ALTER TABLE "bigmais_exp"."pedidos_itens" ADD CONSTRAINT "pedidos_itens_pedido_pk_chave_item_key" UNIQUE (pedido_pk, chave_item);
ALTER TABLE "bigmais_exp"."pedidos_itens" ADD CONSTRAINT "pedidos_itens_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."pedidos_itens" ADD CONSTRAINT "pedidos_itens_sku_check" CHECK ((length(btrim(sku)) > 0));
ALTER TABLE "bigmais_exp"."producao_coletores_monitor_v1" ADD CONSTRAINT "producao_coletores_monitor_v1_pendentes_check" CHECK (((pendentes >= 0) AND (pendentes <= 2000)));
ALTER TABLE "bigmais_exp"."producao_coletores_monitor_v1" ADD CONSTRAINT "producao_coletores_monitor_v1_pkey" PRIMARY KEY (sessao_id);
ALTER TABLE "bigmais_exp"."producao_coletores_monitor_v1" ADD CONSTRAINT "producao_coletores_monitor_v1_revisao_check" CHECK (((revisao >= 39) AND (revisao <= 9999)));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_complemento_coerente" CHECK ((((complemento_de IS NULL) AND (alvo_origem IS NULL) AND (saldo_anterior = (0)::numeric)) OR ((complemento_de IS NOT NULL) AND (alvo_origem IS NOT NULL) AND (complemento_de <> designacao_id) AND (alvo_origem = (saldo_anterior + quantidade)))));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_alvo_conferido_check" CHECK ((alvo_conferido >= (0)::numeric));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_alvo_origem_check" CHECK ((alvo_origem > (0)::numeric));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_check" CHECK (((jsonb_typeof(historico_correcoes) = 'array'::text) AND (jsonb_array_length(historico_correcoes) = revisao_execucao)));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_check1" CHECK (((retirado_acumulado >= (0)::numeric) AND (retirado_acumulado <= (saldo_anterior + COALESCE(quantidade_separada, (0)::numeric)))));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_historico_conciliacoes_check" CHECK ((jsonb_typeof(historico_conciliacoes) = 'array'::text));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_historico_retiradas_check" CHECK ((jsonb_typeof(historico_retiradas) = 'array'::text));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_pkey" PRIMARY KEY (designacao_id, item_id);
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_quantidade_check" CHECK ((quantidade > (0)::numeric));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_revisao_conferida_check" CHECK ((revisao_conferida ~ '^[0-9a-f]{32}$'::text));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_revisao_execucao_check" CHECK ((revisao_execucao >= 0));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_revisao_origem_check" CHECK ((revisao_origem ~ '^[0-9a-f]{32}$'::text));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_saldo_anterior_check" CHECK ((saldo_anterior >= (0)::numeric));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_unidade_check" CHECK ((unidade = ANY (ARRAY['UN'::text, 'KG'::text])));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_execucao_coerente" CHECK ((((iniciado_em IS NULL) = (iniciado_por IS NULL)) AND ((concluido_em IS NULL) = (concluido_por IS NULL)) AND ((concluido_em IS NULL) = (quantidade_separada IS NULL)) AND ((iniciado_em IS NULL) OR ativo) AND ((concluido_em IS NULL) OR ((iniciado_em IS NOT NULL) AND (concluido_em >= iniciado_em) AND (quantidade_separada >= (0)::numeric) AND ((unidade = 'KG'::text) OR (quantidade_separada <= quantidade)) AND ((unidade <> 'UN'::text) OR (quantidade_separada = trunc(quantidade_separada))))) AND ((motivo_divergencia IS NULL) OR ((concluido_em IS NOT NULL) AND ((length(btrim(motivo_divergencia)) >= 1) AND (length(btrim(motivo_divergencia)) <= 300))))));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_historico_superado" CHECK (((NOT origem_superada) OR (ativo AND (concluido_em IS NOT NULL))));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_retirada_auditada" CHECK ((((alvo_conferido IS NULL) AND (revisao_conferida IS NULL) AND (jsonb_array_length(historico_retiradas) = 0) AND (retirado_acumulado = (0)::numeric)) OR ((alvo_conferido IS NOT NULL) AND (revisao_conferida IS NOT NULL) AND (jsonb_array_length(historico_retiradas) > 0))));
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_sugestao_coerente" CHECK ((((sugestao_sku IS NULL) AND (sugestao_ean IS NULL) AND (sugestao_descricao IS NULL)) OR ((sugestao_sku IS NOT NULL) AND (sugestao_descricao IS NOT NULL) AND (concluido_em IS NOT NULL) AND (quantidade_separada < quantidade))));
ALTER TABLE "bigmais_exp"."producao_designacoes" ADD CONSTRAINT "producao_designacoes_chave_requisicao_key" UNIQUE (chave_requisicao);
ALTER TABLE "bigmais_exp"."producao_designacoes" ADD CONSTRAINT "producao_designacoes_departamento_check" CHECK (((length(btrim(departamento)) >= 1) AND (length(btrim(departamento)) <= 120)));
ALTER TABLE "bigmais_exp"."producao_designacoes" ADD CONSTRAINT "producao_designacoes_id_loja_id_departamento_key" UNIQUE (id, loja_id, departamento);
ALTER TABLE "bigmais_exp"."producao_designacoes" ADD CONSTRAINT "producao_designacoes_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."producao_designacoes" ADD CONSTRAINT "producao_designacoes_rota_retirada_check" CHECK (((length(btrim(rota_retirada)) >= 1) AND (length(btrim(rota_retirada)) <= 120)));
ALTER TABLE "bigmais_exp"."producao_designacoes" ADD CONSTRAINT "producao_designacoes_situacao_check" CHECK ((situacao = ANY (ARRAY['RASCUNHO'::text, 'CANCELADA'::text])));
ALTER TABLE "bigmais_exp"."producao_designacoes" ADD CONSTRAINT "producao_finalizacao_coerente" CHECK (((finalizado_em IS NULL) = (finalizado_por IS NULL)));
ALTER TABLE "bigmais_exp"."producao_designacoes_grupos_v1" ADD CONSTRAINT "producao_designacoes_grupos_v1_grupo_check" CHECK (((jsonb_typeof(grupo) = 'object'::text) AND (grupo ? 'chave'::text) AND (grupo ? 'nome'::text) AND (grupo ? 'revisao'::text)));
ALTER TABLE "bigmais_exp"."producao_designacoes_grupos_v1" ADD CONSTRAINT "producao_designacoes_grupos_v1_pkey" PRIMARY KEY (designacao_id);
ALTER TABLE "bigmais_exp"."producao_grupos_historico_v1" ADD CONSTRAINT "producao_grupos_historico_v1_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."producao_grupos_produtos_v1" ADD CONSTRAINT "producao_grupos_produtos_v1_pkey" PRIMARY KEY (loja_id, departamento, sku);
ALTER TABLE "bigmais_exp"."producao_grupos_produtos_v1" ADD CONSTRAINT "producao_grupos_produtos_v1_sku_check" CHECK ((((char_length(btrim(sku)) >= 1) AND (char_length(btrim(sku)) <= 32)) AND (sku = btrim(sku))));
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_departamento_check" CHECK (((char_length(btrim(departamento)) >= 1) AND (char_length(btrim(departamento)) <= 120)));
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_id_loja_id_departamento_key" UNIQUE (id, loja_id, departamento);
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_loja_id_departamento_nome_key" UNIQUE (loja_id, departamento, nome);
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_nome_check" CHECK ((((char_length(btrim(nome)) >= 1) AND (char_length(btrim(nome)) <= 80)) AND (lower(btrim(nome)) <> ALL (ARRAY['geral'::text, 'designação anterior'::text]))));
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_pkey" PRIMARY KEY (id);
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_revisao_check" CHECK ((revisao > 0));
ALTER TABLE "bigmais_exp"."producao_habilitacoes_separador_v1" ADD CONSTRAINT "producao_habilitacoes_separador_v1_historico_check" CHECK ((jsonb_typeof(historico) = 'array'::text));
ALTER TABLE "bigmais_exp"."producao_habilitacoes_separador_v1" ADD CONSTRAINT "producao_habilitacoes_separador_v1_pkey" PRIMARY KEY (auth_id);
ALTER TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_auth_id_key" UNIQUE (auth_id);
ALTER TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_entregador_id_key" UNIQUE (entregador_id);
ALTER TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_pkey" PRIMARY KEY (usuario_id);

-- Fase 3: chaves estrangeiras.
ALTER TABLE "bigmais_consulta_privada"."protocolos" ADD CONSTRAINT "protocolos_protocolo_fkey" FOREIGN KEY (protocolo) REFERENCES bigmais_exp.solicitacoes(protocolo) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE "bigmais_exp"."agenda_alteracoes_v1" ADD CONSTRAINT "agenda_alteracoes_v1_registro_id_fkey" FOREIGN KEY (registro_id) REFERENCES bigmais_exp.colaboradores_registros(id);
ALTER TABLE "bigmais_exp"."cargos_funcionais_alias" ADD CONSTRAINT "cargos_funcionais_alias_cargo_id_fkey" FOREIGN KEY (cargo_id) REFERENCES bigmais_exp.cargos_funcionais(id);
ALTER TABLE "bigmais_exp"."cargos_funcionais_historico" ADD CONSTRAINT "cargos_funcionais_historico_cargo_id_fkey" FOREIGN KEY (cargo_id) REFERENCES bigmais_exp.cargos_funcionais(id);
ALTER TABLE "bigmais_exp"."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE "bigmais_exp"."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.colaboradores_vinculos(pessoa_id);
ALTER TABLE "bigmais_exp"."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE "bigmais_exp"."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.colaboradores_vinculos(pessoa_id);
ALTER TABLE "bigmais_exp"."colaboradores_registros_historico_v1" ADD CONSTRAINT "colaboradores_registros_historico_v1_registro_id_fkey" FOREIGN KEY (registro_id) REFERENCES bigmais_exp.colaboradores_registros(id);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos" ADD CONSTRAINT "colaboradores_vinculos_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos" ADD CONSTRAINT "colaboradores_vinculos_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos_historico" ADD CONSTRAINT "colaboradores_vinculos_historico_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE "bigmais_exp"."colaboradores_vinculos_historico" ADD CONSTRAINT "colaboradores_vinculos_historico_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE "bigmais_exp"."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON UPDATE RESTRICT ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."entregadores" ADD CONSTRAINT "entregadores_cargo_id_fkey" FOREIGN KEY (cargo_id) REFERENCES bigmais_exp.cargos_funcionais(id);
ALTER TABLE "bigmais_exp"."pedidos" ADD CONSTRAINT "pedidos_arquivo_id_fkey" FOREIGN KEY (arquivo_id) REFERENCES bigmais_exp.pedidos_arquivos(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."pedidos" ADD CONSTRAINT "pedidos_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."pedidos" ADD CONSTRAINT "pedidos_ultima_importacao_id_fkey" FOREIGN KEY (ultima_importacao_id) REFERENCES bigmais_exp.importacoes_pedidos(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."pedidos_detalhes" ADD CONSTRAINT "pedidos_detalhes_pedido_pk_fkey" FOREIGN KEY (pedido_pk) REFERENCES bigmais_exp.pedidos(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."pedidos_historico" ADD CONSTRAINT "pedidos_historico_importacao_id_fkey" FOREIGN KEY (importacao_id) REFERENCES bigmais_exp.importacoes_pedidos(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."pedidos_historico" ADD CONSTRAINT "pedidos_historico_pedido_pk_fkey" FOREIGN KEY (pedido_pk) REFERENCES bigmais_exp.pedidos(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."pedidos_itens" ADD CONSTRAINT "pedidos_itens_pedido_pk_fkey" FOREIGN KEY (pedido_pk) REFERENCES bigmais_exp.pedidos(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."pedidos_itens" ADD CONSTRAINT "pedidos_itens_produto_id_fkey" FOREIGN KEY (produto_id) REFERENCES bigmais_exp.produtos(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_coletores_monitor_v1" ADD CONSTRAINT "producao_coletores_monitor_v1_sessao_id_fkey" FOREIGN KEY (sessao_id) REFERENCES auth.sessions(id) ON DELETE CASCADE;
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_complemento_de_fkey" FOREIGN KEY (complemento_de) REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_designacao_id_fkey" FOREIGN KEY (designacao_id) REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_item_id_fkey" FOREIGN KEY (item_id) REFERENCES bigmais_exp.pedidos_itens(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_designacoes" ADD CONSTRAINT "producao_designacoes_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_designacoes_grupos_v1" ADD CONSTRAINT "producao_designacoes_grupos_v1_designacao_id_fkey" FOREIGN KEY (designacao_id) REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_grupos_historico_v1" ADD CONSTRAINT "producao_grupos_historico_v1_autor_fkey" FOREIGN KEY (autor) REFERENCES auth.users(id);
ALTER TABLE "bigmais_exp"."producao_grupos_historico_v1" ADD CONSTRAINT "producao_grupos_historico_v1_grupo_id_fkey" FOREIGN KEY (grupo_id) REFERENCES bigmais_exp.producao_grupos_separacao_v1(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_grupos_produtos_v1" ADD CONSTRAINT "producao_grupos_produtos_v1_grupo_id_loja_id_departamento_fkey" FOREIGN KEY (grupo_id, loja_id, departamento) REFERENCES bigmais_exp.producao_grupos_separacao_v1(id, loja_id, departamento) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_atualizado_por_fkey" FOREIGN KEY (atualizado_por) REFERENCES auth.users(id);
ALTER TABLE "bigmais_exp"."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE "bigmais_exp"."producao_habilitacoes_separador_v1" ADD CONSTRAINT "producao_habilitacoes_separador_v1_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id);
ALTER TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_entregador_id_fkey" FOREIGN KEY (entregador_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE "bigmais_exp"."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_usuario_id_fkey" FOREIGN KEY (usuario_id) REFERENCES bigmais_exp.usuarios_importados_dev89(usuario_id);

-- Fase 4: índices não criados pelas constraints.
CREATE INDEX eventos_solicitacao_protocolo_idx ON bigmais_consulta_privada.eventos_solicitacao USING btree (protocolo, registro_id, ocorrido_em, evento_id);
CREATE INDEX agenda_alteracoes_registro_idx ON bigmais_exp.agenda_alteracoes_v1 USING btree (registro_id, escopo, data_ref, id DESC);
CREATE UNIQUE INDEX cargos_funcionais_nome_normalizado_idx ON bigmais_exp.cargos_funcionais USING btree (lower(nome));
CREATE INDEX cargos_funcionais_historico_idx ON bigmais_exp.cargos_funcionais_historico USING btree (cargo_id, data_hora DESC, id DESC);
CREATE INDEX colaboradores_jornadas_ciclo_idx ON bigmais_exp.colaboradores_jornadas USING btree (pessoa_id, ciclo_vinculo, vigencia_inicio DESC);
CREATE INDEX colaboradores_registros_pessoa_data_idx ON bigmais_exp.colaboradores_registros USING btree (pessoa_id, data_inicio);
CREATE INDEX colaboradores_registros_pessoa_loja_idx ON bigmais_exp.colaboradores_registros USING btree (pessoa_id, loja_id, data_inicio DESC, criado_em DESC);
CREATE INDEX colaboradores_registros_hist_registro_idx ON bigmais_exp.colaboradores_registros_historico_v1 USING btree (registro_id, criado_em DESC);
CREATE INDEX colaboradores_vinculos_loja_idx ON bigmais_exp.colaboradores_vinculos USING btree (loja_id);
CREATE INDEX colaboradores_vinculos_historico_pessoa_idx ON bigmais_exp.colaboradores_vinculos_historico USING btree (pessoa_id, encerrado_em DESC);
CREATE INDEX competencias_entregas_hist_mes_idx ON bigmais_exp.competencias_entregas_historico_v1 USING btree (mes, loja, ocorrido_em DESC);
CREATE INDEX competencias_entregas_lojas_v1_loja_idx ON bigmais_exp.competencias_entregas_lojas_v1 USING btree (loja_id, mes);
CREATE INDEX entregadores_cargo_id_idx ON bigmais_exp.entregadores USING btree (cargo_id);
CREATE UNIQUE INDEX importacoes_pedidos_par_concluido_uq ON bigmais_exp.importacoes_pedidos USING btree (hash_completo, hash_rotas) WHERE (status = 'CONCLUIDA'::text);
CREATE INDEX pedidos_arquivo_idx ON bigmais_exp.pedidos USING btree (arquivo_id) WHERE (arquivo_id IS NOT NULL);
CREATE INDEX pedidos_loja_data_idx ON bigmais_exp.pedidos USING btree (loja_id, data_pedido);
CREATE INDEX pedidos_loja_prevista_idx ON bigmais_exp.pedidos USING btree (loja_id, data_prevista, status_origem);
CREATE INDEX pedidos_historico_pedido_idx ON bigmais_exp.pedidos_historico USING btree (pedido_pk, registrado_em);
CREATE INDEX pedidos_itens_produto_idx ON bigmais_exp.pedidos_itens USING btree (produto_id) WHERE (produto_id IS NOT NULL);
CREATE UNIQUE INDEX producao_um_complemento_por_origem_idx ON bigmais_exp.producao_designacao_itens USING btree (complemento_de, item_id) WHERE (complemento_de IS NOT NULL);
CREATE UNIQUE INDEX producao_um_item_ativo_idx ON bigmais_exp.producao_designacao_itens USING btree (item_id) WHERE (ativo AND (NOT origem_superada));
CREATE INDEX producao_grupos_produtos_grupo_v1_idx ON bigmais_exp.producao_grupos_produtos_v1 USING btree (grupo_id);

-- Fase 5: bloquear acesso direto às sequências novas.
REVOKE ALL ON SEQUENCE "bigmais_consulta_privada"."eventos_solicitacao_evento_id_seq" FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE "bigmais_exp"."agenda_alteracoes_v1_id_seq" FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE "bigmais_exp"."cargos_funcionais_historico_id_seq" FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE "bigmais_exp"."importacoes_pedidos_id_seq" FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE "bigmais_exp"."pedidos_arquivos_id_seq" FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE "bigmais_exp"."pedidos_historico_id_seq" FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE "bigmais_exp"."pedidos_id_seq" FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE "bigmais_exp"."pedidos_itens_id_seq" FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE "bigmais_exp"."producao_designacoes_id_seq" FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON SEQUENCE "bigmais_exp"."producao_grupos_historico_v1_id_seq" FROM PUBLIC, anon, authenticated, service_role;

-- Fase 6: verificar presença e RLS de todas as tabelas novas; nenhuma carga de dados.
DO $verify$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_consulta_privada.eventos_solicitacao') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_consulta_privada.eventos_solicitacao'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_consulta_privada.limites') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_consulta_privada.limites'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_consulta_privada.protocolos') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_consulta_privada.protocolos'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.agenda_alteracoes_v1') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.agenda_alteracoes_v1'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.cargos_funcionais') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.cargos_funcionais'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.cargos_funcionais_alias') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.cargos_funcionais_alias'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.cargos_funcionais_historico') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.cargos_funcionais_historico'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.colaboradores_jornadas') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.colaboradores_jornadas'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.colaboradores_registros') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.colaboradores_registros'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.colaboradores_registros_historico_v1') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.colaboradores_registros_historico_v1'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.colaboradores_vinculos') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.colaboradores_vinculos'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.colaboradores_vinculos_historico') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.colaboradores_vinculos_historico'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.competencias_entregas_historico_v1') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.competencias_entregas_historico_v1'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.competencias_entregas_lojas_v1') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.competencias_entregas_lojas_v1'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.importacoes_pedidos') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.importacoes_pedidos'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.pedidos') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.pedidos'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.pedidos_arquivos') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.pedidos_arquivos'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.pedidos_detalhes') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.pedidos_detalhes'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.pedidos_historico') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.pedidos_historico'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.pedidos_itens') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.pedidos_itens'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.producao_coletores_monitor_v1') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.producao_coletores_monitor_v1'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.producao_designacao_itens') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.producao_designacao_itens'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.producao_designacoes') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.producao_designacoes'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.producao_designacoes_grupos_v1') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.producao_designacoes_grupos_v1'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.producao_grupos_historico_v1') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.producao_grupos_historico_v1'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.producao_grupos_produtos_v1') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.producao_grupos_produtos_v1'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.producao_grupos_separacao_v1') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.producao_grupos_separacao_v1'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.producao_habilitacoes_separador_v1') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.producao_habilitacoes_separador_v1'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid=to_regclass('bigmais_exp.usuarios_importados_reconhecidos_dev17') AND relrowsecurity) THEN RAISE EXCEPTION 'Tabela ausente ou sem RLS: %', 'bigmais_exp.usuarios_importados_reconhecidos_dev17'; END IF;
  IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('bigmais_exp','bigmais_consulta_privada') AND c.relkind IN ('r','p')) <> 57 THEN RAISE EXCEPTION 'Total de tabelas divergente'; END IF;
END $verify$;
ROLLBACK;
