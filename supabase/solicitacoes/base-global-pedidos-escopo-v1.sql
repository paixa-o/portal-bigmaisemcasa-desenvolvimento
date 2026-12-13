-- DEV: importação global na base operacional, com identidade do lote por loja.
-- Mantém a permissão existente, sem adicionar privilégios a perfis.
UPDATE bigmais_exp.catalogo_permissoes_exp SET descricao='Atualizar base de pedidos' WHERE codigo='importar_pedidos_producao';

CREATE OR REPLACE FUNCTION public.bigmais_exp_atualizar_base_pedidos_v1(p_auth_id uuid,p_session_id uuid,p_hash_completo text,p_hash_rotas text,p_revisao bigint,p_lote jsonb,p_origem text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='55s' AS $$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; v_loja text; v_id bigint; v_rev bigint; v_lote jsonb; v_novos jsonb:='[]'; v_r jsonb; v_chave text; v_h1 text; v_h2 text; v_conhecidos int:=0; v_itens_conhecidos int:=0; v_total int; v_itens int;
BEGIN
 IF NOT bigmais_exp.producao_piloto_real_ativo() OR p_origem IS NULL OR p_origem NOT IN ('PRODUCAO','SOLICITACOES') OR p_hash_completo IS NULL OR p_hash_rotas IS NULL OR p_hash_completo !~ '^[0-9a-f]{64}$' OR p_hash_rotas !~ '^[0-9a-f]{64}$' OR p_hash_completo=p_hash_rotas THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada'; END IF;
 a:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'importar');
 PERFORM pg_advisory_xact_lock(6192026,2);
 PERFORM bigmais_exp.producao_exigir_lote_v2(a,p_lote);
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x->'pedido'->>'pedido_id' IN ('999999999001','999999999002') OR (x->'pedido'->>'pedido_id' BETWEEN '999999990001' AND '999999990096' AND length(x->'pedido'->>'pedido_id')=12)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Identificador reservado'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x WHERE x ? 'cliente_posvenda' AND (jsonb_typeof(x->'cliente_posvenda') IS DISTINCT FROM 'object' OR octet_length((x->'cliente_posvenda')::text)>4000 OR (x->'cliente_posvenda')-ARRAY['nome','cpf','telefone','rua','numero','bairro','cidade','estado','cep','complemento'] <> '{}'::jsonb OR EXISTS (SELECT 1 FROM jsonb_each(CASE WHEN jsonb_typeof(x->'cliente_posvenda')='object' THEN x->'cliente_posvenda' ELSE '{}'::jsonb END) e WHERE jsonb_typeof(e.value) IS DISTINCT FROM 'string' OR length(e.value #>> '{}')>500))) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Cadastro inválido'; END IF;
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
     ON CONFLICT(pedido_pk) DO NOTHING;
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
END $$;
REVOKE ALL ON FUNCTION public.bigmais_exp_atualizar_base_pedidos_v1(uuid,uuid,text,text,bigint,jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_atualizar_base_pedidos_v1(uuid,uuid,text,text,bigint,jsonb,text) TO service_role;
