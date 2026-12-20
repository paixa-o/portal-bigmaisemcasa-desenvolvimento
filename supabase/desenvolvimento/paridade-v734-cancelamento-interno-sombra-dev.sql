-- Somente Supabase DEV. Contratos INTERNOS de cancelamento em modo sombra.
-- Nenhuma rota pública ou trigger de cancelamento v740 é ativado nesta migração.
-- Regras: identidade/sessão, loja, pedido CANCELADO, snapshot, conferência e fila offline.
DO $guard$
BEGIN
 IF to_regprocedure('bigmais_exp.producao_retirar_pedido_cancelado_v740(uuid,uuid,bigint,bigint,text,boolean)') IS NOT NULL
 OR to_regprocedure('bigmais_exp.producao_gestao_cancelar_v740(uuid,uuid,jsonb)') IS NOT NULL
 THEN RAISE EXCEPTION 'Contratos já existentes; revisar antes de aplicar'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgname IN
  ('producao_proteger_pedido_retirado_v740','producao_proteger_envio_item_v740','producao_capturar_snapshot_v1')
  AND tgenabled='O')<>3 THEN RAISE EXCEPTION 'Proteções anteriores indisponíveis';END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_retirar_pedido_cancelado_v740(p_ator uuid, p_sessao uuid, p_designacao bigint, p_pedido bigint, p_motivo text, p_confirmado boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; d bigmais_exp.producao_designacoes%ROWTYPE;
 s bigmais_exp.producao_designacao_snapshot_v1%ROWTYPE; n int; feitas int; r timestamptz;
BEGIN
 IF p_confirmado IS DISTINCT FROM true OR p_motivo IS NULL OR length(btrim(p_motivo)) NOT BETWEEN 1 AND 300 THEN
  RAISE EXCEPTION 'Confirme a conferência física e a sincronização e informe a justificativa';
 END IF;
 a:=bigmais_exp.producao_autorizar_escrita_v2(p_ator,p_sessao,'cancelar');
 IF a.auth_id IS DISTINCT FROM p_ator OR p_ator IS NULL OR NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT * INTO d FROM bigmais_exp.producao_designacoes WHERE id=p_designacao FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Designação indisponível'; END IF;
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[d.loja_id]);
 SELECT * INTO s FROM bigmais_exp.producao_designacao_snapshot_v1 WHERE designacao_id=p_designacao AND pedido_pk=p_pedido ORDER BY item_id LIMIT 1;
 IF NOT FOUND OR s.loja_id IS DISTINCT FROM d.loja_id THEN RAISE EXCEPTION 'Pedido não pertence à designação enviada'; END IF;
 SELECT retirado_em INTO r FROM bigmais_exp.producao_designacao_pedidos_retirados_v740 WHERE designacao_id=p_designacao AND pedido_pk=p_pedido;
 IF FOUND THEN RETURN jsonb_build_object('modo','PEDIDO_RETIRADO','designacao_id',p_designacao::text,'pedido_id',s.pedido_id,'retirado_em',r,'reenvio',true); END IF;
 IF d.situacao<>'RASCUNHO' OR d.finalizado_em IS NOT NULL THEN RAISE EXCEPTION 'Designação encerrada';END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=p_designacao AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 ss WHERE ss.designacao_id=di.designacao_id AND ss.item_id=di.item_id)) THEN RAISE EXCEPTION 'Designação legada ou incompleta';END IF;
 -- Trava a identidade comercial correspondente; status de outro pedido ou loja não autoriza retirada.
 PERFORM 1 FROM bigmais_exp.pedidos p WHERE p.id=p_pedido AND p.pedido_id=s.pedido_id AND p.loja_id=s.loja_id AND p.status_origem='CANCELADO' AND p.arquivo_id IS NULL AND p.arquivado_em IS NULL FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Somente pedido comprovadamente cancelado pode ser retirado';END IF;
 -- Não interromper trabalho físico iniciado sem baixa, nem descartar registros offline.
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 ss JOIN bigmais_exp.producao_designacao_itens di USING(designacao_id,item_id) WHERE ss.designacao_id=p_designacao AND ss.pedido_pk=p_pedido AND di.ativo AND di.concluido_em IS NULL AND (di.iniciado_em IS NOT NULL OR di.quantidade_separada IS NOT NULL)) THEN RAISE EXCEPTION 'Concilie os itens iniciados antes da retirada';END IF;
 IF d.canal_inicio='COLETOR' OR (d.canal_inicio IS NULL AND d.iniciado_coletor_em IS NOT NULL) THEN
  IF EXISTS(SELECT 1 FROM (SELECT DISTINCT ON (m.equipamento) m.pendentes FROM bigmais_exp.producao_coletores_monitor_v1 m JOIN auth.sessions se ON se.id=m.sessao_id WHERE se.user_id=d.separador_auth_id ORDER BY m.equipamento,m.ultima_comunicacao DESC NULLS FIRST) q WHERE q.pendentes IS DISTINCT FROM 0) THEN RAISE EXCEPTION 'Concilie a sincronização do coletor antes da retirada';END IF;
 END IF;
 SELECT count(*),count(*) FILTER(WHERE di.concluido_em IS NOT NULL) INTO n,feitas
 FROM bigmais_exp.producao_designacao_snapshot_v1 ss JOIN bigmais_exp.producao_designacao_itens di USING(designacao_id,item_id)
 WHERE ss.designacao_id=p_designacao AND ss.pedido_pk=p_pedido;
 INSERT INTO bigmais_exp.producao_designacao_pedidos_retirados_v740(designacao_id,pedido_pk,pedido_id,loja_id,retirado_por,motivo)
 VALUES(p_designacao,p_pedido,s.pedido_id,s.loja_id,p_ator,btrim(p_motivo)) RETURNING retirado_em INTO r;
 RETURN jsonb_build_object('modo','PEDIDO_RETIRADO','designacao_id',p_designacao::text,'pedido_id',s.pedido_id,'retirado_em',r,'itens',n,'baixas_preservadas',feitas,'reenvio',false);
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_retirar_pedido_cancelado_v740(uuid,uuid,bigint,bigint,text,boolean) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_gestao_cancelar_v740(p_ator uuid, p_sessao uuid, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; d bigmais_exp.producao_designacoes%ROWTYPE;
 did bigint; operacao text; motivo text; instante timestamptz; concluidos boolean;
BEGIN
 IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR coalesce(p_dados->>'id','') !~ '^[1-9][0-9]{0,17}$'
  OR (p_dados-ARRAY['id','motivo','confirmacao','interrupcao','pedido_pk'])<>'{}' THEN RAISE EXCEPTION 'Designação inválida';END IF;
 a:=bigmais_exp.producao_autorizar_escrita_v2(p_ator,p_sessao,'cancelar');
 IF p_ator IS NULL OR a.auth_id IS DISTINCT FROM p_ator OR NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação não autorizada';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 did:=(p_dados->>'id')::bigint;
 SELECT * INTO d FROM bigmais_exp.producao_designacoes WHERE id=did FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Designação indisponível';END IF;
 PERFORM bigmais_exp.producao_exigir_lojas_v2(a,ARRAY[d.loja_id]);
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s WHERE s.designacao_id=did)
  OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di LEFT JOIN bigmais_exp.producao_designacao_snapshot_v1 s USING(designacao_id,item_id) WHERE di.designacao_id=did AND (s.item_id IS NULL OR s.loja_id IS DISTINCT FROM d.loja_id))
 THEN RAISE EXCEPTION 'Designação legada ou incompleta';END IF;
 operacao:=p_dados->>'interrupcao';
 IF operacao='retirar_pedido' THEN
  IF coalesce(p_dados->>'pedido_pk','') !~ '^[1-9][0-9]{0,17}$' OR p_dados->'confirmacao' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Retirada inválida';END IF;
  -- Mantém o contrato do handler da gestão geral; identifica a retirada no retorno.
  RETURN bigmais_exp.producao_retirar_pedido_cancelado_v740(p_ator,p_sessao,did,(p_dados->>'pedido_pk')::bigint,p_dados->>'motivo',true)
   ||jsonb_build_object('modo','CANCELAMENTO','homologacao',true,'id',did::text,'situacao','PEDIDO_RETIRADO');
 END IF;
 IF p_dados ? 'pedido_pk' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
 -- Status comercial não autoriza encerramento excepcional de um envio selado.
 IF operacao='encerrar_fora_separacao' OR (operacao IS NULL AND p_dados ? 'motivo') THEN
  RAISE EXCEPTION 'Designação independente: utilize cancelamento explícito com conferência física';
 END IF;
 IF operacao IS NOT NULL AND (operacao NOT IN ('cancelar_aberta','encerrar_parcial','encerrar_retirados') OR p_dados->'confirmacao' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 300) THEN RAISE EXCEPTION 'Confirme a sincronização, a conferência física e informe a justificativa';END IF;
 IF operacao IS NULL AND (p_dados-ARRAY['id'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
 IF d.situacao='CANCELADA' THEN RETURN jsonb_build_object('modo','CANCELAMENTO','homologacao',true,'id',did::text,'situacao','CANCELADA');END IF;
 IF d.situacao<>'RASCUNHO' OR d.finalizado_em IS NOT NULL THEN RAISE EXCEPTION 'Designação já encerrada';END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=did AND di.ativo AND di.concluido_em IS NULL AND (di.iniciado_em IS NOT NULL OR di.quantidade_separada IS NOT NULL)) THEN RAISE EXCEPTION 'Concilie os itens iniciados antes de interromper';END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes s WHERE s.designacao_id=did AND s.situacao='PENDENTE' AND NOT bigmais_exp.producao_pedido_retirado_v740(did,s.item_id)) THEN RETURN jsonb_build_object('modo','CANCELAMENTO','homologacao',true,'id',did::text,'situacao','BLOQUEADA','motivo_bloqueio','SUGESTOES');END IF;
 IF d.canal_inicio='COLETOR' OR (d.canal_inicio IS NULL AND d.iniciado_coletor_em IS NOT NULL) THEN
  IF EXISTS(SELECT 1 FROM (SELECT DISTINCT ON (m.equipamento) m.pendentes FROM bigmais_exp.producao_coletores_monitor_v1 m JOIN auth.sessions se ON se.id=m.sessao_id WHERE se.user_id=d.separador_auth_id ORDER BY m.equipamento,m.ultima_comunicacao DESC NULLS FIRST) q WHERE q.pendentes IS DISTINCT FROM 0) THEN RETURN jsonb_build_object('modo','CANCELAMENTO','homologacao',true,'id',did::text,'situacao','BLOQUEADA','motivo_bloqueio','SINCRONIZACAO');END IF;
 END IF;
 SELECT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=did AND di.concluido_em IS NOT NULL) INTO concluidos;
 IF operacao IS NULL AND (d.iniciado_coletor_em IS NOT NULL OR concluidos) THEN RAISE EXCEPTION 'Designação com execução iniciada: confirme o encerramento';END IF;
 IF operacao='cancelar_aberta' AND concluidos THEN RAISE EXCEPTION 'Existem registros concluídos; utilize o encerramento parcial';END IF;
 IF operacao='encerrar_parcial' AND NOT concluidos THEN RAISE EXCEPTION 'Nenhum item concluído; utilize o cancelamento';END IF;
 IF operacao='encerrar_retirados' AND EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s WHERE s.designacao_id=did AND NOT bigmais_exp.producao_pedido_retirado_v740(did,s.item_id)) THEN RAISE EXCEPTION 'Ainda existem pedidos não retirados';END IF;
 -- Complementos existentes podem ser cancelados apenas após futura homologação da liberação de saldo.
 IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=did AND di.complemento_de IS NOT NULL
 AND (di.reserva_complemento_v740 IS NULL OR operacao IS DISTINCT FROM 'cancelar_aberta' OR di.iniciado_em IS NOT NULL OR di.concluido_em IS NOT NULL OR di.quantidade_separada IS NOT NULL))
 THEN RAISE EXCEPTION 'Complemento exige revisão específica';END IF;
 instante:=clock_timestamp();motivo:=coalesce(nullif(btrim(p_dados->>'motivo'),''),'Cancelamento antes da execução');
 -- Preserva o registro concluído e marca pendentes como cancelados no histórico,
 -- sem depender dos dados atuais de pedidos nem editar baixas/sugestões.
 UPDATE bigmais_exp.producao_designacao_itens di SET registro_encerramento=
  (bigmais_exp.producao_acougue_estado_efetivo_v740(did,di.item_id)-ARRAY['alertas_origem','bloqueio_origem','sugestoes'])||
  jsonb_build_object('reconstituido',false,'capturado_em',instante,'finalizado_em',instante,
   'situacao_separacao',CASE WHEN di.concluido_em IS NULL THEN 'CANCELADA' WHEN di.quantidade_separada>=di.quantidade THEN 'SEPARADO' ELSE 'DIVERGENCIA' END,
   'motivo_encerramento_admin',motivo,'separador',s.origem->>'separador','separador_id',d.separador_auth_id::text,
   'status_origem',s.origem->>'status_origem_no_envio','historico_retiradas',di.historico_retiradas,'conciliacoes_fisicas',jsonb_array_length(di.historico_conciliacoes))
 FROM bigmais_exp.producao_designacao_snapshot_v1 s WHERE di.designacao_id=did AND s.designacao_id=did AND s.item_id=di.item_id AND di.registro_encerramento IS NULL;
 -- O histórico já foi fixado; marcar o cabeçalho primeiro também suporta constraints imediatas.
 UPDATE bigmais_exp.producao_designacoes SET situacao='CANCELADA',finalizado_em=instante,finalizado_por=p_ator,motivo_encerramento_admin=motivo WHERE id=did;
 UPDATE bigmais_exp.producao_designacao_itens di SET ativo=false WHERE di.designacao_id=did AND di.ativo AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.quantidade_separada IS NULL;
 RETURN jsonb_build_object('modo','CANCELAMENTO','homologacao',true,'id',did::text,'situacao','CANCELADA');
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_gestao_cancelar_v740(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
DO $post$
BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_retirar_pedido_cancelado_v740(uuid,uuid,bigint,bigint,text,boolean)'::regprocedure))) IS DISTINCT FROM '6414517044d78d93a3809edff79adae8' THEN RAISE EXCEPTION 'Corpo divergente: producao_retirar_pedido_cancelado_v740'; END IF;
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_gestao_cancelar_v740(uuid,uuid,jsonb)'::regprocedure))) IS DISTINCT FROM '93a7a82e455cf7bea97b340f46c4ee71' THEN RAISE EXCEPTION 'Corpo divergente: producao_gestao_cancelar_v740'; END IF;
END $post$;
