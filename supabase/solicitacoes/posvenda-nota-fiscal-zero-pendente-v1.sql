-- DEV: nota fiscal zero equivale a ausente; SEQ e histórico preservados.
CREATE OR REPLACE FUNCTION public.bigmais_exp_criar_estorno(p_protocolo text, p_revisao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_usuario text; v_nome text; v_dev bigmais_exp.solicitacoes%ROWTYPE;
 v_nf text; v_seq text; v_nfdev text; v_pag text; v_vp text; v_vd text; v_nao_pago boolean;
 v_motivo text; v_obs text; v_k text; v_ident jsonb; v_json jsonb; v_resumo text; v_data text;
BEGIN
 SELECT a.usuario_id,u.nome INTO v_usuario,v_nome FROM bigmais_exp.acessos_auth_exp AS a JOIN bigmais_exp.usuarios AS u ON u.usuario_id=a.usuario_id
 WHERE a.auth_id=auth.uid() AND a.ativo;
 IF v_usuario IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operacao nao autorizada'; END IF;
 IF p_protocolo IS NULL OR length(p_protocolo)>100 OR p_protocolo NOT LIKE 'DEV-%'
 OR p_revisao IS NULL OR p_revisao !~ '^[a-f0-9]{32}$'
 OR jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR length(p_dados::text)>10000
 OR (p_dados-ARRAY['nfPedido','sequenciaCliente','nfDevolucao','pedidoNaoPago','formaPagamento','valorPedido','valorDevolvido','motivo','observacao'])<>'{}'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados de estorno invalidos'; END IF;
 -- Lock na devolucao: checa revisao, permissao e duplicidade novamente na escrita.
 SELECT * INTO v_dev FROM bigmais_exp.solicitacoes AS d WHERE d.protocolo=p_protocolo AND d.tipo='DEV' AND d.status='Concluída'
 AND bigmais_exp.pode_exp('consultar',d.loja) AND bigmais_exp.pode_exp('criar_estorno',d.loja) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Devolucao indisponivel ou operacao nao autorizada'; END IF;
 IF md5(v_dev.json_completo::text)<>p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Devolucao alterada. Recarregue os dados'; END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.solicitacoes AS e WHERE e.tipo='EST' AND e.protocolo_devolucao=v_dev.protocolo AND e.status<>'Cancelada') THEN
 RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Ja existe estorno ativo para a devolucao'; END IF;
 -- Campos fiscais em texto, nunca convertidos em numeros.
 FOREACH v_k IN ARRAY ARRAY['nfPedido','sequenciaCliente','nfDevolucao'] LOOP
  IF p_dados ? v_k AND jsonb_typeof(p_dados->v_k) IS DISTINCT FROM 'string' THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campos fiscais devem ser texto'; END IF;
 END LOOP;
 v_nf:=CASE WHEN (v_dev.json_completo->>'nfPedido') ~ '^0+$' THEN NULL ELSE nullif((v_dev.json_completo->>'nfPedido'),'') END;
 v_seq:=nullif(v_dev.json_completo->>'sequenciaCliente','');
 IF (v_nf IS NOT NULL AND nullif(p_dados->>'nfPedido','') IS NOT NULL AND p_dados->>'nfPedido'<>v_nf)
 OR (v_seq IS NOT NULL AND nullif(p_dados->>'sequenciaCliente','') IS NOT NULL AND p_dados->>'sequenciaCliente'<>v_seq)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados fiscais divergem da devolucao'; END IF;
 v_nf:=coalesce(v_nf,p_dados->>'nfPedido'); v_seq:=coalesce(v_seq,p_dados->>'sequenciaCliente'); v_nfdev:=p_dados->>'nfDevolucao';
 IF v_nf IS NULL OR v_nf !~ '^[0-9]{1,12}$' OR v_seq IS NULL OR v_seq !~ '^[0-9]{1,12}$' OR v_nfdev IS NULL OR v_nfdev !~ '^[0-9]{1,12}$' OR v_nf ~ '^0+$' OR v_nfdev ~ '^0+$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='NF do pedido, NF da devolucao e SEQ sao obrigatorias'; END IF;
 IF jsonb_typeof(p_dados->'pedidoNaoPago') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(p_dados->'formaPagamento') IS DISTINCT FROM 'string'
 OR jsonb_typeof(p_dados->'valorPedido') IS DISTINCT FROM 'string'
 OR jsonb_typeof(p_dados->'valorDevolvido') IS DISTINCT FROM 'string'
 OR (p_dados ? 'motivo' AND (jsonb_typeof(p_dados->'motivo') IS DISTINCT FROM 'string' OR length(btrim(p_dados->>'motivo')) NOT BETWEEN 1 AND 500))
 OR (p_dados ? 'observacao' AND (jsonb_typeof(p_dados->'observacao') IS DISTINCT FROM 'string' OR length(p_dados->>'observacao')>2000))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campos financeiros invalidos'; END IF;
 v_nao_pago:=(p_dados->>'pedidoNaoPago')::boolean; v_pag:=p_dados->>'formaPagamento'; v_vp:=p_dados->>'valorPedido'; v_vd:=p_dados->>'valorDevolvido';
 IF v_nao_pago THEN
  IF v_pag<>'Não pago (Compra cancelada)' OR v_vp<>'R$ 0,00 (Não pago)' OR v_vd<>v_vp THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Pedido nao pago exige valores zerados e modalidade correspondente'; END IF;
 ELSE
  IF v_pag NOT IN ('Crédito','PIX','PicPay','POS (Alimentação/Refeição)')
  OR bigmais_exp.moeda_centavos_exp(v_vp) IS NULL OR bigmais_exp.moeda_centavos_exp(v_vd) IS NULL
  OR bigmais_exp.moeda_centavos_exp(v_vp) NOT BETWEEN 1 AND 99999999999
  OR bigmais_exp.moeda_centavos_exp(v_vd) NOT BETWEEN 1 AND bigmais_exp.moeda_centavos_exp(v_vp)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Valores ou forma de pagamento invalidos'; END IF;
 END IF;
 v_motivo:=coalesce(p_dados->>'motivo','Estorno de devolução'); v_obs:=coalesce(p_dados->>'observacao','');
 v_ident:=bigmais_exp.novo_protocolo_est_exp();
 v_data:=to_char(clock_timestamp() AT TIME ZONE 'America/Sao_Paulo','DD/MM/YYYY "às" HH24:MI');
 v_json:=v_ident||jsonb_build_object('tipo','EST','status','Em andamento','dataSolicitacao',v_data,'loja',v_dev.loja,'solicitante',v_nome,
 'numeroPedido',v_dev.json_completo->>'numeroPedido','cliente',v_dev.json_completo->'cliente','motivo',v_motivo,'observacao',v_obs,'whatsappEnviado',false,
 'protocoloDevolucao',v_dev.protocolo,'nfPedido',v_nf,'nfDevolucao',v_nfdev,'sequenciaCliente',v_seq,'pedidoNaoPago',v_nao_pago,'formaPagamento',v_pag,
 'valorPedido',v_vp,'valorDevolvido',v_vd,'valorEstorno',v_vd,'produtos','[]'::jsonb,
 'endereco',jsonb_build_object('rua','VINCULADO À DEVOLUÇÃO '||v_dev.protocolo,'cep','','numero','','bairro','','cidade','','estado','','complemento',''));
 v_resumo:=(CASE WHEN v_nao_pago THEN '[PEDIDO NÃO PAGO] ' ELSE '' END)||'Pedido: '||v_vp||' | Devolvido: '||v_vd||' | NF Ped: '||v_nf||' | NF Dev: '||v_nfdev||' | SEQ: '||v_seq||' | Pagto: '||v_pag;
 INSERT INTO bigmais_exp.solicitacoes(id,protocolo,tipo,status,whatsapp_enviado,data_solicitacao,loja,solicitante,pedido,cliente,cpf,telefone,motivo,observacao_endereco,produtos_valores,json_completo)
 VALUES (v_ident->>'id',v_ident->>'protocolo','EST','Em andamento',false,v_data,v_dev.loja,v_nome,v_dev.pedido,v_dev.cliente,v_dev.cpf,v_dev.telefone,v_motivo,v_obs,v_resumo,v_json);
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 VALUES ('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_usuario,'criar_estorno',v_ident->>'protocolo','sucesso');
 RETURN v_ident||jsonb_build_object('sucesso',true,'status','Em andamento','protocoloDevolucao',v_dev.protocolo);
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_editar_estorno_dev815(p_protocolo text, p_revisao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s bigmais_exp.solicitacoes%rowtype; d bigmais_exp.solicitacoes%rowtype; u text; k text; nf text; seq text; nd text; pg text; vp text; vd text; np boolean; mot text; obs text; j jsonb; resumo text; campos text[]:=array['nfPedido','sequenciaCliente','nfDevolucao','pedidoNaoPago','formaPagamento','valorPedido','valorDevolvido','valorEstorno','motivo','observacao'];
begin
select a.usuario_id into u from bigmais_exp.acessos_auth_exp a where a.auth_id=auth.uid() and a.ativo for share;
if u is null then raise exception using errcode='42501',message='Operacao nao autorizada';end if;
if p_protocolo is null or length(p_protocolo)>100 or p_revisao is null or p_revisao !~ '^[a-f0-9]{32}$' or jsonb_typeof(p_dados) is distinct from 'object' or length(p_dados::text)>10000 or (p_dados-(array_remove(campos,'valorEstorno')))<>'{}'::jsonb then raise exception using errcode='22023',message='Dados invalidos';end if;
select * into s from bigmais_exp.solicitacoes x where x.protocolo=p_protocolo and x.tipo='EST' and x.status in ('Em andamento','Aguardando Financeiro') and x.comprovante_drive_id is null and bigmais_exp.pode_exp('consultar',x.loja) and bigmais_exp.pode_exp('editar_dev_trc',x.loja) and bigmais_exp.pode_exp('criar_estorno',x.loja) for update;
if not found then raise exception using errcode='42501',message='Estorno indisponivel para edicao';end if;
if md5(s.json_completo::text) is distinct from p_revisao then raise exception using errcode='40001',message='Registro alterado. Reabra a edicao';end if;
foreach k in array (array_remove(array_remove(campos,'pedidoNaoPago'),'valorEstorno')) loop
if jsonb_typeof(p_dados->k) is distinct from 'string' then raise exception using errcode='22023',message='Campo invalido';end if;end loop;
nf:=p_dados->>'nfPedido';seq:=p_dados->>'sequenciaCliente';nd:=p_dados->>'nfDevolucao';
if nf !~ '^[0-9]{1,12}$' or seq !~ '^[0-9]{1,12}$' or nd !~ '^[0-9]{1,12}$' or nf ~ '^0+$' or nd ~ '^0+$' then raise exception using errcode='22023',message='NF e SEQ invalidas';end if;
select * into d from bigmais_exp.solicitacoes x where x.protocolo=s.protocolo_devolucao and x.tipo='DEV';
if ((CASE WHEN (d.json_completo->>'nfPedido') ~ '^0+$' THEN NULL ELSE nullif((d.json_completo->>'nfPedido'),'') END) is not null and nf<>d.json_completo->>'nfPedido') or (nullif(d.json_completo->>'sequenciaCliente','') is not null and seq<>d.json_completo->>'sequenciaCliente') then raise exception using errcode='22023',message='Dados fiscais herdados protegidos';end if;
if jsonb_typeof(p_dados->'pedidoNaoPago') is distinct from 'boolean' then raise exception using errcode='22023',message='Pagamento invalido';end if;
np:=(p_dados->>'pedidoNaoPago')::boolean;pg:=p_dados->>'formaPagamento';vp:=p_dados->>'valorPedido';vd:=p_dados->>'valorDevolvido';mot:=btrim(p_dados->>'motivo');obs:=p_dados->>'observacao';
if length(mot) not between 1 and 500 or length(obs)>2000 then raise exception using errcode='22023',message='Motivo ou observacao invalidos';end if;
if np then
if pg<>'Não pago (Compra cancelada)' or vp<>'R$ 0,00 (Não pago)' or vd<>vp then raise exception using errcode='22023',message='Pedido nao pago exige valores zerados';end if;
else
if pg not in ('Crédito','PIX','PicPay','POS (Alimentação/Refeição)') or bigmais_exp.moeda_centavos_exp(vp) is null or bigmais_exp.moeda_centavos_exp(vd) is null or bigmais_exp.moeda_centavos_exp(vp) not between 1 and 99999999999 or bigmais_exp.moeda_centavos_exp(vd) not between 1 and bigmais_exp.moeda_centavos_exp(vp) then raise exception using errcode='22023',message='Valores ou pagamento invalidos';end if;
end if;
j:=s.json_completo||p_dados||jsonb_build_object('motivo',mot,'valorEstorno',vd);
if j is distinct from s.json_completo then
resumo:=(case when np then '[PEDIDO NÃO PAGO] ' else '' end)||'Pedido: '||vp||' | Devolvido: '||vd||' | NF Ped: '||nf||' | NF Dev: '||nd||' | SEQ: '||seq||' | Pagto: '||pg;
update bigmais_exp.solicitacoes set json_completo=j,motivo=mot,observacao_endereco=obs,produtos_valores=resumo where protocolo=s.protocolo;
insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) values('exp-rpc-'||gen_random_uuid(),clock_timestamp(),u,'editar_estorno',s.protocolo,jsonb_build_object('status',s.status,'antes',(select jsonb_object_agg(key,value) from jsonb_each(s.json_completo) where key=any(campos)),'depois',p_dados||jsonb_build_object('valorEstorno',vd))::text);
end if;
return jsonb_build_object('sucesso',true,'protocolo',s.protocolo,'status',s.status,'revisao',md5(j::text),'alterado',j is distinct from s.json_completo);
end $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_editar_fiscal_devolucao(p_protocolo text, p_revisao text, p_nf text, p_seq text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_usuario text; s bigmais_exp.solicitacoes%ROWTYPE; j jsonb;
BEGIN
 SELECT a.usuario_id INTO v_usuario FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=auth.uid() AND a.ativo;
 IF v_usuario IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operacao nao autorizada'; END IF;
 IF p_protocolo IS NULL OR length(p_protocolo)>100 OR p_revisao IS NULL OR p_revisao !~ '^[a-f0-9]{32}$'
 OR (p_nf IS NOT NULL AND p_nf !~ '^([0-9]{1,12})?$') OR (p_seq IS NOT NULL AND p_seq !~ '^([0-9]{1,12})?$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Dados fiscais ou revisao invalidos'; END IF;
 SELECT * INTO s FROM bigmais_exp.solicitacoes x WHERE x.protocolo=p_protocolo AND x.tipo='DEV' AND x.status='Em andamento'
 AND bigmais_exp.pode_exp('consultar',x.loja) AND bigmais_exp.pode_exp('editar_dev_trc',x.loja) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Devolucao indisponivel ou operacao nao autorizada'; END IF;
 IF md5(s.json_completo::text)<>p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Registro alterado. Recarregue antes de editar'; END IF;
 j:=s.json_completo-'nfPedido'-'sequenciaCliente';
 IF coalesce(p_nf,'')<>'' AND p_nf !~ '^0+$' THEN j:=j||jsonb_build_object('nfPedido',p_nf); END IF;
 IF coalesce(p_seq,'')<>'' THEN j:=j||jsonb_build_object('sequenciaCliente',p_seq); END IF;
 IF j IS DISTINCT FROM s.json_completo THEN
  UPDATE bigmais_exp.solicitacoes SET json_completo=j WHERE protocolo=s.protocolo;
  INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
  VALUES ('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_usuario,'editar_fiscal_devolucao',s.protocolo,'sucesso');
 END IF;
 RETURN jsonb_build_object('sucesso',true,'protocolo',s.protocolo,'nfPedido',coalesce(j->>'nfPedido',''),'sequenciaCliente',coalesce(j->>'sequenciaCliente',''),'revisao',md5(j::text));
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_conversao(p_protocolo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE j jsonb;
BEGIN
 SELECT jsonb_build_object('protocolo',s.protocolo,'tipo',s.tipo,'nfPedido',coalesce(CASE WHEN (s.json_completo->>'nfPedido') ~ '^0+$' THEN NULL ELSE nullif((s.json_completo->>'nfPedido'),'') END,''),'sequenciaCliente',coalesce(s.json_completo->>'sequenciaCliente',''),'revisao',md5(s.json_completo::text)) INTO j FROM bigmais_exp.solicitacoes s WHERE s.protocolo=p_protocolo AND s.tipo IN ('DEV','TRC') AND s.status='Em andamento' AND bigmais_exp.pode_exp('editar_dev_trc',s.loja);
 IF j IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solicitacao indisponivel ou operacao nao autorizada'; END IF;
 RETURN j;
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_criacao_estorno(p_protocolo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE v_resultado jsonb;
BEGIN
 SELECT jsonb_build_object('protocoloDevolucao',d.protocolo,'loja',d.loja,'pedido',d.pedido,
 'nfPedido',coalesce(CASE WHEN (d.json_completo->>'nfPedido') ~ '^0+$' THEN NULL ELSE nullif((d.json_completo->>'nfPedido'),'') END,''),'sequenciaCliente',coalesce(d.json_completo->>'sequenciaCliente',''),
 'nfPendente',coalesce(CASE WHEN (d.json_completo->>'nfPedido') ~ '^0+$' THEN NULL ELSE nullif((d.json_completo->>'nfPedido'),'') END,'')='', 'seqPendente',coalesce(d.json_completo->>'sequenciaCliente','')='',
 'revisao',md5(d.json_completo::text)) INTO v_resultado
 FROM bigmais_exp.solicitacoes AS d
 WHERE d.protocolo=p_protocolo AND d.tipo='DEV' AND d.status='Concluída'
 AND bigmais_exp.pode_exp('consultar',d.loja) AND bigmais_exp.pode_exp('criar_estorno',d.loja)
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.solicitacoes AS e WHERE e.tipo='EST' AND e.protocolo_devolucao=d.protocolo AND e.status<>'Cancelada');
 IF v_resultado IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Devolucao indisponivel ou operacao nao autorizada'; END IF;
 RETURN v_resultado;
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_edicao_dev_trc(p_protocolo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE v_resultado jsonb;
BEGIN
 SELECT jsonb_build_object('protocolo',s.protocolo,'tipo',s.tipo,'loja',s.loja,'revisao',md5(s.json_completo::text),
  'dados',jsonb_build_object('numeroPedido',s.json_completo->>'numeroPedido','cliente',s.json_completo->'cliente',
   'motivo',s.json_completo->>'motivo','observacao',coalesce(s.json_completo->>'observacao',''),
   'compraInteira',s.json_completo->'compraInteira','entregueEmLoja',s.json_completo->'entregueEmLoja',
   'endereco',s.json_completo->'endereco','produtos',coalesce((SELECT jsonb_agg(jsonb_build_object('sku',p.item->>'sku','quantidade',p.item->>'quantidade','descricao',p.item->>'descricao','unidade',p.item->>'unidade') ORDER BY p.ord) FROM jsonb_array_elements(s.json_completo->'produtos') WITH ORDINALITY AS p(item,ord)),'[]'::jsonb))
   || CASE WHEN s.tipo='DEV' THEN jsonb_build_object('nfPedido',coalesce(CASE WHEN (s.json_completo->>'nfPedido') ~ '^0+$' THEN NULL ELSE nullif((s.json_completo->>'nfPedido'),'') END,''),'sequenciaCliente',coalesce(s.json_completo->>'sequenciaCliente','')) ELSE '{}'::jsonb END)
 INTO v_resultado FROM bigmais_exp.solicitacoes AS s
 WHERE s.protocolo=p_protocolo AND s.tipo IN ('DEV','TRC') AND s.status='Em andamento'
 AND bigmais_exp.pode_exp('consultar',s.loja) AND bigmais_exp.pode_exp('editar_dev_trc',s.loja)
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.solicitacoes AS e WHERE e.protocolo_devolucao=s.protocolo);
 IF v_resultado IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solicitacao indisponivel ou operacao nao autorizada'; END IF;
 RETURN v_resultado;
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_edicao_estorno_dev815(p_protocolo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s bigmais_exp.solicitacoes%rowtype; d bigmais_exp.solicitacoes%rowtype; nf text; seq text;
begin
select * into s from bigmais_exp.solicitacoes x where x.protocolo=p_protocolo and x.tipo='EST' and x.status in ('Em andamento','Aguardando Financeiro') and x.comprovante_drive_id is null and bigmais_exp.pode_exp('consultar',x.loja) and bigmais_exp.pode_exp('editar_dev_trc',x.loja) and bigmais_exp.pode_exp('criar_estorno',x.loja);
if not found then raise exception using errcode='42501',message='Edicao de estorno indisponivel';end if;
select * into d from bigmais_exp.solicitacoes x where x.protocolo=s.protocolo_devolucao and x.tipo='DEV';
nf:=CASE WHEN (d.json_completo->>'nfPedido') ~ '^0+$' THEN NULL ELSE nullif((d.json_completo->>'nfPedido'),'') END;seq:=nullif(d.json_completo->>'sequenciaCliente','');
return public.bigmais_exp_documento52(s.protocolo)||jsonb_build_object('nfHerdada',nf,'seqHerdada',seq,'pedidoNaoPago',coalesce(s.json_completo->>'pedidoNaoPago'='true',s.json_completo->>'formaPagamento'='Não pago (Compra cancelada)',false));
end $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_fiscal_devolucao(p_protocolo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE r jsonb;
BEGIN
 SELECT jsonb_build_object('protocolo',s.protocolo,'nfPedido',coalesce(CASE WHEN (s.json_completo->>'nfPedido') ~ '^0+$' THEN NULL ELSE nullif((s.json_completo->>'nfPedido'),'') END,''),
 'sequenciaCliente',coalesce(s.json_completo->>'sequenciaCliente',''),'revisao',md5(s.json_completo::text)) INTO r
 FROM bigmais_exp.solicitacoes s WHERE s.protocolo=p_protocolo AND s.tipo='DEV' AND s.status='Em andamento'
 AND bigmais_exp.pode_exp('editar_dev_trc',s.loja);
 IF r IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Devolucao indisponivel ou operacao nao autorizada'; END IF;
 RETURN r;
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
 ) OR NOT bigmais_exp.pode_exp('consultar',p_loja)
   OR NOT bigmais_exp.pode_exp('criar_dev_trc',p_loja) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta de pós-venda não autorizada';
 END IF;
 IF p_pedido IS NULL OR p_pedido !~ '^[0-9]{1,20}$' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Número de pedido inválido';
 END IF;
 SELECT l.id INTO v_loja FROM bigmais_exp.lojas l WHERE 'Loja '||l.numero||' - '||l.nome=p_loja;
 IF v_loja IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Loja não autorizada'; END IF;
 WITH base AS (
  SELECT p.id,p.pedido_id,p.pedido_erp,p.data_pedido,p.status_origem,CASE WHEN p.nota_fiscal ~ '^0+$' THEN NULL ELSE nullif(p.nota_fiscal,'') END nota_fiscal,
   coalesce(imp.concluido_em,imp.criado_em) importado_em,coalesce(nullif(c.dados->>'nome',''),d.nome_cliente) nome_cliente,c.dados cliente_posvenda
  FROM bigmais_exp.pedidos p
  JOIN bigmais_exp.importacoes_pedidos imp ON imp.id=p.ultima_importacao_id
  LEFT JOIN bigmais_exp.pedidos_detalhes d ON d.pedido_pk=p.id
  LEFT JOIN bigmais_exp.pedidos_clientes_posvenda_v1 c ON c.pedido_pk=p.id AND c.importacao_id=p.ultima_importacao_id
  WHERE p.loja_id=v_loja AND p.arquivo_id IS NULL
   AND (p.pedido_id=p_pedido OR p.pedido_erp=p_pedido)
   AND imp.status='CONCLUIDA' AND bigmais_exp.producao_piloto_real_ativo()
   AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)
  ORDER BY p.data_pedido DESC NULLS LAST,p.id DESC LIMIT 11
 )
 SELECT jsonb_build_object('pedidos',coalesce(jsonb_agg(
  jsonb_build_object('id',b.id::text,'pedido_id',b.pedido_id,'pedido_erp',b.pedido_erp,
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
     FROM bigmais_exp.solicitacoes s WHERE s.loja=p_loja AND s.pedido IN (b.pedido_id,'#'||b.pedido_id)
     ORDER BY s.protocolo DESC LIMIT 20
   ) x)
  ) ORDER BY b.data_pedido DESC NULLS LAST,b.id DESC),'[]'::jsonb)) INTO v_result FROM base b;
 RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION bigmais_exp.fiscal_dev_trc_exp(p_tipo text, p_nf text, p_seq text)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE j jsonb:='{}';
BEGIN
 IF p_tipo IS NULL OR p_tipo NOT IN ('DEV','TRC') OR (p_nf IS NOT NULL AND p_nf !~ '^([0-9]{1,12})?$') OR (p_seq IS NOT NULL AND p_seq !~ '^([0-9]{1,12})?$') OR (p_tipo='TRC' AND (coalesce(p_nf,'')<>'' OR coalesce(p_seq,'')<>'')) THEN
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campos fiscais invalidos para a modalidade'; END IF;
 IF p_tipo='DEV' AND coalesce(p_nf,'')<>'' AND p_nf !~ '^0+$' THEN j:=j||jsonb_build_object('nfPedido',p_nf); END IF;
 IF p_tipo='DEV' AND coalesce(p_seq,'')<>'' THEN j:=j||jsonb_build_object('sequenciaCliente',p_seq); END IF;
 RETURN j;
END $function$;

CREATE OR REPLACE FUNCTION bigmais_exp.importar_pedidos_lote_v1(p_hash_completo text, p_hash_rotas text, p_revisao bigint, p_ator text, p_lote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
 v_imp bigint; v_prev bigint; v_hash text; v_ja bigmais_exp.importacoes_pedidos%ROWTYPE;
 v_p jsonb; v_item jsonb; v_pk bigint; v_n int; v_ni int:=0; v_novos int:=0; v_alterados int:=0; v_iguais int:=0; v_sem_catalogo int:=0;
 h bigmais_exp.pedidos%ROWTYPE; old_h bigmais_exp.pedidos%ROWTYPE;
 d bigmais_exp.pedidos_detalhes%ROWTYPE; old_d bigmais_exp.pedidos_detalhes%ROWTYPE;
 i bigmais_exp.pedidos_itens%ROWTYPE; old_i bigmais_exp.pedidos_itens%ROWTYPE;
 v_header jsonb; v_old_header jsonb; v_det jsonb; v_old_det jsonb; v_ih jsonb; v_old_ih jsonb; v_delta jsonb; v_item_delta jsonb; v_resumo jsonb;
 v_new boolean; v_changed boolean; v_count int;
BEGIN
 IF current_user <> 'postgres' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importador interno não autorizado'; END IF;
 IF p_hash_completo IS NULL OR p_hash_completo !~ '^[0-9a-f]{64}$' OR p_hash_rotas IS NULL OR p_hash_rotas !~ '^[0-9a-f]{64}$' OR p_revisao IS NULL OR p_revisao<0 OR p_ator IS NULL OR length(btrim(p_ator)) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Identificação do lote inválida'; END IF;
 IF jsonb_typeof(p_lote) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Lote inválido'; END IF;
 v_n:=jsonb_array_length(p_lote);
 IF v_n NOT BETWEEN 1 AND 2000 OR octet_length(p_lote::text)>30000000 THEN RAISE EXCEPTION 'Limite de lote excedido'; END IF;
 v_hash:=encode(sha256(convert_to(p_lote::text,'UTF8')),'hex');
 PERFORM pg_advisory_xact_lock(6192026,2);
 LOCK TABLE bigmais_exp.importacoes_pedidos,bigmais_exp.pedidos,bigmais_exp.pedidos_detalhes,bigmais_exp.pedidos_itens,bigmais_exp.pedidos_historico IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO v_ja FROM bigmais_exp.importacoes_pedidos WHERE hash_completo=p_hash_completo AND hash_rotas=p_hash_rotas AND status='CONCLUIDA';
 IF FOUND THEN
  IF v_ja.resumo->>'hash_lote' IS DISTINCT FROM v_hash THEN RAISE EXCEPTION 'Par de arquivos já registrado com conteúdo diferente'; END IF;
  RETURN v_ja.resumo||jsonb_build_object('importacao_id',v_ja.id,'reenvio',true);
 END IF;
 SELECT coalesce(max(id),0) INTO v_prev FROM bigmais_exp.importacoes_pedidos WHERE status='CONCLUIDA';
 IF v_prev<>p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Prévia desatualizada: revise o lote novamente'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_lote) x GROUP BY x->'pedido'->>'loja_id',x->'pedido'->>'pedido_id' HAVING count(*)>1) THEN RAISE EXCEPTION 'Pedido duplicado no lote'; END IF;
 INSERT INTO bigmais_exp.importacoes_pedidos(hash_completo,hash_rotas,iniciado_por,status) VALUES(p_hash_completo,p_hash_rotas,btrim(p_ator),'PROCESSANDO') RETURNING id INTO v_imp;
 FOR v_p IN SELECT value FROM jsonb_array_elements(p_lote) LOOP
  IF jsonb_typeof(v_p) IS DISTINCT FROM 'object' OR (v_p - ARRAY['pedido','detalhes','itens']::text[]) <> '{}'::jsonb OR jsonb_typeof(v_p->'pedido') IS DISTINCT FROM 'object' OR jsonb_typeof(v_p->'detalhes') IS DISTINCT FROM 'object' OR jsonb_typeof(v_p->'itens') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Estrutura de pedido inválida'; END IF;
  IF ((v_p->'pedido') - ARRAY['loja_id','pedido_id','pedido_erp','data_pedido','data_prevista','status_origem','modalidade','rota','turno','hora_prevista_inicio','hora_prevista_fim','opcao_troca','nota_fiscal','data_nota_fiscal','valor_original','valor_origem','taxa_origem','desconto_promocao','desconto_cupom','desconto_total_produtos','desconto_frete','cashback']::text[])<>'{}'::jsonb OR ((v_p->'detalhes') - ARRAY['forma_pagamento','status_pagamento','motivo_cancelamento']::text[])<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos de pedido não autorizados'; END IF;
  IF jsonb_array_length(v_p->'itens') NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Quantidade de linhas inválida'; END IF;
  v_ni:=v_ni+jsonb_array_length(v_p->'itens'); IF v_ni>50000 THEN RAISE EXCEPTION 'Limite de itens excedido'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(v_p->'itens') x GROUP BY x->>'sku' HAVING count(*)>1) THEN RAISE EXCEPTION 'SKU repetido no pedido; revisão necessária'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each(v_p->'pedido') x WHERE x.key=ANY(ARRAY['valor_original','valor_origem','taxa_origem','desconto_promocao','desconto_cupom','desconto_total_produtos','desconto_frete','cashback']::text[]) AND x.value<>'null'::jsonb AND (jsonb_typeof(x.value)<>'string' OR x.value#>>'{}' !~ '^[0-9]{1,12}(\.[0-9]{1,2})?$')) THEN RAISE EXCEPTION 'Valor monetário inválido'; END IF;
  h:=jsonb_populate_record(NULL::bigmais_exp.pedidos,v_p->'pedido');
  -- Normaliza após o hash do lote, preservando reenvios antigos.
  IF h.nota_fiscal ~ '^0+$' THEN h.nota_fiscal:=NULL; END IF;
  d:=jsonb_populate_record(NULL::bigmais_exp.pedidos_detalhes,v_p->'detalhes');
  IF h.loja_id IS NULL OR h.pedido_id IS NULL OR h.pedido_id !~ '^[0-9]{1,24}$' OR h.data_pedido IS NULL OR h.data_prevista IS NULL OR h.status_origem IS NULL OR h.status_origem NOT IN ('ENTREGUE','CANCELADO','PAGAMENTO AUTORIZADO','PRONTO PARA ENTREGA','EM SEPARACAO','EM FATURAMENTO','DISPONIVEL PARA RETIRADA','AGUARDANDO LIBERACAO') OR h.modalidade IS NULL OR h.modalidade NOT IN ('ENTREGA','RETIRADA') THEN RAISE EXCEPTION 'Cabeçalho inválido'; END IF;
  SELECT * INTO old_h FROM bigmais_exp.pedidos WHERE loja_id=h.loja_id AND pedido_id=h.pedido_id FOR UPDATE;
  v_new:=NOT FOUND; v_header:=to_jsonb(h) - ARRAY['id','criado_em','atualizado_em','ultima_importacao_id','arquivo_id','arquivado_em']::text[];
  v_old_header:=NULL;v_old_det:=NULL;v_item_delta:='[]'::jsonb;
  v_det:=to_jsonb(d)-ARRAY['pedido_pk','nome_cliente']::text[];
  IF v_new THEN
   INSERT INTO bigmais_exp.pedidos(loja_id,pedido_id,pedido_erp,data_pedido,data_prevista,status_origem,modalidade,rota,turno,hora_prevista_inicio,hora_prevista_fim,opcao_troca,nota_fiscal,data_nota_fiscal,valor_original,valor_origem,taxa_origem,desconto_promocao,desconto_cupom,desconto_total_produtos,desconto_frete,cashback,ultima_importacao_id) VALUES(h.loja_id,h.pedido_id,h.pedido_erp,h.data_pedido,h.data_prevista,h.status_origem,h.modalidade,h.rota,h.turno,h.hora_prevista_inicio,h.hora_prevista_fim,h.opcao_troca,h.nota_fiscal,h.data_nota_fiscal,h.valor_original,h.valor_origem,h.taxa_origem,h.desconto_promocao,h.desconto_cupom,h.desconto_total_produtos,h.desconto_frete,h.cashback,v_imp) RETURNING id INTO v_pk;
   INSERT INTO bigmais_exp.pedidos_detalhes(pedido_pk,forma_pagamento,status_pagamento,motivo_cancelamento) VALUES(v_pk,d.forma_pagamento,d.status_pagamento,d.motivo_cancelamento);
   v_changed:=true;v_novos:=v_novos+1;
  ELSE
   v_pk:=old_h.id;
   IF old_h.arquivo_id IS NOT NULL THEN RAISE EXCEPTION 'Pedido arquivado exige recuperação controlada'; END IF;
   IF old_h.data_pedido IS DISTINCT FROM h.data_pedido OR (old_h.status_origem IN ('ENTREGUE','CANCELADO') AND old_h.status_origem<>h.status_origem) THEN RAISE EXCEPTION 'Identidade ou situação final divergente; revisão necessária'; END IF;
   IF EXISTS(SELECT 1 FROM bigmais_exp.pedidos_itens t WHERE t.pedido_pk=v_pk AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_p->'itens') x WHERE x->>'chave_item'=t.chave_item)) THEN RAISE EXCEPTION 'Item ausente na reimportação; não será excluído automaticamente'; END IF;
   v_old_header:=to_jsonb(old_h)-ARRAY['id','criado_em','atualizado_em','ultima_importacao_id','arquivo_id','arquivado_em']::text[];
   SELECT * INTO old_d FROM bigmais_exp.pedidos_detalhes WHERE pedido_pk=v_pk;
   IF FOUND THEN v_old_det:=to_jsonb(old_d)-ARRAY['pedido_pk','nome_cliente']::text[]; END IF;
   v_changed:=v_header IS DISTINCT FROM v_old_header OR v_det IS DISTINCT FROM v_old_det;
   IF v_header IS DISTINCT FROM v_old_header THEN UPDATE bigmais_exp.pedidos SET pedido_erp=h.pedido_erp,data_pedido=h.data_pedido,data_prevista=h.data_prevista,status_origem=h.status_origem,modalidade=h.modalidade,rota=h.rota,turno=h.turno,hora_prevista_inicio=h.hora_prevista_inicio,hora_prevista_fim=h.hora_prevista_fim,opcao_troca=h.opcao_troca,nota_fiscal=h.nota_fiscal,data_nota_fiscal=h.data_nota_fiscal,valor_original=h.valor_original,valor_origem=h.valor_origem,taxa_origem=h.taxa_origem,desconto_promocao=h.desconto_promocao,desconto_cupom=h.desconto_cupom,desconto_total_produtos=h.desconto_total_produtos,desconto_frete=h.desconto_frete,cashback=h.cashback WHERE id=v_pk; END IF;
   IF v_det IS DISTINCT FROM v_old_det THEN INSERT INTO bigmais_exp.pedidos_detalhes(pedido_pk,forma_pagamento,status_pagamento,motivo_cancelamento) VALUES(v_pk,d.forma_pagamento,d.status_pagamento,d.motivo_cancelamento) ON CONFLICT(pedido_pk) DO UPDATE SET forma_pagamento=excluded.forma_pagamento,status_pagamento=excluded.status_pagamento,motivo_cancelamento=excluded.motivo_cancelamento; END IF;
  END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(v_p->'itens') LOOP
   IF jsonb_typeof(v_item) IS DISTINCT FROM 'object' OR (v_item-ARRAY['chave_item','sku','ean','descricao','unidade','qtd_original','qtd_origem','preco_venda','valor_original','valor_origem','desconto','observacao','item_incluido','item_cortado','motivo_corte','item_ajustado','motivo_ajuste','categorias','marca','promocao','promocao_vinculada']::text[])<>'{}'::jsonb THEN RAISE EXCEPTION 'Campos de item não autorizados'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_each(v_item) x WHERE x.key=ANY(ARRAY['qtd_original','qtd_origem','preco_venda','valor_original','valor_origem','desconto']) AND x.value<>'null'::jsonb AND (jsonb_typeof(x.value)<>'string' OR x.value#>>'{}' !~ CASE WHEN x.key IN ('qtd_original','qtd_origem') THEN '^[0-9]{1,11}(\.[0-9]{1,3})?$' WHEN x.key='preco_venda' THEN '^[0-9]{1,10}(\.[0-9]{1,4})?$' ELSE '^[0-9]{1,12}(\.[0-9]{1,2})?$' END)) THEN RAISE EXCEPTION 'Quantidade ou valor de item inválido'; END IF;
   i:=jsonb_populate_record(NULL::bigmais_exp.pedidos_itens,v_item);
   IF i.sku IS NULL OR i.sku !~ '^[0-9]{1,32}$' OR i.chave_item IS DISTINCT FROM 'sku:'||i.sku OR i.descricao IS NULL OR length(btrim(i.descricao))=0 OR i.unidade IS NULL OR i.unidade NOT IN ('UN','KG') OR i.qtd_origem IS NULL OR i.qtd_origem<0 OR (i.unidade='UN' AND (i.qtd_origem<>trunc(i.qtd_origem) OR (i.qtd_original<>trunc(i.qtd_original) AND i.item_ajustado IS DISTINCT FROM true))) THEN RAISE EXCEPTION 'Item inválido'; END IF;
   SELECT count(*),min(p.id),min(p.departamento) INTO v_count,i.produto_id,i.departamento FROM bigmais_exp.produtos p WHERE p.sku=i.sku;
   IF v_count>1 THEN RAISE EXCEPTION 'SKU ambíguo no catálogo'; END IF;
   IF v_count=0 THEN v_sem_catalogo:=v_sem_catalogo+1; END IF;
   SELECT * INTO old_i FROM bigmais_exp.pedidos_itens WHERE pedido_pk=v_pk AND chave_item=i.chave_item FOR UPDATE;
   v_ih:=to_jsonb(i) - ARRAY['id','pedido_pk','atualizado_em']::text[];
   IF NOT FOUND THEN
    INSERT INTO bigmais_exp.pedidos_itens(pedido_pk,produto_id,departamento,chave_item,sku,ean,descricao,unidade,qtd_original,qtd_origem,preco_venda,valor_original,valor_origem,desconto,observacao,item_incluido,item_cortado,motivo_corte,item_ajustado,motivo_ajuste,categorias,marca,promocao,promocao_vinculada) VALUES(v_pk,i.produto_id,i.departamento,i.chave_item,i.sku,i.ean,i.descricao,i.unidade,i.qtd_original,i.qtd_origem,i.preco_venda,i.valor_original,i.valor_origem,i.desconto,i.observacao,i.item_incluido,i.item_cortado,i.motivo_corte,i.item_ajustado,i.motivo_ajuste,i.categorias,i.marca,i.promocao,i.promocao_vinculada);
    v_changed:=true;
    v_item_delta:=v_item_delta||jsonb_build_array(jsonb_build_object('chave',i.chave_item,'tipo','ADICIONADO','qtd',i.qtd_origem,'cortado',i.item_cortado));
   ELSE
    v_old_ih:=to_jsonb(old_i)-ARRAY['id','pedido_pk','atualizado_em']::text[];
    IF v_ih IS DISTINCT FROM v_old_ih THEN
     UPDATE bigmais_exp.pedidos_itens SET produto_id=i.produto_id,departamento=i.departamento,sku=i.sku,ean=i.ean,descricao=i.descricao,unidade=i.unidade,qtd_original=i.qtd_original,qtd_origem=i.qtd_origem,preco_venda=i.preco_venda,valor_original=i.valor_original,valor_origem=i.valor_origem,desconto=i.desconto,observacao=i.observacao,item_incluido=i.item_incluido,item_cortado=i.item_cortado,motivo_corte=i.motivo_corte,item_ajustado=i.item_ajustado,motivo_ajuste=i.motivo_ajuste,categorias=i.categorias,marca=i.marca,promocao=i.promocao,promocao_vinculada=i.promocao_vinculada,atualizado_em=now() WHERE id=old_i.id;
     v_changed:=true;
     v_item_delta:=v_item_delta||jsonb_build_array(jsonb_build_object('chave',i.chave_item,'tipo','ALTERADO','qtd_anterior',old_i.qtd_origem,'qtd',i.qtd_origem,'cortado_anterior',old_i.item_cortado,'cortado',i.item_cortado,'campos',(SELECT coalesce(jsonb_agg(k ORDER BY k),'[]'::jsonb) FROM jsonb_object_keys(v_ih) k WHERE v_ih->k IS DISTINCT FROM v_old_ih->k)));
    END IF;
   END IF;
  END LOOP;
  UPDATE bigmais_exp.pedidos SET ultima_importacao_id=v_imp,atualizado_em=CASE WHEN v_changed THEN now() ELSE atualizado_em END WHERE id=v_pk;
  IF v_changed THEN
   v_delta:=jsonb_build_object('status_anterior',old_h.status_origem,'status_atual',h.status_origem,'campos_pedido',(SELECT coalesce(jsonb_agg(k ORDER BY k),'[]'::jsonb) FROM jsonb_object_keys(v_header) k WHERE v_header->k IS DISTINCT FROM v_old_header->k),'campos_detalhes',(SELECT coalesce(jsonb_agg(k ORDER BY k),'[]'::jsonb) FROM jsonb_object_keys(v_det) k WHERE v_det->k IS DISTINCT FROM v_old_det->k),'itens',v_item_delta);
   INSERT INTO bigmais_exp.pedidos_historico(pedido_pk,importacao_id,tipo,alteracoes) VALUES(v_pk,v_imp,CASE WHEN v_new THEN 'CRIADO' ELSE 'ATUALIZADO' END,v_delta);
   IF NOT v_new THEN v_alterados:=v_alterados+1; END IF;
  ELSE v_iguais:=v_iguais+1; END IF;
 END LOOP;
 v_resumo:=jsonb_build_object('hash_lote',v_hash,'pedidos',v_n,'itens',v_ni,'novos',v_novos,'alterados',v_alterados,'inalterados',v_iguais,'itens_sem_catalogo',v_sem_catalogo);
 UPDATE bigmais_exp.importacoes_pedidos SET status='CONCLUIDA',concluido_em=now(),resumo=v_resumo WHERE id=v_imp;
 RETURN v_resumo||jsonb_build_object('importacao_id',v_imp,'reenvio',false);
END $function$;
