-- DEV: a sugestão do açougueiro identifica apenas a alternativa; quantidade fica para a gestão.
ALTER TABLE bigmais_exp.producao_acougue_sugestoes ALTER COLUMN quantidade DROP NOT NULL;
DO $m$
DECLARE f regprocedure:='public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)'::regprocedure; s text; a text;
BEGIN
 s:=pg_get_functiondef(f);
 a:='ELSIF prod->>''unidade''=i.unidade THEN qtd:=i.quantidade-coalesce(i.quantidade_separada,0); ELSE RAISE EXCEPTION ''Informe quantidade da alternativa'';END IF;';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato alterado';END IF;
 s:=replace(s,a,'ELSIF NOT gestor AND coalesce(p_dados->>''quantidade_sugestao'','''')='''' THEN qtd:=NULL; ELSIF prod->>''unidade''=i.unidade THEN qtd:=i.quantidade-coalesce(i.quantidade_separada,0); ELSE RAISE EXCEPTION ''Informe quantidade da alternativa'';END IF;');
 EXECUTE s;
END $m$;