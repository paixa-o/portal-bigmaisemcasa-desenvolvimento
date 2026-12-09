-- Consulta inicial real da equipe e vínculo de pessoa existente.
-- Sem criação de identidade, acesso a ocorrências, alterações de conta ou tarifas.
create function bigmais_exp.colaboradores_equipe_listar_v1()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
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
            'loja',q.loja,'situacao',q.situacao,'inicio',q.inicio,'fim',q.fim)
            order by q.nome,q.id),'[]'::jsonb)
            from (select e.id,e.nome,coalesce(e.cargo_profissional,'') cargo,v.loja_id loja,
                e.status situacao,v.inicio_vinculo inicio,v.fim_vinculo fim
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
$$;

create function bigmais_exp.colaboradores_vincular_existente_v1(p_pessoa text,p_loja text,p_revisao text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    v_ator uuid := auth.uid();
    v_e bigmais_exp.entregadores%rowtype;
    v_usuario text;
    v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
    if v_ator is null or not bigmais_exp.raiz54(v_ator)
       or not bigmais_exp.colaboradores_pode_v1('vincular_colaboradores',p_loja) then
        raise exception using errcode='42501',message='Vínculo inicial restrito ao administrador principal.';
    end if;
    if p_pessoa is null or p_loja is null or p_revisao is null or p_revisao !~ '^[0-9a-f]{32}$' then
        raise exception using errcode='22023',message='Selecione funcionário e loja.';
    end if;
    perform pg_advisory_xact_lock(902038,1);
    perform pg_advisory_xact_lock(902028,1);
    perform 1 from bigmais_exp.acessos_auth_exp a where a.auth_id=v_ator for update;
    select * into v_e from bigmais_exp.entregadores e where e.id=p_pessoa for update;
    if not found or v_e.status is distinct from 'Ativo' or not coalesce(p_loja=any(v_e.lojas_funcionais),false)
       or not bigmais_exp.raiz54(v_ator) or not bigmais_exp.colaboradores_pode_v1('vincular_colaboradores',p_loja) then
        raise exception using errcode='42501',message='Funcionário ou loja indisponível.';
    end if;
    if md5(to_jsonb(v_e)::text) is distinct from p_revisao then
        raise exception using errcode='40001',message='Cadastro alterado. Atualize a lista.';
    end if;
    if exists(select 1 from bigmais_exp.colaboradores_vinculos v where v.pessoa_id=p_pessoa) then
        raise exception using errcode='23505',message='Já existe vínculo setorial. Atualize a lista.';
    end if;
    insert into bigmais_exp.colaboradores_vinculos(pessoa_id,loja_id,inicio_vinculo,criado_por)
    values(p_pessoa,p_loja,v_hoje,v_ator);
    select usuario_id into strict v_usuario from bigmais_exp.acessos_auth_exp where auth_id=v_ator;
    insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
    values(gen_random_uuid()::text,clock_timestamp(),v_usuario,'vincular_colaborador',p_pessoa,'OK');
    return jsonb_build_object('id',p_pessoa,'loja',p_loja,'inicio',v_hoje);
end;
$$;

create function public.bigmais_exp_colaboradores_equipe_listar_v1()
returns jsonb language sql stable security invoker set search_path = '' as $$
    select bigmais_exp.colaboradores_equipe_listar_v1();
$$;
create function public.bigmais_exp_colaboradores_vincular_existente_v1(p_pessoa text,p_loja text,p_revisao text)
returns jsonb language sql security invoker set search_path = '' as $$
    select bigmais_exp.colaboradores_vincular_existente_v1(p_pessoa,p_loja,p_revisao);
$$;
revoke all on function bigmais_exp.colaboradores_equipe_listar_v1(),
    bigmais_exp.colaboradores_vincular_existente_v1(text,text,text),
    public.bigmais_exp_colaboradores_equipe_listar_v1(),
    public.bigmais_exp_colaboradores_vincular_existente_v1(text,text,text)
    from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.colaboradores_equipe_listar_v1(),
    bigmais_exp.colaboradores_vincular_existente_v1(text,text,text),
    public.bigmais_exp_colaboradores_equipe_listar_v1(),
    public.bigmais_exp_colaboradores_vincular_existente_v1(text,text,text) to authenticated;
