-- v7.0.1: separar cargo funcional e perfil de permissões.
-- Aplicado em produção e desenvolvimento. Reaplicar apenas após conferir a base.
-- CREATE OR REPLACE preserva grants existentes; não exclui registros.
CREATE OR REPLACE FUNCTION public.bigmais_exp_admin_listar_modelos()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM bigmais_exp.ator54('consultar_usuarios');
 RETURN jsonb_build_object('modelos',(SELECT coalesce(jsonb_agg(to_jsonb(m)||jsonb_build_object('contas_vinculadas',(SELECT count(*) FROM bigmais_exp.perfil_aplicado_dev7 v WHERE v.modelo_id=m.id),'protegido',(lower(btrim(m.nome)) in ('admin','administrador') OR EXISTS(SELECT 1 FROM bigmais_exp.perfis p WHERE lower(btrim(p.nome))=lower(btrim(m.nome)) AND p.protegido)),'contas_desatualizadas',(SELECT count(*) FROM bigmais_exp.perfil_aplicado_dev7 v WHERE v.modelo_id=m.id AND v.modelo_revisao IS DISTINCT FROM m.revisao)) ORDER BY lower(m.nome),m.id),'[]'::jsonb) FROM bigmais_exp.modelos_perfil_exp m),
 'catalogo',(SELECT jsonb_agg(to_jsonb(p) ORDER BY p.modulo,p.codigo) FROM bigmais_exp.catalogo_permissoes_exp p));
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_excluir_modelo_dev88(p_id uuid, p_revisao uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v bigmais_exp.modelos_perfil_exp%rowtype; ator text;
begin
 perform pg_advisory_xact_lock(902038,1);
 if not bigmais_exp.raiz54(auth.uid()) then raise exception using errcode='42501',message='Somente o administrador pode excluir perfis.';end if;
 ator:=bigmais_exp.ator54('gerenciar_perfis');
 lock table bigmais_exp.perfil_aplicado_dev7 in share row exclusive mode;
 select * into v from bigmais_exp.modelos_perfil_exp where id=p_id for update;
 if not found or v.revisao is distinct from p_revisao then raise exception using errcode='40001',message='Perfil alterado. Atualize a lista.';end if;
 if lower(btrim(v.nome)) in ('admin','administrador') or exists(select 1 from bigmais_exp.perfis p where lower(btrim(p.nome))=lower(btrim(v.nome)) and p.protegido)
 then raise exception using errcode='23514',message='Perfil protegido. Exclusão bloqueada.';end if;
 -- Cargos profissionais e rótulos importados não são vínculos de permissões.
 if exists(select 1 from bigmais_exp.perfil_aplicado_dev7 a where a.modelo_id=v.id)
 then raise exception using errcode='23514',message='Perfil de permissões vinculado a uma conta. Remova o vínculo antes de excluir.';end if;
 delete from bigmais_exp.modelos_perfil_exp where id=v.id;
 insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) values('exp-rpc-'||gen_random_uuid(),clock_timestamp(),ator,'excluirModeloDev88',v.id::text,to_jsonb(v)::text);
 return jsonb_build_object('sucesso',true);
end $function$;
