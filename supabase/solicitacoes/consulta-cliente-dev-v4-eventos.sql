-- Histórico transacional de mudanças nas solicitações (DEV).
create table bigmais_consulta_privada.eventos_solicitacao (
  evento_id bigint generated always as identity primary key,
  protocolo text not null,
  registro_id text not null,
  protocolo_anterior text,
  ocorrido_em timestamptz not null default clock_timestamp(),
  acao text not null check (acao in ('abertura','importacao','alteracao','exclusao')),
  estado_anterior text,
  estado text,
  campos text[] not null default '{}',
  ator uuid
);
create index eventos_solicitacao_protocolo_idx on bigmais_consulta_privada.eventos_solicitacao (protocolo,registro_id,ocorrido_em,evento_id);
alter table bigmais_consulta_privada.eventos_solicitacao enable row level security;
revoke all on bigmais_consulta_privada.eventos_solicitacao from public,anon,authenticated;
create function bigmais_consulta_privada.registrar_evento_solicitacao() returns trigger
language plpgsql security definer set search_path='' as $$
declare alterados text[];
begin
  if TG_OP='INSERT' then
    insert into bigmais_consulta_privada.eventos_solicitacao(protocolo,registro_id,acao,estado,ator)
    values(new.protocolo,new.id,case when new.historico_importado then 'importacao' else 'abertura' end,new.status,auth.uid());
    return new;
  elsif TG_OP='DELETE' then
    insert into bigmais_consulta_privada.eventos_solicitacao(protocolo,registro_id,acao,estado_anterior,ator)
    values(old.protocolo,old.id,'exclusao',old.status,auth.uid());
    return old;
  end if;
  if new is not distinct from old then return new; end if;
  select coalesce(array_agg(k order by k),'{}'::text[]) into alterados
    from jsonb_each(to_jsonb(new)) n(k,v) where v is distinct from to_jsonb(old)->k;
  insert into bigmais_consulta_privada.eventos_solicitacao(protocolo,registro_id,protocolo_anterior,acao,estado_anterior,estado,campos,ator)
    values(new.protocolo,new.id,case when old.protocolo<>new.protocolo then old.protocolo end,'alteracao',old.status,new.status,alterados,auth.uid());
  return new;
end $$;
revoke all on function bigmais_consulta_privada.registrar_evento_solicitacao() from public,anon,authenticated;
create trigger registrar_evento_solicitacao_dev after insert or update or delete on bigmais_exp.solicitacoes
for each row execute function bigmais_consulta_privada.registrar_evento_solicitacao();

-- Consulta de eventos gravados pelo banco e recuperação de horários comprovados.
create or replace function bigmais_consulta_privada.consultar(p_codigo text,p_origem text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s bigmais_exp.solicitacoes%rowtype; n integer; janela timestamptz := date_trunc('minute',clock_timestamp()); doc text; tel text; nome text; valor text; itens jsonb; eventos jsonb; registro text; basica boolean; inicio_eventos timestamptz; abertura_real timestamptz;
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
  select min(h.ocorrido_em), min(h.ocorrido_em) filter(where h.acao='abertura')
    into inicio_eventos, abertura_real from bigmais_consulta_privada.eventos_solicitacao h
    where h.protocolo=s.protocolo and h.registro_id=s.id;
  if abertura_real is not null then
    registro:=to_char(abertura_real at time zone 'America/Sao_Paulo','DD/MM/YYYY "às" HH24:MI');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('estado',e.estado,'quando',to_char(e.data_hora at time zone 'America/Sao_Paulo','DD/MM/YYYY "às" HH24:MI')) order by e.data_hora,e.id),'[]'::jsonb) into eventos
  from (
    select a.id::text,a.data_hora,case a.acao when 'encaminhar_financeiro' then 'Aguardando Financeiro' when 'concluir_estorno' then 'Concluída' when 'concluir_dev_trc' then 'Concluída' when 'cancelar_solicitacoes' then 'Cancelada' when 'reabrir_solicitacoes' then 'Em andamento' end estado
    from bigmais_exp.auditoria a where a.referencia=s.protocolo and a.data_hora < coalesce(inicio_eventos,'infinity'::timestamptz) and a.acao in ('encaminhar_financeiro','concluir_estorno','concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes')
    and (a.resultado='sucesso' or (a.acao='concluir_dev_trc' and a.resultado like '%"depois": "Concluída"%') or (a.acao='cancelar_solicitacoes' and a.resultado like '%"depois": "Cancelada"%') or (a.acao='reabrir_solicitacoes' and a.resultado like '%"depois": "Em andamento"%'))
    union all
    select 'evento-'||h.evento_id::text,h.ocorrido_em,h.estado
      from bigmais_consulta_privada.eventos_solicitacao h
      where h.protocolo=s.protocolo and h.registro_id=s.id
      and ((h.acao='alteracao' and h.estado is distinct from h.estado_anterior) or (h.acao='abertura' and h.estado<>'Em andamento'))
    union all
    select 'comprovante',s.comprovante_registrado_em,'Concluída'
      where s.tipo='EST' and s.status='Concluída' and s.comprovante_registrado_em is not null
      and s.comprovante_registrado_em < coalesce(inicio_eventos,'infinity'::timestamptz)
      and not exists(select 1 from bigmais_exp.auditoria a where a.referencia=s.protocolo and a.acao='concluir_estorno' and a.resultado='sucesso' and a.data_hora < coalesce(inicio_eventos,'infinity'::timestamptz))
    order by data_hora desc,id desc limit 100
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
