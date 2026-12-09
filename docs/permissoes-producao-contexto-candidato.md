# Contexto e histórico por área (candidato DEV)

Contratos destinados exclusivamente à Edge Function autenticadora. A área determina a ação exigida; contexto retorna somente lojas autorizadas e permissões do próprio ator. O histórico retorna vazio se faltar uma das lojas dos dois pares fictícios, sem divulgar informações do lote. Não autoriza gravação. Requer catálogo temporário de 39 ações para ensaio. Não aplicar isoladamente.

```sql
CREATE FUNCTION public.bigmais_exp_producao_contexto_v2(p_auth_id uuid,p_session_id uuid,p_area text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; v_lojas jsonb; v_rev bigint; acao text; raiz boolean;
BEGIN
 acao:=CASE p_area WHEN 'departamentos' THEN 'consultar_separacao_producao' WHEN 'designacoes' THEN 'consultar_designacoes_producao' WHEN 'mapas' THEN 'emitir_mapas_producao' WHEN 'relatorio' THEN 'consultar_relatorios_producao' WHEN 'painel' THEN 'consultar_pedidos_producao' WHEN 'importacao' THEN 'importar_pedidos_producao' ELSE NULL END;
 SELECT x.* INTO a FROM bigmais_exp.acessos_auth_exp x JOIN auth.sessions s ON s.user_id=x.auth_id WHERE x.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>now()) AND x.ativo;
 IF NOT FOUND OR acao IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 raiz:=a.tipo_acesso='admin' AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes);
 IF NOT raiz AND NOT (a.tipo_acesso='operacional' AND a.perfil IN ('atendimento','financeiro') AND NOT ('gerenciar_usuarios'=ANY(a.acoes)) AND acao=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'numero',l.numero,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) INTO v_lojas FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome);
 IF jsonb_array_length(v_lojas)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso indisponível';END IF;
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 RETURN jsonb_build_object('modo','PREVIA','gravacao_liberada',false,'revisao',v_rev::text,'lojas',v_lojas,'area',p_area,'administrador',raiz,'acoes',to_jsonb(a.acoes));
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_contexto_v2(uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_contexto_v2(uuid,uuid,text) TO service_role;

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

36 cenários da matriz (seis ações isoladas, seis consultas autorizadas e 30 recusas cruzadas) e quatro verificações adicionais: histórico misto ocultado, igualdade do histórico administrativo, histórico sem ação recusado e restrições de execução. Sessão sintética sem JWT; transação revertida. O histórico é específico dos pares fictícios atuais; a futura importação operacional requer associação persistente de lojas por lote.
