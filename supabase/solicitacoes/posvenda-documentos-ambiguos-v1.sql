-- DEV: alternativas privadas de documento para conferência, sem escolha automática.
CREATE OR REPLACE FUNCTION public.bigmais_exp_atualizar_base_pedidos_v1(p_auth_id uuid, p_session_id uuid, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb, p_origem text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '55s'
AS $function$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; v_loja text; v_id bigint; v_rev bigint; v_lote jsonb; v_novos jsonb:='[]'; v_r jsonb; v_chave text; v_h1 text; v_h2 text; v_conhecidos int:=0; v_itens_conhecidos int:=0; v_total int; v_itens int;
BEGIN
 IF NOT bigmais_exp.producao_piloto_real_ativo() OR p_origem IS NULL OR p_origem NOT IN ('PRODUCAO','SOLICITACOES') OR p_hash_completo IS NULL OR p_hash_rotas IS NULL OR p_hash_completo !~ '^[0-9a-f]{64}$' OR p_hash_rotas !~ '^[0-9a-f]{64}$' OR p_hash_completo=p_hash_rotas THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada'; END IF;
 a:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'importar');
 PERFORM pg_advisory_xact_lock(6192026,2);
 PERFORM bigmais_exp.producao_exigir_lote_v2(a,p_lote);
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x->'pedido'->>'pedido_id' IN ('999999999001','999999999002') OR (x->'pedido'->>'pedido_id' BETWEEN '999999990001' AND '999999990096' AND length(x->'pedido'->>'pedido_id')=12)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Identificador reservado'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x ? 'cliente_posvenda' AND (jsonb_typeof(x->'cliente_posvenda') IS DISTINCT FROM 'object' OR octet_length((x->'cliente_posvenda')::text)>4000 OR (x->'cliente_posvenda')-ARRAY['nome','cpf','telefone','rua','numero','bairro','cidade','estado','cep','complemento','cpf_sugerido','cnpj_sugerido'] <> '{}'::jsonb OR EXISTS (SELECT 1 FROM jsonb_each(CASE WHEN jsonb_typeof(x->'cliente_posvenda')='object' THEN x->'cliente_posvenda' ELSE '{}'::jsonb END) e WHERE jsonb_typeof(e.value) IS DISTINCT FROM 'string' OR length(e.value #>> '{}')>500))) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Cadastro inválido'; END IF;
 v_total:=jsonb_array_length(p_lote);
 SELECT coalesce(sum(jsonb_array_length(x->'itens')),0)::int INTO v_itens FROM jsonb_array_elements(p_lote) x;
 FOR v_loja IN SELECT DISTINCT x->'pedido'->>'loja_id' FROM jsonb_array_elements(p_lote) x ORDER BY 1 LOOP
   SELECT jsonb_agg(x ORDER BY ord) INTO v_lote FROM jsonb_array_elements(p_lote) WITH ORDINALITY z(x,ord) WHERE x->'pedido'->>'loja_id'=v_loja;
   SELECT max(i.id) INTO v_id FROM bigmais_exp.importacoes_pedidos i WHERE i.status='CONCLUIDA' AND bigmais_exp.producao_lote_piloto_v1(i.resumo,v_loja)
    AND ((i.hash_completo=p_hash_completo AND i.hash_rotas=p_hash_rotas) OR (i.resumo->>'hash_completo_original'=p_hash_completo AND i.resumo->>'hash_rotas_original'=p_hash_rotas));
   IF v_id IS NULL THEN
     v_novos:=v_novos||v_lote;
   ELSE
     v_conhecidos:=v_conhecidos+jsonb_array_length(v_lote);
     v_itens_conhecidos:=v_itens_conhecidos+(SELECT coalesce(sum(jsonb_array_length(x->'itens')),0)::int FROM jsonb_array_elements(v_lote) x);
     -- Reenvio só complementa cadastro ainda ausente da mesma importação; nunca regride pedido.
     INSERT INTO bigmais_exp.pedidos_clientes_posvenda_v1(pedido_pk,importacao_id,dados)
     SELECT p.id,v_id,x->'cliente_posvenda' FROM jsonb_array_elements(v_lote) x JOIN bigmais_exp.pedidos p ON p.loja_id=x->'pedido'->>'loja_id' AND p.pedido_id=x->'pedido'->>'pedido_id'
     WHERE p.ultima_importacao_id=v_id AND p.arquivo_id IS NULL AND x ? 'cliente_posvenda'
     ON CONFLICT(pedido_pk) DO UPDATE SET dados=bigmais_exp.pedidos_clientes_posvenda_v1.dados || (excluded.dados - ARRAY['nome','telefone','rua','numero','bairro','cidade','estado','cep','complemento'])
     WHERE bigmais_exp.pedidos_clientes_posvenda_v1.importacao_id=excluded.importacao_id
     AND coalesce(bigmais_exp.pedidos_clientes_posvenda_v1.dados->>'cpf','')=''
     AND (excluded.dados ? 'cpf_sugerido' OR excluded.dados ? 'cnpj_sugerido');
   END IF;
 END LOOP;
 IF jsonb_array_length(v_novos)>0 THEN
   SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
   IF v_rev IS DISTINCT FROM p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Prévia desatualizada'; END IF;
   -- Hash determinístico para o subconjunto ainda não importado, independente do usuário ou módulo.
   SELECT string_agg(loja,',' ORDER BY loja) INTO v_chave FROM (SELECT DISTINCT x->'pedido'->>'loja_id' loja FROM jsonb_array_elements(v_novos) x) t;
   v_h1:=encode(sha256(convert_to('base-global-v1:'||p_hash_completo||':'||p_hash_rotas||':'||v_chave||':C','UTF8')),'hex');
   v_h2:=encode(sha256(convert_to('base-global-v1:'||p_hash_completo||':'||p_hash_rotas||':'||v_chave||':R','UTF8')),'hex');
   v_r:=public.bigmais_exp_producao_homologar_v2(p_auth_id,p_session_id,'EXP',v_h1,v_h2,v_rev,v_novos);
   v_id:=(v_r->>'importacao_id')::bigint;
   UPDATE bigmais_exp.importacoes_pedidos SET resumo=resumo||jsonb_build_object('hash_completo_original',p_hash_completo,'hash_rotas_original',p_hash_rotas,'modulo_origem',p_origem) WHERE id=v_id;
   RETURN v_r||jsonb_build_object('pedidos',v_total,'itens',v_itens,'inalterados',coalesce((v_r->>'inalterados')::int,0)+v_conhecidos,'reenvio',false,'modulo_origem',p_origem);
 END IF;
 SELECT max(i.id) INTO v_id FROM bigmais_exp.importacoes_pedidos i WHERE i.status='CONCLUIDA' AND ((i.hash_completo=p_hash_completo AND i.hash_rotas=p_hash_rotas) OR (i.resumo->>'hash_completo_original'=p_hash_completo AND i.resumo->>'hash_rotas_original'=p_hash_rotas)) AND EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE bigmais_exp.producao_lote_piloto_v1(i.resumo,x->'pedido'->>'loja_id'));
 RETURN jsonb_build_object('importacao_id',v_id::text,'concluido_em',clock_timestamp(),'responsavel',(SELECT nome FROM bigmais_exp.usuarios WHERE usuario_id=a.usuario_id),'homologacao',true,'piloto_real',true,'reenvio',true,'pedidos',v_total,'itens',v_itens,'novos',0,'alterados',0,'inalterados',v_total,'modulo_origem',p_origem);
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_homologar_v2(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '55s'
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;r jsonb; v_id bigint; v_reg bigmais_exp.importacoes_pedidos%ROWTYPE; v_nome text;
BEGIN
 IF bigmais_exp.producao_piloto_real_ativo() THEN
  IF p_confirmacao IS DISTINCT FROM 'EXP' OR p_hash_completo IS NULL OR p_hash_rotas IS NULL OR p_hash_completo !~ '^[0-9a-f]{64}$' OR p_hash_rotas !~ '^[0-9a-f]{64}$' OR p_hash_completo=p_hash_rotas THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada';END IF;
  v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'importar');
  PERFORM pg_advisory_xact_lock(6192026,2);
  PERFORM bigmais_exp.producao_exigir_lote_v2(v_acesso,p_lote);
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x->'pedido'->>'pedido_id' IN ('999999999001','999999999002') OR (x->'pedido'->>'pedido_id' BETWEEN '999999990001' AND '999999990096' AND length(x->'pedido'->>'pedido_id')=12)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Identificador reservado à massa fictícia';END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos imp WHERE imp.hash_completo=p_hash_completo AND imp.hash_rotas=p_hash_rotas AND imp.resumo->>'origem' IS DISTINCT FROM 'PILOTO_REAL_DEV_V1') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Lote de outro ambiente de homologação';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x JOIN bigmais_exp.pedidos p ON p.loja_id=x->'pedido'->>'loja_id' AND p.pedido_id=x->'pedido'->>'pedido_id' LEFT JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id WHERE NOT bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Pedido pertence a outro conjunto de dados';END IF;
  -- A informação pessoal não integra o hash normalizado, histórico ou filas de produção.
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x ? 'cliente_posvenda' AND
     (jsonb_typeof(x->'cliente_posvenda') IS DISTINCT FROM 'object' OR
      octet_length((x->'cliente_posvenda')::text)>4000 OR
      (x->'cliente_posvenda')-ARRAY['nome','cpf','telefone','rua','numero','bairro','cidade','estado','cep','complemento','cpf_sugerido','cnpj_sugerido'] <> '{}'::jsonb OR
      EXISTS (SELECT 1 FROM jsonb_each(CASE WHEN jsonb_typeof(x->'cliente_posvenda')='object' THEN x->'cliente_posvenda' ELSE '{}'::jsonb END) e WHERE jsonb_typeof(e.value) IS DISTINCT FROM 'string' OR length(e.value #>> '{}')>500))) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados cadastrais do lote inválidos';
  END IF;
  r:=public.bigmais_exp_producao_importar_servidor_v2(p_auth_id,p_session_id,p_confirmacao,p_hash_completo,p_hash_rotas,p_revisao,
    (SELECT jsonb_agg(x.value-'cliente_posvenda' ORDER BY x.ord) FROM jsonb_array_elements(p_lote) WITH ORDINALITY x(value,ord)));
  v_id:=(r->>'importacao_id')::bigint;
  IF NOT coalesce((r->>'reenvio')::boolean,false) THEN
   UPDATE bigmais_exp.importacoes_pedidos SET resumo=resumo||jsonb_build_object('origem','PILOTO_REAL_DEV_V1','lojas_piloto',(SELECT jsonb_agg(loja ORDER BY loja) FROM (SELECT DISTINCT x->'pedido'->>'loja_id' loja FROM jsonb_array_elements(p_lote) x) t)) WHERE id=v_id AND status='CONCLUIDA';
  END IF;
  SELECT * INTO STRICT v_reg FROM bigmais_exp.importacoes_pedidos WHERE id=v_id AND status='CONCLUIDA' AND resumo->>'origem'='PILOTO_REAL_DEV_V1';
  -- Reenvio de um lote antigo não sobrescreve cadastro de importação posterior.
  INSERT INTO bigmais_exp.pedidos_clientes_posvenda_v1(pedido_pk,importacao_id,dados)
  SELECT p.id,v_id,x->'cliente_posvenda'
  FROM jsonb_array_elements(p_lote) x JOIN bigmais_exp.pedidos p
    ON p.loja_id=x->'pedido'->>'loja_id' AND p.pedido_id=x->'pedido'->>'pedido_id'
  WHERE p.ultima_importacao_id=v_id AND p.arquivo_id IS NULL AND x ? 'cliente_posvenda'
  ON CONFLICT(pedido_pk) DO UPDATE SET importacao_id=excluded.importacao_id,dados=excluded.dados
  WHERE bigmais_exp.pedidos_clientes_posvenda_v1.importacao_id<=excluded.importacao_id;
  SELECT u.nome INTO v_nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_reg.iniciado_por;
  RETURN r||jsonb_build_object('importacao_id',v_id::text,'concluido_em',v_reg.concluido_em,'responsavel',coalesce(v_nome,v_reg.iniciado_por),'homologacao',true,'piloto_real',true);
 END IF;
 IF p_hash_completo IS NULL OR p_hash_rotas IS NULL OR NOT ((p_hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND p_hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (p_hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND p_hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Somente arquivos de homologação autorizados'; END IF;
 IF jsonb_typeof(p_lote) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Lote inválido'; END IF;
 IF jsonb_array_length(p_lote)<>2 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x->'pedido'->>'pedido_id' IS NULL OR NOT ((x->'pedido'->>'pedido_id'='999999999001' AND x->'pedido'->>'loja_id'='loja-9-5181') OR (x->'pedido'->>'pedido_id'='999999999002' AND x->'pedido'->>'loja_id'='loja-8-3408'))) THEN RAISE EXCEPTION 'Lote fictício divergente'; END IF;
 v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'importar');
 PERFORM pg_advisory_xact_lock(6192026,2);
 PERFORM bigmais_exp.producao_exigir_lote_v2(v_acesso,p_lote);
 IF (SELECT count(DISTINCT x->'pedido'->>'loja_id') FROM jsonb_array_elements(p_lote) x)<>2 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Lote fictício divergente';END IF;
 IF p_hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.importacoes_pedidos WHERE hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb' AND status='CONCLUIDA') THEN RAISE EXCEPTION 'Importe primeiro o lote inicial de homologação'; END IF;
 r:=public.bigmais_exp_producao_importar_servidor_v2(p_auth_id,p_session_id,p_confirmacao,p_hash_completo,p_hash_rotas,p_revisao,p_lote);
 v_id:=(r->>'importacao_id')::bigint;
 SELECT * INTO STRICT v_reg FROM bigmais_exp.importacoes_pedidos WHERE id=v_id AND status='CONCLUIDA';
 SELECT u.nome INTO v_nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_reg.iniciado_por;
 RETURN r||jsonb_build_object('importacao_id',v_id::text,'concluido_em',v_reg.concluido_em,'responsavel',coalesce(v_nome,v_reg.iniciado_por),'homologacao',true);
END $function$;

