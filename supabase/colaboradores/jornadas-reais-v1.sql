-- Jornada semanal planejada, versionada por vigência e ciclo de vínculo.
lock table bigmais_exp.colaboradores_jornadas in access exclusive mode;
do $$begin
 if exists(select 1 from bigmais_exp.colaboradores_jornadas) then raise exception 'Revisar jornadas legadas antes de migrar.';end if;
end $$;
alter table bigmais_exp.colaboradores_jornadas
 add column loja_id text not null references bigmais_exp.lojas(id),
 add column ciclo_vinculo timestamptz not null;
alter table bigmais_exp.colaboradores_jornadas drop constraint colaboradores_jornadas_pessoa_id_dia_semana_vigencia_inicio_key;
alter table bigmais_exp.colaboradores_jornadas add unique(pessoa_id,ciclo_vinculo,dia_semana,vigencia_inicio);
create index colaboradores_jornadas_ciclo_idx on bigmais_exp.colaboradores_jornadas(pessoa_id,ciclo_vinculo,vigencia_inicio desc);

create function bigmais_exp.jornada_revisao_v1(p_pessoa text,p_ciclo timestamptz)
returns text language sql stable security invoker set search_path='' as $$
 select md5(p_ciclo::text || coalesce(string_agg(to_jsonb(j)::text,'|' order by j.vigencia_inicio,j.dia_semana),''))
 from bigmais_exp.colaboradores_jornadas j where j.pessoa_id=p_pessoa and j.ciclo_vinculo=p_ciclo;
$$;

create function bigmais_exp.jornada_pode_gerenciar_v1(p_pessoa text,p_loja text)
returns boolean language plpgsql stable security invoker set search_path='' as $$
declare a uuid:=auth.uid(); alvo uuid;
begin
 if not bigmais_exp.colaboradores_pode_v1('gerenciar_jornadas',p_loja) then return false;end if;
 if bigmais_exp.raiz54(a) then return true;end if;
 select auth_id into alvo from bigmais_exp.acessos_entregador_exp where entregador_id=p_pessoa;
 if alvo is not null then
  begin
   return bigmais_exp.alvo54(a,alvo,null);
  exception when insufficient_privilege then return false;end;
 end if;
 return true;
end;
$$;

create function bigmais_exp.colaboradores_jornada_listar_v1(p_pessoa text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v bigmais_exp.colaboradores_vinculos%rowtype; e bigmais_exp.entregadores%rowtype;
 hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 select * into v from bigmais_exp.colaboradores_vinculos where pessoa_id=p_pessoa;
 if not found or not bigmais_exp.colaboradores_pode_v1('consultar_jornadas',v.loja_id) then
  raise exception using errcode='42501',message='Jornada não autorizada.';
 end if;
 select * into e from bigmais_exp.entregadores where id=p_pessoa;
 if not found or (not bigmais_exp.raiz54(auth.uid()) and not coalesce(v.loja_id=any(e.lojas_funcionais),false)) then
  raise exception using errcode='42501',message='Jornada não autorizada.';
 end if;
 return jsonb_build_object('pessoa',p_pessoa,'loja',v.loja_id,'hoje',hoje,
 'inicio_minimo',greatest(hoje,v.inicio_vinculo),
 'pode_editar',e.status='Ativo' and v.fim_vinculo is null and v.inicio_vinculo<=hoje and coalesce(v.loja_id=any(e.lojas_funcionais),false) and bigmais_exp.jornada_pode_gerenciar_v1(p_pessoa,v.loja_id),
 'revisao',bigmais_exp.jornada_revisao_v1(p_pessoa,v.criado_em),
 'versoes',(select coalesce(jsonb_agg(to_jsonb(q) order by q.criado_em desc,q.inicio desc),'[]'::jsonb) from (
   select j.vigencia_inicio inicio,j.vigencia_fim fim,j.ciclo_vinculo=v.criado_em ciclo_atual,
     max(j.criado_em) criado_em,
     sum((extract(epoch from (j.saida-j.entrada-coalesce(j.almoco_fim-j.almoco_inicio,interval '0')))/60)::int) minutos,
     jsonb_agg(jsonb_build_object('dia',j.dia_semana,'entrada',to_char(j.entrada,'HH24:MI'),'almoco',to_char(j.almoco_inicio,'HH24:MI'),'retorno',to_char(j.almoco_fim,'HH24:MI'),'saida',to_char(j.saida,'HH24:MI')) order by j.dia_semana) dias
   from bigmais_exp.colaboradores_jornadas j where j.pessoa_id=p_pessoa and j.loja_id=v.loja_id
   group by j.ciclo_vinculo,j.vigencia_inicio,j.vigencia_fim order by max(j.criado_em) desc,j.vigencia_inicio desc limit 50
 ) q));
end;
$$;

create function bigmais_exp.colaboradores_jornada_salvar_v1(p_pessoa text,p_revisao text,p_inicio date,p_dias jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); v bigmais_exp.colaboradores_vinculos%rowtype; e bigmais_exp.entregadores%rowtype;
 hoje date:=(now() at time zone 'America/Sao_Paulo')::date; d jsonb; n int; usados int[]:='{}';
 en time; al time; re time; sa time; ultimo date; u text; criado timestamptz:=clock_timestamp();
begin
 if a is null or p_pessoa is null or p_revisao is null or p_revisao !~ '^[0-9a-f]{32}$' or p_inicio is null
    or p_dias is null or jsonb_typeof(p_dias)<>'array' then raise exception using errcode='22023',message='Jornada inválida.';end if;
 if jsonb_array_length(p_dias) not between 1 and 7 then raise exception using errcode='22023',message='Selecione ao menos um dia.';end if;
 -- Serializa com os fluxos cadastrais existentes, inclusive troca de vínculo.
 perform pg_advisory_xact_lock(902038,1);
 perform pg_advisory_xact_lock(902028,1);
 lock table bigmais_exp.acessos_entregador_exp in share mode;
 perform 1 from bigmais_exp.acessos_auth_exp x where x.auth_id=a or x.auth_id in
  (select auth_id from bigmais_exp.acessos_entregador_exp where entregador_id=p_pessoa) order by x.auth_id for update;
 perform 1 from bigmais_exp.entregadores x where x.id=p_pessoa or x.id in
  (select entregador_id from bigmais_exp.acessos_entregador_exp where auth_id=a) order by x.id for update;
 select * into v from bigmais_exp.colaboradores_vinculos where pessoa_id=p_pessoa for update;
 if not found or not bigmais_exp.jornada_pode_gerenciar_v1(p_pessoa,v.loja_id) then
   raise exception using errcode='42501',message='Edição de jornada não autorizada.';end if;
 select * into e from bigmais_exp.entregadores where id=p_pessoa;
 if e.status is distinct from 'Ativo' or v.fim_vinculo is not null or v.inicio_vinculo>hoje
    or not coalesce(v.loja_id=any(e.lojas_funcionais),false) then raise exception using errcode='42501',message='Vínculo não está vigente.';end if;
 if p_revisao is distinct from bigmais_exp.jornada_revisao_v1(p_pessoa,v.criado_em) then raise exception using errcode='40001',message='Jornada alterada. Atualize a ficha.';end if;
 select max(vigencia_inicio) into ultimo from bigmais_exp.colaboradores_jornadas where pessoa_id=p_pessoa and ciclo_vinculo=v.criado_em;
 if p_inicio<greatest(hoje,v.inicio_vinculo) or p_inicio>hoje+366 or (ultimo is not null and p_inicio<=ultimo) then
  raise exception using errcode='22023',message='Escolha uma vigência de hoje em diante, posterior à última versão e dentro de um ano.';end if;
 for d in select value from jsonb_array_elements(p_dias) loop
  if jsonb_typeof(d)<>'object' or coalesce(d->>'dia','') !~ '^[1-7]$'
    or coalesce(d->>'entrada','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or coalesce(d->>'saida','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or coalesce(d->>'almoco','') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$'
    or coalesce(d->>'retorno','') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$' then
   raise exception using errcode='22023',message='Confira dias e horários.';end if;
  n:=(d->>'dia')::int;en:=(d->>'entrada')::time;sa:=(d->>'saida')::time;
  al:=nullif(d->>'almoco','')::time;re:=nullif(d->>'retorno','')::time;
  if n=any(usados) or en>=sa or (al is null)<>(re is null) or
    (al is not null and not (en<=al and al<re and re<=sa)) or
    sa-en-coalesce(re-al,interval '0')<=interval '0' then
   raise exception using errcode='22023',message='Dia repetido ou sequência de horários diurnos inválida.';end if;
  usados:=array_append(usados,n);
 end loop;
 update bigmais_exp.colaboradores_jornadas set vigencia_fim=p_inicio-1
 where pessoa_id=p_pessoa and ciclo_vinculo=v.criado_em and vigencia_fim is null;
 for d in select value from jsonb_array_elements(p_dias) loop
  insert into bigmais_exp.colaboradores_jornadas(pessoa_id,loja_id,ciclo_vinculo,vigencia_inicio,dia_semana,entrada,almoco_inicio,almoco_fim,saida,criado_em,criado_por)
  values(p_pessoa,v.loja_id,v.criado_em,p_inicio,(d->>'dia')::smallint,(d->>'entrada')::time,nullif(d->>'almoco','')::time,nullif(d->>'retorno','')::time,(d->>'saida')::time,criado,a);
 end loop;
 select usuario_id into strict u from bigmais_exp.acessos_auth_exp where auth_id=a;
 insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 values(gen_random_uuid()::text,clock_timestamp(),u,'salvar_jornada_colaborador',p_pessoa,'OK');
 return jsonb_build_object('pessoa',p_pessoa,'inicio',p_inicio);
end;
$$;
create function public.bigmais_exp_colaboradores_jornada_listar_v1(p_pessoa text)
returns jsonb language sql stable security invoker set search_path='' as $$select bigmais_exp.colaboradores_jornada_listar_v1(p_pessoa);$$;
create function public.bigmais_exp_colaboradores_jornada_salvar_v1(p_pessoa text,p_revisao text,p_inicio date,p_dias jsonb)
returns jsonb language sql security invoker set search_path='' as $$select bigmais_exp.colaboradores_jornada_salvar_v1(p_pessoa,p_revisao,p_inicio,p_dias);$$;
revoke all on function bigmais_exp.jornada_revisao_v1(text,timestamptz),bigmais_exp.jornada_pode_gerenciar_v1(text,text),
 bigmais_exp.colaboradores_jornada_listar_v1(text),bigmais_exp.colaboradores_jornada_salvar_v1(text,text,date,jsonb),
 public.bigmais_exp_colaboradores_jornada_listar_v1(text),public.bigmais_exp_colaboradores_jornada_salvar_v1(text,text,date,jsonb) from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.colaboradores_jornada_listar_v1(text),bigmais_exp.colaboradores_jornada_salvar_v1(text,text,date,jsonb),
 public.bigmais_exp_colaboradores_jornada_listar_v1(text),public.bigmais_exp_colaboradores_jornada_salvar_v1(text,text,date,jsonb) to authenticated;
