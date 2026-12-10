-- Registros funcionais e eventos reais: autorização por categoria e loja.
lock table bigmais_exp.colaboradores_registros in access exclusive mode;
do $$begin
 if exists(select 1 from bigmais_exp.colaboradores_registros) then raise exception 'Revisar registros anteriores antes da migração.';end if;
end $$;
alter table bigmais_exp.colaboradores_registros
 add column loja_id text not null references bigmais_exp.lojas(id),
 add column ciclo_vinculo timestamptz not null,
 add column titulo text,
 add column hora_inicio time,
 add column hora_fim time,
 add column compartilhar_agenda boolean not null default false,
 add column frequencia text not null default 'unica',
 add column repetir_ate date;
alter table bigmais_exp.colaboradores_registros drop constraint colaboradores_registros_tipo_check;
alter table bigmais_exp.colaboradores_registros add constraint colaboradores_registros_tipo_check check(tipo in
 ('falta_justificada','falta_injustificada','atraso','advertencia_verbal','advertencia_escrita','atestado','suspensao','ferias','folga','outro','reuniao','alinhamento','treinamento','feedback','reconhecimento','compromisso','demanda','acompanhamento'));
alter table bigmais_exp.colaboradores_registros add constraint colaboradores_registros_agenda_check check(
 frequencia in ('unica','diaria','semanal','quinzenal','mensal','anual') and
 (compartilhar_agenda=false or tipo in ('reuniao','alinhamento','treinamento','reconhecimento','compromisso','demanda')) and
 (frequencia='unica' or compartilhar_agenda) and
 (repetir_ate is null or (frequencia<>'unica' and repetir_ate>=data_inicio)) and
 ((hora_inicio is null and hora_fim is null) or (hora_inicio is not null and hora_fim is not null and (coalesce(data_fim,data_inicio)>data_inicio or hora_fim>hora_inicio))));
create index colaboradores_registros_pessoa_loja_idx on bigmais_exp.colaboradores_registros(pessoa_id,loja_id,data_inicio desc,criado_em desc);

create function bigmais_exp.registro_colaborador_acao_v1(p_tipo text,p_compartilhar boolean,p_escrita boolean)
returns text language sql immutable security invoker set search_path='' as $$
 select case
 when p_tipo in ('advertencia_verbal','advertencia_escrita','suspensao') then case when p_escrita then 'registrar_advertencias' else 'consultar_advertencias' end
 when p_tipo='atestado' then case when p_escrita then 'registrar_atestados' else 'consultar_atestados' end
 when p_tipo in ('ferias','folga') then case when p_escrita then 'gerenciar_ferias_folgas' else 'consultar_ferias_folgas' end
 when p_compartilhar and p_tipo in ('reuniao','alinhamento','treinamento','reconhecimento','compromisso','demanda') then case when p_escrita then 'gerenciar_eventos' else 'consultar_agenda' end
 when p_tipo in ('falta_justificada','falta_injustificada','atraso','outro','reuniao','alinhamento','treinamento','feedback','reconhecimento','compromisso','demanda','acompanhamento') then case when p_escrita then 'gerenciar_registros_funcionais' else 'consultar_registros_funcionais' end
 else null end;
$$;
create function bigmais_exp.registro_colaborador_alvo_v1(p_pessoa text)
returns boolean language plpgsql stable security invoker set search_path='' as $$
declare a uuid:=auth.uid(); alvo uuid;
begin
 if bigmais_exp.raiz54(a) then return true;end if;
 select auth_id into alvo from bigmais_exp.acessos_entregador_exp where entregador_id=p_pessoa;
 if alvo is null then return true;end if;
 if alvo=a then return false;end if;
 begin return coalesce(bigmais_exp.alvo54(a,alvo,null),false);
 exception when insufficient_privilege then return false;end;
end;
$$;
create function bigmais_exp.colaboradores_registros_listar_v1(p_pessoa text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v bigmais_exp.colaboradores_vinculos%rowtype; e bigmais_exp.entregadores%rowtype;
 hoje date:=(now() at time zone 'America/Sao_Paulo')::date; pode boolean; acoes text[];
begin
 select * into v from bigmais_exp.colaboradores_vinculos where pessoa_id=p_pessoa;
 if not found or not bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',v.loja_id) then raise exception using errcode='42501',message='Registros não autorizados.';end if;
 select * into e from bigmais_exp.entregadores where id=p_pessoa;
 if not found or (not bigmais_exp.raiz54(auth.uid()) and not coalesce(v.loja_id=any(e.lojas_funcionais),false)) then raise exception using errcode='42501',message='Registros não autorizados.';end if;
 pode:=bigmais_exp.registro_colaborador_alvo_v1(p_pessoa);
 select coalesce(array_agg(c.codigo order by c.codigo),'{}') into acoes from bigmais_exp.catalogo_permissoes_exp c
 where c.codigo in ('consultar_registros_funcionais','gerenciar_registros_funcionais','consultar_advertencias','registrar_advertencias','consultar_atestados','registrar_atestados','consultar_ferias_folgas','gerenciar_ferias_folgas','consultar_agenda','gerenciar_eventos')
 and bigmais_exp.colaboradores_pode_v1(c.codigo,v.loja_id)
 and (pode or c.codigo in ('consultar_agenda','consultar_ferias_folgas'));
 return jsonb_build_object('pessoa',p_pessoa,'loja',v.loja_id,'hoje',hoje,'inicio_vinculo',v.inicio_vinculo,'acoes',acoes,
 'vigente',e.status='Ativo' and v.fim_vinculo is null and v.inicio_vinculo<=hoje and coalesce(v.loja_id=any(e.lojas_funcionais),false),
 'registros',(select coalesce(jsonb_agg(to_jsonb(q) order by q.data_inicio desc,q.criado_em desc),'[]'::jsonb) from (
 select r.id,r.tipo,r.data_inicio,r.data_fim,r.titulo,to_char(r.hora_inicio,'HH24:MI') hora_inicio,to_char(r.hora_fim,'HH24:MI') hora_fim,
 case when pode and (not r.compartilhar_agenda or 'consultar_registros_funcionais'=any(acoes)) then r.observacao else null end observacao,
 r.compartilhar_agenda,r.frequencia,r.repetir_ate,r.criado_em,r.ciclo_vinculo=v.criado_em ciclo_atual
 from bigmais_exp.colaboradores_registros r where r.pessoa_id=p_pessoa and r.loja_id=v.loja_id
 and bigmais_exp.registro_colaborador_acao_v1(r.tipo,r.compartilhar_agenda,false)=any(acoes)
 order by r.data_inicio desc,r.criado_em desc limit 200) q));
end;
$$;
create function bigmais_exp.colaboradores_registro_criar_v1(p_pessoa text,p_dados jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); v bigmais_exp.colaboradores_vinculos%rowtype; e bigmais_exp.entregadores%rowtype;
 hoje date:=(now() at time zone 'America/Sao_Paulo')::date; t text; di date; df date; obs text; tit text; hi time; hf time; compartilhar boolean; freq text; ate date; acao text; rid uuid; u text; evento boolean;
begin
 if a is null or p_pessoa is null or p_dados is null or jsonb_typeof(p_dados)<>'object' or length(p_dados::text)>5000 then raise exception using errcode='22023',message='Registro inválido.';end if;
 t:=p_dados->>'tipo';di:=(p_dados->>'data_inicio')::date;df:=nullif(p_dados->>'data_fim','')::date;
 obs:=btrim(coalesce(p_dados->>'observacao',''));tit:=nullif(btrim(coalesce(p_dados->>'titulo','')),'');
 compartilhar:=coalesce((p_dados->>'compartilhar_agenda')::boolean,false);freq:=coalesce(p_dados->>'frequencia','unica');ate:=nullif(p_dados->>'repetir_ate','')::date;
 evento:=coalesce(t in ('reuniao','alinhamento','treinamento','feedback','reconhecimento','compromisso','demanda','acompanhamento'),false);
 acao:=bigmais_exp.registro_colaborador_acao_v1(t,compartilhar,true);
 if acao is null or di is null or (df is not null and df<di) or length(obs)>500 or
   (compartilhar and t not in ('reuniao','alinhamento','treinamento','reconhecimento','compromisso','demanda')) or
   freq not in ('unica','diaria','semanal','quinzenal','mensal','anual') or (not compartilhar and freq<>'unica') or
   (ate is not null and (freq='unica' or ate<di)) then raise exception using errcode='22023',message='Confira categoria, datas e frequência.';end if;
 if evento then
  if tit is null or length(tit)>120 or coalesce(p_dados->>'hora_inicio','') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$' or coalesce(p_dados->>'hora_fim','') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$' then raise exception using errcode='22023',message='Confira título e horários.';end if;
  hi:=nullif(p_dados->>'hora_inicio','')::time;hf:=nullif(p_dados->>'hora_fim','')::time;
  if (hi is null)<>(hf is null) or (hi is not null and coalesce(df,di)=di and hf<=hi) then raise exception using errcode='22023',message='Confira os horários.';end if;
 else
  if tit is not null or coalesce(p_dados->>'hora_inicio','')<>'' or coalesce(p_dados->>'hora_fim','')<>'' then raise exception using errcode='22023',message='Detalhes de evento não se aplicam.';end if;
 end if;
 perform pg_advisory_xact_lock(902038,1);perform pg_advisory_xact_lock(902028,1);
 lock table bigmais_exp.acessos_entregador_exp in share mode;
 perform 1 from bigmais_exp.acessos_auth_exp x where x.auth_id=a or x.auth_id in (select auth_id from bigmais_exp.acessos_entregador_exp where entregador_id=p_pessoa) order by x.auth_id for update;
 perform 1 from bigmais_exp.entregadores x where x.id=p_pessoa or x.id in (select entregador_id from bigmais_exp.acessos_entregador_exp where auth_id=a) order by x.id for update;
 select * into v from bigmais_exp.colaboradores_vinculos where pessoa_id=p_pessoa for update;
 if not found or not bigmais_exp.colaboradores_pode_v1(acao,v.loja_id) or not bigmais_exp.registro_colaborador_alvo_v1(p_pessoa) then raise exception using errcode='42501',message='Registro não autorizado.';end if;
 select * into e from bigmais_exp.entregadores where id=p_pessoa;
 if e.status is distinct from 'Ativo' or v.fim_vinculo is not null or v.inicio_vinculo>hoje or not coalesce(v.loja_id=any(e.lojas_funcionais),false) or di<v.inicio_vinculo then raise exception using errcode='42501',message='Vínculo não vigente ou data anterior ao vínculo.';end if;
 if compartilhar and obs<>'' and not bigmais_exp.colaboradores_pode_v1('gerenciar_registros_funcionais',v.loja_id) then raise exception using errcode='42501',message='Observação privada exige permissão de registros funcionais.';end if;
 insert into bigmais_exp.colaboradores_registros(pessoa_id,loja_id,ciclo_vinculo,tipo,data_inicio,data_fim,observacao,titulo,hora_inicio,hora_fim,compartilhar_agenda,frequencia,repetir_ate,criado_por)
 values(p_pessoa,v.loja_id,v.criado_em,t,di,df,obs,tit,hi,hf,compartilhar,freq,ate,a) returning id into rid;
 select usuario_id into strict u from bigmais_exp.acessos_auth_exp where auth_id=a;
 insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) values(gen_random_uuid()::text,clock_timestamp(),u,'criar_registro_colaborador',rid::text,'OK');
 return jsonb_build_object('id',rid,'pessoa',p_pessoa);
end;
$$;
create function public.bigmais_exp_colaboradores_registros_listar_v1(p_pessoa text)
returns jsonb language sql stable security invoker set search_path='' as $$select bigmais_exp.colaboradores_registros_listar_v1(p_pessoa);$$;
create function public.bigmais_exp_colaboradores_registro_criar_v1(p_pessoa text,p_dados jsonb)
returns jsonb language sql security invoker set search_path='' as $$select bigmais_exp.colaboradores_registro_criar_v1(p_pessoa,p_dados);$$;
revoke all on function bigmais_exp.registro_colaborador_acao_v1(text,boolean,boolean),bigmais_exp.registro_colaborador_alvo_v1(text),bigmais_exp.colaboradores_registros_listar_v1(text),bigmais_exp.colaboradores_registro_criar_v1(text,jsonb),public.bigmais_exp_colaboradores_registros_listar_v1(text),public.bigmais_exp_colaboradores_registro_criar_v1(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.colaboradores_registros_listar_v1(text),bigmais_exp.colaboradores_registro_criar_v1(text,jsonb),public.bigmais_exp_colaboradores_registros_listar_v1(text),public.bigmais_exp_colaboradores_registro_criar_v1(text,jsonb) to authenticated;
