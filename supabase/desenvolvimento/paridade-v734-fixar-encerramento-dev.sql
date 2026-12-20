-- Somente Supabase DEV. Captura o ENCERRAMENTO de futuras designações como registro
-- operacional independente do snapshot original do envio. Sem backfill ou edição de legados.
DO $guard$
BEGIN
 IF to_regprocedure('bigmais_exp.producao_fixar_encerramento_v1()') IS NOT NULL
 OR EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='producao_fixar_encerramento_v1'
  AND tgrelid='bigmais_exp.producao_designacoes'::regclass)
 THEN RAISE EXCEPTION 'Rotina de encerramento já existe'; END IF;
 IF (SELECT count(*) FROM pg_trigger WHERE tgname='producao_proteger_envio_cabecalho_v740' AND tgenabled='O')<>1
 OR (SELECT count(*) FROM pg_trigger WHERE tgname='producao_proteger_envio_item_v740' AND tgenabled='O')<>1
 THEN RAISE EXCEPTION 'Proteções necessárias ainda não ativas'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_fixar_encerramento_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
 UPDATE bigmais_exp.producao_designacao_itens di SET registro_encerramento=jsonb_build_object(
 'reconstituido',false,'capturado_em',clock_timestamp(),
 'pedido_id',p.pedido_id,'data_prevista',p.data_prevista,'status_origem',p.status_origem,
 'loja_id',d.loja_id,'loja','Loja '||l.numero||' - '||l.nome,
 'sku',i.sku,'ean',i.ean,'descricao',i.descricao,
 'departamento',coalesce(di.departamento_origem,CASE WHEN d.modo_separacao<>'PEDIDO' THEN d.departamento END,i.departamento),
 'rota',coalesce(di.rota_origem,CASE WHEN d.modo_separacao<>'PEDIDO' THEN d.rota_retirada END,CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END),
 'separador',a.nome,'separador_id',d.separador_auth_id::text,
 'quantidade_designada',di.quantidade,'unidade_designada',di.unidade,
 'quantidade_separada',di.quantidade_separada,'concluido_em',di.concluido_em,
 'motivo_divergencia',di.motivo_divergencia,'sugestao_sku',di.sugestao_sku,
 'sugestao_ean',di.sugestao_ean,'sugestao_descricao',di.sugestao_descricao,
 'observacao',i.observacao,'item_ajustado',i.item_ajustado,'item_cortado',i.item_cortado,
 'qtd_origem',i.qtd_origem,'historico_retiradas',di.historico_retiradas,
 'conciliacoes_fisicas',jsonb_array_length(di.historico_conciliacoes),
 'situacao_separacao',CASE WHEN di.concluido_em IS NULL OR di.quantidade_separada IS NULL THEN 'NAO_ELEGIVEL'
 WHEN di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END)
 FROM bigmais_exp.producao_designacoes d JOIN bigmais_exp.lojas l ON l.id=d.loja_id
 LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id,
 bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk
 WHERE di.designacao_id=d.id AND i.id=di.item_id AND d.loja_id=p.loja_id AND di.ativo
 AND d.finalizado_em IS NOT NULL AND d.situacao='RASCUNHO' AND di.registro_encerramento IS NULL AND d.id=NEW.id;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_fixar_encerramento_v1()
 FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER producao_fixar_encerramento_v1
 AFTER UPDATE OF finalizado_em ON bigmais_exp.producao_designacoes
 FOR EACH ROW
 WHEN ((old.finalizado_em IS NULL) AND (new.finalizado_em IS NOT NULL) AND (new.situacao='RASCUNHO'))
 EXECUTE FUNCTION bigmais_exp.producao_fixar_encerramento_v1();
DO $post$
BEGIN
 IF (SELECT md5(pg_get_functiondef('bigmais_exp.producao_fixar_encerramento_v1()'::regprocedure)))
 IS DISTINCT FROM 'e766faf9f62ca02baaf4ec6898848d9e'
 THEN RAISE EXCEPTION 'Função não corresponde à oficial'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='producao_fixar_encerramento_v1'
 AND tgrelid='bigmais_exp.producao_designacoes'::regclass AND tgenabled='O')
 THEN RAISE EXCEPTION 'Gatilho de fechamento não foi ligado';END IF;
END $post$;