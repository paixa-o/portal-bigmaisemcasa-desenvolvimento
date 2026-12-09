-- Consulta simplificada automática e horários comprovados pelo registro e auditoria.
create or replace function bigmais_consulta_privada.consultar(p_codigo text,p_origem text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s bigmais_exp.solicitacoes%rowtype; n integer; janela timestamptz := date_trunc('minute',clock_timestamp()); doc text; tel text; nome text; valor text; itens jsonb; eventos jsonb; registro text; basica boolean;
begin
  if p_codigo is null or (p_codigo !~ '^[0-9a-f]{32}$' and p_codigo !~ '^(DEV|TRC|EST)-[0-9]{6}-[0-9]{4,9}$') then return jsonb_build_object('erro','nao_encontrado'); end if;
  insert into bigmais_consulta_privada.limites as l values('global',janela,1)
    on conflict(chave) do update set minuto=excluded.minuto,tentativas=case when l.minuto=excluded.minuto then least(l.tentativas+1,301) else 1 end returning tentativas into n;
  if n>300 then return jsonb_build_object('erro','limite'); end if;
  delete from bigmais_consulta_privada.limites where minuto<janela-interval '2 minutes';
  insert into bigmais_consulta_privada.limites as l values('origem:'||left(coalesce(p_origem,'desconhecida'),64),janela,1)
    on conflict(chave) do update set minuto=excluded.minuto,tentativas=case when l.minuto=excluded.minuto then least(l.tentativas+1,21) else 1 end returning tentativas into n;
  if n>20 then return jsonb_build_object('erro','limite'); end if;
  basica := p_codigo ~ '^(DEV|TRC|EST)-[0-9]{6}-[0-9]{4,9}$';
  if basica then
    select x.* into s from bigmais_exp.solicitacoes x where x.protocolo=p_codigo;
  else
    select x.* into s from bigmais_consulta_privada.protocolos p join bigmais_exp.solicitacoes x on x.protocolo=p.protocolo
      where p.codigo=p_codigo and p.expira_em>now() and p.identidade=md5(jsonb_build_array(x.id,x.cpf,x.cliente,x.telefone,x.pedido,x.loja)::text);
  end if;
  if not found then return jsonb_build_object('erro','nao_encontrado'); end if;
  registro:=case when s.data_solicitacao ~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}( às [0-9]{2}:[0-9]{2}(:[0-9]{2})?)?$' then s.data_solicitacao else null end;
  select coalesce(jsonb_agg(jsonb_build_object('estado',e.estado,'quando',to_char(e.data_hora at time zone 'America/Sao_Paulo','DD/MM/YYYY "às" HH24:MI')) order by e.data_hora,e.id),'[]'::jsonb) into eventos
  from (
    select a.id,a.data_hora,case a.acao when 'encaminhar_financeiro' then 'Aguardando Financeiro' when 'concluir_estorno' then 'Concluída' when 'concluir_dev_trc' then 'Concluída' when 'cancelar_solicitacoes' then 'Cancelada' when 'reabrir_solicitacoes' then 'Em andamento' end estado
    from bigmais_exp.auditoria a where a.referencia=s.protocolo and a.acao in ('encaminhar_financeiro','concluir_estorno','concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes')
    and (a.resultado='sucesso' or (a.acao='concluir_dev_trc' and a.resultado like '%"depois": "Concluída"%') or (a.acao='cancelar_solicitacoes' and a.resultado like '%"depois": "Cancelada"%') or (a.acao='reabrir_solicitacoes' and a.resultado like '%"depois": "Em andamento"%'))
    order by a.data_hora desc,a.id desc limit 100
  ) e;
  if basica then
    return jsonb_build_object('protocolo',s.protocolo,'tipo',s.tipo,'status',s.status,'consultaBasica',true,'registro',registro,'eventos',eventos);
  end if;
  doc:=regexp_replace(coalesce(s.cpf,''),'[^0-9]','','g');
  doc:=case length(doc) when 11 then left(doc,3)||'.***.'||substring(doc,7,3)||'-**' when 14 then left(doc,2)||'.***.***/****-**' else null end;
  tel:=regexp_replace(coalesce(s.telefone,''),'[^0-9]','','g');
  if length(tel) in (12,13) and left(tel,2)='55' then tel:=substring(tel,3); end if;
  tel:=case when length(tel) in (10,11) then '('||left(tel,2)||') *****-'||right(tel,4) else null end;
  select string_agg(case when ord=1 then left(p,40) else left(p,1)||'.' end,' ' order by ord) into nome
  from regexp_split_to_table(btrim(coalesce(s.cliente,'')),'\s+') with ordinality t(p,ord) where ord<=6 and p<>'';
  valor:=case when s.tipo='EST' and coalesce(s.json_completo->>'valorDevolvido',s.json_completo->>'valorEstorno') ~ '^R\$\s*[0-9.,]+( \(Não pago\))?$' then left(coalesce(s.json_completo->>'valorDevolvido',s.json_completo->>'valorEstorno'),40) else null end;
  select coalesce(jsonb_agg(jsonb_build_object('descricao',left(p->>'descricao',160),'quantidade',left(p->>'quantidade',20),'unidade',left(p->>'unidade',20))),'[]'::jsonb) into itens
  from (select p from jsonb_array_elements(case when jsonb_typeof(s.json_completo->'produtos')='array' then s.json_completo->'produtos' else '[]'::jsonb end) p limit 100) q;
  return jsonb_build_object('protocolo',s.protocolo,'consultaBasica',false,'registro',registro,'eventos',eventos,'tipo',s.tipo,'status',s.status,'data',left(s.data_solicitacao,10),'loja',left(s.loja,120),'pedido',case when s.pedido ~ '^#?[0-9]{1,20}$' then s.pedido else null end,'cliente',nome,'documento',doc,'telefone',tel,'valor',valor,'produtos',itens,'compraInteira',coalesce(s.json_completo->'compraInteira'='true'::jsonb,false));
end $$;
