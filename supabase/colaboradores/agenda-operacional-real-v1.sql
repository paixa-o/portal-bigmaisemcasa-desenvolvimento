-- Agenda operacional: projeção mínima das ocorrências, sem observações privadas.
-- Recorrências civis, sem duplicar os registros de origem.
alter table bigmais_exp.colaboradores_registros add constraint colaboradores_registros_datas_agenda_v1 check(
 not compartilhar_agenda or (
 data_inicio between date '0001-01-01' and date '9999-12-31'
 and coalesce(data_fim,data_inicio) between data_inicio and date '9999-12-31'
 and (repetir_ate is null or repetir_ate<=date '9999-12-31')
 and (frequencia='unica' or coalesce(data_fim,data_inicio)-data_inicio<=366)
 ));
-- Evita expansão desnecessária de séries únicas e de afastamentos longos.
create function bigmais_exp.agenda_ocorrencias_v1(p_data date,p_final date,p_freq text,p_ate date,p_inicio date,p_fim date)
returns table(inicio date,fim date) language plpgsql immutable security invoker set search_path='' as $$
begin
 if p_freq='unica' then
  if p_data<=p_fim and p_final>=p_inicio then return query select p_data,p_final;end if;
  return;
 end if;
 if p_final-p_data not between 0 and 366 then raise exception using errcode='22023',message='Duração de evento recorrente inválida.';end if;
 return query select d.dia,d.dia+(p_final-p_data)
 from (select p_data+n as dia from generate_series(greatest(0,p_inicio-p_data-(p_final-p_data)),least(p_fim,coalesce(p_ate,p_fim))-p_data) n) d
 where case p_freq
 when 'diaria' then true
 when 'semanal' then (d.dia-p_data)%7=0
 when 'quinzenal' then (d.dia-p_data)%15=0
 when 'mensal' then extract(day from d.dia)=least(extract(day from p_data),extract(day from (date_trunc('month',d.dia::timestamp)+interval '1 month - 1 day')))
 when 'anual' then extract(month from d.dia)=extract(month from p_data) and extract(day from d.dia)=least(extract(day from p_data),extract(day from (date_trunc('month',d.dia::timestamp)+interval '1 month - 1 day')))
 else false end;
end;
$$;
create function bigmais_exp.agenda_operacional_listar_v1(p_inicio date,p_fim date,p_loja text,p_categoria text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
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
 case when r.tipo='ferias' then 'Férias' when r.tipo='folga' then 'Folga' else r.titulo end titulo,
 r.tipo,o.inicio,o.fim,to_char(r.hora_inicio,'HH24:MI') hora_inicio,to_char(r.hora_fim,'HH24:MI') hora_fim,r.frequencia,r.repetir_ate
 from bigmais_exp.colaboradores_registros r
 join bigmais_exp.colaboradores_vinculos v on v.pessoa_id=r.pessoa_id and v.loja_id=r.loja_id and v.criado_em=r.ciclo_vinculo
 join bigmais_exp.entregadores e on e.id=v.pessoa_id
 cross join lateral bigmais_exp.agenda_ocorrencias_v1(r.data_inicio,coalesce(r.data_fim,r.data_inicio),r.frequencia,r.repetir_ate,p_inicio,p_fim) o
 where e.status='Ativo' and v.inicio_vinculo<=hoje and v.fim_vinculo is null and r.loja_id=any(e.lojas_funcionais)
 and r.data_inicio<=p_fim and (r.tipo in ('ferias','folga') or (r.compartilhar_agenda and r.tipo in ('reuniao','alinhamento','treinamento','reconhecimento','compromisso','demanda')))
 and exists(select 1 from jsonb_array_elements(lojas) x where x->>'id'=r.loja_id)
 and (p_loja is null or r.loja_id=p_loja)
 and (p_categoria='todos' or p_categoria=case when r.tipo in ('ferias','folga') then r.tipo else 'evento' end)
 limit 2001
 ) q;
 if jsonb_array_length(itens)>2000 then raise exception using errcode='22023',message='Muitas ocorrências. Reduza o período ou filtre a loja.';end if;
 return jsonb_build_object('lojas',lojas,'itens',itens,'inicio',p_inicio,'fim',p_fim,'hoje',hoje);
end;
$$;
create function public.bigmais_exp_agenda_operacional_listar_v1(p_inicio date,p_fim date,p_loja text,p_categoria text)
returns jsonb language sql stable security invoker set search_path='' as $$select bigmais_exp.agenda_operacional_listar_v1(p_inicio,p_fim,p_loja,p_categoria);$$;
revoke all on function bigmais_exp.agenda_ocorrencias_v1(date,date,text,date,date,date),bigmais_exp.agenda_operacional_listar_v1(date,date,text,text),public.bigmais_exp_agenda_operacional_listar_v1(date,date,text,text) from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.agenda_operacional_listar_v1(date,date,text,text),public.bigmais_exp_agenda_operacional_listar_v1(date,date,text,text) to authenticated;
