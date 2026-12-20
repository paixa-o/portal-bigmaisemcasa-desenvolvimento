-- Supabase DEV: auxiliares de leitura v7.4.0 como funções SOMBRA, sem rotas de escrita habilitadas.
-- NÃO ativa gatilhos, NÃO converte designações legadas e NÃO publica endpoints.
DO $guard$ BEGIN
 IF to_regprocedure('bigmais_exp.producao_acougue_instrucao_v740(bigint,bigint)') IS NOT NULL THEN RAISE EXCEPTION 'Já existe producao_acougue_instrucao_v740; revisão necessária'; END IF;
 IF to_regprocedure('bigmais_exp.producao_acougue_tipo_envio_v740(bigint)') IS NOT NULL THEN RAISE EXCEPTION 'Já existe producao_acougue_tipo_envio_v740; revisão necessária'; END IF;
 IF to_regprocedure('bigmais_exp.producao_coletor_tem_pendencias_v740(uuid)') IS NOT NULL THEN RAISE EXCEPTION 'Já existe producao_coletor_tem_pendencias_v740; revisão necessária'; END IF;
 IF to_regprocedure('bigmais_exp.producao_acougue_estado_v740(bigint,bigint)') IS NOT NULL THEN RAISE EXCEPTION 'Já existe producao_acougue_estado_v740; revisão necessária'; END IF;
 IF to_regprocedure('bigmais_exp.producao_acougue_estado_efetivo_v740(bigint,bigint)') IS NOT NULL THEN RAISE EXCEPTION 'Já existe producao_acougue_estado_efetivo_v740; revisão necessária'; END IF;
 IF to_regprocedure('bigmais_exp.producao_acougue_envio_elegivel_v740(bigint,uuid)') IS NOT NULL THEN RAISE EXCEPTION 'Já existe producao_acougue_envio_elegivel_v740; revisão necessária'; END IF;
 IF to_regprocedure('bigmais_exp.producao_previa_complemento_v740(bigint,bigint)') IS NOT NULL THEN RAISE EXCEPTION 'Já existe producao_previa_complemento_v740; revisão necessária'; END IF;
 IF to_regprocedure('bigmais_exp.producao_gestao_envios_v740(text[],jsonb)') IS NOT NULL THEN RAISE EXCEPTION 'Já existe producao_gestao_envios_v740; revisão necessária'; END IF;
 IF to_regprocedure('bigmais_exp.producao_acougue_gestao_envios_v740(jsonb,jsonb)') IS NOT NULL THEN RAISE EXCEPTION 'Já existe producao_acougue_gestao_envios_v740; revisão necessária'; END IF;
 IF to_regprocedure('bigmais_exp.producao_coletor_envios_v740(uuid,uuid)') IS NOT NULL THEN RAISE EXCEPTION 'Já existe producao_coletor_envios_v740; revisão necessária'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_acougue_instrucao_v740(p_designacao bigint, p_item bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT jsonb_build_object(
  'designacao_id',s.designacao_id::text,'item_id',s.item_id::text,'loja_id',s.loja_id,
  'pedido_id',s.pedido_id,'loja',s.origem->>'loja','data_prevista',s.origem->>'data_prevista',
  'rota',s.origem->>'rota','modalidade',s.origem->>'modalidade','turno',s.origem->>'turno',
  'sku',s.origem->>'sku','ean',s.origem->>'ean','descricao',s.origem->>'descricao',
  'departamento',s.origem->>'departamento','observacao',s.origem->>'observacao',
  'grupo_separacao',s.origem->'grupo_origem','quantidade_designada',s.quantidade,
  'unidade_designada',s.unidade,'qtd_origem',(s.origem->>'qtd_origem_no_envio')::numeric,
  'preco_venda',(s.origem->>'preco_venda_no_envio')::numeric,
  'designacao_enviada_em',s.origem->>'enviado_em',
  'snapshot_versao',s.versao,'snapshot_capturado_em',s.capturado_em,
  'alertas_origem',to_jsonb(array_remove(ARRAY[
   CASE WHEN p.id IS NULL OR p.arquivo_id IS NOT NULL OR p.arquivado_em IS NOT NULL THEN 'PEDIDO_INDISPONIVEL' END,
   CASE WHEN p.loja_id IS DISTINCT FROM s.loja_id OR p.pedido_id IS DISTINCT FROM s.pedido_id THEN 'IDENTIDADE_PEDIDO' END,
   CASE WHEN p.status_origem='CANCELADO' THEN 'PEDIDO_CANCELADO' END,
   CASE WHEN p.status_origem IS NULL OR p.status_origem NOT IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO','EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA','ENTREGUE','CANCELADO') THEN 'STATUS_DESCONHECIDO' END,
   CASE WHEN i.id IS NULL OR i.pedido_pk IS DISTINCT FROM s.pedido_pk OR i.sku IS DISTINCT FROM s.origem->>'sku' OR i.unidade IS DISTINCT FROM s.unidade THEN 'IDENTIDADE_PRODUTO' END,
   CASE WHEN i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 'PRODUTO_CORTADO' END,
   CASE WHEN i.qtd_origem IS DISTINCT FROM (s.origem->>'qtd_origem_no_envio')::numeric THEN 'QUANTIDADE_ALTERADA' END,
   CASE WHEN (CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END) IS DISTINCT FROM s.origem->>'rota' OR p.modalidade IS DISTINCT FROM s.origem->>'modalidade' THEN 'ROTA_ALTERADA' END,
   CASE WHEN p.data_prevista::text IS DISTINCT FROM s.origem->>'data_prevista' THEN 'PREVISAO_ALTERADA' END,
   CASE WHEN i.observacao IS DISTINCT FROM s.origem->>'observacao' THEN 'OBSERVACAO_ALTERADA' END,
   CASE WHEN i.departamento IS DISTINCT FROM s.origem->>'departamento' THEN 'DEPARTAMENTO_ALTERADO' END
  ]::text[],NULL)),
  -- Alterações comerciais são exclusivamente informativas, inclusive cancelamento.
  'bloqueio_origem',NULL::text
 )
 FROM bigmais_exp.producao_designacao_snapshot_v1 s
 LEFT JOIN bigmais_exp.pedidos p ON p.id=s.pedido_pk
 LEFT JOIN bigmais_exp.pedidos_itens i ON i.id=s.item_id
 WHERE s.designacao_id=p_designacao AND s.item_id=p_item;
$function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_acougue_instrucao_v740(bigint,bigint) FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_acougue_tipo_envio_v740(p_designacao bigint)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s WHERE s.designacao_id=p_designacao)
 AND NOT EXISTS(
 SELECT 1 FROM bigmais_exp.producao_designacao_itens di LEFT JOIN bigmais_exp.producao_designacao_snapshot_v1 s USING(designacao_id,item_id)
 JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id
 WHERE di.designacao_id=p_designacao AND (s.item_id IS NULL OR s.loja_id IS DISTINCT FROM d.loja_id OR NOT coalesce(
 translate(upper(s.origem->>'departamento'),'Ç','C')='ACOUGUE' OR
 (translate(upper(s.origem->>'departamento'),'Í','I')='PERECIVEIS' AND translate(upper(btrim(s.origem->'grupo_origem'->>'nome')),'ÍÃ','IA')='PERECIVEIS DE BALCAO'),false)))
$function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_acougue_tipo_envio_v740(bigint) FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_coletor_tem_pendencias_v740(p_separador uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT EXISTS (
  SELECT 1 FROM (
   SELECT DISTINCT ON (m.equipamento) m.equipamento,m.pendentes
   FROM bigmais_exp.producao_coletores_monitor_v1 m
   JOIN auth.sessions se ON se.id=m.sessao_id
   WHERE se.user_id=p_separador
   ORDER BY m.equipamento,m.ultima_comunicacao DESC NULLS FIRST
  ) atual WHERE atual.pendentes IS DISTINCT FROM 0
 );
$function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_coletor_tem_pendencias_v740(uuid) FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_acougue_estado_v740(p_designacao bigint, p_item bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT j.instrucao || jsonb_build_object(
  'canal_inicio',d.canal_inicio,'iniciado_coletor_em',d.iniciado_coletor_em,
  'finalizado_em',d.finalizado_em,'iniciado_em',di.iniciado_em,'concluido_em',di.concluido_em,
  'quantidade_separada',di.quantidade_separada,'motivo_divergencia',di.motivo_divergencia,
  'revisao_execucao',di.revisao_execucao,
  'situacao_separacao',CASE
   WHEN d.situacao='CANCELADA' THEN 'CANCELADA'
   WHEN NOT di.ativo OR di.origem_superada THEN 'NAO_ELEGIVEL'
   WHEN di.concluido_em IS NOT NULL THEN CASE WHEN di.quantidade_separada>=di.quantidade THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN d.finalizado_em IS NOT NULL THEN 'NAO_ELEGIVEL'
   WHEN di.iniciado_em IS NOT NULL THEN 'EM_SEPARACAO'
   ELSE 'DESIGNADO' END,
  'aguardando_cliente',EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes a WHERE a.designacao_id=di.designacao_id AND a.item_id=di.item_id AND a.situacao='PENDENTE' AND (a.decisao_cliente='AGUARDANDO' OR (a.decisao_cliente='APROVADA' AND a.quantidade_autorizada IS NULL))),
  'sugestoes',coalesce((SELECT jsonb_agg(to_jsonb(a)-ARRAY['criado_por','concluido_por','decisao_por'] ORDER BY a.id) FROM bigmais_exp.producao_acougue_sugestoes a WHERE a.designacao_id=di.designacao_id AND a.item_id=di.item_id AND a.decisao_cliente='APROVADA' AND a.quantidade_autorizada IS NOT NULL),'[]'::jsonb)
 )
 FROM bigmais_exp.producao_designacao_itens di
 JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id
 CROSS JOIN LATERAL (SELECT bigmais_exp.producao_acougue_instrucao_v740(di.designacao_id,di.item_id) instrucao) j
 WHERE di.designacao_id=p_designacao AND di.item_id=p_item AND j.instrucao IS NOT NULL;
$function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_acougue_estado_v740(bigint,bigint) FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_acougue_estado_efetivo_v740(p_designacao bigint, p_item bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT j.estado || jsonb_build_object('pedido_retirado',r.retirado,
 'situacao_separacao',CASE WHEN r.retirado AND j.estado->>'concluido_em' IS NULL THEN 'CANCELADA' ELSE j.estado->>'situacao_separacao' END,
 'aguardando_cliente',CASE WHEN r.retirado THEN false ELSE (j.estado->>'aguardando_cliente')::boolean END)
 FROM (SELECT bigmais_exp.producao_acougue_estado_v740(p_designacao,p_item) estado) j
 CROSS JOIN LATERAL (SELECT bigmais_exp.producao_pedido_retirado_v740(p_designacao,p_item) retirado) r
 WHERE j.estado IS NOT NULL
$function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_acougue_estado_efetivo_v740(bigint,bigint) FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_acougue_envio_elegivel_v740(p_designacao bigint, p_ator uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT EXISTS(
  SELECT 1 FROM bigmais_exp.producao_designacoes d
  JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id
  JOIN bigmais_exp.lojas l ON l.id=d.loja_id
  WHERE d.id=p_designacao AND d.separador_auth_id=p_ator AND a.ativo AND a.habilitado
   AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
   AND (d.canal_inicio='ACOUGUE' OR (d.canal_inicio IS NULL AND d.iniciado_coletor_em IS NULL
    AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens z WHERE z.designacao_id=d.id AND z.iniciado_em IS NOT NULL)))
   AND EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s WHERE s.designacao_id=d.id)
   AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di
    LEFT JOIN bigmais_exp.producao_designacao_snapshot_v1 s USING(designacao_id,item_id)
    WHERE di.designacao_id=d.id AND (s.item_id IS NULL OR s.loja_id IS DISTINCT FROM d.loja_id OR NOT coalesce(
      s.origem->>'departamento'='ACOUGUE' OR
      (s.origem->>'departamento'='PERECIVEIS' AND translate(upper(btrim(s.origem->'grupo_origem'->>'nome')),'ÍÃ','IA')='PERECIVEIS DE BALCAO'),false)))
 )
$function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_acougue_envio_elegivel_v740(bigint,uuid) FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_previa_complemento_v740(p_designacao bigint, p_item bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE s bigmais_exp.producao_designacao_snapshot_v1%ROWTYPE;
 d bigmais_exp.producao_designacoes%ROWTYPE; di bigmais_exp.producao_designacao_itens%ROWTYPE;
 p bigmais_exp.pedidos%ROWTYPE; i bigmais_exp.pedidos_itens%ROWTYPE;
 base jsonb; alvo numeric; fisico numeric; saldo numeric; conf text; historico jsonb:='[]'; c record;
BEGIN
 base:=jsonb_build_object('modo','PREVIA_COMPLEMENTO','designacao_id',p_designacao::text,'item_id',p_item::text,
  'disponivel',false,'quantidade_complementar',NULL,'cria_designacao',false);
 SELECT * INTO s FROM bigmais_exp.producao_designacao_snapshot_v1 WHERE designacao_id=p_designacao AND item_id=p_item;
 IF NOT FOUND THEN RETURN base||jsonb_build_object('motivo','SEM_SNAPSHOT');END IF;
 SELECT * INTO STRICT d FROM bigmais_exp.producao_designacoes WHERE id=p_designacao;
 SELECT * INTO STRICT di FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=p_designacao AND item_id=p_item;
 IF d.situacao IS DISTINCT FROM 'RASCUNHO' OR d.finalizado_em IS NULL OR di.concluido_em IS NULL OR di.quantidade_separada IS NULL
  OR NOT di.ativo OR di.origem_superada OR di.registro_encerramento IS NULL OR bigmais_exp.producao_pedido_retirado_v740(p_designacao,p_item)
 THEN RETURN base||jsonb_build_object('motivo','ENVIO_NAO_ELEGIVEL');END IF;
 -- Não inferir saldo de uma cadeia, de baixa substituída ou de ajuste físico legado.
 IF di.complemento_de IS NOT NULL OR coalesce(di.saldo_anterior,0)<>0 OR coalesce(di.retirado_acumulado,0)<>0
  OR di.alvo_conferido IS NOT NULL OR di.sugestao_sku IS NOT NULL OR di.sugestao_ean IS NOT NULL OR di.sugestao_descricao IS NOT NULL
  OR EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes a WHERE a.designacao_id=p_designacao AND a.item_id=p_item)
 THEN RETURN base||jsonb_build_object('motivo','CONFERENCIA_ESPECIFICA');END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens x WHERE x.item_id=p_item AND x.designacao_id<>p_designacao AND x.reserva_complemento_v740 IS NULL
  AND (x.ativo OR x.iniciado_em IS NOT NULL OR x.concluido_em IS NOT NULL OR x.quantidade_separada IS NOT NULL))
 THEN RETURN base||jsonb_build_object('motivo','OUTRO_VINCULO');END IF;
 SELECT * INTO p FROM bigmais_exp.pedidos WHERE id=s.pedido_pk;
 SELECT * INTO i FROM bigmais_exp.pedidos_itens WHERE id=p_item;
 IF p.id IS NULL OR i.id IS NULL OR p.loja_id IS DISTINCT FROM s.loja_id OR d.loja_id IS DISTINCT FROM s.loja_id
  OR p.pedido_id IS DISTINCT FROM s.pedido_id OR i.pedido_pk IS DISTINCT FROM s.pedido_pk
  OR p.arquivo_id IS NOT NULL OR p.arquivado_em IS NOT NULL OR NOT coalesce(p.status_origem=ANY(bigmais_exp.producao_status_elegiveis_v1()),false)
  OR i.item_cortado IS TRUE OR i.item_incluido IS TRUE OR i.qtd_origem IS NULL OR i.qtd_origem<=0
 THEN RETURN base||jsonb_build_object('motivo','PEDIDO_NAO_ELEGIVEL');END IF;
 IF i.sku IS DISTINCT FROM s.origem->>'sku' OR i.ean IS DISTINCT FROM s.origem->>'ean'
  OR i.unidade IS DISTINCT FROM s.unidade OR i.departamento IS DISTINCT FROM s.origem->>'departamento'
  OR (CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END) IS DISTINCT FROM s.origem->>'rota'
  OR p.modalidade IS DISTINCT FROM s.origem->>'modalidade' OR i.observacao IS DISTINCT FROM s.origem->>'observacao'
  OR (s.unidade='KG' AND coalesce(i.observacao,'')~* '^[[:space:]]*[0-9]+[[:space:]]+unidade')
 THEN RETURN base||jsonb_build_object('motivo','CONFERENCIA_ESPECIFICA');END IF;
 alvo:=coalesce(di.alvo_origem,s.quantidade);
 fisico:=di.quantidade_separada;
 -- Somar somente resultados de complementos encerrados e conferidos.
 FOR c IN SELECT x.*,h.situacao AS situacao_envio,h.finalizado_em,r.liberado_em,r.designacao_origem,r.quantidade AS qtd_reserva,
    r.quantidade_registrada AS fisico_reserva,r.quantidade_atual AS alvo_reserva,ss.origem AS dados_envio,ss.pedido_pk,ss.loja_id
  FROM bigmais_exp.producao_designacao_itens x JOIN bigmais_exp.producao_designacoes h ON h.id=x.designacao_id
  JOIN bigmais_exp.producao_reservas_complemento_v740 r ON r.chave=x.reserva_complemento_v740
  JOIN bigmais_exp.producao_designacao_snapshot_v1 ss ON ss.designacao_id=x.designacao_id AND ss.item_id=x.item_id
  WHERE x.item_id=p_item AND x.reserva_complemento_v740 IS NOT NULL ORDER BY x.designacao_id
 LOOP
  IF c.designacao_origem IS DISTINCT FROM p_designacao OR c.complemento_de IS DISTINCT FROM p_designacao
   OR c.loja_id IS DISTINCT FROM s.loja_id OR c.pedido_pk IS DISTINCT FROM s.pedido_pk
   OR c.dados_envio->>'sku' IS DISTINCT FROM s.origem->>'sku' OR c.dados_envio->>'ean' IS DISTINCT FROM s.origem->>'ean'
   OR c.unidade IS DISTINCT FROM s.unidade OR c.dados_envio->>'observacao' IS DISTINCT FROM s.origem->>'observacao'
   OR c.liberado_em IS NULL OR c.finalizado_em IS NULL OR c.registro_encerramento IS NULL
   OR c.origem_superada OR c.sugestao_sku IS NOT NULL OR c.sugestao_ean IS NOT NULL OR c.sugestao_descricao IS NOT NULL
   OR c.alvo_conferido IS NOT NULL OR coalesce(c.retirado_acumulado,0)<>0
   OR bigmais_exp.producao_pedido_retirado_v740(c.designacao_id,p_item)
   OR EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes z WHERE z.designacao_id=c.designacao_id AND z.item_id=p_item)
   OR c.saldo_anterior IS DISTINCT FROM fisico OR c.fisico_reserva IS DISTINCT FROM fisico
   OR c.quantidade IS DISTINCT FROM c.qtd_reserva OR c.alvo_origem IS DISTINCT FROM c.alvo_reserva
  THEN RETURN base||jsonb_build_object('motivo','CONFERENCIA_ESPECIFICA');END IF;
  IF c.situacao_envio='CANCELADA' AND NOT c.ativo AND c.iniciado_em IS NULL AND c.concluido_em IS NULL AND c.quantidade_separada IS NULL THEN
   NULL; -- Sem execução: o saldo e o alvo anterior não mudam.
  ELSIF c.situacao_envio='RASCUNHO' AND c.ativo AND c.concluido_em IS NOT NULL AND c.quantidade_separada=c.quantidade THEN
   fisico:=fisico+c.quantidade_separada;alvo:=greatest(alvo,c.alvo_origem);
  ELSE RETURN base||jsonb_build_object('motivo','CONFERENCIA_ESPECIFICA');END IF;
  historico:=historico||jsonb_build_array(jsonb_build_array(c.designacao_id,c.finalizado_em,c.situacao_envio,c.revisao_execucao,c.quantidade_separada,c.reserva_complemento_v740,c.liberado_em,c.registro_encerramento));
 END LOOP;
 saldo:=i.qtd_origem-fisico;
 IF fisico<0 OR (s.unidade='UN' AND (i.qtd_origem<>trunc(i.qtd_origem) OR fisico<>trunc(fisico)))
 THEN RETURN base||jsonb_build_object('motivo','CONFERENCIA_ESPECIFICA');END IF;
 -- Uma falta anterior, por si só, não justifica novo envio.
 IF i.qtd_origem<=alvo OR saldo<=0 THEN RETURN base||jsonb_build_object('motivo','SEM_SALDO');END IF;
 conf:=md5(jsonb_build_array(s.designacao_id,s.item_id,s.capturado_em,s.origem,s.quantidade,s.unidade,
  d.finalizado_em,di.revisao_execucao,di.quantidade_separada,di.registro_encerramento,
  p.ultima_importacao_id,p.status_origem,p.data_prevista,p.rota,p.modalidade,i.qtd_origem,i.sku,i.ean,i.observacao,historico)::text);
 RETURN base||jsonb_build_object('disponivel',true,'motivo',NULL,'quantidade_original',s.quantidade,
  'quantidade_atual',i.qtd_origem,'quantidade_registrada',fisico,'quantidade_complementar',saldo,
  'unidade',s.unidade,'conferencia',conf,'pedido_id',s.pedido_id);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_previa_complemento_v740(bigint,bigint) FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_gestao_envios_v740(p_lojas text[], p_resultado jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 WITH cabecalhos AS (
 SELECT d.id,jsonb_build_object('id',d.id::text,'loja_id',d.loja_id,
  'canal_inicio',d.canal_inicio,'departamento',d.departamento,'rota',d.rota_retirada,
  'modo_separacao',d.modo_separacao,'separador',min(s.origem->>'separador'),'situacao',d.situacao,
  'criado_em',d.criado_em,'motivo_encerramento_admin',d.motivo_encerramento_admin,'finalizado_em',d.finalizado_em,
  'separador_id',d.separador_auth_id::text,'loja_nome','Loja '||min(s.origem->>'loja'),
  'previsoes',jsonb_agg(DISTINCT s.origem->>'data_prevista'),'pedidos_total',count(DISTINCT s.pedido_pk),
  'itens',count(*),'retiradas',count(*) FILTER(WHERE bigmais_exp.producao_pedido_retirado_v740(d.id,s.item_id)),
  'snapshot_versao',1) linha
 FROM bigmais_exp.producao_designacoes d JOIN bigmais_exp.producao_designacao_snapshot_v1 s ON s.designacao_id=d.id
 WHERE d.loja_id=ANY(p_lojas) AND s.loja_id=d.loja_id
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di LEFT JOIN bigmais_exp.producao_designacao_snapshot_v1 ss USING(designacao_id,item_id)
  WHERE di.designacao_id=d.id AND (ss.item_id IS NULL OR ss.loja_id IS DISTINCT FROM d.loja_id))
 GROUP BY d.id
 ), itens AS (
 SELECT (j.estado-ARRAY['sugestoes','aguardando_cliente','bloqueio_origem'])||
 jsonb_build_object('loja','Loja '||(s.origem->>'loja'),'pedido_pk',s.pedido_pk::text,
  'modo_separacao',s.origem->>'modo_separacao','separador',s.origem->>'separador','separador_id',d.separador_auth_id::text,
  'status_origem',s.origem->>'status_origem_no_envio','unidade',s.unidade,
  'qtd_original',(s.origem->>'qtd_original_no_envio')::numeric,'item_cortado',false,
  'item_incluido',false,'item_ajustado',coalesce((s.origem->>'item_ajustado_no_envio')::boolean,false),
  'origem_superada',di.origem_superada,
   'reserva_complemento_v740',di.reserva_complemento_v740::text,'complemento_de',di.complemento_de::text,'saldo_anterior',di.saldo_anterior,'alvo_origem',di.alvo_origem,
  'saldo_separado_acumulado',coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0),
  'retirado_acumulado',di.retirado_acumulado,'sugestao_sku',di.sugestao_sku,'sugestao_ean',di.sugestao_ean,'sugestao_descricao',di.sugestao_descricao,
  'concluido_pelo_separador',di.concluido_por=d.separador_auth_id,'registro_encerramento',di.registro_encerramento,
  'situacao_separacao',CASE WHEN d.situacao='CANCELADA' AND di.concluido_em IS NOT NULL THEN CASE WHEN di.quantidade_separada>=di.quantidade THEN 'SEPARADO' ELSE 'DIVERGENCIA' END ELSE j.estado->>'situacao_separacao' END,
  'pedido_cancelado',EXISTS(SELECT 1 FROM bigmais_exp.pedidos p WHERE p.id=s.pedido_pk AND p.loja_id=s.loja_id AND p.pedido_id=s.pedido_id AND p.status_origem='CANCELADO' AND p.arquivo_id IS NULL AND p.arquivado_em IS NULL)
 ) linha
 FROM cabecalhos c JOIN bigmais_exp.producao_designacoes d ON d.id=c.id
 JOIN bigmais_exp.producao_designacao_snapshot_v1 s ON s.designacao_id=d.id
 JOIN bigmais_exp.producao_designacao_itens di ON di.designacao_id=s.designacao_id AND di.item_id=s.item_id
 CROSS JOIN LATERAL (SELECT bigmais_exp.producao_acougue_estado_efetivo_v740(d.id,s.item_id) estado) j
 -- Mesma janela original de três dias; envios abertos nunca são omitidos por data.
 WHERE (s.origem->>'data_prevista')::date BETWEEN (now() AT TIME ZONE 'America/Sao_Paulo')::date-1 AND (now() AT TIME ZONE 'America/Sao_Paulo')::date+1
 OR (d.situacao='RASCUNHO' AND d.finalizado_em IS NULL)
 ), combinados AS (
 SELECT x linha FROM jsonb_array_elements(p_resultado->'itens') x
 WHERE NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s WHERE s.designacao_id::text=x->>'designacao_id')
 UNION ALL SELECT linha FROM itens
 ), titulos AS (
 SELECT x linha FROM jsonb_array_elements(p_resultado->'designacoes') x
 WHERE NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s WHERE s.designacao_id::text=x->>'id')
 UNION ALL SELECT linha FROM cabecalhos
 )
 SELECT p_resultado||jsonb_build_object('itens',(SELECT coalesce(jsonb_agg(linha ORDER BY linha->>'loja_id',linha->>'departamento',linha->>'rota',linha->>'pedido_id',linha->>'sku'),'[]') FROM combinados),
 'designacoes',(SELECT coalesce(jsonb_agg(linha ORDER BY (linha->>'id')::bigint DESC),'[]') FROM titulos));
$function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_gestao_envios_v740(text[],jsonb) FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_acougue_gestao_envios_v740(p_lojas jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT coalesce(jsonb_agg(j.estado||jsonb_build_object(
  'separador',s.origem->>'separador','pedido_pk',s.pedido_pk::text,
  'pedido_cancelado',EXISTS(SELECT 1 FROM bigmais_exp.pedidos p WHERE p.id=s.pedido_pk AND p.loja_id=s.loja_id AND p.pedido_id=s.pedido_id AND p.status_origem='CANCELADO' AND p.arquivo_id IS NULL AND p.arquivado_em IS NULL),
  'sugestoes',coalesce((SELECT jsonb_agg(to_jsonb(a)-ARRAY['criado_por','concluido_por','decisao_por'] ORDER BY a.id) FROM bigmais_exp.producao_acougue_sugestoes a WHERE a.designacao_id=s.designacao_id AND a.item_id=s.item_id),'[]'::jsonb)
 ) ORDER BY s.pedido_id,s.origem->>'descricao',s.item_id),'[]'::jsonb)
 FROM bigmais_exp.producao_designacao_snapshot_v1 s
 JOIN bigmais_exp.producao_designacoes d ON d.id=s.designacao_id
 CROSS JOIN LATERAL (SELECT bigmais_exp.producao_acougue_estado_efetivo_v740(d.id,s.item_id) estado) j
 WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(p_lojas) x WHERE x->>'id'=d.loja_id)
 AND bigmais_exp.producao_acougue_tipo_envio_v740(d.id)
 AND (d.canal_inicio='ACOUGUE' OR (d.canal_inicio IS NULL AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND d.situacao='RASCUNHO'))
 AND (CASE WHEN p_dados ? 'data' THEN (s.origem->>'data_prevista')::date=(p_dados->>'data')::date
 ELSE (coalesce(p_dados->>'pedido','')='' AND (d.finalizado_em IS NULL OR d.finalizado_em >= date_trunc('day',now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo') OR s.pedido_id=p_dados->>'pedido') END)
$function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_acougue_gestao_envios_v740(jsonb,jsonb) FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_coletor_envios_v740(p_ator uuid, p_sessao uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE linhas jsonb;
BEGIN
 IF NOT bigmais_exp.producao_piloto_real_ativo() OR NOT EXISTS(
  SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 a JOIN auth.sessions se ON se.user_id=a.auth_id
  WHERE a.auth_id=p_ator AND a.ativo AND se.id=p_sessao AND (se.not_after IS NULL OR se.not_after>clock_timestamp())
 ) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso não autorizado';END IF;
 SELECT coalesce(jsonb_agg(
  (j.estado-ARRAY['sugestoes','aguardando_cliente','bloqueio_origem']) ||
  jsonb_build_object(
   'loja','Loja '||(s.origem->>'loja'),
   'modo_separacao',s.origem->>'modo_separacao',
   'separador_id',d.separador_auth_id::text,'separador',s.origem->>'separador',
   'status_origem',s.origem->>'status_origem_no_envio',
   'opcao_troca',s.origem->>'opcao_troca',
   'hora_prevista_inicio',s.origem->>'hora_prevista_inicio','hora_prevista_fim',s.origem->>'hora_prevista_fim',
   'unidade',s.unidade,'qtd_original',(s.origem->>'qtd_original_no_envio')::numeric,
   'valor_origem',(s.origem->>'valor_origem_no_envio')::numeric,
   'item_cortado',false,'item_incluido',false,'item_ajustado',coalesce((s.origem->>'item_ajustado_no_envio')::boolean,false),
   'origem_superada',di.origem_superada,'complemento_de',di.complemento_de::text,
   'saldo_anterior',di.saldo_anterior,'alvo_origem',di.alvo_origem,
   'saldo_separado_acumulado',coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0),
   'retirado_acumulado',di.retirado_acumulado,
   'sugestao_sku',di.sugestao_sku,'sugestao_ean',di.sugestao_ean,'sugestao_descricao',di.sugestao_descricao,
   'concluido_pelo_separador',di.concluido_por=d.separador_auth_id,
   'piloto_real',true,'painel_preparo',bigmais_exp.producao_acougue_tipo_envio_v740(d.id),
   'registro_encerramento',di.registro_encerramento)
  ORDER BY s.loja_id,s.origem->>'departamento',s.origem->>'rota',s.pedido_id,s.origem->>'sku',s.item_id),'[]'::jsonb) INTO linhas
 FROM bigmais_exp.producao_designacao_snapshot_v1 s
 JOIN bigmais_exp.producao_designacoes d ON d.id=s.designacao_id
 JOIN bigmais_exp.producao_designacao_itens di ON di.designacao_id=s.designacao_id AND di.item_id=s.item_id
 JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id
 JOIN bigmais_exp.lojas l ON l.id=d.loja_id
 CROSS JOIN LATERAL (SELECT bigmais_exp.producao_acougue_estado_efetivo_v740(d.id,s.item_id) estado) j
 WHERE d.separador_auth_id=p_ator AND a.ativo AND d.situacao='RASCUNHO'
  AND d.canal_inicio IS DISTINCT FROM 'ACOUGUE'
  AND d.loja_id=ANY(a.lojas_adicionais)
  AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
  AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens z LEFT JOIN bigmais_exp.producao_designacao_snapshot_v1 ss USING(designacao_id,item_id)
   WHERE z.designacao_id=d.id AND (ss.item_id IS NULL OR ss.loja_id IS DISTINCT FROM d.loja_id));
 -- Inclui marcadores retirados para que a fila local consiga identificar conflitos.
 -- A interface só exibe os itens restantes; não omitir silenciosamente registros locais.
 RETURN jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'itens',linhas);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_coletor_envios_v740(uuid,uuid) FROM PUBLIC, anon, authenticated, service_role;
DO $check$ BEGIN
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc WHERE oid='bigmais_exp.producao_acougue_instrucao_v740(bigint,bigint)'::regprocedure) IS DISTINCT FROM '051dd31fa2ecde7cc8d4ff79c5821a82' THEN RAISE EXCEPTION 'Hash divergente producao_acougue_instrucao_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc WHERE oid='bigmais_exp.producao_acougue_tipo_envio_v740(bigint)'::regprocedure) IS DISTINCT FROM '1938200be9345f444f72312e74753073' THEN RAISE EXCEPTION 'Hash divergente producao_acougue_tipo_envio_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc WHERE oid='bigmais_exp.producao_coletor_tem_pendencias_v740(uuid)'::regprocedure) IS DISTINCT FROM '90260dc676901f5784a49e2e9084afe7' THEN RAISE EXCEPTION 'Hash divergente producao_coletor_tem_pendencias_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc WHERE oid='bigmais_exp.producao_acougue_estado_v740(bigint,bigint)'::regprocedure) IS DISTINCT FROM '8bf02ec0336da77b59ee9583b66c3360' THEN RAISE EXCEPTION 'Hash divergente producao_acougue_estado_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc WHERE oid='bigmais_exp.producao_acougue_estado_efetivo_v740(bigint,bigint)'::regprocedure) IS DISTINCT FROM '4e1eddddb5d51fcb7b6bad459354772f' THEN RAISE EXCEPTION 'Hash divergente producao_acougue_estado_efetivo_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc WHERE oid='bigmais_exp.producao_acougue_envio_elegivel_v740(bigint,uuid)'::regprocedure) IS DISTINCT FROM '4c0b5c9aece0bc04cab8cee5dff45c32' THEN RAISE EXCEPTION 'Hash divergente producao_acougue_envio_elegivel_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc WHERE oid='bigmais_exp.producao_previa_complemento_v740(bigint,bigint)'::regprocedure) IS DISTINCT FROM 'af9e24be82ec9e2732d20f935a848949' THEN RAISE EXCEPTION 'Hash divergente producao_previa_complemento_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc WHERE oid='bigmais_exp.producao_gestao_envios_v740(text[],jsonb)'::regprocedure) IS DISTINCT FROM 'ec81b5ad4e007ad7c4243a9ff8ef37b0' THEN RAISE EXCEPTION 'Hash divergente producao_gestao_envios_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc WHERE oid='bigmais_exp.producao_acougue_gestao_envios_v740(jsonb,jsonb)'::regprocedure) IS DISTINCT FROM '856fc2dc34ca7dc0821064adb97ccd04' THEN RAISE EXCEPTION 'Hash divergente producao_acougue_gestao_envios_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc WHERE oid='bigmais_exp.producao_coletor_envios_v740(uuid,uuid)'::regprocedure) IS DISTINCT FROM 'f4003666dbad963800255abad54965bc' THEN RAISE EXCEPTION 'Hash divergente producao_coletor_envios_v740'; END IF;
END $check$;
