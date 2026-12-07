CREATE OR REPLACE FUNCTION public.bigmais_exp_preparar_funcionario608(p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text, p_nome_exibicao text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_e bigmais_exp.entregadores%ROWTYPE; v_importado bigmais_exp.usuarios_importados_dev89%ROWTYPE;
BEGIN
 PERFORM bigmais_exp.ator54('cadastrar_usuarios');
 PERFORM bigmais_exp.alvo54(auth.uid(),NULL,p_acoes);
 PERFORM bigmais_exp.validar_funcionario50(p_chapa,p_cpf,p_telefone,p_cargo,p_lojas,p_motorista,p_ajudante);
 PERFORM bigmais_exp.texto_cadastro_exp(p_nome,160,true);
 IF p_tipo='operacional' THEN
  PERFORM bigmais_exp.texto_cadastro_exp(p_nome_exibicao,160,true);
 ELSIF coalesce(p_nome_exibicao,'')<>'' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nome de exibicao exige acesso operacional';
 END IF;
 IF p_tipo IS NULL OR p_tipo NOT IN ('nenhum','individual','operacional') OR p_acoes IS NULL OR (p_tipo<>'operacional' AND cardinality(p_acoes)<>0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Tipo de acesso invalido'; END IF;
 IF p_existente IS NOT NULL THEN
  PERFORM bigmais_exp.ator54('editar_usuarios');
  SELECT * INTO v_e FROM bigmais_exp.entregadores e WHERE e.id=p_existente;
  IF NOT FOUND OR p_tipo='nenhum' OR v_e.status<>'Ativo' OR md5(to_jsonb(v_e)::text) IS DISTINCT FROM p_revisao OR v_e.chapa IS DISTINCT FROM p_chapa OR v_e.nome IS DISTINCT FROM p_nome OR EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp v WHERE v.entregador_id=p_existente) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Funcionario indisponivel ou cadastro alterado'; END IF;
 ELSIF p_revisao IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Revisao invalida'; END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.entregadores e WHERE e.id IS DISTINCT FROM p_existente AND (upper(btrim(e.chapa))=p_chapa OR regexp_replace(e.cpf,'[^0-9]','','g')=p_cpf)) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Chapa ou CPF ja cadastrado'; END IF;
 IF NOT bigmais_exp.raiz54(auth.uid()) AND (nullif(p_motorista,'')::numeric IS DISTINCT FROM bigmais_exp.tarifa_atuacao48(p_existente,'Motorista') OR nullif(p_ajudante,'')::numeric IS DISTINCT FROM bigmais_exp.tarifa_atuacao48(p_existente,'Ajudante')) THEN PERFORM bigmais_exp.ator_cadastro46('alterar_tarifas'); END IF;
 IF p_tipo<>'nenhum' THEN
  SELECT i.* INTO v_importado FROM bigmais_exp.usuarios_importados_dev89 i WHERE lower(i.usuario_id)=p_login;
  IF FOUND THEN
   IF NOT bigmais_exp.raiz54(auth.uid()) OR v_importado.admin_preservado OR p_tipo<>'operacional' OR EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.usuario_id=v_importado.usuario_id) THEN
    RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Vinculo importado nao autorizado';
   END IF;
   IF lower(split_part(btrim(v_importado.nome),' ',1)) IS DISTINCT FROM lower(split_part(btrim(p_nome),' ',1))
     OR lower(regexp_replace(btrim(v_importado.nome),'^.*[[:space:]]+','')) IS DISTINCT FROM lower(regexp_replace(btrim(p_nome),'^.*[[:space:]]+',''))
     OR NOT (regexp_split_to_array(lower(btrim(v_importado.nome)),'[[:space:]]+') <@ regexp_split_to_array(lower(btrim(p_nome)),'[[:space:]]+')) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nome completo diverge do cadastro importado';
   END IF;
   IF p_cargo IS DISTINCT FROM v_importado.cargo THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Cargo diverge do cadastro importado'; END IF;
   IF NOT (p_lojas <@ v_importado.lojas AND v_importado.lojas <@ p_lojas) OR cardinality(p_lojas)<>cardinality(v_importado.lojas) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Lojas divergem do cadastro importado'; END IF;
   IF cardinality(p_acoes)=0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Selecione permissoes para o usuario importado'; END IF;
   IF EXISTS(SELECT 1 FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_importado.usuario_id AND (u.nome IS DISTINCT FROM v_importado.nome OR u.cargo IS DISTINCT FROM v_importado.cargo)) THEN
    RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Cadastro de origem divergente';
   END IF;
  END IF;
  PERFORM public.bigmais_exp_preparar_conta46(p_login,p_nome,'atendimento',p_lojas[1],p_acoes);
  IF EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l WHERE l.login=lower(p_chapa)) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Chapa ja usada como login'; END IF;
 END IF;
 RETURN true;
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_criar_funcionario608(p_auth_id uuid, p_codigo_hash text, p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text, p_nome_exibicao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_ator text; v_id text; v_conta jsonb; v_nome_acesso text; v_m numeric:=nullif(p_motorista,'')::numeric; v_a numeric:=nullif(p_ajudante,'')::numeric;
BEGIN
 PERFORM pg_advisory_xact_lock(902038,1); PERFORM pg_advisory_xact_lock(902028,1);
 v_ator:=bigmais_exp.ator54('cadastrar_usuarios');
 PERFORM public.bigmais_exp_preparar_funcionario608(p_login,p_nome,p_tipo,p_acoes,p_chapa,p_cpf,p_telefone,p_cargo,p_lojas,p_motorista,p_ajudante,p_existente,p_revisao,p_nome_exibicao);
 IF p_tipo='nenhum' THEN
  IF p_auth_id IS NOT NULL OR p_codigo_hash IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Conta inesperada'; END IF;
 ELSE
  IF p_auth_id IS NULL OR p_codigo_hash IS NULL OR p_codigo_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Ativacao invalida'; END IF;
  SELECT i.nome INTO v_nome_acesso FROM bigmais_exp.usuarios_importados_dev89 i WHERE lower(i.usuario_id)=p_login;
  -- A origem permanece imutavel; reconstitui apenas a linha legada ausente em bases de teste.
  IF v_nome_acesso IS NOT NULL AND NOT EXISTS(SELECT 1 FROM bigmais_exp.usuarios u WHERE u.usuario_id=p_login) THEN
   INSERT INTO bigmais_exp.usuarios(usuario_id,nome,cargo,lojas,atualizado_em)
   SELECT i.usuario_id,i.nome,i.cargo,(SELECT string_agg('Loja '||l.numero||' - '||l.nome,', ' ORDER BY l.numero) FROM bigmais_exp.lojas l WHERE l.id=ANY(i.lojas)),clock_timestamp() FROM bigmais_exp.usuarios_importados_dev89 i WHERE i.usuario_id=p_login;
  END IF;
  v_conta:=public.bigmais_exp_vincular_conta46(p_auth_id,p_login,coalesce(v_nome_acesso,CASE WHEN p_tipo='operacional' THEN p_nome_exibicao ELSE p_nome END),'atendimento',p_lojas[1],p_acoes);
  IF p_tipo='operacional' THEN
   UPDATE bigmais_exp.usuarios SET nome=bigmais_exp.texto_cadastro_exp(p_nome_exibicao,160,true),atualizado_em=clock_timestamp() WHERE usuario_id=v_conta->>'usuario_id';
  END IF;
  UPDATE bigmais_exp.acessos_auth_exp SET ativo=false WHERE auth_id=p_auth_id;
  UPDATE bigmais_exp.acessos_auth_exp SET lojas_adicionais=coalesce(p_lojas[2:cardinality(p_lojas)],ARRAY[]::text[]) WHERE auth_id=p_auth_id;
 END IF;
 IF p_existente IS NULL THEN
  v_id:='exp-func-'||gen_random_uuid()::text;
  INSERT INTO bigmais_exp.entregadores(id,nome,chapa,cpf,telefone,status,cargo_profissional,tarifa_motorista,tarifa_ajudante,lojas_funcionais,atua_motorista,atua_ajudante) VALUES(v_id,p_nome,p_chapa,p_cpf,nullif(p_telefone,''),'Ativo',p_cargo,v_m,v_a,p_lojas,v_m IS NOT NULL,v_a IS NOT NULL);
 ELSE
  v_id:=p_existente;
  UPDATE bigmais_exp.entregadores SET cpf=p_cpf,telefone=nullif(p_telefone,''),cargo_profissional=p_cargo,tarifa_motorista=v_m,tarifa_ajudante=v_a,lojas_funcionais=p_lojas,atua_motorista=v_m IS NOT NULL,atua_ajudante=v_a IS NOT NULL WHERE id=v_id;
 END IF;
 IF p_auth_id IS NOT NULL THEN
  INSERT INTO bigmais_exp.acessos_entregador_exp(auth_id,entregador_id) VALUES(p_auth_id,v_id);
  IF p_login<>lower(p_chapa) THEN INSERT INTO bigmais_exp.logins_exp(login,auth_id) VALUES(lower(p_chapa),p_auth_id); END IF;
  INSERT INTO bigmais_exp.ativacoes_funcionario50(auth_id,codigo_hash,expira_em) VALUES(p_auth_id,p_codigo_hash,clock_timestamp()+interval '48 hours');
 END IF;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,'criarFuncionario50',v_id,'sucesso');
 RETURN jsonb_build_object('sucesso',true,'id',v_id,'auth_id',p_auth_id,'login',p_login);
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_editar_funcionario608(p_auth_id uuid, p_entregador_id text, p_revisao text, p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_nome_completo text, p_nome_exibicao text, p_nome_exibicao_anterior text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_e bigmais_exp.entregadores%ROWTYPE; v_r jsonb; v_m numeric:=nullif(p_motorista,'')::numeric; v_a numeric:=nullif(p_ajudante,'')::numeric; v_aux_m text:=p_motorista; v_aux_a text:=p_ajudante; v_usuario text; v_nome_anterior text; v_ator text;
BEGIN
 PERFORM pg_advisory_xact_lock(902038,1); PERFORM pg_advisory_xact_lock(902028,1);
 v_ator:=bigmais_exp.ator54('editar_usuarios');
 PERFORM bigmais_exp.alvo54(auth.uid(),p_auth_id,NULL);
 PERFORM bigmais_exp.texto_cadastro_exp(p_nome_completo,160,true);
 SELECT a.usuario_id,u.nome INTO v_usuario,v_nome_anterior FROM bigmais_exp.acessos_auth_exp a JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id WHERE a.auth_id=p_auth_id FOR UPDATE OF a,u;
 IF v_usuario IS NOT NULL THEN
  PERFORM bigmais_exp.texto_cadastro_exp(p_nome_exibicao,160,true);
  IF p_nome_exibicao_anterior IS DISTINCT FROM v_nome_anterior THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Nome de exibicao alterado. Atualize a lista'; END IF;
 ELSE
  IF coalesce(p_nome_exibicao,'')<>'' OR p_nome_exibicao_anterior IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nome de exibicao exige acesso operacional'; END IF;
 END IF;
 IF NOT bigmais_exp.raiz54(auth.uid()) AND (v_m IS DISTINCT FROM bigmais_exp.tarifa_atuacao48(p_entregador_id,'Motorista') OR v_a IS DISTINCT FROM bigmais_exp.tarifa_atuacao48(p_entregador_id,'Ajudante')) THEN PERFORM bigmais_exp.ator_cadastro46('alterar_tarifas'); END IF;
 PERFORM bigmais_exp.validar_funcionario50(p_chapa,p_cpf,p_telefone,p_cargo,p_lojas,p_motorista,p_ajudante);
 IF p_entregador_id IS NOT NULL THEN
  SELECT * INTO STRICT v_e FROM bigmais_exp.entregadores e WHERE e.id=p_entregador_id;
  IF p_motorista='' AND v_e.funcao='Motorista' AND v_e.tarifa>0 THEN v_aux_m:=v_e.tarifa::text; END IF;
  IF p_ajudante='' AND v_e.funcao='Ajudante' AND v_e.tarifa>0 THEN v_aux_a:=v_e.tarifa::text; END IF;
 END IF;
 v_r:=public.bigmais_exp_salvar_funcionario48(p_auth_id,p_entregador_id,p_revisao,p_chapa,p_cargo,v_aux_m,v_aux_a);
 UPDATE bigmais_exp.entregadores SET nome=bigmais_exp.texto_cadastro_exp(p_nome_completo,160,true),cpf=p_cpf,telefone=nullif(p_telefone,''),lojas_funcionais=p_lojas,tarifa_motorista=v_m,tarifa_ajudante=v_a,atua_motorista=v_m IS NOT NULL,atua_ajudante=v_a IS NOT NULL WHERE id=v_r->>'id' RETURNING * INTO STRICT v_e;
 IF p_auth_id IS NOT NULL THEN
  IF EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l WHERE l.login=lower(p_chapa) AND l.auth_id<>p_auth_id) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Chapa ja usada como login'; END IF;
  INSERT INTO bigmais_exp.logins_exp(login,auth_id) VALUES(lower(p_chapa),p_auth_id) ON CONFLICT(login) DO NOTHING;
 END IF;
 IF v_usuario IS NOT NULL AND v_nome_anterior IS DISTINCT FROM btrim(p_nome_exibicao) THEN
  UPDATE bigmais_exp.usuarios SET nome=bigmais_exp.texto_cadastro_exp(p_nome_exibicao,160,true),atualizado_em=clock_timestamp() WHERE usuario_id=v_usuario;
 END IF;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,'editarIdentidade608',v_e.id,'sucesso');
 RETURN v_r||jsonb_build_object('revisao',md5(to_jsonb(v_e)::text));
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_funcionarios50()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM bigmais_exp.ator54('consultar_usuarios');
 RETURN (SELECT coalesce(jsonb_agg(q.val||jsonb_build_object('nome_exibicao',(SELECT u.nome FROM bigmais_exp.acessos_auth_exp a JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id WHERE a.auth_id=(q.val->>'auth_id')::uuid),'cpf',e.cpf,'telefone',e.telefone,'lojas',e.lojas_funcionais,'ativacao_pendente',EXISTS(SELECT 1 FROM bigmais_exp.ativacoes_funcionario50 a WHERE a.auth_id=(q.val->>'auth_id')::uuid AND a.usado_em IS NULL)) ORDER BY q.ord),'[]'::jsonb)
 FROM jsonb_array_elements(public.bigmais_exp_funcionarios48()) WITH ORDINALITY q(val,ord) LEFT JOIN bigmais_exp.entregadores e ON e.id=q.val->>'entregador_id');
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_funcionarios48()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM bigmais_exp.ator54('consultar_usuarios');
 RETURN (SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.nome,q.chapa,q.entregador_id,q.auth_id),'[]'::jsonb) FROM (
 SELECT e.id AS entregador_id,v.auth_id,e.nome,e.chapa,coalesce(e.cargo_profissional,e.funcao,'') AS cargo,
 bigmais_exp.tarifa_atuacao48(e.id,'Motorista') AS motorista,bigmais_exp.tarifa_atuacao48(e.id,'Ajudante') AS ajudante,
 e.status AS situacao,md5(to_jsonb(e)::text) AS revisao,
 (SELECT l.login FROM bigmais_exp.logins_exp l WHERE l.auth_id=v.auth_id ORDER BY (l.login=(SELECT au.raw_app_meta_data->>'bigmais_exp_login' FROM auth.users au WHERE au.id=v.auth_id)) DESC NULLS LAST,(l.login=(SELECT aa.usuario_id FROM bigmais_exp.acessos_auth_exp aa WHERE aa.auth_id=v.auth_id)) DESC NULLS LAST,l.login LIMIT 1) AS login,
 EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v.auth_id) AS interno
 FROM bigmais_exp.entregadores e LEFT JOIN bigmais_exp.acessos_entregador_exp v ON v.entregador_id=e.id
 UNION ALL
 SELECT NULL::text,a.auth_id,u.nome,NULL::text,u.cargo,NULL::numeric,NULL::numeric,CASE WHEN a.ativo THEN 'Ativo' ELSE 'Inativo' END,NULL::text,
 (SELECT l.login FROM bigmais_exp.logins_exp l WHERE l.auth_id=a.auth_id ORDER BY (l.login=(SELECT au.raw_app_meta_data->>'bigmais_exp_login' FROM auth.users au WHERE au.id=a.auth_id)) DESC NULLS LAST,(l.login=(SELECT aa.usuario_id FROM bigmais_exp.acessos_auth_exp aa WHERE aa.auth_id=a.auth_id)) DESC NULLS LAST,l.login LIMIT 1),true
 FROM bigmais_exp.acessos_auth_exp a JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id
 WHERE NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp v WHERE v.auth_id=a.auth_id)
 ) q);
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_admin_listar_acessos()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM bigmais_exp.ator54('consultar_usuarios');
 RETURN jsonb_build_object(
 'contas',(SELECT coalesce(jsonb_agg(jsonb_build_object('auth_id',a.auth_id,'usuario_id',a.usuario_id,'email',CASE WHEN bigmais_exp.raiz54(auth.uid()) THEN u.email ELSE '' END,'login',coalesce((SELECT l.login FROM bigmais_exp.logins_exp l WHERE l.auth_id=a.auth_id ORDER BY (l.login=u.raw_app_meta_data->>'bigmais_exp_login') DESC NULLS LAST,(l.login=a.usuario_id) DESC,l.login LIMIT 1),split_part(u.email,'@',1)),'nome',v.nome,'perfil',a.perfil,'loja_id',a.loja_id,'lojas_adicionais',a.lojas_adicionais,'ativo',a.ativo,'acoes',a.acoes,'revisao',md5(to_jsonb(a)::text),'propria',a.auth_id=auth.uid()) ORDER BY u.email),'[]'::jsonb) FROM bigmais_exp.acessos_auth_exp a JOIN auth.users u ON u.id=a.auth_id JOIN bigmais_exp.usuarios v ON v.usuario_id=a.usuario_id),
 'pendentes',(SELECT coalesce(jsonb_agg(jsonb_build_object('auth_id',u.id,'email',u.email) ORDER BY u.email),'[]'::jsonb) FROM auth.users u WHERE bigmais_exp.raiz54(auth.uid()) AND lower(u.email) LIKE '%@example.com' AND u.email_confirmed_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=u.id) AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp e WHERE e.auth_id=u.id)),
 'lojas',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',l.id,'rotulo','Loja '||l.numero||' - '||l.nome) ORDER BY l.numero,l.id),'[]'::jsonb) FROM bigmais_exp.lojas l),
 'perfis',(SELECT jsonb_agg(jsonb_build_object('id',x,'acoes',bigmais_exp.acoes_perfil_base_exp(x))) FROM unnest(ARRAY['admin','atendimento','financeiro']) x));
END $function$;
REVOKE ALL ON FUNCTION public.bigmais_exp_preparar_funcionario608(p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text, p_nome_exibicao text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_preparar_funcionario608(p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text, p_nome_exibicao text) TO authenticated;
REVOKE ALL ON FUNCTION public.bigmais_exp_criar_funcionario608(p_auth_id uuid, p_codigo_hash text, p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text, p_nome_exibicao text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_criar_funcionario608(p_auth_id uuid, p_codigo_hash text, p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text, p_nome_exibicao text) TO authenticated;
REVOKE ALL ON FUNCTION public.bigmais_exp_editar_funcionario608(p_auth_id uuid, p_entregador_id text, p_revisao text, p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_nome_completo text, p_nome_exibicao text, p_nome_exibicao_anterior text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_editar_funcionario608(p_auth_id uuid, p_entregador_id text, p_revisao text, p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_nome_completo text, p_nome_exibicao text, p_nome_exibicao_anterior text) TO authenticated;