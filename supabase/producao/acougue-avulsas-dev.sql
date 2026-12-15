-- DEV: fila avulsa independente de pedidos/designações; referência manual.
CREATE TABLE bigmais_exp.producao_acougue_avulsas (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 chave uuid NOT NULL UNIQUE, pedido_id text NOT NULL CHECK (pedido_id ~ '^[0-9]{1,24}$'),
 loja_id text NOT NULL REFERENCES bigmais_exp.lojas(id), separador_auth_id uuid NOT NULL,
 descricao text NOT NULL CHECK (length(btrim(descricao)) BETWEEN 1 AND 200),
 sku text NOT NULL CHECK (length(btrim(sku)) BETWEEN 1 AND 64),
 ean text NOT NULL CHECK (length(btrim(ean)) BETWEEN 1 AND 64),
 unidade text NOT NULL CHECK (unidade IN ('KG','UN')),
 quantidade numeric(14,3) NOT NULL CHECK (quantidade>0 AND (unidade='KG' OR quantidade=trunc(quantidade))),
 valor_unitario numeric(14,2) CHECK(valor_unitario>=0),
 observacao text NOT NULL CHECK(length(observacao)<=300),
 criado_em timestamptz NOT NULL DEFAULT clock_timestamp(), criado_por uuid NOT NULL,
 situacao text NOT NULL DEFAULT 'PENDENTE' CHECK(situacao IN ('PENDENTE','PREPARADO','INDISPONIVEL')),
 concluido_em timestamptz, concluido_por uuid,
 CHECK ((situacao='PENDENTE')=(concluido_em IS NULL AND concluido_por IS NULL))
);
ALTER TABLE bigmais_exp.producao_acougue_avulsas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bigmais_exp.producao_acougue_avulsas FROM PUBLIC,anon,authenticated;
CREATE INDEX acougue_avulsas_fila ON bigmais_exp.producao_acougue_avulsas(separador_auth_id,situacao,criado_em);
CREATE INDEX acougue_avulsas_pedido ON bigmais_exp.producao_acougue_avulsas(loja_id,pedido_id);
CREATE FUNCTION bigmais_exp.acougue_avulsas_v1(p_auth_id uuid,p_session_id uuid,p_operacao text,p_dados jsonb,p_canal text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO '' AS $f$
DECLARE ctx jsonb; a bigmais_exp.acessos_auth_exp%ROWTYPE; lojas text[]; r jsonb; dest jsonb; v_id bigint; v_chave uuid; v_sep uuid; v_q numeric; v_val numeric; v_row bigmais_exp.producao_acougue_avulsas%ROWTYPE; v_pedido text; v_loja text; v_desc text; v_sku text; v_ean text; v_un text; v_obs text;
BEGIN
 IF NOT bigmais_exp.producao_piloto_real_ativo() OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR p_canal NOT IN ('GESTAO','ACOUGUE') THEN RAISE EXCEPTION 'Operação indisponível';END IF;
 IF p_canal='GESTAO' THEN
  ctx:=public.bigmais_exp_producao_contexto_v2(p_auth_id,p_session_id,'designacoes');
  SELECT coalesce(array_agg(x->>'id'),ARRAY[]::text[]) INTO lojas FROM jsonb_array_elements(ctx->'lojas') x;
 ELSE
  SELECT x.lojas_adicionais INTO lojas FROM bigmais_exp.producao_identidades_separacao_v1 x JOIN auth.sessions s ON s.user_id=x.auth_id WHERE x.auth_id=p_auth_id AND x.ativo AND x.habilitado AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp());
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 END IF;
 IF p_operacao='avulsas' THEN
  IF (p_dados-ARRAY['pedido'])<>'{}' OR coalesce(p_dados->>'pedido','') !~ '^[0-9]{0,24}$' THEN RAISE EXCEPTION 'Pedido inválido';END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(v)-ARRAY['chave','criado_por','concluido_por','separador_auth_id']||jsonb_build_object('id',v.id::text,'loja',l.numero||' - '||l.nome,'separador',u.nome) ORDER BY v.criado_em,v.id),'[]') INTO r
  FROM bigmais_exp.producao_acougue_avulsas v JOIN bigmais_exp.lojas l ON l.id=v.loja_id LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 u ON u.auth_id=v.separador_auth_id
  WHERE v.loja_id=ANY(lojas) AND (p_canal='GESTAO' OR v.separador_auth_id=p_auth_id)
  AND (coalesce(p_dados->>'pedido','')<>'' AND v.pedido_id=p_dados->>'pedido' OR coalesce(p_dados->>'pedido','')='' AND (v.situacao='PENDENTE' OR (v.criado_em AT TIME ZONE 'America/Sao_Paulo')::date=(now() AT TIME ZONE 'America/Sao_Paulo')::date));
  IF p_canal='GESTAO' THEN
   SELECT coalesce(jsonb_agg(jsonb_build_object('id',u.auth_id::text,'nome',u.nome,'lojas',to_jsonb(ARRAY(SELECT x FROM unnest(u.lojas_adicionais) x WHERE x=ANY(lojas)))) ORDER BY u.nome),'[]') INTO dest FROM bigmais_exp.producao_identidades_separacao_v1 u WHERE u.ativo AND u.habilitado AND u.lojas_adicionais&&lojas;
  ELSE dest:='[]';END IF;
  RETURN jsonb_build_object('modo','AVULSAS_ACOUGUE','homologacao',true,'avulsas',r,'lojas',coalesce(ctx->'lojas','[]'),'destinatarios',dest,'pode_enviar',coalesce(ctx->>'administrador'='true' OR (ctx->'acoes') ?& ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao'],false));
 END IF;
 IF p_operacao='enviar_avulsa' AND p_canal='GESTAO' THEN
  a:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'designar');
  IF (p_dados-ARRAY['chave','pedido','loja','separador','descricao','sku','ean','unidade','quantidade','valor_unitario','observacao'])<>'{}' THEN RAISE EXCEPTION 'Campos inesperados';END IF;
  v_chave:=(p_dados->>'chave')::uuid;v_sep:=(p_dados->>'separador')::uuid;v_loja:=p_dados->>'loja';
  v_pedido:=btrim(coalesce(p_dados->>'pedido',''));v_desc:=btrim(coalesce(p_dados->>'descricao',''));v_sku:=btrim(coalesce(p_dados->>'sku',''));v_ean:=btrim(coalesce(p_dados->>'ean',''));v_un:=p_dados->>'unidade';v_obs:=btrim(coalesce(p_dados->>'observacao',''));
  IF NOT coalesce(v_loja=ANY(lojas),false) OR NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 u WHERE u.auth_id=v_sep AND u.ativo AND u.habilitado AND v_loja=ANY(u.lojas_adicionais)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Loja ou açougueiro indisponível';END IF;
  IF v_pedido !~ '^[0-9]{1,24}$' OR length(v_desc) NOT BETWEEN 1 AND 200 OR length(v_sku) NOT BETWEEN 1 AND 64 OR length(v_ean) NOT BETWEEN 1 AND 64 OR v_un NOT IN ('KG','UN') OR length(v_obs)>300 OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' THEN RAISE EXCEPTION 'Dados inválidos';END IF;
  v_q:=(p_dados->>'quantidade')::numeric;
  IF v_q<=0 OR (v_un='UN' AND v_q<>trunc(v_q)) THEN RAISE EXCEPTION 'Quantidade inválida';END IF;
  IF coalesce(p_dados->>'valor_unitario','')<>'' THEN
   IF p_dados->>'valor_unitario' !~ '^[0-9]{1,10}([.][0-9]{1,2})?$' THEN RAISE EXCEPTION 'Valor inválido';END IF;
   v_val:=(p_dados->>'valor_unitario')::numeric;
  END IF;
  INSERT INTO bigmais_exp.producao_acougue_avulsas(chave,pedido_id,loja_id,separador_auth_id,descricao,sku,ean,unidade,quantidade,valor_unitario,observacao,criado_por)
  VALUES(v_chave,v_pedido,v_loja,v_sep,v_desc,v_sku,v_ean,v_un,v_q,v_val,v_obs,p_auth_id) ON CONFLICT(chave) DO NOTHING;
  SELECT * INTO v_row FROM bigmais_exp.producao_acougue_avulsas v WHERE v.chave=v_chave AND v.criado_por=p_auth_id AND v.loja_id=v_loja AND v.separador_auth_id=v_sep AND v.pedido_id=v_pedido AND v.descricao=v_desc AND v.sku=v_sku AND v.ean=v_ean AND v.unidade=v_un AND v.quantidade=v_q AND v.valor_unitario IS NOT DISTINCT FROM v_val AND v.observacao=v_obs;
  IF NOT FOUND THEN RAISE EXCEPTION 'Chave em conflito';END IF;
  RETURN jsonb_build_object('modo','AVULSA_ENVIADA','homologacao',true,'id',v_row.id::text);
 END IF;
 IF p_operacao='resolver_avulsa' AND p_canal='ACOUGUE' THEN
  IF (p_dados-ARRAY['id','situacao'])<>'{}' OR coalesce(p_dados->>'id','') !~ '^[1-9][0-9]{0,17}$' OR p_dados->>'situacao' NOT IN ('PREPARADO','INDISPONIVEL') THEN RAISE EXCEPTION 'Registro inválido';END IF;
  v_id:=(p_dados->>'id')::bigint;
  UPDATE bigmais_exp.producao_acougue_avulsas v SET situacao=p_dados->>'situacao',concluido_em=clock_timestamp(),concluido_por=p_auth_id WHERE v.id=v_id AND v.separador_auth_id=p_auth_id AND v.loja_id=ANY(lojas) AND v.situacao='PENDENTE';
  IF NOT FOUND AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_avulsas v WHERE v.id=v_id AND v.separador_auth_id=p_auth_id AND v.loja_id=ANY(lojas) AND v.situacao=p_dados->>'situacao' AND v.concluido_por=p_auth_id) THEN RAISE EXCEPTION 'Registro indisponível ou alterado';END IF;
  RETURN jsonb_build_object('modo','AVULSA_RESOLVIDA','homologacao',true,'id',v_id::text);
 END IF;
 RAISE EXCEPTION 'Operação inválida';
END $f$;
REVOKE ALL ON FUNCTION bigmais_exp.acougue_avulsas_v1(uuid,uuid,text,jsonb,text) FROM PUBLIC,anon,authenticated;
-- Mantém a mesma entrada de API. A função auxiliar só é acessível por ela.
DO $m$ DECLARE f regprocedure:='public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text)'::regprocedure;s text;anchor text:='gestor:=p_canal=''GESTAO'';';
BEGIN
 s:=pg_get_functiondef(f);
 IF position(anchor IN s)=0 THEN RAISE EXCEPTION 'Contrato alterado';END IF;
 EXECUTE replace(s,anchor,anchor||E'\n IF p_operacao IN (''avulsas'',''enviar_avulsa'',''resolver_avulsa'') THEN RETURN bigmais_exp.acougue_avulsas_v1(p_auth_id,p_session_id,p_operacao,p_dados,p_canal);END IF;');
END $m$;
-- #43 foi visualizada pelo solicitante no tablet antes da introdução do campo canal_inicio.
-- Só classifica se continuar sem canal, sem baixas e com abertura já registrada.
UPDATE bigmais_exp.producao_designacoes d SET canal_inicio='ACOUGUE'
WHERE d.id=43 AND d.canal_inicio IS NULL AND d.iniciado_coletor_em IS NOT NULL AND d.finalizado_em IS NULL AND d.situacao='RASCUNHO' AND translate(upper(d.departamento),'Ç','C')='ACOUGUE'
AND EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens z WHERE z.designacao_id=d.id AND z.ativo)
AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens z WHERE z.designacao_id=d.id AND z.iniciado_em IS NOT NULL);
