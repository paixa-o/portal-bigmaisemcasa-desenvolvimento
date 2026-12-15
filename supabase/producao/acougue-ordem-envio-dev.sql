-- DEV: expõe a data de envio para ordenar a fila sem misturar designações.
DO $m$
DECLARE f regprocedure:='public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)'::regprocedure; s text; a text;
BEGIN
 s:=pg_get_functiondef(f);
 a:='''canal_inicio'',de.canal_inicio,''aguardando_cliente''';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato de fila alterado';END IF;
 s:=replace(s,a,'''canal_inicio'',de.canal_inicio,''designacao_enviada_em'',de.criado_em,''aguardando_cliente''');
 EXECUTE s;
END $m$;