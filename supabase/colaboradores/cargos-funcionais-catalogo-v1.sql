create table bigmais_exp.cargos_funcionais (
    id uuid primary key default gen_random_uuid(),
    nome text not null unique check (nome = btrim(nome) and char_length(nome) between 1 and 120),
    descricao text not null default '' check (char_length(descricao) <= 2000),
    revisao uuid not null default gen_random_uuid(),
    criado_em timestamptz not null default now(),
    atualizado_em timestamptz not null default now()
);
create unique index cargos_funcionais_nome_normalizado_idx on bigmais_exp.cargos_funcionais (lower(nome));
create table bigmais_exp.cargos_funcionais_alias (
    nome_chave text primary key,
    cargo_id uuid not null references bigmais_exp.cargos_funcionais(id)
);
alter table bigmais_exp.cargos_funcionais enable row level security;
alter table bigmais_exp.cargos_funcionais_alias enable row level security;
revoke all on bigmais_exp.cargos_funcionais, bigmais_exp.cargos_funcionais_alias from public, anon, authenticated, service_role;

insert into bigmais_exp.cargos_funcionais (nome)
select distinct on (lower(btrim(nome))) btrim(nome)
from (
    select cargo_profissional as nome from bigmais_exp.entregadores
    union all select cargo from bigmais_exp.usuarios
    union all select 'Motorista e ajudante'
) origem
where nome is not null and btrim(nome) <> ''
order by lower(btrim(nome)), btrim(nome);

insert into bigmais_exp.cargos_funcionais_alias (nome_chave, cargo_id)
select lower(nome), id from bigmais_exp.cargos_funcionais;

alter table bigmais_exp.entregadores add column cargo_id uuid references bigmais_exp.cargos_funcionais(id);
create index entregadores_cargo_id_idx on bigmais_exp.entregadores(cargo_id);
update bigmais_exp.entregadores e
set cargo_id = c.id
from bigmais_exp.cargos_funcionais c
where lower(btrim(e.cargo_profissional)) = lower(c.nome);

-- Compatibilidade transitória: clientes legados ainda enviam o nome, nunca uma permissão.
-- Nomes desconhecidos continuam sem vínculo até a revisão dos demais fluxos legados.
create function bigmais_exp.vincular_cargo_funcional_v1()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_nome text;
begin
    select c.id, c.nome into v_id, v_nome
    from bigmais_exp.cargos_funcionais_alias a
    join bigmais_exp.cargos_funcionais c on c.id = a.cargo_id
    where a.nome_chave = lower(btrim(new.cargo_profissional));
    new.cargo_id := v_id;
    if v_id is not null then new.cargo_profissional := v_nome; end if;
    return new;
end;
$$;
revoke all on function bigmais_exp.vincular_cargo_funcional_v1() from public, anon, authenticated, service_role;
create trigger vincular_cargo_funcional_v1
before insert or update of cargo_profissional, cargo_id on bigmais_exp.entregadores
for each row execute function bigmais_exp.vincular_cargo_funcional_v1();

create function bigmais_exp.listar_cargos_funcionais_v1()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
    perform bigmais_exp.ator54('consultar_usuarios');
    return (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'nome', c.nome, 'descricao', c.descricao, 'revisao', c.revisao
    ) order by lower(c.nome)), '[]'::jsonb) from bigmais_exp.cargos_funcionais c);
end;
$$;
create function bigmais_exp.salvar_cargo_funcional_v1(p_id uuid, p_revisao uuid, p_nome text, p_descricao text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    v_ator text;
    v_cargo bigmais_exp.cargos_funcionais%rowtype;
    v_nome text := btrim(coalesce(p_nome, ''));
    v_descricao text := btrim(coalesce(p_descricao, ''));
begin
    if auth.uid() is null or not bigmais_exp.raiz54(auth.uid()) then
        raise exception using errcode = '42501', message = 'Somente o administrador principal pode editar cargos.';
    end if;
    v_ator := bigmais_exp.ator54('gerenciar_usuarios');
    perform pg_advisory_xact_lock(902038,1);
    perform pg_advisory_xact_lock(902028,1);
    if char_length(v_nome) not between 1 and 120 or char_length(v_descricao) > 2000
       or v_nome ~ '[[:cntrl:]]' then
        raise exception using errcode = '22023', message = 'Confira o nome e a descricao do cargo.';
    end if;
    if exists (select 1 from bigmais_exp.cargos_funcionais_alias a
        where a.nome_chave = lower(v_nome) and a.cargo_id is distinct from p_id) then
        raise exception using errcode = '23505', message = 'Nome de cargo ja utilizado.';
    end if;
    if p_id is null then
        if p_revisao is not null then raise exception using errcode = '22023', message = 'Revisao invalida.'; end if;
        insert into bigmais_exp.cargos_funcionais (nome, descricao)
        values (v_nome, v_descricao) returning * into v_cargo;
    else
        select * into v_cargo from bigmais_exp.cargos_funcionais where id = p_id for update;
        if not found or v_cargo.revisao is distinct from p_revisao then
            raise exception using errcode = '40001', message = 'Cargo alterado. Atualize e tente novamente.';
        end if;
        update bigmais_exp.cargos_funcionais set nome = v_nome, descricao = v_descricao,
            revisao = gen_random_uuid(), atualizado_em = now()
        where id = p_id returning * into v_cargo;
    end if;
    insert into bigmais_exp.cargos_funcionais_alias (nome_chave, cargo_id)
    values (lower(v_nome), v_cargo.id) on conflict (nome_chave) do nothing;
    update bigmais_exp.entregadores set cargo_profissional = v_cargo.nome
    where cargo_id = v_cargo.id and cargo_profissional is distinct from v_cargo.nome;
    insert into bigmais_exp.auditoria (id, data_hora, usuario_id, acao, referencia, resultado)
    values (gen_random_uuid()::text, now(), v_ator, 'salvar_cargo_funcional', v_cargo.id::text, 'OK');
    return jsonb_build_object('id', v_cargo.id, 'nome', v_cargo.nome,
        'descricao', v_cargo.descricao, 'revisao', v_cargo.revisao);
end;
$$;

create function public.bigmais_exp_listar_cargos_funcionais_v1()
returns jsonb language sql stable security invoker set search_path = '' as $$
    select bigmais_exp.listar_cargos_funcionais_v1();
$$;
create function public.bigmais_exp_salvar_cargo_funcional_v1(p_id uuid, p_revisao uuid, p_nome text, p_descricao text)
returns jsonb language sql security invoker set search_path = '' as $$
    select bigmais_exp.salvar_cargo_funcional_v1(p_id, p_revisao, p_nome, p_descricao);
$$;
revoke all on function bigmais_exp.listar_cargos_funcionais_v1(), bigmais_exp.salvar_cargo_funcional_v1(uuid,uuid,text,text), public.bigmais_exp_listar_cargos_funcionais_v1(), public.bigmais_exp_salvar_cargo_funcional_v1(uuid,uuid,text,text) from public, anon, authenticated, service_role;
grant execute on function bigmais_exp.listar_cargos_funcionais_v1(), bigmais_exp.salvar_cargo_funcional_v1(uuid,uuid,text,text), public.bigmais_exp_listar_cargos_funcionais_v1(), public.bigmais_exp_salvar_cargo_funcional_v1(uuid,uuid,text,text) to authenticated;
