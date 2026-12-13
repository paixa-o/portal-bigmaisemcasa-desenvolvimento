-- Estrutura de ensaio sem dados oficiais; não executar em Supabase.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA bigmais_exp;
CREATE SCHEMA extensions;
CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid REFERENCES auth.users(id),not_after timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}')$$;
CREATE TABLE bigmais_exp."acessos_auth_exp" (
auth_id uuid NOT NULL,
usuario_id text NOT NULL,
perfil text NOT NULL,
loja_id text,
ativo boolean DEFAULT true NOT NULL,
acoes text[] NOT NULL,
lojas_adicionais text[] DEFAULT ARRAY[]::text[] NOT NULL,
tipo_acesso text GENERATED ALWAYS AS (
CASE
    WHEN (perfil = 'admin'::text) THEN 'admin'::text
    WHEN (cardinality(acoes) > 0) THEN 'operacional'::text
    ELSE 'individual'::text
END) STORED
);
CREATE TABLE bigmais_exp."acessos_entregador_exp" (
auth_id uuid NOT NULL,
entregador_id text NOT NULL,
ativo boolean DEFAULT true NOT NULL,
vinculado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);
CREATE TABLE bigmais_exp."agenda_alteracoes_v1" (
id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
registro_id uuid NOT NULL,
escopo text NOT NULL,
acao text NOT NULL,
data_ref date NOT NULL,
titulo text,
hora_inicio time without time zone,
hora_fim time without time zone,
criado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
criado_por uuid NOT NULL
);
CREATE TABLE bigmais_exp."agenda_externa_eventos_v1" (
google_id text NOT NULL,
pessoa_id text NOT NULL,
loja_id text NOT NULL,
organizador text NOT NULL,
titulo text NOT NULL,
inicio timestamp with time zone NOT NULL,
fim timestamp with time zone NOT NULL,
dia_inteiro boolean NOT NULL,
ativo boolean DEFAULT true NOT NULL,
sincronizado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);
CREATE TABLE bigmais_exp."agenda_externa_vinculos_v1" (
pessoa_id text NOT NULL,
email text NOT NULL,
ativo boolean DEFAULT false NOT NULL,
atualizado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
atualizado_por uuid NOT NULL
);
CREATE TABLE bigmais_exp."ativacoes_funcionario50" (
auth_id uuid NOT NULL,
codigo_hash text NOT NULL,
expira_em timestamp with time zone NOT NULL,
usado_em timestamp with time zone
);
CREATE TABLE bigmais_exp."auditoria" (
id text NOT NULL,
data_hora timestamp with time zone,
usuario_id text,
acao text NOT NULL,
referencia text,
resultado text
);
CREATE TABLE bigmais_exp."cargos_funcionais" (
id uuid DEFAULT gen_random_uuid() NOT NULL,
nome text NOT NULL,
descricao text DEFAULT ''::text NOT NULL,
revisao uuid DEFAULT gen_random_uuid() NOT NULL,
criado_em timestamp with time zone DEFAULT now() NOT NULL,
atualizado_em timestamp with time zone DEFAULT now() NOT NULL,
ativo boolean DEFAULT true NOT NULL
);
CREATE TABLE bigmais_exp."cargos_funcionais_alias" (
nome_chave text NOT NULL,
cargo_id uuid NOT NULL
);
CREATE TABLE bigmais_exp."cargos_funcionais_historico" (
id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
cargo_id uuid NOT NULL,
data_hora timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
ator uuid,
acao text NOT NULL,
nome text NOT NULL,
descricao text NOT NULL,
ativo boolean NOT NULL
);
CREATE TABLE bigmais_exp."catalogo_permissoes_exp" (
codigo text NOT NULL,
modulo text NOT NULL,
descricao text NOT NULL,
escopo text NOT NULL,
estado text NOT NULL,
dependencias text[] DEFAULT '{}'::text[] NOT NULL,
sensivel boolean DEFAULT false NOT NULL
);
CREATE TABLE bigmais_exp."codigos_acesso" (
id text NOT NULL,
usuario_id text NOT NULL,
finalidade text,
codigo_hash text NOT NULL,
criado_em timestamp with time zone,
expira_em timestamp with time zone,
usado_em timestamp with time zone,
tentativas integer DEFAULT 0 NOT NULL
);
CREATE TABLE bigmais_exp."colaboradores_jornadas" (
id uuid DEFAULT gen_random_uuid() NOT NULL,
pessoa_id text NOT NULL,
vigencia_inicio date NOT NULL,
vigencia_fim date,
dia_semana smallint NOT NULL,
entrada time without time zone NOT NULL,
almoco_inicio time without time zone,
almoco_fim time without time zone,
saida time without time zone NOT NULL,
criado_em timestamp with time zone DEFAULT now() NOT NULL,
criado_por uuid NOT NULL,
loja_id text NOT NULL,
ciclo_vinculo timestamp with time zone NOT NULL
);
CREATE TABLE bigmais_exp."colaboradores_registros" (
id uuid DEFAULT gen_random_uuid() NOT NULL,
pessoa_id text NOT NULL,
tipo text NOT NULL,
data_inicio date NOT NULL,
data_fim date,
observacao text DEFAULT ''::text NOT NULL,
criado_em timestamp with time zone DEFAULT now() NOT NULL,
criado_por uuid NOT NULL,
loja_id text NOT NULL,
ciclo_vinculo timestamp with time zone NOT NULL,
titulo text,
hora_inicio time without time zone,
hora_fim time without time zone,
compartilhar_agenda boolean DEFAULT false NOT NULL,
frequencia text DEFAULT 'unica'::text NOT NULL,
repetir_ate date,
agenda_revisao uuid DEFAULT gen_random_uuid() NOT NULL,
alterado_em timestamp with time zone,
excluido_em timestamp with time zone,
excluido_por uuid,
ferias_marcadas boolean DEFAULT false NOT NULL
);
CREATE TABLE bigmais_exp."colaboradores_registros_historico_v1" (
id uuid DEFAULT gen_random_uuid() NOT NULL,
registro_id uuid NOT NULL,
acao text NOT NULL,
anterior jsonb NOT NULL,
criado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
criado_por uuid NOT NULL
);
CREATE TABLE bigmais_exp."colaboradores_vinculos" (
pessoa_id text NOT NULL,
loja_id text NOT NULL,
inicio_vinculo date NOT NULL,
fim_vinculo date,
criado_em timestamp with time zone DEFAULT now() NOT NULL,
criado_por uuid NOT NULL
);
CREATE TABLE bigmais_exp."colaboradores_vinculos_historico" (
id uuid DEFAULT gen_random_uuid() NOT NULL,
pessoa_id text NOT NULL,
loja_id text NOT NULL,
inicio date NOT NULL,
fim date NOT NULL,
criado_em timestamp with time zone NOT NULL,
criado_por uuid NOT NULL,
encerrado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
encerrado_por uuid NOT NULL
);
CREATE TABLE bigmais_exp."competencias_entregas" (
mes date NOT NULL,
fechado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
fechado_por text NOT NULL,
total_lancamentos bigint NOT NULL,
total_comissao numeric(22,2) NOT NULL,
revisao text NOT NULL
);
CREATE TABLE bigmais_exp."competencias_entregas_historico_v1" (
id uuid DEFAULT gen_random_uuid() NOT NULL,
mes date NOT NULL,
loja text,
acao text NOT NULL,
ocorrido_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
ator text NOT NULL,
justificativa text,
snapshot jsonb NOT NULL
);
CREATE TABLE bigmais_exp."competencias_entregas_lojas_v1" (
mes date NOT NULL,
loja_id text NOT NULL,
loja text NOT NULL,
fechado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
fechado_por text NOT NULL,
total_lancamentos bigint NOT NULL,
total_comissao numeric(22,2) NOT NULL,
revisao text NOT NULL
);
CREATE TABLE bigmais_exp."consulta_ficticia5_sessoes" (
token_hash text NOT NULL,
entregador_id text NOT NULL,
expira timestamp with time zone NOT NULL
);
CREATE TABLE bigmais_exp."consulta_ficticia5_tentativas" (
nome text NOT NULL,
janela timestamp with time zone NOT NULL,
falhas integer NOT NULL
);
CREATE TABLE bigmais_exp."contas_teste_arquivadas_dev89" (
auth_id uuid NOT NULL
);
CREATE TABLE bigmais_exp."entregadores" (
id text NOT NULL,
nome text NOT NULL,
chapa text,
funcao text,
tarifa numeric(14,2),
cpf text,
telefone text,
status text,
cargo_profissional text,
tarifa_motorista numeric(14,2),
tarifa_ajudante numeric(14,2),
lojas_funcionais text[],
atua_motorista boolean,
atua_ajudante boolean,
cargo_id uuid
);
CREATE TABLE bigmais_exp."entregas_excluidas" (
id text NOT NULL,
excluido_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
excluido_por text NOT NULL,
registro jsonb NOT NULL
);
CREATE TABLE bigmais_exp."ferias_regras_v1" (
id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
vigencia date NOT NULL,
dias_inicio smallint[] NOT NULL,
repouso smallint[] NOT NULL,
usar_jornada boolean NOT NULL,
antes_feriado integer NOT NULL,
antes_repouso integer NOT NULL,
aviso integer NOT NULL,
pagamento integer NOT NULL,
minimo integer NOT NULL,
datas_especiais date[] DEFAULT '{}'::date[] NOT NULL,
motivo text NOT NULL,
criado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
criado_por uuid
);
CREATE TABLE bigmais_exp."importacao_solicitacoes_legado" (
id text NOT NULL,
protocolo text NOT NULL,
tipo text NOT NULL,
status text NOT NULL,
whatsapp_enviado boolean NOT NULL,
data_solicitacao text NOT NULL,
loja text NOT NULL,
solicitante text,
pedido text,
cliente text,
cpf text,
telefone text,
motivo text,
observacao_endereco text,
produtos_valores text,
json_completo jsonb NOT NULL,
solicitante_cancelamento text,
motivo_cancelamento text
);
CREATE TABLE bigmais_exp."importacoes_pedidos" (
id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
criado_em timestamp with time zone DEFAULT now() NOT NULL,
iniciado_por text,
hash_completo text NOT NULL,
hash_rotas text NOT NULL,
status text DEFAULT 'PENDENTE'::text NOT NULL,
concluido_em timestamp with time zone,
resumo jsonb DEFAULT '{}'::jsonb NOT NULL
);
CREATE TABLE bigmais_exp."lancamentos_entregas" (
id text NOT NULL,
data date NOT NULL,
loja text NOT NULL,
entregador_id text NOT NULL,
entregador_nome text,
entregador_chapa text,
funcao text,
tarifa_unitaria numeric(14,2) NOT NULL,
quantidade integer NOT NULL,
valor_comissao numeric(18,2) NOT NULL,
observacao text,
lancado_por text
);
CREATE TABLE bigmais_exp."limite_fila_reset_dev819" (
id boolean DEFAULT true NOT NULL,
janela_fim timestamp with time zone NOT NULL,
tentativas integer NOT NULL
);
CREATE TABLE bigmais_exp."logins_exp" (
login text NOT NULL,
auth_id uuid NOT NULL
);
CREATE TABLE bigmais_exp."lojas" (
id text NOT NULL,
numero text NOT NULL,
nome text NOT NULL,
endereco text,
cnpj text,
atualizado_em timestamp with time zone
);
CREATE TABLE bigmais_exp."modelos_perfil_exp" (
id uuid DEFAULT gen_random_uuid() NOT NULL,
nome text NOT NULL,
base text NOT NULL,
acoes text[] NOT NULL,
ativo boolean DEFAULT true NOT NULL,
revisao uuid DEFAULT gen_random_uuid() NOT NULL,
atualizado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);
CREATE TABLE bigmais_exp."pedidos" (
id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
loja_id text NOT NULL,
pedido_id text NOT NULL,
pedido_erp text,
data_pedido date NOT NULL,
data_prevista date,
status_origem text NOT NULL,
modalidade text,
rota text,
turno text,
hora_prevista_inicio time without time zone,
hora_prevista_fim time without time zone,
opcao_troca text,
nota_fiscal text,
data_nota_fiscal date,
valor_original numeric(14,2),
valor_origem numeric(14,2),
taxa_origem numeric(14,2),
desconto_promocao numeric(14,2),
desconto_cupom numeric(14,2),
desconto_total_produtos numeric(14,2),
desconto_frete numeric(14,2),
cashback numeric(14,2),
criado_em timestamp with time zone DEFAULT now() NOT NULL,
atualizado_em timestamp with time zone DEFAULT now() NOT NULL,
ultima_importacao_id bigint,
arquivo_id bigint,
arquivado_em timestamp with time zone
);
CREATE TABLE bigmais_exp."pedidos_arquivos" (
id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
criado_em timestamp with time zone DEFAULT now() NOT NULL,
drive_id text NOT NULL,
sha256 text NOT NULL,
formato_versao smallint DEFAULT 1 NOT NULL,
total_pedidos integer NOT NULL,
total_itens integer NOT NULL,
verificado_em timestamp with time zone
);
CREATE TABLE bigmais_exp."pedidos_detalhes" (
pedido_pk bigint NOT NULL,
nome_cliente text,
forma_pagamento text,
status_pagamento text,
motivo_cancelamento text
);
CREATE TABLE bigmais_exp."pedidos_historico" (
id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
pedido_pk bigint NOT NULL,
importacao_id bigint NOT NULL,
registrado_em timestamp with time zone DEFAULT now() NOT NULL,
tipo text NOT NULL,
alteracoes jsonb NOT NULL
);
CREATE TABLE bigmais_exp."pedidos_itens" (
id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
pedido_pk bigint NOT NULL,
chave_item text NOT NULL,
produto_id text,
sku text NOT NULL,
ean text,
descricao text NOT NULL,
departamento text,
unidade text NOT NULL,
qtd_original numeric(14,3),
qtd_origem numeric(14,3) NOT NULL,
preco_venda numeric(14,4),
valor_original numeric(14,2),
valor_origem numeric(14,2),
desconto numeric(14,2),
observacao text,
item_incluido boolean,
item_cortado boolean,
motivo_corte text,
item_ajustado boolean,
motivo_ajuste text,
categorias text,
marca text,
promocao text,
promocao_vinculada text,
atualizado_em timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE bigmais_exp."pereciveis_acougue" (
sku text NOT NULL,
descricao text NOT NULL
);
CREATE TABLE bigmais_exp."perfil_aplicado_dev7" (
auth_id uuid NOT NULL,
modelo_id uuid NOT NULL,
modelo_revisao uuid NOT NULL,
base_acoes text[] NOT NULL,
atualizado_em timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE bigmais_exp."perfis" (
id text NOT NULL,
nome text NOT NULL,
nivel integer,
protegido boolean DEFAULT false NOT NULL,
solicitacoes boolean DEFAULT false NOT NULL,
entregas boolean DEFAULT false NOT NULL,
producao boolean DEFAULT false NOT NULL,
criar_usuarios boolean DEFAULT false NOT NULL,
excluido boolean DEFAULT false NOT NULL,
atualizado_em timestamp with time zone,
permissoes_solicitacoes jsonb DEFAULT '{}'::jsonb NOT NULL
);
CREATE TABLE bigmais_exp."producao_coletores_monitor_v1" (
sessao_id uuid NOT NULL,
equipamento uuid NOT NULL,
revisao integer NOT NULL,
pendentes integer,
ultima_comunicacao timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
ultima_falha timestamp with time zone
);
CREATE TABLE bigmais_exp."producao_designacao_itens" (
designacao_id bigint NOT NULL,
item_id bigint NOT NULL,
quantidade numeric(14,3) NOT NULL,
unidade text NOT NULL,
revisao_origem text NOT NULL,
ativo boolean DEFAULT true NOT NULL,
iniciado_em timestamp with time zone,
iniciado_por uuid,
concluido_em timestamp with time zone,
concluido_por uuid,
quantidade_separada numeric(14,3),
motivo_divergencia text,
sugestao_sku text,
sugestao_ean text,
sugestao_descricao text,
revisao_execucao integer DEFAULT 0 NOT NULL,
historico_correcoes jsonb DEFAULT '[]'::jsonb NOT NULL,
origem_superada boolean DEFAULT false NOT NULL,
complemento_de bigint,
saldo_anterior numeric(14,3) DEFAULT 0 NOT NULL,
alvo_origem numeric(14,3),
retirado_acumulado numeric(14,3) DEFAULT 0 NOT NULL,
alvo_conferido numeric(14,3),
revisao_conferida text,
historico_retiradas jsonb DEFAULT '[]'::jsonb NOT NULL,
historico_conciliacoes jsonb DEFAULT '[]'::jsonb NOT NULL
);
CREATE TABLE bigmais_exp."producao_designacoes" (
id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
chave_requisicao uuid NOT NULL,
separador_auth_id uuid NOT NULL,
criado_por uuid NOT NULL,
loja_id text NOT NULL,
rota_retirada text NOT NULL,
departamento text NOT NULL,
criado_em timestamp with time zone DEFAULT now() NOT NULL,
situacao text DEFAULT 'RASCUNHO'::text NOT NULL,
finalizado_em timestamp with time zone,
finalizado_por uuid,
iniciado_coletor_em timestamp with time zone
);
CREATE TABLE bigmais_exp."producao_designacoes_grupos_v1" (
designacao_id bigint NOT NULL,
grupo jsonb NOT NULL
);
CREATE TABLE bigmais_exp."producao_grupos_historico_v1" (
id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
grupo_id uuid NOT NULL,
autor uuid NOT NULL,
ocorrido_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
antes jsonb,
depois jsonb NOT NULL
);
CREATE TABLE bigmais_exp."producao_grupos_produtos_v1" (
grupo_id uuid NOT NULL,
loja_id text NOT NULL,
departamento text NOT NULL,
sku text NOT NULL
);
CREATE TABLE bigmais_exp."producao_grupos_separacao_v1" (
id uuid DEFAULT gen_random_uuid() NOT NULL,
loja_id text NOT NULL,
departamento text NOT NULL,
nome text NOT NULL,
ativo boolean DEFAULT true NOT NULL,
revisao bigint DEFAULT 1 NOT NULL,
atualizado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
atualizado_por uuid NOT NULL
);
CREATE TABLE bigmais_exp."producao_habilitacoes_separador_v1" (
auth_id uuid NOT NULL,
habilitado boolean DEFAULT false NOT NULL,
alterado_por uuid NOT NULL,
alterado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
historico jsonb DEFAULT '[]'::jsonb NOT NULL
);
CREATE TABLE bigmais_exp."produtos" (
id text NOT NULL,
sku text NOT NULL,
ean text,
descricao text NOT NULL,
unidade text,
departamento text
);
CREATE TABLE bigmais_exp."recuperacoes_senha_dev818" (
auth_id uuid NOT NULL,
emissor uuid NOT NULL,
id uuid DEFAULT gen_random_uuid() NOT NULL,
codigo_hash text NOT NULL,
revisao text NOT NULL,
criado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
expira_em timestamp with time zone NOT NULL,
usado_em timestamp with time zone,
resultado text
);
CREATE TABLE bigmais_exp."sessoes" (
id text NOT NULL,
usuario_id text NOT NULL,
token_hash text NOT NULL,
criado_em timestamp with time zone,
expira_em timestamp with time zone,
revogado_em timestamp with time zone
);
CREATE TABLE bigmais_exp."solicitacoes" (
id text NOT NULL,
protocolo text NOT NULL,
tipo text NOT NULL,
status text NOT NULL,
whatsapp_enviado boolean DEFAULT false NOT NULL,
data_solicitacao text NOT NULL,
loja text NOT NULL,
solicitante text,
pedido text,
cliente text,
cpf text,
telefone text,
motivo text,
observacao_endereco text,
produtos_valores text,
json_completo jsonb NOT NULL,
solicitante_cancelamento text,
motivo_cancelamento text,
protocolo_devolucao text GENERATED ALWAYS AS (NULLIF((json_completo ->> 'protocoloDevolucao'::text), ''::text)) STORED,
vinculo_tipo_esperado text GENERATED ALWAYS AS (
CASE
    WHEN ((tipo = 'EST'::text) AND (status <> 'Cancelada'::text) AND (NOT estorno_historico)) THEN 'DEV'::text
    ELSE NULL::text
END) STORED,
vinculo_status_esperado text GENERATED ALWAYS AS (
CASE
    WHEN ((tipo = 'EST'::text) AND (status <> 'Cancelada'::text) AND (NOT estorno_historico)) THEN 'Concluída'::text
    ELSE NULL::text
END) STORED,
comprovante_drive_id text,
comprovante_nome text,
comprovante_registrado_em timestamp with time zone,
estorno_historico boolean DEFAULT false NOT NULL,
historico_importado boolean DEFAULT false NOT NULL
);
CREATE TABLE bigmais_exp."solicitacoes_reset_senha" (
id text NOT NULL,
usuario_id text NOT NULL,
nome text,
loja text,
solicitado_em timestamp with time zone,
status text,
resolvido_em timestamp with time zone,
resolvido_por text
);
CREATE TABLE bigmais_exp."usuarios" (
usuario_id text NOT NULL,
nome text NOT NULL,
cargo text NOT NULL,
lojas text,
salt text,
senha_hash text,
atualizado_em timestamp with time zone
);
CREATE TABLE bigmais_exp."usuarios_importados_dev89" (
usuario_id text NOT NULL,
nome text NOT NULL,
cargo text NOT NULL,
lojas text[] NOT NULL,
atualizado_em timestamp with time zone,
admin_preservado boolean DEFAULT false NOT NULL
);
CREATE TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" (
usuario_id text NOT NULL,
auth_id uuid NOT NULL,
entregador_id text NOT NULL,
confirmado_por uuid NOT NULL,
confirmado_em timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);
SET check_function_bodies=off;
CREATE OR REPLACE FUNCTION bigmais_exp.acoes_perfil_base_exp(p_perfil text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 SELECT CASE p_perfil
 WHEN 'admin' THEN ARRAY['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','consultar_entregas','criar_entregas','editar_entregas','excluir_entregas','fechar_competencias','gerenciar_usuarios']::text[] || ARRAY['consultar_lojas','cadastrar_lojas','editar_lojas','consultar_entregadores','cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas']::text[] || ARRAY['concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro','emitir_relatorios']::text[] || ARRAY['consultar_usuarios','cadastrar_usuarios','editar_usuarios','inativar_usuarios','redefinir_senhas','gerenciar_perfis']::text[] || ARRAY['consultar_separacao_producao','consultar_designacoes_producao','emitir_mapas_producao','consultar_relatorios_producao','consultar_pedidos_producao','gerenciar_designacoes_producao','conferir_retiradas_producao','importar_pedidos_producao']::text[]
 || ARRAY['cadastrar_colaboradores','consultar_advertencias','consultar_agenda','consultar_atestados','consultar_auditoria_colaboradores','consultar_colaboradores','consultar_ferias_folgas','consultar_jornadas','consultar_registros_funcionais','editar_colaboradores','gerenciar_eventos','gerenciar_ferias_folgas','gerenciar_jornadas','gerenciar_registros_funcionais','inativar_vinculo_colaborador','registrar_advertencias','registrar_atestados','vincular_colaboradores']::text[]
 WHEN 'atendimento' THEN ARRAY['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','consultar_entregas','criar_entregas','editar_entregas','excluir_entregas']::text[]
 WHEN 'financeiro' THEN ARRAY['consultar','encaminhar_financeiro','concluir_estorno']::text[]
 ELSE NULL::text[] END;
$function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_contexto_v2(p_auth_id uuid, p_session_id uuid, p_area text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; v_lojas jsonb; v_rev bigint; acao text; raiz boolean;
BEGIN
 acao:=CASE p_area WHEN 'departamentos' THEN 'consultar_separacao_producao' WHEN 'designacoes' THEN 'consultar_designacoes_producao' WHEN 'mapas' THEN 'emitir_mapas_producao' WHEN 'relatorio' THEN 'consultar_relatorios_producao' WHEN 'painel' THEN 'consultar_pedidos_producao' WHEN 'importacao' THEN 'importar_pedidos_producao' ELSE NULL END;
 SELECT x.* INTO a FROM bigmais_exp.acessos_auth_exp x JOIN auth.sessions s ON s.user_id=x.auth_id WHERE x.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>now()) AND x.ativo;
 IF NOT FOUND OR acao IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 raiz:=a.tipo_acesso='admin' AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes);
 IF NOT raiz AND NOT (a.tipo_acesso='operacional' AND a.perfil IN ('atendimento','financeiro') AND NOT ('gerenciar_usuarios'=ANY(a.acoes)) AND acao=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'numero',l.numero,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) INTO v_lojas FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome);
 IF jsonb_array_length(v_lojas)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 RETURN jsonb_build_object('modo','PREVIA','piloto_real',bigmais_exp.producao_piloto_real_ativo(),'gravacao_liberada',false,'revisao',v_rev::text,'lojas',v_lojas,'area',p_area,'administrador',raiz,'acoes',to_jsonb(a.acoes));
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_importar_servidor_v2(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;
BEGIN
 IF p_auth_id IS NULL OR p_session_id IS NULL OR p_confirmacao IS DISTINCT FROM 'EXP' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada';
 END IF;
 v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'importar');
 PERFORM bigmais_exp.producao_exigir_lote_v2(v_acesso,p_lote);
 RETURN bigmais_exp.importar_pedidos_lote_v1(p_hash_completo,p_hash_rotas,p_revisao,v_acesso.usuario_id,p_lote);
END $function$;
CREATE OR REPLACE FUNCTION bigmais_exp.loja_no_escopo_exp(p_perfil text, p_principal text, p_adicionais text[], p_loja text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT coalesce(p_perfil='admin',false) OR EXISTS(
  SELECT 1 FROM bigmais_exp.lojas l WHERE (l.id=p_principal OR l.id=ANY(p_adicionais))
  AND p_loja='Loja '||l.numero||' - '||l.nome);
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.moeda_centavos_exp(p text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE STRICT
 SET search_path TO 'pg_catalog'
AS $function$
 SELECT CASE WHEN p ~ '^R\$ ([0-9]{1,12}|[0-9]{1,3}(\.[0-9]{3}){1,3}),[0-9]{2}$'
   THEN replace(replace(substring(p FROM 4),'.',''),',','')::numeric END;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.pode_exp(p_acao text, p_loja text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT EXISTS (
  SELECT 1 FROM bigmais_exp.acessos_auth_exp a
  WHERE a.auth_id=(SELECT auth.uid()) AND a.ativo AND p_acao=ANY(a.acoes)
  AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,p_loja)
 );
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_autorizar_escrita_v2(p_ator uuid, p_sessao uuid, p_operacao text)
 RETURNS bigmais_exp.acessos_auth_exp
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; requisitos text[];
BEGIN
 requisitos:=CASE p_operacao
 WHEN 'designar' THEN ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']
 WHEN 'cancelar' THEN ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']
 WHEN 'complementar' THEN ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']
 WHEN 'conferir_retirada' THEN ARRAY['consultar_designacoes_producao','conferir_retiradas_producao']
 WHEN 'importar' THEN ARRAY['importar_pedidos_producao']
 ELSE NULL END;
 IF requisitos IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 PERFORM 1 FROM auth.sessions s WHERE s.id=p_sessao AND s.user_id=p_ator AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 SELECT x.* INTO a FROM bigmais_exp.acessos_auth_exp x WHERE x.auth_id=p_ator AND x.ativo FOR SHARE;
 IF NOT FOUND OR NOT ((a.tipo_acesso='admin' AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) OR
 (a.tipo_acesso='operacional' AND a.perfil IN ('atendimento','financeiro') AND NOT ('gerenciar_usuarios'=ANY(a.acoes)) AND requisitos <@ a.acoes))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 RETURN a;
END $function$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_exigir_lojas_v2(a bigmais_exp.acessos_auth_exp, p_lojas text[])
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
BEGIN
 IF coalesce(cardinality(p_lojas),0)=0 OR array_position(p_lojas,NULL::text) IS NOT NULL OR EXISTS(
 SELECT 1 FROM unnest(p_lojas) x(id) LEFT JOIN bigmais_exp.lojas l ON l.id=x.id
 WHERE l.id IS NULL OR NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Registro indisponível para esta operação';END IF;
END $function$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_exigir_lote_v2(a bigmais_exp.acessos_auth_exp, p_lote jsonb)
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
BEGIN
 IF jsonb_typeof(p_lote) IS DISTINCT FROM 'array' OR octet_length(p_lote::text)>30000000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Lote inválido';END IF;
 IF jsonb_array_length(p_lote) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Lote inválido';END IF;
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY(SELECT DISTINCT x->'pedido'->>'loja_id' FROM jsonb_array_elements(p_lote) x));
END $function$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_lote_piloto_v1(r jsonb, loja text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$ SELECT coalesce(r->>'origem'='OPERACAO_OFICIAL_V1' AND jsonb_typeof(r->'lojas_oficiais')='array' AND (r->'lojas_oficiais') ? loja,false) $function$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_piloto_real_ativo()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ SELECT true $function$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_reconciliar_origem_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE antigos jsonb;novos jsonb;
BEGIN
 antigos:=to_jsonb(OLD)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'];
 novos:=to_jsonb(NEW)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'];
 IF antigos=novos THEN
  UPDATE bigmais_exp.producao_designacao_itens SET revisao_origem=md5((to_jsonb(NEW)-'atualizado_em')::text)
   WHERE item_id=NEW.id AND ativo AND revisao_origem=md5((to_jsonb(OLD)-'atualizado_em')::text);
 ELSIF (antigos-ARRAY['qtd_origem','qtd_original','item_ajustado','motivo_ajuste'])=(novos-ARRAY['qtd_origem','qtd_original','item_ajustado','motivo_ajuste'])
   AND NEW.qtd_origem>0 AND NEW.item_cortado IS NOT TRUE THEN
  UPDATE bigmais_exp.producao_designacao_itens di SET quantidade=NEW.qtd_origem,revisao_origem=md5((to_jsonb(NEW)-'atualizado_em')::text)
  FROM bigmais_exp.producao_designacoes d,bigmais_exp.pedidos p
  WHERE di.item_id=NEW.id AND di.ativo AND di.designacao_id=d.id AND p.id=NEW.pedido_pk
   AND d.situacao='RASCUNHO' AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL
   AND NOT di.origem_superada AND di.complemento_de IS NULL AND di.revisao_origem=md5((to_jsonb(OLD)-'atualizado_em')::text)
   AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND p.arquivo_id IS NULL AND p.loja_id=d.loja_id AND NEW.departamento=d.departamento
   AND d.rota_retirada=CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END;
 END IF;
 RETURN NEW;
END $function$;
-- Referência de reversão das definições oficiais antes da 7.2.0; não executar automaticamente.
-- ACL anterior: {postgres=X/postgres,authenticated=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_criar_dev_trc(p_chave uuid, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u text; nome text; t text; l text; pedido_n text; cli jsonb; ender jsonb; itens jsonb:='[]'; item jsonb; prod bigmais_exp.produtos%ROWTYPE; quant text; unidade_txt text; ident jsonb; j jsonb; resumo text; data_txt text; s bigmais_exp.solicitacoes%ROWTYPE; k text;
BEGIN
 SELECT a.usuario_id,v.nome INTO u,nome FROM bigmais_exp.acessos_auth_exp a JOIN bigmais_exp.usuarios v ON v.usuario_id=a.usuario_id WHERE a.auth_id=auth.uid() AND a.ativo;
 IF u IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operacao nao autorizada'; END IF;
 IF p_chave IS NULL OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR length(p_dados::text)>40000 OR (p_dados-ARRAY['tipo','loja','numeroPedido','cliente','motivo','observacao','compraInteira','entregueEmLoja','endereco','produtos','nfPedido','sequenciaCliente'])<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados de criacao invalidos'; END IF;
 t:=p_dados->>'tipo'; l:=p_dados->>'loja'; pedido_n:=p_dados->>'numeroPedido'; cli:=p_dados->'cliente';
 IF NOT bigmais_exp.pode_exp('consultar',l) OR NOT bigmais_exp.pode_exp('criar_dev_trc',l) OR NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas x WHERE 'Loja '||x.numero||' - '||x.nome=l) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Loja ou operacao nao autorizada'; END IF;
 IF t IS NULL OR t NOT IN ('DEV','TRC') OR jsonb_typeof(p_dados->'numeroPedido') IS DISTINCT FROM 'string' OR pedido_n !~ '^[0-9]{1,20}$'
 OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 500
 OR jsonb_typeof(p_dados->'observacao') IS DISTINCT FROM 'string' OR length(p_dados->>'observacao')>2000
 OR jsonb_typeof(p_dados->'compraInteira') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_dados->'entregueEmLoja') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(cli) IS DISTINCT FROM 'object' OR (cli-ARRAY['nome','cpf','telefone'])<>'{}'::jsonb
 OR jsonb_typeof(cli->'nome') IS DISTINCT FROM 'string' OR length(btrim(cli->>'nome')) NOT BETWEEN 1 AND 160
 OR jsonb_typeof(cli->'cpf') IS DISTINCT FROM 'string' OR cli->>'cpf' !~ '^([0-9]{11}|[0-9]{14})$'
 OR jsonb_typeof(cli->'telefone') IS DISTINCT FROM 'string' OR cli->>'telefone' !~ '^[0-9]{10,11}$'
 OR (p_dados ? 'nfPedido' AND jsonb_typeof(p_dados->'nfPedido') IS DISTINCT FROM 'string') OR (p_dados ? 'sequenciaCliente' AND jsonb_typeof(p_dados->'sequenciaCliente') IS DISTINCT FROM 'string')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campos de solicitacao invalidos'; END IF;
 j:=bigmais_exp.fiscal_dev_trc_exp(t,p_dados->>'nfPedido',p_dados->>'sequenciaCliente');
 -- Reenvio apos resposta incerta retorna a solicitacao existente, inclusive apos conversao.
 PERFORM pg_advisory_xact_lock(902014,1);
 SELECT * INTO s FROM bigmais_exp.solicitacoes x WHERE x.json_completo->>'criacaoUsuarioExp'=u AND x.json_completo->>'criacaoChaveExp'=p_chave::text;
 IF FOUND THEN
  IF s.json_completo->>'criacaoHashExp' IS DISTINCT FROM md5(p_dados::text) OR NOT bigmais_exp.pode_exp('consultar',s.loja) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Chave de criacao ja utilizada com outros dados'; END IF;
  RETURN jsonb_build_object('sucesso',true,'protocolo',s.protocolo,'id',s.id,'repetido',true);
 END IF;
 ender:=p_dados->'endereco';
 IF p_dados->'entregueEmLoja'='true'::jsonb THEN
  ender:=jsonb_build_object('rua','ENTREGUE EM LOJA','cep','','numero','','bairro','','cidade','','estado','','complemento','');
 ELSE
  IF jsonb_typeof(ender) IS DISTINCT FROM 'object' OR (ender-ARRAY['rua','cep','numero','bairro','cidade','estado','complemento'])<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Endereco invalido'; END IF;
  FOREACH k IN ARRAY ARRAY['rua','cep','numero','bairro','cidade','estado','complemento'] LOOP
   IF jsonb_typeof(ender->k) IS DISTINCT FROM 'string' OR length(ender->>k) > (CASE WHEN k='complemento' THEN 500 ELSE 180 END) OR (k<>'complemento' AND btrim(ender->>k)='') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Endereco incompleto'; END IF;
  END LOOP;
 END IF;
 IF jsonb_typeof(p_dados->'produtos') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Produtos invalidos'; END IF;
 IF jsonb_array_length(p_dados->'produtos')>20 OR ((p_dados->'compraInteira'='true'::jsonb) IS DISTINCT FROM (jsonb_array_length(p_dados->'produtos')=0)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Quantidade de itens invalida'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_dados->'produtos') LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR (item-ARRAY['sku','quantidade'])<>'{}'::jsonb OR jsonb_typeof(item->'sku') IS DISTINCT FROM 'string' OR length(item->>'sku') NOT BETWEEN 1 AND 80 OR jsonb_typeof(item->'quantidade') IS DISTINCT FROM 'string' OR item->>'quantidade' !~ '^[0-9]{1,6}(,[0-9]{3})?$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Item invalido'; END IF;
  SELECT * INTO prod FROM bigmais_exp.produtos x WHERE x.sku=item->>'sku';
  IF NOT FOUND OR (SELECT count(*) FROM bigmais_exp.produtos x WHERE x.sku=item->>'sku')<>1 OR EXISTS(SELECT 1 FROM jsonb_array_elements(itens) z WHERE z->>'sku'=prod.sku) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SKU inexistente, ambiguo ou repetido'; END IF;
  quant:=item->>'quantidade'; unidade_txt:=CASE WHEN upper(prod.unidade) IN ('KG','PESO') THEN 'Kg' ELSE 'Un' END;
  IF replace(quant,',','.')::numeric<=0 OR (unidade_txt='Un' AND position(',' IN quant)>0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Quantidade invalida para a unidade'; END IF;
  itens:=itens||jsonb_build_array(jsonb_build_object('sku',prod.sku,'ean',prod.ean,'descricao',prod.descricao,'unidade',unidade_txt,'quantidade',quant));
 END LOOP;
 ident:=bigmais_exp.novo_protocolo_dev_trc_exp(t);
 data_txt:=to_char(clock_timestamp() AT TIME ZONE 'America/Sao_Paulo','DD/MM/YYYY "às" HH24:MI');
 j:=j||ident||jsonb_build_object('tipo',t,'status','Em andamento','loja',l,'solicitante',nome,'numeroPedido',pedido_n,'cliente',cli,'motivo',p_dados->>'motivo','observacao',p_dados->>'observacao','compraInteira',p_dados->'compraInteira','entregueEmLoja',p_dados->'entregueEmLoja','endereco',ender,'produtos',itens,'whatsappEnviado',false,'dataSolicitacao',data_txt,'criacaoUsuarioExp',u,'criacaoChaveExp',p_chave::text,'criacaoHashExp',md5(p_dados::text));
 IF jsonb_array_length(itens)=0 THEN resumo:='COMPRA INTEIRA (Pedido #'||pedido_n||')'; ELSE SELECT string_agg((z->>'quantidade')||' '||(z->>'unidade')||' x '||(z->>'descricao')||' (SKU: '||(z->>'sku')||')',' | ' ORDER BY ord) INTO resumo FROM jsonb_array_elements(itens) WITH ORDINALITY a(z,ord); END IF;
 INSERT INTO bigmais_exp.solicitacoes(id,protocolo,tipo,status,data_solicitacao,loja,solicitante,pedido,cliente,cpf,telefone,motivo,observacao_endereco,produtos_valores,json_completo)
 VALUES (ident->>'id',ident->>'protocolo',t,'Em andamento',data_txt,l,nome,'#'||pedido_n,cli->>'nome',cli->>'cpf',cli->>'telefone',j->>'motivo',j->>'observacao',resumo,j);
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES ('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),u,'criar_dev_trc',ident->>'protocolo','sucesso');
 RETURN ident||jsonb_build_object('sucesso',true,'repetido',false);
END $function$;

-- ACL anterior: {postgres=X/postgres,authenticated=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_criar_estorno(p_protocolo text, p_revisao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_usuario text; v_nome text; v_dev bigmais_exp.solicitacoes%ROWTYPE;
 v_nf text; v_seq text; v_nfdev text; v_pag text; v_vp text; v_vd text; v_nao_pago boolean;
 v_motivo text; v_obs text; v_k text; v_ident jsonb; v_json jsonb; v_resumo text; v_data text;
BEGIN
 SELECT a.usuario_id,u.nome INTO v_usuario,v_nome FROM bigmais_exp.acessos_auth_exp AS a JOIN bigmais_exp.usuarios AS u ON u.usuario_id=a.usuario_id
 WHERE a.auth_id=auth.uid() AND a.ativo;
 IF v_usuario IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operacao nao autorizada'; END IF;
 IF p_protocolo IS NULL OR length(p_protocolo)>100 OR p_protocolo NOT LIKE 'DEV-%'
 OR p_revisao IS NULL OR p_revisao !~ '^[a-f0-9]{32}$'
 OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR length(p_dados::text)>10000
 OR (p_dados-ARRAY['nfPedido','sequenciaCliente','nfDevolucao','pedidoNaoPago','formaPagamento','valorPedido','valorDevolvido','motivo','observacao'])<>'{}'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados de estorno invalidos'; END IF;
 -- Lock na devolucao: checa revisao, permissao e duplicidade novamente na escrita.
 SELECT * INTO v_dev FROM bigmais_exp.solicitacoes AS d WHERE d.protocolo=p_protocolo AND d.tipo='DEV' AND d.status='Concluída'
 AND bigmais_exp.pode_exp('consultar',d.loja) AND bigmais_exp.pode_exp('criar_estorno',d.loja) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Devolucao indisponivel ou operacao nao autorizada'; END IF;
 IF md5(v_dev.json_completo::text)<>p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Devolucao alterada. Recarregue os dados'; END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.solicitacoes AS e WHERE e.tipo='EST' AND e.protocolo_devolucao=v_dev.protocolo AND e.status<>'Cancelada') THEN
 RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Ja existe estorno ativo para a devolucao'; END IF;
 -- Campos fiscais em texto, nunca convertidos em numeros.
 FOREACH v_k IN ARRAY ARRAY['nfPedido','sequenciaCliente','nfDevolucao'] LOOP
  IF p_dados ? v_k AND jsonb_typeof(p_dados->v_k) IS DISTINCT FROM 'string' THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campos fiscais devem ser texto'; END IF;
 END LOOP;
 v_nf:=nullif(v_dev.json_completo->>'nfPedido','');
 v_seq:=nullif(v_dev.json_completo->>'sequenciaCliente','');
 IF (v_nf IS NOT NULL AND nullif(p_dados->>'nfPedido','') IS NOT NULL AND p_dados->>'nfPedido'<>v_nf)
 OR (v_seq IS NOT NULL AND nullif(p_dados->>'sequenciaCliente','') IS NOT NULL AND p_dados->>'sequenciaCliente'<>v_seq)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados fiscais divergem da devolucao'; END IF;
 v_nf:=coalesce(v_nf,p_dados->>'nfPedido'); v_seq:=coalesce(v_seq,p_dados->>'sequenciaCliente'); v_nfdev:=p_dados->>'nfDevolucao';
 IF v_nf IS NULL OR v_nf !~ '^[0-9]{1,12}$' OR v_seq IS NULL OR v_seq !~ '^[0-9]{1,12}$' OR v_nfdev IS NULL OR v_nfdev !~ '^[0-9]{1,12}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='NF do pedido, NF da devolucao e SEQ sao obrigatorias'; END IF;
 IF jsonb_typeof(p_dados->'pedidoNaoPago') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(p_dados->'formaPagamento') IS DISTINCT FROM 'string'
 OR jsonb_typeof(p_dados->'valorPedido') IS DISTINCT FROM 'string'
 OR jsonb_typeof(p_dados->'valorDevolvido') IS DISTINCT FROM 'string'
 OR (p_dados ? 'motivo' AND (jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 500))
 OR (p_dados ? 'observacao' AND (jsonb_typeof(p_dados->'observacao') IS DISTINCT FROM 'string' OR length(p_dados->>'observacao')>2000))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campos financeiros invalidos'; END IF;
 v_nao_pago:=(p_dados->>'pedidoNaoPago')::boolean; v_pag:=p_dados->>'formaPagamento'; v_vp:=p_dados->>'valorPedido'; v_vd:=p_dados->>'valorDevolvido';
 IF v_nao_pago THEN
  IF v_pag<>'Não pago (Compra cancelada)' OR v_vp<>'R$ 0,00 (Não pago)' OR v_vd<>v_vp THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Pedido nao pago exige valores zerados e modalidade correspondente'; END IF;
 ELSE
  IF v_pag NOT IN ('Crédito','PIX','PicPay','POS (Alimentação/Refeição)')
  OR bigmais_exp.moeda_centavos_exp(v_vp) IS NULL OR bigmais_exp.moeda_centavos_exp(v_vd) IS NULL
  OR bigmais_exp.moeda_centavos_exp(v_vp) NOT BETWEEN 1 AND 99999999999
  OR bigmais_exp.moeda_centavos_exp(v_vd) NOT BETWEEN 1 AND bigmais_exp.moeda_centavos_exp(v_vp)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Valores ou forma de pagamento invalidos'; END IF;
 END IF;
 v_motivo:=coalesce(p_dados->>'motivo','Estorno de devolução'); v_obs:=coalesce(p_dados->>'observacao','');
 v_ident:=bigmais_exp.novo_protocolo_est_exp();
 v_data:=to_char(clock_timestamp() AT TIME ZONE 'America/Sao_Paulo','DD/MM/YYYY "às" HH24:MI');
 v_json:=v_ident||jsonb_build_object('tipo','EST','status','Em andamento','dataSolicitacao',v_data,'loja',v_dev.loja,'solicitante',v_nome,
 'numeroPedido',v_dev.json_completo->>'numeroPedido','cliente',v_dev.json_completo->'cliente','motivo',v_motivo,'observacao',v_obs,'whatsappEnviado',false,
 'protocoloDevolucao',v_dev.protocolo,'nfPedido',v_nf,'nfDevolucao',v_nfdev,'sequenciaCliente',v_seq,'pedidoNaoPago',v_nao_pago,'formaPagamento',v_pag,
 'valorPedido',v_vp,'valorDevolvido',v_vd,'valorEstorno',v_vd,'produtos','[]'::jsonb,
 'endereco',jsonb_build_object('rua','VINCULADO À DEVOLUÇÃO '||v_dev.protocolo,'cep','','numero','','bairro','','cidade','','estado','','complemento',''));
 v_resumo:=(CASE WHEN v_nao_pago THEN '[PEDIDO NÃO PAGO] ' ELSE '' END)||'Pedido: '||v_vp||' | Devolvido: '||v_vd||' | NF Ped: '||v_nf||' | NF Dev: '||v_nfdev||' | SEQ: '||v_seq||' | Pagto: '||v_pag;
 INSERT INTO bigmais_exp.solicitacoes(id,protocolo,tipo,status,whatsapp_enviado,data_solicitacao,loja,solicitante,pedido,cliente,cpf,telefone,motivo,observacao_endereco,produtos_valores,json_completo)
 VALUES (v_ident->>'id',v_ident->>'protocolo','EST','Em andamento',false,v_data,v_dev.loja,v_nome,v_dev.pedido,v_dev.cliente,v_dev.cpf,v_dev.telefone,v_motivo,v_obs,v_resumo,v_json);
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 VALUES ('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_usuario,'criar_estorno',v_ident->>'protocolo','sucesso');
 RETURN v_ident||jsonb_build_object('sucesso',true,'status','Em andamento','protocoloDevolucao',v_dev.protocolo);
END $function$;

-- ACL anterior: {postgres=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_editar_dev_trc(p_protocolo text, p_revisao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u text; t text; pedido_n text; cli jsonb; ender jsonb; itens jsonb:='[]'; item jsonb; prod bigmais_exp.produtos%ROWTYPE; quant text; unidade_txt text; j jsonb; fiscal jsonb; resumo text; s bigmais_exp.solicitacoes%ROWTYPE; k text; v_anterior jsonb;
BEGIN
 SELECT a.usuario_id INTO u FROM bigmais_exp.acessos_auth_exp AS a WHERE a.auth_id=auth.uid() AND a.ativo;
 IF u IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operacao nao autorizada'; END IF;
 IF p_protocolo IS NULL OR length(p_protocolo)>100 OR p_revisao IS NULL OR p_revisao !~ '^[a-f0-9]{32}$'
 OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR length(p_dados::text)>40000
 OR (p_dados-ARRAY['numeroPedido','cliente','motivo','observacao','compraInteira','entregueEmLoja','endereco','produtos','nfPedido','sequenciaCliente'])<>'{}'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados de edicao invalidos'; END IF;
 SELECT * INTO s FROM bigmais_exp.solicitacoes AS x WHERE x.protocolo=p_protocolo AND x.tipo IN ('DEV','TRC') AND x.status='Em andamento'
 AND bigmais_exp.pode_exp('consultar',x.loja) AND bigmais_exp.pode_exp('editar_dev_trc',x.loja) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solicitacao indisponivel ou operacao nao autorizada'; END IF;
 IF md5(s.json_completo::text)<>p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Registro alterado. Recarregue antes de editar'; END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.solicitacoes AS e WHERE e.protocolo_devolucao=s.protocolo) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Existe estorno vinculado, inclusive historico'; END IF;
 t:=s.tipo; pedido_n:=p_dados->>'numeroPedido'; cli:=p_dados->'cliente';
 IF t IS NULL OR t NOT IN ('DEV','TRC') OR jsonb_typeof(p_dados->'numeroPedido') IS DISTINCT FROM 'string' OR pedido_n !~ '^[0-9]{1,20}$'
 OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 500
 OR jsonb_typeof(p_dados->'observacao') IS DISTINCT FROM 'string' OR length(p_dados->>'observacao')>2000
 OR jsonb_typeof(p_dados->'compraInteira') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_dados->'entregueEmLoja') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(cli) IS DISTINCT FROM 'object' OR (cli-ARRAY['nome','cpf','telefone'])<>'{}'::jsonb
 OR jsonb_typeof(cli->'nome') IS DISTINCT FROM 'string' OR length(btrim(cli->>'nome')) NOT BETWEEN 1 AND 160
 OR jsonb_typeof(cli->'cpf') IS DISTINCT FROM 'string' OR cli->>'cpf' !~ '^([0-9]{11}|[0-9]{14})$'
 OR jsonb_typeof(cli->'telefone') IS DISTINCT FROM 'string' OR cli->>'telefone' !~ '^[0-9]{10,11}$'
 OR (t='DEV' AND NOT (p_dados ?& ARRAY['nfPedido','sequenciaCliente']))
 OR (p_dados ? 'nfPedido' AND jsonb_typeof(p_dados->'nfPedido') IS DISTINCT FROM 'string') OR (p_dados ? 'sequenciaCliente' AND jsonb_typeof(p_dados->'sequenciaCliente') IS DISTINCT FROM 'string')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campos de solicitacao invalidos'; END IF;
 fiscal:=bigmais_exp.fiscal_dev_trc_exp(t,p_dados->>'nfPedido',p_dados->>'sequenciaCliente');
 ender:=p_dados->'endereco';
 IF p_dados->'entregueEmLoja'='true'::jsonb THEN
  ender:=jsonb_build_object('rua','ENTREGUE EM LOJA','cep','','numero','','bairro','','cidade','','estado','','complemento','');
 ELSE
  IF jsonb_typeof(ender) IS DISTINCT FROM 'object' OR (ender-ARRAY['rua','cep','numero','bairro','cidade','estado','complemento'])<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Endereco invalido'; END IF;
  FOREACH k IN ARRAY ARRAY['rua','cep','numero','bairro','cidade','estado','complemento'] LOOP
   IF jsonb_typeof(ender->k) IS DISTINCT FROM 'string' OR length(ender->>k) > (CASE WHEN k='complemento' THEN 500 ELSE 180 END) OR (k<>'complemento' AND btrim(ender->>k)='') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Endereco incompleto'; END IF;
  END LOOP;
 END IF;
 IF jsonb_typeof(p_dados->'produtos') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Produtos invalidos'; END IF;
 IF jsonb_array_length(p_dados->'produtos')>20 OR ((p_dados->'compraInteira'='true'::jsonb) IS DISTINCT FROM (jsonb_array_length(p_dados->'produtos')=0)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Quantidade de itens invalida'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_dados->'produtos') LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR (item-ARRAY['sku','quantidade'])<>'{}'::jsonb OR jsonb_typeof(item->'sku') IS DISTINCT FROM 'string' OR length(item->>'sku') NOT BETWEEN 1 AND 80 OR jsonb_typeof(item->'quantidade') IS DISTINCT FROM 'string' OR item->>'quantidade' !~ '^[0-9]{1,6}(,[0-9]{3})?$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Item invalido'; END IF;
  SELECT * INTO prod FROM bigmais_exp.produtos x WHERE x.sku=item->>'sku';
  IF NOT FOUND OR (SELECT count(*) FROM bigmais_exp.produtos x WHERE x.sku=item->>'sku')<>1 OR EXISTS(SELECT 1 FROM jsonb_array_elements(itens) z WHERE z->>'sku'=prod.sku) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SKU inexistente, ambiguo ou repetido'; END IF;
  quant:=item->>'quantidade'; unidade_txt:=CASE WHEN upper(prod.unidade) IN ('KG','PESO') THEN 'Kg' ELSE 'Un' END;
  IF replace(quant,',','.')::numeric<=0 OR (unidade_txt='Un' AND position(',' IN quant)>0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Quantidade invalida para a unidade'; END IF;
  itens:=itens||jsonb_build_array(jsonb_build_object('sku',prod.sku,'ean',prod.ean,'descricao',prod.descricao,'unidade',unidade_txt,'quantidade',quant));
 END LOOP;
 -- Mantem descricoes/EAN historicos quando a lista de itens nao foi alterada.
 SELECT coalesce(jsonb_agg(jsonb_build_object('sku',p.item->>'sku','quantidade',p.item->>'quantidade') ORDER BY p.ord),'[]'::jsonb) INTO v_anterior
 FROM jsonb_array_elements(s.json_completo->'produtos') WITH ORDINALITY AS p(item,ord);
 IF v_anterior=p_dados->'produtos' THEN itens:=s.json_completo->'produtos'; END IF;
 j:=(s.json_completo-ARRAY['nfPedido','sequenciaCliente'])||fiscal||jsonb_build_object('numeroPedido',pedido_n,'cliente',cli,'motivo',p_dados->>'motivo','observacao',p_dados->>'observacao','compraInteira',p_dados->'compraInteira','entregueEmLoja',p_dados->'entregueEmLoja','endereco',ender,'produtos',itens);
 IF j IS NOT DISTINCT FROM s.json_completo THEN
  RETURN jsonb_build_object('sucesso',true,'protocolo',s.protocolo,'revisao',p_revisao,'alterado',false);
 END IF;
 IF jsonb_array_length(itens)=0 THEN resumo:='COMPRA INTEIRA (Pedido #'||pedido_n||')'; ELSE SELECT string_agg((z->>'quantidade')||' '||(z->>'unidade')||' x '||(z->>'descricao')||' (SKU: '||(z->>'sku')||')',' | ' ORDER BY ord) INTO resumo FROM jsonb_array_elements(itens) WITH ORDINALITY a(z,ord); END IF;
 UPDATE bigmais_exp.solicitacoes SET pedido='#'||pedido_n,cliente=cli->>'nome',cpf=cli->>'cpf',telefone=cli->>'telefone',motivo=j->>'motivo',observacao_endereco=j->>'observacao',produtos_valores=resumo,json_completo=j WHERE protocolo=s.protocolo;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 VALUES ('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),u,'editar_dev_trc',s.protocolo,'sucesso');
 RETURN jsonb_build_object('sucesso',true,'protocolo',s.protocolo,'revisao',md5(j::text),'alterado',true);
END $function$;

-- ACL anterior: {postgres=X/postgres,authenticated=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_editar_estorno_dev815(p_protocolo text, p_revisao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s bigmais_exp.solicitacoes%rowtype; d bigmais_exp.solicitacoes%rowtype; u text; k text; nf text; seq text; nd text; pg text; vp text; vd text; np boolean; mot text; obs text; j jsonb; resumo text; campos text[]:=array['nfPedido','sequenciaCliente','nfDevolucao','pedidoNaoPago','formaPagamento','valorPedido','valorDevolvido','valorEstorno','motivo','observacao'];
begin
select a.usuario_id into u from bigmais_exp.acessos_auth_exp a where a.auth_id=auth.uid() and a.ativo for share;
if u is null then raise exception using errcode='42501',message='Operacao nao autorizada';end if;
if p_protocolo is null or length(p_protocolo)>100 or p_revisao is null or p_revisao !~ '^[a-f0-9]{32}$' or jsonb_typeof(p_dados) is distinct from 'object' or length(p_dados::text)>10000 or (p_dados-(array_remove(campos,'valorEstorno')))<>'{}'::jsonb then raise exception using errcode='22023',message='Dados invalidos';end if;
select * into s from bigmais_exp.solicitacoes x where x.protocolo=p_protocolo and x.tipo='EST' and x.status in ('Em andamento','Aguardando Financeiro') and x.comprovante_drive_id is null and bigmais_exp.pode_exp('consultar',x.loja) and bigmais_exp.pode_exp('editar_dev_trc',x.loja) and bigmais_exp.pode_exp('criar_estorno',x.loja) for update;
if not found then raise exception using errcode='42501',message='Estorno indisponivel para edicao';end if;
if md5(s.json_completo::text) is distinct from p_revisao then raise exception using errcode='40001',message='Registro alterado. Reabra a edicao';end if;
foreach k in array (array_remove(array_remove(campos,'pedidoNaoPago'),'valorEstorno')) loop
if jsonb_typeof(p_dados->k) is distinct from 'string' then raise exception using errcode='22023',message='Campo invalido';end if;end loop;
nf:=p_dados->>'nfPedido';seq:=p_dados->>'sequenciaCliente';nd:=p_dados->>'nfDevolucao';
if nf !~ '^[0-9]{1,12}$' or seq !~ '^[0-9]{1,12}$' or nd !~ '^[0-9]{1,12}$' then raise exception using errcode='22023',message='NF e SEQ invalidas';end if;
select * into d from bigmais_exp.solicitacoes x where x.protocolo=s.protocolo_devolucao and x.tipo='DEV';
if (nullif(d.json_completo->>'nfPedido','') is not null and nf<>d.json_completo->>'nfPedido') or (nullif(d.json_completo->>'sequenciaCliente','') is not null and seq<>d.json_completo->>'sequenciaCliente') then raise exception using errcode='22023',message='Dados fiscais herdados protegidos';end if;
if jsonb_typeof(p_dados->'pedidoNaoPago') is distinct from 'boolean' then raise exception using errcode='22023',message='Pagamento invalido';end if;
np:=(p_dados->>'pedidoNaoPago')::boolean;pg:=p_dados->>'formaPagamento';vp:=p_dados->>'valorPedido';vd:=p_dados->>'valorDevolvido';mot:=btrim(p_dados->>'motivo');obs:=p_dados->>'observacao';
if length(mot) not between 1 and 500 or length(obs)>2000 then raise exception using errcode='22023',message='Motivo ou observacao invalidos';end if;
if np then
if pg<>'Não pago (Compra cancelada)' or vp<>'R$ 0,00 (Não pago)' or vd<>vp then raise exception using errcode='22023',message='Pedido nao pago exige valores zerados';end if;
else
if pg not in ('Crédito','PIX','PicPay','POS (Alimentação/Refeição)') or bigmais_exp.moeda_centavos_exp(vp) is null or bigmais_exp.moeda_centavos_exp(vd) is null or bigmais_exp.moeda_centavos_exp(vp) not between 1 and 99999999999 or bigmais_exp.moeda_centavos_exp(vd) not between 1 and bigmais_exp.moeda_centavos_exp(vp) then raise exception using errcode='22023',message='Valores ou pagamento invalidos';end if;
end if;
j:=s.json_completo||p_dados||jsonb_build_object('motivo',mot,'valorEstorno',vd);
if j is distinct from s.json_completo then
resumo:=(case when np then '[PEDIDO NÃO PAGO] ' else '' end)||'Pedido: '||vp||' | Devolvido: '||vd||' | NF Ped: '||nf||' | NF Dev: '||nd||' | SEQ: '||seq||' | Pagto: '||pg;
update bigmais_exp.solicitacoes set json_completo=j,motivo=mot,observacao_endereco=obs,produtos_valores=resumo where protocolo=s.protocolo;
insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) values('exp-rpc-'||gen_random_uuid(),clock_timestamp(),u,'editar_estorno',s.protocolo,jsonb_build_object('status',s.status,'antes',(select jsonb_object_agg(key,value) from jsonb_each(s.json_completo) where key=any(campos)),'depois',p_dados||jsonb_build_object('valorEstorno',vd))::text);
end if;
return jsonb_build_object('sucesso',true,'protocolo',s.protocolo,'status',s.status,'revisao',md5(j::text),'alterado',j is distinct from s.json_completo);
end $function$;

-- ACL anterior: {postgres=X/postgres,authenticated=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_editar_fiscal_devolucao(p_protocolo text, p_revisao text, p_nf text, p_seq text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_usuario text; s bigmais_exp.solicitacoes%ROWTYPE; j jsonb;
BEGIN
 SELECT a.usuario_id INTO v_usuario FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=auth.uid() AND a.ativo;
 IF v_usuario IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operacao nao autorizada'; END IF;
 IF p_protocolo IS NULL OR length(p_protocolo)>100 OR p_revisao IS NULL OR p_revisao !~ '^[a-f0-9]{32}$'
 OR (p_nf IS NOT NULL AND p_nf !~ '^([0-9]{1,12})?$') OR (p_seq IS NOT NULL AND p_seq !~ '^([0-9]{1,12})?$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados fiscais ou revisao invalidos'; END IF;
 SELECT * INTO s FROM bigmais_exp.solicitacoes x WHERE x.protocolo=p_protocolo AND x.tipo='DEV' AND x.status='Em andamento'
 AND bigmais_exp.pode_exp('consultar',x.loja) AND bigmais_exp.pode_exp('editar_dev_trc',x.loja) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Devolucao indisponivel ou operacao nao autorizada'; END IF;
 IF md5(s.json_completo::text)<>p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Registro alterado. Recarregue antes de editar'; END IF;
 j:=s.json_completo-'nfPedido'-'sequenciaCliente';
 IF coalesce(p_nf,'')<>'' THEN j:=j||jsonb_build_object('nfPedido',p_nf); END IF;
 IF coalesce(p_seq,'')<>'' THEN j:=j||jsonb_build_object('sequenciaCliente',p_seq); END IF;
 IF j IS DISTINCT FROM s.json_completo THEN
  UPDATE bigmais_exp.solicitacoes SET json_completo=j WHERE protocolo=s.protocolo;
  INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
  VALUES ('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_usuario,'editar_fiscal_devolucao',s.protocolo,'sucesso');
 END IF;
 RETURN jsonb_build_object('sucesso',true,'protocolo',s.protocolo,'nfPedido',coalesce(j->>'nfPedido',''),'sequenciaCliente',coalesce(j->>'sequenciaCliente',''),'revisao',md5(j::text));
END $function$;

-- ACL anterior: {postgres=X/postgres,authenticated=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_conversao(p_protocolo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE j jsonb;
BEGIN
 SELECT jsonb_build_object('protocolo',s.protocolo,'tipo',s.tipo,'nfPedido',coalesce(s.json_completo->>'nfPedido',''),'sequenciaCliente',coalesce(s.json_completo->>'sequenciaCliente',''),'revisao',md5(s.json_completo::text)) INTO j FROM bigmais_exp.solicitacoes s WHERE s.protocolo=p_protocolo AND s.tipo IN ('DEV','TRC') AND s.status='Em andamento' AND bigmais_exp.pode_exp('editar_dev_trc',s.loja);
 IF j IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solicitacao indisponivel ou operacao nao autorizada'; END IF;
 RETURN j;
END $function$;

-- ACL anterior: {postgres=X/postgres,authenticated=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_criacao_estorno(p_protocolo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE v_resultado jsonb;
BEGIN
 SELECT jsonb_build_object('protocoloDevolucao',d.protocolo,'loja',d.loja,'pedido',d.pedido,
 'nfPedido',coalesce(d.json_completo->>'nfPedido',''),'sequenciaCliente',coalesce(d.json_completo->>'sequenciaCliente',''),
 'nfPendente',coalesce(d.json_completo->>'nfPedido','')='', 'seqPendente',coalesce(d.json_completo->>'sequenciaCliente','')='',
 'revisao',md5(d.json_completo::text)) INTO v_resultado
 FROM bigmais_exp.solicitacoes AS d
 WHERE d.protocolo=p_protocolo AND d.tipo='DEV' AND d.status='Concluída'
 AND bigmais_exp.pode_exp('consultar',d.loja) AND bigmais_exp.pode_exp('criar_estorno',d.loja)
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.solicitacoes AS e WHERE e.tipo='EST' AND e.protocolo_devolucao=d.protocolo AND e.status<>'Cancelada');
 IF v_resultado IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Devolucao indisponivel ou operacao nao autorizada'; END IF;
 RETURN v_resultado;
END $function$;

-- ACL anterior: {postgres=X/postgres,authenticated=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_edicao_dev_trc(p_protocolo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE v_resultado jsonb;
BEGIN
 SELECT jsonb_build_object('protocolo',s.protocolo,'tipo',s.tipo,'loja',s.loja,'revisao',md5(s.json_completo::text),
  'dados',jsonb_build_object('numeroPedido',s.json_completo->>'numeroPedido','cliente',s.json_completo->'cliente',
   'motivo',s.json_completo->>'motivo','observacao',coalesce(s.json_completo->>'observacao',''),
   'compraInteira',s.json_completo->'compraInteira','entregueEmLoja',s.json_completo->'entregueEmLoja',
   'endereco',s.json_completo->'endereco','produtos',coalesce((SELECT jsonb_agg(jsonb_build_object('sku',p.item->>'sku','quantidade',p.item->>'quantidade','descricao',p.item->>'descricao','unidade',p.item->>'unidade') ORDER BY p.ord) FROM jsonb_array_elements(s.json_completo->'produtos') WITH ORDINALITY AS p(item,ord)),'[]'::jsonb))
   || CASE WHEN s.tipo='DEV' THEN jsonb_build_object('nfPedido',coalesce(s.json_completo->>'nfPedido',''),'sequenciaCliente',coalesce(s.json_completo->>'sequenciaCliente','')) ELSE '{}'::jsonb END)
 INTO v_resultado FROM bigmais_exp.solicitacoes AS s
 WHERE s.protocolo=p_protocolo AND s.tipo IN ('DEV','TRC') AND s.status='Em andamento'
 AND bigmais_exp.pode_exp('consultar',s.loja) AND bigmais_exp.pode_exp('editar_dev_trc',s.loja)
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.solicitacoes AS e WHERE e.protocolo_devolucao=s.protocolo);
 IF v_resultado IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solicitacao indisponivel ou operacao nao autorizada'; END IF;
 RETURN v_resultado;
END $function$;

-- ACL anterior: {postgres=X/postgres,authenticated=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_edicao_estorno_dev815(p_protocolo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s bigmais_exp.solicitacoes%rowtype; d bigmais_exp.solicitacoes%rowtype; nf text; seq text;
begin
select * into s from bigmais_exp.solicitacoes x where x.protocolo=p_protocolo and x.tipo='EST' and x.status in ('Em andamento','Aguardando Financeiro') and x.comprovante_drive_id is null and bigmais_exp.pode_exp('consultar',x.loja) and bigmais_exp.pode_exp('editar_dev_trc',x.loja) and bigmais_exp.pode_exp('criar_estorno',x.loja);
if not found then raise exception using errcode='42501',message='Edicao de estorno indisponivel';end if;
select * into d from bigmais_exp.solicitacoes x where x.protocolo=s.protocolo_devolucao and x.tipo='DEV';
nf:=nullif(d.json_completo->>'nfPedido','');seq:=nullif(d.json_completo->>'sequenciaCliente','');
return public.bigmais_exp_documento52(s.protocolo)||jsonb_build_object('nfHerdada',nf,'seqHerdada',seq,'pedidoNaoPago',coalesce(s.json_completo->>'pedidoNaoPago'='true',s.json_completo->>'formaPagamento'='Não pago (Compra cancelada)',false));
end $function$;

-- ACL anterior: {postgres=X/postgres,authenticated=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_fiscal_devolucao(p_protocolo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE r jsonb;
BEGIN
 SELECT jsonb_build_object('protocolo',s.protocolo,'nfPedido',coalesce(s.json_completo->>'nfPedido',''),
 'sequenciaCliente',coalesce(s.json_completo->>'sequenciaCliente',''),'revisao',md5(s.json_completo::text)) INTO r
 FROM bigmais_exp.solicitacoes s WHERE s.protocolo=p_protocolo AND s.tipo='DEV' AND s.status='Em andamento'
 AND bigmais_exp.pode_exp('editar_dev_trc',s.loja);
 IF r IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Devolucao indisponivel ou operacao nao autorizada'; END IF;
 RETURN r;
END $function$;

-- ACL anterior: {postgres=X/postgres,service_role=X/postgres}
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_homologar_v2(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '55s'
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;r jsonb; v_id bigint; v_reg bigmais_exp.importacoes_pedidos%ROWTYPE; v_nome text;
BEGIN
 IF bigmais_exp.producao_piloto_real_ativo() THEN
  IF p_confirmacao IS DISTINCT FROM 'EXP' OR p_hash_completo IS NULL OR p_hash_rotas IS NULL OR p_hash_completo !~ '^[0-9a-f]{64}$' OR p_hash_rotas !~ '^[0-9a-f]{64}$' OR p_hash_completo=p_hash_rotas THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada';END IF;
  v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'importar');
  PERFORM pg_advisory_xact_lock(6192026,2);
  PERFORM bigmais_exp.producao_exigir_lote_v2(v_acesso,p_lote);
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x->'pedido'->>'pedido_id' IN ('999999999001','999999999002') OR (x->'pedido'->>'pedido_id' BETWEEN '999999990001' AND '999999990096' AND length(x->'pedido'->>'pedido_id')=12)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Identificador reservado à massa fictícia';END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos imp WHERE imp.hash_completo=p_hash_completo AND imp.hash_rotas=p_hash_rotas AND imp.resumo->>'origem' IS DISTINCT FROM 'OPERACAO_OFICIAL_V1') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Lote de outra origem operacional';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x JOIN bigmais_exp.pedidos p ON p.loja_id=x->'pedido'->>'loja_id' AND p.pedido_id=x->'pedido'->>'pedido_id' LEFT JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id WHERE NOT bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Pedido pertence a outro conjunto de dados';END IF;
  r:=public.bigmais_exp_producao_importar_servidor_v2(p_auth_id,p_session_id,p_confirmacao,p_hash_completo,p_hash_rotas,p_revisao,p_lote);
  v_id:=(r->>'importacao_id')::bigint;
  IF NOT coalesce((r->>'reenvio')::boolean,false) THEN
   UPDATE bigmais_exp.importacoes_pedidos SET resumo=resumo||jsonb_build_object('origem','OPERACAO_OFICIAL_V1','lojas_oficiais',(SELECT jsonb_agg(loja ORDER BY loja) FROM (SELECT DISTINCT x->'pedido'->>'loja_id' loja FROM jsonb_array_elements(p_lote) x) t)) WHERE id=v_id AND status='CONCLUIDA';
  END IF;
  SELECT * INTO STRICT v_reg FROM bigmais_exp.importacoes_pedidos WHERE id=v_id AND status='CONCLUIDA' AND resumo->>'origem'='OPERACAO_OFICIAL_V1';
  SELECT u.nome INTO v_nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_reg.iniciado_por;
  RETURN r||jsonb_build_object('importacao_id',v_id::text,'concluido_em',v_reg.concluido_em,'responsavel',coalesce(v_nome,v_reg.iniciado_por),'homologacao',true,'piloto_real',true);
 END IF;
 RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação oficial não habilitada';
END $function$;

-- ACL anterior: {postgres=X/postgres}
CREATE OR REPLACE FUNCTION bigmais_exp.fiscal_dev_trc_exp(p_tipo text, p_nf text, p_seq text)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE j jsonb:='{}';
BEGIN
 IF p_tipo IS NULL OR p_tipo NOT IN ('DEV','TRC') OR (p_nf IS NOT NULL AND p_nf !~ '^([0-9]{1,12})?$') OR (p_seq IS NOT NULL AND p_seq !~ '^([0-9]{1,12})?$') OR (p_tipo='TRC' AND (coalesce(p_nf,'')<>'' OR coalesce(p_seq,'')<>'')) THEN
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campos fiscais invalidos para a modalidade'; END IF;
 IF p_tipo='DEV' AND coalesce(p_nf,'')<>'' THEN j:=j||jsonb_build_object('nfPedido',p_nf); END IF;
 IF p_tipo='DEV' AND coalesce(p_seq,'')<>'' THEN j:=j||jsonb_build_object('sequenciaCliente',p_seq); END IF;
 RETURN j;
END $function$;

-- ACL anterior: {postgres=X/postgres}
CREATE OR REPLACE FUNCTION bigmais_exp.importar_pedidos_lote_v1(p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_ator text, p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
 v_imp bigint; v_prev bigint; v_hash text; v_ja bigmais_exp.importacoes_pedidos%ROWTYPE;
 v_p jsonb; v_item jsonb; v_pk bigint; v_n int; v_ni int:=0; v_novos int:=0; v_alterados int:=0; v_iguais int:=0; v_sem_catalogo int:=0;
 h bigmais_exp.pedidos%ROWTYPE; old_h bigmais_exp.pedidos%ROWTYPE;
 d bigmais_exp.pedidos_detalhes%ROWTYPE; old_d bigmais_exp.pedidos_detalhes%ROWTYPE;
 i bigmais_exp.pedidos_itens%ROWTYPE; old_i bigmais_exp.pedidos_itens%ROWTYPE;
 v_header jsonb; v_old_header jsonb; v_det jsonb; v_old_det jsonb; v_ih jsonb; v_old_ih jsonb; v_delta jsonb; v_item_delta jsonb; v_resumo jsonb;
 v_new boolean; v_changed boolean; v_count int;
BEGIN
 IF current_user <> 'postgres' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importador interno não autorizado'; END IF;
 IF p_hash_completo IS NULL OR p_hash_completo !~ '^[0-9a-f]{64}$' OR p_hash_rotas IS NULL OR p_hash_rotas !~ '^[0-9a-f]{64}$' OR p_revisao IS NULL OR p_revisao<0 OR p_ator IS NULL OR length(btrim(p_ator)) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Identificação do lote inválida'; END IF;
 IF jsonb_typeof(p_lote) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Lote inválido'; END IF;
 v_n:=jsonb_array_length(p_lote);
 IF v_n NOT BETWEEN 1 AND 2000 OR octet_length(p_lote::text)>30000000 THEN RAISE EXCEPTION 'Limite de lote excedido'; END IF;
 v_hash:=encode(sha256(convert_to(p_lote::text,'UTF8')),'hex');
 PERFORM pg_advisory_xact_lock(6192026,2);
 LOCK TABLE bigmais_exp.importacoes_pedidos,bigmais_exp.pedidos,bigmais_exp.pedidos_detalhes,bigmais_exp.pedidos_itens,bigmais_exp.pedidos_historico IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO v_ja FROM bigmais_exp.importacoes_pedidos WHERE hash_completo=p_hash_completo AND hash_rotas=p_hash_rotas AND status='CONCLUIDA';
 IF FOUND THEN
  IF v_ja.resumo->>'hash_lote' IS DISTINCT FROM v_hash THEN RAISE EXCEPTION 'Par de arquivos já registrado com conteúdo diferente'; END IF;
  RETURN v_ja.resumo||jsonb_build_object('importacao_id',v_ja.id,'reenvio',true);
 END IF;
 SELECT coalesce(max(id),0) INTO v_prev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 IF v_prev<>p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Prévia desatualizada: revise o lote novamente'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x GROUP BY x->'pedido'->>'loja_id',x->'pedido'->>'pedido_id' HAVING count(*)>1) THEN RAISE EXCEPTION 'Pedido duplicado no lote'; END IF;
 INSERT INTO bigmais_exp.importacoes_pedidos(hash_completo,hash_rotas,iniciado_por,status) VALUES(p_hash_completo,p_hash_rotas,btrim(p_ator),'PROCESSANDO') RETURNING id INTO v_imp;
 FOR v_p IN SELECT value FROM jsonb_array_elements(p_lote) LOOP
  IF jsonb_typeof(v_p) IS DISTINCT FROM 'object' OR (v_p - ARRAY['pedido','detalhes','itens']::text[]) <> '{}'::jsonb OR jsonb_typeof(v_p->'pedido') IS DISTINCT FROM 'object' OR jsonb_typeof(v_p->'detalhes') IS DISTINCT FROM 'object' OR jsonb_typeof(v_p->'itens') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Estrutura de pedido inválida'; END IF;
  IF ((v_p->'pedido') - ARRAY['loja_id','pedido_id','pedido_erp','data_pedido','data_prevista','status_origem','modalidade','rota','turno','hora_prevista_inicio','hora_prevista_fim','opcao_troca','nota_fiscal','data_nota_fiscal','valor_original','valor_origem','taxa_origem','desconto_promocao','desconto_cupom','desconto_total_produtos','desconto_frete','cashback']::text[])<>'{}'::jsonb OR ((v_p->'detalhes') - ARRAY['forma_pagamento','status_pagamento','motivo_cancelamento']::text[])<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos de pedido não autorizados'; END IF;
  IF jsonb_array_length(v_p->'itens') NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Quantidade de linhas inválida'; END IF;
  v_ni:=v_ni+jsonb_array_length(v_p->'itens'); IF v_ni>50000 THEN RAISE EXCEPTION 'Limite de itens excedido'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(v_p->'itens') x GROUP BY x->>'sku' HAVING count(*)>1) THEN RAISE EXCEPTION 'SKU repetido no pedido; revisão necessária'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each(v_p->'pedido') x WHERE x.key=ANY(ARRAY['valor_original','valor_origem','taxa_origem','desconto_promocao','desconto_cupom','desconto_total_produtos','desconto_frete','cashback']::text[]) AND x.value<>'null'::jsonb AND (jsonb_typeof(x.value)<>'string' OR x.value#>>'{}' !~ '^[0-9]{1,12}(\.[0-9]{1,2})?$')) THEN RAISE EXCEPTION 'Valor monetário inválido'; END IF;
  h:=jsonb_populate_record(NULL::bigmais_exp.pedidos,v_p->'pedido');
  d:=jsonb_populate_record(NULL::bigmais_exp.pedidos_detalhes,v_p->'detalhes');
  IF h.loja_id IS NULL OR h.pedido_id IS NULL OR h.pedido_id !~ '^[0-9]{1,24}$' OR h.data_pedido IS NULL OR h.data_prevista IS NULL OR h.status_origem IS NULL OR h.status_origem NOT IN ('ENTREGUE','CANCELADO','PAGAMENTO AUTORIZADO','PRONTO PARA ENTREGA','EM SEPARACAO','EM FATURAMENTO','DISPONIVEL PARA RETIRADA','AGUARDANDO LIBERACAO') OR h.modalidade IS NULL OR h.modalidade NOT IN ('ENTREGA','RETIRADA') THEN RAISE EXCEPTION 'Cabeçalho inválido'; END IF;
  SELECT * INTO old_h FROM bigmais_exp.pedidos WHERE loja_id=h.loja_id AND pedido_id=h.pedido_id FOR UPDATE;
  v_new:=NOT FOUND; v_header:=to_jsonb(h) - ARRAY['id','criado_em','atualizado_em','ultima_importacao_id','arquivo_id','arquivado_em']::text[];
  v_old_header:=NULL;v_old_det:=NULL;v_item_delta:='[]'::jsonb;
  v_det:=to_jsonb(d)-ARRAY['pedido_pk','nome_cliente']::text[];
  IF v_new THEN
   INSERT INTO bigmais_exp.pedidos(loja_id,pedido_id,pedido_erp,data_pedido,data_prevista,status_origem,modalidade,rota,turno,hora_prevista_inicio,hora_prevista_fim,opcao_troca,nota_fiscal,data_nota_fiscal,valor_original,valor_origem,taxa_origem,desconto_promocao,desconto_cupom,desconto_total_produtos,desconto_frete,cashback,ultima_importacao_id) VALUES(h.loja_id,h.pedido_id,h.pedido_erp,h.data_pedido,h.data_prevista,h.status_origem,h.modalidade,h.rota,h.turno,h.hora_prevista_inicio,h.hora_prevista_fim,h.opcao_troca,h.nota_fiscal,h.data_nota_fiscal,h.valor_original,h.valor_origem,h.taxa_origem,h.desconto_promocao,h.desconto_cupom,h.desconto_total_produtos,h.desconto_frete,h.cashback,v_imp) RETURNING id INTO v_pk;
   INSERT INTO bigmais_exp.pedidos_detalhes(pedido_pk,forma_pagamento,status_pagamento,motivo_cancelamento) VALUES(v_pk,d.forma_pagamento,d.status_pagamento,d.motivo_cancelamento);
   v_changed:=true;v_novos:=v_novos+1;
  ELSE
   v_pk:=old_h.id;
   IF old_h.arquivo_id IS NOT NULL THEN RAISE EXCEPTION 'Pedido arquivado exige recuperação controlada'; END IF;
   IF old_h.data_pedido IS DISTINCT FROM h.data_pedido OR (old_h.status_origem IN ('ENTREGUE','CANCELADO') AND old_h.status_origem<>h.status_origem) THEN RAISE EXCEPTION 'Identidade ou situação final divergente; revisão necessária'; END IF;
   IF EXISTS(SELECT 1 FROM bigmais_exp.pedidos_itens t WHERE t.pedido_pk=v_pk AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_p->'itens') x WHERE x->>'chave_item'=t.chave_item)) THEN RAISE EXCEPTION 'Item ausente na reimportação; não será excluído automaticamente'; END IF;
   v_old_header:=to_jsonb(old_h)-ARRAY['id','criado_em','atualizado_em','ultima_importacao_id','arquivo_id','arquivado_em']::text[];
   SELECT * INTO old_d FROM bigmais_exp.pedidos_detalhes WHERE pedido_pk=v_pk;
   IF FOUND THEN v_old_det:=to_jsonb(old_d)-ARRAY['pedido_pk','nome_cliente']::text[]; END IF;
   v_changed:=v_header IS DISTINCT FROM v_old_header OR v_det IS DISTINCT FROM v_old_det;
   IF v_header IS DISTINCT FROM v_old_header THEN UPDATE bigmais_exp.pedidos SET pedido_erp=h.pedido_erp,data_pedido=h.data_pedido,data_prevista=h.data_prevista,status_origem=h.status_origem,modalidade=h.modalidade,rota=h.rota,turno=h.turno,hora_prevista_inicio=h.hora_prevista_inicio,hora_prevista_fim=h.hora_prevista_fim,opcao_troca=h.opcao_troca,nota_fiscal=h.nota_fiscal,data_nota_fiscal=h.data_nota_fiscal,valor_original=h.valor_original,valor_origem=h.valor_origem,taxa_origem=h.taxa_origem,desconto_promocao=h.desconto_promocao,desconto_cupom=h.desconto_cupom,desconto_total_produtos=h.desconto_total_produtos,desconto_frete=h.desconto_frete,cashback=h.cashback WHERE id=v_pk; END IF;
   IF v_det IS DISTINCT FROM v_old_det THEN INSERT INTO bigmais_exp.pedidos_detalhes(pedido_pk,forma_pagamento,status_pagamento,motivo_cancelamento) VALUES(v_pk,d.forma_pagamento,d.status_pagamento,d.motivo_cancelamento) ON CONFLICT(pedido_pk) DO UPDATE SET forma_pagamento=excluded.forma_pagamento,status_pagamento=excluded.status_pagamento,motivo_cancelamento=excluded.motivo_cancelamento; END IF;
  END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(v_p->'itens') LOOP
   IF jsonb_typeof(v_item) IS DISTINCT FROM 'object' OR (v_item-ARRAY['chave_item','sku','ean','descricao','unidade','qtd_original','qtd_origem','preco_venda','valor_original','valor_origem','desconto','observacao','item_incluido','item_cortado','motivo_corte','item_ajustado','motivo_ajuste','categorias','marca','promocao','promocao_vinculada']::text[])<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos de item não autorizados'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_each(v_item) x WHERE x.key=ANY(ARRAY['qtd_original','qtd_origem','preco_venda','valor_original','valor_origem','desconto']) AND x.value<>'null'::jsonb AND (jsonb_typeof(x.value)<>'string' OR x.value#>>'{}' !~ CASE WHEN x.key IN ('qtd_original','qtd_origem') THEN '^[0-9]{1,11}(\.[0-9]{1,3})?$' WHEN x.key='preco_venda' THEN '^[0-9]{1,10}(\.[0-9]{1,4})?$' ELSE '^[0-9]{1,12}(\.[0-9]{1,2})?$' END)) THEN RAISE EXCEPTION 'Quantidade ou valor de item inválido'; END IF;
   i:=jsonb_populate_record(NULL::bigmais_exp.pedidos_itens,v_item);
   IF i.sku IS NULL OR i.sku !~ '^[0-9]{1,32}$' OR i.chave_item IS DISTINCT FROM 'sku:'||i.sku OR i.descricao IS NULL OR length(btrim(i.descricao))=0 OR i.unidade IS NULL OR i.unidade NOT IN ('UN','KG') OR i.qtd_origem IS NULL OR i.qtd_origem<0 OR (i.unidade='UN' AND (i.qtd_origem<>trunc(i.qtd_origem) OR (i.qtd_original<>trunc(i.qtd_original) AND i.item_ajustado IS DISTINCT FROM true))) THEN RAISE EXCEPTION 'Item inválido'; END IF;
   SELECT count(*),min(p.id),min(p.departamento) INTO v_count,i.produto_id,i.departamento FROM bigmais_exp.produtos p WHERE p.sku=i.sku;
   IF v_count>1 THEN RAISE EXCEPTION 'SKU ambíguo no catálogo'; END IF;
   IF v_count=0 THEN v_sem_catalogo:=v_sem_catalogo+1; END IF;
   SELECT * INTO old_i FROM bigmais_exp.pedidos_itens WHERE pedido_pk=v_pk AND chave_item=i.chave_item FOR UPDATE;
   v_ih:=to_jsonb(i) - ARRAY['id','pedido_pk','atualizado_em']::text[];
   IF NOT FOUND THEN
    INSERT INTO bigmais_exp.pedidos_itens(pedido_pk,produto_id,departamento,chave_item,sku,ean,descricao,unidade,qtd_original,qtd_origem,preco_venda,valor_original,valor_origem,desconto,observacao,item_incluido,item_cortado,motivo_corte,item_ajustado,motivo_ajuste,categorias,marca,promocao,promocao_vinculada) VALUES(v_pk,i.produto_id,i.departamento,i.chave_item,i.sku,i.ean,i.descricao,i.unidade,i.qtd_original,i.qtd_origem,i.preco_venda,i.valor_original,i.valor_origem,i.desconto,i.observacao,i.item_incluido,i.item_cortado,i.motivo_corte,i.item_ajustado,i.motivo_ajuste,i.categorias,i.marca,i.promocao,i.promocao_vinculada);
    v_changed:=true;
    v_item_delta:=v_item_delta||jsonb_build_array(jsonb_build_object('chave',i.chave_item,'tipo','ADICIONADO','qtd',i.qtd_origem,'cortado',i.item_cortado));
   ELSE
    v_old_ih:=to_jsonb(old_i)-ARRAY['id','pedido_pk','atualizado_em']::text[];
    IF v_ih IS DISTINCT FROM v_old_ih THEN
     UPDATE bigmais_exp.pedidos_itens SET produto_id=i.produto_id,departamento=i.departamento,sku=i.sku,ean=i.ean,descricao=i.descricao,unidade=i.unidade,qtd_original=i.qtd_original,qtd_origem=i.qtd_origem,preco_venda=i.preco_venda,valor_original=i.valor_original,valor_origem=i.valor_origem,desconto=i.desconto,observacao=i.observacao,item_incluido=i.item_incluido,item_cortado=i.item_cortado,motivo_corte=i.motivo_corte,item_ajustado=i.item_ajustado,motivo_ajuste=i.motivo_ajuste,categorias=i.categorias,marca=i.marca,promocao=i.promocao,promocao_vinculada=i.promocao_vinculada,atualizado_em=now() WHERE id=old_i.id;
     v_changed:=true;
     v_item_delta:=v_item_delta||jsonb_build_array(jsonb_build_object('chave',i.chave_item,'tipo','ALTERADO','qtd_anterior',old_i.qtd_origem,'qtd',i.qtd_origem,'cortado_anterior',old_i.item_cortado,'cortado',i.item_cortado,'campos',(SELECT coalesce(jsonb_agg(k ORDER BY k),'[]'::jsonb) FROM jsonb_object_keys(v_ih) k WHERE v_ih->k IS DISTINCT FROM v_old_ih->k)));
    END IF;
   END IF;
  END LOOP;
  UPDATE bigmais_exp.pedidos SET ultima_importacao_id=v_imp,atualizado_em=CASE WHEN v_changed THEN now() ELSE atualizado_em END WHERE id=v_pk;
  IF v_changed THEN
   v_delta:=jsonb_build_object('status_anterior',old_h.status_origem,'status_atual',h.status_origem,'campos_pedido',(SELECT coalesce(jsonb_agg(k ORDER BY k),'[]'::jsonb) FROM jsonb_object_keys(v_header) k WHERE v_header->k IS DISTINCT FROM v_old_header->k),'campos_detalhes',(SELECT coalesce(jsonb_agg(k ORDER BY k),'[]'::jsonb) FROM jsonb_object_keys(v_det) k WHERE v_det->k IS DISTINCT FROM v_old_det->k),'itens',v_item_delta);
   INSERT INTO bigmais_exp.pedidos_historico(pedido_pk,importacao_id,tipo,alteracoes) VALUES(v_pk,v_imp,CASE WHEN v_new THEN 'CRIADO' ELSE 'ATUALIZADO' END,v_delta);
   IF NOT v_new THEN v_alterados:=v_alterados+1; END IF;
  ELSE v_iguais:=v_iguais+1; END IF;
 END LOOP;
 v_resumo:=jsonb_build_object('hash_lote',v_hash,'pedidos',v_n,'itens',v_ni,'novos',v_novos,'alterados',v_alterados,'inalterados',v_iguais,'itens_sem_catalogo',v_sem_catalogo);
 UPDATE bigmais_exp.importacoes_pedidos SET status='CONCLUIDA',concluido_em=now(),resumo=v_resumo WHERE id=v_imp;
 RETURN v_resumo||jsonb_build_object('importacao_id',v_imp,'reenvio',false);
END $function$;

-- A tabela de dados privados e os registros importados não serão apagados.

SET check_function_bodies=on;
ALTER TABLE bigmais_exp."acessos_auth_exp" ADD CONSTRAINT "acessos_auth_exp_pkey" PRIMARY KEY (auth_id);
ALTER TABLE bigmais_exp."acessos_entregador_exp" ADD CONSTRAINT "acessos_entregador_exp_pkey" PRIMARY KEY (auth_id);
ALTER TABLE bigmais_exp."agenda_alteracoes_v1" ADD CONSTRAINT "agenda_alteracoes_v1_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."agenda_externa_eventos_v1" ADD CONSTRAINT "agenda_externa_eventos_v1_pkey" PRIMARY KEY (google_id);
ALTER TABLE bigmais_exp."agenda_externa_vinculos_v1" ADD CONSTRAINT "agenda_externa_vinculos_v1_pkey" PRIMARY KEY (pessoa_id);
ALTER TABLE bigmais_exp."ativacoes_funcionario50" ADD CONSTRAINT "ativacoes_funcionario50_pkey" PRIMARY KEY (auth_id);
ALTER TABLE bigmais_exp."auditoria" ADD CONSTRAINT "auditoria_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."cargos_funcionais" ADD CONSTRAINT "cargos_funcionais_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."cargos_funcionais_alias" ADD CONSTRAINT "cargos_funcionais_alias_pkey" PRIMARY KEY (nome_chave);
ALTER TABLE bigmais_exp."cargos_funcionais_historico" ADD CONSTRAINT "cargos_funcionais_historico_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."catalogo_permissoes_exp" ADD CONSTRAINT "catalogo_permissoes_exp_pkey" PRIMARY KEY (codigo);
ALTER TABLE bigmais_exp."codigos_acesso" ADD CONSTRAINT "codigos_acesso_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."colaboradores_registros_historico_v1" ADD CONSTRAINT "colaboradores_registros_historico_v1_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."colaboradores_vinculos" ADD CONSTRAINT "colaboradores_vinculos_pkey" PRIMARY KEY (pessoa_id);
ALTER TABLE bigmais_exp."colaboradores_vinculos_historico" ADD CONSTRAINT "colaboradores_vinculos_historico_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."competencias_entregas" ADD CONSTRAINT "competencias_entregas_pkey" PRIMARY KEY (mes);
ALTER TABLE bigmais_exp."competencias_entregas_historico_v1" ADD CONSTRAINT "competencias_entregas_historico_v1_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_pkey" PRIMARY KEY (mes, loja_id);
ALTER TABLE bigmais_exp."consulta_ficticia5_sessoes" ADD CONSTRAINT "consulta_ficticia5_sessoes_pkey" PRIMARY KEY (token_hash);
ALTER TABLE bigmais_exp."consulta_ficticia5_tentativas" ADD CONSTRAINT "consulta_ficticia5_tentativas_pkey" PRIMARY KEY (nome);
ALTER TABLE bigmais_exp."contas_teste_arquivadas_dev89" ADD CONSTRAINT "contas_teste_arquivadas_dev89_pkey" PRIMARY KEY (auth_id);
ALTER TABLE bigmais_exp."entregadores" ADD CONSTRAINT "entregadores_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."entregas_excluidas" ADD CONSTRAINT "entregas_excluidas_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."ferias_regras_v1" ADD CONSTRAINT "ferias_regras_v1_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."importacao_solicitacoes_legado" ADD CONSTRAINT "importacao_solicitacoes_legado_pkey" PRIMARY KEY (protocolo);
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."lancamentos_entregas" ADD CONSTRAINT "lancamentos_entregas_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."limite_fila_reset_dev819" ADD CONSTRAINT "limite_fila_reset_dev819_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."logins_exp" ADD CONSTRAINT "logins_exp_pkey" PRIMARY KEY (login);
ALTER TABLE bigmais_exp."lojas" ADD CONSTRAINT "lojas_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."modelos_perfil_exp" ADD CONSTRAINT "modelos_perfil_exp_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."pedidos_detalhes" ADD CONSTRAINT "pedidos_detalhes_pkey" PRIMARY KEY (pedido_pk);
ALTER TABLE bigmais_exp."pedidos_historico" ADD CONSTRAINT "pedidos_historico_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."pereciveis_acougue" ADD CONSTRAINT "pereciveis_acougue_pkey" PRIMARY KEY (sku);
ALTER TABLE bigmais_exp."perfil_aplicado_dev7" ADD CONSTRAINT "perfil_aplicado_dev7_pkey" PRIMARY KEY (auth_id);
ALTER TABLE bigmais_exp."perfis" ADD CONSTRAINT "perfis_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."producao_coletores_monitor_v1" ADD CONSTRAINT "producao_coletores_monitor_v1_pkey" PRIMARY KEY (sessao_id);
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_pkey" PRIMARY KEY (designacao_id, item_id);
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."producao_designacoes_grupos_v1" ADD CONSTRAINT "producao_designacoes_grupos_v1_pkey" PRIMARY KEY (designacao_id);
ALTER TABLE bigmais_exp."producao_grupos_historico_v1" ADD CONSTRAINT "producao_grupos_historico_v1_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."producao_grupos_produtos_v1" ADD CONSTRAINT "producao_grupos_produtos_v1_pkey" PRIMARY KEY (loja_id, departamento, sku);
ALTER TABLE bigmais_exp."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."producao_habilitacoes_separador_v1" ADD CONSTRAINT "producao_habilitacoes_separador_v1_pkey" PRIMARY KEY (auth_id);
ALTER TABLE bigmais_exp."produtos" ADD CONSTRAINT "produtos_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."recuperacoes_senha_dev818" ADD CONSTRAINT "recuperacoes_senha_dev818_pkey" PRIMARY KEY (auth_id);
ALTER TABLE bigmais_exp."sessoes" ADD CONSTRAINT "sessoes_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "solicitacoes_pkey" PRIMARY KEY (protocolo);
ALTER TABLE bigmais_exp."solicitacoes_reset_senha" ADD CONSTRAINT "solicitacoes_reset_senha_pkey" PRIMARY KEY (id);
ALTER TABLE bigmais_exp."usuarios" ADD CONSTRAINT "usuarios_pkey" PRIMARY KEY (usuario_id);
ALTER TABLE bigmais_exp."usuarios_importados_dev89" ADD CONSTRAINT "usuarios_importados_dev89_pkey" PRIMARY KEY (usuario_id);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_pkey" PRIMARY KEY (usuario_id);
ALTER TABLE bigmais_exp."acessos_auth_exp" ADD CONSTRAINT "acessos_auth_exp_usuario_id_key" UNIQUE (usuario_id);
ALTER TABLE bigmais_exp."acessos_entregador_exp" ADD CONSTRAINT "acessos_entregador_exp_entregador_id_key" UNIQUE (entregador_id);
ALTER TABLE bigmais_exp."agenda_externa_vinculos_v1" ADD CONSTRAINT "agenda_externa_vinculos_v1_email_key" UNIQUE (email);
ALTER TABLE bigmais_exp."cargos_funcionais" ADD CONSTRAINT "cargos_funcionais_nome_key" UNIQUE (nome);
ALTER TABLE bigmais_exp."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_pessoa_id_ciclo_vinculo_dia_semana_v_key" UNIQUE (pessoa_id, ciclo_vinculo, dia_semana, vigencia_inicio);
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_loja_id_pedido_id_key" UNIQUE (loja_id, pedido_id);
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_drive_id_key" UNIQUE (drive_id);
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_pedido_pk_chave_item_key" UNIQUE (pedido_pk, chave_item);
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_chave_requisicao_key" UNIQUE (chave_requisicao);
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_id_loja_id_departamento_key" UNIQUE (id, loja_id, departamento);
ALTER TABLE bigmais_exp."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_id_loja_id_departamento_key" UNIQUE (id, loja_id, departamento);
ALTER TABLE bigmais_exp."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_loja_id_departamento_nome_key" UNIQUE (loja_id, departamento, nome);
ALTER TABLE bigmais_exp."recuperacoes_senha_dev818" ADD CONSTRAINT "recuperacoes_senha_dev818_id_key" UNIQUE (id);
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "solicitacao_identidade_vinculo_uk" UNIQUE (protocolo, tipo, status, loja, pedido, cliente, cpf, telefone);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_auth_id_key" UNIQUE (auth_id);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_entregador_id_key" UNIQUE (entregador_id);
ALTER TABLE bigmais_exp."acessos_auth_exp" ADD CONSTRAINT "acessos_auth_exp_acoes_check" CHECK (((cardinality(acoes) >= 0) AND (cardinality(acoes) <= 57) AND (acoes <@ bigmais_exp.acoes_perfil_base_exp('admin'::text))));
ALTER TABLE bigmais_exp."acessos_auth_exp" ADD CONSTRAINT "acessos_auth_exp_check" CHECK ((((perfil = 'admin'::text) AND (loja_id IS NULL)) OR ((perfil <> 'admin'::text) AND (loja_id IS NOT NULL))));
ALTER TABLE bigmais_exp."acessos_auth_exp" ADD CONSTRAINT "acessos_auth_exp_perfil_check" CHECK ((perfil = ANY (ARRAY['admin'::text, 'atendimento'::text, 'financeiro'::text])));
ALTER TABLE bigmais_exp."acessos_auth_exp" ADD CONSTRAINT "exp_lojas_adicionais_admin_ck" CHECK (((perfil <> 'admin'::text) OR (cardinality(lojas_adicionais) = 0)));
ALTER TABLE bigmais_exp."agenda_alteracoes_v1" ADD CONSTRAINT "agenda_alteracoes_v1_acao_check" CHECK ((acao = ANY (ARRAY['editar'::text, 'cancelar'::text])));
ALTER TABLE bigmais_exp."agenda_alteracoes_v1" ADD CONSTRAINT "agenda_alteracoes_v1_check" CHECK ((((acao = 'cancelar'::text) AND (titulo IS NULL) AND (hora_inicio IS NULL) AND (hora_fim IS NULL)) OR ((acao = 'editar'::text) AND (titulo IS NOT NULL) AND ((length(titulo) >= 1) AND (length(titulo) <= 120)) AND ((hora_inicio IS NULL) = (hora_fim IS NULL)))));
ALTER TABLE bigmais_exp."agenda_alteracoes_v1" ADD CONSTRAINT "agenda_alteracoes_v1_escopo_check" CHECK ((escopo = ANY (ARRAY['ocorrencia'::text, 'serie'::text])));
ALTER TABLE bigmais_exp."agenda_externa_eventos_v1" ADD CONSTRAINT "agenda_externa_eventos_v1_check" CHECK ((fim > inicio));
ALTER TABLE bigmais_exp."agenda_externa_eventos_v1" ADD CONSTRAINT "agenda_externa_eventos_v1_google_id_check" CHECK (((length(google_id) >= 1) AND (length(google_id) <= 1024)));
ALTER TABLE bigmais_exp."agenda_externa_eventos_v1" ADD CONSTRAINT "agenda_externa_eventos_v1_titulo_check" CHECK (((length(titulo) >= 1) AND (length(titulo) <= 160)));
ALTER TABLE bigmais_exp."agenda_externa_vinculos_v1" ADD CONSTRAINT "agenda_externa_vinculos_v1_email_check" CHECK (((email = lower(btrim(email))) AND (length(email) <= 254) AND (email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'::text)));
ALTER TABLE bigmais_exp."ativacoes_funcionario50" ADD CONSTRAINT "ativacoes_funcionario50_codigo_hash_check" CHECK ((codigo_hash ~ '^[a-f0-9]{64}$'::text));
ALTER TABLE bigmais_exp."cargos_funcionais" ADD CONSTRAINT "cargos_funcionais_descricao_check" CHECK ((char_length(descricao) <= 2000));
ALTER TABLE bigmais_exp."cargos_funcionais" ADD CONSTRAINT "cargos_funcionais_nome_check" CHECK (((nome = btrim(nome)) AND ((char_length(nome) >= 1) AND (char_length(nome) <= 120))));
ALTER TABLE bigmais_exp."cargos_funcionais_historico" ADD CONSTRAINT "cargos_funcionais_historico_acao_check" CHECK ((acao = ANY (ARRAY['base'::text, 'criacao'::text, 'edicao'::text, 'inativacao'::text, 'reativacao'::text])));
ALTER TABLE bigmais_exp."catalogo_permissoes_exp" ADD CONSTRAINT "catalogo_permissoes_exp_codigo_check" CHECK ((codigo ~ '^[a-z][a-z0-9_]{1,63}$'::text));
ALTER TABLE bigmais_exp."catalogo_permissoes_exp" ADD CONSTRAINT "catalogo_permissoes_exp_escopo_check" CHECK ((escopo = ANY (ARRAY['loja'::text, 'global'::text, 'administrativo'::text])));
ALTER TABLE bigmais_exp."catalogo_permissoes_exp" ADD CONSTRAINT "catalogo_permissoes_exp_estado_check" CHECK ((estado = ANY (ARRAY['existente'::text, 'reservada'::text])));
ALTER TABLE bigmais_exp."codigos_acesso" ADD CONSTRAINT "codigos_acesso_tentativas_check" CHECK ((tentativas >= 0));
ALTER TABLE bigmais_exp."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_check" CHECK (((vigencia_fim IS NULL) OR (vigencia_fim >= vigencia_inicio)));
ALTER TABLE bigmais_exp."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_check1" CHECK ((entrada < saida));
ALTER TABLE bigmais_exp."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_check2" CHECK ((((almoco_inicio IS NULL) AND (almoco_fim IS NULL)) OR ((almoco_inicio IS NOT NULL) AND (almoco_fim IS NOT NULL) AND (entrada <= almoco_inicio) AND (almoco_inicio < almoco_fim) AND (almoco_fim <= saida))));
ALTER TABLE bigmais_exp."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_dia_semana_check" CHECK (((dia_semana >= 1) AND (dia_semana <= 7)));
ALTER TABLE bigmais_exp."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_agenda_check" CHECK (((frequencia = ANY (ARRAY['unica'::text, 'diaria'::text, 'semanal'::text, 'quinzenal'::text, 'mensal'::text, 'anual'::text])) AND ((compartilhar_agenda = false) OR (tipo = ANY (ARRAY['reuniao'::text, 'alinhamento'::text, 'treinamento'::text, 'reconhecimento'::text, 'compromisso'::text, 'demanda'::text]))) AND ((frequencia = 'unica'::text) OR compartilhar_agenda) AND ((repetir_ate IS NULL) OR ((frequencia <> 'unica'::text) AND (repetir_ate >= data_inicio))) AND (((hora_inicio IS NULL) AND (hora_fim IS NULL)) OR ((hora_inicio IS NOT NULL) AND (hora_fim IS NOT NULL) AND ((COALESCE(data_fim, data_inicio) > data_inicio) OR (hora_fim > hora_inicio))))));
ALTER TABLE bigmais_exp."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_check" CHECK (((data_fim IS NULL) OR (data_fim >= data_inicio)));
ALTER TABLE bigmais_exp."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_datas_agenda_v1" CHECK (((NOT compartilhar_agenda) OR ((data_inicio >= '0001-01-01'::date) AND (data_inicio <= '9999-12-31'::date) AND ((COALESCE(data_fim, data_inicio) >= data_inicio) AND (COALESCE(data_fim, data_inicio) <= '9999-12-31'::date)) AND ((repetir_ate IS NULL) OR (repetir_ate <= '9999-12-31'::date)) AND ((frequencia = 'unica'::text) OR ((COALESCE(data_fim, data_inicio) - data_inicio) <= 366)))));
ALTER TABLE bigmais_exp."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_observacao_check" CHECK ((length(observacao) <= 2000));
ALTER TABLE bigmais_exp."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_tipo_check" CHECK ((tipo = ANY (ARRAY['falta_justificada'::text, 'falta_injustificada'::text, 'atraso'::text, 'advertencia_verbal'::text, 'advertencia_escrita'::text, 'atestado'::text, 'suspensao'::text, 'ferias'::text, 'folga'::text, 'outro'::text, 'reuniao'::text, 'alinhamento'::text, 'treinamento'::text, 'feedback'::text, 'reconhecimento'::text, 'compromisso'::text, 'demanda'::text, 'acompanhamento'::text])));
ALTER TABLE bigmais_exp."colaboradores_registros" ADD CONSTRAINT "ferias_marcadas_tipo_v1" CHECK (((tipo = 'ferias'::text) OR (NOT ferias_marcadas)));
ALTER TABLE bigmais_exp."colaboradores_registros_historico_v1" ADD CONSTRAINT "colaboradores_registros_historico_v1_acao_check" CHECK ((acao = ANY (ARRAY['editar'::text, 'excluir'::text])));
ALTER TABLE bigmais_exp."colaboradores_vinculos" ADD CONSTRAINT "colaboradores_vinculos_check" CHECK (((fim_vinculo IS NULL) OR (fim_vinculo >= inicio_vinculo)));
ALTER TABLE bigmais_exp."colaboradores_vinculos_historico" ADD CONSTRAINT "colaboradores_vinculos_historico_check" CHECK ((fim >= inicio));
ALTER TABLE bigmais_exp."competencias_entregas" ADD CONSTRAINT "competencias_entregas_mes_check" CHECK (((mes >= '2000-01-01'::date) AND (mes <= '2100-12-01'::date) AND (EXTRACT(day FROM mes) = (1)::numeric)));
ALTER TABLE bigmais_exp."competencias_entregas" ADD CONSTRAINT "competencias_entregas_revisao_check" CHECK ((revisao ~ '^[a-f0-9]{32}$'::text));
ALTER TABLE bigmais_exp."competencias_entregas" ADD CONSTRAINT "competencias_entregas_total_comissao_check" CHECK ((total_comissao > (0)::numeric));
ALTER TABLE bigmais_exp."competencias_entregas" ADD CONSTRAINT "competencias_entregas_total_lancamentos_check" CHECK ((total_lancamentos > 0));
ALTER TABLE bigmais_exp."competencias_entregas_historico_v1" ADD CONSTRAINT "competencias_entregas_historico_v1_acao_check" CHECK ((acao = ANY (ARRAY['fechar'::text, 'reabrir'::text])));
ALTER TABLE bigmais_exp."competencias_entregas_historico_v1" ADD CONSTRAINT "competencias_entregas_historico_v1_check" CHECK (((acao = 'fechar'::text) OR ((justificativa IS NOT NULL) AND ((char_length(btrim(justificativa)) >= 10) AND (char_length(btrim(justificativa)) <= 500)))));
ALTER TABLE bigmais_exp."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_mes_check" CHECK (((mes >= '2000-01-01'::date) AND (mes <= '2100-12-01'::date) AND (EXTRACT(day FROM mes) = (1)::numeric)));
ALTER TABLE bigmais_exp."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_revisao_check" CHECK ((revisao ~ '^[a-f0-9]{32}$'::text));
ALTER TABLE bigmais_exp."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_total_comissao_check" CHECK ((total_comissao > (0)::numeric));
ALTER TABLE bigmais_exp."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_total_lancamentos_check" CHECK ((total_lancamentos > 0));
ALTER TABLE bigmais_exp."entregadores" ADD CONSTRAINT "entregadores_tarifa_ajudante_check" CHECK (((tarifa_ajudante > (0)::numeric) AND (tarifa_ajudante <= (10000)::numeric)));
ALTER TABLE bigmais_exp."entregadores" ADD CONSTRAINT "entregadores_tarifa_check" CHECK ((tarifa >= (0)::numeric));
ALTER TABLE bigmais_exp."entregadores" ADD CONSTRAINT "entregadores_tarifa_motorista_check" CHECK (((tarifa_motorista > (0)::numeric) AND (tarifa_motorista <= (10000)::numeric)));
ALTER TABLE bigmais_exp."entregas_excluidas" ADD CONSTRAINT "entregas_excluidas_check" CHECK (((jsonb_typeof(registro) = 'object'::text) AND (NOT ((registro ->> 'id'::text) IS DISTINCT FROM id))));
ALTER TABLE bigmais_exp."ferias_regras_v1" ADD CONSTRAINT "ferias_regras_v1_antes_feriado_check" CHECK (((antes_feriado >= 2) AND (antes_feriado <= 14)));
ALTER TABLE bigmais_exp."ferias_regras_v1" ADD CONSTRAINT "ferias_regras_v1_antes_repouso_check" CHECK (((antes_repouso >= 2) AND (antes_repouso <= 14)));
ALTER TABLE bigmais_exp."ferias_regras_v1" ADD CONSTRAINT "ferias_regras_v1_aviso_check" CHECK (((aviso >= 30) AND (aviso <= 90)));
ALTER TABLE bigmais_exp."ferias_regras_v1" ADD CONSTRAINT "ferias_regras_v1_datas_especiais_check" CHECK (((cardinality(datas_especiais) <= 366) AND (array_position(datas_especiais, NULL::date) IS NULL)));
ALTER TABLE bigmais_exp."ferias_regras_v1" ADD CONSTRAINT "ferias_regras_v1_dias_inicio_check" CHECK ((((cardinality(dias_inicio) >= 1) AND (cardinality(dias_inicio) <= 7)) AND (dias_inicio <@ ARRAY[(1)::smallint, (2)::smallint, (3)::smallint, (4)::smallint, (5)::smallint, (6)::smallint, (7)::smallint]) AND (array_position(dias_inicio, NULL::smallint) IS NULL)));
ALTER TABLE bigmais_exp."ferias_regras_v1" ADD CONSTRAINT "ferias_regras_v1_minimo_check" CHECK (((minimo >= 5) AND (minimo <= 30)));
ALTER TABLE bigmais_exp."ferias_regras_v1" ADD CONSTRAINT "ferias_regras_v1_motivo_check" CHECK (((length(motivo) >= 1) AND (length(motivo) <= 300)));
ALTER TABLE bigmais_exp."ferias_regras_v1" ADD CONSTRAINT "ferias_regras_v1_pagamento_check" CHECK (((pagamento >= 2) AND (pagamento <= 30)));
ALTER TABLE bigmais_exp."ferias_regras_v1" ADD CONSTRAINT "ferias_regras_v1_repouso_check" CHECK ((((cardinality(repouso) >= 1) AND (cardinality(repouso) <= 6)) AND (repouso <@ ARRAY[(1)::smallint, (2)::smallint, (3)::smallint, (4)::smallint, (5)::smallint, (6)::smallint, (7)::smallint]) AND (array_position(repouso, NULL::smallint) IS NULL)));
ALTER TABLE bigmais_exp."importacao_solicitacoes_legado" ADD CONSTRAINT "importacao_solicitacoes_legado_json_completo_check" CHECK ((jsonb_typeof(json_completo) = 'object'::text));
ALTER TABLE bigmais_exp."importacao_solicitacoes_legado" ADD CONSTRAINT "importacao_solicitacoes_legado_status_check" CHECK ((status = ANY (ARRAY['Em andamento'::text, 'Aguardando Financeiro'::text, 'Concluída'::text, 'Cancelada'::text])));
ALTER TABLE bigmais_exp."importacao_solicitacoes_legado" ADD CONSTRAINT "importacao_solicitacoes_legado_tipo_check" CHECK ((tipo = ANY (ARRAY['DEV'::text, 'TRC'::text, 'EST'::text])));
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_check" CHECK (((status <> 'CONCLUIDA'::text) OR (concluido_em IS NOT NULL)));
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_hash_completo_check" CHECK ((hash_completo ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_hash_rotas_check" CHECK ((hash_rotas ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_resumo_check" CHECK ((jsonb_typeof(resumo) = 'object'::text));
ALTER TABLE bigmais_exp."importacoes_pedidos" ADD CONSTRAINT "importacoes_pedidos_status_check" CHECK ((status = ANY (ARRAY['PENDENTE'::text, 'PROCESSANDO'::text, 'CONCLUIDA'::text, 'FALHA'::text])));
ALTER TABLE bigmais_exp."lancamentos_entregas" ADD CONSTRAINT "entrega_comissao_exata_ck" CHECK ((valor_comissao = (tarifa_unitaria * (quantidade)::numeric)));
ALTER TABLE bigmais_exp."lancamentos_entregas" ADD CONSTRAINT "lancamentos_entregas_quantidade_check" CHECK (((quantidade >= 1) AND (quantidade <= 10000)));
ALTER TABLE bigmais_exp."lancamentos_entregas" ADD CONSTRAINT "lancamentos_entregas_tarifa_unitaria_check" CHECK ((tarifa_unitaria >= (0)::numeric));
ALTER TABLE bigmais_exp."lancamentos_entregas" ADD CONSTRAINT "lancamentos_entregas_valor_comissao_check" CHECK ((valor_comissao >= (0)::numeric));
ALTER TABLE bigmais_exp."limite_fila_reset_dev819" ADD CONSTRAINT "limite_fila_reset_dev819_id_check" CHECK (id);
ALTER TABLE bigmais_exp."limite_fila_reset_dev819" ADD CONSTRAINT "limite_fila_reset_dev819_tentativas_check" CHECK (((tentativas >= 0) AND (tentativas <= 10)));
ALTER TABLE bigmais_exp."logins_exp" ADD CONSTRAINT "logins_exp_login_check" CHECK ((login ~ '^[a-z0-9][a-z0-9._@-]{0,119}$'::text));
ALTER TABLE bigmais_exp."modelos_perfil_exp" ADD CONSTRAINT "exp54_modelo_acoes_ck" CHECK (((cardinality(acoes) >= 0) AND (cardinality(acoes) <= 57)));
ALTER TABLE bigmais_exp."modelos_perfil_exp" ADD CONSTRAINT "modelos_perfil_exp_base_check" CHECK ((base = ANY (ARRAY['atendimento'::text, 'financeiro'::text])));
ALTER TABLE bigmais_exp."modelos_perfil_exp" ADD CONSTRAINT "modelos_perfil_exp_nome_check" CHECK (((length(nome) >= 1) AND (length(nome) <= 100)));
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_check" CHECK (((arquivo_id IS NULL) = (arquivado_em IS NULL)));
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_pedido_id_check" CHECK (((length(btrim(pedido_id)) > 0) AND (pedido_id = btrim(pedido_id))));
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_status_origem_check" CHECK ((length(btrim(status_origem)) > 0));
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_drive_id_check" CHECK ((length(btrim(drive_id)) > 0));
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_formato_versao_check" CHECK ((formato_versao > 0));
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_sha256_check" CHECK ((sha256 ~ '^[0-9a-f]{64}$'::text));
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_total_itens_check" CHECK ((total_itens >= 0));
ALTER TABLE bigmais_exp."pedidos_arquivos" ADD CONSTRAINT "pedidos_arquivos_total_pedidos_check" CHECK ((total_pedidos > 0));
ALTER TABLE bigmais_exp."pedidos_historico" ADD CONSTRAINT "pedidos_historico_alteracoes_check" CHECK ((jsonb_typeof(alteracoes) = 'object'::text));
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_chave_item_check" CHECK ((length(btrim(chave_item)) > 0));
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_sku_check" CHECK ((length(btrim(sku)) > 0));
ALTER TABLE bigmais_exp."perfis" ADD CONSTRAINT "perfis_permissoes_solicitacoes_check" CHECK ((jsonb_typeof(permissoes_solicitacoes) = 'object'::text));
ALTER TABLE bigmais_exp."producao_coletores_monitor_v1" ADD CONSTRAINT "producao_coletores_monitor_v1_pendentes_check" CHECK (((pendentes >= 0) AND (pendentes <= 2000)));
ALTER TABLE bigmais_exp."producao_coletores_monitor_v1" ADD CONSTRAINT "producao_coletores_monitor_v1_revisao_check" CHECK (((revisao >= 39) AND (revisao <= 9999)));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_complemento_coerente" CHECK ((((complemento_de IS NULL) AND (alvo_origem IS NULL) AND (saldo_anterior = (0)::numeric)) OR ((complemento_de IS NOT NULL) AND (alvo_origem IS NOT NULL) AND (complemento_de <> designacao_id) AND (alvo_origem = (saldo_anterior + quantidade)))));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_alvo_conferido_check" CHECK ((alvo_conferido >= (0)::numeric));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_alvo_origem_check" CHECK ((alvo_origem > (0)::numeric));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_check" CHECK (((jsonb_typeof(historico_correcoes) = 'array'::text) AND (jsonb_array_length(historico_correcoes) = revisao_execucao)));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_check1" CHECK (((retirado_acumulado >= (0)::numeric) AND (retirado_acumulado <= (saldo_anterior + COALESCE(quantidade_separada, (0)::numeric)))));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_historico_conciliacoes_check" CHECK ((jsonb_typeof(historico_conciliacoes) = 'array'::text));
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_historico_retiradas_check" CHECK ((jsonb_typeof(historico_retiradas) = 'array'::text));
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
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_departamento_check" CHECK (((length(btrim(departamento)) >= 1) AND (length(btrim(departamento)) <= 120)));
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_rota_retirada_check" CHECK (((length(btrim(rota_retirada)) >= 1) AND (length(btrim(rota_retirada)) <= 120)));
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_situacao_check" CHECK ((situacao = ANY (ARRAY['RASCUNHO'::text, 'CANCELADA'::text])));
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_finalizacao_coerente" CHECK (((finalizado_em IS NULL) = (finalizado_por IS NULL)));
ALTER TABLE bigmais_exp."producao_designacoes_grupos_v1" ADD CONSTRAINT "producao_designacoes_grupos_v1_grupo_check" CHECK (((jsonb_typeof(grupo) = 'object'::text) AND (grupo ? 'chave'::text) AND (grupo ? 'nome'::text) AND (grupo ? 'revisao'::text)));
ALTER TABLE bigmais_exp."producao_grupos_produtos_v1" ADD CONSTRAINT "producao_grupos_produtos_v1_sku_check" CHECK (((char_length(btrim(sku)) >= 1) AND (char_length(btrim(sku)) <= 32) AND (sku = btrim(sku))));
ALTER TABLE bigmais_exp."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_departamento_check" CHECK (((char_length(btrim(departamento)) >= 1) AND (char_length(btrim(departamento)) <= 120)));
ALTER TABLE bigmais_exp."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_nome_check" CHECK (((char_length(btrim(nome)) >= 1) AND (char_length(btrim(nome)) <= 80) AND (lower(btrim(nome)) <> ALL (ARRAY['geral'::text, 'designação anterior'::text]))));
ALTER TABLE bigmais_exp."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_revisao_check" CHECK ((revisao > 0));
ALTER TABLE bigmais_exp."producao_habilitacoes_separador_v1" ADD CONSTRAINT "producao_habilitacoes_separador_v1_historico_check" CHECK ((jsonb_typeof(historico) = 'array'::text));
ALTER TABLE bigmais_exp."recuperacoes_senha_dev818" ADD CONSTRAINT "recuperacoes_senha_dev818_codigo_hash_check" CHECK ((codigo_hash ~ '^[a-f0-9]{64}$'::text));
ALTER TABLE bigmais_exp."recuperacoes_senha_dev818" ADD CONSTRAINT "recuperacoes_senha_dev818_resultado_check" CHECK ((resultado = ANY (ARRAY['confirmado'::text, 'falhou'::text])));
ALTER TABLE bigmais_exp."recuperacoes_senha_dev818" ADD CONSTRAINT "recuperacoes_senha_dev818_revisao_check" CHECK ((revisao ~ '^[a-f0-9]{32}$'::text));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "devolucao_fiscal_opcional_ck" CHECK (((tipo <> 'DEV'::text) OR (((NOT (json_completo ? 'nfPedido'::text)) OR (((jsonb_typeof((json_completo -> 'nfPedido'::text)) = 'string'::text) AND ((json_completo ->> 'nfPedido'::text) ~ '^[0-9]{1,12}$'::text)) IS TRUE)) AND ((NOT (json_completo ? 'sequenciaCliente'::text)) OR (((jsonb_typeof((json_completo -> 'sequenciaCliente'::text)) = 'string'::text) AND ((json_completo ->> 'sequenciaCliente'::text) ~ '^[0-9]{1,12}$'::text)) IS TRUE)))));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "estorno_dados_fiscais_ck" CHECK ((estorno_historico OR ((tipo <> 'EST'::text) OR (((jsonb_typeof((json_completo -> 'nfPedido'::text)) = 'string'::text) AND ((json_completo ->> 'nfPedido'::text) ~ '^[0-9]{1,12}$'::text) AND (jsonb_typeof((json_completo -> 'nfDevolucao'::text)) = 'string'::text) AND ((json_completo ->> 'nfDevolucao'::text) ~ '^[0-9]{1,12}$'::text) AND (jsonb_typeof((json_completo -> 'sequenciaCliente'::text)) = 'string'::text) AND ((json_completo ->> 'sequenciaCliente'::text) ~ '^[0-9]{1,12}$'::text)) IS TRUE))));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "estorno_historico_tipo_ck" CHECK (((NOT estorno_historico) OR ((tipo = 'EST'::text) AND historico_importado)));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "estorno_metadados_pdf_ck" CHECK ((((comprovante_drive_id IS NULL) AND (comprovante_nome IS NULL) AND (comprovante_registrado_em IS NULL)) OR (((tipo = 'EST'::text) AND (comprovante_drive_id ~ '^[A-Za-z0-9_-]{10,200}$'::text) AND ((length(comprovante_nome) >= 5) AND (length(comprovante_nome) <= 255)) AND (comprovante_nome ~* '\.pdf$'::text) AND (comprovante_registrado_em IS NOT NULL)) IS TRUE)));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "estorno_valores_ck" CHECK ((estorno_historico OR ((tipo <> 'EST'::text) OR ((((json_completo ->> 'valorEstorno'::text) = (json_completo ->> 'valorDevolvido'::text)) AND ((((json_completo -> 'pedidoNaoPago'::text) = 'true'::jsonb) AND ((json_completo ->> 'formaPagamento'::text) = 'Não pago (Compra cancelada)'::text) AND ((json_completo ->> 'valorPedido'::text) = 'R$ 0,00 (Não pago)'::text) AND ((json_completo ->> 'valorDevolvido'::text) = 'R$ 0,00 (Não pago)'::text)) OR (((json_completo -> 'pedidoNaoPago'::text) = 'false'::jsonb) AND ((json_completo ->> 'formaPagamento'::text) = ANY (ARRAY['Crédito'::text, 'PIX'::text, 'PicPay'::text, 'POS (Alimentação/Refeição)'::text])) AND (bigmais_exp.moeda_centavos_exp((json_completo ->> 'valorDevolvido'::text)) <= bigmais_exp.moeda_centavos_exp((json_completo ->> 'valorPedido'::text)))))) IS TRUE))));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "estorno_vinculo_obrigatorio_ck" CHECK ((estorno_historico OR ((tipo <> 'EST'::text) OR (status = 'Cancelada'::text) OR ((protocolo_devolucao IS NOT NULL) AND (btrim(protocolo_devolucao) <> ''::text) AND (pedido IS NOT NULL) AND (btrim(pedido) <> ''::text) AND (cliente IS NOT NULL) AND (cpf IS NOT NULL) AND (telefone IS NOT NULL)))));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "solicitacao_financeiro" CHECK (((tipo = 'EST'::text) OR (status <> 'Aguardando Financeiro'::text)));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "solicitacao_identidade_json_ck" CHECK (((((json_completo ->> 'id'::text) = id) AND ((json_completo ->> 'protocolo'::text) = protocolo) AND ((json_completo ->> 'tipo'::text) = tipo) AND ((json_completo ->> 'status'::text) = status) AND ((json_completo ->> 'loja'::text) = loja) AND (('#'::text || (json_completo ->> 'numeroPedido'::text)) = pedido) AND (((json_completo -> 'cliente'::text) ->> 'nome'::text) = cliente) AND (((json_completo -> 'cliente'::text) ->> 'cpf'::text) = cpf) AND (((json_completo -> 'cliente'::text) ->> 'telefone'::text) = telefone) AND ((json_completo -> 'whatsappEnviado'::text) = to_jsonb(whatsapp_enviado)) AND (historico_importado OR (protocolo ~~ (tipo || '-%'::text)))) IS TRUE));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "solicitacao_json_objeto" CHECK ((jsonb_typeof(json_completo) = 'object'::text));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "solicitacoes_status_check" CHECK ((status = ANY (ARRAY['Em andamento'::text, 'Aguardando Financeiro'::text, 'Concluída'::text, 'Cancelada'::text])));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "solicitacoes_tipo_check" CHECK ((tipo = ANY (ARRAY['DEV'::text, 'TRC'::text, 'EST'::text])));
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "troca_sem_fiscal_ck" CHECK (((tipo <> 'TRC'::text) OR (NOT (json_completo ?| ARRAY['nfPedido'::text, 'sequenciaCliente'::text, 'nfDevolucao'::text]))));
ALTER TABLE bigmais_exp."acessos_auth_exp" ADD CONSTRAINT "acessos_auth_exp_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE bigmais_exp."acessos_auth_exp" ADD CONSTRAINT "acessos_auth_exp_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE bigmais_exp."acessos_auth_exp" ADD CONSTRAINT "acessos_auth_exp_usuario_id_fkey" FOREIGN KEY (usuario_id) REFERENCES bigmais_exp.usuarios(usuario_id);
ALTER TABLE bigmais_exp."acessos_entregador_exp" ADD CONSTRAINT "acessos_entregador_exp_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE bigmais_exp."acessos_entregador_exp" ADD CONSTRAINT "acessos_entregador_exp_entregador_id_fkey" FOREIGN KEY (entregador_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE bigmais_exp."agenda_alteracoes_v1" ADD CONSTRAINT "agenda_alteracoes_v1_registro_id_fkey" FOREIGN KEY (registro_id) REFERENCES bigmais_exp.colaboradores_registros(id);
ALTER TABLE bigmais_exp."agenda_externa_eventos_v1" ADD CONSTRAINT "agenda_externa_eventos_v1_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE bigmais_exp."agenda_externa_vinculos_v1" ADD CONSTRAINT "agenda_externa_vinculos_v1_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE bigmais_exp."ativacoes_funcionario50" ADD CONSTRAINT "ativacoes_funcionario50_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE bigmais_exp."cargos_funcionais_alias" ADD CONSTRAINT "cargos_funcionais_alias_cargo_id_fkey" FOREIGN KEY (cargo_id) REFERENCES bigmais_exp.cargos_funcionais(id);
ALTER TABLE bigmais_exp."cargos_funcionais_historico" ADD CONSTRAINT "cargos_funcionais_historico_cargo_id_fkey" FOREIGN KEY (cargo_id) REFERENCES bigmais_exp.cargos_funcionais(id);
ALTER TABLE bigmais_exp."codigos_acesso" ADD CONSTRAINT "codigos_acesso_usuario_id_fkey" FOREIGN KEY (usuario_id) REFERENCES bigmais_exp.usuarios(usuario_id);
ALTER TABLE bigmais_exp."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE bigmais_exp."colaboradores_jornadas" ADD CONSTRAINT "colaboradores_jornadas_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.colaboradores_vinculos(pessoa_id);
ALTER TABLE bigmais_exp."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE bigmais_exp."colaboradores_registros" ADD CONSTRAINT "colaboradores_registros_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.colaboradores_vinculos(pessoa_id);
ALTER TABLE bigmais_exp."colaboradores_registros_historico_v1" ADD CONSTRAINT "colaboradores_registros_historico_v1_registro_id_fkey" FOREIGN KEY (registro_id) REFERENCES bigmais_exp.colaboradores_registros(id);
ALTER TABLE bigmais_exp."colaboradores_vinculos" ADD CONSTRAINT "colaborador_finalidade_v1" TRIGGER DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE bigmais_exp."colaboradores_vinculos" ADD CONSTRAINT "colaboradores_vinculos_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE bigmais_exp."colaboradores_vinculos" ADD CONSTRAINT "colaboradores_vinculos_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE bigmais_exp."colaboradores_vinculos_historico" ADD CONSTRAINT "colaboradores_vinculos_historico_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id);
ALTER TABLE bigmais_exp."colaboradores_vinculos_historico" ADD CONSTRAINT "colaboradores_vinculos_historico_pessoa_id_fkey" FOREIGN KEY (pessoa_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE bigmais_exp."competencias_entregas_lojas_v1" ADD CONSTRAINT "competencias_entregas_lojas_v1_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON UPDATE RESTRICT ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."entregadores" ADD CONSTRAINT "entregadores_cargo_id_fkey" FOREIGN KEY (cargo_id) REFERENCES bigmais_exp.cargos_funcionais(id);
ALTER TABLE bigmais_exp."entregadores" ADD CONSTRAINT "funcionario_finalidade_v1" TRIGGER DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE bigmais_exp."lancamentos_entregas" ADD CONSTRAINT "lancamentos_entregas_entregador_id_fkey" FOREIGN KEY (entregador_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE bigmais_exp."logins_exp" ADD CONSTRAINT "logins_exp_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_arquivo_id_fkey" FOREIGN KEY (arquivo_id) REFERENCES bigmais_exp.pedidos_arquivos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos" ADD CONSTRAINT "pedidos_ultima_importacao_id_fkey" FOREIGN KEY (ultima_importacao_id) REFERENCES bigmais_exp.importacoes_pedidos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos_detalhes" ADD CONSTRAINT "pedidos_detalhes_pedido_pk_fkey" FOREIGN KEY (pedido_pk) REFERENCES bigmais_exp.pedidos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos_historico" ADD CONSTRAINT "pedidos_historico_importacao_id_fkey" FOREIGN KEY (importacao_id) REFERENCES bigmais_exp.importacoes_pedidos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos_historico" ADD CONSTRAINT "pedidos_historico_pedido_pk_fkey" FOREIGN KEY (pedido_pk) REFERENCES bigmais_exp.pedidos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_pedido_pk_fkey" FOREIGN KEY (pedido_pk) REFERENCES bigmais_exp.pedidos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."pedidos_itens" ADD CONSTRAINT "pedidos_itens_produto_id_fkey" FOREIGN KEY (produto_id) REFERENCES bigmais_exp.produtos(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."perfil_aplicado_dev7" ADD CONSTRAINT "perfil_aplicado_dev7_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES bigmais_exp.acessos_auth_exp(auth_id) ON DELETE CASCADE;
ALTER TABLE bigmais_exp."perfil_aplicado_dev7" ADD CONSTRAINT "perfil_aplicado_dev7_modelo_id_fkey" FOREIGN KEY (modelo_id) REFERENCES bigmais_exp.modelos_perfil_exp(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_coletores_monitor_v1" ADD CONSTRAINT "producao_coletores_monitor_v1_sessao_id_fkey" FOREIGN KEY (sessao_id) REFERENCES auth.sessions(id) ON DELETE CASCADE;
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_complemento_de_fkey" FOREIGN KEY (complemento_de) REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_designacao_id_fkey" FOREIGN KEY (designacao_id) REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_designacao_itens" ADD CONSTRAINT "producao_designacao_itens_item_id_fkey" FOREIGN KEY (item_id) REFERENCES bigmais_exp.pedidos_itens(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_designacoes" ADD CONSTRAINT "producao_designacoes_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_designacoes_grupos_v1" ADD CONSTRAINT "producao_designacoes_grupos_v1_designacao_id_fkey" FOREIGN KEY (designacao_id) REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_grupos_historico_v1" ADD CONSTRAINT "producao_grupos_historico_v1_autor_fkey" FOREIGN KEY (autor) REFERENCES auth.users(id);
ALTER TABLE bigmais_exp."producao_grupos_historico_v1" ADD CONSTRAINT "producao_grupos_historico_v1_grupo_id_fkey" FOREIGN KEY (grupo_id) REFERENCES bigmais_exp.producao_grupos_separacao_v1(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_grupos_produtos_v1" ADD CONSTRAINT "producao_grupos_produtos_v1_grupo_id_loja_id_departamento_fkey" FOREIGN KEY (grupo_id, loja_id, departamento) REFERENCES bigmais_exp.producao_grupos_separacao_v1(id, loja_id, departamento) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_atualizado_por_fkey" FOREIGN KEY (atualizado_por) REFERENCES auth.users(id);
ALTER TABLE bigmais_exp."producao_grupos_separacao_v1" ADD CONSTRAINT "producao_grupos_separacao_v1_loja_id_fkey" FOREIGN KEY (loja_id) REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT;
ALTER TABLE bigmais_exp."producao_habilitacoes_separador_v1" ADD CONSTRAINT "producao_habilitacoes_separador_v1_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE bigmais_exp."recuperacoes_senha_dev818" ADD CONSTRAINT "recuperacoes_senha_dev818_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE bigmais_exp."recuperacoes_senha_dev818" ADD CONSTRAINT "recuperacoes_senha_dev818_emissor_fkey" FOREIGN KEY (emissor) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE bigmais_exp."sessoes" ADD CONSTRAINT "sessoes_usuario_id_fkey" FOREIGN KEY (usuario_id) REFERENCES bigmais_exp.usuarios(usuario_id);
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "estorno_devolucao_valida_fk" FOREIGN KEY (protocolo_devolucao, vinculo_tipo_esperado, vinculo_status_esperado, loja, pedido, cliente, cpf, telefone) REFERENCES bigmais_exp.solicitacoes(protocolo, tipo, status, loja, pedido, cliente, cpf, telefone);
ALTER TABLE bigmais_exp."solicitacoes" ADD CONSTRAINT "solicitacao_vinculo_fk" FOREIGN KEY (protocolo_devolucao) REFERENCES bigmais_exp.solicitacoes(protocolo) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE bigmais_exp."solicitacoes_reset_senha" ADD CONSTRAINT "solicitacoes_reset_senha_usuario_id_fkey" FOREIGN KEY (usuario_id) REFERENCES bigmais_exp.usuarios(usuario_id);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_auth_id_fkey" FOREIGN KEY (auth_id) REFERENCES auth.users(id);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_entregador_id_fkey" FOREIGN KEY (entregador_id) REFERENCES bigmais_exp.entregadores(id);
ALTER TABLE bigmais_exp."usuarios_importados_reconhecidos_dev17" ADD CONSTRAINT "usuarios_importados_reconhecidos_dev17_usuario_id_fkey" FOREIGN KEY (usuario_id) REFERENCES bigmais_exp.usuarios_importados_dev89(usuario_id);
CREATE UNIQUE INDEX exp_entregador_chapa_normalizada_uidx ON bigmais_exp.entregadores USING btree (upper(btrim(chapa)));
CREATE UNIQUE INDEX exp_entregador_cpf_normalizado_uidx ON bigmais_exp.entregadores USING btree (regexp_replace(cpf, '[^0-9]'::text, ''::text, 'g'::text)) WHERE (NULLIF(regexp_replace(cpf, '[^0-9]'::text, ''::text, 'g'::text), ''::text) IS NOT NULL);
CREATE UNIQUE INDEX exp_loja_numero_normalizado_uidx ON bigmais_exp.lojas USING btree (ltrim(numero, '0'::text));
CREATE UNIQUE INDEX exp_modelos_nome_uidx ON bigmais_exp.modelos_perfil_exp USING btree (lower(nome));
CREATE UNIQUE INDEX estorno_ativo_por_devolucao_uidx ON bigmais_exp.solicitacoes USING btree (protocolo_devolucao) WHERE ((tipo = 'EST'::text) AND (status <> 'Cancelada'::text));
CREATE UNIQUE INDEX exp_comprovante_drive_uidx ON bigmais_exp.solicitacoes USING btree (comprovante_drive_id) WHERE (comprovante_drive_id IS NOT NULL);
CREATE UNIQUE INDEX exp_criacao_chave_uidx ON bigmais_exp.solicitacoes USING btree (((json_completo ->> 'criacaoUsuarioExp'::text)), ((json_completo ->> 'criacaoChaveExp'::text))) WHERE (json_completo ? 'criacaoChaveExp'::text);
CREATE UNIQUE INDEX cargos_funcionais_nome_normalizado_idx ON bigmais_exp.cargos_funcionais USING btree (lower(nome));
CREATE UNIQUE INDEX importacoes_pedidos_par_concluido_uq ON bigmais_exp.importacoes_pedidos USING btree (hash_completo, hash_rotas) WHERE (status = 'CONCLUIDA'::text);
CREATE UNIQUE INDEX producao_um_complemento_por_origem_idx ON bigmais_exp.producao_designacao_itens USING btree (complemento_de, item_id) WHERE (complemento_de IS NOT NULL);
CREATE UNIQUE INDEX producao_um_item_ativo_idx ON bigmais_exp.producao_designacao_itens USING btree (item_id) WHERE (ativo AND (NOT origem_superada));
CREATE TRIGGER producao_reconciliar_origem_v1 AFTER UPDATE ON bigmais_exp.pedidos_itens FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_reconciliar_origem_v1();
