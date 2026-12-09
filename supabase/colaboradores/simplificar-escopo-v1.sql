-- Corrige a interpretação do escopo: ação da conta + loja habilitada.
-- Retira exclusivamente a configuração redundante ainda sem uso.
lock table bigmais_exp.colaboradores_permissoes_loja,
    bigmais_exp.colaboradores_permissoes_auditoria,
    bigmais_exp.colaboradores_permissoes_revisoes,
    bigmais_exp.colaboradores_modelos_permissoes in access exclusive mode;
do $$
begin
    if exists(select 1 from bigmais_exp.colaboradores_permissoes_loja)
       or exists(select 1 from bigmais_exp.colaboradores_permissoes_auditoria)
       or exists(select 1 from bigmais_exp.colaboradores_modelos_permissoes) then
        raise exception 'Configuração em uso: preservar e revisar antes de remover.';
    end if;
end $$;

-- O catálogo funcional continua protegido, para integração futura ao catálogo geral.
-- Nenhuma concessão nova: as contas atuais ainda usam o contrato legado de 39 ações.
create or replace function bigmais_exp.colaboradores_politica_v1(p_ator uuid,p_acao text,p_loja_id text)
returns boolean language sql stable security invoker set search_path = '' as $$
    select exists (
        select 1 from bigmais_exp.acessos_auth_exp a
        join bigmais_exp.colaboradores_catalogo_permissoes c on c.codigo = p_acao
        join bigmais_exp.lojas l on l.id = p_loja_id
        where a.auth_id = p_ator and a.ativo
          and (
              (a.tipo_acesso = 'admin' and a.perfil = 'admin' and bigmais_exp.raiz54(a.auth_id))
              or (
                  a.tipo_acesso = 'operacional'
                  and a.perfil in ('atendimento','financeiro')
                  and p_acao = any(a.acoes)
                  and c.dependencias <@ a.acoes
                  and exists (
                      select 1 from bigmais_exp.acessos_entregador_exp v
                      join bigmais_exp.entregadores e on e.id = v.entregador_id
                      where v.auth_id = a.auth_id and v.ativo and e.status = 'Ativo'
                        and l.id = any(e.lojas_funcionais)
                  )
                  and bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,
                      'Loja ' || l.numero || ' - ' || l.nome)
              )
          )
    );
$$;
revoke all on function bigmais_exp.colaboradores_politica_v1(uuid,text,text)
    from public,anon,authenticated,service_role;

drop function public.bigmais_exp_colaboradores_sugestao_conta_v1(uuid);
drop function public.bigmais_exp_colaboradores_modelo_salvar_v1(uuid,uuid,uuid,text[]);
drop function public.bigmais_exp_colaboradores_modelo_listar_v1(uuid);
drop function public.bigmais_exp_colaboradores_admin_salvar_v1(uuid,text,uuid,text[]);
drop function public.bigmais_exp_colaboradores_admin_listar_v1(uuid);

drop function bigmais_exp.colaboradores_sugestao_conta_v1(uuid);
drop function bigmais_exp.colaboradores_modelo_salvar_v1(uuid,uuid,uuid,text[]);
drop function bigmais_exp.colaboradores_modelo_listar_v1(uuid);
drop function bigmais_exp.colaboradores_admin_salvar_v1(uuid,text,uuid,text[]);
drop function bigmais_exp.colaboradores_admin_listar_v1(uuid);

drop trigger colaboradores_revogar_conta_v1 on bigmais_exp.acessos_auth_exp;
drop trigger colaboradores_revogar_conta_exclusao_v1 on bigmais_exp.acessos_auth_exp;
drop trigger colaboradores_revogar_vinculo_v1 on bigmais_exp.acessos_entregador_exp;
drop trigger colaboradores_revogar_pessoa_v1 on bigmais_exp.entregadores;
drop trigger colaboradores_auditar_concessao_v1 on bigmais_exp.colaboradores_permissoes_loja;

drop function bigmais_exp.colaboradores_revogar_conta_v1();
drop function bigmais_exp.colaboradores_revogar_vinculo_v1();
drop function bigmais_exp.colaboradores_revogar_pessoa_v1();
drop function bigmais_exp.colaboradores_auditar_concessao_v1();
drop function bigmais_exp.colaboradores_revogar_escopo_v1(uuid,boolean);
drop function bigmais_exp.colaboradores_tocar_revisao_v1(uuid);
drop function bigmais_exp.colaboradores_lojas_delegaveis_v1(uuid);
drop function bigmais_exp.colaboradores_admin_exigir_v1();

drop table bigmais_exp.colaboradores_modelos_permissoes;
drop table bigmais_exp.colaboradores_permissoes_loja;
drop table bigmais_exp.colaboradores_permissoes_revisoes;
drop table bigmais_exp.colaboradores_permissoes_auditoria;

comment on function bigmais_exp.colaboradores_politica_v1(uuid,text,text) is
    'Ações efetivas da conta, dependências e lojas autorizadas pelo cadastro existente. Ações funcionais ainda aguardam integração ao catálogo legado.';
comment on function bigmais_exp.colaboradores_pode_v1(text,text) is
    'Política interna de sessão, ação e escopo. Não expor dados funcionais antes de integrar o catálogo único e validar operações.';
