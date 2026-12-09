# Importação delegada — funções candidatas DEV

Somente os dois pares de arquivos fictícios já homologados. Autorização por sessão, ação e escopo integral antes de gravar, inclusive reenvio. Exige exatamente as duas lojas; histórico não divulga lotes mistos a quem possui escopo parcial. Bloqueio transacional segue a ordem do controlador de gestão. O importador interno não tem grants aos papéis API. As RPCs de confirmação e histórico são exclusivas do serviço autenticador. Não instalar antes dos ensaios. A associação dos lotes às lojas é específica dos dois pares fictícios conhecidos; importação real exige persistência do escopo de cada lote.

```sql
CREATE FUNCTION public.bigmais_exp_producao_importar_servidor_v2(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;
BEGIN
 IF p_auth_id IS NULL OR p_session_id IS NULL OR p_confirmacao IS DISTINCT FROM 'EXP' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importação não autorizada';
 END IF;
 v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,'importar');
 PERFORM bigmais_exp.producao_exigir_lote_v2(v_acesso,p_lote);
 RETURN bigmais_exp.importar_pedidos_lote_v1(p_hash_completo,p_hash_rotas,p_revisao,v_acesso.usuario_id,p_lote);
END $function$;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_importar_servidor_v2(uuid,uuid,text,text,text,bigint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.bigmais_exp_producao_homologar_v2(p_auth_id uuid, p_session_id uuid, p_confirmacao text, p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;r jsonb; v_id bigint; v_reg bigmais_exp.importacoes_pedidos%ROWTYPE; v_nome text;
BEGIN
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
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_homologar_v2(uuid,uuid,text,text,text,bigint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_homologar_v2(uuid,uuid,text,text,text,bigint,jsonb) TO service_role;

CREATE FUNCTION public.bigmais_exp_producao_historico_v2(p_auth_id uuid,p_session_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE c jsonb;
BEGIN
 c:=public.bigmais_exp_producao_contexto_v2(p_auth_id,p_session_id,'importacao');
 -- Os dois pares de homologação contêm ambas as lojas. Não retornar totais parciais,
 -- nomes ou metadados de lotes a operadores sem escopo para o lote inteiro.
 IF NOT (EXISTS(SELECT 1 FROM jsonb_array_elements(c->'lojas') l WHERE l->>'id'='loja-8-3408') AND EXISTS(SELECT 1 FROM jsonb_array_elements(c->'lojas') l WHERE l->>'id'='loja-9-5181')) THEN RETURN '[]'::jsonb;END IF;
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',i.id::text,'concluido_em',i.concluido_em,'responsavel',coalesce(u.nome,i.iniciado_por),'pedidos',i.resumo->'pedidos','itens',i.resumo->'itens','novos',i.resumo->'novos','alterados',i.resumo->'alterados','inalterados',i.resumo->'inalterados') ORDER BY i.id DESC),'[]'::jsonb)
 FROM bigmais_exp.importacoes_pedidos i LEFT JOIN bigmais_exp.usuarios u ON u.usuario_id=i.iniciado_por WHERE i.status='CONCLUIDA' AND ((i.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND i.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (i.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND i.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6')));
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_historico_v2(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_historico_v2(uuid,uuid) TO service_role;
```

## Ensaio de 09/12/2026

Nove cenários aprovados em transação revertida: ausência de ação, histórico parcial vazio, confirmação parcial recusada, histórico integral, hash não autorizado, loja duplicada, gravação, reenvio e revogação. A autorização de ambas as lojas foi simulada pela alteração transitória de lojas_funcionais, respeitando o trigger de sincronização. Para exercitar a gravação, o identificador do primeiro lote foi deslocado temporariamente e o JSON normalizado reconstruído a partir dos dois pedidos fictícios existentes; tudo revertido. Não equivale à verificação criptográfica dos CSVs originais, que não estavam disponíveis. Sequências podem avançar. A primeira tentativa de alterar diretamente o escopo da conta foi corretamente sobrescrita pela sincronização funcional.
