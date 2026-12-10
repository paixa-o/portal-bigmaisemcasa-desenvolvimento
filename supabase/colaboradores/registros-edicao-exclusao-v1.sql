-- Edição e exclusão lógica dos registros funcionais. Sem novos privilégios de negócio.
alter table bigmais_exp.colaboradores_registros
 add column alterado_em timestamptz,
 add column excluido_em timestamptz,
 add column excluido_por uuid;
create table bigmais_exp.colaboradores_registros_historico_v1 (
 id uuid primary key default gen_random_uuid(),
 registro_id uuid not null references bigmais_exp.colaboradores_registros(id),
 acao text not null check(acao in ('editar','excluir')),
 anterior jsonb not null,
 criado_em timestamptz not null default clock_timestamp(),
 criado_por uuid not null
);
create index colaboradores_registros_hist_registro_idx on bigmais_exp.colaboradores_registros_historico_v1(registro_id,criado_em desc);
alter table bigmais_exp.colaboradores_registros_historico_v1 enable row level security;
revoke all on bigmais_exp.colaboradores_registros_historico_v1 from public,anon,authenticated,service_role;

-- O registro pode conter observação privada além da projeção compartilhada.
-- Nesse caso são necessárias também as permissões de consulta e gestão privadas.
create function bigmais_exp.registro_pode_alterar_v1(r bigmais_exp.colaboradores_registros,pode boolean,acoes text[])
returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce(pode and r.excluido_em is null
 and bigmais_exp.registro_colaborador_acao_v1(r.tipo,r.compartilhar_agenda,false)=any(acoes)
 and bigmais_exp.registro_colaborador_acao_v1(r.tipo,r.compartilhar_agenda,true)=any(acoes)
 and (not r.compartilhar_agenda or coalesce(r.observacao,'')='' or
 ('consultar_registros_funcionais'=any(acoes) and 'gerenciar_registros_funcionais'=any(acoes))),false);
$$;
revoke all on function bigmais_exp.registro_pode_alterar_v1(bigmais_exp.colaboradores_registros,boolean,text[]) from public,anon,authenticated,service_role;

create function bigmais_exp.colaboradores_registro_alterar_v1(p_registro uuid,p_revisao uuid,p_acao text,p_dados jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); r bigmais_exp.colaboradores_registros%rowtype;
 v bigmais_exp.colaboradores_vinculos%rowtype; e bigmais_exp.entregadores%rowtype;
 pessoa text; acoes text[]; inicio_ciclo date; fim_ciclo date;
 t text; di date; df date; obs text; tit text; hi time; hf time; compartilhar boolean; freq text; ate date; acao text; u text; evento boolean;
begin
 if a is null or p_registro is null or p_revisao is null or p_acao is null or p_acao not in ('editar','excluir')
 or (p_acao='editar' and (p_dados is null or jsonb_typeof(p_dados)<>'object' or length(p_dados::text)>5000))
 or (p_acao='excluir' and p_dados is not null) then raise exception using errcode='22023',message='Operação inválida.';end if;
 perform pg_advisory_xact_lock(902038,1);perform pg_advisory_xact_lock(902028,1);
 lock table bigmais_exp.acessos_entregador_exp in share mode;
 select pessoa_id into pessoa from bigmais_exp.colaboradores_registros where id=p_registro;
 if not found then raise exception using errcode='42501',message='Registro indisponível.';end if;
 perform 1 from bigmais_exp.acessos_auth_exp x where x.auth_id=a or x.auth_id in (select auth_id from bigmais_exp.acessos_entregador_exp where entregador_id=pessoa) order by x.auth_id for update;
 perform 1 from bigmais_exp.entregadores x where x.id=pessoa or x.id in (select entregador_id from bigmais_exp.acessos_entregador_exp where auth_id=a) order by x.id for update;
 select * into v from bigmais_exp.colaboradores_vinculos where pessoa_id=pessoa for update;
 select * into r from bigmais_exp.colaboradores_registros where id=p_registro for update;
 select * into e from bigmais_exp.entregadores where id=pessoa;
 if v.pessoa_id is null or r.id is null or e.id is null or r.loja_id is distinct from v.loja_id
 or (not bigmais_exp.raiz54(a) and not coalesce(r.loja_id=any(e.lojas_funcionais),false))
 or not bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',r.loja_id)
 or not bigmais_exp.registro_colaborador_alvo_v1(pessoa) then raise exception using errcode='42501',message='Registro não autorizado.';end if;
 select coalesce(array_agg(c.codigo),'{}') into acoes from bigmais_exp.catalogo_permissoes_exp c
 where bigmais_exp.colaboradores_pode_v1(c.codigo,r.loja_id);
 if not bigmais_exp.registro_pode_alterar_v1(r,true,acoes) then raise exception using errcode='42501',message='Registro não autorizado.';end if;
 if r.agenda_revisao is distinct from p_revisao then raise exception using errcode='40001',message='Registro alterado. Atualize antes de continuar.';end if;
 if p_acao='editar' then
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

 if not coalesce(acao=any(acoes),false) or not coalesce(bigmais_exp.registro_colaborador_acao_v1(t,compartilhar,false)=any(acoes),false)
 or (compartilhar and obs<>'' and not ('gerenciar_registros_funcionais'=any(acoes) and 'consultar_registros_funcionais'=any(acoes)))
 then raise exception using errcode='42501',message='Categoria ou observação não autorizada.';end if;
 if r.ciclo_vinculo=v.criado_em then inicio_ciclo:=v.inicio_vinculo;fim_ciclo:=v.fim_vinculo;
 else select h.inicio,h.fim into inicio_ciclo,fim_ciclo from bigmais_exp.colaboradores_vinculos_historico h
 where h.pessoa_id=pessoa and h.loja_id=r.loja_id and h.criado_em=r.ciclo_vinculo order by h.encerrado_em desc limit 1;end if;
 if inicio_ciclo is null or di<inicio_ciclo or (fim_ciclo is not null and
 ((di>=fim_ciclo and di is distinct from r.data_inicio) or (df>=fim_ciclo and df is distinct from r.data_fim)))
 then raise exception using errcode='22023',message='Confira as datas do vínculo original.';end if;
 -- Exceções já registradas na agenda não podem ser deslocadas silenciosamente.
 if exists(select 1 from bigmais_exp.agenda_alteracoes_v1 z where z.registro_id=r.id) and
 (t,di,df,compartilhar,freq,ate) is distinct from (r.tipo,r.data_inicio,r.data_fim,r.compartilhar_agenda,r.frequencia,r.repetir_ate)
 then raise exception using errcode='22023',message='Este evento já tem alterações na agenda. Preserve tipo, datas e recorrência ou exclua o registro e crie outro.';end if;
 end if;
 insert into bigmais_exp.colaboradores_registros_historico_v1(registro_id,acao,anterior,criado_por) values(r.id,p_acao,to_jsonb(r),a);
 if p_acao='excluir' then
 update bigmais_exp.colaboradores_registros set excluido_em=clock_timestamp(),excluido_por=a,alterado_em=clock_timestamp(),agenda_revisao=gen_random_uuid() where id=r.id;
 else
 update bigmais_exp.colaboradores_registros set tipo=t,data_inicio=di,data_fim=df,observacao=obs,titulo=tit,hora_inicio=hi,hora_fim=hf,
 compartilhar_agenda=compartilhar,frequencia=freq,repetir_ate=ate,alterado_em=clock_timestamp(),agenda_revisao=gen_random_uuid() where id=r.id;
 end if;
 select usuario_id into strict u from bigmais_exp.acessos_auth_exp where auth_id=a;
 insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 values(gen_random_uuid()::text,clock_timestamp(),u,p_acao||'_registro_colaborador',r.id::text,'OK');
 return jsonb_build_object('id',r.id,'pessoa',pessoa,'acao',p_acao);
end;
$$;
create function public.bigmais_exp_colaboradores_registro_alterar_v1(p_registro uuid,p_revisao uuid,p_acao text,p_dados jsonb)
returns jsonb language sql security invoker set search_path='' as $$select bigmais_exp.colaboradores_registro_alterar_v1(p_registro,p_revisao,p_acao,p_dados);$$;
revoke all on function bigmais_exp.colaboradores_registro_alterar_v1(uuid,uuid,text,jsonb),public.bigmais_exp_colaboradores_registro_alterar_v1(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.colaboradores_registro_alterar_v1(uuid,uuid,text,jsonb),public.bigmais_exp_colaboradores_registro_alterar_v1(uuid,uuid,text,jsonb) to authenticated;

CREATE OR REPLACE FUNCTION bigmais_exp.colaboradores_registros_listar_v1(p_pessoa text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 r.compartilhar_agenda,r.frequencia,r.repetir_ate,r.criado_em,r.ciclo_vinculo=v.criado_em ciclo_atual,
 r.alterado_em,
 bigmais_exp.registro_pode_alterar_v1(r,pode,acoes) pode_alterar,
 case when bigmais_exp.registro_pode_alterar_v1(r,pode,acoes) then r.agenda_revisao else null end revisao,
 case when r.ciclo_vinculo=v.criado_em then v.inicio_vinculo else (select min(h.inicio) from bigmais_exp.colaboradores_vinculos_historico h where h.pessoa_id=r.pessoa_id and h.loja_id=r.loja_id and h.criado_em=r.ciclo_vinculo) end inicio_edicao,
 case when r.compartilhar_agenda then (select count(*) from bigmais_exp.agenda_alteracoes_v1 a where a.registro_id=r.id) else 0 end agenda_alteracoes,
 case when r.compartilhar_agenda then (select min(a.data_ref) from bigmais_exp.agenda_alteracoes_v1 a where a.registro_id=r.id and a.escopo='serie' and a.acao='cancelar') else null end agenda_cancelada_desde
 from bigmais_exp.colaboradores_registros r where r.pessoa_id=p_pessoa and r.loja_id=v.loja_id and r.excluido_em is null
 and bigmais_exp.registro_colaborador_acao_v1(r.tipo,r.compartilhar_agenda,false)=any(acoes)
 order by r.data_inicio desc,r.criado_em desc limit 200) q));
end;
$function$;


CREATE OR REPLACE FUNCTION bigmais_exp.agenda_operacional_listar_v1(p_inicio date, p_fim date, p_loja text, p_categoria text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare lojas jsonb; itens jsonb; hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if auth.uid() is null then raise exception using errcode='42501',message='Agenda não autorizada.';end if;
 if p_inicio is null or p_fim is null or p_inicio<date '0001-01-01' or p_fim>date '9999-12-31' or p_fim<p_inicio or p_fim-p_inicio>366
 or p_categoria is null or p_categoria not in ('todos','evento','ferias','folga') then raise exception using errcode='22023',message='Confira o período (até 367 dias) e a categoria.';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'rotulo','Loja '||l.numero||' - '||l.nome) order by l.numero),'[]'::jsonb)
 into lojas from bigmais_exp.lojas l where bigmais_exp.colaboradores_pode_v1('consultar_agenda',l.id);
 if jsonb_array_length(lojas)=0 or (p_loja is not null and not exists(select 1 from jsonb_array_elements(lojas) x where x->>'id'=p_loja)) then
 raise exception using errcode='42501',message='Agenda ou loja não autorizada.';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.inicio,q.hora_inicio nulls first,q.nome,q.registro),'[]'::jsonb) into itens from (
 select r.id registro,e.nome,r.loja_id loja,
 case when r.tipo in ('ferias','folga') then r.tipo else 'evento' end categoria,
 case when r.tipo='ferias' then 'Férias' when r.tipo='folga' then 'Folga' else coalesce(aj.titulo,r.titulo) end titulo,
 r.tipo,o.inicio,o.fim,to_char(case when aj.editada then aj.hora_inicio else r.hora_inicio end,'HH24:MI') hora_inicio,to_char(case when aj.editada then aj.hora_fim else r.hora_fim end,'HH24:MI') hora_fim,r.frequencia,r.repetir_ate,
 (r.compartilhar_agenda and o.inicio>=hoje and bigmais_exp.colaboradores_pode_v1('gerenciar_eventos',r.loja_id) and bigmais_exp.registro_colaborador_alvo_v1(r.pessoa_id)) pode_editar,
 case when r.compartilhar_agenda and o.inicio>=hoje and bigmais_exp.colaboradores_pode_v1('gerenciar_eventos',r.loja_id) and bigmais_exp.registro_colaborador_alvo_v1(r.pessoa_id) then r.agenda_revisao else null end revisao
 from bigmais_exp.colaboradores_registros r
 join bigmais_exp.colaboradores_vinculos v on v.pessoa_id=r.pessoa_id and v.loja_id=r.loja_id and v.criado_em=r.ciclo_vinculo
 join bigmais_exp.entregadores e on e.id=v.pessoa_id
 cross join lateral bigmais_exp.agenda_ocorrencias_v1(r.data_inicio,coalesce(r.data_fim,r.data_inicio),r.frequencia,r.repetir_ate,p_inicio,p_fim) o
 cross join lateral bigmais_exp.agenda_ajuste_v1(r.id,o.inicio) aj
 where r.excluido_em is null and not aj.cancelada and e.status='Ativo' and v.inicio_vinculo<=hoje and v.fim_vinculo is null and r.loja_id=any(e.lojas_funcionais)
 and r.data_inicio<=p_fim and (r.tipo in ('ferias','folga') or (r.compartilhar_agenda and r.tipo in ('reuniao','alinhamento','treinamento','reconhecimento','compromisso','demanda')))
 and exists(select 1 from jsonb_array_elements(lojas) x where x->>'id'=r.loja_id)
 and (p_loja is null or r.loja_id=p_loja)
 and (p_categoria='todos' or p_categoria=case when r.tipo in ('ferias','folga') then r.tipo else 'evento' end)
 limit 2001
 ) q;
 if jsonb_array_length(itens)>2000 then raise exception using errcode='22023',message='Muitas ocorrências. Reduza o período ou filtre a loja.';end if;
 return jsonb_build_object('lojas',lojas,'itens',itens,'inicio',p_inicio,'fim',p_fim,'hoje',hoje);
end;
$function$;

create or replace function bigmais_exp.agenda_evento_alterar_v1(p_registro uuid,p_revisao uuid,p_data date,p_escopo text,p_acao text,p_titulo text,p_hora_inicio text,p_hora_fim text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); r bigmais_exp.colaboradores_registros%rowtype; v bigmais_exp.colaboradores_vinculos%rowtype; e bigmais_exp.entregadores%rowtype;
 hoje date:=(now() at time zone 'America/Sao_Paulo')::date; pessoa text; ref date; hi time; hf time; tit text; u text;
begin
 if a is null or p_registro is null or p_revisao is null or p_data is null or p_data<hoje or p_data>date '9999-12-31'
 or p_escopo is null or p_escopo not in ('ocorrencia','serie') or p_acao is null or p_acao not in ('editar','cancelar') then raise exception using errcode='22023',message='Operação inválida. Somente eventos de hoje em diante.';end if;
 perform pg_advisory_xact_lock(902038,1);perform pg_advisory_xact_lock(902028,1);
 lock table bigmais_exp.acessos_entregador_exp in share mode;
 select pessoa_id into pessoa from bigmais_exp.colaboradores_registros where id=p_registro;
 if not found then raise exception using errcode='42501',message='Evento indisponível.';end if;
 perform 1 from bigmais_exp.acessos_auth_exp x where x.auth_id=a or x.auth_id in (select auth_id from bigmais_exp.acessos_entregador_exp where entregador_id=pessoa) order by x.auth_id for update;
 perform 1 from bigmais_exp.entregadores x where x.id=pessoa or x.id in (select entregador_id from bigmais_exp.acessos_entregador_exp where auth_id=a) order by x.id for update;
 select * into v from bigmais_exp.colaboradores_vinculos where pessoa_id=pessoa for update;
 select * into r from bigmais_exp.colaboradores_registros where id=p_registro for update;
 select * into e from bigmais_exp.entregadores where id=pessoa;
 if v.pessoa_id is null or r.id is null or r.excluido_em is not null or e.status is distinct from 'Ativo' or v.fim_vinculo is not null or v.inicio_vinculo>hoje or
 r.ciclo_vinculo is distinct from v.criado_em or r.loja_id is distinct from v.loja_id or not coalesce(r.loja_id=any(e.lojas_funcionais),false) or
 not r.compartilhar_agenda or r.tipo not in ('reuniao','alinhamento','treinamento','reconhecimento','compromisso','demanda') or
 not bigmais_exp.colaboradores_pode_v1('gerenciar_eventos',r.loja_id) or not bigmais_exp.registro_colaborador_alvo_v1(pessoa)
 then raise exception using errcode='42501',message='Evento não autorizado.';end if;
 if r.agenda_revisao is distinct from p_revisao then raise exception using errcode='40001',message='Evento alterado. Atualize a agenda.';end if;
 if not exists(select 1 from bigmais_exp.agenda_ocorrencias_v1(r.data_inicio,coalesce(r.data_fim,r.data_inicio),r.frequencia,r.repetir_ate,p_data,p_data) o where o.inicio=p_data)
 or exists(select 1 from bigmais_exp.agenda_ajuste_v1(r.id,p_data) x where x.cancelada)
 or (p_escopo='serie' and r.frequencia='unica') then raise exception using errcode='22023',message='Ocorrência ou série indisponível.';end if;
 if p_acao='editar' then
 tit:=nullif(btrim(coalesce(p_titulo,'')),'');
 if tit is null or length(tit)>120 or coalesce(p_hora_inicio,'') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$' or coalesce(p_hora_fim,'') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$' then raise exception using errcode='22023',message='Confira título e horários.';end if;
 hi:=nullif(p_hora_inicio,'')::time;hf:=nullif(p_hora_fim,'')::time;
 if (hi is null)<>(hf is null) or (hi is not null and coalesce(r.data_fim,r.data_inicio)=r.data_inicio and hf<=hi) then raise exception using errcode='22023',message='Confira os horários.';end if;
 elsif p_titulo is not null or p_hora_inicio is not null or p_hora_fim is not null then raise exception using errcode='22023',message='Cancelamento não recebe detalhes.';end if;
 ref:=case when p_escopo='serie' then hoje else p_data end;
 insert into bigmais_exp.agenda_alteracoes_v1(registro_id,escopo,acao,data_ref,titulo,hora_inicio,hora_fim,criado_por)
 values(r.id,p_escopo,p_acao,ref,tit,hi,hf,a);
 update bigmais_exp.colaboradores_registros set agenda_revisao=gen_random_uuid() where id=r.id;
 select usuario_id into strict u from bigmais_exp.acessos_auth_exp where auth_id=a;
 insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 values(gen_random_uuid()::text,clock_timestamp(),u,p_acao||'_evento_'||p_escopo,r.id::text,'OK');
 return jsonb_build_object('registro',r.id,'acao',p_acao,'escopo',p_escopo);
end;
$$;

