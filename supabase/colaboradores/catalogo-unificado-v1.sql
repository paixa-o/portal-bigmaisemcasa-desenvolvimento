-- Integração única das ações de colaboradores e agenda.
-- Nenhuma alteração de modelos ou contas operacionais.
lock table bigmais_exp.catalogo_permissoes_exp,bigmais_exp.colaboradores_catalogo_permissoes,bigmais_exp.acessos_auth_exp,bigmais_exp.modelos_perfil_exp in access exclusive mode;
do $$
begin
 if (select count(*) from bigmais_exp.catalogo_permissoes_exp)<>39
    or (select count(*) from bigmais_exp.colaboradores_catalogo_permissoes)<>18
    or exists(select 1 from bigmais_exp.colaboradores_catalogo_permissoes c join bigmais_exp.catalogo_permissoes_exp p using(codigo))
 then raise exception 'Catálogos divergentes; interromper integração'; end if;
end $$;
alter table bigmais_exp.catalogo_permissoes_exp
 add column dependencias text[] not null default '{}'::text[],
 add column sensivel boolean not null default false;
insert into bigmais_exp.catalogo_permissoes_exp(codigo,modulo,descricao,escopo,estado,dependencias,sensivel)
select codigo,case when codigo in ('consultar_agenda','gerenciar_eventos') then 'Agenda' else 'Colaboradores' end,
 descricao,'loja','existente',dependencias,sensivel
from bigmais_exp.colaboradores_catalogo_permissoes;
CREATE OR REPLACE FUNCTION bigmais_exp.acoes_perfil_base_exp(p_perfil text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 SELECT CASE p_perfil
 WHEN 'admin' THEN ARRAY['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','consultar_entregas','criar_entregas','editar_entregas','excluir_entregas','fechar_competencias','gerenciar_usuarios']::text[] || ARRAY['consultar_lojas','cadastrar_lojas','editar_lojas','consultar_entregadores','cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas']::text[] || ARRAY['concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro','emitir_relatorios']::text[] || ARRAY['consultar_usuarios','cadastrar_usuarios','editar_usuarios','inativar_usuarios','redefinir_senhas','gerenciar_perfis']::text[] || ARRAY['consultar_separacao_producao','consultar_designacoes_producao','emitir_mapas_producao','consultar_relatorios_producao','consultar_pedidos_producao','gerenciar_designacoes_producao','conferir_retiradas_producao','importar_pedidos_producao']::text[]
 || ARRAY['cadastrar_colaboradores','consultar_advertencias','consultar_agenda','consultar_atestados','consultar_auditoria_colaboradores','consultar_colaboradores','consultar_ferias_folgas','consultar_jornadas','consultar_registros_funcionais','editar_colaboradores','gerenciar_eventos','gerenciar_ferias_folgas','gerenciar_jornadas','gerenciar_registros_funcionais','inativar_vinculo_colaborador','registrar_advertencias','registrar_atestados','vincular_colaboradores']::text[]
 WHEN 'atendimento' THEN ARRAY['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','consultar_entregas','criar_entregas','editar_entregas','excluir_entregas']::text[]
 WHEN 'financeiro' THEN ARRAY['consultar','encaminhar_financeiro','concluir_estorno']::text[]
 ELSE NULL::text[] END;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.validar_acoes_admin_exp(p_perfil text, p_loja_id text, p_acoes text[])
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE v_todas text[]:=bigmais_exp.acoes_perfil_base_exp('admin'); v_acoes text[];
BEGIN
 IF p_perfil IS NULL OR p_perfil NOT IN ('admin','atendimento','financeiro') OR p_acoes IS NULL OR cardinality(p_acoes) NOT BETWEEN 0 AND cardinality(v_todas) OR (cardinality(p_acoes)>0 AND (array_ndims(p_acoes) IS DISTINCT FROM 1 OR array_lower(p_acoes,1) IS DISTINCT FROM 1)) OR array_position(p_acoes,NULL::text) IS NOT NULL OR NOT (p_acoes <@ v_todas)
 OR (SELECT count(DISTINCT x) FROM unnest(p_acoes) x)<>cardinality(p_acoes)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Perfil ou permissoes invalidas'; END IF;
 SELECT coalesce(array_agg(x ORDER BY x),ARRAY[]::text[]) INTO v_acoes FROM unnest(p_acoes) x;
 IF p_perfil='admin' THEN
  IF p_loja_id IS NOT NULL OR NOT (v_todas <@ v_acoes) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Administrador exige todas as permissoes e escopo global'; END IF;
 ELSE
  IF p_loja_id IS NULL OR NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE l.id=p_loja_id)
  OR 'gerenciar_usuarios'=ANY(v_acoes)
  OR (v_acoes && ARRAY['consultar_usuarios','cadastrar_usuarios','editar_usuarios','inativar_usuarios','redefinir_senhas','gerenciar_perfis']::text[] AND NOT ('consultar_usuarios'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro']::text[] AND NOT ('consultar'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['cadastrar_lojas','editar_lojas'] AND NOT ('consultar_lojas'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas'] AND NOT ('consultar_entregadores'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['criar_entregas','editar_entregas','excluir_entregas','fechar_competencias','emitir_relatorios']::text[] AND NOT ('consultar_entregas'=ANY(v_acoes)))
  OR ('gerenciar_designacoes_producao'=ANY(v_acoes) AND NOT (ARRAY['consultar_separacao_producao','consultar_designacoes_producao']::text[] <@ v_acoes))
  OR ('conferir_retiradas_producao'=ANY(v_acoes) AND NOT ('consultar_designacoes_producao'=ANY(v_acoes)))
  OR EXISTS(SELECT 1 FROM bigmais_exp.catalogo_permissoes_exp c WHERE c.codigo=ANY(v_acoes) AND NOT (c.dependencias <@ v_acoes))
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Loja ou dependencias das permissoes invalidas'; END IF;
 END IF;
 RETURN v_acoes;
END $function$;
alter table bigmais_exp.acessos_auth_exp drop constraint acessos_auth_exp_acoes_check;
alter table bigmais_exp.acessos_auth_exp add constraint acessos_auth_exp_acoes_check
 check(cardinality(acoes) between 0 and 57 and acoes <@ bigmais_exp.acoes_perfil_base_exp('admin'));
alter table bigmais_exp.modelos_perfil_exp drop constraint exp54_modelo_acoes_ck;
alter table bigmais_exp.modelos_perfil_exp add constraint exp54_modelo_acoes_ck
 check(cardinality(acoes) between 0 and 57);
-- Somente o administrador principal existente recebe a expansão, por definição de seu perfil.
update bigmais_exp.acessos_auth_exp a
set acoes=bigmais_exp.acoes_perfil_base_exp('admin')
where a.tipo_acesso='admin' and a.perfil='admin' and a.ativo and bigmais_exp.raiz54(a.auth_id);
CREATE OR REPLACE FUNCTION bigmais_exp.colaboradores_politica_v1(p_ator uuid, p_acao text, p_loja_id text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
    select exists (
        select 1 from bigmais_exp.acessos_auth_exp a
        join bigmais_exp.catalogo_permissoes_exp c on c.codigo = p_acao and c.modulo in ('Colaboradores','Agenda') and c.estado='existente'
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
$function$;
drop table bigmais_exp.colaboradores_catalogo_permissoes;
CREATE OR REPLACE FUNCTION public.bigmais_exp_contexto_acesso()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_acesso bigmais_exp.acessos_auth_exp%ROWTYPE;
BEGIN
 SELECT a.* INTO v_acesso FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=auth.uid() AND a.ativo AND a.tipo_acesso IN ('operacional','admin');
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acesso administrativo indisponivel'; END IF;
 RETURN jsonb_build_object('producao_catalogo','completo-v2','colaboradores_catalogo','unificado-v1','nome',(select u.nome from bigmais_exp.usuarios u where u.usuario_id=v_acesso.usuario_id),'perfil',v_acesso.perfil,'acoes',v_acesso.acoes,'escopo_global',NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE NOT bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)),'lojas',
 (SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) FROM bigmais_exp.lojas l WHERE bigmais_exp.loja_no_escopo_exp(v_acesso.perfil,v_acesso.loja_id,v_acesso.lojas_adicionais,'Loja '||l.numero||' - '||l.nome)));
END $function$;
do $$
begin
 if (select count(*) from bigmais_exp.catalogo_permissoes_exp)<>57
 or cardinality(bigmais_exp.acoes_perfil_base_exp('admin'))<>57
 or exists(select 1 from bigmais_exp.catalogo_permissoes_exp c cross join lateral unnest(c.dependencias) d(codigo)
   where not exists(select 1 from bigmais_exp.catalogo_permissoes_exp p where p.codigo=d.codigo))
 or exists(select 1 from bigmais_exp.acessos_auth_exp a where a.tipo_acesso='admin' and a.ativo and cardinality(a.acoes)<>57)
 then raise exception 'Falha na validação do catálogo integrado';end if;
end $$;
