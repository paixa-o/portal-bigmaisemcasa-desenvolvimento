-- Base interna de designações. Não expor ao coletor antes da homologação.
CREATE TABLE bigmais_exp.producao_designacoes (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 chave_requisicao uuid NOT NULL UNIQUE,
 separador_auth_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 criado_por uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 loja_id text NOT NULL REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT,
 rota_retirada text NOT NULL CHECK (length(btrim(rota_retirada)) BETWEEN 1 AND 120),
 departamento text NOT NULL CHECK (length(btrim(departamento)) BETWEEN 1 AND 120),
 criado_em timestamptz NOT NULL DEFAULT now(),
 situacao text NOT NULL DEFAULT 'RASCUNHO' CHECK (situacao IN ('RASCUNHO','CANCELADA')),
 UNIQUE(id,loja_id,departamento)
);
CREATE TABLE bigmais_exp.producao_designacao_itens (
 designacao_id bigint NOT NULL REFERENCES bigmais_exp.producao_designacoes(id) ON DELETE RESTRICT,
 item_id bigint NOT NULL REFERENCES bigmais_exp.pedidos_itens(id) ON DELETE RESTRICT,
 quantidade numeric(14,3) NOT NULL CHECK (quantidade>0),
 unidade text NOT NULL CHECK (unidade IN ('UN','KG')),
 revisao_origem text NOT NULL CHECK (revisao_origem ~ '^[0-9a-f]{32}$'),
 ativo boolean NOT NULL DEFAULT true,
 PRIMARY KEY(designacao_id,item_id)
);
CREATE UNIQUE INDEX producao_um_item_ativo_idx ON bigmais_exp.producao_designacao_itens(item_id) WHERE ativo;
ALTER TABLE bigmais_exp.producao_designacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE bigmais_exp.producao_designacao_itens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp.producao_designacoes,bigmais_exp.producao_designacao_itens FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON SEQUENCE bigmais_exp.producao_designacoes_id_seq FROM PUBLIC,anon,authenticated,service_role;

-- Provisório: só proprietário do banco; não é endpoint.
-- Uma designação por loja/rota/departamento; lista explícita de itens.
CREATE FUNCTION bigmais_exp.producao_designar_rascunho_v1(
 p_ator uuid,p_sessao uuid,p_separador uuid,p_loja text,p_rota text,p_departamento text,p_itens bigint[],p_chave uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO '' AS $fn$
DECLARE v_id bigint;v_exist bigmais_exp.producao_designacoes%ROWTYPE;v_n int;v_rotulo text;v_old bigint[];
BEGIN
 IF current_user<>'postgres' OR p_ator IS NULL OR p_sessao IS NULL OR p_separador IS NULL OR p_chave IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação não autorizada'; END IF;
 IF NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a JOIN auth.sessions s ON s.user_id=a.auth_id WHERE a.auth_id=p_ator AND s.id=p_sessao AND (s.not_after IS NULL OR s.not_after>now()) AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Designação não autorizada';END IF;
 IF p_loja IS NULL OR p_rota IS NULL OR p_departamento IS NULL OR length(btrim(p_rota)) NOT BETWEEN 1 AND 120 OR length(btrim(p_departamento)) NOT BETWEEN 1 AND 120 OR coalesce(cardinality(p_itens),0) NOT BETWEEN 1 AND 1000 OR array_position(p_itens,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(p_itens) x)<>cardinality(p_itens) THEN RAISE EXCEPTION 'Seleção inválida';END IF;
 SELECT 'Loja '||numero||' - '||nome INTO v_rotulo FROM bigmais_exp.lojas WHERE id=p_loja;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=p_separador AND a.ativo AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,v_rotulo)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Separador sem acesso à loja';END IF;
 -- Mesmo bloqueio da importação para não atribuir uma linha durante atualização.
 PERFORM pg_advisory_xact_lock(6192026,2);
 LOCK TABLE bigmais_exp.producao_designacoes,bigmais_exp.producao_designacao_itens IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO v_exist FROM bigmais_exp.producao_designacoes WHERE chave_requisicao=p_chave;
 IF FOUND THEN
  SELECT array_agg(item_id ORDER BY item_id) INTO v_old FROM bigmais_exp.producao_designacao_itens WHERE designacao_id=v_exist.id;
  IF v_exist.criado_por IS DISTINCT FROM p_ator OR v_exist.separador_auth_id IS DISTINCT FROM p_separador OR v_exist.loja_id IS DISTINCT FROM p_loja OR v_exist.rota_retirada IS DISTINCT FROM p_rota OR v_exist.departamento IS DISTINCT FROM p_departamento OR v_old IS DISTINCT FROM ARRAY(SELECT unnest(p_itens) ORDER BY 1) THEN RAISE EXCEPTION 'Chave de requisição em conflito';END IF;
  RETURN jsonb_build_object('id',v_exist.id::text,'itens',cardinality(v_old),'reenvio',true,'situacao',v_exist.situacao);
 END IF;
 SELECT count(*) INTO v_n FROM bigmais_exp.pedidos_itens i JOIN bigmais_exp.pedidos p ON p.id=i.pedido_pk JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
 WHERE i.id=ANY(p_itens) AND p.loja_id=p_loja AND i.departamento=p_departamento
 AND CASE WHEN p.modalidade='RETIRADA' THEN 'RETIRADA' ELSE p.rota END=p_rota
 AND p.status_origem IN ('PAGAMENTO AUTORIZADO','EM SEPARACAO') AND p.arquivo_id IS NULL
 AND i.qtd_origem>0 AND i.unidade IN ('UN','KG') AND i.item_cortado IS NOT TRUE
 AND imp.status='CONCLUIDA'
 AND ((p.pedido_id='999999999001' AND p.loja_id='loja-9-5181') OR (p.pedido_id='999999999002' AND p.loja_id='loja-8-3408'))
 AND ((imp.hash_completo='d5fa86eb0204d0640fb11400aa8b16bc73e17433b448444b1236da41ad87b0ed' AND imp.hash_rotas='6d261ec6b6a2ed296f1fa05843766e4b9fbc3e01774a6fb13a7cd55e53006cfb') OR (imp.hash_completo='9135af21047686c81032e3e56b3b212e30d9535d65d288fd2b1b121e4b99e001' AND imp.hash_rotas='59f1e61ad9ef62fc818c2f20b99fcd0807675d162413eef2ac9ee272484918b6'))
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.producao_designacao_itens di WHERE di.item_id=i.id AND di.ativo);
 IF v_n<>cardinality(p_itens) THEN RAISE EXCEPTION 'Itens indisponíveis, incompatíveis ou já designados';END IF;
 INSERT INTO bigmais_exp.producao_designacoes(chave_requisicao,separador_auth_id,criado_por,loja_id,rota_retirada,departamento) VALUES(p_chave,p_separador,p_ator,p_loja,p_rota,p_departamento) RETURNING id INTO v_id;
 INSERT INTO bigmais_exp.producao_designacao_itens(designacao_id,item_id,quantidade,unidade,revisao_origem)
 SELECT v_id,i.id,i.qtd_origem,i.unidade,md5((to_jsonb(i)-'atualizado_em')::text) FROM bigmais_exp.pedidos_itens i WHERE i.id=ANY(p_itens);
 GET DIAGNOSTICS v_n=ROW_COUNT;IF v_n<>cardinality(p_itens) THEN RAISE EXCEPTION 'Designação incompleta';END IF;
 RETURN jsonb_build_object('id',v_id::text,'itens',v_n,'reenvio',false,'situacao','RASCUNHO');
END $fn$;
REVOKE ALL ON FUNCTION bigmais_exp.producao_designar_rascunho_v1(uuid,uuid,uuid,text,text,text,bigint[],uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION bigmais_exp.producao_designar_rascunho_v1(uuid,uuid,uuid,text,text,text,bigint[],uuid) TO postgres;
