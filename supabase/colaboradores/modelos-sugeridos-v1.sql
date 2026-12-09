-- Modelos funcionais são sugestões explícitas, não concessões de acesso.
create table bigmais_exp.colaboradores_modelos_permissoes (
    modelo_id uuid primary key references bigmais_exp.modelos_perfil_exp(id) on delete cascade,
    acoes text[] not null default '{}',
    revisao uuid not null default gen_random_uuid(),
    atualizado_em timestamptz not null default now(),
    atualizado_por uuid not null
);
alter table bigmais_exp.colaboradores_modelos_permissoes enable row level security;
revoke all on bigmais_exp.colaboradores_modelos_permissoes from public, anon, authenticated, service_role;

create function bigmais_exp.colaboradores_modelo_listar_v1(p_modelo uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
    v_ator uuid := bigmais_exp.colaboradores_admin_exigir_v1();
    v_modelo bigmais_exp.modelos_perfil_exp%rowtype;
    v_config bigmais_exp.colaboradores_modelos_permissoes%rowtype;
begin
    select * into v_modelo from bigmais_exp.modelos_perfil_exp where id=p_modelo and ativo;
    if not found then raise exception using errcode='42501', message='Perfil ativo indisponível.'; end if;
    select * into v_config from bigmais_exp.colaboradores_modelos_permissoes where modelo_id=p_modelo;
    return jsonb_build_object('id',v_modelo.id,'nome',v_modelo.nome,
        'revisao_perfil',v_modelo.revisao,
        'revisao',coalesce(v_config.revisao,'00000000-0000-0000-0000-000000000000'::uuid),
        'acoes',coalesce(to_jsonb(v_config.acoes),'[]'::jsonb),
        'catalogo',(select jsonb_agg(to_jsonb(c) order by c.codigo) from bigmais_exp.colaboradores_catalogo_permissoes c));
end;
$$;

create function bigmais_exp.colaboradores_modelo_salvar_v1(p_modelo uuid,p_revisao_perfil uuid,p_revisao uuid,p_acoes text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    v_ator uuid := bigmais_exp.colaboradores_admin_exigir_v1();
    v_modelo bigmais_exp.modelos_perfil_exp%rowtype;
    v_config bigmais_exp.colaboradores_modelos_permissoes%rowtype;
    v_acoes text[];
begin
    if p_modelo is null or p_revisao_perfil is null or p_revisao is null or p_acoes is null
      or cardinality(p_acoes)>18 or array_position(p_acoes,null::text) is not null
      or cardinality(p_acoes)<>(select count(distinct x) from unnest(p_acoes) x) then
        raise exception using errcode='22023',message='Configuração inválida.';
    end if;
    select * into v_modelo from bigmais_exp.modelos_perfil_exp where id=p_modelo for update;
    if not found or not v_modelo.ativo then raise exception using errcode='42501',message='Perfil ativo indisponível.'; end if;
    perform bigmais_exp.colaboradores_admin_exigir_v1();
    if v_modelo.revisao is distinct from p_revisao_perfil then
        raise exception using errcode='40001',message='Perfil alterado. Atualize.';
    end if;
    select * into v_config from bigmais_exp.colaboradores_modelos_permissoes where modelo_id=p_modelo for update;
    if coalesce(v_config.revisao,'00000000-0000-0000-0000-000000000000'::uuid) is distinct from p_revisao then
        raise exception using errcode='40001',message='Sugestão alterada. Atualize.';
    end if;
    if exists(select 1 from unnest(p_acoes) x(codigo)
        left join bigmais_exp.colaboradores_catalogo_permissoes c on c.codigo=x.codigo
        where c.codigo is null or not (c.dependencias <@ p_acoes)) then
        raise exception using errcode='22023',message='Ação inválida ou dependência ausente.';
    end if;
    select coalesce(array_agg(x order by x),'{}') into v_acoes from unnest(p_acoes) x;
    insert into bigmais_exp.colaboradores_modelos_permissoes(modelo_id,acoes,atualizado_por)
    values(p_modelo,v_acoes,v_ator)
    on conflict(modelo_id) do update set acoes=excluded.acoes,revisao=gen_random_uuid(),atualizado_em=now(),atualizado_por=v_ator;
    insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
    select gen_random_uuid()::text,clock_timestamp(),a.usuario_id,'salvar_modelo_funcional',p_modelo::text,'OK'
    from bigmais_exp.acessos_auth_exp a where a.auth_id=v_ator;
    return bigmais_exp.colaboradores_modelo_listar_v1(p_modelo);
end;
$$;

-- Apenas o perfil realmente vinculado à conta pode fornecer a sugestão.
-- A concessão continua dependendo de confirmação e da RPC de gravação por loja.
create function bigmais_exp.colaboradores_sugestao_conta_v1(p_alvo uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
    v_ator uuid := bigmais_exp.colaboradores_admin_exigir_v1();
    v_modelo uuid;
begin
    if p_alvo is null or p_alvo=v_ator or not exists(select 1 from bigmais_exp.colaboradores_lojas_delegaveis_v1(p_alvo)) then
        raise exception using errcode='42501',message='Conta não elegível.';
    end if;
    select m.id into v_modelo from bigmais_exp.perfil_aplicado_dev7 v
        join bigmais_exp.modelos_perfil_exp m on m.id=v.modelo_id and m.ativo
        where v.auth_id=p_alvo and v.modelo_revisao=m.revisao;
    if v_modelo is null then return null; end if;
    return bigmais_exp.colaboradores_modelo_listar_v1(v_modelo);
end;
$$;

create function public.bigmais_exp_colaboradores_modelo_listar_v1(p_modelo uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
    select bigmais_exp.colaboradores_modelo_listar_v1(p_modelo);
$$;
create function public.bigmais_exp_colaboradores_modelo_salvar_v1(p_modelo uuid,p_revisao_perfil uuid,p_revisao uuid,p_acoes text[])
returns jsonb language sql security invoker set search_path = '' as $$
    select bigmais_exp.colaboradores_modelo_salvar_v1(p_modelo,p_revisao_perfil,p_revisao,p_acoes);
$$;
create function public.bigmais_exp_colaboradores_sugestao_conta_v1(p_alvo uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
    select bigmais_exp.colaboradores_sugestao_conta_v1(p_alvo);
$$;
revoke all on function bigmais_exp.colaboradores_modelo_listar_v1(uuid),
    bigmais_exp.colaboradores_modelo_salvar_v1(uuid,uuid,uuid,text[]),
    bigmais_exp.colaboradores_sugestao_conta_v1(uuid),
    public.bigmais_exp_colaboradores_modelo_listar_v1(uuid),
    public.bigmais_exp_colaboradores_modelo_salvar_v1(uuid,uuid,uuid,text[]),
    public.bigmais_exp_colaboradores_sugestao_conta_v1(uuid) from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.colaboradores_modelo_listar_v1(uuid),
    bigmais_exp.colaboradores_modelo_salvar_v1(uuid,uuid,uuid,text[]),
    bigmais_exp.colaboradores_sugestao_conta_v1(uuid),
    public.bigmais_exp_colaboradores_modelo_listar_v1(uuid),
    public.bigmais_exp_colaboradores_modelo_salvar_v1(uuid,uuid,uuid,text[]),
    public.bigmais_exp_colaboradores_sugestao_conta_v1(uuid) to authenticated;
