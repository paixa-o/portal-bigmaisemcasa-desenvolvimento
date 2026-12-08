-- DEV: edição funcional e permissões numa única transação; separação continua ação independente.
CREATE OR REPLACE FUNCTION public.bigmais_exp_editar_cadastro_dev22(p_funcional jsonb,p_acesso jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE a bigmais_exp.acessos_auth_exp%ROWTYPE; f jsonb; r jsonb; uid uuid; nome text; loja text;
BEGIN
 IF auth.uid() IS NULL OR (p_funcional IS NULL AND p_acesso IS NULL) OR (p_funcional IS NOT NULL AND jsonb_typeof(p_funcional)<>'object') OR (p_acesso IS NOT NULL AND jsonb_typeof(p_acesso)<>'object') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Edição inválida'; END IF;
 PERFORM pg_advisory_xact_lock(902038,1);
 IF p_acesso IS NOT NULL THEN
  uid:=(p_acesso->>'p_auth_id')::uuid;
  SELECT * INTO a FROM bigmais_exp.acessos_auth_exp WHERE auth_id=uid FOR UPDATE;
  IF NOT FOUND OR p_acesso->>'p_revisao' IS DISTINCT FROM md5(to_jsonb(a)::text) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Acesso alterado. Atualize a lista';END IF;
  PERFORM bigmais_exp.alvo54(auth.uid(),uid,NULL);
  IF p_funcional IS NOT NULL AND (p_funcional->>'p_auth_id' IS DISTINCT FROM uid::text OR NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp v WHERE v.auth_id=uid AND v.entregador_id=p_funcional->>'p_entregador_id')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Vínculo funcional divergente';END IF;
 END IF;
 IF p_funcional IS NOT NULL THEN
  f:=public.bigmais_exp_editar_funcionario608((p_funcional->>'p_auth_id')::uuid,p_funcional->>'p_entregador_id',p_funcional->>'p_revisao',p_funcional->>'p_chapa',p_funcional->>'p_cpf',p_funcional->>'p_telefone',p_funcional->>'p_cargo',ARRAY(SELECT jsonb_array_elements_text(p_funcional->'p_lojas')),p_funcional->>'p_motorista',p_funcional->>'p_ajudante',p_funcional->>'p_nome_completo',p_funcional->>'p_nome_exibicao',p_funcional->>'p_nome_exibicao_anterior');
  IF f->>'sucesso' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Edição funcional não confirmada';END IF;
 END IF;
 IF p_acesso IS NOT NULL THEN
  SELECT * INTO STRICT a FROM bigmais_exp.acessos_auth_exp WHERE auth_id=uid;
  SELECT u.nome INTO STRICT nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=a.usuario_id;
  IF p_acesso->>'p_perfil'='admin' THEN loja:=NULL;
  ELSE
   SELECT e.lojas_funcionais[1] INTO loja FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id WHERE v.auth_id=uid;
   loja:=coalesce(loja,p_acesso->>'p_loja_id');
  END IF;
  r:=public.bigmais_exp_salvar_tipo_acesso_dev20(uid,md5(to_jsonb(a)::text),nome,p_acesso->>'p_perfil',loja,ARRAY(SELECT jsonb_array_elements_text(p_acesso->'p_acoes')),(p_acesso->>'p_ativo')::boolean,(p_acesso->>'p_modelo_id')::uuid,(p_acesso->>'p_revisao_modelo')::uuid,p_acesso->>'p_tipo_acesso');
  IF r->>'sucesso' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Edição de acesso não confirmada';END IF;
 END IF;
 RETURN jsonb_build_object('sucesso',true,'funcional',f,'acesso',r);
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_editar_cadastro_dev22(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_editar_cadastro_dev22(jsonb,jsonb) TO authenticated;
