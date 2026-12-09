-- Encerramento imediato e retorno à mesma loja, preservando cada ciclo.
lock table bigmais_exp.colaboradores_vinculos in share row exclusive mode;
do $$begin
 if exists(select 1 from bigmais_exp.colaboradores_vinculos where fim_vinculo is not null)
 then raise exception 'Revisar semântica de datas legadas antes da migração.';end if;
end $$;
create table bigmais_exp.colaboradores_vinculos_historico (
 id uuid primary key default gen_random_uuid(),
 pessoa_id text not null references bigmais_exp.entregadores(id),
 loja_id text not null references bigmais_exp.lojas(id),
 inicio date not null,
 fim date not null check(fim>=inicio),
 criado_em timestamptz not null,
 criado_por uuid not null,
 encerrado_em timestamptz not null default clock_timestamp(),
 encerrado_por uuid not null
);
create index colaboradores_vinculos_historico_pessoa_idx on bigmais_exp.colaboradores_vinculos_historico(pessoa_id,encerrado_em desc);
alter table bigmais_exp.colaboradores_vinculos_historico enable row level security;
revoke all on bigmais_exp.colaboradores_vinculos_historico from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION bigmais_exp.funcionario_finalidades_v1(p_pessoa text)
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select array_remove(array[
    case when exists(select 1 from bigmais_exp.colaboradores_vinculos v where v.pessoa_id=e.id
      and (v.fim_vinculo is null or v.fim_vinculo > (now() at time zone 'America/Sao_Paulo')::date))
      then 'setor' end,
    case when exists(select 1 from bigmais_exp.acessos_entregador_exp v
      join bigmais_exp.acessos_auth_exp a on a.auth_id=v.auth_id
      where v.entregador_id=e.id and a.tipo_acesso in ('operacional','admin'))
      then 'usuario' end,
    case when exists(select 1 from bigmais_exp.acessos_entregador_exp v
      join bigmais_exp.acessos_auth_exp a on a.auth_id=v.auth_id
      where v.entregador_id=e.id and a.tipo_acesso='individual')
      then 'consulta' end,
    case when coalesce(e.atua_motorista,coalesce(e.tarifa_motorista>0,false) or coalesce(e.funcao='Motorista' and e.tarifa>0,false))
      then 'motorista' end,
    case when coalesce(e.atua_ajudante,coalesce(e.tarifa_ajudante>0,false) or coalesce(e.funcao='Ajudante' and e.tarifa>0,false))
      then 'ajudante' end,
    case when exists(select 1 from bigmais_exp.acessos_entregador_exp v
      join bigmais_exp.producao_habilitacoes_separador_v1 h on h.auth_id=v.auth_id and h.habilitado
      where v.entregador_id=e.id) then 'separacao' end
  ]::text[],null::text)
  from bigmais_exp.entregadores e where e.id=p_pessoa;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.colaboradores_equipe_listar_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    v_ator uuid := auth.uid();
    v_admin boolean;
    v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
    if v_ator is null or not exists(select 1 from bigmais_exp.lojas l
       where bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',l.id)) then
        raise exception using errcode='42501',message='Consulta de colaboradores não autorizada.';
    end if;
    v_admin := bigmais_exp.raiz54(v_ator);
    return jsonb_build_object(
        'lojas',(select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'rotulo','Loja '||l.numero||' - '||l.nome)
            order by l.numero),'[]'::jsonb) from bigmais_exp.lojas l
            where bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',l.id)),
        'equipe',(select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'nome',q.nome,'cargo',q.cargo,
            'loja',q.loja,'situacao',q.situacao,'inicio',q.inicio,'fim',q.fim,'revisao',case when v_admin then q.revisao else null end,
            'historico',case when v_admin then (select coalesce(jsonb_agg(jsonb_build_object('inicio',h.inicio,'fim',h.fim,'encerrado_em',h.encerrado_em) order by h.encerrado_em desc),'[]'::jsonb) from (select * from bigmais_exp.colaboradores_vinculos_historico h where h.pessoa_id=q.id order by h.encerrado_em desc limit 50) h) else '[]'::jsonb end)
            order by q.nome,q.id),'[]'::jsonb)
            from (select e.id,e.nome,coalesce(e.cargo_profissional,'') cargo,v.loja_id loja,
                e.status situacao,v.inicio_vinculo inicio,v.fim_vinculo fim,md5(to_jsonb(v)::text) revisao
                from bigmais_exp.colaboradores_vinculos v
                join bigmais_exp.entregadores e on e.id=v.pessoa_id
                where bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',v.loja_id)
                  and (v_admin or v.loja_id=any(e.lojas_funcionais))
                order by e.nome,e.id limit 250) q),
        'pode_vincular',v_admin,
        'candidatos',case when v_admin then
            (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'nome',q.nome,'chapa',q.chapa,
             'cargo',q.cargo_profissional,'lojas',q.lojas_funcionais,'revisao',md5(to_jsonb(q)::text))
             order by q.nome,q.id),'[]'::jsonb)
             from (select e.* from bigmais_exp.entregadores e where e.status='Ativo'
                and cardinality(e.lojas_funcionais)>0
                and not exists(select 1 from bigmais_exp.colaboradores_vinculos v where v.pessoa_id=e.id)
                order by e.nome,e.id limit 250) q)
            else '[]'::jsonb end,
        'hoje',v_hoje,'limite',250);
end;
$function$;

create function bigmais_exp.colaboradores_situacao_vinculo_v1(p_pessoa text,p_revisao text,p_acao text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 a uuid:=auth.uid();
 v bigmais_exp.colaboradores_vinculos%rowtype;
 e bigmais_exp.entregadores%rowtype;
 u text;
 hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
 if a is null or not bigmais_exp.raiz54(a) then
  raise exception using errcode='42501',message='Operação restrita ao administrador principal.';
 end if;
 if p_pessoa is null or p_revisao is null or p_revisao !~ '^[0-9a-f]{32}$' or p_acao is null or p_acao not in ('encerrar','reativar') then
  raise exception using errcode='22023',message='Operação inválida.';
 end if;
 perform pg_advisory_xact_lock(902038,1);
 perform pg_advisory_xact_lock(902028,1);
 perform 1 from bigmais_exp.acessos_auth_exp x where x.auth_id=a for update;
 select * into e from bigmais_exp.entregadores x where x.id=p_pessoa for update;
 if not found then raise exception using errcode='42501',message='Pessoa indisponível.';end if;
 select * into v from bigmais_exp.colaboradores_vinculos x where x.pessoa_id=p_pessoa for update;
 if not found or not bigmais_exp.raiz54(a) or not bigmais_exp.colaboradores_pode_v1(
   case when p_acao='encerrar' then 'inativar_vinculo_colaborador' else 'vincular_colaboradores' end,v.loja_id) then
  raise exception using errcode='42501',message='Vínculo indisponível ou sessão inválida.';
 end if;
 if md5(to_jsonb(v)::text) is distinct from p_revisao then
  raise exception using errcode='40001',message='Vínculo alterado. Atualize a equipe.';
 end if;
 if p_acao='encerrar' then
  if v.fim_vinculo is not null or v.inicio_vinculo>hoje then
   raise exception using errcode='22023',message='Vínculo não está aberto.';
  end if;
  insert into bigmais_exp.colaboradores_vinculos_historico(pessoa_id,loja_id,inicio,fim,criado_em,criado_por,encerrado_por)
  values(v.pessoa_id,v.loja_id,v.inicio_vinculo,hoje,v.criado_em,v.criado_por,a);
  update bigmais_exp.colaboradores_vinculos set fim_vinculo=hoje where pessoa_id=p_pessoa;
  perform bigmais_exp.funcionario_exigir_finalidade_v1(p_pessoa);
 else
  if v.fim_vinculo is null or v.fim_vinculo>hoje or e.status is distinct from 'Ativo'
     or not coalesce(v.loja_id=any(e.lojas_funcionais),false) then
   raise exception using errcode='22023',message='Reativação exige funcionário ativo e loja original habilitada.';
  end if;
  update bigmais_exp.colaboradores_vinculos set inicio_vinculo=hoje,fim_vinculo=null,criado_em=clock_timestamp(),criado_por=a where pessoa_id=p_pessoa;
 end if;
 select usuario_id into strict u from bigmais_exp.acessos_auth_exp where auth_id=a;
 insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 values(gen_random_uuid()::text,clock_timestamp(),u,p_acao||'_vinculo_colaborador',p_pessoa,'OK');
 return jsonb_build_object('id',p_pessoa,'acao',p_acao);
end;
$$;
create function public.bigmais_exp_colaboradores_situacao_vinculo_v1(p_pessoa text,p_revisao text,p_acao text)
returns jsonb language sql security invoker set search_path = '' as $$
 select bigmais_exp.colaboradores_situacao_vinculo_v1(p_pessoa,p_revisao,p_acao);
$$;
revoke all on function bigmais_exp.colaboradores_situacao_vinculo_v1(text,text,text),public.bigmais_exp_colaboradores_situacao_vinculo_v1(text,text,text) from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.colaboradores_situacao_vinculo_v1(text,text,text),public.bigmais_exp_colaboradores_situacao_vinculo_v1(text,text,text) to authenticated;
comment on column bigmais_exp.colaboradores_vinculos.fim_vinculo is 'Data civil de encerramento (exclusiva): a partir desta data o vínculo não está vigente.';
