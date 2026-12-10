alter table bigmais_exp.cargos_funcionais add column ativo boolean not null default true;
create table bigmais_exp.cargos_funcionais_historico(
 id bigint generated always as identity primary key,
 cargo_id uuid not null references bigmais_exp.cargos_funcionais(id),
 data_hora timestamptz not null default clock_timestamp(),
 ator uuid,
 acao text not null check(acao in ('base','criacao','edicao','inativacao','reativacao')),
 nome text not null, descricao text not null, ativo boolean not null
);
create index cargos_funcionais_historico_idx on bigmais_exp.cargos_funcionais_historico(cargo_id,data_hora desc,id desc);
alter table bigmais_exp.cargos_funcionais_historico enable row level security;
revoke all on bigmais_exp.cargos_funcionais_historico from public,anon,authenticated,service_role;
revoke all on sequence bigmais_exp.cargos_funcionais_historico_id_seq from public,anon,authenticated,service_role;
insert into bigmais_exp.cargos_funcionais_historico(cargo_id,acao,nome,descricao,ativo)
 select id,'base',nome,descricao,ativo from bigmais_exp.cargos_funcionais;
create function bigmais_exp.cargo_exigir_sessao_v1() returns void language plpgsql stable security invoker set search_path='' as $$
declare s text:=auth.jwt()->>'session_id';
begin
 if auth.uid() is null or s is null or s !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
 raise exception using errcode='42501',message='Sessão inválida.';end if;
 if not exists(select 1 from auth.sessions where id=s::uuid and user_id=auth.uid() and (not_after is null or not_after>now())) then
 raise exception using errcode='42501',message='Sessão inválida.';end if;
end;$$;
create function bigmais_exp.cargo_registrar_historico_v1() returns trigger language plpgsql security definer set search_path='' as $$
declare operacao text;
begin
 if tg_op='INSERT' then operacao:='criacao';
 elsif old.ativo is distinct from new.ativo then operacao:=case when new.ativo then 'reativacao' else 'inativacao' end;
 elsif row(old.nome,old.descricao) is distinct from row(new.nome,new.descricao) then operacao:='edicao';
 else return new;end if;
 insert into bigmais_exp.cargos_funcionais_historico(cargo_id,ator,acao,nome,descricao,ativo)
 values(new.id,auth.uid(),operacao,new.nome,new.descricao,new.ativo);
 return new;
end;$$;
create trigger cargo_registrar_historico_v1 after insert or update on bigmais_exp.cargos_funcionais for each row execute function bigmais_exp.cargo_registrar_historico_v1();
CREATE OR REPLACE FUNCTION bigmais_exp.vincular_cargo_funcional_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_nome text; v_ativo boolean;
begin
    select c.id, c.nome,c.ativo into v_id, v_nome,v_ativo
    from bigmais_exp.cargos_funcionais_alias a
    join bigmais_exp.cargos_funcionais c on c.id = a.cargo_id
    where a.nome_chave = lower(btrim(new.cargo_profissional)) for share of c;
    if v_id is not null and not v_ativo then
      if tg_op='INSERT' then raise exception using errcode='23514',message='Cargo inativo. Selecione um cargo ativo.';end if;
      if old.cargo_id is distinct from v_id then raise exception using errcode='23514',message='Cargo inativo. Selecione um cargo ativo.';end if;
    end if;
    new.cargo_id := v_id;
    if v_id is not null then new.cargo_profissional := v_nome; end if;
    return new;
end;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.listar_cargos_funcionais_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
    perform bigmais_exp.ator54('consultar_usuarios');
    return (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'nome', c.nome, 'descricao', c.descricao, 'revisao', c.revisao, 'ativo',c.ativo,
        'historico',case when bigmais_exp.raiz54(auth.uid()) then (select coalesce(jsonb_agg(to_jsonb(h) order by h.data_hora desc),'[]'::jsonb) from (select data_hora,acao,nome,descricao,ativo from bigmais_exp.cargos_funcionais_historico where cargo_id=c.id order by data_hora desc,id desc limit 30) h) else '[]'::jsonb end
    ) order by lower(c.nome)), '[]'::jsonb) from bigmais_exp.cargos_funcionais c);
end;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.salvar_cargo_funcional_v1(p_id uuid, p_revisao uuid, p_nome text, p_descricao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    v_ator text;
    v_cargo bigmais_exp.cargos_funcionais%rowtype;
    v_nome text := btrim(coalesce(p_nome, ''));
    v_descricao text := btrim(coalesce(p_descricao, ''));
begin
    if auth.uid() is null or not bigmais_exp.raiz54(auth.uid()) then
        raise exception using errcode = '42501', message = 'Somente o administrador principal pode editar cargos.';
    end if;
    perform bigmais_exp.cargo_exigir_sessao_v1();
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
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.funcionarios_local_listar_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    v_ator uuid:=auth.uid();
    v_sessao text:=auth.jwt()->>'session_id';
begin
    if v_ator is null or v_sessao is null
       or v_sessao !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then raise exception using errcode='42501',message='Sessão inválida.'; end if;
    if not exists(select 1 from auth.sessions s where s.id=v_sessao::uuid and s.user_id=v_ator
        and (s.not_after is null or s.not_after>now()))
       or not exists(select 1 from bigmais_exp.acessos_auth_exp a
           join bigmais_exp.acessos_entregador_exp v on v.auth_id=a.auth_id and v.ativo
           join bigmais_exp.entregadores e on e.id=v.entregador_id and e.status='Ativo'
           where a.auth_id=v_ator and a.ativo and a.tipo_acesso='operacional'
             and a.perfil in ('atendimento','financeiro')
             and array['consultar_usuarios','editar_usuarios']::text[] <@ a.acoes)
    then raise exception using errcode='42501',message='Administração local não autorizada.'; end if;
    return jsonb_build_object(
        'pessoas',(select coalesce(jsonb_agg(jsonb_build_object(
            'id',q.id,'nome',q.nome,'chapa',q.chapa,'telefone',coalesce(q.telefone,''),
            'cargo_id',q.cargo_id,'cargo',q.cargo_profissional,'situacao',q.status,
            'lojas',q.lojas_funcionais,'revisao',md5(to_jsonb(q)::text)
        ) order by q.nome,q.id),'[]'::jsonb)
        from (select e.* from bigmais_exp.entregadores e
              where bigmais_exp.funcionario_escopo_edicao_local_v1(v_ator,e.id,e.lojas_funcionais)
              order by e.nome,e.id limit 250) q),
        'cargos',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'descricao',c.descricao,'ativo',c.ativo)
            order by lower(c.nome)),'[]'::jsonb) from bigmais_exp.cargos_funcionais c),
        'limite',250
    );
end;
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
        'cargos',case when v_admin then (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'descricao',c.descricao) order by lower(c.nome)),'[]'::jsonb) from bigmais_exp.cargos_funcionais c where c.ativo) else '[]'::jsonb end,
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
create function bigmais_exp.cargo_situacao_v1(p_id uuid,p_revisao uuid,p_ativo boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare c bigmais_exp.cargos_funcionais%rowtype; u text;
begin
 perform bigmais_exp.cargo_exigir_sessao_v1();
 if not bigmais_exp.raiz54(auth.uid()) then raise exception using errcode='42501',message='Somente o administrador principal pode alterar a situação.';end if;
 if p_id is null or p_revisao is null or p_ativo is null then raise exception using errcode='22023',message='Confira o cargo.';end if;
 perform pg_advisory_xact_lock(902038,1);perform pg_advisory_xact_lock(902028,1);
 perform 1 from bigmais_exp.acessos_auth_exp where auth_id=auth.uid() for update;
 if not bigmais_exp.raiz54(auth.uid()) then raise exception using errcode='42501',message='Operação não autorizada.';end if;
 u:=bigmais_exp.ator54('gerenciar_usuarios');
 select * into c from bigmais_exp.cargos_funcionais where id=p_id for update;
 if not found or c.revisao is distinct from p_revisao then raise exception using errcode='40001',message='Cargo alterado. Atualize a lista.';end if;
 if c.ativo=p_ativo then raise exception using errcode='22023',message='Cargo já está nessa situação.';end if;
 update bigmais_exp.cargos_funcionais set ativo=p_ativo,revisao=gen_random_uuid(),atualizado_em=clock_timestamp() where id=p_id returning * into c;
 insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 values(gen_random_uuid()::text,clock_timestamp(),u,case when p_ativo then 'reativar_cargo_funcional' else 'inativar_cargo_funcional' end,c.id::text,'OK');
 return jsonb_build_object('id',c.id,'ativo',c.ativo,'revisao',c.revisao);
end;$$;
create function public.bigmais_exp_cargo_situacao_v1(p_id uuid,p_revisao uuid,p_ativo boolean) returns jsonb language sql security invoker set search_path='' as $$select bigmais_exp.cargo_situacao_v1(p_id,p_revisao,p_ativo);$$;
revoke all on function bigmais_exp.cargo_exigir_sessao_v1(),bigmais_exp.cargo_registrar_historico_v1(),bigmais_exp.cargo_situacao_v1(uuid,uuid,boolean),public.bigmais_exp_cargo_situacao_v1(uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.cargo_situacao_v1(uuid,uuid,boolean),public.bigmais_exp_cargo_situacao_v1(uuid,uuid,boolean) to authenticated;
