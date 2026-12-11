## 11/12/2026 — consulta de produção com lote real

Lote 24 concluído: 914 pedidos / 20.749 itens. A consulta integral por departamento atingiu o timeout da API. ANALYZE nas tabelas de produção realizado. Timeout de 55s exclusivamente nas RPCs de departamentos v1 e consulta v2; Edge 65s para leitura, navegador 90s para leitura. Demais chamadas Edge e navegador inalteradas. Permissões verificadas (somente service_role). Nenhum pedido removido, nenhum filtro modificado. A paginação no servidor é melhoria estrutural pendente. Teste EXPLAIN ANALYZE em leitura integral levou aproximadamente 27s, sem gravar dados; validação pelo navegador ainda necessária.

## Janela operacional de três dias — 11/12/2026

Migração DEV `producao_dev_consulta_janela_tres_dias` aplicada nas RPCs `bigmais_exp_producao_departamentos_v1` e `bigmais_exp_producao_consulta_v2`. O filtro é inserido na seleção dos itens antes da agregação, apenas no piloto real, mantendo o modo fictício e as verificações de autorização existentes:

```sql
AND (NOT bigmais_exp.producao_piloto_real_ativo()
     OR p.data_prevista BETWEEN (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1
                            AND (now() AT TIME ZONE 'America/Sao_Paulo')::date + 1)
```

A consulta compartilhada de itens de produção é limitada à previsão de ontem, hoje e amanhã, sem apagar histórico, alterar a importação, o painel geral de pedidos, ou o coletor. A lista auxiliar de designações mantém suas regras anteriores. A data inicial/final escolhida na interface continua filtrando localmente dentro dos três dias. Verificação da consulta real, sem gravar dados: 2.950 itens, 129 pedidos, 10 a 12/12/2026, nenhum item fora da janela. ACL preservada: RPCs acessíveis somente a service_role. A interface não requer nova publicação para a mudança do banco; teste autenticado no navegador pendente.

## Diagnóstico administrativo e redução de renderização — 11/12/2026

Consulta atual da janela (2.950 linhas): EXPLAIN ANALYZE 389,654 ms; candidata com materialização de identidades 414,365 ms; não aplicada por ausência de ganho. Medidas únicas, não benchmark de navegador. Diagnóstico agregado sem escopo (apenas ensaio administrativo no SQL, sem dados pessoais): 16,923 ms, 57 pedidos anteriores com status pendente (54 prontos para entrega, 3 disponíveis para retirada), 1 linha elegível sem catálogo e 1 sem departamento, nenhuma entrega elegível sem rota e nenhuma UN fracionária final. O status importado não comprova atraso físico. Migração `producao_dev_diagnostico_operacional_admin` adiciona agregados à RPC administrativa existente, com filtro de escopo de loja; mantém ACL de execução exclusivamente service_role, sem alteração em dados ou permissões. A tabela de separação renderiza até 100 linhas por página; totais, mapas e seleção em lote continuam usando o conjunto completo. Paginação no servidor ainda pendente e deve preservar esses contratos. O diagnóstico não é uma central global de erros nem altera os pedidos antigos.

Patch incremental aplicado no DEV (não é delta oficial):

```sql
DO $patch$
DECLARE f text; old_rule text := $old$  INTO v_result;
  RETURN v_result;
 ELSIF p_operacao='designar' THEN$old$; new_rule text := $new$  INTO v_result;
  IF bigmais_exp.producao_piloto_real_ativo() THEN
    v_result := v_result || jsonb_build_object('diagnostico',(WITH pedidos_diag AS MATERIALIZED (
 SELECT p.id,p.loja_id,p.data_prevista,p.status_origem,p.modalidade,p.rota,p.ultima_importacao_id,imp.concluido_em
 FROM bigmais_exp.pedidos p JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
 JOIN bigmais_exp.lojas l ON l.id=p.loja_id
 JOIN bigmais_exp.acessos_auth_exp aa ON aa.auth_id=p_auth_id AND aa.ativo
 WHERE p.arquivo_id IS NULL AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)
 AND bigmais_exp.loja_no_escopo_exp(aa.perfil,aa.loja_id,aa.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
), janela AS MATERIALIZED (
 SELECT * FROM pedidos_diag WHERE data_prevista BETWEEN (now() AT TIME ZONE 'America/Sao_Paulo')::date-1 AND (now() AT TIME ZONE 'America/Sao_Paulo')::date+1
), elegiveis AS MATERIALIZED (
 SELECT * FROM janela WHERE status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO')
)
SELECT jsonb_build_object(
 'ultima_importacao',(SELECT jsonb_build_object('lote',ultima_importacao_id::text,'concluido_em',concluido_em) FROM pedidos_diag ORDER BY ultima_importacao_id DESC LIMIT 1),
 'janela_pedidos',(SELECT count(*) FROM janela),
 'janela_itens',(SELECT count(*) FROM janela p JOIN bigmais_exp.pedidos_itens i ON i.pedido_pk=p.id),
 'anteriores',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.loja_id,t.status),'[]'::jsonb) FROM (SELECT loja_id,status_origem status,count(*) pedidos,min(data_prevista) mais_antigo FROM pedidos_diag WHERE data_prevista<(now() AT TIME ZONE 'America/Sao_Paulo')::date-1 AND status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO','EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA') GROUP BY loja_id,status_origem) t),
 'sem_rota',(SELECT count(*) FROM elegiveis WHERE modalidade='ENTREGA' AND nullif(btrim(rota),'') IS NULL),
 'sem_previsao',(SELECT count(*) FROM pedidos_diag WHERE data_prevista IS NULL AND status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO','EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA')),
 'itens_sem_departamento',(SELECT count(*) FROM elegiveis p JOIN bigmais_exp.pedidos_itens i ON i.pedido_pk=p.id WHERE i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND nullif(btrim(i.departamento),'') IS NULL),
 'itens_sem_catalogo',(SELECT count(*) FROM elegiveis p JOIN bigmais_exp.pedidos_itens i ON i.pedido_pk=p.id WHERE i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.produto_id IS NULL),
 'itens_un_fracionaria',(SELECT count(*) FROM elegiveis p JOIN bigmais_exp.pedidos_itens i ON i.pedido_pk=p.id WHERE i.item_cortado IS NOT TRUE AND i.unidade='UN' AND i.qtd_origem<>trunc(i.qtd_origem))
)));
  END IF;
  RETURN v_result;
 ELSIF p_operacao='designar' THEN$new$;
BEGIN
 SELECT pg_get_functiondef('public.bigmais_exp_producao_departamentos_v1(uuid,uuid,text,jsonb)'::regprocedure) INTO STRICT f;
 IF (length(f)-length(replace(f,old_rule,'')))/length(old_rule)<>1 THEN RAISE EXCEPTION 'Unexpected deployed definition'; END IF;
 EXECUTE replace(f,old_rule,new_rule);
END $patch$;
NOTIFY pgrst, 'reload schema';
```

## Monitoramento local da consulta — revisão 8

O diagnóstico administrativo informa horário da última consulta confirmada, duração ponta a ponta e contagem de falhas desde a abertura desta área; não persiste nem transmite dados de telemetria. A mensagem de falha indica como tentar novamente e o diagnóstico anterior é ocultado quando não há dados atuais. Central global de logs de importação/coletores e identificação remota da versão dos equipamentos ainda pendentes; fila offline não é observável pelo servidor até sincronização. Nenhuma mudança no banco nesta etapa.

## Monitoramento agregado do servidor — revisão 9

A RPC administrativa já autorizada agora devolve somente nomes de operações de produção de uma lista fixa, contagem de chamadas, média ponderada e máximo de execução SQL em pg_stat_statements, filtrados pelo banco atual, service_role e chamadas de topo. Não devolve texto SQL, parâmetros, usuários, tokens, clientes ou identificadores de equipamentos. Estatísticas acumuladas desde 04/12/2026, incluem ensaios; não medem falhas de rede, filas offline, nem percentis. Caso a extensão ou permissão esteja indisponível, o diagnóstico é omitido sem impedir a consulta. Conferido no DEV: coletor 1133 chamadas, média 30,55 ms; departamentos 133, média 128,87 ms; gravação 2, média 10907,30 ms. ACL preservada. Três consultas sensíveis rejeitaram identidade inexistente com 42501. A central global de erros e telemetria por equipamento permanece pendente. Nenhum dado operacional alterado.

Patch incremental DEV `producao_dev_monitoramento_agregado_admin` (não executar no oficial sem ensaio):

```sql
DO $patch$
DECLARE f text; old_rule text := $old$  END IF;
  RETURN v_result;
 ELSIF p_operacao='designar' THEN$old$; new_rule text := $new$    -- Estatísticas agregadas de operações permitidas; nunca devolver texto SQL.
    BEGIN
      v_result := jsonb_set(v_result, '{diagnostico,monitoramento_servidor}',
        (WITH medidas AS (
          SELECT substring(s.query FROM '(bigmais_exp_producao_(?:departamentos_v1|consulta_v2|coletor_v1|homologar_v2|painel_v2|mutacao_v2|historico_v2))') operacao,
            s.calls,s.total_exec_time,s.max_exec_time
          FROM extensions.pg_stat_statements s
          WHERE s.dbid=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database())
            AND s.userid=(SELECT oid FROM pg_catalog.pg_roles WHERE rolname='service_role')
            AND s.toplevel AND s.query ILIKE '%bigmais_exp_producao_%'
        ), agrupado AS (
          SELECT operacao,sum(calls) chamadas,
            round((sum(total_exec_time)/nullif(sum(calls),0))::numeric,2) media_ms,
            round(max(max_exec_time)::numeric,2) max_ms
          FROM medidas WHERE operacao IS NOT NULL AND calls>0 GROUP BY operacao
        )
        SELECT jsonb_build_object('desde',(SELECT stats_reset FROM extensions.pg_stat_statements_info),
          'operacoes',(SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.operacao),'[]'::jsonb) FROM agrupado a))),
        true);
    EXCEPTION WHEN undefined_table OR undefined_column OR insufficient_privilege THEN
      -- A indisponibilidade do diagnóstico não impede separar pedidos.
      NULL;
    END;
  END IF;
  RETURN v_result;
 ELSIF p_operacao='designar' THEN$new$;
BEGIN
 SELECT pg_get_functiondef('public.bigmais_exp_producao_departamentos_v1(uuid,uuid,text,jsonb)'::regprocedure) INTO STRICT f;
 IF strpos(f,'pedidos_diag AS MATERIALIZED')=0 OR strpos(f,'monitoramento_servidor')>0 OR (length(f)-length(replace(f,old_rule,'')))/length(old_rule)<>1 THEN RAISE EXCEPTION 'Unexpected deployed definition'; END IF;
 EXECUTE replace(f,old_rule,new_rule);
END $patch$;
NOTIFY pgrst, 'reload schema';
```

## Importação — redução de trabalho repetido, 11/12/2026

Lote 24: 914 pedidos, 20.749 linhas e 3.727 SKUs distintos; duas lojas. Catálogo tem índices por SKU, inclusive (sku,id); pedidos e itens têm índices únicos de identidade. Não removemos validações por linha, bloqueios, histórico, gatilhos nem transação atômica. Ensaio SQL somente leitura do subpasso de escopo com os 914 pedidos: 42,059 ms com IDs repetidos e 2,468 ms com DISTINCT. Não é benchmark da importação integral. Migração `producao_dev_validar_lojas_distintas_lote` aplicada somente no DEV; null continua na lista DISTINCT e é rejeitado pelo validador. Casos positivos (lojas autorizadas repetidas), negativos (loja inexistente, ausente, nula, loja existente fora do escopo), lote vazio e ACL interna verificados. No navegador, codificação base64 realizada uma vez por arquivo, reutilizada na confirmação, sem persistência nova. Hash, prova, validade, revisão e reenvio idempotente mantidos. Nova importação real não executada; tempo integral ainda precisa de medição comparável em ambiente isolado.

Patch incremental DEV:

```sql
DO $patch$
DECLARE f text; old_rule text := 'ARRAY(SELECT x->''pedido''->>''loja_id'' FROM jsonb_array_elements(p_lote) x)'; new_rule text := 'ARRAY(SELECT DISTINCT x->''pedido''->>''loja_id'' FROM jsonb_array_elements(p_lote) x)';
BEGIN
 SELECT pg_get_functiondef('bigmais_exp.producao_exigir_lote_v2(bigmais_exp.acessos_auth_exp,jsonb)'::regprocedure) INTO STRICT f;
 IF (length(f)-length(replace(f,old_rule,'')))/length(old_rule)<>1 THEN RAISE EXCEPTION 'Unexpected definition'; END IF;
 EXECUTE replace(f,old_rule,new_rule);
END $patch$;
```

## Monitor individual de coletores — revisão 39 / diagnóstico 10

O coletor independente reutiliza coletor_listar em vez de novo endpoint: no máximo uma amostra por 30 s por sessão no cliente. Identificador aleatório persistido no navegador, revisão inteira, contagem da fila ou null, indicação booleana de falha observada. Não envia nome, localização, produto, identificador de pedido ou credenciais no diagnóstico. Sessão e habilitação verificadas pelo RPC antes da amostra; servidor controla timestamp, valida campos e limita atualização a cada 10 s por sessão. Tabela privada RLS, sem grants diretos, uma linha por sessão existente com FK ON DELETE CASCADE. Administrador vê até 100 instalações distintas com comunicação nas últimas 24h, sem nome ou ID de sessão. Fila é última informada, não estado online em tempo real. Não cobre coletor integrado nem versões antigas; falhas offline só chegam após reconexão e podem ser perdidas se o navegador fechar antes de reportar. A migração incremental DEV não constitui delta oficial.

```sql
CREATE TABLE bigmais_exp.producao_coletores_monitor_v1 (
 sessao_id uuid PRIMARY KEY REFERENCES auth.sessions(id) ON DELETE CASCADE,
 equipamento uuid NOT NULL,
 revisao integer NOT NULL CHECK (revisao BETWEEN 39 AND 9999),
 pendentes integer CHECK (pendentes BETWEEN 0 AND 2000),
 ultima_comunicacao timestamptz NOT NULL DEFAULT clock_timestamp(),
 ultima_falha timestamptz
);
ALTER TABLE bigmais_exp.producao_coletores_monitor_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bigmais_exp.producao_coletores_monitor_v1 FROM PUBLIC, anon, authenticated, service_role;
DO $patch$
DECLARE f text;
 old1 text := $a$  IF p_dados<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos inesperados';END IF;
  WITH base AS ($a$;
 new1 text := $b$  IF p_dados<>'{}'::jsonb THEN
   IF (p_dados-ARRAY['monitor'])<>'{}'::jsonb OR jsonb_typeof(p_dados->'monitor') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
   -- Telemetria opcional, separada da autorização e dos registros de separação.
   IF (p_dados->'monitor'-ARRAY['equipamento','revisao','pendentes','falha'])='{}'::jsonb
    AND coalesce(p_dados->'monitor'->>'equipamento','') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    AND jsonb_typeof(p_dados->'monitor'->'revisao')='number'
    AND coalesce(p_dados->'monitor'->>'revisao','') ~ '^[0-9]{2,4}$'
    AND jsonb_typeof(p_dados->'monitor'->'falha')='boolean'
    AND (p_dados->'monitor'->'pendentes'='null'::jsonb OR
     (jsonb_typeof(p_dados->'monitor'->'pendentes')='number' AND coalesce(p_dados->'monitor'->>'pendentes','') ~ '^[0-9]{1,4}$'))
    THEN
    BEGIN
     INSERT INTO bigmais_exp.producao_coletores_monitor_v1(sessao_id,equipamento,revisao,pendentes,ultima_comunicacao,ultima_falha)
     SELECT p_session_id,(m->>'equipamento')::uuid,(m->>'revisao')::integer,(m->>'pendentes')::integer,clock_timestamp(),CASE WHEN (m->>'falha')::boolean THEN clock_timestamp() END
     FROM (SELECT p_dados->'monitor' m) v
     WHERE (m->>'revisao')::integer BETWEEN 39 AND 9999 AND ((m->>'pendentes') IS NULL OR (m->>'pendentes')::integer BETWEEN 0 AND 2000)
     ON CONFLICT(sessao_id) DO UPDATE SET equipamento=excluded.equipamento,revisao=excluded.revisao,pendentes=excluded.pendentes,
      ultima_comunicacao=excluded.ultima_comunicacao,ultima_falha=coalesce(excluded.ultima_falha,producao_coletores_monitor_v1.ultima_falha)
     WHERE producao_coletores_monitor_v1.ultima_comunicacao<clock_timestamp()-interval '10 seconds';
    EXCEPTION WHEN foreign_key_violation OR check_violation OR insufficient_privilege THEN NULL;
    END;
   END IF;
  END IF;
  WITH base AS ($b$;
 old2 text := $c$  END IF;
  RETURN v_result;
 ELSIF p_operacao='designar' THEN$c$;
 new2 text := $d$    v_result := jsonb_set(v_result,'{diagnostico,coletores}',
     (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.ultima_comunicacao DESC),'[]'::jsonb)
      FROM (SELECT * FROM (
       SELECT DISTINCT ON (equipamento) equipamento::text,revisao,pendentes,ultima_comunicacao,ultima_falha
       FROM bigmais_exp.producao_coletores_monitor_v1
       WHERE ultima_comunicacao >= clock_timestamp()-interval '24 hours'
       ORDER BY equipamento,ultima_comunicacao DESC
      ) u ORDER BY ultima_comunicacao DESC LIMIT 100) t),true);
  END IF;
  RETURN v_result;
 ELSIF p_operacao='designar' THEN$d$;
BEGIN
 SELECT pg_get_functiondef('public.bigmais_exp_producao_coletor_v1(uuid,uuid,text,jsonb)'::regprocedure) INTO STRICT f;
 IF (length(f)-length(replace(f,old1,'')))/length(old1)<>1 THEN RAISE EXCEPTION 'Unexpected collector definition'; END IF;
 EXECUTE replace(f,old1,new1);
 SELECT pg_get_functiondef('public.bigmais_exp_producao_departamentos_v1(uuid,uuid,text,jsonb)'::regprocedure) INTO STRICT f;
 IF strpos(f,'monitoramento_servidor')=0 OR (length(f)-length(replace(f,old2,'')))/length(old2)<>1 THEN RAISE EXCEPTION 'Unexpected department definition'; END IF;
 EXECUTE replace(f,old2,new2);
END $patch$;
NOTIFY pgrst, 'reload schema';
```

### Correção da validação JSONB — revisão 39

O ensaio SQL direto detectou precedência de operadores no trecho de remoção de chaves. A migração incremental `producao_dev_monitor_coletor_parenteses_jsonb` foi aplicada imediatamente apenas no DEV. A expressão corrigida `((p_dados->'monitor')-ARRAY['equipamento','revisao','pendentes','falha'])` foi executada com amostra sintética: campos, revisão e falha validados como verdadeiros. EXPLAIN do INSERT confirmou resolução de conflito pela chave de sessão. Identidade inexistente rejeitada; tabela com RLS e sem grants diretos. Sem amostras reais ainda. A correção deve seguir a migração inicial na ordem de liberação.

### Comparativo de catálogo atualizado — 11/12/2026

Consulta somente leitura aos dois catálogos. DEV / oficial / só DEV / divergentes comuns: tabelas 48/28/20/0; colunas 427/199/228/0; índices 104/57/47/0; triggers 31/23/8/0; funções 212/120/92/18; constraints 214/95/119/3. Nenhum objeto exclusivo do oficial nesses seis recortes. Hashes de funções incluem definição e EXECUTE dos três papéis; tabelas incluem flags RLS e teste agregado de privilégios, não equivalem a auditoria completa de grants. A tabela adicional do monitor integra o futuro delta. Não executar o histórico DEV no oficial. CI da revisão 39: 360/360 testes aprovados, publicação concluída. Delta SQL integral, restauração em ambiente isolado e pacote oficial ainda não validados. Nenhuma mudança no oficial.
