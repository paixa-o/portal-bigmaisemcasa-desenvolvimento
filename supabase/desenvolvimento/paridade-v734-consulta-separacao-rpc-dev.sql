-- Paridade da consulta pública do separador, somente Supabase DEV (lnvasplogizmwksncqhs).
-- Filtro de pedidos de HOJE e rate-limit por origem/hash e global da referência oficial.
-- Tabela privada e funções não publicam endereço, CPF, cliente ou informações comerciais.
-- Sem cópia de pedidos, snapshots ou histórico entre ambientes.
DO $guard$
BEGIN
 IF to_regclass('bigmais_consulta_privada.separacao_limites_v1') IS NOT NULL
 OR to_regprocedure('bigmais_exp.producao_pedido_retirado_v740(bigint,bigint)') IS NOT NULL
 OR to_regprocedure('bigmais_exp.producao_consulta_separacao_itens_v740(bigint)') IS NOT NULL
 OR to_regprocedure('bigmais_consulta_privada.consultar_separacao_v1(text,text)') IS NOT NULL
 OR to_regprocedure('public.bigmais_consultar_separacao_v1(text,text)') IS NOT NULL
 THEN RAISE EXCEPTION 'Já existe parte da consulta; analisar antes de aplicar'; END IF;
END $guard$;
CREATE TABLE bigmais_consulta_privada.separacao_limites_v1 (
 chave text NOT NULL,
 janela timestamptz NOT NULL,
 tentativas integer NOT NULL DEFAULT 1,
 CONSTRAINT separacao_limites_v1_pkey PRIMARY KEY(chave,janela)
);
ALTER TABLE bigmais_consulta_privada.separacao_limites_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bigmais_consulta_privada.separacao_limites_v1 FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION bigmais_exp.producao_pedido_retirado_v740(p_designacao bigint, p_item bigint)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 s JOIN bigmais_exp.producao_designacao_pedidos_retirados_v740 r USING(designacao_id,pedido_pk)
 WHERE s.designacao_id=p_designacao AND s.item_id=p_item)
$function$;

CREATE OR REPLACE FUNCTION bigmais_exp.producao_consulta_separacao_itens_v740(p_pedido_pk bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 WITH ativos AS (
  -- Cada cópia de envio independente preserva descrição, SKU, EAN e quantidade.
  -- Somente pedidos formalmente retirados e envios cancelados saem do resumo atual.
  SELECT s.item_id,di.designacao_id,di.quantidade,s.unidade,
   s.origem->>'descricao' AS descricao,s.origem->>'sku' AS sku,s.origem->>'ean' AS ean,
   di.quantidade_separada,di.concluido_em,
   di.sugestao_sku,di.sugestao_ean,di.sugestao_descricao
  FROM bigmais_exp.producao_designacao_snapshot_v1 s
  JOIN bigmais_exp.producao_designacao_itens di USING(designacao_id,item_id)
  JOIN bigmais_exp.producao_designacoes d ON d.id=s.designacao_id
  WHERE s.pedido_pk=p_pedido_pk AND di.ativo AND NOT di.origem_superada
   AND d.situacao NOT IN ('CANCELADA','CANCELADO')
   AND NOT bigmais_exp.producao_pedido_retirado_v740(s.designacao_id,s.item_id)
  UNION ALL
  -- Histórico 7.3.0 não é reconstituído: mantida sua linha corrente original.
  SELECT item_id,designacao_id,quantidade,unidade,descricao,sku,ean,
    quantidade_separada,concluido_em,sugestao_sku,sugestao_ean,sugestao_descricao
  FROM (
   SELECT DISTINCT ON(di.item_id) di.item_id,di.designacao_id,di.quantidade,di.unidade,
    i.descricao,i.sku,i.ean,di.quantidade_separada,di.concluido_em,
    di.sugestao_sku,di.sugestao_ean,di.sugestao_descricao
   FROM bigmais_exp.producao_designacao_itens di
   JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id
   JOIN bigmais_exp.pedidos_itens i ON i.id=di.item_id
   WHERE i.pedido_pk=p_pedido_pk AND di.ativo AND NOT coalesce(di.origem_superada,false)
    AND d.situacao NOT IN ('CANCELADA','CANCELADO')
    AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_snapshot_v1 sx WHERE sx.item_id=di.item_id)
   ORDER BY di.item_id,d.criado_em DESC,d.id DESC
  ) legado
 ), totais AS (
  SELECT a.item_id,min(a.descricao) AS descricao,min(a.sku) AS sku,min(a.ean) AS ean,
   min(a.unidade) AS unidade,sum(a.quantidade) AS quantidade,
   sum(a.quantidade_separada) FILTER(WHERE a.concluido_em IS NOT NULL) AS quantidade_encontrada,
   bool_or(a.concluido_em IS NULL) AS pendente
  FROM ativos a GROUP BY a.item_id
 ), limitados AS (
  SELECT * FROM totais ORDER BY descricao,item_id LIMIT 500
 )
 SELECT coalesce(jsonb_agg(
  jsonb_build_object(
   'descricao',t.descricao,'sku',t.sku,'ean',t.ean,
   'quantidade',t.quantidade,'unidade',t.unidade,
   'status',CASE WHEN coalesce(t.quantidade_encontrada,0)>0 THEN 'TEM'
     WHEN t.pendente THEN 'PENDENTE' ELSE 'NAO_TEM' END,
   'quantidade_encontrada',t.quantidade_encontrada,
   'sugestoes',CASE WHEN coalesce(t.quantidade_encontrada,0)<t.quantidade THEN
    coalesce((SELECT jsonb_agg(x.v) FROM (
     SELECT jsonb_build_object('descricao',s.descricao,'sku',s.sku,'ean',s.ean,
       'quantidade',s.quantidade,'unidade',s.unidade) AS v
     FROM bigmais_exp.producao_acougue_sugestoes s
     JOIN ativos a ON a.item_id=s.item_id AND a.designacao_id=s.designacao_id
     WHERE a.item_id=t.item_id AND coalesce(s.situacao,'') NOT IN
       ('CANCELADA','CANCELADO','EXCLUIDA','EXCLUIDO')
       AND nullif(btrim(s.descricao),'') IS NOT NULL
     UNION
     SELECT jsonb_build_object('descricao',a.sugestao_descricao,'sku',a.sugestao_sku,'ean',a.sugestao_ean)
     FROM ativos a WHERE a.item_id=t.item_id AND
       (nullif(btrim(a.sugestao_descricao),'') IS NOT NULL OR nullif(btrim(a.sugestao_sku),'') IS NOT NULL)
    ) x),'[]'::jsonb) ELSE '[]'::jsonb END
  ) ORDER BY t.descricao,t.item_id),'[]'::jsonb)
 FROM limitados t;
$function$;

CREATE OR REPLACE FUNCTION bigmais_consulta_privada.consultar_separacao_v1(p_pedido text, p_origem text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_janela timestamptz:=date_trunc('minute',now()); v_n integer; v_ids bigint[]; v_itens jsonb;
begin
if p_pedido is null or p_pedido !~ '^[0-9]{4,20}$' or p_origem is null or p_origem !~ '^[a-f0-9]{64}$' then return jsonb_build_object('erro','entrada'); end if;
delete from bigmais_consulta_privada.separacao_limites_v1 where janela<v_janela-interval '10 minutes';
insert into bigmais_consulta_privada.separacao_limites_v1 as l(chave,janela) values ('global',v_janela) on conflict(chave,janela) do update set tentativas=l.tentativas+1 returning tentativas into v_n;
if v_n>300 then return jsonb_build_object('erro','limite'); end if;
insert into bigmais_consulta_privada.separacao_limites_v1 as l(chave,janela) values (p_origem,v_janela) on conflict(chave,janela) do update set tentativas=l.tentativas+1 returning tentativas into v_n;
if v_n>60 then return jsonb_build_object('erro','limite'); end if;
select array_agg(p.id) into v_ids from bigmais_exp.pedidos p where p.pedido_id=p_pedido and coalesce(p.data_prevista,p.data_pedido)=(now() at time zone 'America/Sao_Paulo')::date and p.arquivado_em is null and coalesce(p.status_origem,'') not ilike 'CANCEL%';
if coalesce(cardinality(v_ids),0)<>1 then return jsonb_build_object('erro','nao_encontrado'); end if;
select bigmais_exp.producao_consulta_separacao_itens_v740(v_ids[1]) into v_itens;
return jsonb_build_object('pedido',p_pedido,'itens',v_itens);
end; $function$;

CREATE OR REPLACE FUNCTION public.bigmais_consultar_separacao_v1(p_pedido text, p_origem text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select bigmais_consulta_privada.consultar_separacao_v1(p_pedido,p_origem); $function$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_pedido_retirado_v740(bigint,bigint) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION bigmais_exp.producao_consulta_separacao_itens_v740(bigint) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION bigmais_consulta_privada.consultar_separacao_v1(text,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.bigmais_consultar_separacao_v1(text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION bigmais_consulta_privada.consultar_separacao_v1(text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_consultar_separacao_v1(text,text) TO service_role;
