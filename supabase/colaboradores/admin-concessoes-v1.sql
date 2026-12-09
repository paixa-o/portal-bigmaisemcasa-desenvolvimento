-- Administração de concessões funcionais por loja, sem modificar o catálogo legado.
create table bigmais_exp.colaboradores_permissoes_revisoes (
    auth_id uuid primary key references bigmais_exp.acessos_auth_exp(auth_id) on delete cascade,
    revisao uuid not null default gen_random_uuid()
);
create table bigmais_exp.colaboradores_permissoes_auditoria (
    id uuid primary key default gen_random_uuid(),
    alvo_auth_id uuid not null,
    loja_id text not null,
    codigo text not null,
    operacao text not null check (operacao in ('conceder', 'revogar')),
    ator_auth_id uuid,
    ocorrido_em timestamptz not null default clock_timestamp()
);
alter table bigmais_exp.colaboradores_permissoes_revisoes enable row level security;
alter table bigmais_exp.colaboradores_permissoes_auditoria enable row level security;
revoke all on bigmais_exp.colaboradores_permissoes_revisoes, bigmais_exp.colaboradores_permissoes_auditoria
    from public, anon, authenticated, service_role;

create function bigmais_exp.colaboradores_lojas_delegaveis_v1(p_alvo uuid)
returns setof text language sql stable security invoker set search_path = '' as $$
    select l.id
    from bigmais_exp.acessos_auth_exp a
    join bigmais_exp.acessos_entregador_exp v on v.auth_id = a.auth_id and v.ativo
    join bigmais_exp.entregadores e on e.id = v.entregador_id and e.status = 'Ativo'
    join bigmais_exp.lojas l on l.id = any(e.lojas_funcionais)
    where a.auth_id = p_alvo and a.ativo and a.tipo_acesso = 'operacional'
      and a.perfil in ('atendimento', 'financeiro') and not ('gerenciar_usuarios' = any(a.acoes))
      and (l.id = a.loja_id or l.id = any(a.lojas_adicionais));
$$;

create function bigmais_exp.colaboradores_admin_exigir_v1()
returns uuid language plpgsql stable security invoker set search_path = '' as $$
declare
    v_ator uuid := auth.uid();
begin
    if v_ator is null or not bigmais_exp.raiz54(v_ator)
       or not exists (
          select 1 from bigmais_exp.lojas l
          where bigmais_exp.colaboradores_pode_v1('consultar_colaboradores', l.id)
       ) then
        raise exception using errcode = '42501', message = 'Administração funcional não autorizada.';
    end if;
    return v_ator;
end;
$$;

create function bigmais_exp.colaboradores_tocar_revisao_v1(p_alvo uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
    insert into bigmais_exp.colaboradores_permissoes_revisoes (auth_id)
    select a.auth_id from bigmais_exp.acessos_auth_exp a where a.auth_id = p_alvo
    on conflict (auth_id) do update set revisao = gen_random_uuid();
end;
$$;

create function bigmais_exp.colaboradores_auditar_concessao_v1()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
    if tg_op = 'INSERT' then
        insert into bigmais_exp.colaboradores_permissoes_auditoria
            (alvo_auth_id, loja_id, codigo, operacao, ator_auth_id)
        values (new.auth_id, new.loja_id, new.codigo, 'conceder', auth.uid());
        perform bigmais_exp.colaboradores_tocar_revisao_v1(new.auth_id);
        return new;
    end if;
    insert into bigmais_exp.colaboradores_permissoes_auditoria
        (alvo_auth_id, loja_id, codigo, operacao, ator_auth_id)
    values (old.auth_id, old.loja_id, old.codigo, 'revogar', auth.uid());
    perform bigmais_exp.colaboradores_tocar_revisao_v1(old.auth_id);
    return old;
end;
$$;
create trigger colaboradores_auditar_concessao_v1
after insert or delete on bigmais_exp.colaboradores_permissoes_loja
for each row execute function bigmais_exp.colaboradores_auditar_concessao_v1();

create function bigmais_exp.colaboradores_revogar_escopo_v1(p_alvo uuid, p_todas boolean)
returns void language plpgsql security invoker set search_path = '' as $$
begin
    delete from bigmais_exp.colaboradores_permissoes_loja g
    where g.auth_id = p_alvo and (p_todas or not exists (
        select 1 from bigmais_exp.colaboradores_lojas_delegaveis_v1(p_alvo) l(id)
        where l.id = g.loja_id
    ));
    perform bigmais_exp.colaboradores_tocar_revisao_v1(p_alvo);
end;
$$;

create function bigmais_exp.colaboradores_revogar_conta_v1()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
    if tg_op = 'DELETE' then
        perform bigmais_exp.colaboradores_revogar_escopo_v1(old.auth_id, true);
        return old;
    end if;
    if row(old.ativo, old.tipo_acesso, old.perfil, old.loja_id, old.lojas_adicionais, old.acoes)
       is distinct from row(new.ativo, new.tipo_acesso, new.perfil, new.loja_id, new.lojas_adicionais, new.acoes) then
        perform bigmais_exp.colaboradores_revogar_escopo_v1(new.auth_id, false);
    end if;
    return new;
end;
$$;
create trigger colaboradores_revogar_conta_v1
after update of ativo, tipo_acesso, perfil, loja_id, lojas_adicionais, acoes
on bigmais_exp.acessos_auth_exp for each row execute function bigmais_exp.colaboradores_revogar_conta_v1();
create trigger colaboradores_revogar_conta_exclusao_v1
before delete on bigmais_exp.acessos_auth_exp
for each row execute function bigmais_exp.colaboradores_revogar_conta_v1();

create function bigmais_exp.colaboradores_revogar_vinculo_v1()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
    if tg_op = 'DELETE' then
        perform bigmais_exp.colaboradores_revogar_escopo_v1(old.auth_id, true);
        return old;
    end if;
    if old.auth_id is distinct from new.auth_id then
        perform bigmais_exp.colaboradores_revogar_escopo_v1(old.auth_id, true);
        perform bigmais_exp.colaboradores_revogar_escopo_v1(new.auth_id, true);
    elsif old.entregador_id is distinct from new.entregador_id then
        perform bigmais_exp.colaboradores_revogar_escopo_v1(new.auth_id, true);
    elsif old.ativo is distinct from new.ativo then
        perform bigmais_exp.colaboradores_revogar_escopo_v1(new.auth_id, not new.ativo);
    end if;
    return new;
end;
$$;
create trigger colaboradores_revogar_vinculo_v1
after update or delete on bigmais_exp.acessos_entregador_exp
for each row execute function bigmais_exp.colaboradores_revogar_vinculo_v1();

create function bigmais_exp.colaboradores_revogar_pessoa_v1()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_alvo uuid;
begin
    if row(old.status, old.lojas_funcionais) is distinct from row(new.status, new.lojas_funcionais) then
        for v_alvo in select v.auth_id from bigmais_exp.acessos_entregador_exp v where v.entregador_id = new.id
        loop
            perform bigmais_exp.colaboradores_revogar_escopo_v1(v_alvo, new.status is distinct from 'Ativo');
        end loop;
    end if;
    return new;
end;
$$;
create trigger colaboradores_revogar_pessoa_v1
after update of status, lojas_funcionais on bigmais_exp.entregadores
for each row execute function bigmais_exp.colaboradores_revogar_pessoa_v1();

create function bigmais_exp.colaboradores_admin_listar_v1(p_alvo uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
    v_ator uuid := bigmais_exp.colaboradores_admin_exigir_v1();
begin
    if p_alvo is null or p_alvo = v_ator or not exists (
        select 1 from bigmais_exp.acessos_auth_exp a where a.auth_id = p_alvo
          and a.tipo_acesso = 'operacional' and a.perfil in ('atendimento', 'financeiro')
          and not ('gerenciar_usuarios' = any(a.acoes))
    ) then raise exception using errcode = '42501', message = 'Conta não elegível.'; end if;
    return jsonb_build_object(
        'revisao', coalesce((select r.revisao from bigmais_exp.colaboradores_permissoes_revisoes r
            where r.auth_id = p_alvo), '00000000-0000-0000-0000-000000000000'::uuid),
        'catalogo', (select coalesce(jsonb_agg(to_jsonb(c) order by c.codigo), '[]'::jsonb)
            from bigmais_exp.colaboradores_catalogo_permissoes c),
        'lojas', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'rotulo', 'Loja ' || l.numero || ' - ' || l.nome)
            order by l.numero), '[]'::jsonb) from bigmais_exp.lojas l
            where l.id in (select bigmais_exp.colaboradores_lojas_delegaveis_v1(p_alvo))),
        'concessoes', (select coalesce(jsonb_agg(jsonb_build_object('loja_id', g.loja_id, 'codigo', g.codigo)
            order by g.loja_id, g.codigo), '[]'::jsonb)
            from bigmais_exp.colaboradores_permissoes_loja g where g.auth_id = p_alvo)
    );
end;
$$;

create function bigmais_exp.colaboradores_admin_salvar_v1(p_alvo uuid, p_loja text, p_revisao uuid, p_acoes text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    v_ator uuid := bigmais_exp.colaboradores_admin_exigir_v1();
    v_revisao uuid;
begin
    if p_alvo is null or p_alvo = v_ator or p_loja is null or p_revisao is null
       or p_acoes is null or cardinality(p_acoes) > 18 or array_position(p_acoes, null::text) is not null
       or cardinality(p_acoes) <> (select count(distinct x) from unnest(p_acoes) x) then
        raise exception using errcode = '22023', message = 'Configuração inválida.';
    end if;
    if current_setting('transaction_isolation') <> 'read committed' then
        raise exception using errcode = '25000', message = 'Operação requer READ COMMITTED.';
    end if;
    -- Serializa a concessão com alterações do cadastro, escopo e identidade.
    perform 1 from bigmais_exp.acessos_auth_exp a where a.auth_id in (v_ator, p_alvo) order by a.auth_id for update;
    perform 1 from bigmais_exp.acessos_entregador_exp v where v.auth_id = p_alvo for update;
    perform 1 from bigmais_exp.entregadores e join bigmais_exp.acessos_entregador_exp v on v.entregador_id=e.id
        where v.auth_id=p_alvo for update of e;
    perform bigmais_exp.colaboradores_admin_exigir_v1();
    if not exists (select 1 from bigmais_exp.colaboradores_lojas_delegaveis_v1(p_alvo) l(id) where l.id=p_loja) then
        raise exception using errcode = '42501', message = 'Conta ou loja não autorizada.';
    end if;
    select r.revisao into v_revisao from bigmais_exp.colaboradores_permissoes_revisoes r where r.auth_id=p_alvo;
    if coalesce(v_revisao,'00000000-0000-0000-0000-000000000000'::uuid) is distinct from p_revisao then
        raise exception using errcode = '40001', message = 'Configuração alterada. Atualize antes de salvar.';
    end if;
    if exists (
        select 1 from unnest(p_acoes) x(codigo)
        left join bigmais_exp.colaboradores_catalogo_permissoes c on c.codigo=x.codigo
        where c.codigo is null or not (c.dependencias <@ p_acoes)
    ) then raise exception using errcode = '22023', message = 'Ação inválida ou dependência ausente.'; end if;
    delete from bigmais_exp.colaboradores_permissoes_loja g
    where g.auth_id=p_alvo and g.loja_id=p_loja and not (g.codigo=any(p_acoes));
    insert into bigmais_exp.colaboradores_permissoes_loja (auth_id, loja_id, codigo, concedido_por)
    select p_alvo,p_loja,x,v_ator from unnest(p_acoes) x
    on conflict (auth_id, loja_id, codigo) do nothing;
    return bigmais_exp.colaboradores_admin_listar_v1(p_alvo);
end;
$$;

create function public.bigmais_exp_colaboradores_admin_listar_v1(p_alvo uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
    select bigmais_exp.colaboradores_admin_listar_v1(p_alvo);
$$;
create function public.bigmais_exp_colaboradores_admin_salvar_v1(p_alvo uuid, p_loja text, p_revisao uuid, p_acoes text[])
returns jsonb language sql security invoker set search_path = '' as $$
    select bigmais_exp.colaboradores_admin_salvar_v1(p_alvo,p_loja,p_revisao,p_acoes);
$$;
revoke all on function bigmais_exp.colaboradores_lojas_delegaveis_v1(uuid),
    bigmais_exp.colaboradores_admin_exigir_v1(), bigmais_exp.colaboradores_tocar_revisao_v1(uuid),
    bigmais_exp.colaboradores_auditar_concessao_v1(), bigmais_exp.colaboradores_revogar_escopo_v1(uuid,boolean),
    bigmais_exp.colaboradores_revogar_conta_v1(), bigmais_exp.colaboradores_revogar_vinculo_v1(),
    bigmais_exp.colaboradores_revogar_pessoa_v1(), bigmais_exp.colaboradores_admin_listar_v1(uuid),
    bigmais_exp.colaboradores_admin_salvar_v1(uuid,text,uuid,text[]),
    public.bigmais_exp_colaboradores_admin_listar_v1(uuid),
    public.bigmais_exp_colaboradores_admin_salvar_v1(uuid,text,uuid,text[])
    from public, anon, authenticated, service_role;
grant execute on function bigmais_exp.colaboradores_admin_listar_v1(uuid),
    bigmais_exp.colaboradores_admin_salvar_v1(uuid,text,uuid,text[]),
    public.bigmais_exp_colaboradores_admin_listar_v1(uuid),
    public.bigmais_exp_colaboradores_admin_salvar_v1(uuid,text,uuid,text[]) to authenticated;
