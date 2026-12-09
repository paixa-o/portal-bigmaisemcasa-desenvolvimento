-- Camada preparatória de autorização funcional, sem exposição à API.
-- O catálogo legado de 39 ações e as contas existentes permanecem intactos.
create table bigmais_exp.colaboradores_catalogo_permissoes (
    codigo text primary key,
    descricao text not null,
    dependencias text[] not null default array[]::text[],
    sensivel boolean not null default false
);

insert into bigmais_exp.colaboradores_catalogo_permissoes (codigo, descricao, dependencias, sensivel) values
    ('consultar_colaboradores', 'Consultar colaboradores', '{}', false),
    ('cadastrar_colaboradores', 'Cadastrar colaboradores', '{consultar_colaboradores}', false),
    ('editar_colaboradores', 'Editar dados funcionais', '{consultar_colaboradores}', false),
    ('vincular_colaboradores', 'Vincular e desvincular do setor', '{consultar_colaboradores}', false),
    ('inativar_vinculo_colaborador', 'Encerrar vínculo setorial, sem inativar a conta geral', '{consultar_colaboradores}', false),
    ('consultar_jornadas', 'Consultar jornadas', '{consultar_colaboradores}', false),
    ('gerenciar_jornadas', 'Administrar jornadas', '{consultar_colaboradores,consultar_jornadas}', false),
    ('consultar_ferias_folgas', 'Consultar férias e folgas', '{consultar_colaboradores}', false),
    ('gerenciar_ferias_folgas', 'Administrar férias e folgas', '{consultar_colaboradores,consultar_ferias_folgas}', false),
    ('consultar_registros_funcionais', 'Consultar registros funcionais', '{consultar_colaboradores}', true),
    ('gerenciar_registros_funcionais', 'Administrar registros funcionais', '{consultar_colaboradores,consultar_registros_funcionais}', true),
    ('consultar_advertencias', 'Consultar medidas disciplinares', '{consultar_colaboradores}', true),
    ('registrar_advertencias', 'Registrar medidas disciplinares', '{consultar_colaboradores,consultar_advertencias}', true),
    ('consultar_atestados', 'Consultar atestados', '{consultar_colaboradores}', true),
    ('registrar_atestados', 'Registrar atestados', '{consultar_colaboradores,consultar_atestados}', true),
    ('consultar_auditoria_colaboradores', 'Consultar auditoria funcional', '{consultar_colaboradores}', true),
    ('consultar_agenda', 'Consultar agenda operacional', '{}', false),
    ('gerenciar_eventos', 'Administrar eventos da equipe', '{consultar_colaboradores,consultar_agenda}', false);

create table bigmais_exp.colaboradores_permissoes_loja (
    auth_id uuid not null references bigmais_exp.acessos_auth_exp(auth_id) on delete cascade,
    loja_id text not null references bigmais_exp.lojas(id),
    codigo text not null references bigmais_exp.colaboradores_catalogo_permissoes(codigo),
    concedido_em timestamptz not null default now(),
    concedido_por uuid not null,
    primary key (auth_id, loja_id, codigo)
);
create index colaboradores_permissoes_loja_loja_idx on bigmais_exp.colaboradores_permissoes_loja (loja_id, codigo);

alter table bigmais_exp.colaboradores_catalogo_permissoes enable row level security;
alter table bigmais_exp.colaboradores_permissoes_loja enable row level security;
revoke all on bigmais_exp.colaboradores_catalogo_permissoes, bigmais_exp.colaboradores_permissoes_loja
    from public, anon, authenticated, service_role;

-- Política interna testável. Não usar isoladamente em uma operação pública:
-- a entrada autenticada deve passar por colaboradores_pode_v1.
create function bigmais_exp.colaboradores_politica_v1(p_ator uuid, p_acao text, p_loja_id text)
returns boolean language sql stable security invoker set search_path = '' as $$
    select exists (
        select 1
        from bigmais_exp.acessos_auth_exp a
        join bigmais_exp.colaboradores_catalogo_permissoes c on c.codigo = p_acao
        join bigmais_exp.lojas l on l.id = p_loja_id
        where a.auth_id = p_ator and a.ativo
          and (
            (a.tipo_acesso = 'admin' and a.perfil = 'admin' and bigmais_exp.raiz54(a.auth_id))
            or (
                a.tipo_acesso = 'operacional'
                and a.perfil in ('atendimento', 'financeiro')
                and not ('gerenciar_usuarios' = any(a.acoes))
                and exists (
                    select 1 from bigmais_exp.acessos_entregador_exp v
                    join bigmais_exp.entregadores e on e.id = v.entregador_id
                    where v.auth_id = a.auth_id and v.ativo and e.status = 'Ativo'
                      and l.id = any(e.lojas_funcionais)
                )
                and bigmais_exp.loja_no_escopo_exp(a.perfil, a.loja_id, a.lojas_adicionais,
                    'Loja ' || l.numero || ' - ' || l.nome)
                and not exists (
                    select 1 from unnest(array[c.codigo] || c.dependencias) as requisito(codigo)
                    where not exists (
                        select 1 from bigmais_exp.colaboradores_permissoes_loja g
                        where g.auth_id = a.auth_id and g.loja_id = l.id and g.codigo = requisito.codigo
                    )
                )
            )
          )
    );
$$;

-- Valida identidade e sessão atuais antes da política de loja e ação.
create function bigmais_exp.colaboradores_pode_v1(p_acao text, p_loja_id text)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare
    v_ator uuid := auth.uid();
    v_sessao text := auth.jwt()->>'session_id';
begin
    if v_ator is null or v_sessao is null
       or v_sessao !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        return false;
    end if;
    if not exists (
        select 1 from auth.sessions s where s.id = v_sessao::uuid and s.user_id = v_ator
          and (s.not_after is null or s.not_after > now())
    ) then return false; end if;
    return bigmais_exp.colaboradores_politica_v1(v_ator, p_acao, p_loja_id);
end;
$$;

revoke all on function bigmais_exp.colaboradores_politica_v1(uuid,text,text),
    bigmais_exp.colaboradores_pode_v1(text,text) from public, anon, authenticated, service_role;

comment on table bigmais_exp.colaboradores_permissoes_loja is
    'Concessões específicas de loja para o módulo funcional. Nenhuma concessão inicial. Administração por API ainda não implementada.';
comment on function bigmais_exp.colaboradores_pode_v1(text,text) is
    'Autorização interna preparatória; operações funcionais futuras devem chamar esta política e validar o escopo de todos os registros.';
