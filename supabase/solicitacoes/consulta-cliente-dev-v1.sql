-- Consulta pública DEV: códigos de capacidade, emissão autorizada e projeção mínima.
create schema if not exists bigmais_consulta_privada;
revoke all on schema bigmais_consulta_privada from public, anon, authenticated;
grant usage on schema bigmais_consulta_privada to authenticated, service_role;
create table bigmais_consulta_privada.protocolos (
  protocolo text primary key references bigmais_exp.solicitacoes(protocolo) on delete cascade on update cascade,
  codigo text not null unique check (codigo ~ '^[0-9a-f]{32}$'),
  identidade text not null,
  expira_em timestamptz not null
);
create table bigmais_consulta_privada.limites (
  chave text primary key, minuto timestamptz not null, tentativas integer not null
);
alter table bigmais_consulta_privada.protocolos enable row level security;
alter table bigmais_consulta_privada.limites enable row level security;
revoke all on all tables in schema bigmais_consulta_privada from public, anon, authenticated;
create function bigmais_consulta_privada.emitir(p_protocolo text) returns text
language plpgsql security definer set search_path = '' as $$
declare s bigmais_exp.solicitacoes%rowtype; identidade text; codigo text;
begin
  if auth.uid() is null then raise exception 'Solicitação indisponível' using errcode='42501'; end if;
  select * into s from bigmais_exp.solicitacoes x where x.protocolo=p_protocolo and bigmais_exp.pode_exp('consultar',x.loja);
  if not found then raise exception 'Solicitação indisponível' using errcode='42501'; end if;
  identidade := md5(jsonb_build_array(s.id,s.cpf,s.cliente,s.telefone,s.pedido,s.loja)::text);
  insert into bigmais_consulta_privada.protocolos as p(protocolo,codigo,identidade,expira_em)
    values(s.protocolo,replace(gen_random_uuid()::text,'-',''),identidade,now()+interval '180 days')
    on conflict(protocolo) do update set codigo=case when p.identidade=excluded.identidade and p.expira_em>now() then p.codigo else excluded.codigo end,
    expira_em=case when p.identidade=excluded.identidade and p.expira_em>now() then p.expira_em else excluded.expira_em end, identidade=excluded.identidade
    returning p.codigo into codigo;
  return codigo;
end $$;
create function public.bigmais_exp_emitir_consulta_cliente(p_protocolo text) returns text
language sql security invoker set search_path='' as $$ select bigmais_consulta_privada.emitir(p_protocolo) $$;
revoke all on function bigmais_consulta_privada.emitir(text), public.bigmais_exp_emitir_consulta_cliente(text) from public, anon, authenticated;
grant execute on function bigmais_consulta_privada.emitir(text), public.bigmais_exp_emitir_consulta_cliente(text) to authenticated;
create function bigmais_consulta_privada.consultar(p_codigo text,p_origem text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s bigmais_exp.solicitacoes%rowtype; n integer; janela timestamptz := date_trunc('minute',clock_timestamp()); doc text; tel text; nome text; valor text; itens jsonb;
begin
  if p_codigo is null or p_codigo !~ '^[0-9a-f]{32}$' then return jsonb_build_object('erro','nao_encontrado'); end if;
  insert into bigmais_consulta_privada.limites as l values('global',janela,1)
    on conflict(chave) do update set minuto=excluded.minuto,tentativas=case when l.minuto=excluded.minuto then least(l.tentativas+1,301) else 1 end returning tentativas into n;
  if n>300 then return jsonb_build_object('erro','limite'); end if;
  delete from bigmais_consulta_privada.limites where minuto<janela-interval '2 minutes';
  insert into bigmais_consulta_privada.limites as l values('origem:'||left(coalesce(p_origem,'desconhecida'),64),janela,1)
    on conflict(chave) do update set minuto=excluded.minuto,tentativas=case when l.minuto=excluded.minuto then least(l.tentativas+1,21) else 1 end returning tentativas into n;
  if n>20 then return jsonb_build_object('erro','limite'); end if;
  select x.* into s from bigmais_consulta_privada.protocolos p join bigmais_exp.solicitacoes x on x.protocolo=p.protocolo
    where p.codigo=p_codigo and p.expira_em>now() and p.identidade=md5(jsonb_build_array(x.id,x.cpf,x.cliente,x.telefone,x.pedido,x.loja)::text);
  if not found then return jsonb_build_object('erro','nao_encontrado'); end if;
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
  return jsonb_build_object('tipo',s.tipo,'status',s.status,'data',left(s.data_solicitacao,10),'loja',left(s.loja,120),'pedido',case when s.pedido ~ '^#?[0-9]{1,20}$' then s.pedido else null end,'cliente',nome,'documento',doc,'telefone',tel,'valor',valor,'produtos',itens,'compraInteira',coalesce(s.json_completo->'compraInteira'='true'::jsonb,false));
end $$;
create function public.bigmais_exp_consultar_cliente(p_codigo text,p_origem text) returns jsonb
language sql security invoker set search_path='' as $$ select bigmais_consulta_privada.consultar(p_codigo,p_origem) $$;
revoke all on function bigmais_consulta_privada.consultar(text,text),public.bigmais_exp_consultar_cliente(text,text) from public, anon, authenticated;
grant execute on function bigmais_consulta_privada.consultar(text,text),public.bigmais_exp_consultar_cliente(text,text) to service_role;
