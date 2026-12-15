-- DEV: previsão de entrega/retirada na gestão; avulsas usam a previsão do pedido quando conhecida.
DO $m$
DECLARE f regprocedure; s text; a text;
BEGIN
 f:='public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)'::regprocedure;
 s:=pg_get_functiondef(f);
 a:='''pedido_id'',p.pedido_id,''loja'',l.numero';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato gestão alterado'; END IF;
 EXECUTE replace(s,a,'''pedido_id'',p.pedido_id,''data_prevista'',p.data_prevista,''loja'',l.numero');
 f:='bigmais_exp.acougue_avulsas_v1(uuid,uuid,text,jsonb,text)'::regprocedure;
 s:=pg_get_functiondef(f);
 a:='''id'',v.id::text,''loja'',l.numero';
 IF position(a IN s)=0 THEN RAISE EXCEPTION 'Contrato avulsas alterado'; END IF;
 EXECUTE replace(s,a,'''id'',v.id::text,''data_prevista'',coalesce((SELECT min(p.data_prevista) FROM bigmais_exp.pedidos p WHERE p.pedido_id=v.pedido_id AND p.loja_id=v.loja_id AND p.arquivo_id IS NULL HAVING count(DISTINCT p.data_prevista)=1),(v.criado_em AT TIME ZONE ''America/Sao_Paulo'')::date),''loja'',l.numero');
END $m$;