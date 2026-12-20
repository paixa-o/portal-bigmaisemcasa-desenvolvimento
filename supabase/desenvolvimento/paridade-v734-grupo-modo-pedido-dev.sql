-- SOMENTE Supabase DEV. Permite PEDIDO com diferentes rotas, mantendo
-- designações tradicionais por DEPARTAMENTO e seus grupos preexistentes.
-- A trigger do DEV atual é AFTER INSERT; a produção usa BEFORE INSERT para fixar
-- origem/rota/grupo da linha ANTES de seu armazenamento, inclusive em modo PEDIDO.
-- A migração é transacional, não atualiza itens ou designações históricas.
DO $guard$
BEGIN
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc
     WHERE oid='bigmais_exp.producao_fixar_grupo_designacao_v1()'::regprocedure)
    IS DISTINCT FROM '82de7cb744e2f7f794fd530709aa9867'
 THEN RAISE EXCEPTION 'Função em DEV mudou; revisar'; END IF;
 IF (SELECT pg_get_triggerdef(oid) FROM pg_trigger
   WHERE tgname='producao_fixar_grupo_designacao_v1'
    AND tgrelid='bigmais_exp.producao_designacao_itens'::regclass)
    NOT ILIKE '%AFTER INSERT ON bigmais_exp.producao_designacao_itens%'
 THEN RAISE EXCEPTION 'Timing do gatilho inesperado'; END IF;
 IF (SELECT count(*) FROM bigmais_exp.producao_designacoes WHERE modo_separacao='PEDIDO') <> 0
 THEN RAISE EXCEPTION 'Já há designações por pedido; revisar regra anterior'; END IF;
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc
     WHERE oid='bigmais_exp.producao_grupo_item_v1(text,text,text,bigint)'::regprocedure)
    IS DISTINCT FROM 'a5099d949b166182d6412af14fb28892'
 THEN RAISE EXCEPTION 'Dependência de grupo divergente'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_fixar_grupo_designacao_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v jsonb; anterior jsonb; modo text; rota text; depto text;
BEGIN
 -- Proteção inclusive para os caminhos antigos de designação e complemento.
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT modo_separacao INTO STRICT modo FROM bigmais_exp.producao_designacoes WHERE id=NEW.designacao_id;
 IF modo='PEDIDO' THEN
  SELECT CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END,i.departamento,
    bigmais_exp.producao_grupo_item_v1(p.loja_id,i.departamento,i.sku,NULL)
    INTO STRICT rota,depto,v
  FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE i.id=NEW.item_id;
  IF NEW.complemento_de IS NOT NULL THEN
    SELECT grupo_origem INTO STRICT v FROM bigmais_exp.producao_designacao_itens
    WHERE designacao_id=NEW.complemento_de AND item_id=NEW.item_id;
  END IF;
  IF nullif(btrim(rota),'') IS NULL OR nullif(btrim(depto),'') IS NULL OR v IS NULL THEN RAISE EXCEPTION 'Origem do item indisponível'; END IF;
  NEW.rota_origem:=rota; NEW.departamento_origem:=depto; NEW.grupo_origem:=v;
  RETURN NEW;
 END IF;
 SELECT bigmais_exp.producao_grupo_item_v1(p.loja_id,i.departamento,i.sku,NEW.complemento_de) INTO STRICT v
 FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE i.id=NEW.item_id;
 INSERT INTO bigmais_exp.producao_designacoes_grupos_v1(designacao_id,grupo) VALUES(NEW.designacao_id,v) ON CONFLICT(designacao_id) DO NOTHING;
 SELECT grupo INTO STRICT anterior FROM bigmais_exp.producao_designacoes_grupos_v1 WHERE designacao_id=NEW.designacao_id;
 IF anterior IS DISTINCT FROM v THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Uma designação deve conter um único grupo de separação'; END IF;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_fixar_grupo_designacao_v1()
 FROM PUBLIC,anon,authenticated,service_role;
DROP TRIGGER producao_fixar_grupo_designacao_v1
 ON bigmais_exp.producao_designacao_itens;
CREATE TRIGGER producao_fixar_grupo_designacao_v1
 BEFORE INSERT ON bigmais_exp.producao_designacao_itens
 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_fixar_grupo_designacao_v1();
DO $check$
BEGIN
 IF (SELECT md5(pg_get_functiondef(oid)) FROM pg_proc
   WHERE oid='bigmais_exp.producao_fixar_grupo_designacao_v1()'::regprocedure)
   IS DISTINCT FROM '7bcdce38f33d1c497c62f15abe775acd'
 THEN RAISE EXCEPTION 'Nova função diverge do oficial'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='bigmais_exp.producao_designacao_itens'::regclass
   AND tgname='producao_fixar_grupo_designacao_v1' AND tgenabled='O' AND
   pg_get_triggerdef(oid) LIKE '%BEFORE INSERT ON bigmais_exp.producao_designacao_itens%')
 THEN RAISE EXCEPTION 'Novo gatilho BEFORE não está ativo';END IF;
END $check$;