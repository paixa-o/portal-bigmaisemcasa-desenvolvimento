-- Configuração de grupos por loja/departamento; departamento de origem permanece intacto.
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='90s';
SELECT pg_advisory_xact_lock(6192026,2);
DO $guard$ BEGIN
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_producao_consulta_v2(uuid, uuid, text)'))) IS DISTINCT FROM 'a18dd80b09ab0e06a0290dd27501aee2' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_producao_consulta_v2'; END IF;
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_producao_departamentos_v1(uuid, uuid, text, jsonb)'))) IS DISTINCT FROM '7da70c59a416abd7358f5a0b665c2720' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_producao_departamentos_v1'; END IF;
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_producao_mutacao_v2(uuid, uuid, text, jsonb)'))) IS DISTINCT FROM 'a51344330d3f9c7f70c67c0f4a702517' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_producao_mutacao_v2'; END IF;
END $guard$;

CREATE TABLE bigmais_exp.producao_grupos_separacao_v1 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 loja_id text NOT NULL REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT,
 departamento text NOT NULL CHECK(char_length(btrim(departamento)) BETWEEN 1 AND 120),
 nome text NOT NULL CHECK(char_length(btrim(nome)) BETWEEN 1 AND 80 AND lower(btrim(nome)) NOT IN ('geral','designação anterior')),
 ativo boolean NOT NULL DEFAULT true,
 revisao bigint NOT NULL DEFAULT 1 CHECK(revisao>0),
 atualizado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 atualizado_por uuid NOT NULL REFERENCES auth.users(id),
 UNIQUE(loja_id,departamento,nome),
 UNIQUE(id,loja_id,departamento)
);
CREATE TABLE bigmais_exp.producao_grupos_produtos_v1 (
 grupo_id uuid NOT NULL,
 loja_id text NOT NULL,
 departamento text NOT NULL,
 sku text NOT NULL CHECK(char_length(btrim(sku)) BETWEEN 1 AND 32 AND sku=btrim(sku)),
 PRIMARY KEY(loja_id,departamento,sku),
 FOREIGN KEY(grupo_id,loja_id,departamento) REFERENCES bigmais_exp.producao_grupos_separacao_v1(id,loja_id,departamento) ON DELETE RESTRICT
);
CREATE INDEX producao_grupos_produtos_grupo_v1_idx ON bigmais_exp.producao_grupos_produtos_v1(grupo_id);
CREATE TABLE bigmais_exp.producao_grupos_historico_v1 (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 grupo_id uuid NOT NULL REFERENCES bigmais_exp.producao_grupos_separacao_v1(id) ON DELETE RESTRICT,
 autor uuid NOT NULL REFERENCES auth.users(id),
 ocorrido_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 antes jsonb,
 depois jsonb NOT NULL
);
CREATE TABLE bigmais_exp.producao_designacoes_grupos_v1 (
 designacao_id bigint PRIMARY KEY REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT,
 grupo jsonb NOT NULL CHECK(jsonb_typeof(grupo)='object' AND grupo ? 'chave' AND grupo ? 'nome' AND grupo ? 'revisao')
);
ALTER TABLE bigmais_exp.producao_grupos_separacao_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE bigmais_exp.producao_grupos_produtos_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE bigmais_exp.producao_grupos_historico_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE bigmais_exp.producao_designacoes_grupos_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bigmais_exp.producao_grupos_separacao_v1,bigmais_exp.producao_grupos_produtos_v1,bigmais_exp.producao_grupos_historico_v1,bigmais_exp.producao_designacoes_grupos_v1 FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON SEQUENCE bigmais_exp.producao_grupos_historico_v1_id_seq FROM PUBLIC,anon,authenticated,service_role;
-- Regra pura de classificação. Designações existentes nunca consultam as regras atuais.
CREATE FUNCTION bigmais_exp.producao_grupo_item_v1(p_loja text,p_depto text,p_sku text,p_designacao bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN p_designacao IS NOT NULL THEN coalesce(
 (SELECT d.grupo FROM bigmais_exp.producao_designacoes_grupos_v1 d WHERE d.designacao_id=p_designacao),
 jsonb_build_object('chave','anterior','nome','Designação anterior','revisao','0'))
 ELSE coalesce((SELECT jsonb_build_object('chave',g.id::text,'nome',g.nome,'revisao',g.revisao::text)
 FROM bigmais_exp.producao_grupos_produtos_v1 i JOIN bigmais_exp.producao_grupos_separacao_v1 g ON g.id=i.grupo_id
 WHERE i.loja_id=p_loja AND i.departamento=p_depto AND i.sku=p_sku AND g.ativo),
 jsonb_build_object('chave','geral','nome','Geral','revisao','0')) END
$$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_grupo_item_v1(text,text,text,bigint) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION bigmais_exp.producao_validar_grupo_designacao_v1(p_itens bigint[],p_chave uuid,p_grupo text,p_revisao text)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE v jsonb; n bigint;
BEGIN
 -- A mutação já detém o lock compartilhado com importação/configuração.
 SELECT d.grupo INTO v FROM bigmais_exp.producao_designacoes x LEFT JOIN bigmais_exp.producao_designacoes_grupos_v1 d ON d.designacao_id=x.id WHERE x.chave_requisicao=p_chave;
 IF FOUND THEN
  IF v IS NOT NULL AND (coalesce(p_grupo,'geral') IS DISTINCT FROM v->>'chave' OR coalesce(p_revisao,'0') IS DISTINCT FROM v->>'revisao') THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Grupo da designação divergente'; END IF;
  RETURN;
 END IF;
 SELECT count(DISTINCT g),min(g::text)::jsonb INTO n,v FROM (
 SELECT bigmais_exp.producao_grupo_item_v1(p.loja_id,i.departamento,i.sku,NULL) g FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE i.id=ANY(p_itens)) x;
 IF n<>1 OR coalesce(p_grupo,'geral') IS DISTINCT FROM v->>'chave' OR coalesce(p_revisao,'0') IS DISTINCT FROM v->>'revisao' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Grupos de separação alterados ou misturados. Atualize a lista'; END IF;
END $$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_validar_grupo_designacao_v1(bigint[],uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION bigmais_exp.producao_fixar_grupo_designacao_v1()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE v jsonb; anterior jsonb;
BEGIN
 -- Proteção inclusive para os caminhos antigos de designação e complemento.
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT bigmais_exp.producao_grupo_item_v1(p.loja_id,i.departamento,i.sku,NEW.complemento_de) INTO STRICT v
 FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk WHERE i.id=NEW.item_id;
 INSERT INTO bigmais_exp.producao_designacoes_grupos_v1(designacao_id,grupo) VALUES(NEW.designacao_id,v) ON CONFLICT(designacao_id) DO NOTHING;
 SELECT grupo INTO STRICT anterior FROM bigmais_exp.producao_designacoes_grupos_v1 WHERE designacao_id=NEW.designacao_id;
 IF anterior IS DISTINCT FROM v THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Uma designação deve conter um único grupo de separação'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_fixar_grupo_designacao_v1() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER producao_fixar_grupo_designacao_v1 AFTER INSERT ON bigmais_exp.producao_designacao_itens FOR EACH ROW EXECUTE FUNCTION bigmais_exp.producao_fixar_grupo_designacao_v1();
-- Configuração inicial exclusiva do administrador global, sem criar permissões por loja.
CREATE FUNCTION bigmais_exp.producao_grupos_admin_v1() RETURNS uuid
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); s uuid;
BEGIN
 IF u IS NULL OR coalesce(auth.jwt()->>'session_id','') !~ '^[0-9a-fA-F-]{36}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso não autorizado'; END IF;
 s:=(auth.jwt()->>'session_id')::uuid;
 PERFORM bigmais_exp.producao_autorizar_escrita_v2(u,s,'designar');
 IF NOT bigmais_exp.raiz54(u) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Configuração exclusiva do administrador'; END IF;
 RETURN u;
END $$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_grupos_admin_v1() FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.bigmais_exp_producao_grupos_v1(p_operacao text,p_dados jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET statement_timeout='30s' AS $$
DECLARE u uuid; g bigmais_exp.producao_grupos_separacao_v1%ROWTYPE; antigo jsonb; novo jsonb; v_id uuid; v_loja text; v_dep text; v_nome text; v_skus text[]; v_ativo boolean; v_rev bigint;
BEGIN
 u:=bigmais_exp.producao_grupos_admin_v1();
 IF p_operacao IS NULL OR p_operacao NOT IN ('listar','salvar') OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>150000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Requisição inválida'; END IF;
 IF p_operacao='salvar' THEN
  IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25000',MESSAGE='Use READ COMMITTED'; END IF;
  IF NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Configuração indisponível no modo fictício'; END IF;
  IF (p_dados-ARRAY['id','loja','departamento','nome','ativo','revisao','skus'])<>'{}' OR jsonb_typeof(p_dados->'skus') IS DISTINCT FROM 'array' OR jsonb_array_length(p_dados->'skus')>3000 OR jsonb_typeof(p_dados->'ativo') IS DISTINCT FROM 'boolean' OR coalesce(p_dados->>'revisao','') !~ '^[0-9]{1,18}$' OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_dados->'skus') x WHERE jsonb_typeof(x)<>'string' OR length(btrim(x#>>'{}')) NOT BETWEEN 1 AND 32 OR x#>>'{}'<>btrim(x#>>'{}')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Grupo inválido'; END IF;
  v_id:=nullif(p_dados->>'id','')::uuid; v_loja:=p_dados->>'loja'; v_dep:=btrim(p_dados->>'departamento'); v_nome:=btrim(p_dados->>'nome'); v_ativo:=(p_dados->>'ativo')::boolean; v_rev:=(p_dados->>'revisao')::bigint;
  SELECT coalesce(array_agg(x#>>'{}' ORDER BY x#>>'{}'),ARRAY[]::text[]) INTO v_skus FROM jsonb_array_elements(p_dados->'skus') x;
  IF v_loja IS NULL OR v_dep IS NULL OR v_nome IS NULL OR length(v_dep) NOT BETWEEN 1 AND 120 OR length(v_nome) NOT BETWEEN 1 AND 80 OR cardinality(v_skus)<>(SELECT count(DISTINCT x) FROM unnest(v_skus) x) OR NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE l.id=v_loja) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Grupo inválido'; END IF;
  PERFORM pg_advisory_xact_lock(6192026,2);
  IF v_id IS NOT NULL THEN
   SELECT * INTO g FROM bigmais_exp.producao_grupos_separacao_v1 WHERE id=v_id FOR UPDATE;
   IF NOT FOUND OR g.revisao<>v_rev OR g.loja_id<>v_loja OR g.departamento<>v_dep THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Grupo alterado; atualize a configuração'; END IF;
   antigo:=to_jsonb(g)||jsonb_build_object('skus',(SELECT coalesce(jsonb_agg(sku ORDER BY sku),'[]') FROM bigmais_exp.producao_grupos_produtos_v1 WHERE grupo_id=v_id));
  ELSIF v_rev<>0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Revisão inválida'; END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_grupos_produtos_v1 x WHERE x.loja_id=v_loja AND x.departamento=v_dep AND x.sku=ANY(v_skus) AND x.grupo_id IS DISTINCT FROM v_id) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Produto já vinculado a outro grupo da loja/departamento'; END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_grupos_separacao_v1 x WHERE x.loja_id=v_loja AND x.departamento=v_dep AND lower(x.nome)=lower(v_nome) AND x.id IS DISTINCT FROM v_id) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Nome de grupo já utilizado'; END IF;
  IF v_id IS NULL THEN
   INSERT INTO bigmais_exp.producao_grupos_separacao_v1(loja_id,departamento,nome,ativo,atualizado_por) VALUES(v_loja,v_dep,v_nome,v_ativo,u) RETURNING * INTO g;
   v_id:=g.id;
  ELSE
   UPDATE bigmais_exp.producao_grupos_separacao_v1 SET nome=v_nome,ativo=v_ativo,revisao=revisao+1,atualizado_em=clock_timestamp(),atualizado_por=u WHERE id=v_id RETURNING * INTO g;
   DELETE FROM bigmais_exp.producao_grupos_produtos_v1 WHERE grupo_id=v_id;
  END IF;
  INSERT INTO bigmais_exp.producao_grupos_produtos_v1(grupo_id,loja_id,departamento,sku) SELECT v_id,v_loja,v_dep,x FROM unnest(v_skus) x;
  novo:=to_jsonb(g)||jsonb_build_object('skus',to_jsonb(v_skus));
  INSERT INTO bigmais_exp.producao_grupos_historico_v1(grupo_id,autor,antes,depois) VALUES(v_id,u,antigo,novo);
 END IF;
 RETURN jsonb_build_object('modo','GRUPOS_SEPARACAO','grupos',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',gg.id::text,'loja',gg.loja_id,'departamento',gg.departamento,'nome',gg.nome,'ativo',gg.ativo,'revisao',gg.revisao::text,'skus',(SELECT coalesce(jsonb_agg(sku ORDER BY sku),'[]') FROM bigmais_exp.producao_grupos_produtos_v1 WHERE grupo_id=gg.id)) ORDER BY gg.loja_id,gg.departamento,gg.nome),'[]') FROM bigmais_exp.producao_grupos_separacao_v1 gg),'lojas',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'nome','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero),'[]') FROM bigmais_exp.lojas l));
END $$;
REVOKE ALL ON FUNCTION public.bigmais_exp_producao_grupos_v1(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_producao_grupos_v1(text,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_consulta_v2(p_auth_id uuid, p_session_id uuid, p_area text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '55s'
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE; v_result jsonb; v_rev bigint; v_acao text; v_raiz boolean; v_lojas text[];
BEGIN
 v_acao:=CASE p_area WHEN 'departamentos' THEN 'consultar_separacao_producao' WHEN 'designacoes' THEN 'consultar_designacoes_producao' WHEN 'mapas' THEN 'emitir_mapas_producao' WHEN 'relatorio' THEN 'consultar_relatorios_producao' ELSE NULL END;
 SELECT a.* INTO v_acesso FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions s ON s.user_id=a.auth_id
 WHERE a.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>now()) AND a.ativo;
 IF NOT FOUND OR v_acao IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada'; END IF;
 v_raiz:=v_acesso.perfil='admin' AND v_acesso.tipo_acesso='admin' AND 'gerenciar_usuarios'=ANY(v_acesso.acoes);
 IF NOT v_raiz AND NOT (v_acesso.tipo_acesso='operacional' AND v_acesso.perfil IN ('atendimento','financeiro') AND NOT ('gerenciar_usuarios'=ANY(v_acesso.acoes)) AND v_acao=ANY(v_acesso.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada'; END IF;
 SELECT coalesce(array_agg(l.id),ARRAY[]::text[]) INTO v_lojas FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome);
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
  WITH base AS (
   SELECT i.id::text item_id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_prevista,p.status_origem,p.modalidade,CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END rota,p.turno,
   i.sku,i.ean,i.descricao,i.departamento,bigmais_exp.producao_grupo_item_v1(p.loja_id,i.departamento,i.sku,di.designacao_id) grupo_separacao,i.unidade,i.qtd_original,i.qtd_origem,i.item_incluido,i.item_ajustado,i.item_cortado,i.observacao,
   di.designacao_id::text designacao_id,d.separador_auth_id::text separador_id,a.nome separador,di.quantidade quantidade_designada,di.unidade unidade_designada,di.iniciado_em,di.concluido_em,di.quantidade_separada,di.motivo_divergencia,di.sugestao_sku,di.sugestao_ean,di.sugestao_descricao,d.finalizado_em,d.iniciado_coletor_em,di.revisao_execucao,(di.concluido_por=d.separador_auth_id) concluido_pelo_separador,
   di.origem_superada,di.complemento_de::text complemento_de,di.saldo_anterior,di.alvo_origem,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) saldo_separado_acumulado,md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) revisao_conferencia,
   di.retirado_acumulado,di.alvo_conferido,di.revisao_conferida,di.historico_retiradas,jsonb_array_length(di.historico_conciliacoes) conciliacoes_fisicas,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 'LIBERAR' WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN 'CONFERIR' ELSE NULL END acao_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN greatest(0,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))-(CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)) WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 0 ELSE NULL END quantidade_retirar,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL OR di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END) ELSE NULL END alvo_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0
   AND i.qtd_origem>coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade) AND i.qtd_origem>(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))
   AND di.sugestao_sku IS NULL AND (i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade')
   AND a.ativo IS TRUE AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
   THEN i.qtd_origem-(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) ELSE NULL END quantidade_complementar,
   CASE WHEN di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND di.revisao_conferida=md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) AND di.revisao_origem=md5((to_jsonb(i)-'atualizado_em')::text) THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND di.alvo_conferido IS NOT NULL AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)<>di.alvo_conferido THEN 'REVISAR'
   WHEN di.item_id IS NOT NULL AND (di.revisao_origem<>md5((to_jsonb(i)-'atualizado_em')::text) OR (d.finalizado_em IS NULL AND (a.ativo IS NOT TRUE OR NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) OR d.loja_id<>p.loja_id OR d.departamento IS DISTINCT FROM i.departamento OR d.rota_retirada IS DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END OR (p.status_origem NOT IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND NOT (di.concluido_em IS NOT NULL AND p.status_origem IN ('EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA','ENTREGUE'))) OR p.arquivo_id IS NOT NULL) THEN 'REVISAR'
   WHEN di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.iniciado_em IS NOT NULL THEN 'EM_SEPARACAO'
   WHEN di.item_id IS NOT NULL THEN 'DESIGNADO'
   WHEN p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.qtd_origem>0 AND i.item_cortado IS NOT TRUE AND i.departamento IS NOT NULL AND btrim(i.departamento)<>'' AND (p.modalidade='RETIRADA' OR nullif(btrim(p.rota),'') IS NOT NULL) THEN 'PENDENTE'
   ELSE 'NAO_ELEGIVEL' END situacao_separacao
   FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.lojas l ON l.id=p.loja_id JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
   LEFT JOIN bigmais_exp.producao_designacao_itens di ON di.item_id=i.id AND di.ativo LEFT JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id
   WHERE p.arquivo_id IS NULL AND (NOT bigmais_exp.producao_piloto_real_ativo() OR p.data_prevista BETWEEN (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 AND (now() AT TIME ZONE 'America/Sao_Paulo')::date + 1) AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
   AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))
  AND bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
  AND (d.id IS NULL OR d.loja_id=p.loja_id)
  )
  SELECT jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'revisao',v_rev::text,
    'itens',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.loja_id,b.departamento,b.rota,b.pedido_id,b.sku),'[]') FROM base b),
    'colaboradores',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',a.nome,'lojas',(SELECT coalesce(jsonb_agg(l.id ORDER BY l.id),'[]') FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.ativo AND a.nome IS NOT NULL),
    'habilitacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',coalesce(a.nome,'Cadastro indisponível'),'lojas',(SELECT coalesce(jsonb_agg('Loja '||l.numero||' - '||l.nome ORDER BY l.numero),'[]') FROM bigmais_exp.lojas l WHERE l.id=ANY(a.lojas_adicionais)),'elegivel',a.elegivel,'habilitado',a.habilitado,'ativo',a.ativo) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.elegivel OR a.habilitado),
    'designacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',d.id::text,'loja_id',d.loja_id,'departamento',d.departamento,'rota',d.rota_retirada,'separador',a.nome,'situacao',d.situacao,'criado_em',d.criado_em,'itens',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id AND (di.ativo OR d.situacao='CANCELADA')),'retiradas',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id AND jsonb_array_length(di.historico_retiradas)>0)) ORDER BY d.id DESC),'[]') FROM bigmais_exp.producao_designacoes d LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id JOIN bigmais_exp.lojas ld ON ld.id=d.loja_id WHERE (NOT bigmais_exp.producao_piloto_real_ativo() OR bigmais_exp.producao_designacao_piloto_v1(d.id)) AND bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||ld.numero||' - '||ld.nome)))

 INTO v_result;
 -- Projeção por área. A resposta antiga integral permanece na RPC v1 para o administrador.
 -- Não expor histórico de outros usuários, IDs de habilitação nem chaves de requisição a leitores.
 v_result:=jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'area',p_area,'revisao',v_rev::text,
 'itens',(SELECT coalesce(jsonb_agg(
 CASE WHEN p_area='mapas' THEN (SELECT jsonb_object_agg(k.key,k.value) FROM jsonb_each(j) k WHERE k.key=ANY(ARRAY['item_id','loja_id','loja','pedido_id','data_prevista','status_origem','modalidade','rota','turno','sku','ean','descricao','departamento','grupo_separacao','unidade','qtd_origem','item_cortado','observacao','separador','separador_id','situacao_separacao','origem_superada','complemento_de','quantidade_designada']))
 ELSE j-ARRAY['historico_retiradas','revisao_conferida']
 - CASE WHEN p_area='designacoes' AND (v_raiz OR ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']::text[] <@ v_acesso.acoes) THEN ARRAY[]::text[] ELSE ARRAY['quantidade_complementar'] END
 - CASE WHEN p_area='designacoes' AND (v_raiz OR ARRAY['consultar_designacoes_producao','conferir_retiradas_producao']::text[] <@ v_acesso.acoes) THEN ARRAY[]::text[] ELSE ARRAY['acao_retirada','quantidade_retirar','alvo_retirada'] END
 - CASE WHEN p_area='designacoes' AND (v_raiz OR ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']::text[] <@ v_acesso.acoes OR ARRAY['consultar_designacoes_producao','conferir_retiradas_producao']::text[] <@ v_acesso.acoes) THEN ARRAY[]::text[] ELSE ARRAY['revisao_conferencia'] END END ORDER BY ord),'[]')
 FROM jsonb_array_elements(v_result->'itens') WITH ORDINALITY e(j,ord)
 WHERE j->>'loja_id'=ANY(v_lojas)
 AND (p_area<>'mapas' OR j->>'situacao_separacao' IN ('PENDENTE','DESIGNADO','EM_SEPARACAO'))
 AND (p_area NOT IN ('designacoes','relatorio') OR j->>'designacao_id' IS NOT NULL)),
 'designacoes',CASE WHEN p_area='designacoes' THEN v_result->'designacoes' ELSE '[]'::jsonb END,
 'colaboradores',CASE WHEN p_area='departamentos' AND (v_raiz OR ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']::text[] <@ v_acesso.acoes) THEN
 (SELECT coalesce(jsonb_agg(jsonb_build_object('id',j->>'id','nome',j->>'nome','lojas',(SELECT coalesce(jsonb_agg(x),'[]') FROM jsonb_array_elements_text(j->'lojas') x WHERE x=ANY(v_lojas)))),'[]') FROM jsonb_array_elements(v_result->'colaboradores') j WHERE EXISTS(SELECT 1 FROM jsonb_array_elements_text(j->'lojas') x WHERE x=ANY(v_lojas))) ELSE '[]'::jsonb END,
 'habilitacoes','[]'::jsonb);
 RETURN v_result;
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_departamentos_v1(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '55s'
AS $function$
DECLARE v_rev bigint;v_result jsonb;v_ids bigint[];v_chave uuid;v_sep uuid;v_id bigint;v_d bigmais_exp.producao_designacoes%ROWTYPE;v_item jsonb;v_q numeric;v_motivo text;v_item_id bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions s ON s.user_id=a.auth_id WHERE a.auth_id=p_auth_id AND s.id=p_session_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso não autorizado';END IF;
 IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;
 IF bigmais_exp.producao_piloto_real_ativo() AND p_operacao IN ('designar','cancelar','complementar','conferir_retirada') THEN RETURN public.bigmais_exp_producao_mutacao_v2(p_auth_id,p_session_id,p_operacao,p_dados);END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 IF p_operacao='habilitar_separador' THEN
  IF (p_dados-ARRAY['auth_id','habilitado'])<>'{}' OR coalesce(p_dados->>'auth_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR jsonb_typeof(p_dados->'habilitado') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Habilitação inválida';END IF;
  v_sep:=(p_dados->>'auth_id')::uuid;
  IF NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.auth_id=v_sep AND (CASE WHEN (p_dados->>'habilitado')::boolean THEN a.elegivel ELSE a.habilitado END)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Colaborador indisponível para esta alteração';END IF;
  INSERT INTO bigmais_exp.producao_habilitacoes_separador_v1(auth_id,habilitado,alterado_por,alterado_em,historico)
  VALUES(v_sep,(p_dados->>'habilitado')::boolean,p_auth_id,clock_timestamp(),jsonb_build_array(jsonb_build_object('por',p_auth_id,'em',clock_timestamp(),'habilitado',(p_dados->>'habilitado')::boolean)))
  ON CONFLICT(auth_id) DO UPDATE SET habilitado=excluded.habilitado,alterado_por=excluded.alterado_por,alterado_em=excluded.alterado_em,historico=bigmais_exp.producao_habilitacoes_separador_v1.historico||excluded.historico
  WHERE bigmais_exp.producao_habilitacoes_separador_v1.habilitado IS DISTINCT FROM excluded.habilitado;
  RETURN jsonb_build_object('modo','HABILITACAO','homologacao',true,'auth_id',v_sep::text,'habilitado',(p_dados->>'habilitado')::boolean);
 ELSIF p_operacao='listar' THEN
  IF p_dados<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos inesperados';END IF;
  WITH base AS (
   SELECT i.id::text item_id,p.loja_id,'Loja '||l.numero||' - '||l.nome loja,p.pedido_id,p.pedido_erp,p.data_prevista,p.status_origem,p.modalidade,CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END rota,p.turno,
   i.sku,i.ean,i.descricao,i.departamento,bigmais_exp.producao_grupo_item_v1(p.loja_id,i.departamento,i.sku,di.designacao_id) grupo_separacao,i.unidade,i.qtd_original,i.qtd_origem,i.item_incluido,i.item_ajustado,i.item_cortado,i.observacao,
   di.designacao_id::text designacao_id,d.separador_auth_id::text separador_id,a.nome separador,di.quantidade quantidade_designada,di.unidade unidade_designada,di.iniciado_em,di.concluido_em,di.quantidade_separada,di.motivo_divergencia,di.sugestao_sku,di.sugestao_ean,di.sugestao_descricao,d.finalizado_em,d.iniciado_coletor_em,di.revisao_execucao,(di.concluido_por=d.separador_auth_id) concluido_pelo_separador,
   di.origem_superada,di.complemento_de::text complemento_de,di.saldo_anterior,di.alvo_origem,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) saldo_separado_acumulado,md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) revisao_conferencia,
   di.retirado_acumulado,di.alvo_conferido,di.revisao_conferida,di.historico_retiradas,jsonb_array_length(di.historico_conciliacoes) conciliacoes_fisicas,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 'LIBERAR' WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN 'CONFERIR' ELSE NULL END acao_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN greatest(0,(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))-(CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)) WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN 0 ELSE NULL END quantidade_retirar,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL OR di.item_id IS NOT NULL AND NOT di.origem_superada AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND ((p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.qtd_origem<coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade))) AND di.sugestao_sku IS NULL AND ((CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)=0 OR i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade') AND (p.status_origem='CANCELADO' OR (p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (i.item_cortado IS TRUE OR i.qtd_origem<=0))) AND d.iniciado_coletor_em IS NULL AND d.finalizado_em IS NULL AND di.iniciado_em IS NULL AND di.concluido_em IS NULL AND di.complemento_de IS NULL AND d.situacao='RASCUNHO' THEN (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END) ELSE NULL END alvo_retirada,
   CASE WHEN di.item_id IS NOT NULL AND NOT di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND d.loja_id=p.loja_id AND d.departamento=i.departamento AND di.unidade=i.unidade AND d.rota_retirada IS NOT DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.item_cortado IS NOT TRUE AND i.qtd_origem>0
   AND i.qtd_origem>coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade) AND i.qtd_origem>(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0))
   AND di.sugestao_sku IS NULL AND (i.unidade='UN' OR coalesce(i.observacao,'') !~* '^[[:space:]]*[0-9]+[[:space:]]+unidade')
   AND a.ativo IS TRUE AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
   THEN i.qtd_origem-(coalesce(di.saldo_anterior,0)+coalesce(di.quantidade_separada,0)-coalesce(di.retirado_acumulado,0)) ELSE NULL END quantidade_complementar,
   CASE WHEN di.origem_superada AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND d.finalizado_em IS NOT NULL AND di.concluido_em IS NOT NULL AND di.revisao_conferida=md5(jsonb_build_array(to_jsonb(i)-ARRAY['atualizado_em','preco_venda','valor_original','valor_origem','desconto'],p.status_origem,p.loja_id,p.rota,p.modalidade,p.data_prevista)::text) AND di.revisao_origem=md5((to_jsonb(i)-'atualizado_em')::text) THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.item_id IS NOT NULL AND di.alvo_conferido IS NOT NULL AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND (CASE WHEN p.status_origem='CANCELADO' OR i.item_cortado IS TRUE OR i.qtd_origem<=0 THEN 0::numeric ELSE i.qtd_origem END)<>di.alvo_conferido THEN 'REVISAR'
   WHEN di.item_id IS NOT NULL AND (di.revisao_origem<>md5((to_jsonb(i)-'atualizado_em')::text) OR (d.finalizado_em IS NULL AND (a.ativo IS NOT TRUE OR NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) OR d.loja_id<>p.loja_id OR d.departamento IS DISTINCT FROM i.departamento OR d.rota_retirada IS DISTINCT FROM CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END OR (p.status_origem NOT IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND NOT (di.concluido_em IS NOT NULL AND p.status_origem IN ('EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA','ENTREGUE'))) OR p.arquivo_id IS NOT NULL) THEN 'REVISAR'
   WHEN di.concluido_em IS NOT NULL THEN CASE WHEN (di.quantidade_separada=di.quantidade OR (di.unidade='KG' AND di.quantidade_separada>di.quantidade)) THEN 'SEPARADO' ELSE 'DIVERGENCIA' END
   WHEN di.iniciado_em IS NOT NULL THEN 'EM_SEPARACAO'
   WHEN di.item_id IS NOT NULL THEN 'DESIGNADO'
   WHEN p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND i.qtd_origem>0 AND i.item_cortado IS NOT TRUE AND i.departamento IS NOT NULL AND btrim(i.departamento)<>'' AND (p.modalidade='RETIRADA' OR nullif(btrim(p.rota),'') IS NOT NULL) THEN 'PENDENTE'
   ELSE 'NAO_ELEGIVEL' END situacao_separacao
   FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.lojas l ON l.id=p.loja_id JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
   LEFT JOIN bigmais_exp.producao_designacao_itens di ON di.item_id=i.id AND di.ativo LEFT JOIN bigmais_exp.producao_designacoes d ON d.id=di.designacao_id LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id
   WHERE p.arquivo_id IS NULL AND (NOT bigmais_exp.producao_piloto_real_ativo() OR p.data_prevista BETWEEN (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1 AND (now() AT TIME ZONE 'America/Sao_Paulo')::date + 1) AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
   AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))) OR (p.pedido_id BETWEEN '999999990001' AND '999999990096' AND length(p.pedido_id)=12 AND p.loja_id IN ('loja-9-5181','loja-8-3408') AND imp.hash_completo='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1' AND imp.hash_rotas='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2' AND imp.resumo->>'origem'='MASSA_FICTICIA_DEV_V1'))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))
  )
  SELECT jsonb_build_object('modo','DEPARTAMENTOS','homologacao',true,'revisao',v_rev::text,
    'itens',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.loja_id,b.departamento,b.rota,b.pedido_id,b.sku),'[]') FROM base b),
    'colaboradores',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',a.nome,'lojas',(SELECT coalesce(jsonb_agg(l.id ORDER BY l.id),'[]') FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.ativo AND a.nome IS NOT NULL),
    'habilitacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',coalesce(a.nome,'Cadastro indisponível'),'lojas',(SELECT coalesce(jsonb_agg('Loja '||l.numero||' - '||l.nome ORDER BY l.numero),'[]') FROM bigmais_exp.lojas l WHERE l.id=ANY(a.lojas_adicionais)),'elegivel',a.elegivel,'habilitado',a.habilitado,'ativo',a.ativo) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.elegivel OR a.habilitado),
    'designacoes',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',d.id::text,'loja_id',d.loja_id,'departamento',d.departamento,'rota',d.rota_retirada,'separador',a.nome,'situacao',d.situacao,'criado_em',d.criado_em,'itens',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id AND (di.ativo OR d.situacao='CANCELADA')),'retiradas',(SELECT count(*) FROM bigmais_exp.producao_designacao_itens di WHERE di.designacao_id=d.id AND jsonb_array_length(di.historico_retiradas)>0)) ORDER BY d.id DESC),'[]') FROM bigmais_exp.producao_designacoes d LEFT JOIN bigmais_exp.producao_identidades_separacao_v1 a ON a.auth_id=d.separador_auth_id WHERE NOT bigmais_exp.producao_piloto_real_ativo() OR bigmais_exp.producao_designacao_piloto_v1(d.id)))
  INTO v_result;
  IF bigmais_exp.producao_piloto_real_ativo() THEN
    v_result := v_result || jsonb_build_object('diagnostico',(WITH pedidos_diag AS MATERIALIZED (
 SELECT p.id,p.loja_id,p.data_prevista,p.status_origem,p.modalidade,p.rota,p.ultima_importacao_id,imp.concluido_em
 FROM bigmais_exp.pedidos p JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id AND imp.status='CONCLUIDA'
 JOIN bigmais_exp.lojas l ON l.id=p.loja_id
 JOIN bigmais_exp.acessos_auth_exp aa ON aa.auth_id=p_auth_id AND aa.ativo
 WHERE p.arquivo_id IS NULL AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)
 AND bigmais_exp.loja_no_escopo_exp(aa.perfil,aa.loja_id,aa.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)
), janela AS MATERIALIZED (
 SELECT * FROM pedidos_diag WHERE data_prevista BETWEEN (now() AT TIME ZONE 'America/Sao_Paulo')::date-1 AND (now() AT TIME ZONE 'America/Sao_Paulo')::date+1
), elegiveis AS MATERIALIZED (
 SELECT * FROM janela WHERE status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO')
)
SELECT jsonb_build_object(
 'ultima_importacao',(SELECT jsonb_build_object('lote',ultima_importacao_id::text,'concluido_em',concluido_em) FROM pedidos_diag ORDER BY ultima_importacao_id DESC LIMIT 1),
 'janela_pedidos',(SELECT count(*) FROM janela),
 'janela_itens',(SELECT count(*) FROM janela p JOIN bigmais_exp.pedidos_itens i ON i.pedido_pk=p.id),
 'anteriores',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.loja_id,t.status),'[]'::jsonb) FROM (SELECT loja_id,status_origem status,count(*) pedidos,min(data_prevista) mais_antigo FROM pedidos_diag WHERE data_prevista<(now() AT TIME ZONE 'America/Sao_Paulo')::date-1 AND status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO','EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA') GROUP BY loja_id,status_origem) t),
 'sem_rota',(SELECT count(*) FROM elegiveis WHERE modalidade='ENTREGA' AND nullif(btrim(rota),'') IS NULL),
 'sem_previsao',(SELECT count(*) FROM pedidos_diag WHERE data_prevista IS NULL AND status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO','AGUARDANDO LIBERACAO','EM FATURAMENTO','PRONTO PARA ENTREGA','DISPONIVEL PARA RETIRADA')),
 'itens_sem_departamento',(SELECT count(*) FROM elegiveis p JOIN bigmais_exp.pedidos_itens i ON i.pedido_pk=p.id WHERE i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND nullif(btrim(i.departamento),'') IS NULL),
 'itens_sem_catalogo',(SELECT count(*) FROM elegiveis p JOIN bigmais_exp.pedidos_itens i ON i.pedido_pk=p.id WHERE i.item_cortado IS NOT TRUE AND i.qtd_origem>0 AND i.produto_id IS NULL),
 'itens_un_fracionaria',(SELECT count(*) FROM elegiveis p JOIN bigmais_exp.pedidos_itens i ON i.pedido_pk=p.id WHERE i.item_cortado IS NOT TRUE AND i.unidade='UN' AND i.qtd_origem<>trunc(i.qtd_origem))
)));
    -- Estatísticas agregadas de operações permitidas; nunca devolver texto SQL.
    BEGIN
      v_result := jsonb_set(v_result, '{diagnostico,monitoramento_servidor}',
        (WITH medidas AS (
          SELECT substring(s.query FROM '(bigmais_exp_producao_(?:departamentos_v1|consulta_v2|coletor_v1|homologar_v2|painel_v2|mutacao_v2|historico_v2))') operacao,
            s.calls,s.total_exec_time,s.max_exec_time
          FROM extensions.pg_stat_statements s
          WHERE s.dbid=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database())
            AND s.userid=(SELECT oid FROM pg_catalog.pg_roles WHERE rolname='service_role')
            AND s.toplevel AND s.query ILIKE '%bigmais_exp_producao_%'
        ), agrupado AS (
          SELECT operacao,sum(calls) chamadas,
            round((sum(total_exec_time)/nullif(sum(calls),0))::numeric,2) media_ms,
            round(max(max_exec_time)::numeric,2) max_ms
          FROM medidas WHERE operacao IS NOT NULL AND calls>0 GROUP BY operacao
        )
        SELECT jsonb_build_object('desde',(SELECT stats_reset FROM extensions.pg_stat_statements_info),
          'operacoes',(SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.operacao),'[]'::jsonb) FROM agrupado a))),
        true);
    EXCEPTION WHEN undefined_table OR undefined_column OR insufficient_privilege THEN
      -- A indisponibilidade do diagnóstico não impede separar pedidos.
      NULL;
    END;
    v_result := jsonb_set(v_result,'{diagnostico,coletores}',
     (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.ultima_comunicacao DESC),'[]'::jsonb)
      FROM (SELECT * FROM (
       SELECT DISTINCT ON (equipamento) equipamento::text,revisao,pendentes,ultima_comunicacao,ultima_falha
       FROM bigmais_exp.producao_coletores_monitor_v1
       WHERE ultima_comunicacao >= clock_timestamp()-interval '24 hours'
       ORDER BY equipamento,ultima_comunicacao DESC
      ) u ORDER BY ultima_comunicacao DESC LIMIT 100) t),true);
  END IF;
  RETURN v_result;
 ELSIF p_operacao='designar' THEN
  IF (p_dados-ARRAY['revisao','chave','separador','loja','rota','departamento','itens'])<>'{}' OR jsonb_typeof(p_dados->'itens') IS DISTINCT FROM 'array' OR jsonb_array_length(p_dados->'itens') NOT BETWEEN 1 AND 1000 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_dados->'itens') x WHERE jsonb_typeof(x)<>'string' OR x#>>'{}' !~ '^[1-9][0-9]{0,17}$') THEN RAISE EXCEPTION 'Seleção inválida';END IF;
  v_chave:=(p_dados->>'chave')::uuid;v_sep:=(p_dados->>'separador')::uuid;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=v_chave) THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  SELECT array_agg((x#>>'{}')::bigint) INTO v_ids FROM jsonb_array_elements(p_dados->'itens') x;
  RETURN bigmais_exp.producao_designar_rascunho_v1(p_auth_id,p_session_id,v_sep,p_dados->>'loja',p_dados->>'rota',p_dados->>'departamento',v_ids,v_chave)||jsonb_build_object('modo','DESIGNACAO','homologacao',true);
 ELSIF p_operacao='conferir_retirada' THEN
  IF (p_dados-ARRAY['designacao_id','item_id','revisao','conferencia','chave','quantidade','motivo'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'conferencia','') !~ '^[a-f0-9]{32}$' OR coalesce(p_dados->>'chave','') !~ '^[a-fA-F0-9-]{36}$' OR jsonb_typeof(p_dados->'quantidade') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'Conferência inválida';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;v_item_id:=(p_dados->>'item_id')::bigint;v_chave:=(p_dados->>'chave')::uuid;v_q:=(p_dados->>'quantidade')::numeric;v_motivo:=btrim(p_dados->>'motivo');
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di CROSS JOIN LATERAL jsonb_array_elements(di.historico_retiradas) h WHERE di.designacao_id=v_id AND di.item_id=v_item_id AND h->>'chave'=v_chave::text AND h->>'por'=p_auth_id::text AND h->>'conferencia'=p_dados->>'conferencia' AND (h->>'retirada')::numeric=v_q AND h->>'motivo'=v_motivo) THEN
   RETURN jsonb_build_object('modo','RETIRADA','homologacao',true,'id',v_id::text,'reenvio',true);
  END IF;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  v_result:=public.bigmais_exp_producao_departamentos_v1(p_auth_id,p_session_id,'listar','{}');
  SELECT x INTO v_item FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'item_id'=v_item_id::text;
  IF v_item IS NULL OR v_item->>'situacao_separacao'<>'REVISAR' OR v_item->>'revisao_conferencia' IS DISTINCT FROM p_dados->>'conferencia' OR v_item->>'acao_retirada' IS NULL THEN RAISE EXCEPTION 'Item indisponível para conferência';END IF;
  IF v_q>(v_item->>'saldo_separado_acumulado')::numeric OR (v_item->>'unidade_designada'='UN' AND (v_q<>trunc(v_q) OR v_q<>(v_item->>'quantidade_retirar')::numeric)) OR ((v_item->>'alvo_retirada')::numeric=0 AND v_q<>(v_item->>'saldo_separado_acumulado')::numeric) OR ((v_item->>'quantidade_retirar')::numeric=0 AND v_q<>0) THEN RAISE EXCEPTION 'Confira a quantidade retirada';END IF;
  -- As baixas originais nunca são editadas. O movimento físico é registrado separadamente.
  UPDATE bigmais_exp.producao_designacao_itens di SET
   retirado_acumulado=di.retirado_acumulado+v_q,alvo_conferido=(v_item->>'alvo_retirada')::numeric,revisao_conferida=p_dados->>'conferencia',
   revisao_origem=md5((to_jsonb(i)-'atualizado_em')::text),
   ativo=CASE WHEN v_item->>'acao_retirada'='LIBERAR' THEN false ELSE di.ativo END,
   historico_retiradas=di.historico_retiradas||jsonb_build_array(jsonb_build_object('chave',v_chave,'por',p_auth_id,'em',clock_timestamp(),'conferencia',p_dados->>'conferencia','acao',v_item->>'acao_retirada','motivo',v_motivo,'anterior',coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade),'atual',(v_item->>'alvo_retirada')::numeric,'retirada',v_q,'saldo_antes',(v_item->>'saldo_separado_acumulado')::numeric,'saldo_depois',(v_item->>'saldo_separado_acumulado')::numeric-v_q))
   FROM bigmais_exp.pedidos_itens i WHERE di.designacao_id=v_id AND di.item_id=v_item_id AND di.ativo AND NOT di.origem_superada AND i.id=di.item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conferência não registrada';END IF;
  IF v_item->>'acao_retirada'='LIBERAR' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND ativo) THEN UPDATE bigmais_exp.producao_designacoes SET situacao='CANCELADA' WHERE id=v_id AND iniciado_coletor_em IS NULL AND finalizado_em IS NULL;END IF;
  RETURN jsonb_build_object('modo','RETIRADA','homologacao',true,'id',v_id::text,'retirada',v_q,'reenvio',false);
 ELSIF p_operacao='complementar' THEN
  IF (p_dados-ARRAY['designacao_id','item_id','revisao','conferencia','chave'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'conferencia','') !~ '^[a-f0-9]{32}$' OR coalesce(p_dados->>'chave','') !~ '^[a-fA-F0-9-]{36}$' THEN RAISE EXCEPTION 'Revisão inválida';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;v_item_id:=(p_dados->>'item_id')::bigint;v_chave:=(p_dados->>'chave')::uuid;
  SELECT * INTO v_d FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=v_chave;
  IF FOUND THEN
   IF v_d.criado_por<>p_auth_id OR NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_d.id AND item_id=v_item_id AND complemento_de=v_id) THEN RAISE EXCEPTION 'Chave em conflito';END IF;
   RETURN jsonb_build_object('modo','COMPLEMENTO','homologacao',true,'id',v_d.id::text,'reenvio',true);
  END IF;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  v_result:=public.bigmais_exp_producao_departamentos_v1(p_auth_id,p_session_id,'listar','{}');
  SELECT x INTO v_item FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'item_id'=v_item_id::text;
  IF v_item IS NULL OR v_item->>'situacao_separacao'<>'REVISAR' OR v_item->>'revisao_conferencia' IS DISTINCT FROM p_dados->>'conferencia' OR v_item->>'quantidade_complementar' IS NULL THEN RAISE EXCEPTION 'Item indisponível para complemento. Atualize a consulta';END IF;
  v_q:=(v_item->>'quantidade_complementar')::numeric;
  IF v_q<=0 THEN RAISE EXCEPTION 'Saldo inválido';END IF;
  UPDATE bigmais_exp.producao_designacao_itens SET origem_superada=true WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND NOT origem_superada AND concluido_em IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Revisão já tratada';END IF;
  INSERT INTO bigmais_exp.producao_designacoes(chave_requisicao,separador_auth_id,criado_por,loja_id,rota_retirada,departamento)
  SELECT v_chave,separador_auth_id,p_auth_id,loja_id,rota_retirada,departamento FROM bigmais_exp.producao_designacoes WHERE id=v_id AND finalizado_em IS NOT NULL AND situacao='RASCUNHO'
  RETURNING id INTO v_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Designação anterior não finalizada';END IF;
  INSERT INTO bigmais_exp.producao_designacao_itens(designacao_id,item_id,quantidade,unidade,revisao_origem,complemento_de,saldo_anterior,alvo_origem)
  SELECT v_id,i.id,v_q,i.unidade,md5((to_jsonb(i)-'atualizado_em')::text),(p_dados->>'designacao_id')::bigint,(v_item->>'saldo_separado_acumulado')::numeric,i.qtd_origem FROM bigmais_exp.pedidos_itens i WHERE i.id=v_item_id;
  RETURN jsonb_build_object('modo','COMPLEMENTO','homologacao',true,'id',v_id::text,'quantidade',v_q,'reenvio',false);
 ELSIF p_operacao IN ('iniciar','concluir') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='A execução deve ser realizada exclusivamente pelo coletor';
 ELSIF p_operacao='cancelar' THEN
  IF (p_dados-ARRAY['id'])<>'{}' OR coalesce(p_dados->>'id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Designação inválida';END IF;
  v_id:=(p_dados->>'id')::bigint;
  SELECT * INTO v_d FROM bigmais_exp.producao_designacoes WHERE id=v_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Designação indisponível';END IF;
  IF v_d.situacao='RASCUNHO' THEN
   IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND complemento_de IS NOT NULL) THEN RAISE EXCEPTION 'Complemento exige revisão específica; não pode ser cancelado por esta operação';END IF;
   IF v_d.iniciado_coletor_em IS NOT NULL OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND iniciado_em IS NOT NULL) THEN RAISE EXCEPTION 'Designação com execução iniciada não pode ser cancelada';END IF;
   UPDATE bigmais_exp.producao_designacao_itens SET ativo=false WHERE designacao_id=v_id AND ativo;
   UPDATE bigmais_exp.producao_designacoes SET situacao='CANCELADA' WHERE id=v_id;
  END IF;
  RETURN jsonb_build_object('modo','CANCELAMENTO','homologacao',true,'id',v_id::text,'situacao','CANCELADA');
 ELSE RAISE EXCEPTION 'Operação inválida';END IF;
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_producao_mutacao_v2(p_auth_id uuid, p_session_id uuid, p_operacao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;v_rev bigint;v_result jsonb;v_ids bigint[];v_chave uuid;v_sep uuid;v_id bigint;v_d bigmais_exp.producao_designacoes%ROWTYPE;v_item jsonb;v_q numeric;v_motivo text;v_item_id bigint;
BEGIN
 v_acesso:=bigmais_exp.producao_autorizar_escrita_v2(p_auth_id,p_session_id,p_operacao);
 IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT coalesce(max(id),0) INTO v_rev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 IF p_operacao='designar' THEN
  IF (p_dados-ARRAY['revisao','chave','separador','loja','rota','departamento','itens','grupo','revisao_grupo'])<>'{}' OR jsonb_typeof(p_dados->'itens') IS DISTINCT FROM 'array' OR jsonb_array_length(p_dados->'itens') NOT BETWEEN 1 AND 1000 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_dados->'itens') x WHERE jsonb_typeof(x)<>'string' OR x#>>'{}' !~ '^[1-9][0-9]{0,17}$') THEN RAISE EXCEPTION 'Seleção inválida';END IF;
  v_chave:=(p_dados->>'chave')::uuid;v_sep:=(p_dados->>'separador')::uuid;
  SELECT array_agg((x#>>'{}')::bigint) INTO v_ids FROM jsonb_array_elements(p_dados->'itens') x;
  PERFORM bigmais_exp.producao_exigir_itens_v2(v_acesso,v_ids,p_dados->>'loja');
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=v_chave) THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  PERFORM bigmais_exp.producao_validar_grupo_designacao_v1(v_ids,v_chave,p_dados->>'grupo',p_dados->>'revisao_grupo');
  RETURN bigmais_exp.producao_designar_rascunho_v2(p_auth_id,p_session_id,v_sep,p_dados->>'loja',p_dados->>'rota',p_dados->>'departamento',v_ids,v_chave)||jsonb_build_object('modo','DESIGNACAO','homologacao',true);
 ELSIF p_operacao='conferir_retirada' THEN
  IF (p_dados-ARRAY['designacao_id','item_id','revisao','conferencia','chave','quantidade','motivo'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'conferencia','') !~ '^[a-f0-9]{32}$' OR coalesce(p_dados->>'chave','') !~ '^[a-fA-F0-9-]{36}$' OR jsonb_typeof(p_dados->'quantidade') IS DISTINCT FROM 'string' OR coalesce(p_dados->>'quantidade','') !~ '^[0-9]{1,11}([.][0-9]{1,3})?$' OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'Conferência inválida';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;v_item_id:=(p_dados->>'item_id')::bigint;v_chave:=(p_dados->>'chave')::uuid;v_q:=(p_dados->>'quantidade')::numeric;v_motivo:=btrim(p_dados->>'motivo');
  PERFORM bigmais_exp.producao_exigir_designacao_v2(v_acesso,v_id,v_item_id);
  IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di CROSS JOIN LATERAL jsonb_array_elements(di.historico_retiradas) h WHERE di.designacao_id=v_id AND di.item_id=v_item_id AND h->>'chave'=v_chave::text AND h->>'por'=p_auth_id::text AND h->>'conferencia'=p_dados->>'conferencia' AND (h->>'retirada')::numeric=v_q AND h->>'motivo'=v_motivo) THEN
   RETURN jsonb_build_object('modo','RETIRADA','homologacao',true,'id',v_id::text,'reenvio',true);
  END IF;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  v_result:=bigmais_exp.producao_itens_internos_v2(v_acesso);
  SELECT x INTO v_item FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'item_id'=v_item_id::text;
  IF v_item IS NULL OR v_item->>'situacao_separacao'<>'REVISAR' OR v_item->>'revisao_conferencia' IS DISTINCT FROM p_dados->>'conferencia' OR v_item->>'acao_retirada' IS NULL THEN RAISE EXCEPTION 'Item indisponível para conferência';END IF;
  IF v_q>(v_item->>'saldo_separado_acumulado')::numeric OR (v_item->>'unidade_designada'='UN' AND (v_q<>trunc(v_q) OR v_q<>(v_item->>'quantidade_retirar')::numeric)) OR ((v_item->>'alvo_retirada')::numeric=0 AND v_q<>(v_item->>'saldo_separado_acumulado')::numeric) OR ((v_item->>'quantidade_retirar')::numeric=0 AND v_q<>0) THEN RAISE EXCEPTION 'Confira a quantidade retirada';END IF;
  -- As baixas originais nunca são editadas. O movimento físico é registrado separadamente.
  UPDATE bigmais_exp.producao_designacao_itens di SET
   retirado_acumulado=di.retirado_acumulado+v_q,alvo_conferido=(v_item->>'alvo_retirada')::numeric,revisao_conferida=p_dados->>'conferencia',
   revisao_origem=md5((to_jsonb(i)-'atualizado_em')::text),
   ativo=CASE WHEN v_item->>'acao_retirada'='LIBERAR' THEN false ELSE di.ativo END,
   historico_retiradas=di.historico_retiradas||jsonb_build_array(jsonb_build_object('chave',v_chave,'por',p_auth_id,'em',clock_timestamp(),'conferencia',p_dados->>'conferencia','acao',v_item->>'acao_retirada','motivo',v_motivo,'anterior',coalesce(di.alvo_conferido,di.alvo_origem,di.quantidade),'atual',(v_item->>'alvo_retirada')::numeric,'retirada',v_q,'saldo_antes',(v_item->>'saldo_separado_acumulado')::numeric,'saldo_depois',(v_item->>'saldo_separado_acumulado')::numeric-v_q))
   FROM bigmais_exp.pedidos_itens i WHERE di.designacao_id=v_id AND di.item_id=v_item_id AND di.ativo AND NOT di.origem_superada AND i.id=di.item_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conferência não registrada';END IF;
  IF v_item->>'acao_retirada'='LIBERAR' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND ativo) THEN UPDATE bigmais_exp.producao_designacoes SET situacao='CANCELADA' WHERE id=v_id AND iniciado_coletor_em IS NULL AND finalizado_em IS NULL;END IF;
  RETURN jsonb_build_object('modo','RETIRADA','homologacao',true,'id',v_id::text,'retirada',v_q,'reenvio',false);
 ELSIF p_operacao='complementar' THEN
  IF (p_dados-ARRAY['designacao_id','item_id','revisao','conferencia','chave'])<>'{}' OR coalesce(p_dados->>'designacao_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'item_id','') !~ '^[1-9][0-9]{0,17}$' OR coalesce(p_dados->>'conferencia','') !~ '^[a-f0-9]{32}$' OR coalesce(p_dados->>'chave','') !~ '^[a-fA-F0-9-]{36}$' THEN RAISE EXCEPTION 'Revisão inválida';END IF;
  v_id:=(p_dados->>'designacao_id')::bigint;v_item_id:=(p_dados->>'item_id')::bigint;v_chave:=(p_dados->>'chave')::uuid;
  PERFORM bigmais_exp.producao_exigir_designacao_v2(v_acesso,v_id,v_item_id);
  SELECT * INTO v_d FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=v_chave;
  IF FOUND THEN
   PERFORM bigmais_exp.producao_exigir_designacao_v2(v_acesso,v_d.id,v_item_id);
   IF v_d.criado_por<>p_auth_id OR NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_d.id AND item_id=v_item_id AND complemento_de=v_id) THEN RAISE EXCEPTION 'Chave em conflito';END IF;
   RETURN jsonb_build_object('modo','COMPLEMENTO','homologacao',true,'id',v_d.id::text,'reenvio',true);
  END IF;
  IF p_dados->>'revisao' IS DISTINCT FROM v_rev::text THEN RAISE EXCEPTION 'Importação alterada. Atualize a lista';END IF;
  v_result:=bigmais_exp.producao_itens_internos_v2(v_acesso);
  SELECT x INTO v_item FROM jsonb_array_elements(v_result->'itens') x WHERE x->>'designacao_id'=v_id::text AND x->>'item_id'=v_item_id::text;
  IF v_item IS NULL OR v_item->>'situacao_separacao'<>'REVISAR' OR v_item->>'revisao_conferencia' IS DISTINCT FROM p_dados->>'conferencia' OR v_item->>'quantidade_complementar' IS NULL THEN RAISE EXCEPTION 'Item indisponível para complemento. Atualize a consulta';END IF;
  v_q:=(v_item->>'quantidade_complementar')::numeric;
  IF v_q<=0 THEN RAISE EXCEPTION 'Saldo inválido';END IF;
  UPDATE bigmais_exp.producao_designacao_itens SET origem_superada=true WHERE designacao_id=v_id AND item_id=v_item_id AND ativo AND NOT origem_superada AND concluido_em IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Revisão já tratada';END IF;
  INSERT INTO bigmais_exp.producao_designacoes(chave_requisicao,separador_auth_id,criado_por,loja_id,rota_retirada,departamento)
  SELECT v_chave,separador_auth_id,p_auth_id,loja_id,rota_retirada,departamento FROM bigmais_exp.producao_designacoes WHERE id=v_id AND finalizado_em IS NOT NULL AND situacao='RASCUNHO'
  RETURNING id INTO v_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Designação anterior não finalizada';END IF;
  INSERT INTO bigmais_exp.producao_designacao_itens(designacao_id,item_id,quantidade,unidade,revisao_origem,complemento_de,saldo_anterior,alvo_origem)
  SELECT v_id,i.id,v_q,i.unidade,md5((to_jsonb(i)-'atualizado_em')::text),(p_dados->>'designacao_id')::bigint,(v_item->>'saldo_separado_acumulado')::numeric,i.qtd_origem FROM bigmais_exp.pedidos_itens i WHERE i.id=v_item_id;
  RETURN jsonb_build_object('modo','COMPLEMENTO','homologacao',true,'id',v_id::text,'quantidade',v_q,'reenvio',false);
 ELSIF p_operacao IN ('iniciar','concluir') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='A execução deve ser realizada exclusivamente pelo coletor';
 ELSIF p_operacao='cancelar' THEN
  IF (p_dados-ARRAY['id'])<>'{}' OR coalesce(p_dados->>'id','') !~ '^[1-9][0-9]{0,17}$' THEN RAISE EXCEPTION 'Designação inválida';END IF;
  v_id:=(p_dados->>'id')::bigint;
  PERFORM bigmais_exp.producao_exigir_designacao_v2(v_acesso,v_id);
  SELECT * INTO v_d FROM bigmais_exp.producao_designacoes WHERE id=v_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Designação indisponível';END IF;
  IF v_d.situacao='RASCUNHO' THEN
   IF EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND complemento_de IS NOT NULL) THEN RAISE EXCEPTION 'Complemento exige revisão específica; não pode ser cancelado por esta operação';END IF;
   IF v_d.iniciado_coletor_em IS NOT NULL OR EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_id AND iniciado_em IS NOT NULL) THEN RAISE EXCEPTION 'Designação com execução iniciada não pode ser cancelada';END IF;
   UPDATE bigmais_exp.producao_designacao_itens SET ativo=false WHERE designacao_id=v_id AND ativo;
   UPDATE bigmais_exp.producao_designacoes SET situacao='CANCELADA' WHERE id=v_id;
  END IF;
  RETURN jsonb_build_object('modo','CANCELAMENTO','homologacao',true,'id',v_id::text,'situacao','CANCELADA');
 ELSE RAISE EXCEPTION 'Operação inválida';END IF;
END $function$;
