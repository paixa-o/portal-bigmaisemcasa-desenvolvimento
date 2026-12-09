# Consulta de pedidos por permissão e loja — candidato DEV

09/12/2026. Candidato não conectado ao portal. Preserva as barreiras fictícias e o contrato de resposta da RPC v1. Autoriza administrador protegido ou conta operacional ativa com consultar_pedidos_producao e sessão válida. Filtro explícito de loja fora do escopo é rejeitado; detalhes e indicadores permanecem restritos pela base. A função deve ser invocada exclusivamente por servidor confiável após validação do JWT. Nenhuma concessão ao navegador. Não aplicar isoladamente: exige integração de catálogo, Edge e cliente.

```sql
CREATE FUNCTION public.bigmais_exp_producao_painel_v2(p_auth_id uuid, p_session_id uuid, p_filtros jsonb, p_pedido_pk text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_perfil text;v_loja text;v_adicionais text[];v_result jsonb;v_id bigint;v_offset int;
BEGIN
 SELECT a.perfil,a.loja_id,a.lojas_adicionais INTO v_perfil,v_loja,v_adicionais
 FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions s ON s.user_id=a.auth_id
 WHERE a.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>now())
 AND a.ativo AND ((a.tipo_acesso='admin' AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) OR (a.tipo_acesso='operacional' AND a.perfil IN ('atendimento','financeiro') AND 'consultar_pedidos_producao'=ANY(a.acoes) AND NOT ('gerenciar_usuarios'=ANY(a.acoes))));
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada'; END IF;
 IF jsonb_typeof(p_filtros) IS DISTINCT FROM 'object' OR (p_filtros-ARRAY['loja','status','modalidade','inicio','fim','turno','busca','offset'])<>'{}'::jsonb OR octet_length(p_filtros::text)>4096 THEN RAISE EXCEPTION 'Filtros inválidos';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each(p_filtros) x WHERE jsonb_typeof(x.value)<>'string' OR length(x.value#>>'{}')>120) THEN RAISE EXCEPTION 'Filtros inválidos';END IF;
 IF coalesce(p_filtros->>'loja','')<>'' AND NOT EXISTS (SELECT 1 FROM bigmais_exp.lojas l WHERE l.id=p_filtros->>'loja' AND bigmais_exp.loja_no_escopo_exp(v_perfil,v_loja,v_adicionais,'Loja '||l.numero||' - '||l.nome)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada';END IF;
 IF coalesce(p_filtros->>'offset','0') !~ '^(0|[1-9][0-9]{0,4})$' THEN RAISE EXCEPTION 'Página inválida';END IF;
 v_offset:=coalesce(p_filtros->>'offset','0')::int;IF v_offset>10000 THEN RAISE EXCEPTION 'Página inválida';END IF;
 IF coalesce(p_filtros->>'inicio','')<>'' AND p_filtros->>'inicio' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR coalesce(p_filtros->>'fim','')<>'' AND p_filtros->>'fim' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'Data inválida';END IF;
 IF nullif(p_filtros->>'inicio','')::date>nullif(p_filtros->>'fim','')::date THEN RAISE EXCEPTION 'Período inválido';END IF;
 IF p_pedido_pk IS NOT NULL THEN
  IF p_pedido_pk !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Pedido inválido';END IF;
  v_id:=p_pedido_pk::bigint;
 END IF;
 WITH base AS MATERIALIZED (
 SELECT p.id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_pedido,p.data_prevista,p.status_origem,p.modalidade,p.rota,p.turno,p.hora_prevista_inicio,p.hora_prevista_fim,p.valor_origem,p.atualizado_em
 FROM bigmais_exp.pedidos p JOIN bigmais_exp.lojas l ON l.id=p.loja_id
 JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
 WHERE p.arquivo_id IS NULL AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
 AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))
 AND bigmais_exp.loja_no_escopo_exp(v_perfil,v_loja,v_adicionais,'Loja '||l.numero||' - '||l.nome)
 ), filtrados AS MATERIALIZED (
 SELECT b.*,(SELECT count(*) FROM bigmais_exp.pedidos_itens i WHERE i.pedido_pk=b.id) itens FROM base b
 WHERE (coalesce(p_filtros->>'loja','')='' OR b.loja_id=p_filtros->>'loja')
 AND (coalesce(p_filtros->>'status','')='' OR b.status_origem=p_filtros->>'status')
 AND (coalesce(p_filtros->>'modalidade','')='' OR b.modalidade=p_filtros->>'modalidade')
 AND (coalesce(p_filtros->>'turno','')='' OR b.turno=p_filtros->>'turno')
 AND (nullif(p_filtros->>'inicio','') IS NULL OR b.data_prevista>=nullif(p_filtros->>'inicio','')::date)
 AND (nullif(p_filtros->>'fim','') IS NULL OR b.data_prevista<=nullif(p_filtros->>'fim','')::date)
 AND (coalesce(p_filtros->>'busca','')='' OR strpos(b.pedido_id,p_filtros->>'busca')>0 OR strpos(coalesce(b.pedido_erp,''),p_filtros->>'busca')>0)
 ), pagina AS (
 SELECT * FROM filtrados ORDER BY data_prevista NULLS LAST,hora_prevista_inicio NULLS LAST,loja_id,pedido_id,id LIMIT 50 OFFSET v_offset
 )
 SELECT CASE WHEN v_id IS NULL THEN jsonb_build_object('modo','PAINEL','homologacao',true,'offset',v_offset,'limite',50,
 'resumo',(SELECT jsonb_build_object('pedidos',count(*),'itens',coalesce(sum(itens),0),'elegiveis',count(*) FILTER(WHERE status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO')),'entregas',count(*) FILTER(WHERE modalidade='ENTREGA'),'retiradas',count(*) FILTER(WHERE modalidade='RETIRADA')) FROM filtrados),
 'opcoes',jsonb_build_object('status',(SELECT coalesce(jsonb_agg(DISTINCT status_origem),'[]') FROM base),'turnos',(SELECT coalesce(jsonb_agg(DISTINCT turno) FILTER(WHERE turno IS NOT NULL AND turno<>''),'[]') FROM base)),
 'pedidos',(SELECT coalesce(jsonb_agg((to_jsonb(p)-'id')||jsonb_build_object('id',p.id::text) ORDER BY p.data_prevista NULLS LAST,p.hora_prevista_inicio NULLS LAST,p.loja_id,p.pedido_id,p.id),'[]') FROM pagina p))
 ELSE (SELECT jsonb_build_object('modo','DETALHE','homologacao',true,'pedido',(to_jsonb(b)-'id')||jsonb_build_object('id',b.id::text),
 'itens',(SELECT coalesce(jsonb_agg(jsonb_build_object('sku',i.sku,'ean',i.ean,'descricao',i.descricao,'departamento',i.departamento,'unidade',i.unidade,'qtd_original',i.qtd_original,'qtd_origem',i.qtd_origem,'preco_venda',i.preco_venda,'valor_origem',i.valor_origem,'item_cortado',i.item_cortado,'item_ajustado',i.item_ajustado,'item_incluido',i.item_incluido,'observacao',i.observacao,'motivo_corte',i.motivo_corte,'motivo_ajuste',i.motivo_ajuste) ORDER BY i.sku,i.id),'[]') FROM bigmais_exp.pedidos_itens i WHERE i.pedido_pk=b.id))
 FROM base b WHERE b.id=v_id) END INTO v_result;
 IF v_result IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Pedido indisponível';END IF;
 RETURN v_result;
END $function$;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_painel_v2(uuid,uuid,jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_painel_v2(uuid,uuid,jsonb,text) TO service_role;
```

## Evidência de ensaio

Em 09/12/2026, a preparação temporária do catálogo (39 ações) e a definição acima foram executadas dentro de uma transação com rollback. Sete grupos aprovados: igualdade da resposta administrativa v1/v2; grants de execução restritos a service_role entre os papéis API; recusa de conta operacional sem a ação; listagem somente da loja vinculada; recusa de filtro de outra loja; recusa de detalhe por identificador de pedido de outra loja; recusa de sessão expirada. Para testar a conta operacional sem sessão vigente, foi inserida uma sessão sintética transacional sem JWT e concedida temporariamente a ação. Foram usados pedidos fictícios já existentes. Não houve envio de dados de pedidos ou identidades ao relatório. O conector devolveu `grupos_aprovados=7`. Não equivale a teste autenticado HTTP e não cobre as demais RPCs. A transação foi revertida, sem disponibilizar a função v2 ao portal.
