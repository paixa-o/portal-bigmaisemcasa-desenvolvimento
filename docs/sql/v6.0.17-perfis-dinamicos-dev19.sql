-- DEV: alterações dos modelos aplicadas atomicamente às contas vinculadas após prévia confirmada.
CREATE OR REPLACE FUNCTION public.bigmais_exp_previa_modelo_dev19(p_id uuid,p_revisao uuid,p_base text,p_acoes text[],p_ativo boolean)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE m bigmais_exp.modelos_perfil_exp%ROWTYPE; r record; novas text[]; extras text[]; contas jsonb:='[]'; estado jsonb:='[]'; total int:=0; base text[];
BEGIN
 PERFORM bigmais_exp.ator54('gerenciar_perfis');
 IF p_ativo IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Situação inválida';END IF;
 base:=bigmais_exp.validar_acoes_admin_exp(p_base,(SELECT id FROM bigmais_exp.lojas ORDER BY id LIMIT 1),p_acoes);
 PERFORM bigmais_exp.alvo54(auth.uid(),NULL,base);
 IF p_id IS NOT NULL THEN
  SELECT * INTO m FROM bigmais_exp.modelos_perfil_exp WHERE id=p_id;
  IF NOT FOUND OR m.revisao IS DISTINCT FROM p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Perfil alterado. Atualize a lista';END IF;
  PERFORM bigmais_exp.alvo54(auth.uid(),NULL,m.acoes);
  FOR r IN SELECT v.auth_id,v.modelo_revisao,v.base_acoes,a.acoes,a.ativo,a.perfil,a.loja_id,a.lojas_adicionais,md5(to_jsonb(a)::text) revisao,u.nome
   FROM bigmais_exp.perfil_aplicado_dev7 v JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=v.auth_id JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id WHERE v.modelo_id=p_id ORDER BY v.auth_id LOOP
   PERFORM bigmais_exp.ator54('editar_usuarios');
   IF r.auth_id=auth.uid() OR r.perfil='admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Conta protegida no perfil';END IF;
   PERFORM bigmais_exp.alvo54(auth.uid(),r.auth_id,NULL);
   IF NOT p_ativo THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Perfil em uso: transfira ou desvincule as contas antes de inativá-lo';END IF;
   extras:=ARRAY(SELECT x FROM unnest(r.acoes) x WHERE NOT x=ANY(r.base_acoes) ORDER BY x);
   novas:=ARRAY(SELECT DISTINCT x FROM unnest(base||extras) x ORDER BY x);
   IF cardinality(novas)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Perfil vinculado não pode deixar uma conta sem permissões; altere seu tipo de acesso primeiro';END IF;
   novas:=bigmais_exp.validar_acoes_admin_exp(p_base,r.loja_id,novas);
   PERFORM bigmais_exp.alvo54(auth.uid(),r.auth_id,novas);
   contas:=contas||jsonb_build_array(jsonb_build_object('nome',r.nome,'ativo',r.ativo,'adicionar',ARRAY(SELECT x FROM unnest(novas) x WHERE NOT x=ANY(r.acoes)),'remover',ARRAY(SELECT x FROM unnest(r.acoes) x WHERE NOT x=ANY(novas)),'extras',extras));
   estado:=estado||jsonb_build_array(jsonb_build_object('auth_id',r.auth_id,'revisao',r.revisao,'modelo_revisao',r.modelo_revisao,'base_anterior',r.base_acoes,'novas',novas));
   total:=total+1;
  END LOOP;
 ELSIF p_revisao IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Revisão inválida';
 END IF;
 RETURN jsonb_build_object('total',total,'contas',contas,'assinatura',md5(jsonb_build_array(p_id,p_revisao,p_base,base,p_ativo,estado)::text));
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_previa_modelo_dev19(uuid,uuid,text,text[],boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_previa_modelo_dev19(uuid,uuid,text,text[],boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.bigmais_exp_salvar_modelo_dev19(p_id uuid,p_revisao uuid,p_nome text,p_base text,p_acoes text[],p_ativo boolean,p_assinatura text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE previa jsonb; resultado jsonb; r record; novas text[]; extras text[]; nova_revisao uuid; nova_conta bigmais_exp.acessos_auth_exp%ROWTYPE; ator text; total int:=0;
BEGIN
 PERFORM pg_advisory_xact_lock(902038,1);
 ator:=bigmais_exp.ator54('gerenciar_perfis');
 previa:=public.bigmais_exp_previa_modelo_dev19(p_id,p_revisao,p_base,p_acoes,p_ativo);
 IF p_assinatura IS DISTINCT FROM previa->>'assinatura' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Impacto alterado. Consulte novamente antes de salvar';END IF;
 resultado:=public.bigmais_exp_admin_salvar_modelo(p_id,p_revisao,p_nome,p_base,p_acoes,p_ativo);
 nova_revisao:=(resultado->>'revisao')::uuid;
 FOR r IN SELECT v.auth_id,v.base_acoes,a.acoes,a.ativo,a.loja_id,a.lojas_adicionais,a.perfil,a.usuario_id,u.nome,md5(to_jsonb(a)::text) revisao
 FROM bigmais_exp.perfil_aplicado_dev7 v JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=v.auth_id JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id WHERE v.modelo_id=p_id ORDER BY v.auth_id FOR UPDATE OF a,v LOOP
  extras:=ARRAY(SELECT x FROM unnest(r.acoes) x WHERE NOT x=ANY(r.base_acoes) ORDER BY x);
  novas:=ARRAY(SELECT DISTINCT x FROM unnest(p_acoes||extras) x ORDER BY x);
  PERFORM public.bigmais_exp_admin_salvar_acesso_dev7(r.auth_id,r.revisao,r.nome,p_base,r.loja_id,novas,r.ativo,p_id,nova_revisao);
  SELECT * INTO STRICT nova_conta FROM bigmais_exp.acessos_auth_exp WHERE auth_id=r.auth_id;
  IF nova_conta.loja_id IS DISTINCT FROM r.loja_id OR nova_conta.lojas_adicionais IS DISTINCT FROM r.lojas_adicionais OR nova_conta.ativo IS DISTINCT FROM r.ativo OR nova_conta.acoes IS DISTINCT FROM novas THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Atualização alteraria lojas ou situação; revise o cadastro antes de salvar';END IF;
  total:=total+1;
 END LOOP;
 IF total<>(previa->>'total')::int THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Vínculos alterados';END IF;
 RETURN resultado||jsonb_build_object('contas_atualizadas',total);
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_salvar_modelo_dev19(uuid,uuid,text,text,text[],boolean,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_salvar_modelo_dev19(uuid,uuid,text,text,text[],boolean,text) TO authenticated;
-- Impede a gravação sem confirmação pelo fluxo antigo.
REVOKE EXECUTE ON FUNCTION public.bigmais_exp_admin_salvar_modelo(uuid,uuid,text,text,text[],boolean) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.bigmais_exp_admin_listar_modelos()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $fn$
BEGIN
 PERFORM bigmais_exp.ator54('consultar_usuarios');
 RETURN jsonb_build_object('modelos',(SELECT coalesce(jsonb_agg(to_jsonb(m)||jsonb_build_object('contas_vinculadas',(SELECT count(*) FROM bigmais_exp.perfil_aplicado_dev7 v WHERE v.modelo_id=m.id),'contas_desatualizadas',(SELECT count(*) FROM bigmais_exp.perfil_aplicado_dev7 v WHERE v.modelo_id=m.id AND v.modelo_revisao IS DISTINCT FROM m.revisao)) ORDER BY lower(m.nome),m.id),'[]'::jsonb) FROM bigmais_exp.modelos_perfil_exp m),
 'catalogo',(SELECT jsonb_agg(to_jsonb(p) ORDER BY p.modulo,p.codigo) FROM bigmais_exp.catalogo_permissoes_exp p));
END $fn$;
