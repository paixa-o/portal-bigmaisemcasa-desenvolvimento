-- Primeiro fluxo local: contato e cargo, sem modificar acessos ou escopo.
create function bigmais_exp.funcionarios_local_listar_v1()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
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
        'cargos',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'descricao',c.descricao)
            order by lower(c.nome)),'[]'::jsonb) from bigmais_exp.cargos_funcionais c),
        'limite',250
    );
end;
$$;

create function bigmais_exp.funcionario_local_salvar_v1(p_pessoa text,p_revisao text,p_cargo uuid,p_telefone text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    v_ator uuid:=auth.uid();
    v_e bigmais_exp.entregadores%rowtype;
    v_nome text;
    v_usuario text;
begin
    if v_ator is null or p_pessoa is null or p_revisao is null
       or p_revisao !~ '^[0-9a-f]{32}$' or p_cargo is null
       or p_telefone is null or p_telefone !~ '^([0-9]{10,11})?$'
    then raise exception using errcode='22023',message='Confira o cargo e o telefone.'; end if;
    -- Mesmos bloqueios transacionais usados no cadastro existente.
    perform pg_advisory_xact_lock(902038,1);
    perform pg_advisory_xact_lock(902028,1);
    -- Impede troca/novo vínculo durante a verificação e a gravação.
    lock table bigmais_exp.acessos_entregador_exp in share mode;
    perform 1 from bigmais_exp.acessos_auth_exp a
      where a.auth_id=v_ator or a.auth_id in (
        select v.auth_id from bigmais_exp.acessos_entregador_exp v where v.entregador_id=p_pessoa
      ) order by a.auth_id for update;
    perform 1 from bigmais_exp.entregadores e where e.id=p_pessoa or e.id in (
      select v.entregador_id from bigmais_exp.acessos_entregador_exp v where v.auth_id=v_ator
    ) order by e.id for update;
    select * into v_e from bigmais_exp.entregadores e where e.id=p_pessoa;
    if not found or not exists(select 1 from bigmais_exp.acessos_auth_exp a where a.auth_id=v_ator and a.tipo_acesso='operacional')
       or not bigmais_exp.funcionario_pode_editar_local_v1(p_pessoa,v_e.lojas_funcionais)
    then raise exception using errcode='42501',message='Funcionário fora da abrangência ou protegido.'; end if;
    if md5(to_jsonb(v_e)::text) is distinct from p_revisao then
        raise exception using errcode='40001',message='Cadastro alterado. Atualize a lista.';
    end if;
    select nome into v_nome from bigmais_exp.cargos_funcionais where id=p_cargo for share;
    if not found then raise exception using errcode='22023',message='Cargo não cadastrado.'; end if;
    update bigmais_exp.entregadores
    set cargo_profissional=v_nome,telefone=nullif(p_telefone,'')
    where id=p_pessoa returning * into v_e;
    select usuario_id into strict v_usuario from bigmais_exp.acessos_auth_exp where auth_id=v_ator;
    insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
    values(gen_random_uuid()::text,clock_timestamp(),v_usuario,'editar_funcionario_local',p_pessoa,'OK');
    return jsonb_build_object('id',v_e.id,'revisao',md5(to_jsonb(v_e)::text));
end;
$$;
create function public.bigmais_exp_funcionarios_local_listar_v1()
returns jsonb language sql stable security invoker set search_path = '' as $$
    select bigmais_exp.funcionarios_local_listar_v1();
$$;
create function public.bigmais_exp_funcionario_local_salvar_v1(p_pessoa text,p_revisao text,p_cargo uuid,p_telefone text)
returns jsonb language sql security invoker set search_path = '' as $$
    select bigmais_exp.funcionario_local_salvar_v1(p_pessoa,p_revisao,p_cargo,p_telefone);
$$;
revoke all on function bigmais_exp.funcionarios_local_listar_v1(),
    bigmais_exp.funcionario_local_salvar_v1(text,text,uuid,text),
    public.bigmais_exp_funcionarios_local_listar_v1(),
    public.bigmais_exp_funcionario_local_salvar_v1(text,text,uuid,text)
    from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.funcionarios_local_listar_v1(),
    bigmais_exp.funcionario_local_salvar_v1(text,text,uuid,text),
    public.bigmais_exp_funcionarios_local_listar_v1(),
    public.bigmais_exp_funcionario_local_salvar_v1(text,text,uuid,text) to authenticated;
