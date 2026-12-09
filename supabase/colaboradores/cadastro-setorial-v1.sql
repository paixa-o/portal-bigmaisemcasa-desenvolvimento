-- Cadastro exclusivamente setorial em uma transação, sem conta Auth.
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
        'cargos',case when v_admin then (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'descricao',c.descricao) order by lower(c.nome)),'[]'::jsonb) from bigmais_exp.cargos_funcionais c) else '[]'::jsonb end,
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

create function bigmais_exp.colaboradores_criar_setorial_v1(p_nome text,p_chapa text,p_cpf text,p_telefone text,p_cargo uuid,p_loja text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    a uuid:=auth.uid();
    v_id text:='exp-func-'||gen_random_uuid()::text;
    v_nome text;
    v_cargo text;
    v_usuario text;
    v_hoje date:=(now() at time zone 'America/Sao_Paulo')::date;
begin
    if a is null or not bigmais_exp.raiz54(a)
      or not bigmais_exp.colaboradores_pode_v1('cadastrar_colaboradores',p_loja)
      or not bigmais_exp.colaboradores_pode_v1('vincular_colaboradores',p_loja)
    then raise exception using errcode='42501',message='Cadastro inicial restrito ao administrador principal.';end if;
    perform pg_advisory_xact_lock(902038,1);
    perform pg_advisory_xact_lock(902028,1);
    perform 1 from bigmais_exp.acessos_auth_exp x where x.auth_id=a for update;
    if not bigmais_exp.raiz54(a)
      or not bigmais_exp.colaboradores_pode_v1('cadastrar_colaboradores',p_loja)
      or not bigmais_exp.colaboradores_pode_v1('vincular_colaboradores',p_loja)
    then raise exception using errcode='42501',message='Cadastro não autorizado.';end if;
    select nome into v_cargo from bigmais_exp.cargos_funcionais where id=p_cargo for share;
    if not found then raise exception using errcode='22023',message='Selecione um cargo cadastrado.';end if;
    v_nome:=bigmais_exp.texto_cadastro_exp(p_nome,160,true);
    perform bigmais_exp.validar_funcionario50(p_chapa,p_cpf,p_telefone,v_cargo,array[p_loja],'','');
    if exists(select 1 from bigmais_exp.entregadores e where upper(btrim(e.chapa))=p_chapa or regexp_replace(e.cpf,'[^0-9]','','g')=p_cpf)
       or exists(select 1 from bigmais_exp.logins_exp l where l.login=lower(p_chapa)) then
      raise exception using errcode='23505',message='Chapa ou CPF já cadastrado. Utilize o funcionário existente ou revise o cadastro.';
    end if;
    insert into bigmais_exp.entregadores(id,nome,chapa,cpf,telefone,status,cargo_profissional,lojas_funcionais,atua_motorista,atua_ajudante)
      values(v_id,v_nome,p_chapa,p_cpf,nullif(p_telefone,''),'Ativo',v_cargo,array[p_loja],false,false);
    if not exists(select 1 from bigmais_exp.entregadores where id=v_id and cargo_id=p_cargo) then
      raise exception 'Vínculo de cargo não confirmado.';
    end if;
    insert into bigmais_exp.colaboradores_vinculos(pessoa_id,loja_id,inicio_vinculo,criado_por)
      values(v_id,p_loja,v_hoje,a);
    perform bigmais_exp.funcionario_exigir_finalidade_v1(v_id);
    select usuario_id into strict v_usuario from bigmais_exp.acessos_auth_exp where auth_id=a;
    insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
      values(gen_random_uuid()::text,clock_timestamp(),v_usuario,'criar_colaborador_setorial',v_id,'OK');
    return jsonb_build_object('id',v_id,'loja',p_loja,'inicio',v_hoje);
end;
$$;
create function public.bigmais_exp_colaboradores_criar_setorial_v1(p_nome text,p_chapa text,p_cpf text,p_telefone text,p_cargo uuid,p_loja text)
returns jsonb language sql security invoker set search_path = '' as $$
 select bigmais_exp.colaboradores_criar_setorial_v1(p_nome,p_chapa,p_cpf,p_telefone,p_cargo,p_loja);
$$;
revoke all on function bigmais_exp.colaboradores_criar_setorial_v1(text,text,text,text,uuid,text),public.bigmais_exp_colaboradores_criar_setorial_v1(text,text,text,text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.colaboradores_criar_setorial_v1(text,text,text,text,uuid,text),public.bigmais_exp_colaboradores_criar_setorial_v1(text,text,text,text,uuid,text) to authenticated;
