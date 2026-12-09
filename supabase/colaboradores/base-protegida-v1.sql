-- Estrutura aplicada exclusivamente no Supabase experimental.
-- Sem concessão de acesso direto; autorização será implementada separadamente.
create table bigmais_exp.colaboradores_vinculos (
    pessoa_id text primary key references bigmais_exp.entregadores(id),
    loja_id text not null references bigmais_exp.lojas(id),
    inicio_vinculo date not null,
    fim_vinculo date,
    criado_em timestamptz not null default now(),
    criado_por uuid not null,
    check (fim_vinculo is null or fim_vinculo >= inicio_vinculo)
);
create table bigmais_exp.colaboradores_jornadas (
    id uuid primary key default gen_random_uuid(),
    pessoa_id text not null references bigmais_exp.colaboradores_vinculos(pessoa_id),
    vigencia_inicio date not null,
    vigencia_fim date,
    dia_semana smallint not null check (dia_semana between 1 and 7),
    entrada time not null,
    almoco_inicio time,
    almoco_fim time,
    saida time not null,
    criado_em timestamptz not null default now(),
    criado_por uuid not null,
    check (vigencia_fim is null or vigencia_fim >= vigencia_inicio),
    check (entrada < saida),
    check ((almoco_inicio is null and almoco_fim is null) or
           (almoco_inicio is not null and almoco_fim is not null and entrada <= almoco_inicio and almoco_inicio < almoco_fim and almoco_fim <= saida)),
    unique (pessoa_id, dia_semana, vigencia_inicio)
);
create table bigmais_exp.colaboradores_registros (
    id uuid primary key default gen_random_uuid(),
    pessoa_id text not null references bigmais_exp.colaboradores_vinculos(pessoa_id),
    tipo text not null check (tipo in ('falta_justificada','falta_injustificada','atraso','advertencia_verbal','advertencia_escrita','atestado','suspensao','ferias','folga','outro')),
    data_inicio date not null,
    data_fim date,
    observacao text not null default '' check (length(observacao) <= 2000),
    criado_em timestamptz not null default now(),
    criado_por uuid not null,
    check (data_fim is null or data_fim >= data_inicio)
);
create index colaboradores_vinculos_loja_idx on bigmais_exp.colaboradores_vinculos(loja_id);
create index colaboradores_registros_pessoa_data_idx on bigmais_exp.colaboradores_registros(pessoa_id, data_inicio);
alter table bigmais_exp.colaboradores_vinculos enable row level security;
alter table bigmais_exp.colaboradores_jornadas enable row level security;
alter table bigmais_exp.colaboradores_registros enable row level security;
revoke all on bigmais_exp.colaboradores_vinculos, bigmais_exp.colaboradores_jornadas, bigmais_exp.colaboradores_registros from public, anon, authenticated, service_role;
comment on table bigmais_exp.colaboradores_vinculos is 'Vínculo setorial explícito; não concede acessos operacionais.';
comment on table bigmais_exp.colaboradores_jornadas is 'Jornadas diurnas por dia da semana e vigência; acesso bloqueado até implementação da autorização.';
comment on table bigmais_exp.colaboradores_registros is 'Registros funcionais restritos; sem acesso direto de clientes.';
