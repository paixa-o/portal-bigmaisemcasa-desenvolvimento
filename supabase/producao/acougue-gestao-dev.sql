-- Exclusivo DEV. Nenhum pedido, produto ou designação de teste.
ALTER TABLE bigmais_exp.producao_designacoes ADD COLUMN IF NOT EXISTS canal_inicio text CHECK (canal_inicio IN ('COLETOR','ACOUGUE'));
CREATE TABLE IF NOT EXISTS bigmais_exp.producao_acougue_sugestoes (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 designacao_id bigint NOT NULL, item_id bigint NOT NULL,
 sku text NOT NULL, ean text NOT NULL, descricao text NOT NULL,
 unidade text NOT NULL CHECK (unidade IN ('KG','UN')), quantidade numeric(14,3) NOT NULL CHECK (quantidade>0),
 observacao text NOT NULL CHECK (length(observacao)<=300),
 origem text NOT NULL CHECK (origem IN ('GESTAO','ACOUGUE')),
 criado_em timestamptz NOT NULL DEFAULT clock_timestamp(), criado_por uuid NOT NULL,
 situacao text NOT NULL DEFAULT 'PENDENTE' CHECK (situacao IN ('PENDENTE','PREPARADO','INDISPONIVEL')),
 concluido_em timestamptz, concluido_por uuid,
 FOREIGN KEY (designacao_id,item_id) REFERENCES bigmais_exp.producao_designacao_itens(designacao_id,item_id),
 CHECK ((situacao='PENDENTE')=(concluido_em IS NULL AND concluido_por IS NULL))
);
ALTER TABLE bigmais_exp.producao_acougue_sugestoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bigmais_exp.producao_acougue_sugestoes FROM PUBLIC,anon,authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS acougue_uma_sugestao_pendente ON bigmais_exp.producao_acougue_sugestoes(designacao_id,item_id) WHERE situacao='PENDENTE';
CREATE OR REPLACE FUNCTION public.bigmais_exp_acougue_v1(p_auth_id uuid,p_session_id uuid,p_operacao text,p_dados jsonb,p_canal text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $f$
#variable_conflict use_column
DECLARE r jsonb; ctx jsonb; a bigmais_exp.acessos_auth_exp%ROWTYPE; d bigmais_exp.producao_designacoes%ROWTYPE; i bigmais_exp.producao_designacao_itens%ROWTYPE; item jsonb; prod jsonb; produtos jsonb; sug bigmais_exp.producao_acougue_sugestoes%ROWTYPE; did bigint; iid bigint; sid bigint; codigo text; obs text; qtd numeric; op text; payload jsonb; gestor boolean; carne boolean;
BEGIN
 IF p_canal NOT IN ('COLETOR','ACOUGUE','GESTAO') OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida'; END IF;
 gestor:=p_canal='GESTAO';
 IF gestor THEN
  ctx:=public.bigmais_exp_producao_contexto_v2(p_auth_id,p_session_id,'designacoes');
  IF ctx->>'piloto_real'<>'true' THEN RAISE EXCEPTION 'Operação indisponível';END IF;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 x JOIN auth.sessions s ON s.user_id=x.auth_id WHERE x.auth_id=p_auth_id AND x.ativo AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp())) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso não autorizado';END IF;
 END IF;
 IF p_operacao='listar' AND gestor THEN
  IF (p_dados-ARRAY['pedido'])<>'{}' OR coalesce(p_dados->>'pedido','') !~ '^[0-9]{0,24}$' THEN RAISE EXCEPTION 'Pedido inválido';END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('designacao_id',d.id::text,'item_id',di.item_id::text,'canal_inicio',d.canal_inicio,'pedido_id',p.pedido_id,'loja',l.numero||' - '||l.nome,'rota',p.rota,'separador',u.nome,'descricao',pi.descricao,'sku',pi.sku,'ean',pi.ean,'quantidade_designada',di.quantidade,'unidade_designada',di.unidade,'observacao',pi.observacao,'iniciado_coletor_em',d.iniciado_coletor_em,'finalizado_em',d.finalizado_em,'situacao_separacao',CASE WHEN d.situacao='CANCELADA' THEN 'CANCELADA' WHEN NOT di.ativo OR di.origem_superada OR di.revisao_origem<>md5((to_jsonb(pi)-'atualizado_em')::text) THEN 'REVISAR' WHEN di.concluido_em IS NOT NULL THEN CASE WHEN di.quantidade_separada>=di.quantidade THEN 'SEPARADO' ELSE 'DIVERGENCIA' END ELSE 'DESIGNADO' END,'concluido_em',di.concluido_em,'quantidade_separada',di.quantidade_separada,'motivo_divergencia',di.motivo_divergencia,'sugestoes',coalesce((SELECT jsonb_agg(to_jsonb(s)-ARRAY['criado_por','concluido_por'] ORDER BY s.id) FROM bigmais_exp.producao_acougue_sugestoes s WHERE s.designacao_id=d.id AND s.item_id=di.item_id),'[]')) ORDER BY p.pedido_id,pi.descricao,di.item_id),'[]') INTO r
  FROM bigmais_exp.producao_designacoes d JOIN bigmais_exp.producao_designacao_itens di ON di.designacao_id=d.id JOIN bigmais_exp.pedidos_itens pi ON pi.id=di.item_id JOIN bigmais_exp.pedidos p ON p.id=pi.pedido_pk JOIN bigmais_exp.lojas l ON l.id=p.loja_id LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 u ON u.auth_id=d.separador_auth_id
  WHERE translate(upper(pi.departamento),'Ç','C')='ACOUGUE' AND d.loja_id=p.loja_id AND EXISTS(SELECT 1 FROM jsonb_array_elements(ctx->'lojas') x WHERE x->>'id'=p.loja_id) AND bigmais_exp.producao_designacao_piloto_v1(d.id) AND (d.canal_inicio='ACOUGUE' OR (d.canal_inicio IS NULL AND d.finalizado_em IS NULL AND d.situacao='RASCUNHO')) AND (coalesce(p_dados->>'pedido','')='' AND d.finalizado_em IS NULL OR p.pedido_id=p_dados->>'pedido');
  RETURN jsonb_build_object('modo','GESTAO_ACOUGUE','homologacao',true,'itens',r,'pode_enviar',ctx->>'administrador'='true' OR (ctx->'acoes') ?& ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']);
 END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 IF p_operacao='listar' AND NOT gestor THEN
  r:=public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,'listar',p_dados);
  SELECT coalesce(jsonb_agg(x||jsonb_build_object('canal_inicio',de.canal_inicio,'sugestoes',CASE WHEN p_canal='ACOUGUE' THEN coalesce((SELECT jsonb_agg(to_jsonb(s)-ARRAY['criado_por','concluido_por'] ORDER BY s.id) FROM bigmais_exp.producao_acougue_sugestoes s WHERE s.designacao_id=de.id AND s.item_id=(x->>'item_id')::bigint),'[]') ELSE '[]'::jsonb END) ORDER BY ord),'[]') INTO produtos
  FROM jsonb_array_elements(r->'itens') WITH ORDINALITY t(x,ord) JOIN bigmais_exp.producao_designacoes de ON de.id=(x->>'designacao_id')::bigint
  WHERE (p_canal='COLETOR' AND de.canal_inicio IS DISTINCT FROM 'ACOUGUE') OR (p_canal='ACOUGUE' AND translate(upper(de.departamento),'Ç','C')='ACOUGUE' AND (de.canal_inicio='ACOUGUE' OR (de.canal_inicio IS NULL AND de.finalizado_em IS NULL AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens z WHERE z.designacao_id=de.id AND z.iniciado_em IS NOT NULL))));
  RETURN jsonb_set(r,'{itens}',produtos);
 END IF;
 payload:=CASE WHEN p_operacao='conciliar' THEN p_dados->'registro' ELSE p_dados END;
 IF coalesce(payload->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Designação inválida';END IF;
 did:=(payload->>'designacao_id')::bigint;
 SELECT * INTO d FROM bigmais_exp.producao_designacoes WHERE id=did FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Designação indisponível';END IF;
 IF gestor THEN
  a:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'designar');
  PERFORM bigmais_exp.producao_exigir_designacao_v2(a,did,NULL);
  IF d.canal_inicio IS DISTINCT FROM 'ACOUGUE' THEN RAISE EXCEPTION 'Inicie a designação no painel do açougue';END IF;
 ELSE
  IF d.separador_auth_id<>p_auth_id OR (d.canal_inicio IS NOT NULL AND d.canal_inicio<>p_canal) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação de outra interface ou separador';END IF;
  IF p_canal='ACOUGUE' AND (translate(upper(d.departamento),'Ç','C')<>'ACOUGUE' OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens z JOIN bigmais_exp.pedidos_itens pi ON pi.id=z.item_id WHERE z.designacao_id=did AND z.ativo AND translate(upper(coalesce(pi.departamento,'')),'Ç','C')<>'ACOUGUE') OR (d.canal_inicio IS NULL AND EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens z WHERE z.designacao_id=did AND z.iniciado_em IS NOT NULL))) THEN RAISE EXCEPTION 'Designação não elegível ao açougue';END IF;
  IF p_operacao='abrir' THEN
   r:=public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,'abrir',p_dados);
   UPDATE bigmais_exp.producao_designacoes SET canal_inicio=coalesce(canal_inicio,p_canal) WHERE id=did;
   RETURN r;
  END IF;
  IF p_canal='COLETOR' THEN
   IF p_operacao IN ('iniciar','concluir','baixar','corrigir','conciliar','finalizar','finalizar_revisao') THEN
    r:=public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,p_operacao,p_dados);
    UPDATE bigmais_exp.producao_designacoes SET canal_inicio=coalesce(canal_inicio,'COLETOR') WHERE id=did AND iniciado_coletor_em IS NOT NULL;
    RETURN r;
   END IF;
   RETURN public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,p_operacao,p_dados);
  END IF;
  IF d.canal_inicio IS DISTINCT FROM 'ACOUGUE' THEN RAISE EXCEPTION 'Abra a designação antes de operar';END IF;
 END IF;
 IF d.situacao<>'RASCUNHO' OR d.finalizado_em IS NOT NULL THEN RAISE EXCEPTION 'Designação encerrada';END IF;
 IF NOT gestor AND p_operacao='finalizar' THEN
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes s WHERE s.designacao_id=did AND s.situacao='PENDENTE') THEN RAISE EXCEPTION 'Existem sugestões pendentes';END IF;
  RETURN public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,'finalizar',p_dados);
 END IF;
 IF coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Item inválido';END IF;
 iid:=(p_dados->>'item_id')::bigint;
 SELECT * INTO i FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=did AND item_id=iid AND ativo AND NOT origem_superada FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Item indisponível';END IF;
 IF gestor THEN PERFORM bigmais_exp.producao_exigir_designacao_v2(a,did,iid); END IF;
 -- Revalida origem do pedido e loja antes de aceitar qualquer sugestão ou baixa.
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.pedidos_itens pi JOIN bigmais_exp.pedidos p ON p.id=pi.pedido_pk WHERE pi.id=iid AND p.loja_id=d.loja_id AND p.arquivo_id IS NULL AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND translate(upper(pi.departamento),'Ç','C')='ACOUGUE' AND pi.item_cortado IS NOT TRUE AND i.revisao_origem=md5((to_jsonb(pi)-'atualizado_em')::text)) THEN RAISE EXCEPTION 'Origem alterada; consulte a gestão';END IF;
 IF NOT gestor THEN
  r:=public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,'listar','{}');
  SELECT x INTO item FROM jsonb_array_elements(r->'itens') x WHERE x->>'designacao_id'=did::text AND x->>'item_id'=iid::text AND x->>'situacao_separacao' IN ('DESIGNADO','EM_SEPARACAO','DIVERGENCIA','SEPARADO');
  IF item IS NULL THEN RAISE EXCEPTION 'Item indisponível';END IF;
 END IF;
 IF p_operacao='buscar' THEN
  codigo:=btrim(coalesce(p_dados->>'codigo',''));
  IF length(codigo) NOT BETWEEN 2 AND 100 OR (p_dados-ARRAY['designacao_id','item_id','codigo'])<>'{}' THEN RAISE EXCEPTION 'Pesquisa inválida';END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]') INTO produtos FROM (SELECT DISTINCT pr.sku,pr.ean,pr.descricao,CASE pr.unidade WHEN 'PESO' THEN 'KG' ELSE 'UN' END unidade FROM bigmais_exp.produtos pr WHERE pr.unidade IN ('PESO','UNIDADE') AND pr.sku~'^[0-9]{1,32}$' AND coalesce(pr.ean,'')<>'' AND NOT (pr.sku BETWEEN '990001' AND '990035' AND length(pr.sku)=6) AND pr.sku<>(SELECT pi.sku FROM bigmais_exp.pedidos_itens pi WHERE pi.id=iid) AND (pr.sku=codigo OR pr.ean=codigo OR position(lower(codigo) in lower(pr.descricao))>0) ORDER BY pr.descricao,pr.sku LIMIT 30) c;
  RETURN jsonb_build_object('modo','CATALOGO_ACOUGUE','homologacao',true,'produtos',produtos);
 END IF;
 IF p_operacao IN ('enviar','baixar') THEN
  IF (p_operacao='enviar' AND NOT gestor) OR (p_operacao='baixar' AND gestor) THEN RAISE EXCEPTION 'Operação inválida';END IF;
  IF i.concluido_em IS NOT NULL AND (p_operacao='baixar' OR i.quantidade_separada>=i.quantidade) THEN RAISE EXCEPTION 'Item já registrado';END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_acougue_sugestoes s WHERE s.designacao_id=did AND s.item_id=iid AND s.situacao IN ('PENDENTE','PREPARADO')) THEN RAISE EXCEPTION 'Já existe alternativa pendente ou preparada';END IF;
  codigo:=btrim(coalesce(p_dados->>'sugestao',''));
  obs:=btrim(coalesce(p_dados->>'motivo',''));
  IF length(obs)>300 THEN RAISE EXCEPTION 'Observação inválida';END IF;
  IF codigo<>'' THEN
   SELECT jsonb_agg(to_jsonb(c)) INTO produtos FROM (SELECT DISTINCT pr.sku,pr.ean,pr.descricao,CASE pr.unidade WHEN 'PESO' THEN 'KG' ELSE 'UN' END unidade FROM bigmais_exp.produtos pr WHERE pr.sku=codigo AND pr.unidade IN ('PESO','UNIDADE') AND coalesce(pr.ean,'')<>'' AND NOT (pr.sku BETWEEN '990001' AND '990035' AND length(pr.sku)=6) AND pr.sku<>(SELECT pi.sku FROM bigmais_exp.pedidos_itens pi WHERE pi.id=iid)) c;
   IF coalesce(jsonb_array_length(produtos),0)<>1 THEN RAISE EXCEPTION 'Sugestão inválida ou ambígua';END IF;
   prod:=produtos->0;
   IF coalesce(p_dados->>'quantidade_sugestao','') ~ '^[0-9]{1,11}([.][0-9]{1,3})?$' THEN qtd:=(p_dados->>'quantidade_sugestao')::numeric;
   ELSIF prod->>'unidade'=i.unidade THEN qtd:=i.quantidade-coalesce(i.quantidade_separada,0); ELSE RAISE EXCEPTION 'Informe quantidade da alternativa';END IF;
   IF qtd<=0 OR (prod->>'unidade'='UN' AND qtd<>trunc(qtd)) THEN RAISE EXCEPTION 'Quantidade inválida';END IF;
  ELSIF gestor THEN RAISE EXCEPTION 'Informe um produto';END IF;
  IF NOT gestor THEN
   IF p_dados->>'quantidade' NOT IN ('0',i.quantidade::text) AND (p_dados->>'quantidade')::numeric IS DISTINCT FROM i.quantidade THEN RAISE EXCEPTION 'Quantidade inválida';END IF;
   IF codigo<>'' AND (p_dados->>'quantidade')::numeric<>0 THEN RAISE EXCEPTION 'Alternativa somente para falta';END IF;
   r:=public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,'baixar',jsonb_build_object('designacao_id',did::text,'item_id',iid::text,'quantidade',p_dados->>'quantidade','motivo',obs,'sugestao',codigo));
  ELSE r:=jsonb_build_object('modo','SUGESTAO_ENVIADA','homologacao',true); END IF;
  IF codigo<>'' THEN
   INSERT INTO bigmais_exp.producao_acougue_sugestoes(designacao_id,item_id,sku,ean,descricao,unidade,quantidade,observacao,origem,criado_por) VALUES(did,iid,prod->>'sku',prod->>'ean',prod->>'descricao',prod->>'unidade',qtd,obs,p_canal,p_auth_id) RETURNING id INTO sid;
   r:=r||jsonb_build_object('sugestao_id',sid::text);
  END IF;
  RETURN r;
 END IF;
 IF NOT gestor AND p_operacao='resolver' THEN
  IF coalesce(p_dados->>'sugestao_id','') !~ '^[1-9][0-9]{0,17}$' OR p_dados->>'situacao' NOT IN ('PREPARADO','INDISPONIVEL') THEN RAISE EXCEPTION 'Sugestão inválida';END IF;
  sid:=(p_dados->>'sugestao_id')::bigint;
  SELECT * INTO sug FROM bigmais_exp.producao_acougue_sugestoes WHERE id=sid AND designacao_id=did AND item_id=iid FOR UPDATE;
  IF NOT FOUND OR sug.situacao<>'PENDENTE' THEN RAISE EXCEPTION 'Sugestão já resolvida';END IF;
  IF p_dados->>'situacao'='PREPARADO' THEN
   IF i.concluido_em IS NULL THEN
    PERFORM public.bigmais_exp_producao_coletor_v1(p_auth_id,p_session_id,'baixar',jsonb_build_object('designacao_id',did::text,'item_id',iid::text,'quantidade','0','motivo','Alternativa preparada: '||left(sug.observacao,250),'sugestao',sug.sku));
   ELSIF i.quantidade_separada>=i.quantidade THEN RAISE EXCEPTION 'Original já preparado';END IF;
  END IF;
  UPDATE bigmais_exp.producao_acougue_sugestoes SET situacao=p_dados->>'situacao',concluido_em=clock_timestamp(),concluido_por=p_auth_id WHERE id=sid;
  RETURN jsonb_build_object('modo','SUGESTAO_RESOLVIDA','homologacao',true,'sugestao_id',sid::text);
 END IF;
 RAISE EXCEPTION 'Operação inválida';
END $f$;
REVOKE ALL ON FUNCTION public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_acougue_v1(uuid,uuid,text,jsonb,text) TO service_role;
