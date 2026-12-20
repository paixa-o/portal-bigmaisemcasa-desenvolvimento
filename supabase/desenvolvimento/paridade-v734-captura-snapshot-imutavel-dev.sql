-- Executar SOMENTE no projeto Supabase experimental lnvasplogizmwksncqhs.
-- Snapshots novos: captura automática no INSERT e proibição de editar/excluir.
-- NÃO preenche snapshots de designações antigas, NÃO migra pedidos de produção.
DO $guard$
BEGIN
 IF to_regprocedure('bigmais_exp.producao_capturar_snapshot_v1()') IS NOT NULL
 OR to_regprocedure('bigmais_exp.producao_proteger_snapshot_v1()') IS NOT NULL
 OR EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid IN
 ('bigmais_exp.producao_designacao_itens'::regclass,'bigmais_exp.producao_designacao_snapshot_v1'::regclass)
 AND tgname IN ('producao_capturar_snapshot_v1','producao_proteger_snapshot_v1'))
 THEN RAISE EXCEPTION 'Funções/gatilhos já existem, reavaliar antes de migrar'; END IF;
 IF (SELECT count(*) FROM bigmais_exp.producao_designacao_snapshot_v1)<>0
 THEN RAISE EXCEPTION 'Snapshots DEV já presentes; inspecionar antes'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_capturar_snapshot_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE n int;
BEGIN
  INSERT INTO bigmais_exp.producao_designacao_snapshot_v1
    (designacao_id,item_id,pedido_pk,pedido_id,loja_id,quantidade,unidade,origem)
  SELECT NEW.designacao_id,NEW.item_id,p.id,p.pedido_id,d.loja_id,NEW.quantidade,NEW.unidade,
    jsonb_build_object(
      'loja',l.numero||' - '||l.nome,'pedido_id',p.pedido_id,
      'pedido_pk',p.id,'data_prevista',p.data_prevista,'modalidade',p.modalidade,
      'rota',CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END,
      'turno',p.turno,'hora_prevista_inicio',p.hora_prevista_inicio,
      'hora_prevista_fim',p.hora_prevista_fim,'status_origem_no_envio',p.status_origem,
      'sku',i.sku,'ean',i.ean,'descricao',i.descricao,'departamento',i.departamento,
      'observacao',i.observacao,'qtd_origem_no_envio',i.qtd_origem,
      'preco_venda_no_envio',i.preco_venda,'opcao_troca',p.opcao_troca,
      'qtd_original_no_envio',to_jsonb(i)->'qtd_original','valor_origem_no_envio',to_jsonb(i)->'valor_origem',
      'item_ajustado_no_envio',to_jsonb(i)->'item_ajustado',
      'item_cortado_no_envio',i.item_cortado,'item_incluido_no_envio',i.item_incluido,
      'grupo_origem',CASE WHEN d.modo_separacao='PEDIDO' THEN NEW.grupo_origem ELSE g.grupo END,
      'separador_auth_id',d.separador_auth_id,
      'separador',u.nome,'modo_separacao',d.modo_separacao,'enviado_em',d.criado_em,
      'revisao_origem',NEW.revisao_origem,'complemento_de',NEW.complemento_de,
      'saldo_anterior',NEW.saldo_anterior,'alvo_origem',NEW.alvo_origem)
  FROM bigmais_exp.producao_designacoes d
  JOIN bigmais_exp.pedidos_itens i ON i.id=NEW.item_id
  JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk AND p.loja_id=d.loja_id
  JOIN bigmais_exp.lojas l ON l.id=d.loja_id
  LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 u ON u.auth_id=d.separador_auth_id
  LEFT JOIN bigmais_exp.producao_designacoes_grupos_v1 g ON g.designacao_id=d.id
  WHERE d.id=NEW.designacao_id AND NEW.unidade=i.unidade
    AND jsonb_typeof(CASE WHEN d.modo_separacao='PEDIDO' THEN NEW.grupo_origem ELSE g.grupo END)='object';
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>1 THEN RAISE EXCEPTION 'Não foi possível capturar a origem da designação'; END IF;
  RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_proteger_snapshot_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  RAISE EXCEPTION 'Snapshot de envio imutável; alterações devem ter registro operacional separado';
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_capturar_snapshot_v1()
 FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION bigmais_exp.producao_proteger_snapshot_v1()
 FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER producao_capturar_snapshot_v1
 AFTER INSERT ON bigmais_exp.producao_designacao_itens
 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_capturar_snapshot_v1();
CREATE TRIGGER producao_proteger_snapshot_v1
 BEFORE DELETE OR UPDATE ON bigmais_exp.producao_designacao_snapshot_v1
 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_proteger_snapshot_v1();
DO $post$
BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_capturar_snapshot_v1()'::regprocedure)))
   IS DISTINCT FROM '6b6d5b8a6cb969efd65663121fd6c63d'
 OR (SELECT md5(pg_get_functiondef('bigmais_exp.producao_proteger_snapshot_v1()'::regprocedure)))
   IS DISTINCT FROM '0ee3bbd6c43ed7580c9e85675e2f4811'
 THEN RAISE EXCEPTION 'Definições diferentes do oficial'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='bigmais_exp.producao_designacao_itens'::regclass AND tgname='producao_capturar_snapshot_v1' AND tgenabled='O')
 OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='bigmais_exp.producao_designacao_snapshot_v1'::regclass AND tgname='producao_proteger_snapshot_v1' AND tgenabled='O')
 THEN RAISE EXCEPTION 'Gatilhos novos não ativos'; END IF;
END $post$;
