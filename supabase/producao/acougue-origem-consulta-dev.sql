DO $m$
DECLARE f regprocedure; s text; alvo text := '''id'',d.id::text,''loja_id'',d.loja_id,''departamento'',d.departamento';
BEGIN
 FOREACH f IN ARRAY ARRAY['public.bigmais_exp_producao_departamentos_v1(uuid,uuid,text,jsonb)'::regprocedure,'public.bigmais_exp_producao_consulta_v2(uuid,uuid,text)'::regprocedure] LOOP
  s:=pg_get_functiondef(f);
  IF position(alvo IN s)=0 THEN RAISE EXCEPTION 'Contrato de designações alterado: %',f;END IF;
  EXECUTE replace(s,alvo,alvo||',''canal_inicio'',d.canal_inicio');
 END LOOP;
END $m$;