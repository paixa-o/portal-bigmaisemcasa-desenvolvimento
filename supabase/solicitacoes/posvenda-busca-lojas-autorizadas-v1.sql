-- DEV: busca de pedidos nas lojas autorizadas e validação de loja real.
-- Validação de loja no servidor, inclusive no preenchimento manual.
CREATE OR REPLACE FUNCTION bigmais_exp.posvenda_validar_loja_pedido_v1(p_loja text,p_pedido text)
RETURNS void LANGUAGE plpgsql STABLE SET search_path='' AS $$
BEGIN
 IF EXISTS (
  SELECT 1 FROM bigmais_exp.pedidos p JOIN bigmais_exp.importacoes_pedidos i ON i.id=p.ultima_importacao_id
  WHERE (p.pedido_id=p_pedido OR p.pedido_erp=p_pedido) AND i.status='CONCLUIDA'
    AND bigmais_exp.producao_lote_piloto_v1(i.resumo,p.loja_id)
 ) AND NOT EXISTS (
  SELECT 1 FROM bigmais_exp.pedidos p JOIN bigmais_exp.importacoes_pedidos i ON i.id=p.ultima_importacao_id
  JOIN bigmais_exp.lojas l ON l.id=p.loja_id
  WHERE 'Loja '||l.numero||' - '||l.nome=p_loja AND (p.pedido_id=p_pedido OR p.pedido_erp=p_pedido)
    AND i.status='CONCLUIDA' AND bigmais_exp.producao_lote_piloto_v1(i.resumo,p.loja_id)
 ) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Pedido incompatível com a loja selecionada ou operação não autorizada';
 END IF;
END $$;
REVOKE ALL ON FUNCTION bigmais_exp.posvenda_validar_loja_pedido_v1(text,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.bigmais_exp_criar_dev_trc(p_chave uuid, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u text; nome text; t text; l text; pedido_n text; cli jsonb; ender jsonb; itens jsonb:='[]'; item jsonb; prod bigmais_exp.produtos%ROWTYPE; quant text; unidade_txt text; ident jsonb; j jsonb; resumo text; data_txt text; s bigmais_exp.solicitacoes%ROWTYPE; k text;
BEGIN
 SELECT a.usuario_id,v.nome INTO u,nome FROM bigmais_exp.acessos_auth_exp a JOIN bigmais_exp.usuarios v ON v.usuario_id=a.usuario_id WHERE a.auth_id=auth.uid() AND a.ativo;
 IF u IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operacao nao autorizada'; END IF;
 IF p_chave IS NULL OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR length(p_dados::text)>40000 OR (p_dados-ARRAY['tipo','loja','numeroPedido','cliente','motivo','observacao','compraInteira','entregueEmLoja','endereco','produtos','nfPedido','sequenciaCliente'])<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados de criacao invalidos'; END IF;
 t:=p_dados->>'tipo'; l:=p_dados->>'loja'; pedido_n:=p_dados->>'numeroPedido'; cli:=p_dados->'cliente';
 IF NOT bigmais_exp.pode_exp('consultar',l) OR NOT bigmais_exp.pode_exp('criar_dev_trc',l) OR NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas x WHERE 'Loja '||x.numero||' - '||x.nome=l) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Loja ou operacao nao autorizada'; END IF;
 IF t IS NULL OR t NOT IN ('DEV','TRC') OR jsonb_typeof(p_dados->'numeroPedido') IS DISTINCT FROM 'string' OR pedido_n !~ '^[0-9]{1,20}$'
 OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 500
 OR jsonb_typeof(p_dados->'observacao') IS DISTINCT FROM 'string' OR length(p_dados->>'observacao')>2000
 OR jsonb_typeof(p_dados->'compraInteira') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_dados->'entregueEmLoja') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(cli) IS DISTINCT FROM 'object' OR (cli-ARRAY['nome','cpf','telefone'])<>'{}'::jsonb
 OR jsonb_typeof(cli->'nome') IS DISTINCT FROM 'string' OR length(btrim(cli->>'nome')) NOT BETWEEN 1 AND 160
 OR jsonb_typeof(cli->'cpf') IS DISTINCT FROM 'string' OR cli->>'cpf' !~ '^([0-9]{11}|[0-9]{14})$'
 OR jsonb_typeof(cli->'telefone') IS DISTINCT FROM 'string' OR cli->>'telefone' !~ '^[0-9]{10,11}$'
 OR (p_dados ? 'nfPedido' AND jsonb_typeof(p_dados->'nfPedido') IS DISTINCT FROM 'string') OR (p_dados ? 'sequenciaCliente' AND jsonb_typeof(p_dados->'sequenciaCliente') IS DISTINCT FROM 'string')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campos de solicitacao invalidos'; END IF;
 j:=bigmais_exp.fiscal_dev_trc_exp(t,p_dados->>'nfPedido',p_dados->>'sequenciaCliente');
 -- Reenvio apos resposta incerta retorna a solicitacao existente, inclusive apos conversao.
 PERFORM pg_advisory_xact_lock(902014,1);
 SELECT * INTO s FROM bigmais_exp.solicitacoes x WHERE x.json_completo->>'criacaoUsuarioExp'=u AND x.json_completo->>'criacaoChaveExp'=p_chave::text;
 IF FOUND THEN
  IF s.json_completo->>'criacaoHashExp' IS DISTINCT FROM md5(p_dados::text) OR NOT bigmais_exp.pode_exp('consultar',s.loja) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Chave de criacao ja utilizada com outros dados'; END IF;
  RETURN jsonb_build_object('sucesso',true,'protocolo',s.protocolo,'id',s.id,'repetido',true);
 END IF;
 PERFORM bigmais_exp.posvenda_validar_loja_pedido_v1(l,pedido_n);
 ender:=p_dados->'endereco';
 IF p_dados->'entregueEmLoja'='true'::jsonb THEN
  ender:=jsonb_build_object('rua','ENTREGUE EM LOJA','cep','','numero','','bairro','','cidade','','estado','','complemento','');
 ELSE
  IF jsonb_typeof(ender) IS DISTINCT FROM 'object' OR (ender-ARRAY['rua','cep','numero','bairro','cidade','estado','complemento'])<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Endereco invalido'; END IF;
  FOREACH k IN ARRAY ARRAY['rua','cep','numero','bairro','cidade','estado','complemento'] LOOP
   IF jsonb_typeof(ender->k) IS DISTINCT FROM 'string' OR length(ender->>k) > (CASE WHEN k='complemento' THEN 500 ELSE 180 END) OR (k<>'complemento' AND btrim(ender->>k)='') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Endereco incompleto'; END IF;
  END LOOP;
 END IF;
 IF jsonb_typeof(p_dados->'produtos') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Produtos invalidos'; END IF;
 IF jsonb_array_length(p_dados->'produtos')>20 OR ((p_dados->'compraInteira'='true'::jsonb) IS DISTINCT FROM (jsonb_array_length(p_dados->'produtos')=0)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Quantidade de itens invalida'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_dados->'produtos') LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR (item-ARRAY['sku','quantidade'])<>'{}'::jsonb OR jsonb_typeof(item->'sku') IS DISTINCT FROM 'string' OR length(item->>'sku') NOT BETWEEN 1 AND 80 OR jsonb_typeof(item->'quantidade') IS DISTINCT FROM 'string' OR item->>'quantidade' !~ '^[0-9]{1,6}(,[0-9]{3})?$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Item invalido'; END IF;
  SELECT * INTO prod FROM bigmais_exp.produtos x WHERE x.sku=item->>'sku';
  IF NOT FOUND OR (SELECT count(*) FROM bigmais_exp.produtos x WHERE x.sku=item->>'sku')<>1 OR EXISTS(SELECT 1 FROM jsonb_array_elements(itens) z WHERE z->>'sku'=prod.sku) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SKU inexistente, ambiguo ou repetido'; END IF;
  quant:=item->>'quantidade'; unidade_txt:=CASE WHEN upper(prod.unidade) IN ('KG','PESO') THEN 'Kg' ELSE 'Un' END;
  IF replace(quant,',','.')::numeric<=0 OR (unidade_txt='Un' AND position(',' IN quant)>0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Quantidade invalida para a unidade'; END IF;
  itens:=itens||jsonb_build_array(jsonb_build_object('sku',prod.sku,'ean',prod.ean,'descricao',prod.descricao,'unidade',unidade_txt,'quantidade',quant));
 END LOOP;
 ident:=bigmais_exp.novo_protocolo_dev_trc_exp(t);
 data_txt:=to_char(clock_timestamp() AT TIME ZONE 'America/Sao_Paulo','DD/MM/YYYY "às" HH24:MI');
 j:=j||ident||jsonb_build_object('tipo',t,'status','Em andamento','loja',l,'solicitante',nome,'numeroPedido',pedido_n,'cliente',cli,'motivo',p_dados->>'motivo','observacao',p_dados->>'observacao','compraInteira',p_dados->'compraInteira','entregueEmLoja',p_dados->'entregueEmLoja','endereco',ender,'produtos',itens,'whatsappEnviado',false,'dataSolicitacao',data_txt,'criacaoUsuarioExp',u,'criacaoChaveExp',p_chave::text,'criacaoHashExp',md5(p_dados::text));
 IF jsonb_array_length(itens)=0 THEN resumo:='COMPRA INTEIRA (Pedido #'||pedido_n||')'; ELSE SELECT string_agg((z->>'quantidade')||' '||(z->>'unidade')||' x '||(z->>'descricao')||' (SKU: '||(z->>'sku')||')',' | ' ORDER BY ord) INTO resumo FROM jsonb_array_elements(itens) WITH ORDINALITY a(z,ord); END IF;
 INSERT INTO bigmais_exp.solicitacoes(id,protocolo,tipo,status,data_solicitacao,loja,solicitante,pedido,cliente,cpf,telefone,motivo,observacao_endereco,produtos_valores,json_completo)
 VALUES (ident->>'id',ident->>'protocolo',t,'Em andamento',data_txt,l,nome,'#'||pedido_n,cli->>'nome',cli->>'cpf',cli->>'telefone',j->>'motivo',j->>'observacao',resumo,j);
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES ('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),u,'criar_dev_trc',ident->>'protocolo','sucesso');
 RETURN ident||jsonb_build_object('sucesso',true,'repetido',false);
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_editar_dev_trc(p_protocolo text, p_revisao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u text; t text; pedido_n text; cli jsonb; ender jsonb; itens jsonb:='[]'; item jsonb; prod bigmais_exp.produtos%ROWTYPE; quant text; unidade_txt text; j jsonb; fiscal jsonb; resumo text; s bigmais_exp.solicitacoes%ROWTYPE; k text; v_anterior jsonb;
BEGIN
 SELECT a.usuario_id INTO u FROM bigmais_exp.acessos_auth_exp AS a WHERE a.auth_id=auth.uid() AND a.ativo;
 IF u IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operacao nao autorizada'; END IF;
 IF p_protocolo IS NULL OR length(p_protocolo)>100 OR p_revisao IS NULL OR p_revisao !~ '^[a-f0-9]{32}$'
 OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR length(p_dados::text)>40000
 OR (p_dados-ARRAY['numeroPedido','cliente','motivo','observacao','compraInteira','entregueEmLoja','endereco','produtos','nfPedido','sequenciaCliente'])<>'{}'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados de edicao invalidos'; END IF;
 SELECT * INTO s FROM bigmais_exp.solicitacoes AS x WHERE x.protocolo=p_protocolo AND x.tipo IN ('DEV','TRC') AND x.status='Em andamento'
 AND bigmais_exp.pode_exp('consultar',x.loja) AND bigmais_exp.pode_exp('editar_dev_trc',x.loja) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solicitacao indisponivel ou operacao nao autorizada'; END IF;
 IF md5(s.json_completo::text)<>p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Registro alterado. Recarregue antes de editar'; END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.solicitacoes AS e WHERE e.protocolo_devolucao=s.protocolo) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Existe estorno vinculado, inclusive historico'; END IF;
 t:=s.tipo; pedido_n:=p_dados->>'numeroPedido'; cli:=p_dados->'cliente';
 IF t IS NULL OR t NOT IN ('DEV','TRC') OR jsonb_typeof(p_dados->'numeroPedido') IS DISTINCT FROM 'string' OR pedido_n !~ '^[0-9]{1,20}$'
 OR jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 500
 OR jsonb_typeof(p_dados->'observacao') IS DISTINCT FROM 'string' OR length(p_dados->>'observacao')>2000
 OR jsonb_typeof(p_dados->'compraInteira') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_dados->'entregueEmLoja') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(cli) IS DISTINCT FROM 'object' OR (cli-ARRAY['nome','cpf','telefone'])<>'{}'::jsonb
 OR jsonb_typeof(cli->'nome') IS DISTINCT FROM 'string' OR length(btrim(cli->>'nome')) NOT BETWEEN 1 AND 160
 OR jsonb_typeof(cli->'cpf') IS DISTINCT FROM 'string' OR cli->>'cpf' !~ '^([0-9]{11}|[0-9]{14})$'
 OR jsonb_typeof(cli->'telefone') IS DISTINCT FROM 'string' OR cli->>'telefone' !~ '^[0-9]{10,11}$'
 OR (t='DEV' AND NOT (p_dados ?& ARRAY['nfPedido','sequenciaCliente']))
 OR (p_dados ? 'nfPedido' AND jsonb_typeof(p_dados->'nfPedido') IS DISTINCT FROM 'string') OR (p_dados ? 'sequenciaCliente' AND jsonb_typeof(p_dados->'sequenciaCliente') IS DISTINCT FROM 'string')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campos de solicitacao invalidos'; END IF;
 fiscal:=bigmais_exp.fiscal_dev_trc_exp(t,p_dados->>'nfPedido',p_dados->>'sequenciaCliente');
 ender:=p_dados->'endereco';
 IF p_dados->'entregueEmLoja'='true'::jsonb THEN
  ender:=jsonb_build_object('rua','ENTREGUE EM LOJA','cep','','numero','','bairro','','cidade','','estado','','complemento','');
 ELSE
  IF jsonb_typeof(ender) IS DISTINCT FROM 'object' OR (ender-ARRAY['rua','cep','numero','bairro','cidade','estado','complemento'])<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Endereco invalido'; END IF;
  FOREACH k IN ARRAY ARRAY['rua','cep','numero','bairro','cidade','estado','complemento'] LOOP
   IF jsonb_typeof(ender->k) IS DISTINCT FROM 'string' OR length(ender->>k) > (CASE WHEN k='complemento' THEN 500 ELSE 180 END) OR (k<>'complemento' AND btrim(ender->>k)='') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Endereco incompleto'; END IF;
  END LOOP;
 END IF;
 IF jsonb_typeof(p_dados->'produtos') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Produtos invalidos'; END IF;
 IF jsonb_array_length(p_dados->'produtos')>20 OR ((p_dados->'compraInteira'='true'::jsonb) IS DISTINCT FROM (jsonb_array_length(p_dados->'produtos')=0)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Quantidade de itens invalida'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_dados->'produtos') LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR (item-ARRAY['sku','quantidade'])<>'{}'::jsonb OR jsonb_typeof(item->'sku') IS DISTINCT FROM 'string' OR length(item->>'sku') NOT BETWEEN 1 AND 80 OR jsonb_typeof(item->'quantidade') IS DISTINCT FROM 'string' OR item->>'quantidade' !~ '^[0-9]{1,6}(,[0-9]{3})?$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Item invalido'; END IF;
  SELECT * INTO prod FROM bigmais_exp.produtos x WHERE x.sku=item->>'sku';
  IF NOT FOUND OR (SELECT count(*) FROM bigmais_exp.produtos x WHERE x.sku=item->>'sku')<>1 OR EXISTS(SELECT 1 FROM jsonb_array_elements(itens) z WHERE z->>'sku'=prod.sku) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SKU inexistente, ambiguo ou repetido'; END IF;
  quant:=item->>'quantidade'; unidade_txt:=CASE WHEN upper(prod.unidade) IN ('KG','PESO') THEN 'Kg' ELSE 'Un' END;
  IF replace(quant,',','.')::numeric<=0 OR (unidade_txt='Un' AND position(',' IN quant)>0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Quantidade invalida para a unidade'; END IF;
  itens:=itens||jsonb_build_array(jsonb_build_object('sku',prod.sku,'ean',prod.ean,'descricao',prod.descricao,'unidade',unidade_txt,'quantidade',quant));
 END LOOP;
 -- Mantem descricoes/EAN historicos quando a lista de itens nao foi alterada.
 SELECT coalesce(jsonb_agg(jsonb_build_object('sku',p.item->>'sku','quantidade',p.item->>'quantidade') ORDER BY p.ord),'[]'::jsonb) INTO v_anterior
 FROM jsonb_array_elements(s.json_completo->'produtos') WITH ORDINALITY AS p(item,ord);
 IF v_anterior=p_dados->'produtos' THEN itens:=s.json_completo->'produtos'; END IF;
 j:=(s.json_completo-ARRAY['nfPedido','sequenciaCliente'])||fiscal||jsonb_build_object('numeroPedido',pedido_n,'cliente',cli,'motivo',p_dados->>'motivo','observacao',p_dados->>'observacao','compraInteira',p_dados->'compraInteira','entregueEmLoja',p_dados->'entregueEmLoja','endereco',ender,'produtos',itens);
 IF j IS NOT DISTINCT FROM s.json_completo THEN
  RETURN jsonb_build_object('sucesso',true,'protocolo',s.protocolo,'revisao',p_revisao,'alterado',false);
 END IF;
 IF jsonb_array_length(itens)=0 THEN resumo:='COMPRA INTEIRA (Pedido #'||pedido_n||')'; ELSE SELECT string_agg((z->>'quantidade')||' '||(z->>'unidade')||' x '||(z->>'descricao')||' (SKU: '||(z->>'sku')||')',' | ' ORDER BY ord) INTO resumo FROM jsonb_array_elements(itens) WITH ORDINALITY a(z,ord); END IF;
 IF s.pedido IS DISTINCT FROM '#'||pedido_n AND s.pedido IS DISTINCT FROM pedido_n THEN
  PERFORM bigmais_exp.posvenda_validar_loja_pedido_v1(s.loja,pedido_n);
 END IF;
 UPDATE bigmais_exp.solicitacoes SET pedido='#'||pedido_n,cliente=cli->>'nome',cpf=cli->>'cpf',telefone=cli->>'telefone',motivo=j->>'motivo',observacao_endereco=j->>'observacao',produtos_valores=resumo,json_completo=j WHERE protocolo=s.protocolo;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 VALUES ('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),u,'editar_dev_trc',s.protocolo,'sucesso');
 RETURN jsonb_build_object('sucesso',true,'protocolo',s.protocolo,'revisao',md5(j::text),'alterado',true);
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_posvenda_buscar_pedido_v1(p_loja text, p_pedido text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '10s'
AS $function$
DECLARE v_loja text; v_result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (
  SELECT 1 FROM auth.sessions s
  WHERE s.user_id=auth.uid() AND s.id::text=auth.jwt()->>'session_id'
  AND (s.not_after IS NULL OR s.not_after>now())
 ) OR (p_loja IS NOT NULL AND (NOT bigmais_exp.pode_exp('consultar',p_loja) OR NOT bigmais_exp.pode_exp('criar_dev_trc',p_loja))) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta de pós-venda não autorizada';
 END IF;
 IF p_pedido IS NULL OR p_pedido !~ '^[0-9]{1,20}$' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Número de pedido inválido';
 END IF;
 SELECT l.id INTO v_loja FROM bigmais_exp.lojas l WHERE 'Loja '||l.numero||' - '||l.nome=p_loja;
 IF p_loja IS NOT NULL AND v_loja IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Loja não autorizada'; END IF;
 WITH base AS (
  SELECT p.id,p.pedido_id,p.pedido_erp,'Loja '||l.numero||' - '||l.nome AS loja,p.data_pedido,p.status_origem,CASE WHEN p.nota_fiscal ~ '^0+$' THEN NULL ELSE nullif(p.nota_fiscal,'') END nota_fiscal,
   coalesce(imp.concluido_em,imp.criado_em) importado_em,coalesce(nullif(c.dados->>'nome',''),d.nome_cliente) nome_cliente,c.dados cliente_posvenda
  FROM bigmais_exp.pedidos p
  JOIN bigmais_exp.lojas l ON l.id=p.loja_id
  JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
  LEFT JOIN bigmais_exp.pedidos_detalhes d ON d.pedido_pk=p.id
  LEFT JOIN bigmais_exp.pedidos_clientes_posvenda_v1 c ON c.pedido_pk=p.id AND c.importacao_id=p.ultima_importacao_id
  WHERE (p_loja IS NULL OR p.loja_id=v_loja) AND p.arquivo_id IS NULL
   AND bigmais_exp.pode_exp('consultar','Loja '||l.numero||' - '||l.nome)
   AND bigmais_exp.pode_exp('criar_dev_trc','Loja '||l.numero||' - '||l.nome)
   AND (p.pedido_id=p_pedido OR p.pedido_erp=p_pedido)
   AND imp.status='CONCLUIDA' AND bigmais_exp.producao_piloto_real_ativo()
   AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)
  ORDER BY p.data_pedido DESC NULLS LAST,p.id DESC LIMIT 11
 )
 SELECT jsonb_build_object('pedidos',coalesce(jsonb_agg(
  jsonb_build_object('id',b.id::text,'loja',b.loja,'pedido_id',b.pedido_id,'pedido_erp',b.pedido_erp,
   'data_pedido',b.data_pedido,'status_origem',b.status_origem,'nota_fiscal',b.nota_fiscal,
   'importado_em',b.importado_em,'nome_cliente',b.nome_cliente,'cliente_posvenda',b.cliente_posvenda,
   'itens_total',(SELECT count(*) FROM bigmais_exp.pedidos_itens i WHERE i.pedido_pk=b.id),
   'itens',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.id),'[]'::jsonb) FROM (
     SELECT i.id::text id,i.sku,i.ean,i.descricao,i.unidade,i.qtd_original,i.qtd_origem,i.item_cortado,
       (SELECT count(*)=1 FROM bigmais_exp.produtos c WHERE c.sku=i.sku) sku_catalogado
     FROM bigmais_exp.pedidos_itens i WHERE i.pedido_pk=b.id ORDER BY i.id LIMIT 500
   ) x),
   'ocorrencias',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.protocolo DESC),'[]'::jsonb) FROM (
     SELECT s.protocolo,s.tipo,s.status,s.data_solicitacao
     FROM bigmais_exp.solicitacoes s WHERE s.loja=b.loja AND s.pedido IN (b.pedido_id,'#'||b.pedido_id)
     ORDER BY s.protocolo DESC LIMIT 20
   ) x)
  ) ORDER BY b.data_pedido DESC NULLS LAST,b.id DESC),'[]'::jsonb)) INTO v_result FROM base b;
 RETURN v_result;
END;
$function$;
