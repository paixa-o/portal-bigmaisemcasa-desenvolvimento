-- Validação preparatória para edição local de dados cadastrais compartilhados.
-- Não substitui autorização de tarifas, login, situação ou concessão de acessos.
-- Nenhum endpoint existente passa a permitir edição local nesta migração.
create function bigmais_exp.funcionario_escopo_edicao_local_v1(p_ator uuid,p_pessoa text,p_lojas_novas text[])
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare
    v_ator bigmais_exp.acessos_auth_exp%rowtype;
    v_pessoa bigmais_exp.entregadores%rowtype;
    v_alvo bigmais_exp.acessos_auth_exp%rowtype;
    v_auth uuid;
    v_lojas text[];
begin
    if p_ator is null or p_pessoa is null or p_lojas_novas is null
       or cardinality(p_lojas_novas) not between 1 and 100
       or array_ndims(p_lojas_novas) is distinct from 1
       or array_lower(p_lojas_novas,1) is distinct from 1
       or array_position(p_lojas_novas,null::text) is not null
       or cardinality(p_lojas_novas)<>(select count(distinct x) from unnest(p_lojas_novas) x)
       or exists(select 1 from unnest(p_lojas_novas) x where not exists(select 1 from bigmais_exp.lojas l where l.id=x))
    then return false; end if;
    select * into v_ator from bigmais_exp.acessos_auth_exp a where a.auth_id=p_ator and a.ativo;
    if not found then return false; end if;
    select * into v_pessoa from bigmais_exp.entregadores e where e.id=p_pessoa;
    if not found then return false; end if;
    if v_ator.tipo_acesso='admin' and bigmais_exp.raiz54(p_ator) then return true; end if;
    if v_ator.tipo_acesso<>'operacional' or v_ator.perfil not in ('atendimento','financeiro')
       or not (array['consultar_usuarios','editar_usuarios']::text[] <@ v_ator.acoes)
       or not exists(select 1 from bigmais_exp.acessos_entregador_exp v
            join bigmais_exp.entregadores e on e.id=v.entregador_id and e.status='Ativo'
            where v.auth_id=p_ator and v.ativo)
       or coalesce(cardinality(v_pessoa.lojas_funcionais),0)=0
    then return false; end if;
    select v.auth_id into v_auth from bigmais_exp.acessos_entregador_exp v where v.entregador_id=p_pessoa;
    if v_auth=p_ator then return false; end if;
    v_lojas:=v_pessoa.lojas_funcionais || p_lojas_novas;
    if v_auth is not null then
        select * into v_alvo from bigmais_exp.acessos_auth_exp a where a.auth_id=v_auth;
        if not found or v_alvo.perfil='admin' or v_alvo.tipo_acesso='admin'
           or v_alvo.loja_id is null then return false; end if;
        -- Preserva proteção de contas superiores e permissões administrativas.
        begin
            if not bigmais_exp.alvo54(p_ator,v_auth,null) then return false; end if;
        exception when insufficient_privilege then return false;
        end;
        v_lojas:=v_lojas || array[v_alvo.loja_id] || coalesce(v_alvo.lojas_adicionais,'{}'::text[]);
    end if;
    return not exists(
        select 1 from unnest(v_lojas) x
        left join bigmais_exp.lojas l on l.id=x
        where l.id is null
           or not coalesce(bigmais_exp.loja_no_escopo_exp(v_ator.perfil,v_ator.loja_id,v_ator.lojas_adicionais,
                'Loja '||l.numero||' - '||l.nome),false)
           or not exists(select 1 from bigmais_exp.acessos_entregador_exp v
               join bigmais_exp.entregadores e on e.id=v.entregador_id
               where v.auth_id=p_ator and v.ativo and l.id=any(e.lojas_funcionais))
    );
end;
$$;

create function bigmais_exp.funcionario_pode_editar_local_v1(p_pessoa text,p_lojas_novas text[])
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare
    v_ator uuid:=auth.uid();
    v_sessao text:=auth.jwt()->>'session_id';
begin
    if v_ator is null or v_sessao is null
       or v_sessao !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then return false;end if;
    if not exists(select 1 from auth.sessions s where s.id=v_sessao::uuid and s.user_id=v_ator
        and (s.not_after is null or s.not_after>now())) then return false;end if;
    return bigmais_exp.funcionario_escopo_edicao_local_v1(v_ator,p_pessoa,p_lojas_novas);
end;
$$;
revoke all on function bigmais_exp.funcionario_escopo_edicao_local_v1(uuid,text,text[]),
    bigmais_exp.funcionario_pode_editar_local_v1(text,text[]) from public,anon,authenticated,service_role;
comment on function bigmais_exp.funcionario_pode_editar_local_v1(text,text[]) is
    'Validação interna preparatória. Chamador futuro deve travar ator/alvo/escopo, conferir revisão, permissões por operação e auditar; não autoriza mutações isoladamente.';
