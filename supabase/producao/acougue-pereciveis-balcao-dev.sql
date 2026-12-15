-- DEV: aceita açougue e o grupo de balcão registrado no momento da designação.
CREATE OR REPLACE FUNCTION bigmais_exp.producao_painel_preparo_v1(p_id bigint)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO '' AS $f$
 SELECT EXISTS (
  SELECT 1 FROM bigmais_exp.producao_designacoes d
  WHERE d.id=p_id AND (
   translate(upper(d.departamento),'Ç','C')='ACOUGUE'
   OR (translate(upper(d.departamento),'Í','I')='PERECIVEIS' AND EXISTS(
    SELECT 1 FROM bigmais_exp.producao_designacoes_grupos_v1 g
    WHERE g.designacao_id=d.id AND translate(upper(btrim(g.grupo->>'nome')),'ÍÃ','IA')='PERECIVEIS DE BALCAO'
   ))
  )
 );
$f$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_painel_preparo_v1(bigint) FROM PUBLIC,anon,authenticated;
DO $m$
DECLARE f regprocedure:='public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)'::regprocedure;s text;a text;b text;
BEGIN
 s:=pg_get_functiondef(f);
 a:='WHERE translate(upper(pi.departamento),''Ç'',''C'')=''ACOUGUE'' AND d.loja_id=p.loja_id';
 b:='WHERE bigmais_exp.producao_painel_preparo_v1(d.id) AND pi.departamento=d.departamento AND d.loja_id=p.loja_id';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato gestão alterado';END IF;s:=replace(s,a,b);
 a:='p_canal=''ACOUGUE'' AND translate(upper(de.departamento),''Ç'',''C'')=''ACOUGUE'' AND';
 b:='p_canal=''ACOUGUE'' AND bigmais_exp.producao_painel_preparo_v1(de.id) AND';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato fila alterado';END IF;s:=replace(s,a,b);
 a:='''designacao_enviada_em'',de.criado_em,';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato metadados alterado';END IF;s:=replace(s,a,a||'''painel_preparo'',bigmais_exp.producao_painel_preparo_v1(de.id),');
 a:='translate(upper(d.departamento),''Ç'',''C'')<>''ACOUGUE'' OR EXISTS';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato abertura alterado';END IF;s:=replace(s,a,'NOT bigmais_exp.producao_painel_preparo_v1(d.id) OR EXISTS');
 a:='translate(upper(coalesce(pi.departamento,'''')),''Ç'',''C'')<>''ACOUGUE''';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato itens alterado';END IF;s:=replace(s,a,'pi.departamento IS DISTINCT FROM d.departamento');
 a:='AND translate(upper(pi.departamento),''Ç'',''C'')=''ACOUGUE'' AND pi.item_cortado';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato origem alterado';END IF;s:=replace(s,a,'AND pi.departamento=d.departamento AND bigmais_exp.producao_painel_preparo_v1(d.id) AND pi.item_cortado');
 EXECUTE s;
END $m$;