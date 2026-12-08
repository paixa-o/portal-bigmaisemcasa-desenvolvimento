-- DEV: cadastro funcional, modelo e habilitação de separador na mesma transação.
CREATE OR REPLACE FUNCTION public.bigmais_exp_criar_funcionario_dev21(
 p_auth_id uuid,p_codigo_hash text,p_login text,p_nome text,p_tipo text,p_acoes text[],p_chapa text,p_cpf text,p_telefone text,p_cargo text,p_lojas text[],p_motorista text,p_ajudante text,p_existente text,p_revisao text,p_nome_exibicao text,
 p_modelo_id uuid,p_revisao_modelo uuid,p_separador boolean)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE m bigmais_exp.modelos_perfil_exp%ROWTYPE; res jsonb; sep jsonb; eid text;
BEGIN
 IF auth.uid() IS NULL OR p_separador IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Cadastro não autorizado';END IF;
 PERFORM pg_advisory_xact_lock(902038,1);
 PERFORM bigmais_exp.ator54('cadastrar_usuarios');
 IF (p_modelo_id IS NULL) IS DISTINCT FROM (p_revisao_modelo IS NULL) OR (p_modelo_id IS NOT NULL AND p_tipo IS DISTINCT FROM 'operacional') OR (p_separador AND p_tipo NOT IN ('individual','operacional')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Perfil ou separação incompatível com o tipo de acesso';END IF;
 IF p_tipo='operacional' AND coalesce(cardinality(p_acoes),0)=0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Operacional exige permissões';END IF;
 IF p_separador AND NOT bigmais_exp.raiz54(auth.uid()) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Habilitação restrita à administração global';END IF;
 IF p_modelo_id IS NOT NULL THEN
  PERFORM bigmais_exp.ator54('gerenciar_perfis');
  SELECT * INTO m FROM bigmais_exp.modelos_perfil_exp WHERE id=p_modelo_id AND ativo AND revisao=p_revisao_modelo FOR SHARE;
  IF NOT FOUND OR NOT coalesce(m.acoes <@ p_acoes,false) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Perfil alterado ou permissões divergentes';END IF;
 END IF;
 res:=public.bigmais_exp_criar_funcionario608(p_auth_id,p_codigo_hash,p_login,p_nome,p_tipo,p_acoes,p_chapa,p_cpf,p_telefone,p_cargo,p_lojas,p_motorista,p_ajudante,p_existente,p_revisao,p_nome_exibicao);
 eid:=res->>'id';
 IF res->>'sucesso' IS DISTINCT FROM 'true' OR eid IS NULL THEN RAISE EXCEPTION 'Cadastro não confirmado';END IF;
 IF p_modelo_id IS NOT NULL THEN
  -- O criador legado usa atendimento; sincronizar a categoria técnica do modelo antes do vínculo.
  UPDATE bigmais_exp.acessos_auth_exp SET perfil=m.base WHERE auth_id=p_auth_id AND NOT ativo AND perfil<>'admin';
  IF NOT FOUND OR public.bigmais_exp_registrar_perfil_func_dev7(eid,p_modelo_id,p_revisao_modelo) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Vínculo do perfil não confirmado';END IF;
 END IF;
 IF p_separador THEN
  sep:=public.bigmais_exp_separador_cadastro_dev17(eid,true);
  IF sep->>'sucesso' IS DISTINCT FROM 'true' OR sep->>'habilitado' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Habilitação não confirmada';END IF;
 END IF;
 RETURN res||jsonb_build_object('modelo_id',p_modelo_id,'separador_habilitado',p_separador,'cadastro_integrado',true);
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_criar_funcionario_dev21(uuid,text,text,text,text,text[],text,text,text,text,text[],text,text,text,text,text,uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_criar_funcionario_dev21(uuid,text,text,text,text,text[],text,text,text,text,text[],text,text,text,text,text,uuid,uuid,boolean) TO authenticated;
